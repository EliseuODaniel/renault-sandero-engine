import { Activity, AlertTriangle, CheckCircle2, Cpu, Gauge } from 'lucide-react'
import { useState, type CSSProperties } from 'react'

export interface VirtualBenchCardProps {
  method: 'multimeter' | 'obd2'
  expectedValue?: string
  faultHint?: string
  prompt?: string
}

type BenchMode = 'normal' | 'fault'

function deriveBenchGuidance(method: 'multimeter' | 'obd2', expectedValue?: string, faultHint?: string) {
  if (method === 'multimeter') {
    return {
      title: 'Bancada Virtual · Multímetro Digital',
      badge: 'MULTÍMETRO',
      normalReading: expectedValue ?? '13,5–14,5 V DC (motor ligado) ou resistência dentro da especificação',
      faultReading:
        faultHint ??
        'Fora da faixa esperada (ex.: < 12,0 V, circuito aberto OL / ∞ Ω ou curto próximo de 0 Ω)',
      connectionSteps: [
        'Ponta PRETA no borne COM do multímetro e encostada em massa/terra limpa (polo negativo da bateria ou ponto metálico do chassi).',
        'Ponta VERMELHA no borne VΩmA e encostada no terminal positivo/sinal do componente ou conector.',
        'Selecione V DC (20 V) para medições de tensão com circuito energizado, ou Ω (Ohms) SOMENTE com ignição desligada e conector desconectado.',
      ],
      safetyNote: 'Nunca meça resistência (Ω) em circuito energizado — risco de danificar o multímetro ou o módulo.',
    }
  }

  return {
    title: 'Bancada Virtual · Leitor OBD-II (ELM327)',
    badge: 'OBD-II / ELM327',
    normalReading: expectedValue ?? 'Sem DTCs críticos ativos; parâmetros em tempo real dentro da faixa nominal',
    faultReading:
      faultHint ??
      'DTC ativo/pendente gravado ou leitura travada fora da faixa (ex.: sonda pós espelhando a pré)',
    connectionSteps: [
      'Com a ignição DESLIGADA, encaixe o leitor OBD-II (ELM327) no conector de 16 pinos (no Sandero 2018 fica dentro do porta-luvas ou sob a coluna esquerda).',
      'Gire a chave para ignição ligada (ON) para ler códigos DTC, ou ligue o motor em marcha lenta para gráficos em tempo real (Live Data).',
      'Aguarde a conexão Bluetooth/Wi-Fi estabilizar antes de ler DTCs ou sensores; não apague códigos antes de anotar todos.',
    ],
    safetyNote: 'Não desconecte o leitor durante gravação/reset e evite dirigir manipulando o celular.',
  }
}

const cardStyle: CSSProperties = {
  border: '1px solid rgba(148, 163, 184, 0.28)',
  borderRadius: '10px',
  padding: '12px',
  background: 'rgba(15, 23, 42, 0.72)',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
}

const headerStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '8px',
  flexWrap: 'wrap',
}

const titleGroupStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  fontWeight: 600,
  fontSize: '0.88rem',
}

const modeRowStyle: CSSProperties = {
  display: 'flex',
  gap: '6px',
}

const screenBaseStyle: CSSProperties = {
  borderRadius: '8px',
  padding: '10px 12px',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  fontSize: '0.82rem',
  lineHeight: 1.45,
  border: '1px solid',
}

export function VirtualBenchCard({ method, expectedValue, faultHint }: VirtualBenchCardProps) {
  const [mode, setMode] = useState<BenchMode>('normal')
  const info = deriveBenchGuidance(method, expectedValue, faultHint)
  const isNormal = mode === 'normal'

  const screenStyle: CSSProperties = {
    ...screenBaseStyle,
    background: isNormal ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.14)',
    borderColor: isNormal ? 'rgba(16, 185, 129, 0.45)' : 'rgba(239, 68, 68, 0.5)',
    color: isNormal ? '#a7f3d0' : '#fecaca',
  }

  return (
    <section
      className="virtual-bench-card"
      style={cardStyle}
      aria-label={info.title}
    >
      <div style={headerStyle}>
        <div style={titleGroupStyle}>
          {method === 'multimeter' ? <Gauge size={16} /> : <Cpu size={16} />}
          <span>{info.title}</span>
        </div>
        <div style={modeRowStyle} role="group" aria-label="Simular leitura da bancada">
          <button
            type="button"
            className={isNormal ? 'primary' : 'secondary'}
            aria-pressed={isNormal}
            onClick={() => setMode('normal')}
            style={{ fontSize: '0.75rem', padding: '4px 8px' }}
          >
            <CheckCircle2 size={12} style={{ marginRight: '4px', verticalAlign: '-2px' }} />
            Leitura normal
          </button>
          <button
            type="button"
            className={!isNormal ? 'primary' : 'secondary'}
            aria-pressed={!isNormal}
            onClick={() => setMode('fault')}
            style={{ fontSize: '0.75rem', padding: '4px 8px' }}
          >
            <AlertTriangle size={12} style={{ marginRight: '4px', verticalAlign: '-2px' }} />
            Faixa de falha
          </button>
        </div>
      </div>

      <div style={screenStyle} role="status" aria-live="polite">
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px', opacity: 0.9 }}>
          <Activity size={14} />
          <strong>{isNormal ? 'ESPERADO (OK)' : 'FORA DA FAIXA (FALHA)'}</strong>
        </div>
        <div>{isNormal ? info.normalReading : info.faultReading}</div>
      </div>

      <div style={{ fontSize: '0.8rem', lineHeight: 1.45, opacity: 0.92 }}>
        <strong style={{ display: 'block', marginBottom: '4px' }}>
          Como conectar com segurança ({info.badge}):
        </strong>
        <ol style={{ margin: 0, paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {info.connectionSteps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
        <p style={{ margin: '6px 0 0', fontSize: '0.76rem', color: '#fcd34d' }}>
          <AlertTriangle size={12} style={{ marginRight: '4px', verticalAlign: '-2px' }} />
          {info.safetyNote}
        </p>
      </div>
    </section>
  )
}
