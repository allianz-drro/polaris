import React, { useState, useEffect, useCallback } from 'react'
import type { ScopeEditRequest } from '../../types'
import { useService } from '../../hooks/useServices'
import { useUpdateScope } from '../../hooks/useServices'
import { useLatestAnalysis } from '../../hooks/useAnalysis'
import Badge from '../common/Badge'
import Spinner from '../common/Spinner'
import PhasePanel from './PhasePanel'

interface ServiceModalProps {
  serviceId: number | null
  onClose: () => void
}

type ModalTab = 'overview' | 'journey' | 'analysis' | 'raci' | 'docs'

/* ------------------------------------------------------------------ */
/* Phase definitions                                                    */
/* ------------------------------------------------------------------ */

interface PhaseDef {
  index: number
  name: string
  desc: string
  tasks: string[]
  epic: string
}

const PHASES: PhaseDef[] = [
  {
    index: 1,
    name: 'Service Discovery & Intake',
    desc: 'Gather BSN, owner contacts, DRCI classification, and complete service intake form.',
    tasks: [
      'Complete Service Intake Form',
      'Confirm DRCI Classification',
      'Identify Owner, Manager & SME',
      'Add to POLARIS Dashboard',
    ],
    epic: 'POLARIS-10',
  },
  {
    index: 2,
    name: 'DR Architecture Review',
    desc: 'Review existing DR architecture, identify dependencies, document recovery flows.',
    tasks: [
      'Document Current Architecture',
      'Map Application Dependencies',
      'Review RTO/RPO Requirements',
      'DR Architecture Sign-off',
    ],
    epic: 'POLARIS-20',
  },
  {
    index: 3,
    name: 'DRRO Configuration',
    desc: 'Configure DRRO tooling, set up monitoring, validate connectivity.',
    tasks: [
      'DRRO Tool Configuration',
      'Monitoring Setup',
      'Connectivity Validation',
      'DRRO Sign-off',
    ],
    epic: 'POLARIS-30',
  },
  {
    index: 4,
    name: 'Runbook Development',
    desc: 'Develop DR runbooks, document failover procedures, validate with SME.',
    tasks: [
      'Draft DR Runbook',
      'Failover Procedure Documentation',
      'SME Review & Sign-off',
      'Runbook Published to Confluence',
    ],
    epic: 'POLARIS-40',
  },
  {
    index: 5,
    name: 'DR Testing',
    desc: 'Execute DR tests, document results, remediate any gaps found.',
    tasks: [
      'DR Test Plan Created',
      'Test Executed Successfully',
      'Results Documented',
      'Gaps Remediated',
    ],
    epic: 'POLARIS-50',
  },
  {
    index: 6,
    name: 'Certification & Sign-off',
    desc: 'Obtain formal DR certification, complete compliance checks, get management sign-off.',
    tasks: [
      'DR Certification Completed',
      'Compliance Check Passed',
      'Management Sign-off Obtained',
      'Certification Recorded in POLARIS',
    ],
    epic: 'POLARIS-60',
  },
  {
    index: 7,
    name: 'Steady-State Operations',
    desc: 'Ongoing DR monitoring, annual review cycle, change management integration.',
    tasks: [
      'Annual DR Review Scheduled',
      'Change Management Process Integrated',
      'Monitoring Dashboards Active',
      'Escalation Paths Documented',
    ],
    epic: 'POLARIS-70',
  },
]

/* ------------------------------------------------------------------ */
/* Phase Analysis Summary row                                           */
/* ------------------------------------------------------------------ */

interface PhaseAnalysisSummaryProps {
  serviceId: number
  phase: PhaseDef
  onRunAll?: () => void
}

