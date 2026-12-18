import { Activity, AlertTriangle, Car, ChevronDown, ChevronUp, Compass, Crosshair, Disc, DoorOpen, Eye, EyeOff, Gauge, Layers3, Lightbulb, RotateCcw, ShieldAlert, Wind } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { brakeKinematics, chassisSpec, steeringKinematics } from '../../engine/kinematics/chassis'
import { paintOrder, sanderoPaints, type PaintId, type WheelStyle } from '../../engine/specifications/sandero-trim'
import type { CarLayerId, CarLayers } from '../../scene/view'
import { Range } from '../controls/inputs'

type ExteriorProps = {
  hoodOpen: boolean
  doorsOpen: boolean
  bootOpen: boolean
  steerDeg: number
  layers: CarLayers
  stripHousing: boolean
  paint: PaintId
  wheelStyle: WheelStyle
  headlights: boolean
  hazardLights: boolean
  wipersActive: boolean
  inCockpit: boolean
  onToggleHood: () => void
  onToggleDoors: () => void
  onToggleBoot: () => void
  onSteer: (deg: number) => void
  onToggleLayer: (layer: CarLayerId) => void
  onToggleHousing: () => void
  onPeelNextLayer: () => void
  onRestoreLayers: () => void
  onPaint: (paint: PaintId) => void
  onWheelStyle: (style: WheelStyle) => void
  onToggleHeadlights: () => void
  onToggleHazard: () => void
  onToggleWipers: () => void
  onEnterCockpit: () => void
  onFocusPart: (partId: string) => void
}

const layerItems: readonly { id: CarLayerId, label: string, hint: string }[] = [
  { id: 'body', label: 'Lataria', hint: 'Carroceria externa, capô, portas e vidros' },
  { id: 'interior', label: 'Cabine', hint: 'Painel, console central e bancos' },
  { id: 'engineBay', label: 'Cofre', hint: 'Longarinas, torres e parede corta-fogo' },
  { id: 'wheels', label: 'Rodas', hint: 'Rodas e pneus 185/65 R15' },
]

