import React from 'react'
import type { Service, ServiceFilters } from '../../types'

interface StatsRowProps {
  services: Service[]
  activeFilter: ServiceFilters
  onFilterChange: (f: ServiceFilters) => void
}

interface StatCardProps {
  label: string
  count: number
  icon: string
  isActive: boolean
  onClick: () => void
  accentColor: string
}

const StatCard: React.FC<StatCardProps> = ({
  label,
  count,
  icon,
  isActive,
  onClick,
  accentColor,
}) => (
  <div
    className={`stat-card${isActive ? ' active' : ''}`}
    onClick={onClick}
    role="button"
    tabIndex={0}
    onKeyDown={(e) => {
      if (e.key === 'Enter' || e.key === ' ') onClick()
    }}
    style={{ '--card-accent': accentColor } as React.CSSProperties}
    title={`Filter: ${label}`}
  >
    <div className="stat-card-icon">{icon}</div>
    <div className="stat-card-count">{count}</div>
    <div className="stat-card-label">{label}</div>
  </div>
)

const StatsRow: React.FC<StatsRowProps> = ({ services, activeFilter, onFilterChange }) => {
  const total = services.length
  const onboarded = services.filter((s) => s.status_label === 'Onboarded').length
  const activePipeline = services.filter((s) => s.status_label === 'In Scope').length
  const drReady = services.filter((s) => s.status_label === 'DR Ready').length
  const firstWave = services.filter((s) => s.prio === 'Priority 1').length

  const isTotalActive =
    !activeFilter.status && !activeFilter.priority && !activeFilter.track && !activeFilter.area && !activeFilter.drci

  return (
    <div className="stat-cards-row">
      <StatCard
        label="Total Services"
        count={total}
        icon="◈"
        isActive={isTotalActive}
        onClick={() => onFilterChange({})}
        accentColor="var(--blue)"
      />
      <StatCard
        label="Onboarded in DRRO"
        count={onboarded}
        icon="✓"
        isActive={activeFilter.status === 'Onboarded'}
        onClick={() => onFilterChange({ status: 'Onboarded' })}
        accentColor="var(--green)"
      />
      <StatCard
        label="Active Pipeline"
        count={activePipeline}
        icon="▶"
        isActive={activeFilter.status === 'In Scope'}
        onClick={() => onFilterChange({ status: 'In Scope' })}
        accentColor="var(--blue)"
      />
      <StatCard
        label="DR Ready"
        count={drReady}
        icon="⚡"
        isActive={activeFilter.status === 'DR Ready'}
        onClick={() => onFilterChange({ status: 'DR Ready' })}
        accentColor="var(--teal)"
      />
      <StatCard
        label="First-Wave Onboarding"
        count={firstWave}
        icon="★"
        isActive={activeFilter.priority === 'Priority 1'}
        onClick={() => onFilterChange({ priority: 'Priority 1' })}
        accentColor="var(--gold)"
      />
    </div>
  )
}

export default StatsRow
