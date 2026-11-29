import * as T from 'three'
import { mainBearingPositions, oilRoutes, oilStages, type OilStage } from '../../engine/components/lubrication'
import type { EngineState } from '../../engine/kinematics/mechanism'
import { cylinderIds, cylinderX, dimensions, specification, wrap } from '../../engine/specifications/b4d'

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 59.37) * 43758.5453
  return x - Math.floor(x)
}

function createOilTubeMaterial(color: number, repeats: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uColor: { value: new T.Color(color) },
      uPhase: { value: 0 },
      uOpacity: { value: .72 },
      uRepeats: { value: repeats },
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
      uniform float uPhase;
      uniform float uOpacity;
      uniform float uRepeats;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float wave = 0.5 + 0.5 * sin((vUv.x * uRepeats - uPhase) * 6.2831853);
        float pulse = pow(wave, 2.4);
        float core = 0.45 + 0.55 * abs(vNormalView.z);
        vec3 col = mix(uColor * 0.85, uColor * 1.45 + vec3(0.14), pulse);
        gl_FragColor = vec4(col, uOpacity * (0.30 + 0.66 * pulse) * core);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createLubrication(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Circuito de lubrificação'
  scene.add(group)

  // 1. Animated sloshing 3D golden-amber oil sump bath!
  const sumpGeo = new T.BoxGeometry(.256, .026, .108, 22, 2, 10)
  const sumpMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uPhase: { value: 0 },
      uOpacity: { value: .78 },
      uHighlight: { value: 0 },
    },
    vertexShader: `
      uniform float uPhase;
      varying float vTop;
      varying float vWave;
      void main() {
        vec3 pos = position;
        float isTop = step(0.005, pos.y);
        float wave = (sin(pos.x * 36.0 + uPhase * 2.0) * 0.0028 + cos(pos.z * 48.0 - uPhase * 1.4) * 0.0018) * isTop;
        pos.y += wave;
        vTop = isTop;
        vWave = wave * 200.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform float uHighlight;
      varying float vTop;
      varying float vWave;
      void main() {
        vec3 deep = vec3(0.58, 0.31, 0.04);
        vec3 honey = vec3(0.95, 0.67, 0.14);
        vec3 sheen = vec3(1.0, 0.88, 0.48);
        vec3 col = mix(deep, honey, 0.35 + 0.65 * vTop);
        col = mix(col, sheen, clamp(vTop * (0.28 + 0.32 * uHighlight + 0.25 * vWave), 0.0, 0.85));
        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const reservoir = new T.Mesh(sumpGeo, sumpMat)
  reservoir.name = 'Óleo no fundo do cárter'
  reservoir.position.set(0, -.097, -.005)
  reservoir.renderOrder = 5
  group.add(reservoir)

  // 2. 3D Cylinder Wall Oil-Film Sleeves (strictly BELOW each piston's 3rd oil control ring!).
  const wallFilmGeo = new T.CylinderGeometry(specification.bore * .492, specification.bore * .492, 1, 28, 1, true)
  const wallFilmMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uOpacity: { value: .45 },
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
      uniform float uOpacity;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float streak = 0.5 + 0.5 * sin(vUv.x * 37.699 + vUv.y * 8.0 + uPhase * 4.0);
        float rim = 1.0 - abs(vNormalView.z) * 0.55;
        float topEdge = smoothstep(0.92, 1.0, vUv.y);
        vec3 oilCol = mix(vec3(0.92, 0.60, 0.12), vec3(1.0, 0.86, 0.44), topEdge * 0.75 + streak * 0.25);
        float alpha = uOpacity * rim * (0.55 + 0.35 * streak + 0.35 * topEdge);
        gl_FragColor = vec4(oilCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const wallFilms = cylinderIds.map(id => {
    const mesh = new T.Mesh(wallFilmGeo, wallFilmMat)
    mesh.position.set(cylinderX(id), .10, 0)
    mesh.renderOrder = 6
    mesh.visible = false
    group.add(mesh)
    return mesh
  })

  // 3. Subtle 3D Hydrodynamic Oil-Film Rings encircling crankpins (moentes) and piston wrist pins,
  // plus dynamic oil-feed passages showing HOW pressurized oil reaches both journals when highlighted!
  const crankRingGeo = new T.TorusGeometry(.021, .00105, 10, 28)
  const wristRingGeo = new T.TorusGeometry(.0125, .00085, 10, 24)
  const bearingRingMat = new T.MeshBasicMaterial({
    color: 0xffd25e,
    transparent: true,
    opacity: .22,
    depthTest: true,
    depthWrite: false,
  })
  const crankPinRings = cylinderIds.map(id => {
    const ring = new T.Mesh(crankRingGeo, bearingRingMat)
    ring.rotation.y = Math.PI / 2
    ring.position.set(cylinderX(id), 0, 0)
    ring.renderOrder = 10
    ring.visible = false
    group.add(ring)
    return ring
  })
  const wristPinRings = cylinderIds.map(id => {
    const ring = new T.Mesh(wristRingGeo, bearingRingMat)
    ring.rotation.y = Math.PI / 2
    ring.position.set(cylinderX(id), .14, 0)
    ring.renderOrder = 10
    ring.visible = false
    group.add(ring)
    return ring
  })

  // Dynamic oil-feed channels (visible when lubrication is highlighted):
  // A) Drilled internal crankshaft passage: main bearing -> rotating crankpin (moente)
  // B) Directed spray/splash feed: crankpin / lower jet -> piston wrist pin (pino do pistão)
  const unitFeedGeo = new T.CylinderGeometry(.0021, .0021, 1, 10)
  const feedMat = new T.MeshBasicMaterial({
    color: 0xffc845,
    transparent: true,
    opacity: .72,
    depthTest: false,
    depthWrite: false,
  })
  const feedPulseGeo = new T.SphereGeometry(.0038, 10, 10)
  const feedPulseMat = new T.MeshBasicMaterial({
    color: 0xffe896,
    transparent: true,
    opacity: .95,
    depthTest: false,
    depthWrite: false,
  })
  const feedArrowGeo = new T.ConeGeometry(.0052, .013, 10)
  const feedArrowMat = new T.MeshBasicMaterial({
    color: 0xffd966,
    transparent: true,
    opacity: .95,
    depthTest: false,
    depthWrite: false,
  })
  const feedUp = new T.Vector3(0, 1, 0)
  const feedFrom = new T.Vector3()
  const feedTo = new T.Vector3()
  const feedDelta = new T.Vector3()
  const feedDir = new T.Vector3()

  function createDynamicFeed(pulseCount: number) {
    const tube = new T.Mesh(unitFeedGeo, feedMat)
    tube.renderOrder = 11
    tube.visible = false
    group.add(tube)
    const arrow = new T.Mesh(feedArrowGeo, feedArrowMat)
    arrow.renderOrder = 12
    arrow.visible = false
    group.add(arrow)
    const pulses = Array.from({ length: pulseCount }, () => {
      const dot = new T.Mesh(feedPulseGeo, feedPulseMat)
      dot.renderOrder = 12
      dot.visible = false
      group.add(dot)
      return dot
    })
    return { tube, arrow, pulses }
  }

  function updateDynamicFeed(
    feed: ReturnType<typeof createDynamicFeed>,
    visible: boolean,
    from: T.Vector3,
    to: T.Vector3,
    phase: number,
  ) {
    feed.tube.visible = visible
    feed.arrow.visible = visible
    for (const dot of feed.pulses) dot.visible = visible
    if (!visible) return
    feedDelta.subVectors(to, from)
    const len = feedDelta.length()
    if (len < 1e-4) {
      feed.tube.visible = false
      feed.arrow.visible = false
      for (const dot of feed.pulses) dot.visible = false
      return
    }
    feedDir.copy(feedDelta).divideScalar(len)
    feed.tube.position.copy(from).addScaledVector(feedDelta, .5)
    feed.tube.scale.set(1, len, 1)
    feed.tube.quaternion.setFromUnitVectors(feedUp, feedDir)

    const arrowU = .52 + .26 * wrap(phase, 1)
    feed.arrow.position.copy(from).addScaledVector(feedDelta, arrowU)
    feed.arrow.quaternion.setFromUnitVectors(feedUp, feedDir)

    for (let i = 0; i < feed.pulses.length; i++) {
      const u = wrap(i / feed.pulses.length + phase, 1)
      feed.pulses[i].position.copy(from).addScaledVector(feedDelta, u)
    }
  }

  const crankFeeds = cylinderIds.map(() => createDynamicFeed(2))
  const wristFeeds = cylinderIds.map(() => createDynamicFeed(3))

  // 4. 3D Round Golden Oil Splash Droplets rising from the sloshing sump onto rods & piston undersides!
  const splashCount = 72
  const splashPositions = new Float32Array(splashCount * 3)
  const splashGeo = new T.BufferGeometry()
  const splashPosAttr = new T.BufferAttribute(splashPositions, 3).setUsage(T.DynamicDrawUsage)
  splashGeo.setAttribute('position', splashPosAttr)
  const splashMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uSize: { value: 9.0 },
      uOpacity: { value: .88 },
    },
    vertexShader: `
      uniform float uSize;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(uSize / max(0.18, -p.z), 3.0, 14.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = 1.0 - smoothstep(0.25, 1.0, d);
        vec3 col = mix(vec3(0.95, 0.65, 0.14), vec3(1.0, 0.92, 0.58), core);
        gl_FragColor = vec4(col, core * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const splashPoints = new T.Points(splashGeo, splashMat)
  splashPoints.frustumCulled = false
  splashPoints.renderOrder = 7
  splashPoints.visible = false
  group.add(splashPoints)
  const splashSeeds = Array.from({ length: splashCount }, (_, i) => [hash(i * 4 + 1), hash(i * 4 + 2), hash(i * 4 + 3), hash(i * 4 + 4)])

  // 5. Volumetric animated 3D oil gallery tubes + gliding 3D directional arrowheads!
  const arrowHead = new T.ConeGeometry(.0058, .016, 10)
  const up = new T.Vector3(0, 1, 0)
  const tangent = new T.Vector3()
  const paths = oilRoutes.map(({ stage, points }) => {
    const vertices = points.map(p => new T.Vector3(...p))
    const curve = new T.CatmullRomCurve3(vertices, false, 'catmullrom', .12)
    const length = curve.getLength()
    const color = oilStages[stage].color
    const radius = stage === 'suction' ? .0036 : .0028
    const repeats = Math.max(2, length * 14)
    const tubeMat = createOilTubeMaterial(color, repeats)
    const tube = new T.Mesh(new T.TubeGeometry(curve, Math.max(16, Math.round(length * 90)), radius, 8, false), tubeMat)
    tube.renderOrder = 8
    const arrowMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: .92, depthTest: false, depthWrite: false })
    const arrowCount = length > .16 ? 2 : 1
    const arrows = Array.from({ length: arrowCount }, () => {
      const cone = new T.Mesh(arrowHead, arrowMat)
      cone.renderOrder = 10
      group.add(cone)
      return cone
    })
    group.add(tube)
    return { stage, curve, length, tube, tubeMat, arrows, arrowMat }
  })

  return (
    visible: boolean,
    angle: number,
    selection: OilStage | 'all',
    highlight: boolean,
    state?: EngineState,
    didacticCylinder?: number,
  ) => {
    group.visible = visible
    if (!visible) return

    const rad = angle * Math.PI / 180
    const hasCylinderOil = didacticCylinder !== undefined
    sumpMat.uniforms.uPhase.value = rad
    sumpMat.uniforms.uOpacity.value = highlight || hasCylinderOil ? .88 : .68
    sumpMat.uniforms.uHighlight.value = highlight || hasCylinderOil ? 1 : 0

    // Animate 3D cylinder wall oil film strictly below each piston's 3rd oil control ring + subtle bearing rings!
    const showCylinderOil = Boolean(state && (highlight || hasCylinderOil))
    wallFilmMat.uniforms.uOpacity.value = highlight ? .62 : .38
    wallFilmMat.uniforms.uPhase.value = wrap(angle / 360, 1)
    bearingRingMat.opacity = highlight ? .66 : .20
    bearingRingMat.depthTest = !highlight
    splashPoints.visible = showCylinderOil
    splashMat.uniforms.uSize.value = highlight ? 4.8 : 3.6
    splashMat.uniforms.uOpacity.value = highlight ? .95 : .78

    if (state) {
      const feedPhase = wrap(angle / 180, 1)
      const showPressureFeeds = highlight && (selection === 'all' || selection === 'pressure')
      for (let c = 0; c < cylinderIds.length; c++) {
        const cyl = state.cylinders[c]
        const activeCyl = showCylinderOil && (!didacticCylinder || cyl.id === didacticCylinder)
        const cx = cylinderX(cyl.id)
        const film = wallFilms[c]
        const oilRingY = cyl.pinY + dimensions.crownAbovePin - .015
        const linerBotY = .062
        const filmH = oilRingY - linerBotY
        film.visible = activeCyl && filmH > .005
        if (film.visible) {
          film.scale.set(1, filmH, 1)
          film.position.set(cx, linerBotY + filmH * .5, 0)
        }
        crankPinRings[c].visible = activeCyl
        wristPinRings[c].visible = activeCyl
        if (activeCyl) {
          crankPinRings[c].position.set(cx, cyl.crankY, cyl.crankZ)
          wristPinRings[c].position.set(cx, cyl.pinY, 0)
        }

        // When lubrication is highlighted, show clearly HOW oil arrives:
        // 1) Main bearing journal -> drilled crankshaft passage -> rotating crankpin (bronzina de biela)
        const feedVisible = activeCyl && showPressureFeeds
        feedFrom.set(mainBearingPositions[c], 0, 0)
        feedTo.set(cx, cyl.crankY, cyl.crankZ)
        updateDynamicFeed(crankFeeds[c], feedVisible, feedFrom, feedTo, feedPhase)

        // 2) Crankpin / lower jet spray rising along the connecting rod into the piston wrist pin!
        feedFrom.set(cx, cyl.crankY, cyl.crankZ)
        feedTo.set(cx, cyl.pinY, 0)
        updateDynamicFeed(wristFeeds[c], feedVisible, feedFrom, feedTo, wrap(feedPhase + .35, 1))
      }

      if (splashPoints.visible) {
        for (let i = 0; i < splashCount; i++) {
          const [u, v, w, s] = splashSeeds[i]
          const cyl = didacticCylinder
            ? state.cylinders[didacticCylinder - 1]
            : state.cylinders[i % 3]
          const cycle = wrap(u + angle / 240, 1)
          const cx = cylinderX(cyl.id) + (v - .5) * .058
          const peakY = Math.min(cyl.pinY - .006, -.035 + w * .155)
          const y = -.086 + Math.sin(cycle * Math.PI) * (peakY - (-.086))
          const z = (s - .5) * .058 + Math.cos(cycle * Math.PI * 2 + u * 6) * .012
          splashPositions[i * 3] = cx
          splashPositions[i * 3 + 1] = y
          splashPositions[i * 3 + 2] = z
        }
        splashPosAttr.needsUpdate = true
      }
    }

    for (const p of paths) {
      const showPath = selection === 'all' || selection === p.stage
      p.tube.visible = showPath
      for (const cone of p.arrows) cone.visible = showPath && highlight
      if (!showPath) continue
      p.tubeMat.uniforms.uOpacity.value = highlight ? .92 : hasCylinderOil ? .26 : .54
      const offset = wrap(angle * .00038 / p.length, 1)
      p.tubeMat.uniforms.uPhase.value = offset * p.tubeMat.uniforms.uRepeats.value
      for (let i = 0; i < p.arrows.length; i++) {
        const cone = p.arrows[i]
        if (!cone.visible) continue
        const u = wrap(i / p.arrows.length + offset, 1)
        p.curve.getPointAt(u, cone.position)
        p.curve.getTangentAt(u, tangent)
        cone.quaternion.setFromUnitVectors(up, tangent.normalize())
      }
    }
  }
}
