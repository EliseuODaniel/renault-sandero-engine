import * as THREE from 'three'

export type Annotation3DSeverity = 'info' | 'attention' | 'stop-now'

export interface Annotation3DTarget {
  id: string
  label: string
  sublabel?: string
  position: THREE.Vector3
  color?: string
  severity?: Annotation3DSeverity
  active?: boolean
}

export interface Annotations3DController {
  update: (
    targets: readonly Annotation3DTarget[],
    camera: THREE.Camera,
    width: number,
    height: number,
    raycaster?: THREE.Raycaster,
    occluders?: readonly THREE.Object3D[],
  ) => void
  clear: () => void
  dispose: () => void
}

interface PinSlot {
  root: HTMLDivElement
  dot: HTMLSpanElement
  label: HTMLSpanElement
  sublabel: HTMLSpanElement
  line: SVGLineElement | null
  anchorDot: SVGCircleElement | null
  lastText: string
  lastSubtext: string
  lastColor: string
  lastSeverity: string
  lastActive: boolean
  occluded: boolean
  visible: boolean
}

interface PlacedBox {
  index: number
  anchorX: number
  anchorY: number
  x: number
  y: number
  w: number
  h: number
  occluded: boolean
}

const SVG_NS = 'http://www.w3.org/2000/svg'
const OCCLUDED_OPACITY = '0.28'
const VISIBLE_OPACITY = '1'
const OCCLUSION_THROTTLE_FRAMES = 4
const PIN_ESTIMATED_HEIGHT = 28
const PIN_GAP_PX = 6
const VIEWPORT_MARGIN_PX = 10
const LEADER_OFFSET_Y = -22

function severityColor(severity?: Annotation3DSeverity): string {
  if (severity === 'stop-now') return '#ef4444'
  if (severity === 'attention') return '#f59e0b'
  return '#38bdf8'
}

