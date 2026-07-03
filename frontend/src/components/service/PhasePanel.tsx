import React, { useState, useRef } from 'react'
import type { Service, PhaseState, PhaseDocument } from '../../types'
import { useLatestAnalysis, useRunAnalysis, useUploadDocument } from '../../hooks/useAnalysis'
import GapAnalysisResult from './GapAnalysisResult'

interface PhasePanelProps {
  service: Service
  phaseIndex: number
  phaseName: string
  phaseDesc: string
  tasks: string[]
  epicId: string
  phaseState?: PhaseState
  phaseDoc?: PhaseDocument
}

type AiTool = 'copilot' | 'azure-openai' | 'github-copilot' | 'claude'

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return iso
  }
}

function buildPrompt(tool: AiTool, service: Service, phaseIndex: number, phaseName: string): string {
  const { name, drci } = service

  switch (tool) {
    case 'copilot':
      return `Review the attached DR documentation for ${name} Phase ${phaseIndex}: ${phaseName}. Identify gaps against DRCI class ${drci} requirements. List critical gaps first.`

    case 'azure-openai':
      return `Analyze this DR document for completeness against ${drci} recovery objectives. Service: ${name}. Phase: ${phaseName}. Identify missing elements and suggest remediation.`

    case 'github-copilot':
      return `# DR Gap Analysis\n# Service: ${name}\n# Phase: ${phaseName}\n# DRCI: ${drci}\n\n# Review the attached document and list gaps as code comments`

    case 'claude':
      return `I'm reviewing DR documentation for ${name} (DRCI class ${drci}), Phase ${phaseIndex}: ${phaseName}. Please analyze the attached document and identify:\n1) Critical gaps that would prevent meeting RTO/RPO\n2) Optional improvements\n\nFor each gap provide a specific solution.`
  }
}

const AI_TOOLS: { id: AiTool; label: string }[] = [
  { id: 'copilot', label: 'Microsoft Copilot' },
  { id: 'azure-openai', label: 'Azure OpenAI' },
  { id: 'github-copilot', label: 'GitHub Copilot' },
  { id: 'claude', label: 'Claude' },
]

