import * as T from 'three'
import type { ActiveFaultOverlay } from '../../data/schema'
import type { PartKind } from '../../engine/components/catalog'

export interface FaultOverlay3D {
  update: (
    overlay: ActiveFaultOverlay | null | undefined,
    getPartCenter: (kind: PartKind) => T.Vector3 | null,
    timeSec: number,
    camera?: T.Camera,
  ) => void
  dispose: () => void
}

type Severity = ActiveFaultOverlay['severity']

const MAX_MARKERS = 4

const SEVERITY_COLORS: Record<Severity, { hex: number; css: string; bg: string; speed: number }> = {
  info: { hex: 0x38bdf8, css: '#38bdf8', bg: 'rgba(12, 28, 42, 0.88)', speed: 2.8 },
  attention: { hex: 0xf59e0b, css: '#f59e0b', bg: 'rgba(42, 26, 8, 0.90)', speed: 4.6 },
  'stop-now': { hex: 0xef4444, css: '#ef4444', bg: 'rgba(54, 10, 12, 0.94)', speed: 7.8 },
}

function createWarningBadgeTexture(colorCss: string, bgCss: string): T.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, 128, 128)

  // Equilateral warning triangle
  ctx.beginPath()
  ctx.moveTo(64, 14)
  ctx.lineTo(116, 108)
  ctx.lineTo(12, 108)
  ctx.closePath()
  ctx.fillStyle = bgCss
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 8
  ctx.strokeStyle = colorCss
  ctx.stroke()

  // Exclamation mark
  ctx.fillStyle = colorCss
  ctx.fillRect(58, 42, 12, 36)
  ctx.beginPath()
  ctx.arc(64, 92, 7, 0, Math.PI * 2)
  ctx.fill()

  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

export function createFaultOverlay3D(scene: T.Scene): FaultOverlay3D {
  const root = new T.Group()
  root.name = 'fault-overlay-3d'
  root.visible = false
  scene.add(root)

  // Shared geometries (zero per-frame allocation)
  const haloGeo = new T.TorusGeometry(0.16, 0.016, 12, 32)
  const badgeGeo = new T.PlaneGeometry(0.18, 0.18)

  // Shared materials per severity
  const haloMats: Record<Severity, T.MeshBasicMaterial> = {
    info: new T.MeshBasicMaterial({
      color: SEVERITY_COLORS.info.hex,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    attention: new T.MeshBasicMaterial({
      color: SEVERITY_COLORS.attention.hex,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    'stop-now': new T.MeshBasicMaterial({
      color: SEVERITY_COLORS['stop-now'].hex,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  }

  const badgeTextures: Partial<Record<Severity, T.CanvasTexture>> = {}
  const badgeMats = {} as Record<Severity, T.MeshBasicMaterial>

  ;(['info', 'attention', 'stop-now'] as const).forEach((sev) => {
    const tex = createWarningBadgeTexture(SEVERITY_COLORS[sev].css, SEVERITY_COLORS[sev].bg)
    if (tex) badgeTextures[sev] = tex
    badgeMats[sev] = new T.MeshBasicMaterial({
      map: tex ?? null,
      color: tex ? 0xffffff : SEVERITY_COLORS[sev].hex,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      depthWrite: false,
      side: T.DoubleSide,
    })
  })

  // Fixed pool of markers
  const pool: { group: T.Group; halo: T.Mesh; badge: T.Mesh }[] = []
  for (let i = 0; i < MAX_MARKERS; i++) {
    const group = new T.Group()
    group.name = `fault-marker-${i}`
    group.visible = false

    const halo = new T.Mesh(haloGeo, haloMats.attention)
    halo.renderOrder = 24
    halo.rotation.x = Math.PI / 2

    const badge = new T.Mesh(badgeGeo, badgeMats.attention)
    badge.renderOrder = 25
    badge.position.set(0, 0.22, 0)

    group.add(halo, badge)
    root.add(group)
    pool.push({ group, halo, badge })
  }

  let disposed = false

  function update(
    overlay: ActiveFaultOverlay | null | undefined,
    getPartCenter: (kind: PartKind) => T.Vector3 | null,
    timeSec: number,
    camera?: T.Camera,
  ) {
    if (disposed) return

    if (!overlay || overlay.partKinds.length === 0) {
      root.visible = false
      for (let i = 0; i < MAX_MARKERS; i++) {
        pool[i].group.visible = false
      }
      return
    }

    const sev = overlay.severity
    const cfg = SEVERITY_COLORS[sev]
    const haloMat = haloMats[sev]
    const badgeMat = badgeMats[sev]

    const pulse = 0.5 + 0.5 * Math.sin(timeSec * cfg.speed)
    const scale = 0.92 + 0.24 * pulse
    const bobY = 0.21 + 0.028 * pulse
    haloMat.opacity = 0.48 + 0.48 * pulse

    let activeCount = 0
    const count = Math.min(overlay.partKinds.length, MAX_MARKERS)

    for (let i = 0; i < MAX_MARKERS; i++) {
      const slot = pool[i]
      if (i >= count) {
        slot.group.visible = false
        continue
      }

      const center = getPartCenter(overlay.partKinds[i])
      if (!center) {
        slot.group.visible = false
        continue
      }

      activeCount++
      slot.group.visible = true
      slot.group.position.copy(center)

      if (slot.halo.material !== haloMat) slot.halo.material = haloMat
      if (slot.badge.material !== badgeMat) slot.badge.material = badgeMat

      slot.halo.scale.setScalar(scale)
      slot.halo.rotation.z = timeSec * 1.1

      slot.badge.position.y = bobY
      if (camera) {
        slot.badge.quaternion.copy(camera.quaternion)
      }
    }

    root.visible = activeCount > 0
  }

  function dispose() {
    if (disposed) return
    disposed = true
    scene.remove(root)
    haloGeo.dispose()
    badgeGeo.dispose()
    ;(['info', 'attention', 'stop-now'] as const).forEach((sev) => {
      haloMats[sev].dispose()
      badgeMats[sev].dispose()
      badgeTextures[sev]?.dispose()
    })
  }

  return { update, dispose }
}
