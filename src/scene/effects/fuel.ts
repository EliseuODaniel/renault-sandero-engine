import * as T from 'three'
import { fuelTint, injectorLine } from '../../engine/components/fuel-layout'
import { intakePort } from '../../engine/components/ports'
import { vector } from '../../engine/geometry/shapes'
import type { EngineState } from '../../engine/kinematics/mechanism'
import { cylinderIds, dimensions, valveSeat, wrap } from '../../engine/specifications/b4d'
import { injectionPulse, injectionWindow, mixtureInflow, type Timing } from '../../engine/timing/cycle'
import type { SceneOptions } from '../view'

const dropletsPerJet = 72
const tint = new T.Color(fuelTint)
const mixtureTint = new T.Color('#69d6ff')
function distribute(n: number) {
  return wrap(Math.sin(n * 127.1 + 17.91) * 43758.5453, 1)
}

export function createFuelSpray(scene: T.Scene) {
  const jets = cylinderIds.map(id => {
    const { nozzle, throat } = injectorLine(id)
    const start = vector(nozzle.x, nozzle.y, nozzle.z)
    const direction = vector(throat.x, throat.y, throat.z).sub(start)
    const side = new T.Vector3(1, 0, 0)
    const up = direction.clone().cross(side).normalize()
    const pointPositions = new Float32Array(dropletsPerJet * 3)
    const attributes = new T.BufferAttribute(pointPositions, 3).setUsage(T.DynamicDrawUsage)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', attributes)
    const dropletsMaterial = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { energy: { value: 0 }, tint: { value: tint }, resolutionScale: { value: 1 } },
      vertexShader: `
        uniform float energy;
        uniform float resolutionScale;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          gl_PointSize = clamp(resolutionScale * (1.0 + energy * 1.5) / max(.12, -p.z), 1.5, 13.0);
        }
      `,
      fragmentShader: `
        uniform float energy;
        uniform vec3 tint;
        void main() {
          float radius = length(gl_PointCoord * 2.0 - 1.0);
          float alpha = (1.0 - smoothstep(.0, 1.0, radius)) * energy;
          gl_FragColor = vec4(tint * (1.15 + .6 * alpha), alpha);
          #include <colorspace_fragment>
        }
      `,
    })
    const mixturePositions = new T.BufferAttribute(new Float32Array(dropletsPerJet * 3), 3).setUsage(T.DynamicDrawUsage)
    const mixtureGeometry = new T.BufferGeometry().setAttribute('position', mixturePositions)
    const mixtureMaterial = dropletsMaterial.clone()
    mixtureMaterial.uniforms.tint.value = mixtureTint
    const mixture = new T.Points(mixtureGeometry, mixtureMaterial)
    mixture.name = 'intake-mixture'
    mixture.frustumCulled = false
    mixture.renderOrder = 7
    scene.add(mixture)

    const droplets = new T.Points(geometry, dropletsMaterial)
    droplets.name = 'port-spray'
    droplets.frustumCulled = false
    droplets.renderOrder = 6
    scene.add(droplets)

    const mistMaterial = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { energy: { value: 0 }, tint: { value: tint } },
      vertexShader: `
        varying float axial;
        void main() {
          axial = uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `,
      fragmentShader: `
        uniform float energy;
        uniform vec3 tint;
        varying float axial;
        void main() {
          float fade = smoothstep(0., .3, axial) * (1. - smoothstep(.92, 1., axial));
          gl_FragColor = vec4(tint, energy * fade * .14);
          #include <colorspace_fragment>
        }
      `,
    })
    const mist = new T.Mesh(new T.ConeGeometry(.0054, direction.length(), 20, 1, true), mistMaterial)
    mist.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.clone().normalize().negate())
    mist.renderOrder = 5
    scene.add(mist)

    // Very faint duct surfaces reveal where the fuel passes in the inspection view.
    const guideMaterial = new T.MeshBasicMaterial({ color: 0x58a9b9, opacity: .14,
      side: T.DoubleSide, transparent: true, depthWrite: false })
    const branchCurves = ([-1, 1] as const).map(branch => {
      const points = intakePort(id, branch).slice(-4).map(([x, y, z]) => vector(x, y, z))
      return new T.CatmullRomCurve3(points)
    })
    const guides = branchCurves.map(curve => {
      const guide = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(curve.points.slice(0, -1)), 24, .008, 14), guideMaterial)
      scene.add(guide)
      return guide
    })
    const light = new T.PointLight(0xffa944, 0, .078, 2)
    light.position.copy(start).addScaledVector(direction, .44)
    scene.add(light)
    return { start, direction, side, up, droplets, dropletsMaterial, attributes, guides, light, mist, mistMaterial,
      branchCurves, mixture, mixtureMaterial, mixturePositions }
  })
  const point = new T.Vector3()
  const seeds = Array.from({ length: dropletsPerJet }, (_, i) =>
    [distribute(i * 3), distribute(i * 3 + 1), distribute(i * 3 + 2)])

  return {
    update(state: EngineState, timing: Timing, options: SceneOptions, pixelRatio: number) {
      const driveFuel = options.guideVisual?.flow === 'fuel-feed'
      const systemFuel = options.vehicleScope && !options.guideVisual && options.systemFlows !== false
        && (options.vehicleView === 'fuel' || options.vehicleView === 'overview')
        && (options.mode === 'xray' || options.mode === 'cutaway')
      const inspection = options.mode === 'injection' || options.mode === 'flow' || driveFuel || systemFuel
      const visible = inspection || options.mode === 'xray' || options.mode === 'cutaway'
      const window = injectionWindow(timing)
      for (const [index, jet] of jets.entries()) {
        const cylinder = state.cylinders[index]
        const selected = options.cylinder === cylinder.id
        const energy = visible && (options.mode !== 'flow' && !driveFuel || selected) ? injectionPulse(cylinder.phase, timing) : 0
        const count = Math.ceil(dropletsPerJet * (inspection ? Math.max(.55, options.particles) : options.particles))
        for (const guide of jet.guides) guide.visible = (options.mode === 'injection' || options.mode === 'flow' || driveFuel) && selected
        jet.light.intensity = inspection ? energy * .025 : 0
        jet.droplets.visible = energy > 0 && count > 0
        jet.mist.visible = inspection && jet.droplets.visible
        const inflow = inspection && selected ? mixtureInflow(cylinder.phase, cylinder.intake, timing) : 0
        jet.mixture.visible = inflow > 0 && count > 0
        if (jet.mixture.visible) {
          const crown = cylinder.pinY + dimensions.crownAbovePin
          const endY = Math.min(valveSeat.height - .004, crown + .007)
          for (let i = 0; i < count; i++) {
            const [u, v, w] = seeds[i]
            const travel = wrap(w + cylinder.phase / 37, 1)
            jet.branchCurves[i % 2].getPoint(Math.min(1, travel * 1.44), point)
            const descent = Math.max(0, (travel - .695) / .305)
            point.y += (endY - point.y) * descent
            point.x += (u - .5) * (.003 + .016 * descent)
            point.z += (v - .5) * (.003 + .009 * descent)
            jet.mixturePositions.setXYZ(i, point.x, point.y, point.z)
          }
          jet.mixturePositions.needsUpdate = true
          jet.mixtureMaterial.uniforms.energy.value = inflow * .76
          jet.mixtureMaterial.uniforms.resolutionScale.value = pixelRatio
          jet.mixture.geometry.setDrawRange(0, count)
        }
        if (!jet.droplets.visible) continue
        const elapsed = wrap(cylinder.phase - window.start, 720)
        const front = Math.min(1, elapsed / 17)
        const back = Math.max(0, (elapsed - window.duration + 16) / 16)
        jet.mist.position.copy(jet.start).addScaledVector(jet.direction, (front + back) / 2)
        jet.mist.scale.set(front, front - back, front)
        jet.mistMaterial.uniforms.energy.value = energy
        for (let i = 0; i < count; i++) {
          const [u, v, w] = seeds[i]
          const travel = back + wrap(w + elapsed / 19, 1) * (front - back)
          const angle = 2 * Math.PI * u + w * .5
          const spread = Math.sqrt(v) * (.00035 + .0053 * travel)
          point.copy(jet.start).addScaledVector(jet.direction, travel)
          point.addScaledVector(jet.side, Math.cos(angle) * spread)
          point.addScaledVector(jet.up, Math.sin(angle) * spread)
          jet.attributes.setXYZ(i, point.x, point.y, point.z)
        }
        jet.attributes.needsUpdate = true
        jet.dropletsMaterial.uniforms.energy.value = energy
        jet.dropletsMaterial.uniforms.resolutionScale.value = pixelRatio
        jet.droplets.geometry.setDrawRange(0, count)
      }
    },
  }
}