export function ExteriorControl({
  hoodOpen,
  doorsOpen,
  bootOpen,
  steerDeg,
  layers,
  stripHousing,
  paint,
  wheelStyle,
  headlights,
  hazardLights,
  wipersActive,
  inCockpit,
  onToggleHood,
  onToggleDoors,
  onToggleBoot,
  onSteer,
  onToggleLayer,
  onToggleHousing,
  onPeelNextLayer,
  onRestoreLayers,
  onPaint,
  onWheelStyle,
  onToggleHeadlights,
  onToggleHazard,
  onToggleWipers,
  onEnterCockpit,
  onFocusPart,
}: ExteriorProps) {
  const [collapsed, setCollapsed] = useState(false)
  const hiddenCount = layerItems.filter(item => !layers[item.id]).length + (stripHousing ? 1 : 0)
  const allPeeled = hiddenCount === layerItems.length + 1
  const activePaint = sanderoPaints[paint]
  return (
    <section className={`chassis-panel${collapsed ? ' is-collapsed' : ''}`} aria-label="Camadas, aberturas e direção do Sandero 2018">
      <div className="chassis-head">
        <div>
          <span className="chassis-kicker">SANDERO 2018 1.0 SCe · {activePaint.name.toUpperCase()} ({activePaint.finish.toUpperCase()}) · {wheelStyle === 'magiceo' ? 'CALOTA MAGICEO 15"' : 'LIGA VIBE 15" FUMÊ'}</span>
          <strong>
            {hiddenCount === 0
              ? 'Retire camadas do carro, personalize a linha 2018 ou entre no cockpit ao vivo'
              : `${hiddenCount} de ${layerItems.length + 1} ${hiddenCount === 1 ? 'camada oculta' : 'camadas ocultas'} · clique para alternar`}
          </strong>
        </div>
        <div className="chassis-head-actions">
          <button
            type="button"
            className="secondary chassis-focus-btn"
            aria-pressed={inCockpit}
            onClick={onEnterCockpit}
          >
            <Gauge size={14} /> {inCockpit ? 'Sair do cockpit' : 'Entrar no cockpit'}
          </button>
          <button type="button" className="secondary chassis-focus-btn" onClick={() => onFocusPart('carEngineBay')}>
            <Crosshair size={14} /> Focar cofre 3D
          </button>
          <button
            type="button"
            className="secondary tray-collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(v => !v)}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
          </button>
        </div>
      </div>
      {!collapsed && <>
        <div className="layers-bar" role="group" aria-label="Camadas do carro">
          <span className="layers-label"><Layers3 size={13} /> Camadas</span>
          {layerItems.map(item => {
            const visible = layers[item.id]
            return (
              <button
                key={item.id}
                type="button"
                className={`layer-chip${visible ? '' : ' is-peeled'}`}
                aria-pressed={visible}
                title={visible ? `Ocultar ${item.label.toLowerCase()} (${item.hint})` : `Mostrar ${item.label.toLowerCase()}`}
                onClick={() => onToggleLayer(item.id)}
              >
                {visible ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>{item.label}</span>
              </button>
            )
          })}
          <button
            type="button"
            className={`layer-chip${stripHousing ? ' is-peeled' : ''}`}
            aria-pressed={!stripHousing}
            title={stripHousing ? 'Mostrar bloco e tampas do motor' : 'Ocultar carcaças externas (ver peças móveis)'}
            onClick={onToggleHousing}
          >
            {stripHousing ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>Carcaças</span>
          </button>
          <div className="layers-quick-actions">
            <button
              type="button"
              className="secondary layer-peel-btn"
              disabled={allPeeled}
              onClick={onPeelNextLayer}
              title="Remover a próxima camada externa passo a passo"
            >
              <Layers3 size={13} /> Tirar camada
            </button>
            {hiddenCount > 0 && (
              <button
                type="button"
                className="secondary layer-restore-btn"
                onClick={onRestoreLayers}
                title="Restaurar todas as camadas do carro"
              >
                <RotateCcw size={13} /> Mostrar todas
              </button>
            )}
          </div>
        </div>
        <div className="trim-bar" role="group" aria-label="Cores, rodas e equipamentos 2018">
          <div className="paint-swatches" role="group" aria-label="Cores oficiais Renault 2018">
            <span className="layers-label">Pintura</span>
            {paintOrder.map(id => {
              const p = sanderoPaints[id]
              return (
                <button
                  key={id}
                  type="button"
                  className="paint-dot"
                  aria-label={`Cor ${p.name}`}
                  aria-pressed={paint === id}
                  title={`${p.name} (${p.finish} · cód. ${p.code})`}
                  style={{ '--swatch': p.css } as CSSProperties}
                  onClick={() => onPaint(id)}
                />
              )
            })}
          </div>
          <div className="trim-toggles">
            <button
              type="button"
              className="chassis-pill-btn trim-btn"
              aria-pressed={wheelStyle === 'magiceo'}
              onClick={() => onWheelStyle('magiceo')}
            >
              <Disc size={13} /> Calota Magiceo 15"
            </button>
            <button
              type="button"
              className="chassis-pill-btn trim-btn"
              aria-pressed={wheelStyle === 'vibe'}
              onClick={() => onWheelStyle('vibe')}
            >
              <Disc size={13} /> Liga Vibe 15"
            </button>
            <button type="button" className="chassis-pill-btn trim-btn" aria-pressed={headlights} onClick={onToggleHeadlights}>
              <Lightbulb size={13} /> Faróis
            </button>
            <button type="button" className="chassis-pill-btn trim-btn" aria-pressed={hazardLights} onClick={onToggleHazard}>
              <AlertTriangle size={13} /> Pisca-alerta
            </button>
            <button type="button" className="chassis-pill-btn trim-btn" aria-pressed={wipersActive} onClick={onToggleWipers}>
              <Wind size={13} /> Limpadores
            </button>
          </div>
        </div>
        <div className="chassis-actions">
          <button type="button" className="chassis-pill-btn" aria-pressed={hoodOpen} onClick={onToggleHood}>
            <Car size={14} /> {hoodOpen ? 'Fechar capô' : 'Abrir capô'}
          </button>
          <button type="button" className="chassis-pill-btn" aria-pressed={doorsOpen} onClick={onToggleDoors}>
            <DoorOpen size={14} /> {doorsOpen ? 'Fechar portas' : 'Abrir portas'}
          </button>
          <button type="button" className="chassis-pill-btn" aria-pressed={bootOpen} onClick={onToggleBoot}>
            <DoorOpen size={14} /> {bootOpen ? 'Fechar porta-malas' : 'Abrir porta-malas'}
          </button>
          <div className="chassis-inline-slider">
            <Range
              label="Esterçamento das rodas"
              value={steerDeg}
              min={-chassisSpec.maxWheelSteerDeg}
              max={chassisSpec.maxWheelSteerDeg}
              display={`${steerDeg > 0 ? '+' : ''}${Math.round(steerDeg)}°`}
              onChange={onSteer}
              compact
            />
          </div>
        </div>
      </>}
    </section>
  )
}

type BrakesProps = {
  brakeLevel: number
  brakeAbs: boolean
  onBrakeLevel: (level: number) => void
  onToggleAbs: () => void
  onFocusPart: (partId: string) => void
}

export function BrakesControl({
  brakeLevel,
  brakeAbs,
  onBrakeLevel,
  onToggleAbs,
  onFocusPart,
}: BrakesProps) {
  const [collapsed, setCollapsed] = useState(false)
  const sim = brakeKinematics(brakeLevel, brakeAbs, 0.5)
  const presets = [
    { label: 'Solto', value: 0 },
    { label: 'Frenagem leve', value: 0.35 },
    { label: 'Frenagem forte', value: 0.72 },
    { label: 'Emergência (ABS)', value: 1 },
  ]

  return (
    <section className={`chassis-panel${collapsed ? ' is-collapsed' : ''}`} aria-label="Sistema de freios ABS e EBD">
      <div className="chassis-head">
        <div>
          <span className="chassis-kicker">FREIOS HIDRÁULICOS DUPLO CIRCUITO · BOSCH ABS + EBD · SANDERO 2018</span>
          <strong>{sim.statusLabel}</strong>
        </div>
        <div className="chassis-head-actions">
          <button type="button" className="secondary chassis-focus-btn" onClick={() => onFocusPart('absModule')}>
            <Crosshair size={14} /> Focar módulo ABS
          </button>
          <button
            type="button"
            className="secondary tray-collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(v => !v)}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
          </button>
        </div>
      </div>

      {!collapsed && <>
      <div className="chassis-actions">
        <div className="chassis-presets" role="group" aria-label="Intensidade do pedal de freio">
          {presets.map(p => (
            <button
              key={p.label}
              type="button"
              className="chassis-pill-btn"
              aria-pressed={Math.abs(brakeLevel - p.value) < 0.05}
              onClick={() => onBrakeLevel(p.value)}
            >
              <Disc size={14} /> {p.label}
            </button>
          ))}
        </div>
        <button type="button" className="chassis-pill-btn" aria-pressed={brakeAbs} onClick={onToggleAbs}>
          <ShieldAlert size={14} /> ABS / EBD {brakeAbs ? 'ativo' : 'desligado'}
        </button>
      </div>

      <div className="chassis-slider-row">
        <Range
          label="Pressão no pedal de freio"
          value={Math.round(brakeLevel * 100)}
          min={0}
          max={100}
          display={`${Math.round(brakeLevel * 100)}%`}
          onChange={v => onBrakeLevel(v / 100)}
          compact
        />
      </div>

      <dl className="chassis-metrics" aria-label="Telemetria do sistema de freios">
        <div>
          <dt><Gauge size={12} /> Cilindro mestre (DOT 4)</dt>
          <dd>{Math.round(sim.masterPressureBar)} bar</dd>
        </div>
        <div>
          <dt>Discos dianteiros (258 mm · 70%)</dt>
          <dd>{Math.round(sim.frontPressureBar)} bar · pinças flutuantes monopistão</dd>
        </div>
        <div>
          <dt>Tambores traseiros (203 mm · 30%)</dt>
          <dd>{Math.round(sim.rearPressureBar)} bar · EBD</dd>
        </div>
        <div>
          <dt>Modulação ABS</dt>
          <dd>{sim.absModulating ? 'Atuando (pulsos)' : brakeAbs ? 'Em prontidão' : 'Desativado'}</dd>
        </div>
      </dl>
      </>}
    </section>
  )
}

type SuspensionSteeringProps = {
  steerDeg: number
  suspensionBump: boolean
  onSteer: (deg: number) => void
  onToggleBump: () => void
  onFocusPart: (partId: string) => void
}

export function SuspensionSteeringControl({
  steerDeg,
  suspensionBump,
  onSteer,
  onToggleBump,
  onFocusPart,
}: SuspensionSteeringProps) {
  const [collapsed, setCollapsed] = useState(false)
  const st = steeringKinematics(steerDeg)
  const presets = [
    { label: 'Esquerda (+32°)', deg: 32 },
    { label: 'Centro (0°)', deg: 0 },
    { label: 'Direita (-32°)', deg: -32 },
  ]

  return (
    <section className={`chassis-panel${collapsed ? ' is-collapsed' : ''}`} aria-label="Suspensão McPherson e direção eletro-hidráulica">
      <div className="chassis-head">
        <div>
          <span className="chassis-kicker">DIREÇÃO ELETRO-HIDRÁULICA (10,6 M) · MCPHERSON + EIXO DE TORÇÃO</span>
          <strong>{st.directionLabel}</strong>
        </div>
        <div className="chassis-head-actions">
          <button type="button" className="secondary chassis-focus-btn" onClick={() => onFocusPart('steeringSystem')}>
            <Crosshair size={14} /> Focar cremalheira
          </button>
          <button
            type="button"
            className="secondary tray-collapse-btn"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(v => !v)}
          >
            {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{collapsed ? 'Expandir' : 'Recolher'}</span>
          </button>
        </div>
      </div>

      {!collapsed && <>
      <div className="chassis-actions">
        <div className="chassis-presets" role="group" aria-label="Ângulo de direção">
          {presets.map(p => (
            <button
              key={p.label}
              type="button"
              className="chassis-pill-btn"
              aria-pressed={Math.abs(steerDeg - p.deg) < 1}
              onClick={() => onSteer(p.deg)}
            >
              <Compass size={14} /> {p.label}
            </button>
          ))}
        </div>
        <button type="button" className="chassis-pill-btn" aria-pressed={suspensionBump} onClick={onToggleBump}>
          <Activity size={14} /> {suspensionBump ? 'Parar teste de lombada' : 'Testar lombada / suspensão'}
        </button>
      </div>

      <div className="chassis-slider-row">
        <Range
          label="Volante / esterçamento"
          value={steerDeg}
          min={-chassisSpec.maxWheelSteerDeg}
          max={chassisSpec.maxWheelSteerDeg}
          display={`${steerDeg > 0 ? 'Esq ' : steerDeg < 0 ? 'Dir ' : ''}${Math.abs(Math.round(steerDeg))}°`}
          onChange={onSteer}
          compact
        />
      </div>

      <dl className="chassis-metrics" aria-label="Telemetria de direção e suspensão">
        <div>
          <dt>Eletrobomba assistida</dt>
          <dd>{Math.round(st.pumpAssistBar)} bar (12 V)</dd>
        </div>
        <div>
          <dt>Deslocamento cremalheira</dt>
          <dd>{(st.rackShiftX * 1000).toFixed(1)} mm</dd>
        </div>
        <div>
          <dt>Geometria Ackermann</dt>
          <dd>Esq {(st.leftWheelRad * 180 / Math.PI).toFixed(1)}° · Dir {(st.rightWheelRad * 180 / Math.PI).toFixed(1)}°</dd>
        </div>
        <div>
          <dt>Diâmetro de giro</dt>
          <dd>{Number.isFinite(st.turningRadiusM) ? `${(st.turningRadiusM * 2).toFixed(1)} m` : 'Reto (mín. 10,6 m)'}</dd>
        </div>
      </dl>
      </>}
    </section>
  )
}