const PhaseAnalysisSummary: React.FC<PhaseAnalysisSummaryProps> = ({
  serviceId,
  phase,
}) => {
  const { data: analysis, isLoading } = useLatestAnalysis(serviceId, phase.index)

  const critical = analysis?.gaps.filter((g) => g.sev === 'Critical').length ?? 0
  const optional = analysis?.gaps.filter((g) => g.sev === 'Optional').length ?? 0

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '10px 14px',
        background: 'var(--surface-2)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
        fontSize: '13px',
      }}
    >
      <span
        style={{
          width: '24px',
          height: '24px',
          borderRadius: '50%',
          background: 'var(--surface-3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '11px',
          fontWeight: 700,
          color: 'var(--text-muted)',
          flexShrink: 0,
        }}
      >
        {phase.index}
      </span>
      <span style={{ flex: 1, fontWeight: 500 }}>{phase.name}</span>
      {isLoading ? (
        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>loading…</span>
      ) : analysis ? (
        <div style={{ display: 'flex', gap: '6px' }}>
          {critical > 0 && <Badge text={`${critical} critical`} variant="red" />}
          {optional > 0 && <Badge text={`${optional} optional`} variant="gold" />}
          {critical === 0 && optional === 0 && (
            <Badge text="No gaps" variant="green" />
          )}
        </div>
      ) : (
        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Not run</span>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Toast                                                                */
/* ------------------------------------------------------------------ */

interface ToastMsg {
  id: number
  type: 'success' | 'error' | 'info'
  message: string
}

let toastIdCounter = 0

function useToasts() {
  const [toasts, setToasts] = useState<ToastMsg[]>([])

  const addToast = useCallback((type: ToastMsg['type'], message: string) => {
    const id = ++toastIdCounter
    setToasts((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3500)
  }, [])

  return { toasts, addToast }
}

/* ------------------------------------------------------------------ */
/* Main modal                                                           */
/* ------------------------------------------------------------------ */

const ServiceModal: React.FC<ServiceModalProps> = ({ serviceId, onClose }) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('overview')
  const { toasts, addToast } = useToasts()

  const { data: service, isLoading, isError } = useService(serviceId)
  const updateScopeMutation = useUpdateScope()

  // Scope form state
  const [scopeForm, setScopeForm] = useState<ScopeEditRequest>({})
  const [formDirty, setFormDirty] = useState(false)

  // Initialise form from service data
  useEffect(() => {
    if (service) {
      setScopeForm({
        status: service.status || '',
        orch: service.orch || '',
        prio: service.prio || '',
        drro: service.drro || '',
        aiops: service.aiops || '',
        comment: service.comment || '',
      })
      setFormDirty(false)
    }
  }, [service])

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [onClose])

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [])

  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose()
  }

  const handleScopeChange = (field: keyof ScopeEditRequest, value: string) => {
    setScopeForm((prev) => ({ ...prev, [field]: value }))
    setFormDirty(true)
  }

  const handleScopeSave = async () => {
    if (!service) return
    try {
      await updateScopeMutation.mutateAsync({ id: service.id, req: scopeForm })
      addToast('success', 'Scope updated successfully')
      setFormDirty(false)
    } catch {
      addToast('error', 'Failed to save changes. Please try again.')
    }
  }

  const tabs: { id: ModalTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'journey', label: 'Onboarding Journey' },
    { id: 'analysis', label: 'DR Analysis' },
    { id: 'raci', label: 'RACI' },
    { id: 'docs', label: 'Documentation' },
  ]

  return (
    <>
      <div className="modal-overlay" onClick={handleOverlayClick} role="dialog" aria-modal>
        <div className="modal-panel">
          {/* Header */}
          <div className="modal-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0 }}>
              {service ? (
                <>
                  <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                    {service.name}
                  </h2>
                  {service.bsn && <span className="chip">{service.bsn}</span>}
                  {service.drci && <Badge text={service.drci} />}
                  {service.track && (
                    <span className={`track-label track-${service.track.toLowerCase()}`}>
                      {service.track}
                    </span>
                  )}
                </>
              ) : (
                <div style={{ height: '24px', width: '180px', background: 'var(--surface-3)', borderRadius: '4px' }} />
              )}
            </div>
            <button className="modal-close" onClick={onClose} aria-label="Close modal" type="button">
              ✕
            </button>
          </div>

          {/* Tabs */}
          <div className="modal-tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`modal-tab${activeTab === tab.id ? ' active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="modal-body">
            {isLoading && <Spinner size="lg" label="Loading service details…" />}
            {isError && (
              <div className="empty-state">
                <div className="empty-state-icon">⚠️</div>
                <div className="empty-state-text">Failed to load service data</div>
                <div className="empty-state-sub">Please close and try again.</div>
              </div>
            )}

            {service && (
              <>
                {/* ============================================================ */}
                {/* OVERVIEW TAB                                                  */}
                {/* ============================================================ */}
                {activeTab === 'overview' && (
                  <div className="animate-fade-in">
                    <div className="detail-grid" style={{ marginBottom: 'var(--space-6)' }}>
                      {/* Left column: service details */}
                      <div>
                        <div className="detail-section-title">Service Details</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          <div className="detail-field">
                            <span className="detail-field-label">Area</span>
                            <span className="detail-field-value">{service.area || '—'}</span>
                          </div>
                          <div className="detail-field">
                            <span className="detail-field-label">Owner</span>
                            <span className="detail-field-value">{service.owner || '—'}</span>
                          </div>
                          <div className="detail-field">
                            <span className="detail-field-label">Manager</span>
                            <span className="detail-field-value">{service.mgr || '—'}</span>
                          </div>
                          <div className="detail-field">
                            <span className="detail-field-label">SME</span>
                            <span className="detail-field-value">{service.sme || '—'}</span>
                          </div>
                          {service.trans && (
                            <div className="detail-field">
                              <span className="detail-field-label">Transition Contact</span>
                              <span className="detail-field-value">{service.trans}</span>
                            </div>
                          )}
                          {service.comment && (
                            <div className="detail-field">
                              <span className="detail-field-label">Comment</span>
                              <span className="detail-field-value" style={{ color: 'var(--text-secondary)' }}>
                                {service.comment}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right column: scope */}
                      <div>
                        <div className="detail-section-title">Scope</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                          <div className="detail-field">
                            <span className="detail-field-label">Automation Scope</span>
                            <div style={{ marginTop: '4px' }}>
                              <Badge text={service.automation_scope || 'Not Set'} />
                            </div>
                            {service.automation_scope && (
                              <span className="detail-field-value text-secondary" style={{ fontSize: '12px', marginTop: '4px' }}>
                                {service.automation_scope === 'In Scope'
                                  ? 'Service is included in DRRO automation scope'
                                  : service.automation_scope === 'Out of Scope'
                                  ? 'Service is excluded from automation (manual DR)'
                                  : 'Scope to be determined'}
                              </span>
                            )}
                          </div>
                          <div className="detail-field">
                            <span className="detail-field-label">Orchestration Scope</span>
                            <div style={{ marginTop: '4px' }}>
                              <Badge text={service.orchestration_scope || 'Not Set'} />
                            </div>
                            {service.orchestration_scope && (
                              <span className="detail-field-value text-secondary" style={{ fontSize: '12px', marginTop: '4px' }}>
                                {service.orchestration_scope === 'In Scope'
                                  ? 'Service participates in orchestrated DR failover'
                                  : service.orchestration_scope === 'Out of Scope'
                                  ? 'Service not included in orchestrated failover sequence'
                                  : 'Orchestration scope pending review'}
                              </span>
                            )}
                          </div>
                          <div className="detail-field">
                            <span className="detail-field-label">Current Status</span>
                            <div style={{ marginTop: '4px' }}>
                              <Badge text={service.status_label || service.status || 'Not Started'} />
                            </div>
                          </div>
                          <div className="detail-field">
                            <span className="detail-field-label">Priority</span>
                            <div style={{ marginTop: '4px' }}>
                              {service.prio ? <Badge text={service.prio} /> : <span className="text-muted">Not set</span>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Scope edit form */}
                    <div className="scope-edit-form">
                      <h4>Edit Scope & Status</h4>
                      <div className="form-grid">
                        <div className="form-field">
                          <label htmlFor={`scope-status-${service.id}`}>Status</label>
                          <select
                            id={`scope-status-${service.id}`}
                            className="form-select"
                            value={scopeForm.status ?? ''}
                            onChange={(e) => handleScopeChange('status', e.target.value)}
                          >
                            <option value="">Not Started</option>
                            <option value="Onboarded">Onboarded</option>
                            <option value="Partially Onboarded">Partially Onboarded</option>
                          </select>
                        </div>

                        <div className="form-field">
                          <label htmlFor={`scope-orch-${service.id}`}>Orchestration</label>
                          <select
                            id={`scope-orch-${service.id}`}
                            className="form-select"
                            value={scopeForm.orch ?? ''}
                            onChange={(e) => handleScopeChange('orch', e.target.value)}
                          >
                            <option value="">—</option>
                            <option value="In Scope">In Scope</option>
                            <option value="Out of Scope">Out of Scope</option>
                            <option value="Scope TBD">Scope TBD</option>
                            <option value="Scope TBC">Scope TBC</option>
                          </select>
                        </div>

                        <div className="form-field">
                          <label htmlFor={`scope-prio-${service.id}`}>Priority</label>
                          <select
                            id={`scope-prio-${service.id}`}
                            className="form-select"
                            value={scopeForm.prio ?? ''}
                            onChange={(e) => handleScopeChange('prio', e.target.value)}
                          >
                            <option value="">—</option>
                            <option value="Priority 1">Priority 1</option>
                            <option value="Priority 2">Priority 2</option>
                            <option value="Priority 3">Priority 3</option>
                          </select>
                        </div>

                        <div className="form-field">
                          <label htmlFor={`scope-drro-${service.id}`}>DRRO Status</label>
                          <select
                            id={`scope-drro-${service.id}`}
                            className="form-select"
                            value={scopeForm.drro ?? ''}
                            onChange={(e) => handleScopeChange('drro', e.target.value)}
                          >
                            <option value="">—</option>
                            <option value="Not Started">Not Started</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Complete">Complete</option>
                            <option value="Blocked">Blocked</option>
                          </select>
                        </div>

                        <div className="form-field">
                          <label htmlFor={`scope-aiops-${service.id}`}>AIOps</label>
                          <select
                            id={`scope-aiops-${service.id}`}
                            className="form-select"
                            value={scopeForm.aiops ?? ''}
                            onChange={(e) => handleScopeChange('aiops', e.target.value)}
                          >
                            <option value="">—</option>
                            <option value="In Scope">In Scope</option>
                            <option value="Out of Scope">Out of Scope</option>
                            <option value="TBD">TBD</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-field" style={{ marginBottom: 'var(--space-4)' }}>
                        <label htmlFor={`scope-comment-${service.id}`}>Comment</label>
                        <textarea
                          id={`scope-comment-${service.id}`}
                          className="form-textarea"
                          value={scopeForm.comment ?? ''}
                          onChange={(e) => handleScopeChange('comment', e.target.value)}
                          placeholder="Add a comment or notes…"
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={handleScopeSave}
                          disabled={!formDirty || updateScopeMutation.isPending}
                        >
                          {updateScopeMutation.isPending ? 'Saving…' : 'Save Changes'}
                        </button>
                        {formDirty && (
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => {
                              setScopeForm({
                                status: service.status || '',
                                orch: service.orch || '',
                                prio: service.prio || '',
                                drro: service.drro || '',
                                aiops: service.aiops || '',
                                comment: service.comment || '',
                              })
                              setFormDirty(false)
                            }}
                          >
                            Discard
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* ONBOARDING JOURNEY TAB                                        */}
                {/* ============================================================ */}
                {activeTab === 'journey' && (
                  <div className="animate-fade-in">
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
                      Seven-phase DR onboarding journey for <strong>{service.name}</strong>.
                      Click any phase to expand details, upload documentation, and run AI gap analysis.
                    </p>
                    <div className="phase-stepper">
                      {PHASES.map((phase) => (
                        <PhasePanel
                          key={phase.index}
                          service={service}
                          phaseIndex={phase.index}
                          phaseName={phase.name}
                          phaseDesc={phase.desc}
                          tasks={phase.tasks}
                          epicId={phase.epic}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* DR ANALYSIS TAB                                               */}
                {/* ============================================================ */}
                {activeTab === 'analysis' && (
                  <div className="animate-fade-in">
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: 'var(--space-5)' }}>
                      Aggregated AI gap analysis results across all onboarding phases for{' '}
                      <strong>{service.name}</strong>.
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {PHASES.map((phase) => (
                        <PhaseAnalysisSummary
                          key={phase.index}
                          serviceId={service.id}
                          phase={phase}
                        />
                      ))}
                    </div>

                    <div
                      style={{
                        marginTop: 'var(--space-5)',
                        padding: 'var(--space-4)',
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '12px',
                        color: 'var(--text-muted)',
                      }}
                    >
                      Navigate to the <strong style={{ color: 'var(--text-secondary)' }}>Onboarding Journey</strong> tab
                      to upload documents and run detailed gap analysis for individual phases.
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* RACI TAB                                                      */}
                {/* ============================================================ */}
                {activeTab === 'raci' && (
                  <div className="animate-fade-in">
                    {/* Track info */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        marginBottom: 'var(--space-5)',
                        padding: 'var(--space-4)',
                        background: 'var(--surface-2)',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                        Track:
                      </span>
                      {service.track ? (
                        <span className={`track-label track-${service.track.toLowerCase()}`}>
                          {service.track}
                        </span>
                      ) : (
                        <span className="text-muted">Not determined</span>
                      )}
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', marginLeft: '8px' }}>
                        {service.track === 'CV'
                          ? 'Continuous Validation — uses CV tooling for DR verification'
                          : service.track === 'SRM'
                          ? 'Site Recovery Manager — uses VMware SRM for orchestrated failover'
                          : 'Track assignment pending'}
                      </span>
                    </div>

                    {/* SRM Technical Users */}
                    <div className="detail-section">
                      <div className="detail-section-title">SRM Technical Accounts</div>
                      <table className="raci-table">
                        <thead>
                          <tr>
                            <th>Username</th>
                            <th>Host / System</th>
                            <th>Port</th>
                            <th>Protocol</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td><code style={{ fontFamily: 'SFMono-Regular, Consolas, monospace', fontSize: '12px' }}>WWG00M\zir49s3</code></td>
                            <td>vCenter</td>
                            <td>443</td>
                            <td>HTTPS</td>
                          </tr>
                          <tr>
                            <td><code style={{ fontFamily: 'SFMono-Regular, Consolas, monospace', fontSize: '12px' }}>ao7ipc05</code></td>
                            <td>Linux VMs</td>
                            <td>22</td>
                            <td>SSH</td>
                          </tr>
                          <tr>
                            <td><code style={{ fontFamily: 'SFMono-Regular, Consolas, monospace', fontSize: '12px' }}>ao7ipc04</code></td>
                            <td>Windows VMs</td>
                            <td>135</td>
                            <td>WMI</td>
                          </tr>
                          <tr>
                            <td><code style={{ fontFamily: 'SFMono-Regular, Consolas, monospace', fontSize: '12px' }}>WWG00M\aq4qi7g</code></td>
                            <td>MSSQL</td>
                            <td>1433</td>
                            <td>SQL</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* SRM API Endpoints */}
                    <div className="detail-section">
                      <div className="detail-section-title">SRM API Endpoints</div>
                      <table className="raci-table">
                        <thead>
                          <tr>
                            <th>Hostname</th>
                            <th>Entity</th>
                            <th>Data Centre</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td><code style={{ fontFamily: 'SFMono-Regular, Consolas, monospace', fontSize: '12px' }}>val01009.srv.allianz</code></td>
                            <td>Entity 1</td>
                            <td>Frankfurt DC</td>
                          </tr>
                          <tr>
                            <td><code style={{ fontFamily: 'SFMono-Regular, Consolas, monospace', fontSize: '12px' }}>val01018.srv.allianz</code></td>
                            <td>Entity 2</td>
                            <td>Paris DC</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* RACI Matrix */}
                    <div className="detail-section">
                      <div className="detail-section-title">RACI Matrix</div>
                      <div style={{ overflowX: 'auto' }}>
                        <table className="raci-table">
                          <thead>
                            <tr>
                              <th>Activity</th>
                              <th>Service Owner</th>
                              <th>DR Manager</th>
                              <th>SME</th>
                              <th>POLARIS Platform</th>
                              <th>DRRO Team</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[
                              ['Service Intake & Registration', 'R', 'A', 'C', 'I', 'I'],
                              ['DRCI Classification', 'C', 'R', 'C', 'I', 'A'],
                              ['DR Architecture Review', 'C', 'A', 'R', 'I', 'C'],
                              ['DRRO Configuration', 'I', 'A', 'C', 'R', 'R'],
                              ['Runbook Development', 'C', 'A', 'R', 'I', 'C'],
                              ['DR Test Execution', 'C', 'A', 'R', 'I', 'R'],
                              ['Certification Sign-off', 'R', 'A', 'C', 'I', 'C'],
                              ['Steady-State Monitoring', 'I', 'A', 'C', 'R', 'R'],
                            ].map(([activity, ...roles]) => (
                              <tr key={activity}>
                                <td>{activity}</td>
                                {roles.map((role, i) => (
                                  <td
                                    key={i}
                                    className={
                                      role === 'R' ? 'raci-r'
                                      : role === 'A' ? 'raci-a'
                                      : role === 'C' ? 'raci-c'
                                      : 'raci-i'
                                    }
                                  >
                                    {role}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--text-muted)', display: 'flex', gap: '16px' }}>
                        <span><strong style={{ color: 'var(--red)' }}>R</strong> = Responsible</span>
                        <span><strong style={{ color: 'var(--gold)' }}>A</strong> = Accountable</span>
                        <span><strong style={{ color: 'var(--blue)' }}>C</strong> = Consulted</span>
                        <span><strong style={{ color: 'var(--text-muted)' }}>I</strong> = Informed</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================ */}
                {/* DOCUMENTATION TAB                                             */}
                {/* ============================================================ */}
                {activeTab === 'docs' && (
                  <div className="animate-fade-in">
                    {service.status !== 'Onboarded' && (
                      <div
                        style={{
                          padding: 'var(--space-3) var(--space-4)',
                          background: 'var(--gold-bg)',
                          border: '1px solid rgba(227,179,65,0.25)',
                          borderRadius: 'var(--radius-md)',
                          fontSize: '12px',
                          color: 'var(--gold)',
                          marginBottom: 'var(--space-5)',
                        }}
                      >
                        ⚠ Full documentation is available for Onboarded services.
                        Some links may not yet be active for this service.
                      </div>
                    )}

                    {/* Confluence */}
                    <div className="detail-section">
                      <div className="detail-section-title">Confluence Documentation</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {[
                          { label: 'DR Architecture Document', path: `DR-Architecture-${service.bsn}` },
                          { label: 'DR Runbook', path: `DR-Runbook-${service.bsn}` },
                          { label: 'Test Results', path: `DR-Test-Results-${service.bsn}` },
                          { label: 'DRCI Certificate', path: `DRCI-Certificate-${service.bsn}` },
                        ].map(({ label, path }) => (
                          <div
                            key={path}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              padding: '10px 14px',
                              background: 'var(--surface-2)',
                              border: '1px solid var(--border)',
                              borderRadius: 'var(--radius-md)',
                            }}
                          >
                            <span style={{ fontSize: '16px' }}>📝</span>
                            <span style={{ flex: 1, fontSize: '13px' }}>{label}</span>
                            <a
                              href={`https://confluence.allianz.com/display/POLARIS/${path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-secondary btn-sm"
                              style={{ textDecoration: 'none' }}
                            >
                              Open ↗
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Amelia */}
                    <div className="detail-section">
                      <div className="detail-section-title">Amelia Workflow</div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          padding: 'var(--space-4)',
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                        }}
                      >
                        <span style={{ fontSize: '16px' }}>🤖</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '13px', fontWeight: 500 }}>DR Onboarding Workflow</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                            Amelia automation workflow for {service.name}
                          </div>
                        </div>
                        <Badge
                          text={service.status === 'Onboarded' ? 'Active' : 'Pending'}
                          variant={service.status === 'Onboarded' ? 'green' : 'grey'}
                        />
                        <button type="button" className="btn-secondary btn-sm">
                          Open Amelia ↗
                        </button>
                      </div>
                    </div>

                    {/* Sync */}
                    <div className="detail-section">
                      <div className="detail-section-title">Data Sync</div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          padding: 'var(--space-4)',
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                        }}
                      >
                        <div style={{ flex: 1, fontSize: '13px', color: 'var(--text-secondary)' }}>
                          Synchronise service data with Confluence, Jira, and the POLARIS data store.
                        </div>
                        <button type="button" className="btn-secondary btn-sm">
                          ⟳ Sync Documentation
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Toast Container */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <span>{toast.type === 'success' ? '✓' : toast.type === 'error' ? '✕' : 'ℹ'}</span>
            <span className="toast-message">{toast.message}</span>
          </div>
        ))}
      </div>
    </>
  )
}

export default ServiceModal
