import { Crosshair, FileText, Stethoscope, X } from 'lucide-react'

export type TouchPartPillProps = {
  partName: string
  partSubtitle?: string
  onOpenDetails: () => void
  onFocus: () => void
  onDiagnose?: () => void
  onClose: () => void
}

export function TouchPartPill({
  partName,
  partSubtitle,
  onOpenDetails,
  onFocus,
  onDiagnose,
  onClose,
}: TouchPartPillProps) {
  return (
    <div
      className="touch-part-pill"
      role="region"
      aria-label={`Ações rápidas para ${partName}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '10px 12px',
        borderRadius: 16,
        maxWidth: 'calc(100% - 24px)',
      }}
    >
      <div
        className="touch-part-pill-head"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            className="touch-part-pill-title"
            style={{
              fontWeight: 600,
              fontSize: 14,
              lineHeight: 1.25,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {partName}
          </div>
          {partSubtitle ? (
            <div
              className="touch-part-pill-subtitle"
              style={{
                fontSize: 12,
                opacity: 0.78,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {partSubtitle}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          className="touch-part-pill-close"
          aria-label="Fechar seleção de peça"
          onClick={onClose}
          style={{
            minWidth: 44,
            minHeight: 44,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            flexShrink: 0,
          }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div
        className="touch-part-pill-actions"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          className="touch-part-pill-btn touch-part-pill-btn--primary"
          onClick={onOpenDetails}
          style={{
            minHeight: 44,
            padding: '0 14px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            flex: '1 1 auto',
            borderRadius: 12,
            fontWeight: 600,
          }}
        >
          <FileText size={16} aria-hidden="true" />
          <span>Ficha</span>
        </button>

        <button
          type="button"
          className="touch-part-pill-btn"
          onClick={onFocus}
          style={{
            minHeight: 44,
            padding: '0 14px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            flex: '1 1 auto',
            borderRadius: 12,
            fontWeight: 600,
          }}
        >
          <Crosshair size={16} aria-hidden="true" />
          <span>Focar</span>
        </button>

        {onDiagnose ? (
          <button
            type="button"
            className="touch-part-pill-btn"
            onClick={onDiagnose}
            style={{
              minHeight: 44,
              padding: '0 14px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              flex: '1 1 auto',
              borderRadius: 12,
              fontWeight: 600,
            }}
          >
            <Stethoscope size={16} aria-hidden="true" />
            <span>Diagnosticar</span>
          </button>
        ) : null}
      </div>
    </div>
  )
}
