import * as T from 'three'
import { cylinderIds, cylinderX, deck, dimensions, specification, valveSeat, wrap } from '../../engine/specifications/b4d'
import { exhaustTubing } from '../../engine/components/vehicle'
import { exhaustPath, intakePort } from '../../engine/components/ports'
import { vector } from '../../engine/geometry/shapes'
import type { EngineState } from '../../engine/kinematics/mechanism'
import { burnDuration, ignitionAge, intakeFlow, sparkDuration, valveWindow, type Timing } from '../../engine/timing/cycle'
import type { SceneOptions } from '../view'

const count = 330
const palette = [0xd0d0cd, 0xe29a68, 0x44bbff, 0x8e94f3].map(c => new T.Color(c))
const flameOrange = new T.Color(0xff5e14)
const flameGold = new T.Color(0xffba4f)
const flameWhite = new T.Color(0xffe9b4)
const chamberIntake = new T.Color(0x3ec8ff)
const chamberCompress = new T.Color(0x74b8ff)
const chamberFlame = new T.Color(0xff8428)
const chamberSmoke = new T.Color(0xc9743c)
const sparkHeight = deck + .001
function noise(i: number) {
  const n = Math.sin(i * 127.1 + 41.13) * 43758.5453
  return n - Math.floor(n)
}
const makeCurve = (points: number[][]) => new T.CatmullRomCurve3(points.map(p => vector(p[0], p[1], p[2])))
const sample = new T.Vector3()
const tangent = new T.Vector3()
const upAxis = new T.Vector3(0, 1, 0)

function createChamberVolumeMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uColor: { value: new T.Color(0x3ec8ff) },
      uTopColor: { value: new T.Color(0x88e6ff) },
      uOpacity: { value: 0 },
      uPhase: { value: 0 },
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
      uniform vec3 uColor;
      uniform vec3 uTopColor;
      uniform float uOpacity;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float swirl = 0.5 + 0.5 * sin(vUv.x * 18.8495 + vUv.y * 9.0 - uPhase * 6.28318);
        float vertical = smoothstep(0.0, 0.16, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float rim = 0.42 + 0.58 * abs(vNormalView.z);
        vec3 col = mix(uColor, uTopColor, vUv.y * 0.65 + swirl * 0.35);
        float alpha = uOpacity * vertical * rim * (0.68 + 0.32 * swirl);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function createExhaustPortStreamMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    uniforms: {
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
      uniform float uPhase;
      uniform float uEnergy;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float wave = 0.5 + 0.5 * sin((vUv.x * 5.0 - uPhase) * 6.2831853);
        float puff = pow(wave, 2.0);
        float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float rim = 0.38 + 0.62 * abs(vNormalView.z);
        vec3 hot = vec3(1.0, 0.56, 0.22);
        vec3 smoke = vec3(0.76, 0.54, 0.42);
        vec3 col = mix(hot, smoke, vUv.x * 0.72);
        float alpha = uEnergy * ends * rim * (0.30 + 0.56 * puff);
        gl_FragColor = vec4(col * (0.95 + 0.4 * puff), alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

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
        gl_PointSize = clamp((3.4 + 4.0 * aStrength) * densityScale / max(0.11, -p.z), 1.8, 28.0);
        particleColor = aColor;
        alpha = aStrength;
      }
    `,
    fragmentShader: `
      varying vec3 particleColor;
      varying float alpha;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.0;
        float core = exp(-d * d * 3.0) * (1.0 - smoothstep(.58, 1.0, d));
        gl_FragColor = vec4(particleColor * (0.72 + core * 1.4), core * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const cloud = new T.Points(geometry, shader)
  cloud.name = 'cylinder-gases'
  cloud.frustumCulled = false
  root.add(cloud)

  // Volumetric 3D gas cylinder inside each combustion chamber!
  const chamberGeo = new T.CylinderGeometry(specification.bore * .445, specification.bore * .445, 1, 24, 1, true)
  const chamberVolumes = cylinderIds.map(id => {
    const material = createChamberVolumeMaterial()
    const mesh = new T.Mesh(chamberGeo, material)
    mesh.position.set(cylinderX(id), deck - .02, 0)
    mesh.renderOrder = 6
    mesh.visible = false
    root.add(mesh)
    return { mesh, material }
  })

  const sparks = cylinderIds.map(id => {
    const light = new T.PointLight(0xff913e, 0, .18, 1.4)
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

  // Volumetric 3D exhaust port streams + gliding 3D directional arrows exiting the open exhaust valves!
  const portArrowGeo = new T.ConeGeometry(.0048, .013, 10)
  const exhaustPortStreams = cylinderIds.map((_id, c) => {
    const material = createExhaustPortStreamMaterial()
    const arrowMat = new T.MeshBasicMaterial({ color: 0xffa65e, transparent: true, opacity: .94, depthTest: false, depthWrite: false })
    const branches = curves[c].map(branch => {
      const tube = new T.Mesh(new T.TubeGeometry(branch.exhaust, 30, .0065, 12, false), material)
      tube.renderOrder = 9
      tube.visible = false
      root.add(tube)
      const arrow = new T.Mesh(portArrowGeo, arrowMat)
      arrow.renderOrder = 10
      arrow.visible = false
      root.add(arrow)
      return { curve: branch.exhaust, tube, arrow }
    })
    return { material, arrowMat, branches }
  })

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
    color: 0x69ffb0, size: .0045, depthWrite: false, depthTest: false, transparent: true, opacity: .94,
  }))
  trace.frustumCulled = false
  trace.renderOrder = 8
  root.add(trace)

  // Vehicle-scale volumetric 3D exhaust tube (thermal gradient + animated gas pulses) + 6 gliding 3D arrows!
  const vehicleExhaustCurve = makeCurve([
    [exhaustPath(2, 1)[5][0], exhaustPath(2, 1)[5][1], exhaustPath(2, 1)[5][2]],
    [exhaustPath(2, 1)[6][0], exhaustPath(2, 1)[6][1], exhaustPath(2, 1)[6][2]],
    [exhaustPath(2, 1)[7][0], exhaustPath(2, 1)[7][1], exhaustPath(2, 1)[7][2]],
    ...front,
    ...middle,
    ...tip,
  ])
  const vehicleExhaustTubeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: T.DoubleSide,
    uniforms: {
      uPhase: { value: 0 },
      uOpacity: { value: .92 },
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
      uniform float uPhase;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float wave = 0.5 + 0.5 * sin((vUv.x * 11.0 - uPhase) * 6.2831853);
        float pulse = pow(wave, 2.2);
        float rim = 0.44 + 0.56 * abs(vNormalView.z);
        vec3 hot = vec3(1.0, 0.52, 0.20);
        vec3 mid = vec3(0.86, 0.62, 0.44);
        vec3 cool = vec3(0.76, 0.80, 0.85);
        vec3 base = vUv.x < 0.28 ? mix(hot, mid, vUv.x / 0.28) : mix(mid, cool, (vUv.x - 0.28) / 0.72);
        vec3 col = mix(base * 0.82, base * 1.45 + vec3(0.12), pulse);
        float alpha = uOpacity * rim * (0.34 + 0.60 * pulse);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const vehicleExhaustTube = new T.Mesh(new T.TubeGeometry(vehicleExhaustCurve, 110, .020, 12, false), vehicleExhaustTubeMat)
  vehicleExhaustTube.name = 'vehicle-exhaust-stream'
  vehicleExhaustTube.frustumCulled = false
  vehicleExhaustTube.renderOrder = 12
  vehicleExhaustTube.visible = false
  root.add(vehicleExhaustTube)

  const exhaustArrowGeo = new T.ConeGeometry(.018, .048, 12)
  const exhaustArrowMat = new T.MeshBasicMaterial({ color: 0xf4a261, transparent: true, opacity: .94, depthTest: false, depthWrite: false })
  const vehicleExhaustArrows = Array.from({ length: 6 }, () => {
    const cone = new T.Mesh(exhaustArrowGeo, exhaustArrowMat)
    cone.renderOrder = 13
    cone.visible = false
    root.add(cone)
    return cone
  })

  // Rich billowing tailpipe smoke plume exiting the rear exhaust tip!
  const plumeCount = 120
  const plumePositions = new Float32Array(plumeCount * 3)
  const plumeSize = new Float32Array(plumeCount)
  const plumeAlpha = new Float32Array(plumeCount)
  const plumeGeometry = new T.BufferGeometry()
  plumeGeometry.setAttribute('position', new T.BufferAttribute(plumePositions, 3).setUsage(T.DynamicDrawUsage))
  plumeGeometry.setAttribute('aSize', new T.BufferAttribute(plumeSize, 1).setUsage(T.DynamicDrawUsage))
  plumeGeometry.setAttribute('aAlpha', new T.BufferAttribute(plumeAlpha, 1).setUsage(T.DynamicDrawUsage))
  const plumeShader = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.NormalBlending,
    uniforms: { densityScale: { value: 1 } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      uniform float densityScale;
      varying float vAlpha;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(aSize * densityScale / max(0.35, -p.z), 6.0, 96.0);
        vAlpha = aAlpha;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float puff = exp(-d * d * 2.2) * (1.0 - smoothstep(0.42, 1.0, d));
        vec3 smokeColor = mix(vec3(0.76, 0.78, 0.82), vec3(0.95, 0.94, 0.92), puff);
        gl_FragColor = vec4(smokeColor, puff * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const plume = new T.Points(plumeGeometry, plumeShader)
  plume.name = 'tailpipe-smoke-plume'
  plume.frustumCulled = false
  plume.renderOrder = 14
  plume.visible = false
  root.add(plume)

  const plumeSeeds = Array.from({ length: plumeCount }, (_, i) => [noise(i * 5 + 1), noise(i * 5 + 2), noise(i * 5 + 3)])
  const seeds = Array.from({ length: count }, (_, i) => [noise(i * 3), noise(i * 3 + 1), noise(i * 3 + 2)])
  const tmpColor = new T.Color()

  return {
    update(state: EngineState, timing: Timing, options: SceneOptions, pixelRatio: number) {
      if (options.gasFuelFlows === false && !options.guideVisual) {
        trace.visible = false
        vehicleExhaustTube.visible = false
        for (const cone of vehicleExhaustArrows) cone.visible = false
        plume.visible = false
        cloud.visible = false
        for (let c = 0; c < cylinderIds.length; c++) {
          sparks[c].intensity = 0
          filaments[c].visible = false
          chamberVolumes[c].mesh.visible = false
          for (const br of exhaustPortStreams[c].branches) {
            br.tube.visible = false
            br.arrow.visible = false
          }
        }
        return
      }
      const flow = options.mode === 'flow'
      const didactic = Boolean(options.didactic)
      trace.visible = flow && options.particles > 0
      if (trace.visible) {
        const selected = state.cylinders[options.cylinder - 1]
        const window = valveWindow('exhaust', timing)
        const n = Math.ceil(160 * options.particles)
        trace.material.size = options.vehicleScope ? .026 : .0040
        let visible = 0
        for (let i = 0; i < n; i++) {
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

      const showVehicleExhaust = options.vehicleScope
        && !options.guideVisual
        && options.systemFlows !== false
        && options.particles > 0
        && (options.vehicleView === 'overview' || options.vehicleView === 'exhaust')
        && (options.mode === 'xray' || options.mode === 'cutaway' || options.mode === 'assembly')
      const seeInsidePipe = showVehicleExhaust && (options.mode === 'xray' || options.mode === 'cutaway')
      vehicleExhaustTube.visible = seeInsidePipe
      for (const cone of vehicleExhaustArrows) cone.visible = seeInsidePipe
      plume.visible = showVehicleExhaust
      if (seeInsidePipe) {
        const advance = wrap(state.angle / 480, 1)
        vehicleExhaustTubeMat.uniforms.uPhase.value = advance * 11
        for (let i = 0; i < vehicleExhaustArrows.length; i++) {
          const u = wrap(i / vehicleExhaustArrows.length + advance, 1)
          const cone = vehicleExhaustArrows[i]
          vehicleExhaustCurve.getPointAt(u, cone.position)
          vehicleExhaustCurve.getTangentAt(u, tangent)
          cone.quaternion.setFromUnitVectors(upAxis, tangent.normalize())
        }
      }
      if (plume.visible) {
        plumeShader.uniforms.densityScale.value = pixelRatio
        const n = Math.max(36, Math.ceil(plumeCount * options.particles))
        const stream = wrap(state.angle / 210, 1)
        const dirX = exit[0] - tip[1][0]
        const dirY = exit[1] - tip[1][1]
        const dirZ = exit[2] - tip[1][2]
        const norm = Math.hypot(dirX, dirY, dirZ) || 1
        const vx = dirX / norm, vy = dirY / norm, vz = dirZ / norm
        for (let i = 0; i < n; i++) {
          const [u, v, w] = plumeSeeds[i]
          const age = wrap(i / n + stream, 1)
          const travel = age * .86
          const spread = .018 + age * age * .20
          const swirl = age * 4.4 + u * Math.PI * 2
          const rise = age * age * .26
          plumePositions[i * 3] = exit[0] + vx * travel + Math.cos(swirl) * spread * (.4 + .6 * v)
          plumePositions[i * 3 + 1] = exit[1] + vy * travel + rise + Math.sin(swirl) * spread * .55
          plumePositions[i * 3 + 2] = exit[2] + vz * travel + (w - .5) * .05
          plumeSize[i] = 36 + age * 105 * (.75 + .5 * w)
          plumeAlpha[i] = Math.sin(Math.min(1, age * 4.2) * Math.PI / 2) * (1 - age) * (1 - age * .3) * .64
        }
        plumeGeometry.setDrawRange(0, n)
        for (const attr of Object.values(plumeGeometry.attributes)) attr.needsUpdate = true
      }

      const driveGas = options.guideVisual?.flow === 'intake-air' || options.guideVisual?.flow === 'power-stroke'
      const stripped = Boolean(options.stripHousing)
      const active = didactic || stripped || flow || options.mode === 'cutaway' || options.mode === 'combustion' || options.mode === 'xray' || driveGas
      cloud.visible = active && options.particles > 0
      shader.uniforms.densityScale.value = pixelRatio
      let slot = 0
      for (const [c, cylinder] of state.cylinders.entries()) {
        const focused = (!flow && options.mode !== 'combustion' && !driveGas && !didactic) || cylinder.id === options.cylinder
        const fired = ignitionAge(cylinder.phase, timing)
        const sparked = fired < sparkDuration
        const burning = fired < burnDuration
        const burnProgress = fired / burnDuration
        const flash = burning ? 1 - burnProgress : 0
        sparks[c].intensity = focused && active ? (sparked ? .42 : .28) * flash : 0
        filaments[c].visible = active && focused && sparked
        filaments[c].material.opacity = 1 - Math.min(1, fired / (sparkDuration * 1.8))

        const crown = cylinder.pinY + dimensions.crownAbovePin
        const height = Math.max(.004, valveSeat.height - crown)
        const stroke = Math.floor(cylinder.phase / 180)

        // Update 3D Volumetric Cylinder Gas Chamber!
        const vol = chamberVolumes[c]
        const showVolume = active && focused && options.particles > 0 && !options.vehicleScope && options.mode !== 'isolated'
        vol.mesh.visible = showVolume
        if (showVolume) {
          vol.mesh.scale.set(1, height, 1)
          vol.mesh.position.set(cylinderX(cylinder.id), crown + height * .5, 0)
          vol.material.uniforms.uPhase.value = wrap(cylinder.phase / 120, 1)
          let opacity = 0
          if (burning) {
            vol.material.uniforms.uColor.value.copy(chamberFlame)
            vol.material.uniforms.uTopColor.value.copy(flameWhite)
            opacity = (.42 + .36 * Math.sin(burnProgress * Math.PI)) * (didactic ? 1.15 : .88)
          } else if (stroke === 0) {
            const coolT = Math.min(1, cylinder.phase / 170)
            tmpColor.copy(chamberFlame).lerp(chamberSmoke, coolT)
            vol.material.uniforms.uColor.value.copy(tmpColor)
            vol.material.uniforms.uTopColor.value.copy(flameGold).lerp(chamberSmoke, coolT)
            opacity = (.36 - .10 * coolT) * (didactic ? 1.15 : .8)
          } else if (stroke === 1) {
            vol.material.uniforms.uColor.value.copy(chamberSmoke)
            vol.material.uniforms.uTopColor.value.setHex(0xe89c5e)
            opacity = (.36 + .20 * (1 - (cylinder.phase - 180) / 180)) * (didactic ? 1.15 : .82)
          } else if (stroke === 2) {
            vol.material.uniforms.uColor.value.copy(chamberIntake)
            vol.material.uniforms.uTopColor.value.setHex(0x88ebff)
            opacity = (.28 + .24 * ((cylinder.phase - 360) / 180)) * (didactic ? 1.15 : .82)
          } else {
            const comp = (cylinder.phase - 540) / 180
            vol.material.uniforms.uColor.value.copy(chamberIntake).lerp(chamberCompress, comp)
            vol.material.uniforms.uTopColor.value.setHex(0xbbeeff)
            opacity = (.36 + .34 * comp) * (didactic ? 1.15 : .85)
          }
          vol.material.uniforms.uOpacity.value = Math.min(.72, opacity)
        }

        // Update 3D Volumetric Exhaust Port Streams & gliding 3D directional arrows!
        const exStream = exhaustPortStreams[c]
        const exOpen = Math.min(1, cylinder.exhaust / Math.max(.001, timing.lift))
        const showExPort = active && focused && exOpen > .03 && options.particles > 0 && options.mode !== 'isolated'
        exStream.material.uniforms.uEnergy.value = exOpen * (didactic || flow ? 1.0 : .85)
        exStream.material.uniforms.uPhase.value = wrap(cylinder.phase / 42, 1)
        exStream.arrowMat.opacity = Math.min(1, exOpen * 1.15)
        for (let b = 0; b < exStream.branches.length; b++) {
          const br = exStream.branches[b]
          br.tube.visible = showExPort
          br.arrow.visible = showExPort && (didactic || stripped || flow || options.mode === 'cutaway' || options.mode === 'xray')
          if (br.arrow.visible) {
            const u = wrap(cylinder.phase / 46 + b * .5, 1)
            br.curve.getPointAt(u, br.arrow.position)
            br.curve.getTangentAt(u, tangent)
            br.arrow.quaternion.setFromUnitVectors(upAxis, tangent.normalize())
          }
        }

        if (!cloud.visible || !focused) continue
        const n = Math.floor(110 * options.particles)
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
          let glow = [.16, .42, .72, .42][stroke]
          const branch = curves[c][i % 2]
          if (burning) {
            if (sparked && i >= 14) continue
            const spread = (.002 + specification.bore * .42 * burnProgress ** .72) * (.48 + .52 * v)
            x = startX + Math.cos(theta) * spread
            z = Math.sin(theta) * spread
            y = Math.max(crown + .001, sparkHeight - (.002 + height * .83 * burnProgress) * w)
            color = sparked ? flameWhite : v > .66 ? flameOrange : flameGold
            glow = (.38 + .28 * Math.sin(burnProgress * Math.PI)) * Math.min(1, flash * 4)
          } else if (i >= n * .70) {
            if (cylinder.intake <= 0) continue
            branch.intake.getPoint(intakeDirection < 0 ? 1 - travel : travel, sample)
            x = sample.x + (u - .5) * .009
            y = sample.y + (v - .5) * .008
            z = sample.z
            glow = Math.min(1, cylinder.intake / .0024) * Math.abs(intakeDirection) * (.56 + travel * .30)
            color = intakeDirection < 0 ? palette[1] : palette[2]
          } else if (i >= n * .52) {
            if (flow || cylinder.exhaust <= 0) continue
            branch.exhaust.getPoint(travel, sample)
            x = sample.x + (u - .5) * .011
            y = sample.y + (v - .5) * .009
            z = sample.z
            glow = Math.min(1, cylinder.exhaust / .0024) * (.92 - travel * .22)
            color = palette[1]
          } else if (stroke === 0) {
            glow *= .55 + .45 * Math.exp(-cylinder.phase / 100)
          }
          positions.set([x, y, z], slot * 3)
          colors.set([color.r, color.g, color.b], slot * 3)
          strength[slot++] = glow * (.48 + u * .52)
        }
      }
      geometry.setDrawRange(0, slot)
      for (const attribute of Object.values(geometry.attributes)) attribute.needsUpdate = true
    },
  }
}
