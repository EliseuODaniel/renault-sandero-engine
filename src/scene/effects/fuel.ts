import * as T from 'three'
import { fuelTint, injectorLine } from '../../engine/components/fuel-layout'
import { intakePort } from '../../engine/components/ports'
import { vector } from '../../engine/geometry/shapes'
import type { EngineState } from '../../engine/kinematics/mechanism'
import { cylinderIds, dimensions, valveSeat, wrap } from '../../engine/specifications/b4d'
import { injectionPulse, injectionWindow, intakeFlow, mixtureInflow, type Timing } from '../../engine/timing/cycle'
import type { SceneOptions } from '../view'

const dropletsPerJet = 72
const tint = new T.Color(fuelTint)
const mixtureTint = new T.Color('#56d8ff')
function distribute(n: number) {
  return wrap(Math.sin(n * 127.1 + 17.91) * 43758.5453, 1)
}

function createPortStreamMaterial(colorA: number, colorB: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: {
      uColorA: { value: new T.Color(colorA) },
      uColorB: { value: new T.Color(colorB) },
      uPhase: { value: 0 },
      uEnergy: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uPhase;
      uniform float uEnergy;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float wave = 0.5 + 0.5 * sin((vUv.x * 5.0 - uPhase) * 6.2831853);
        float band = pow(wave, 2.2);
        float edge = 0.35 + 0.65 * abs(vNormalView.z);
        float ends = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        vec3 col = mix(uColorA, uColorB, band * 0.72);
        float alpha = uEnergy * ends * edge * (0.28 + 0.58 * band);
        gl_FragColor = vec4(col * (0.9 + 0.5 * band), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createFuelSpray(scene: T.Scene) {
  const arrowGeo = new T.ConeGeometry(.0046, .012, 10)
  const upAxis = new T.Vector3(0, 1, 0)
  const tangent = new T.Vector3()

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
          gl_PointSize = clamp(resolutionScale * (1.8 + energy * 2.4) / max(.10, -p.z), 2.2, 18.0);
        }
      `,
      fragmentShader: `
        uniform float energy;
        uniform vec3 tint;
        void main() {
          float radius = length(gl_PointCoord * 2.0 - 1.0);
          float alpha = (1.0 - smoothstep(.0, 1.0, radius)) * energy;
          gl_FragColor = vec4(tint * (1.2 + .7 * alpha), alpha);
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

    // Volumetric glowing golden gasoline spray cone from the injector nozzle!
    const mistMaterial = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { energy: { value: 0 }, tint: { value: tint }, phase: { value: 0 } },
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
        uniform float phase;
        varying float axial;
        void main() {
          float fade = smoothstep(0., .22, axial) * (1. - smoothstep(.88, 1., axial));
          float pulse = 0.65 + 0.35 * sin((axial * 6.0 + phase) * 6.28318);
          vec3 col = mix(tint, vec3(1.0, 0.94, 0.72), 0.35 * pulse);
          gl_FragColor = vec4(col, energy * fade * (.42 + .18 * pulse));
          #include <colorspace_fragment>
        }
      `,
    })
    const mist = new T.Mesh(new T.ConeGeometry(.0076, direction.length(), 22, 1, true), mistMaterial)
    mist.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.clone().normalize().negate())
    mist.renderOrder = 6
    scene.add(mist)

    // Volumetric animated intake port flow tubes + gliding 3D directional arrows!
    const guideMaterial = new T.MeshBasicMaterial({ color: 0x58a9b9, opacity: .16,
      side: T.DoubleSide, transparent: true, depthWrite: false })
    const branchCurves = ([-1, 1] as const).map(branch => {
      const points = intakePort(id, branch).slice(-4).map(([x, y, z]) => vector(x, y, z))
      return new T.CatmullRomCurve3(points)
    })
    const guides = branchCurves.map(curve => {
      const guide = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(curve.points.slice(0, -1)), 24, .0085, 14), guideMaterial)
      scene.add(guide)
      return guide
    })

    const streamMaterial = createPortStreamMaterial(0x3bc8ff, 0xffd166)
    const streams = branchCurves.map(curve => {
      const mesh = new T.Mesh(new T.TubeGeometry(curve, 28, .0062, 12, false), streamMaterial)
      mesh.renderOrder = 9
      mesh.visible = false
      scene.add(mesh)
      return mesh
    })
    const arrowMat = new T.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: .94, depthTest: false, depthWrite: false })
    const arrows = branchCurves.map(() => {
      const cone = new T.Mesh(arrowGeo, arrowMat)
      cone.renderOrder = 10
      cone.visible = false
      scene.add(cone)
      return cone
    })

    const light = new T.PointLight(0xffa944, 0, .095, 1.8)
    light.position.copy(start).addScaledVector(direction, .44)
    scene.add(light)
    return {
      start, direction, side, up, droplets, dropletsMaterial, attributes, guides, light, mist, mistMaterial,
      branchCurves, mixture, mixtureMaterial, mixturePositions, streams, streamMaterial, arrows, arrowMat,
    }
  })
  const point = new T.Vector3()
  const seeds = Array.from({ length: dropletsPerJet }, (_, i) =>
    [distribute(i * 3), distribute(i * 3 + 1), distribute(i * 3 + 2)])

  return {
    update(state: EngineState, timing: Timing, options: SceneOptions, pixelRatio: number) {
      if (options.gasFuelFlows === false && !options.guideVisual) {
        for (const jet of jets) {
          for (const guide of jet.guides) guide.visible = false
          jet.light.intensity = 0
          jet.droplets.visible = false
          jet.mist.visible = false
          jet.mixture.visible = false
          for (const s of jet.streams) s.visible = false
          for (const a of jet.arrows) a.visible = false
        }
        return
      }
      const driveFuel = options.guideVisual?.flow === 'fuel-feed'
      const didactic = Boolean(options.didactic)
      const stripped = Boolean(options.stripHousing)
      const systemFuel = options.vehicleScope && !options.guideVisual && options.systemFlows !== false
        && (options.vehicleView === 'fuel' || options.vehicleView === 'overview')
        && (options.mode === 'xray' || options.mode === 'cutaway')
      const inspection = didactic || stripped || options.mode === 'injection' || options.mode === 'flow' || driveFuel || systemFuel
      const visible = inspection || options.mode === 'xray' || options.mode === 'cutaway'
      const window = injectionWindow(timing)
      for (const [index, jet] of jets.entries()) {
        const cylinder = state.cylinders[index]
        const selected = options.cylinder === cylinder.id
        const energy = visible && (options.mode !== 'flow' && !driveFuel && !didactic || selected)
          ? injectionPulse(cylinder.phase, timing) : 0
        const count = Math.ceil(dropletsPerJet * (inspection ? Math.max(.65, options.particles) : options.particles))
        for (const guide of jet.guides) guide.visible = (options.mode === 'injection' || options.mode === 'flow' || driveFuel || didactic) && selected
        jet.light.intensity = inspection ? energy * .036 : 0
        jet.droplets.visible = energy > 0 && count > 0
        jet.mist.visible = inspection && jet.droplets.visible

        const inflow = inspection && selected ? mixtureInflow(cylinder.phase, cylinder.intake, timing) : 0
        const openRatio = Math.min(1, cylinder.intake / Math.max(.001, timing.lift))
        const dir = Math.max(0, intakeFlow(cylinder.phase, timing))
        const streamEnergy = visible
          ? (!didactic && options.mode !== 'injection' && options.mode !== 'flow'
            ? openRatio * dir * .85
            : (selected ? Math.max(inflow, openRatio * dir * .95) : 0))
          : 0

        // Volumetric animated intake stream tubes & gliding 3D arrows passing through the open intake valves!
        const showStream = streamEnergy > .04 && options.particles > 0 && options.mode !== 'isolated' && (options.mode !== 'assembly' || stripped)
        jet.streamMaterial.uniforms.uEnergy.value = streamEnergy
        jet.streamMaterial.uniforms.uPhase.value = wrap(cylinder.phase / 38, 1)
        jet.arrowMat.opacity = Math.min(1, streamEnergy * 1.15)
        for (let b = 0; b < jet.streams.length; b++) {
          jet.streams[b].visible = showStream
          jet.arrows[b].visible = showStream && (didactic || stripped || options.mode === 'injection' || options.mode === 'flow' || options.mode === 'cutaway')
          if (jet.arrows[b].visible) {
            const u = wrap(cylinder.phase / 42 + b * .5, 1)
            jet.branchCurves[b].getPointAt(u, jet.arrows[b].position)
            jet.branchCurves[b].getTangentAt(u, tangent)
            jet.arrows[b].quaternion.setFromUnitVectors(upAxis, tangent.normalize())
          }
        }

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
          jet.mixtureMaterial.uniforms.energy.value = inflow * .90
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
        jet.mistMaterial.uniforms.phase.value = elapsed / 18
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
