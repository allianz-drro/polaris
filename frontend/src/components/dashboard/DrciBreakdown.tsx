import React, { useState } from 'react'
import type { Service } from '../../types'
import Badge from '../common/Badge'

interface DrciBreakdownProps {
  services: Service[]
  onDrciFilter: (drci: string, statusFilter?: string) => void
}

const DRCI_CLASSES = [
  { cls: 'NDR', rto: 'N/A' },
  { cls: '00H', rto: '<30 min' },
  { cls: '01H', rto: '1 hour' },
  { cls: '02H', rto: '2 hours' },
  { cls: '04H', rto: '4 hours' },
  { cls: '08H', rto: '8 hours' },
]

const DrciBreakdown: React.FC<DrciBreakdownProps> = ({ services, onDrciFilter }) => {
  const [isOpen, setIsOpen] = useState(false)

  const getCountsForClass = (cls: string) => {
    const classServices = services.filter(
      (s) => s.drci?.toUpperCase() === cls.toUpperCase()
    )
    const total = classServices.length
    const onboarded = classServices.filter((s) => s.status_label === 'Onboarded').length
    const pipeline = classServices.filter((s) => s.status_label === 'In Scope').length
    return { total, onboarded, pipeline }
  }

  return (
    <div className="drci-panel">
      <div
        className="drci-panel-header"
        onClick={() => setIsOpen((prev) => !prev)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setIsOpen((prev) => !prev)
        }}
        aria-expanded={isOpen}
      >
        <span className="drci-panel-title">DRCI Class Breakdown</span>
        <span className={`drci-toggle${isOpen ? ' open' : ''}`}>▼</span>
      </div>

      {isOpen && (
        <div className="drci-rows animate-fade-in">
          {/* Header row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '60px 50px 40px 1fr',
              gap: '8px',
              padding: '4px 20px 4px 20px',
              marginBottom: '2px',
            }}
          >
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Class</span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>RTO</span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>Total</span>
            <span style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', textAlign: 'right' }}>Actions</span>
          </div>

          {DRCI_CLASSES.map(({ cls, rto }) => {
            const { total, onboarded, pipeline } = getCountsForClass(cls)
            return (
              <div key={cls} className="drci-row" style={{ gridTemplateColumns: '60px 50px 40px 1fr' }}>
                <Badge text={cls} />
                <span className="drci-rto">{rto}</span>
                <span className="drci-count">{total}</span>
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  {onboarded > 0 && (
                    <button
                      className="drci-link"
                      onClick={() => onDrciFilter(cls, 'Onboarded')}
                      title={`Show ${onboarded} onboarded ${cls} services`}
                      type="button"
                    >
                      ✓ {onboarded}
                    </button>
                  )}
                  {pipeline > 0 && (
                    <button
                      className="drci-link"
                      onClick={() => onDrciFilter(cls)}
                      title={`Show ${pipeline} pipeline ${cls} services`}
                      type="button"
                      style={{ color: 'var(--teal)' }}
                    >
                      ▶ {pipeline}
                    </button>
                  )}
                  {onboarded === 0 && pipeline === 0 && (
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>—</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default DrciBreakdown
