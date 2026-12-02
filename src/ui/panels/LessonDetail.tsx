import type { CylinderState } from '../../engine/kinematics/mechanism'
import type { PartKind } from '../../engine/components/catalog'
import { gears, type GearId } from '../../engine/kinematics/transmission'

function RotationMark({ x, y = 34, angle, radius, color = '#49505b', stroke = '#9aa6b7', mark = '#ffd16b' }: {
  x: number, y?: number, angle: number, radius: number, color?: string, stroke?: string, mark?: string
}) {
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <circle r={radius} fill={color} stroke={stroke} strokeWidth="1.5"/>
    <path d={`M0 0 V-${radius}`} stroke={mark} strokeWidth="3"/>
  </g>
}

export function LessonDetail({ kind, family, cylinder, angle, disengaged, progress, gear }: {
  kind: PartKind, family?: string, cylinder: CylinderState, angle: number, disengaged: boolean, progress?: number, gear?: GearId
}) {
  if (gear && ['inputShaft', 'outputShaft', 'synchro', 'reverseIdler', 'differential'].includes(kind)) {
    const spec = gears[gear]
    if (gear === 'R') {
      const idlerAngle = -angle * (11 / 19)
      const outAngle = angle / Math.abs(spec.ratio)
      return <figure><svg viewBox="0 0 345 96" aria-label="Comparação de sentido: 3 engrenagens na marcha à ré">
        <text x="4" y="13">Ré · 3 engrenagens (2 inversões = rodas para trás)</text>
        <RotationMark x={46} y={54} angle={angle} radius={16}/>
        <RotationMark x={94} y={48} angle={idlerAngle} radius={19} color="#6b3228" stroke="#ff826c" mark="#ffe082"/>
        <RotationMark x={156} y={56} angle={outAngle} radius={27} color="#3a4554" stroke="#ff826c" mark="#ff917b"/>
        <text x="200" y="38">1. Primário ↻</text>
        <text x="200" y="57" fill="#ff9e8a">2. Intermediária ↺</text>
        <text x="200" y="76">3. Secundário ↻ (Ré)</text>
      </svg><figcaption>A 3ª engrenagem de dentes retos inverte o giro do secundário frente às marchas 1ª–5ª.</figcaption></figure>
    }
    if (gear === 'N') {
      return <figure><svg viewBox="0 0 345 96" aria-label="Ponto morto: primário gira e secundário parado">
        <text x="4" y="13">Neutro · luvas centradas (sem travar no eixo)</text>
        <RotationMark x={56} y={55} angle={angle} radius={20}/>
        <RotationMark x={140} y={55} angle={0} radius={24} color="#28303b" stroke="#6c788a" mark="#6c788a"/>
        <text x="184" y="45">Primário gira ↻</text>
        <text x="184" y="67">Secundário parado (0 rpm)</text>
      </svg><figcaption>As engrenagens giram livres sobre rolamentos sem transmitir torque às rodas.</figcaption></figure>
    }
    const rIn = Math.max(12, Math.min(26, 36 / (1 + spec.ratio)))
    const rOut = Math.max(12, Math.min(28, 36 - rIn + 10))
    const outAngle = -angle / spec.ratio
    return <figure><svg viewBox="0 0 345 96" aria-label={`Engrenamento da ${spec.label}: 2 engrenagens`}>
      <text x="4" y="13">{spec.label} ({String(spec.ratio.toFixed(2)).replace('.', ',')}:1) · 2 engrenagens</text>
      <RotationMark x={52} y={56} angle={angle} radius={rIn}/>
      <RotationMark x={52 + rIn + rOut + 2} y={56} angle={outAngle} radius={rOut} color="#384452" stroke="#69caff" mark="#69caff"/>
      <text x="172" y="42">Primário ({spec.inputTeeth} d.) ↻</text>
      <text x="172" y="62">Secundário ({spec.outputTeeth} d.) ↺</text>
      <text x="172" y="81">{spec.ratio < 1 ? 'Sobremarcha · mais rápido' : '1 inversão · rodas à frente'}</text>
    </svg><figcaption>De 1ª a 5ª, apenas 2 engrenagens se acoplam (1 inversão → sentido à frente).</figcaption></figure>
  }
  if (family === 'Percurso do ar' || family === 'Alimentação') {
    const f = progress != null ? progress : (angle % 720) / 720
    return <figure><svg viewBox="0 0 350 110" aria-label="Caminhos do ar e do combustível até a válvula de admissão">
      <text x="3" y="16">Tomada de ar · filtro · borboleta</text>
      <text x="3" y="100">Tanque · bomba · filtro · injetor</text>
      <path d="M8 28 H155 L210 54" fill="none" stroke="#69caff" strokeWidth="3"/>
      <path d="M8 76 H155 L210 54" fill="none" stroke="#ffbf65" strokeWidth="3"/>
      <path d="M210 54 H322 m-8 -5 8 5 -8 5" fill="none" stroke="#bda8f6" strokeWidth="3"/>
      <circle cx={8+202*f} cy={28+26*Math.max(0,(202*f-147)/55)} r="4" fill="#b7eaff"/>
      <circle cx={8+202*f} cy={76-22*Math.max(0,(202*f-147)/55)} r="4" fill="#ffe4ab"/>
      <text x="219" y="40">Duto → válvula</text>
    </svg><figcaption>Percursos esquemáticos. O combustível encontra o ar no duto, antes da válvula.</figcaption></figure>
  }
  if (kind === 'bearings') return <figure><svg viewBox="0 0 280 70" aria-label="Corte ampliado do mancal">
    <circle cx="38" cy="35" r="31" fill="#8494a5"/><circle cx="38" cy="35" r="24" fill="#ffc354"/>
    <circle cx="38" cy="36" r="18" fill="#475463"/><path d="M60 25 H90" stroke="#ffc354"/>
    <text x="95" y="29">Filme de óleo</text><text x="95" y="51">Eixo dentro da bronzina</text>
  </svg><figcaption>Folga ampliada para mostrar a película que sustenta o eixo.</figcaption></figure>
  if (family === 'Sincronismo') return <figure><svg viewBox="0 0 260 72" aria-label="Marcas de referência no virabrequim e no comando">
    <RotationMark x={45} angle={angle} radius={14}/><RotationMark x={135} angle={angle/2} radius={28}/>
  </svg><figcaption>Marcas amarelas · duas voltas do virabrequim para uma do comando.</figcaption></figure>
  if (family === 'Movimento do pistão') {
    const x = 60 + cylinder.crankZ * 440, y = 89 - cylinder.crankY * 440, pin = 89 - cylinder.pinY * 440
    return <figure><svg viewBox="0 0 260 115" aria-label="Ligação do pino do pistão ao moente e ao eixo do virabrequim">
      <circle cx="60" cy="89" r="18" fill="none" stroke="#7d8d9e"/>
      <path d={`M60 ${pin} L${x} ${y} L60 89`} fill="none" stroke="#adbdc8" strokeWidth="5"/>
      <circle cx="60" cy={pin} r="4" fill="#68d6ff"/><circle cx={x} cy={y} r="4" fill="#ffbd60"/><circle cx="60" cy="89" r="3" fill="white"/>
      <text x="110" y="34">Azul · pino do pistão</text><text x="110" y="56">Âmbar · moente da biela</text><text x="110" y="78">Branco · eixo de rotação</text>
    </svg></figure>
  }
  if (kind === 'clutch') return <figure><svg viewBox="0 0 345 90" aria-label="Comparação da embreagem desacoplada e acoplada">
    {[true, false].map((released, i) => <g key={i} transform={`translate(${i*170} 0)`} opacity={disengaged === released ? 1 : .45}>
      <text x="4" y="14">{released ? 'Pedal pressionado' : 'Pedal solto'}</text>
      <path d="M10 50 H62" stroke="#98a7ba" strokeWidth="8"/><rect x="62" y="26" width="12" height="46" fill="#ffbf65"/>
      <g transform={`translate(${released ? 17 : 0} 0)`}><rect x="74" y="30" width="8" height="38" fill="#65befe"/><path d="M82 50 H136" stroke="#65befe" strokeWidth="7"/></g>
    </g>)}
  </svg><figcaption>Esquema · volante em âmbar e entrada do câmbio em azul. Com as faces prensadas, o disco recebe torque.</figcaption></figure>
  if (kind === 'thermostat') {
    const warm = progress != null ? Math.max(0, Math.min(1, (progress - .16) / .38)) : 1
    return <figure><svg viewBox="0 0 330 82" aria-label="Comparação esquemática da passagem para o radiador">
      <g opacity={1 - warm * .45}>
        <text x="4" y="20">Motor frio</text>
        <path d="M90 16 H154" stroke="#6fcfff" strokeWidth="5"/><path d="M157 5 V28" stroke="#ddd" strokeWidth="5"/>
      </g>
      <g opacity={.35 + warm * .65}>
        <text x="4" y="64">Aquecido</text>
        <path d="M90 60 H235 m-9 -6 9 6 -9 6" fill="none" stroke="#ffbc62" strokeWidth="5"/>
        <text x="242" y="64">Radiador</text>
      </g>
    </svg><figcaption>Passagem para o radiador restrita a frio e aberta com o aquecimento.</figcaption></figure>
  }
  if (kind === 'oilcooler') return <figure><svg viewBox="0 0 330 74" aria-label="Troca de calor entre circuitos separados">
    <path d="M8 12 H165" stroke="#ffbf65" strokeWidth="7"/><path d="M8 54 H165" stroke="#69caff" strokeWidth="7"/>
    <path d="M85 20 V45 m-5 -6 5 6 5 -6" fill="none" stroke="#fff"/><text x="101" y="37">calor</text>
    <text x="175" y="17">Óleo</text><text x="175" y="59">Líquido de arrefecimento</text>
  </svg></figure>
  return null
}
