import * as T from 'three'
import { cylinderIds, cylinderX, deck, dimensions, specification, valveSeat, wrap } from '../../engine/specifications/b4d'
import { exhaustTubing } from '../../engine/components/vehicle'
import { exhaustPath, intakePort } from '../../engine/components/ports'
import { vector } from '../../engine/geometry/shapes'
import type { EngineState } from '../../engine/kinematics/mechanism'
import { burnDuration, ignitionAge, intakeFlow, sparkDuration, valveWindow, type Timing } from '../../engine/timing/cycle'
import type { SceneOptions } from '../view'

const count = 330
const palette = [0xd0d0cd, 0xd0d0cd, 0x44bbff, 0x8e94f3].map(c => new T.Color(c))
const flameOrange = new T.Color(0xff5e14)
const flameGold = new T.Color(0xffba4f)
const flameWhite = new T.Color(0xffe9b4)
const sparkHeight = deck + .001
function noise(i: number) {
  const n = Math.sin(i * 127.1 + 41.13) * 43758.5453
  return n - Math.floor(n)
}
const makeCurve = (points: number[][]) => new T.CatmullRomCurve3(points.map(p => vector(p[0], p[1], p[2])))
const sample = new T.Vector3()

export function createGases(root: T.Scene) {
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const strength = new Float32Array(count)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('aColor', new T.BufferAttribute(colors, 3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('aStrength', new T.BufferAttribute(strength, 1).setUsage(T.DynamicDrawUsage))
  const shader = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { densityScale: { value: 1 } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aStrength;
      uniform float densityScale;
      varying vec3 particleColor;
      varying float alpha;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp((2.3 + 2.7 * aStrength) * densityScale / max(0.12, -p.z), 1.0, 21.0);
        particleColor = aColor;
        alpha = aStrength;
      }
    `,
    fragmentShader: `
      varying vec3 particleColor;
      varying float alpha;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.0;
        float core = exp(-d * d * 4.0) * (1.0 - smoothstep(.65, 1.0, d));
        gl_FragColor = vec4(particleColor * (0.65 + core * 1.4), core * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const cloud = new T.Points(geometry, shader)
  cloud.name = 'cylinder-gases'
  cloud.frustumCulled = false
  root.add(cloud)
  const sparks = cylinderIds.map(id => {
    const light = new T.PointLight(0xff913e, 0, .15, 1.5)
    light.position.set(cylinderX(id), sparkHeight, .004)
    root.add(light)
    return light
  })
  const sparkGeometry = new T.BufferGeometry().setFromPoints([
    vector(0, .001, 0), vector(.0018, -.0002, .002), vector(-.0018, -.0013, .003), vector(.0008, -.003, .002),
  ])
  const filaments = cylinderIds.map(id => {
    const material = new T.LineBasicMaterial({ color: 0xfff5e1, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, toneMapped: false })
    const filament = new T.Line(sparkGeometry, material)
    filament.position.set(cylinderX(id), sparkHeight, .002)
    root.add(filament)
    return filament
  })
  const curves = cylinderIds.map(id => ([-1, 1] as const).map(pair => ({
    intake: makeCurve(intakePort(id, pair)),
    exhaust: makeCurve(exhaustPath(id, pair)),
  })))
  // Three paths share the same bends and endpoints as the physical exhaust.
  const { front, middle, tip } = exhaustTubing()
  const exit = tip[tip.length - 1]
  const outlet = [...front, ...middle, ...tip, [exit[0] + .03, exit[1] + .02, exit[2] - .20]]
  const routes = cylinderIds.map(id => ([-1, 1] as const).map(pair =>
    makeCurve([...exhaustPath(id, pair), ...outlet])))
  const tracers = new Float32Array(160 * 3)
  const traceGeometry = new T.BufferGeometry()
  const tracePosition = new T.BufferAttribute(tracers, 3).setUsage(T.DynamicDrawUsage)
  traceGeometry.setAttribute('position', tracePosition)
  const trace = new T.Points(traceGeometry, new T.PointsMaterial({
    color: 0x69ffb0, size: .003, depthWrite: false, depthTest: false, transparent: true, opacity: .9,
  }))
  trace.frustumCulled = false
  trace.renderOrder = 8
  root.add(trace)
  const seeds = Array.from({ length: count }, (_, i) => [noise(i * 3), noise(i * 3 + 1), noise(i * 3 + 2)])

  return {
    update(state: EngineState, timing: Timing, options: SceneOptions, pixelRatio: number) {
      const flow = options.mode === 'flow'
      trace.visible = flow && options.particles > 0
      if (trace.visible) {
        const selected = state.cylinders[options.cylinder - 1]
        const window = valveWindow('exhaust', timing)
        const n = Math.ceil(160 * options.particles)
        trace.material.size = options.vehicleScope ? .022 : .0025
        let visible = 0
        for (let i = 0; i < n; i++) {
          // Emit only through an open valve. Once released a parcel keeps
          // moving downstream, including after its cylinder closes the valve.
          const emission = window.open + (i + .5) / n * timing.duration
          const progress = wrap(selected.phase - emission, 720) / 400
          if (progress >= 1) continue
          const route = routes[options.cylinder - 1][i % 2]
          route.getPointAt(progress, sample)
          const spread = progress > .94 ? .001 + (progress - .94) * .55 : .001
          tracers[visible * 3] = sample.x + (noise(i) - .5) * spread
          tracers[visible * 3 + 1] = sample.y + (noise(i + n) - .5) * spread
          tracers[visible * 3 + 2] = sample.z
          visible++
        }
        traceGeometry.setDrawRange(0, visible)
        tracePosition.needsUpdate = true
      }
      const active = flow || options.mode === 'cutaway' || options.mode === 'combustion' || options.mode === 'xray'
      cloud.visible = active && options.particles > 0
      shader.uniforms.densityScale.value = pixelRatio
      let slot = 0
      for (const [c, cylinder] of state.cylinders.entries()) {
        const focused = (!flow && options.mode !== 'combustion') || cylinder.id === options.cylinder
        const fired = ignitionAge(cylinder.phase, timing)
        const sparked = fired < sparkDuration
        const burning = fired < burnDuration
        const burnProgress = fired / burnDuration
        const flash = burning ? 1 - burnProgress : 0
        sparks[c].intensity = focused && active ? (sparked ? .29 : .23) * flash : 0
        filaments[c].visible = active && focused && sparked
        filaments[c].material.opacity = 1 - Math.min(1, fired / (sparkDuration * 1.8))
        if (!cloud.visible || !focused) continue
        const n = Math.floor(110 * options.particles)
        const stroke = Math.floor(cylinder.phase / 180)
        const crown = cylinder.pinY + dimensions.crownAbovePin
        const height = Math.max(.002, valveSeat.height - crown)
        const intakeDirection = intakeFlow(cylinder.phase, timing)
        for (let i = 0; i < n; i++) {
          const [u, v, w] = seeds[c * 110 + i]
          const travel = wrap(w + cylinder.phase / 70, 1)
          const theta = (u + cylinder.phase / 800) * Math.PI * 2
          const radius = Math.sqrt(v) * specification.bore * .40
          const startX = cylinderX(cylinder.id)
          let color = palette[stroke]
          let x = startX + radius * Math.cos(theta)
          let y = crown + height * (.10 + w * .88)
          let z = radius * Math.sin(theta)
          let glow = [.12, .32, .66, .35][stroke]
          const branch = curves[c][i % 2]
          if (burning) {
            // A front spreads from the plug while the piston moves away. All
            // points come from the flame during this window, including at wrap.
            if (sparked && i >= 14) continue
            const spread = (.002 + specification.bore * .42 * burnProgress ** .72) * (.48 + .52 * v)
            x = startX + Math.cos(theta) * spread
            z = Math.sin(theta) * spread
            y = Math.max(crown + .001, sparkHeight - (.002 + height * .83 * burnProgress) * w)
            color = sparked ? flameWhite : v > .66 ? flameOrange : flameGold
            glow = (.33 + .25 * Math.sin(burnProgress * Math.PI)) * Math.min(1, flash * 4)
          } else if (i >= n * .70) {
            if (cylinder.intake <= 0) continue
            branch.intake.getPoint(intakeDirection < 0 ? 1 - travel : travel, sample)
            x = sample.x + (u - .5) * .009
            y = sample.y + (v - .5) * .008
            z = sample.z
            glow = Math.min(1, cylinder.intake / .0026) * Math.abs(intakeDirection) * (.45 + travel * .28)
            color = intakeDirection < 0 ? palette[1] : palette[2]
          } else if (i >= n * .52) {
            // The pressure release begins while the piston is still descending.
            if (flow || cylinder.exhaust <= 0) continue
            branch.exhaust.getPoint(travel, sample)
            x = sample.x + (u - .5) * .010
            y = sample.y + (v - .5) * .008
            z = sample.z
            glow = Math.min(1, cylinder.exhaust / .0026) * (.78 - travel * .26)
            color = palette[1]
          } else if (stroke === 0) {
            glow *= .55 + .45 * Math.exp(-cylinder.phase / 100)
          }
          positions.set([x, y, z], slot * 3)
          colors.set([color.r, color.g, color.b], slot * 3)
          strength[slot++] = glow * (.45 + u * .55)
        }
      }
      geometry.setDrawRange(0, slot)
      for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true
    },
  }
}