const PhasePanel: React.FC<PhasePanelProps> = ({
  service,
  phaseIndex,
  phaseName,
  phaseDesc,
  tasks,
  epicId,
  phaseState,
  phaseDoc: initialPhaseDoc,
}) => {
  const isComplete = phaseState?.is_complete ?? false
  const isActive = phaseState?.is_active ?? false

  // Start expanded if active
  const [isOpen, setIsOpen] = useState(isActive)
  const [selectedTool, setSelectedTool] = useState<AiTool | null>(null)
  const [copied, setCopied] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [currentDoc, setCurrentDoc] = useState<PhaseDocument | undefined>(initialPhaseDoc)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: latestAnalysis, isLoading: analysisLoading } = useLatestAnalysis(
    service.id,
    phaseIndex
  )

  const runAnalysisMutation = useRunAnalysis()
  const uploadMutation = useUploadDocument()

  const indicatorClass = isComplete ? 'complete' : isActive ? 'active' : 'pending'

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadProgress(0)

    // Simulate progress — real progress would use axios onUploadProgress
    const progressInterval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev === null || prev >= 90) return prev
        return prev + 10
      })
    }, 150)

    try {
      const doc = await uploadMutation.mutateAsync({
        serviceId: service.id,
        phaseIndex,
        file,
      })
      clearInterval(progressInterval)
      setUploadProgress(100)
      setCurrentDoc(doc)
      setTimeout(() => setUploadProgress(null), 1000)
    } catch {
      clearInterval(progressInterval)
      setUploadProgress(null)
    }

    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRunAnalysis = async () => {
    try {
      await runAnalysisMutation.mutateAsync({
        serviceId: service.id,
        phaseIndex,
        phaseName,
        documentId: currentDoc?.id,
      })
    } catch {
      // Error handled by mutation state
    }
  }

  const handleCopyPrompt = async () => {
    if (!selectedTool) return
    const prompt = buildPrompt(selectedTool, service, phaseIndex, phaseName)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard may not be available
    }
  }

  const currentPrompt =
    selectedTool ? buildPrompt(selectedTool, service, phaseIndex, phaseName) : null

  return (
    <div className="phase-panel">
      {/* Vertical line indicator */}
      <div className={`phase-indicator ${indicatorClass}`}>
        {isComplete ? '✓' : phaseIndex}
      </div>

      <div className="phase-content">
        {/* Header */}
        <div
          className="phase-header"
          onClick={() => setIsOpen((prev) => !prev)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setIsOpen((prev) => !prev)
          }}
          aria-expanded={isOpen}
        >
          <span className="phase-title">
            Phase {phaseIndex}: {phaseName}
          </span>
          <span className="phase-epic">{epicId}</span>
          {isComplete && (
            <span className="badge badge-green" style={{ fontSize: '10px', padding: '1px 6px' }}>
              Complete
            </span>
          )}
          {isActive && !isComplete && (
            <span className="badge badge-blue" style={{ fontSize: '10px', padding: '1px 6px' }}>
              Active
            </span>
          )}
          <span className={`phase-toggle${isOpen ? ' open' : ''}`}>▼</span>
        </div>

        {/* Body */}
        {isOpen && (
          <div className="phase-body">
            <p className="phase-description">{phaseDesc}</p>

            {/* Checklist */}
            <div className="phase-tasks">
              {tasks.map((task, i) => (
                <div key={i} className="phase-task">
                  <div className={`task-check${isComplete ? ' done' : ''}`}>
                    {isComplete ? '✓' : ''}
                  </div>
                  <span>{task}</span>
                </div>
              ))}
            </div>

            {/* Document Section */}
            <div className="phase-doc-section">
              <h5>Documentation</h5>

              {currentDoc && (
                <div className="current-doc">
                  <span style={{ fontSize: '16px' }}>📄</span>
                  <span className="current-doc-name">{currentDoc.filename}</span>
                  <span className="current-doc-date">{formatDate(currentDoc.uploaded_at)}</span>
                  <a
                    href={currentDoc.blob_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary btn-sm"
                    style={{ textDecoration: 'none', padding: '3px 8px', fontSize: '11px' }}
                  >
                    View
                  </a>
                </div>
              )}

              <div className="file-upload-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  id={`file-upload-${service.id}-${phaseIndex}`}
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
                <label
                  htmlFor={`file-upload-${service.id}-${phaseIndex}`}
                  className="btn-secondary btn-sm"
                  style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  📎 {currentDoc ? 'Replace Document' : 'Attach Document'}
                </label>
                {uploadMutation.isPending && (
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Uploading…
                  </span>
                )}
                {uploadMutation.isSuccess && !uploadMutation.isPending && (
                  <span style={{ fontSize: '12px', color: 'var(--green)' }}>✓ Uploaded</span>
                )}
                {uploadMutation.isError && (
                  <span style={{ fontSize: '12px', color: 'var(--red)' }}>
                    Upload failed
                  </span>
                )}
              </div>

              {uploadProgress !== null && (
                <div className="upload-progress" style={{ marginTop: '8px' }}>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px', display: 'block' }}>
                    {uploadProgress < 100 ? `Uploading… ${uploadProgress}%` : 'Complete'}
                  </span>
                </div>
              )}
            </div>

            {/* Run Analysis */}
            <div style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={handleRunAnalysis}
                disabled={runAnalysisMutation.isPending}
                title={!currentDoc ? 'Attach a document first for best results' : 'Run AI gap analysis on this phase'}
              >
                {runAnalysisMutation.isPending ? (
                  <>
                    <span className="spinner spinner-sm" style={{ borderColor: 'rgba(255,255,255,0.3) rgba(255,255,255,0.3) rgba(255,255,255,0.3) #0d1117', display: 'inline-block' }} />
                    Analyzing…
                  </>
                ) : (
                  '🤖 Run AI Gap Analysis'
                )}
              </button>
              {!currentDoc && (
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Tip: attach a document for document-based analysis
                </span>
              )}
              {runAnalysisMutation.isError && (
                <span style={{ fontSize: '12px', color: 'var(--red)' }}>Analysis failed</span>
              )}
            </div>

            {/* AI Tool Prompts */}
            <div className="ai-tools-section">
              <h5>AI Tool Prompts</h5>
              <div className="ai-tool-buttons">
                {AI_TOOLS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className={`ai-tool-btn${selectedTool === id ? ' selected' : ''}`}
                    onClick={() => setSelectedTool((prev) => (prev === id ? null : id))}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {selectedTool && currentPrompt && (
                <div className="ai-prompt-box">
                  <pre>{currentPrompt}</pre>
                  <div className="ai-prompt-copy">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={handleCopyPrompt}
                      style={{ fontSize: '11px' }}
                    >
                      {copied ? '✓ Copied' : '📋 Copy'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Gap Analysis Result */}
            <GapAnalysisResult
              result={latestAnalysis ?? null}
              isLoading={analysisLoading || runAnalysisMutation.isPending}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default PhasePanel