export function createAnnotations3D(layer: HTMLElement, maxPins = 6): Annotations3DController {
  const safeMaxPins = Math.max(1, Math.floor(maxPins))
  const hasDom = typeof document !== 'undefined' && typeof window !== 'undefined'

  if (!hasDom || !layer) {
    return {
      update: () => {},
      clear: () => {},
      dispose: () => {},
    }
  }

  // Single shared SVG for leader lines (zero DOM creation in 60fps loop)
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.classList.add('annotations-3d-leaders')
  svg.style.position = 'absolute'
  svg.style.inset = '0'
  svg.style.width = '100%'
  svg.style.height = '100%'
  svg.style.pointerEvents = 'none'
  svg.style.overflow = 'visible'
  layer.appendChild(svg)

  const slots: PinSlot[] = []
  for (let i = 0; i < safeMaxPins; i++) {
    const root = document.createElement('div')
    root.className = 'annotation-3d-pin'
    root.style.position = 'absolute'
    root.style.top = '0'
    root.style.left = '0'
    root.style.pointerEvents = 'none'
    root.style.willChange = 'transform, opacity'
    root.style.display = 'none'
    root.style.opacity = VISIBLE_OPACITY
    root.style.transform = 'translate3d(-9999px, -9999px, 0)'

    const dot = document.createElement('span')
    dot.className = 'annotation-3d-dot'

    const label = document.createElement('span')
    label.className = 'annotation-3d-label'

    const sublabel = document.createElement('span')
    sublabel.className = 'annotation-3d-sublabel'
    sublabel.style.display = 'none'

    root.appendChild(dot)
    root.appendChild(label)
    root.appendChild(sublabel)
    layer.appendChild(root)

    const line = document.createElementNS(SVG_NS, 'line')
    line.setAttribute('stroke', '#38bdf8')
    line.setAttribute('stroke-width', '1.25')
    line.setAttribute('stroke-opacity', '0.75')
    line.style.display = 'none'
    svg.appendChild(line)

    const anchorDot = document.createElementNS(SVG_NS, 'circle')
    anchorDot.setAttribute('r', '2.75')
    anchorDot.setAttribute('fill', '#38bdf8')
    anchorDot.style.display = 'none'
    svg.appendChild(anchorDot)

    slots.push({
      root,
      dot,
      label,
      sublabel,
      line,
      anchorDot,
      lastText: '',
      lastSubtext: '',
      lastColor: '',
      lastSeverity: '',
      lastActive: false,
      occluded: false,
      visible: false,
    })
  }

  // Reusable scratch vectors (zero allocations per frame)
  const projected = new THREE.Vector3()
  const camPos = new THREE.Vector3()
  const rayDir = new THREE.Vector3()
  const placed: PlacedBox[] = []
  let frameCounter = 0

  const hideSlot = (slot: PinSlot) => {
    if (!slot.visible) return
    slot.visible = false
    slot.root.style.display = 'none'
    if (slot.line) slot.line.style.display = 'none'
    if (slot.anchorDot) slot.anchorDot.style.display = 'none'
  }

  const clear = () => {
    for (let i = 0; i < slots.length; i++) {
      hideSlot(slots[i])
    }
  }

  const update = (
    targets: readonly Annotation3DTarget[],
    camera: THREE.Camera,
    width: number,
    height: number,
    raycaster?: THREE.Raycaster,
    occluders?: readonly THREE.Object3D[],
  ) => {
    if (width <= 0 || height <= 0 || targets.length === 0) {
      clear()
      return
    }

    frameCounter = (frameCounter + 1) | 0
    const runOcclusion =
      Boolean(raycaster && occluders && occluders.length > 0) &&
      frameCounter % OCCLUSION_THROTTLE_FRAMES === 0

    if (runOcclusion) {
      camera.getWorldPosition(camPos)
    }

    placed.length = 0
    const count = Math.min(targets.length, safeMaxPins)

    for (let i = 0; i < safeMaxPins; i++) {
      const slot = slots[i]
      if (i >= count) {
        hideSlot(slot)
        continue
      }

      const target = targets[i]
      projected.copy(target.position).project(camera)

      // Behind camera or outside clip depth
      if (projected.z > 1 || projected.z < -1) {
        hideSlot(slot)
        continue
      }

      const anchorX = (projected.x * 0.5 + 0.5) * width
      const anchorY = (-projected.y * 0.5 + 0.5) * height

      // Out of screen bounds with small margin
      if (
        anchorX < -80 ||
        anchorX > width + 80 ||
        anchorY < -40 ||
        anchorY > height + 40
      ) {
        hideSlot(slot)
        continue
      }

      // Update text & styling only when changed
      if (slot.lastText !== target.label) {
        slot.lastText = target.label
        slot.label.textContent = target.label
      }

      const nextSub = target.sublabel ?? ''
      if (slot.lastSubtext !== nextSub) {
        slot.lastSubtext = nextSub
        slot.sublabel.textContent = nextSub
        slot.sublabel.style.display = nextSub ? '' : 'none'
      }

      const color = target.color ?? severityColor(target.severity)
      if (slot.lastColor !== color) {
        slot.lastColor = color
        slot.dot.style.backgroundColor = color
        slot.root.style.setProperty('--pin-color', color)
        if (slot.line) slot.line.setAttribute('stroke', color)
        if (slot.anchorDot) slot.anchorDot.setAttribute('fill', color)
      }

      const sev = target.severity ?? 'info'
      if (slot.lastSeverity !== sev) {
        slot.lastSeverity = sev
        slot.root.dataset.severity = sev
      }

      const active = Boolean(target.active)
      if (slot.lastActive !== active) {
        slot.lastActive = active
        slot.root.dataset.active = active ? 'true' : 'false'
      }

      if (runOcclusion && raycaster && occluders) {
        rayDir.subVectors(target.position, camPos)
        const dist = rayDir.length()
        if (dist > 1e-4) {
          rayDir.divideScalar(dist)
          raycaster.set(camPos, rayDir)
          raycaster.near = 0.01
          raycaster.far = Math.max(0.02, dist - 0.03)
          const hits = raycaster.intersectObjects(occluders as THREE.Object3D[], true)
          slot.occluded = hits.length > 0
        } else {
          slot.occluded = false
        }
      }

      const estimatedWidth = Math.min(
        220,
        Math.max(72, target.label.length * 7 + (nextSub ? nextSub.length * 5 : 0) + 28),
      )

      placed.push({
        index: i,
        anchorX,
        anchorY,
        x: anchorX,
        y: anchorY + LEADER_OFFSET_Y,
        w: estimatedWidth,
        h: PIN_ESTIMATED_HEIGHT,
        occluded: slot.occluded,
      })
    }

    // Lightweight 2D AABB anti-collision (2 relaxation passes)
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < placed.length; a++) {
        const boxA = placed[a]
        for (let b = a + 1; b < placed.length; b++) {
          const boxB = placed[b]
          const dx = boxB.x - boxA.x
          const dy = boxB.y - boxA.y
          const minX = (boxA.w + boxB.w) * 0.5 + PIN_GAP_PX
          const minY = (boxA.h + boxB.h) * 0.5 + PIN_GAP_PX
          const overlapX = minX - Math.abs(dx)
          const overlapY = minY - Math.abs(dy)

          if (overlapX > 0 && overlapY > 0) {
            if (overlapY <= overlapX) {
              const pushY = overlapY * 0.5 + 1
              if (dy >= 0) {
                boxA.y -= pushY
                boxB.y += pushY
              } else {
                boxA.y += pushY
                boxB.y -= pushY
              }
            } else {
              const pushX = overlapX * 0.5 + 1
              if (dx >= 0) {
                boxA.x -= pushX
                boxB.x += pushX
              } else {
                boxA.x += pushX
                boxB.x -= pushX
              }
            }
          }
        }
      }
    }

    // Apply transforms & leader lines
    for (let k = 0; k < placed.length; k++) {
      const box = placed[k]
      const slot = slots[box.index]

      const halfW = box.w * 0.5
      const clampedX = Math.max(
        VIEWPORT_MARGIN_PX + halfW,
        Math.min(width - VIEWPORT_MARGIN_PX - halfW, box.x),
      )
      const clampedY = Math.max(
        VIEWPORT_MARGIN_PX + box.h * 0.5,
        Math.min(height - VIEWPORT_MARGIN_PX - box.h * 0.5, box.y),
      )

      if (!slot.visible) {
        slot.visible = true
        slot.root.style.display = ''
      }

      const tx = Math.round(clampedX - halfW)
      const ty = Math.round(clampedY - box.h * 0.5)
      slot.root.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
      const opacity = box.occluded ? OCCLUDED_OPACITY : VISIBLE_OPACITY
      slot.root.style.opacity = opacity

      if (slot.line && slot.anchorDot) {
        const ax = Math.round(box.anchorX)
        const ay = Math.round(box.anchorY)
        const lx = Math.round(clampedX)
        const ly = Math.round(clampedY + box.h * 0.5)

        slot.line.setAttribute('x1', String(ax))
        slot.line.setAttribute('y1', String(ay))
        slot.line.setAttribute('x2', String(lx))
        slot.line.setAttribute('y2', String(ly))
        slot.line.style.opacity = opacity
        slot.line.style.display = ''

        slot.anchorDot.setAttribute('cx', String(ax))
        slot.anchorDot.setAttribute('cy', String(ay))
        slot.anchorDot.style.opacity = opacity
        slot.anchorDot.style.display = ''
      }
    }
  }

  const dispose = () => {
    clear()
    for (let i = 0; i < slots.length; i++) {
      slots[i].root.remove()
    }
    svg.remove()
    slots.length = 0
  }

  return { update, clear, dispose }
}
