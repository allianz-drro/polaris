import React from 'react'
import type { AnalysisResult } from '../../types'
import Badge from '../common/Badge'
import Spinner from '../common/Spinner'

interface GapAnalysisResultProps {
  result: AnalysisResult | null
  isLoading: boolean
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

const GapAnalysisResult: React.FC<GapAnalysisResultProps> = ({ result, isLoading }) => {
  if (isLoading) {
    return <Spinner size="md" label="Running AI analysis…" />
  }

  if (!result) {
    return (
      <div className="gap-empty">
        <div className="gap-empty-icon">🔍</div>
        <div style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
          No analysis run yet for this phase.
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Attach a document and click "Run AI Gap Analysis" to begin.
        </div>
      </div>
    )
  }

  const criticalGaps = result.gaps.filter((g) => g.sev === 'Critical')
  const optionalGaps = result.gaps.filter((g) => g.sev === 'Optional')

  return (
    <div className="animate-fade-in">
      {/* Summary */}
      <div className="gap-summary">
        <strong style={{ color: criticalGaps.length > 0 ? 'var(--red)' : 'var(--green)' }}>
          {criticalGaps.length} critical gap{criticalGaps.length !== 1 ? 's' : ''}
        </strong>
        <span style={{ margin: '0 6px', color: 'var(--border)' }}>·</span>
        <strong style={{ color: 'var(--gold)' }}>
          {optionalGaps.length} improvement{optionalGaps.length !== 1 ? 's' : ''}
        </strong>
        <span> found</span>
      </div>

      {result.gaps.length === 0 ? (
        <div
          style={{
            padding: '16px',
            background: 'var(--green-bg)',
            border: '1px solid rgba(86,211,100,0.2)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--green)',
            fontSize: '13px',
          }}
        >
          ✓ No gaps identified — documentation meets all requirements for this phase.
        </div>
      ) : (
        <div className="gap-list">
          {/* Critical gaps first */}
          {criticalGaps.map((gap, idx) => (
            <div key={`c-${idx}`} className="gap-row">
              <div className="gap-row-header">
                <Badge text="Critical" variant="red" />
                <p className="gap-text">{gap.gap}</p>
              </div>
              <div className="gap-sol">
                <strong>Proposed Solution</strong>
                {gap.sol}
              </div>
            </div>
          ))}
          {/* Optional gaps */}
          {optionalGaps.map((gap, idx) => (
            <div key={`o-${idx}`} className="gap-row">
              <div className="gap-row-header">
                <Badge text="Optional" variant="gold" />
                <p className="gap-text">{gap.gap}</p>
              </div>
              <div className="gap-sol">
                <strong>Proposed Solution</strong>
                {gap.sol}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Meta */}
      <div className="gap-analysis-meta">
        <span>Analysis run: {formatDate(result.created_at)}</span>
        <span>·</span>
        <Badge
          text={result.analysis_type === 'document' ? 'Document Analysis' : 'Knowledge Base'}
          variant={result.analysis_type === 'document' ? 'teal' : 'purple'}
        />
        {result.created_by && (
          <>
            <span>·</span>
            <span>by {result.created_by}</span>
          </>
        )}
      </div>
    </div>
  )
}

export default GapAnalysisResult
