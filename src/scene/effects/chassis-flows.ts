import * as T from 'three'
import { chassisFlowPaths } from '../../engine/components/chassis-systems'
import { brakeKinematics, steeringKinematics } from '../../engine/kinematics/chassis'
import { wrap } from '../../engine/specifications/b4d'
import type { SceneOptions } from '../view'

function makeCurve(points: readonly [number, number, number][]) {
  return new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
}

function createFlowShader(color: number, repeats: number) {
  return new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      uColor: { value: new T.Color(color) },
      uPhase: { value: 0 },
      uAlpha: { value: .9 },
      uRepeats: { value: repeats },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPhase;
      uniform float uAlpha;
      uniform float uRepeats;
      varying vec2 vUv;
      void main() {
        float w = 0.5 + 0.5 * sin((vUv.x * uRepeats - uPhase) * 6.2831853);
        float p = pow(w, 2.2);
        vec3 col = mix(uColor * 0.85, uColor * 1.55 + vec3(0.18), p);
        gl_FragColor = vec4(col, uAlpha * (0.28 + 0.68 * p));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createChassisFlows(scene: T.Scene) {
  const group = new T.Group()
  group.name = 'Fluxos hidráulicos de freios e direção'
  group.visible = false
  scene.add(group)

  const arrowGeo = new T.ConeGeometry(.011, .028, 12)
  const up = new T.Vector3(0, 1, 0)
  const tangent = new T.Vector3()

  function buildTrack(points: readonly [number, number, number][], color: number, radius: number, arrowCount: number) {
    const curve = makeCurve(points)
    const length = curve.getLength()
    const repeats = Math.max(2.5, length * 4.8)
    const material = createFlowShader(color, repeats)
    const tube = new T.Mesh(new T.TubeGeometry(curve, Math.max(20, Math.round(length * 50)), radius, 8, false), material)
    tube.renderOrder = 14
    group.add(tube)
    const arrowMat = new T.MeshBasicMaterial({ color, transparent: true, opacity: .94, depthTest: false, depthWrite: false })
    const arrows = Array.from({ length: arrowCount }, () => {
      const cone = new T.Mesh(arrowGeo, arrowMat)
      cone.renderOrder = 16
      group.add(cone)
      return cone
    })
    return { curve, repeats, material, tube, arrows, arrowMat }
  }

  const brakeTracks = [
    buildTrack(chassisFlowPaths.masterToAbs, 0xff5a3d, .007, 1),
    buildTrack(chassisFlowPaths.absToFrontLeft, 0xff5a3d, .007, 2),
    buildTrack(chassisFlowPaths.absToFrontRight, 0xff5a3d, .007, 3),
    buildTrack(chassisFlowPaths.absToRearLeft, 0xff9f3d, .006, 3),
    buildTrack(chassisFlowPaths.absToRearRight, 0xff9f3d, .006, 3),
  ]

  const steerPressureTrack = buildTrack(chassisFlowPaths.steeringPressure, 0x38d8f0, .008, 3)
  const steerReturnTrack = buildTrack(chassisFlowPaths.steeringReturn, 0x2692b8, .0065, 2)

  function updateTrack(
    tr: ReturnType<typeof buildTrack>,
    visible: boolean,
    colorHex: number,
    phase: number,
    alpha = .9,
  ) {
    tr.tube.visible = visible
    for (const cone of tr.arrows) cone.visible = visible
    if (!visible) return
    tr.material.uniforms.uColor.value.setHex(colorHex)
    tr.material.uniforms.uAlpha.value = alpha
    tr.arrowMat.color.setHex(colorHex)
    tr.material.uniforms.uPhase.value = phase * tr.repeats
    for (let i = 0; i < tr.arrows.length; i++) {
      const u = wrap(i / tr.arrows.length + phase, 1)
      tr.curve.getPointAt(u, tr.arrows[i].position)
      tr.curve.getTangentAt(u, tangent)
      tr.arrows[i].quaternion.setFromUnitVectors(up, tangent.normalize())
    }
  }

  return {
    update(options: SceneOptions, timeSec: number) {
      const showBrakes = Boolean(
        options.vehicleScope && options.vehicleView === 'brakes' && !options.guideVisual && options.systemFlows !== false,
      )
      const showSteering = Boolean(
        options.vehicleScope && options.vehicleView === 'chassis' && !options.guideVisual && options.systemFlows !== false,
      )
      group.visible = showBrakes || showSteering
      if (!group.visible) return

      const b = brakeKinematics(options.brakeLevel ?? 0, options.brakeAbs ?? true, timeSec)
      const brakeActive = showBrakes && b.pedalRatio > 0.04
      const brakePhase = wrap(timeSec * (0.45 + b.pedalRatio * 1.1), 1)
      const frontColor = b.absModulating ? (b.absPulse > 0.5 ? 0xffbb33 : 0xff3b2f) : 0xff4d3b
      const rearColor = b.absModulating ? 0xffaa44 : 0xff8c42
      brakeTracks.forEach((tr, idx) => {
        const isRear = idx >= 3
        updateTrack(tr, brakeActive, isRear ? rearColor : frontColor, brakePhase, 0.55 + 0.4 * b.pedalRatio)
      })

      const st = steeringKinematics(options.steerDeg ?? 0)
      const steerSpeed = 0.25 + (Math.abs(st.steerDeg) / 32) * 1.1
      const steerPhase = wrap(timeSec * steerSpeed, 1)
      const steerColor = Math.abs(st.steerDeg) > 2 ? 0x45e6ff : 0x2aa8c4
      updateTrack(steerPressureTrack, showSteering, steerColor, steerPhase, Math.abs(st.steerDeg) > 2 ? .92 : .42)
      updateTrack(steerReturnTrack, showSteering, 0x2692b8, steerPhase, Math.abs(st.steerDeg) > 2 ? .72 : .30)
    },
  }
}
