import React, { useState, useEffect, useMemo } from 'react'
import type { Service, ServiceFilters } from '../../types'
import Badge from '../common/Badge'
import Spinner from '../common/Spinner'
import { exportCsv } from '../../api/services'

interface ServiceTableProps {
  services: Service[]
  filters: ServiceFilters
  onFilterChange: (f: ServiceFilters) => void
  onServiceClick: (id: number) => void
  isLoading: boolean
}

const DRCI_OPTIONS = ['NDR', '00H', '01H', '02H', '04H', '08H']
const STATUS_OPTIONS = ['Onboarded', 'In Scope', 'Partially Onboarded', 'DR Ready', 'Not Started']
const PRIORITY_OPTIONS = ['Priority 1', 'Priority 2', 'Priority 3']
const TRACK_OPTIONS = ['CV', 'SRM']

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

const ServiceTable: React.FC<ServiceTableProps> = ({
  services,
  filters,
  onFilterChange,
  onServiceClick,
  isLoading,
}) => {
  const [searchInput, setSearchInput] = useState(filters.q ?? '')
  const debouncedSearch = useDebounce(searchInput, 300)

  // Sync debounced search into filters
  useEffect(() => {
    onFilterChange({ ...filters, q: debouncedSearch || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  // Unique areas from data
  const areas = useMemo(
    () => Array.from(new Set(services.map((s) => s.area).filter(Boolean))).sort(),
    [services]
  )

  const hasActiveFilters =
    !!filters.q ||
    !!filters.area ||
    !!filters.status ||
    !!filters.track ||
    !!filters.drci ||
    !!filters.priority

  const handleClearFilters = () => {
    setSearchInput('')
    onFilterChange({})
  }

  return (
    <div className="service-table-container">
      {/* Filter Bar */}
      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search services, BSN, owner…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search services"
        />

        <select
          className="flt"
          value={filters.area ?? ''}
          onChange={(e) =>
            onFilterChange({ ...filters, area: e.target.value || undefined })
          }
          aria-label="Filter by area"
        >
          <option value="">All Areas</option>
          {areas.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>

        <select
          className="flt"
          value={filters.status ?? ''}
          onChange={(e) =>
            onFilterChange({ ...filters, status: e.target.value || undefined })
          }
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          className="flt"
          value={filters.drci ?? ''}
          onChange={(e) =>
            onFilterChange({ ...filters, drci: e.target.value || undefined })
          }
          aria-label="Filter by DRCI class"
        >
          <option value="">All DRCI</option>
          {DRCI_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          className="flt"
          value={filters.track ?? ''}
          onChange={(e) =>
            onFilterChange({ ...filters, track: e.target.value || undefined })
          }
          aria-label="Filter by track"
        >
          <option value="">All Tracks</option>
          {TRACK_OPTIONS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          className="flt"
          value={filters.priority ?? ''}
          onChange={(e) =>
            onFilterChange({ ...filters, priority: e.target.value || undefined })
          }
          aria-label="Filter by priority"
        >
          <option value="">All Priorities</option>
          {PRIORITY_OPTIONS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={handleClearFilters}
          >
            ✕ Clear
          </button>
        )}

        <button
          type="button"
          className="btn-secondary btn-sm"
          onClick={exportCsv}
          title="Export as CSV"
        >
          ↓ Export CSV
        </button>
      </div>

      {/* Count */}
      <div className="table-count">
        {isLoading
          ? 'Loading services…'
          : `Showing ${services.length} service${services.length !== 1 ? 's' : ''}`}
      </div>

      {/* Table */}
      {isLoading ? (
        <Spinner size="md" label="Loading services…" />
      ) : services.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">◈</div>
          <div className="empty-state-text">No services match your filters</div>
          {hasActiveFilters && (
            <div className="empty-state-sub">
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={handleClearFilters}
                style={{ marginTop: '12px' }}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="service-table-scroll">
          <table className="service-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Area</th>
                <th>DRCI</th>
                <th>Track</th>
                <th>Status</th>
                <th>Priority</th>
                <th>DRRO</th>
                <th>Scope</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr
                  key={service.id}
                  onClick={() => onServiceClick(service.id)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onServiceClick(service.id)
                  }}
                  aria-label={`Open ${service.name}`}
                >
                  <td>
                    <div className="service-name">{service.name}</div>
                    <div className="service-bsn">{service.bsn}</div>
                  </td>
                  <td>{service.area || <span className="text-muted">—</span>}</td>
                  <td>
                    <Badge text={service.drci || '—'} />
                  </td>
                  <td>
                    {service.track ? (
                      <span className={`track-label track-${service.track.toLowerCase()}`}>
                        {service.track}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    <Badge text={service.status_label || service.status || 'Not Started'} />
                  </td>
                  <td>
                    {service.prio ? (
                      <Badge text={service.prio} />
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    {service.drro ? (
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {service.drro}
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {service.automation_scope && (
                        <Badge text={service.automation_scope} />
                      )}
                      {service.orchestration_scope && service.orchestration_scope !== service.automation_scope && (
                        <Badge text={service.orchestration_scope} />
                      )}
                      {!service.automation_scope && !service.orchestration_scope && (
                        <span className="text-muted">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default ServiceTable
