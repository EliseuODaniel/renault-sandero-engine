import * as T from 'three'
import { washerFlowPaths } from '../../engine/components/vehicle'
import { washerState } from '../../engine/kinematics/washer'
import { wrap } from '../../engine/specifications/b4d'
import type { SceneOptions } from '../view'

function makeCurve(points: readonly [number, number, number][]) {
  return new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
}

function createStreamMaterial(color: number, repeats: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uColor: { value: new T.Color(color) },
      uPhase: { value: 0 },
      uAlpha: { value: .92 },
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
      uniform float uAlpha;
      uniform float uRepeats;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float wave = 0.5 + 0.5 * sin((vUv.x * uRepeats - uPhase) * 6.2831853);
        float pulse = pow(wave, 2.2);
        float rim = 0.44 + 0.56 * abs(vNormalView.z);
        vec3 col = mix(uColor * 0.85, uColor * 1.48 + vec3(0.18), pulse);
        gl_FragColor = vec4(col, uAlpha * rim * (0.34 + 0.62 * pulse));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 73.19) * 43758.5453
  return x - Math.floor(x)
}

export function createWasherFlows(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Fluxos do lavador do para-brisa'
  group.visible = false
  scene.add(group)

  const arrowGeo = new T.ConeGeometry(.011, .028, 12)
  const up = new T.Vector3(0, 1, 0)
  const tangent = new T.Vector3()

  function buildTrack(points: readonly [number, number, number][], color: number, radius: number, arrowCount: number) {
    const curve = makeCurve(points)
    const length = curve.getLength()
    const repeats = Math.max(2.5, length * 5.2)
    const material = createStreamMaterial(color, repeats)
    const tube = new T.Mesh(new T.TubeGeometry(curve, Math.max(24, Math.round(length * 60)), radius, 10, false), material)
    tube.renderOrder = 14
    group.add(tube)
    const arrowMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: .95, depthTest: false, depthWrite: false })
    const arrows = Array.from({ length: arrowCount }, () => {
      const cone = new T.Mesh(arrowGeo, arrowMat)
      cone.renderOrder = 16
      group.add(cone)
      return cone
    })
    return { curve, length, repeats, material, tube, arrows, arrowMat }
  }

  const batteryTrack = buildTrack(washerFlowPaths.batteryToFuse, 0xffcc4d, .0075, 2)
  const fuseToPumpTrack = buildTrack(washerFlowPaths.fuseToPump, 0xffcc4d, .0075, 3)
  const frontMainTrack = buildTrack(washerFlowPaths.frontMain, 0x3ec8ff, .0085, 2)
  const frontLeftTrack = buildTrack(washerFlowPaths.frontLeftBranch, 0x3ec8ff, .0075, 1)
  const frontRightTrack = buildTrack(washerFlowPaths.frontRightBranch, 0x3ec8ff, .0075, 2)
  const rearTrack = buildTrack(washerFlowPaths.rearLine, 0x3ec8ff, .0085, 7)

  // Fan-shaped 3D water spray jets arcing from both front nozzles onto the windshield + rear nozzle!
  const sprayCount = 120
  const sprayPos = new Float32Array(sprayCount * 3)
  const sprayGeo = new T.BufferGeometry()
  const sprayAttr = new T.BufferAttribute(sprayPos, 3).setUsage(T.DynamicDrawUsage)
  sprayGeo.setAttribute('position', sprayAttr)
  const sprayMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uOpacity: { value: .9 } },
    vertexShader: `
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp(5.5 / max(0.22, -p.z), 3.0, 14.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = 1.0 - smoothstep(0.2, 1.0, d);
        vec3 col = mix(vec3(0.28, 0.82, 1.0), vec3(0.92, 0.98, 1.0), core);
        gl_FragColor = vec4(col, core * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
  const sprayPoints = new T.Points(sprayGeo, sprayMat)
  sprayPoints.name = 'washer-spray-jets'
  sprayPoints.frustumCulled = false
  sprayPoints.renderOrder = 17
  group.add(sprayPoints)
  const spraySeeds = Array.from({ length: sprayCount }, (_, i) => [hash(i * 3 + 1), hash(i * 3 + 2), hash(i * 3 + 3)])

  // Translucent volumetric fan cones for both front windshield jets + rear window jet.
  const fanMat = new T.MeshBasicMaterial({
    color: 0x7de4ff,
    transparent: true,
    opacity: .14,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const frontFans = washerFlowPaths.frontNozzles.map(([nx, ny, nz]) => {
    const mesh = new T.Mesh(new T.ConeGeometry(.095, .42, 18, 1, true), fanMat)
    mesh.position.set(nx, ny + .115, nz - .185)
    mesh.rotation.x = Math.PI * .68
    mesh.scale.set(1.5, 1, .35)
    mesh.renderOrder = 15
    group.add(mesh)
    return mesh
  })
  const [rx0, ry0, rz0] = washerFlowPaths.rearNozzle
  const rearFan = new T.Mesh(new T.ConeGeometry(.075, .34, 18, 1, true), fanMat)
  rearFan.position.set(rx0, ry0 - .125, rz0 - .120)
  rearFan.rotation.x = -Math.PI * .24
  rearFan.scale.set(1.3, 1, .35)
  rearFan.renderOrder = 15
  group.add(rearFan)

  // Unmistakable warning triangle ("!") + pointer pin marking the exact failed component (never spins like a car part).
  const faultBeacon = new T.Group()
  faultBeacon.name = 'washer-fault-beacon'
  faultBeacon.visible = false
  const beaconBillboard = new T.Group()
  beaconBillboard.position.set(0, .062, 0)
  const triBorder = new T.Shape()
  triBorder.moveTo(0, .042)
  triBorder.lineTo(.041, -.028)
  triBorder.lineTo(-.041, -.028)
  triBorder.closePath()
  const triFill = new T.Shape()
  triFill.moveTo(0, .033)
  triFill.lineTo(.032, -.022)
  triFill.lineTo(-.032, -.022)
  triFill.closePath()
  const triBorderMesh = new T.Mesh(
    new T.ShapeGeometry(triBorder),
    new T.MeshBasicMaterial({ color: 0xffd566, side: T.DoubleSide, depthTest: false, depthWrite: false }),
  )
  triBorderMesh.renderOrder = 18
  const triFillMesh = new T.Mesh(
    new T.ShapeGeometry(triFill),
    new T.MeshBasicMaterial({ color: 0xe6392e, side: T.DoubleSide, depthTest: false, depthWrite: false }),
  )
  triFillMesh.position.z = .001
  triFillMesh.renderOrder = 19
  const bangMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, depthTest: false, depthWrite: false })
  const bangBar = new T.Mesh(new T.PlaneGeometry(.0075, .024), bangMat)
  bangBar.position.set(0, .009, .002)
  bangBar.renderOrder = 20
  const bangDot = new T.Mesh(new T.CircleGeometry(.0045, 14), bangMat)
  bangDot.position.set(0, -.011, .002)
  bangDot.renderOrder = 20
  beaconBillboard.add(triBorderMesh, triFillMesh, bangBar, bangDot)

  // Thin vertical pointer arrow dropping straight onto the exact failed part.
  const pinMat = new T.MeshBasicMaterial({ color: 0xff5a45, transparent: true, opacity: .92, depthTest: false, depthWrite: false })
  const pinStem = new T.Mesh(new T.CylinderGeometry(.0022, .0022, .034, 8), pinMat)
  pinStem.position.set(0, .022, 0)
  pinStem.renderOrder = 18
  const pinTip = new T.Mesh(new T.ConeGeometry(.0075, .016, 10), pinMat)
  pinTip.rotation.x = Math.PI
  pinTip.position.set(0, .007, 0)
  pinTip.renderOrder = 18
  faultBeacon.add(pinStem, pinTip, beaconBillboard)
  group.add(faultBeacon)

  function updateTrack(
    tr: ReturnType<typeof buildTrack>,
    visible: boolean,
    colorHex: number,
    phaseOffset: number,
    reverseArrows = false,
  ) {
    tr.tube.visible = visible
    for (const cone of tr.arrows) cone.visible = visible
    if (!visible) return
    tr.material.uniforms.uColor.value.setHex(colorHex)
    tr.arrowMat.color.setHex(colorHex)
    tr.material.uniforms.uPhase.value = (reverseArrows ? -phaseOffset : phaseOffset) * tr.repeats
    for (let i = 0; i < tr.arrows.length; i++) {
      const raw = wrap(i / tr.arrows.length + phaseOffset, 1)
      const u = reverseArrows ? 1 - raw : raw
      tr.curve.getPointAt(u, tr.arrows[i].position)
      tr.curve.getTangentAt(u, tangent)
      if (reverseArrows) tangent.negate()
      tr.arrows[i].quaternion.setFromUnitVectors(up, tangent.normalize())
    }
  }

  return {
    update(angle: number, options: SceneOptions, timeSec: number, camera?: T.Camera) {
      const visible = Boolean(
        options.vehicleScope && options.vehicleView === 'washer' && !options.guideVisual && options.systemFlows !== false,
      )
      group.visible = visible
      if (!visible) return

      const command = options.washerCommand ?? 'front'
      const fault = options.washerFault ?? 'none'
      const sim = washerState(command, fault, angle)
      const phase = wrap(timeSec * .72 + angle / 360, 1)
      const elecColor = sim.polarity === -1 ? 0xc88cff : 0xffcc4d

      updateTrack(batteryTrack, sim.batteryFeedActive, elecColor, phase, false)
      updateTrack(fuseToPumpTrack, sim.fuseOutputActive, elecColor, phase, sim.polarity === -1)

      const waterColor = 0x3ec8ff
      updateTrack(frontMainTrack, sim.frontFlow, waterColor, phase, false)
      updateTrack(frontLeftTrack, sim.frontFlow, waterColor, phase, false)
      updateTrack(frontRightTrack, sim.frontFlow, waterColor, phase, false)
      updateTrack(rearTrack, sim.rearFlow, waterColor, phase, false)

      for (const fan of frontFans) fan.visible = sim.frontSpray
      rearFan.visible = sim.rearSpray
      sprayPoints.visible = sim.frontSpray || sim.rearSpray
      if (sprayPoints.visible) {
        for (let i = 0; i < sprayCount; i++) {
          const [u, v, w] = spraySeeds[i]
          const t = wrap(u + timeSec * 1.9 + angle / 160, 1)
          if (sim.frontSpray) {
            const [nx, ny, nz] = washerFlowPaths.frontNozzles[i % 2]
            const fanX = (v - .5) * .26 * t
            const arcY = ny + .245 * t - .055 * t * t + (w - .5) * .02 * t
            const arcZ = nz - .41 * t
            sprayPos[i * 3] = nx + fanX
            sprayPos[i * 3 + 1] = arcY
            sprayPos[i * 3 + 2] = arcZ
          } else {
            const [rx, ry, rz] = washerFlowPaths.rearNozzle
            sprayPos[i * 3] = rx + (v - .5) * .16 * t
            sprayPos[i * 3 + 1] = ry - .265 * t
            sprayPos[i * 3 + 2] = rz - .245 * t + (w - .5) * .02 * t
          }
        }
        sprayAttr.needsUpdate = true
      }

      // Show unmistakable warning triangle ("!") + pointer pin directly over the defective component.
      if (fault !== 'none') {
        const anchor = washerFlowPaths.faultAnchors[fault]
        faultBeacon.visible = true
        faultBeacon.position.set(anchor[0], anchor[1], anchor[2])
        const bob = Math.sin(timeSec * 4.5) * .007
        const pulse = 1 + .08 * Math.sin(timeSec * 5.2)
        beaconBillboard.position.y = .062 + bob
        beaconBillboard.scale.setScalar(pulse)
        if (camera) beaconBillboard.quaternion.copy(camera.quaternion)
      } else {
        faultBeacon.visible = false
      }
    },
  }
}
