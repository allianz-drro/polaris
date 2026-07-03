from __future__ import annotations

import json
import logging

from openai import AsyncAzureOpenAI

from app.config import get_settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

CV_DRCI: list[str] = ["HWP", "10D", "02W", "03W", "4+W", "04+W", "2W", "3W"]

PHASE_CHECKLISTS: dict[str, list[str]] = {
    "Discovery": [
        "Service inventory entry exists with BSN, name, area, and owner details",
        "DRCI (Recovery Class Indicator) code assigned and validated",
        "DR track determined (CV = Commvault, SRM = VMware Site Recovery Manager)",
        "Service owner, manager, SME and transition contact identified",
        "Service criticality and priority classification confirmed",
        "Initial stakeholder alignment meeting completed",
        "Dependencies on downstream/upstream services documented",
    ],
    "Assessment": [
        "Current DR state assessment completed",
        "RTO (Recovery Time Objective) and RPO (Recovery Point Objective) targets documented",
        "Infrastructure topology diagram reviewed (VMs, storage, network)",
        "Existing backup/replication mechanisms identified",
        "Gap analysis between current state and DR target state performed",
        "Compliance and regulatory requirements reviewed",
        "Risk register entry created or updated",
    ],
    "Design": [
        "DR solution design document created and approved",
        "Failover runbook drafted",
        "Network configuration for DR site documented (VLANs, IP addressing, DNS)",
        "Storage replication design confirmed (SRM: Array-based or vSphere Replication; CV: subclient policy)",
        "Recovery plan structure defined in SRM or Commvault",
        "Amelia ITSM orchestration workflow design reviewed",
        "Change Advisory Board (CAB) pre-approval obtained if required",
    ],
    "Implementation": [
        "DR infrastructure provisioned at recovery site",
        "Replication configured and validated (lag < RPO target)",
        "VMware SRM protection groups and recovery plans created (SRM track)",
        "Commvault subclient, storage policy and schedule configured (CV track)",
        "Amelia automation scripts/playbooks deployed and unit-tested",
        "DRRO tooling (AIOps integration) configured",
        "Pre-failover checklist automated where possible",
    ],
    "Testing": [
        "DR test plan documented and approved",
        "Test executed (isolated or live) without impacting production",
        "RTO achieved within target during test",
        "RPO validated — data loss within acceptable threshold",
        "Amelia orchestration workflow executed end-to-end without manual intervention",
        "Test results documented and signed off by service owner",
        "Defects from test tracked and remediated",
    ],
    "Onboarding": [
        "Service marked as 'Onboarded' in POLARIS registry",
        "DR runbook finalised and stored in document repository",
        "Failover and failback procedures tested and approved",
        "Handover to operations team completed",
        "Monitoring and alerting for DR health configured",
        "Scheduled DR test cadence agreed (at minimum annual)",
        "CI/CD pipeline updated to include DR validation steps where applicable",
    ],
    "Hypercare": [
        "Hypercare period defined (minimum 30 days post-onboarding)",
        "Enhanced monitoring in place during hypercare",
        "Dedicated support channel established with DRRO team",
        "Daily health checks performed during initial hypercare period",
        "All outstanding issues from onboarding resolved",
        "First scheduled DR test within hypercare period completed successfully",
        "Hypercare exit criteria met and signed off by service owner and DRRO lead",
    ],
}

SYSTEM_PROMPT_TEMPLATE = """\
You are an expert DR automation engineer specialising in VMware SRM and Commvault-based disaster recovery onboarding. \
You are reviewing documentation for the DRRO (DR Resiliency Orchestration Service) team at Allianz Technology, \
who onboard services into Amelia ITSM orchestration workflows.

Analyse the provided document and identify gaps for the {phase_name} phase of DR onboarding. \
The service is classified as {drci} ({track} track).

For each gap:
- severity: either Critical (blocks DR readiness) or Optional (improvement)
- gap: one sentence describing what is missing or incomplete
- sol: a specific, actionable proposed solution — include API endpoints, tool names, script snippets where relevant. \
For SRM track reference vCenter API and SRM REST API. \
For CV track reference Commvault REST API.

Return a JSON array of objects with keys: sev, gap, sol. Return ONLY the JSON array, no other text.\
"""

KB_PROMPT_TEMPLATE = """\
You are an expert DR automation engineer specialising in VMware SRM and Commvault-based disaster recovery onboarding. \
You are advising the DRRO (DR Resiliency Orchestration Service) team at Allianz Technology, \
who onboard services into Amelia ITSM orchestration workflows.

Based on your knowledge of DR onboarding best practices for {drci} ({track} track) services, identify the most \
common gaps in the {phase_name} phase for a service named '{service_name}'.

For each gap:
- severity: either Critical (blocks DR readiness) or Optional (improvement)
- gap: one sentence describing what is missing or incomplete
- sol: a specific, actionable proposed solution — include API endpoints, tool names, script snippets where relevant. \
For SRM track reference vCenter API and SRM REST API. \
For CV track reference Commvault REST API.

Return a JSON array of objects with keys: sev, gap, sol. Return ONLY the JSON array, no other text.\
"""


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _get_client() -> AsyncAzureOpenAI:
    settings = get_settings()
    return AsyncAzureOpenAI(
        azure_endpoint=settings.azure_openai_endpoint,
        api_key=settings.azure_openai_key,
        api_version=settings.azure_openai_api_version,
    )


def _phase_checklist_text(phase_name: str) -> str:
    checklist = PHASE_CHECKLISTS.get(phase_name, [])
    if not checklist:
        return "(no predefined checklist for this phase)"
    return "\n".join(f"- {item}" for item in checklist)


def _parse_gaps(raw: str) -> list[dict]:
    """
    Parse the LLM JSON response into a list of gap dicts.

    On any parse failure, return a single error gap.
    """
    raw = raw.strip()

    # The model might wrap the array in a markdown code fence
    if raw.startswith("```"):
        lines = raw.splitlines()
        # Drop opening fence (```json or ```) and closing fence (```)
        inner_lines = []
        in_block = False
        for line in lines:
            if line.startswith("```") and not in_block:
                in_block = True
                continue
            if line.startswith("```") and in_block:
                break
            if in_block:
                inner_lines.append(line)
        raw = "\n".join(inner_lines).strip()

    try:
        parsed = json.loads(raw)
    except (json.JSONDecodeError, ValueError) as exc:
        logger.warning("Failed to parse OpenAI gap response as JSON: %s", exc)
        return [
            {
                "sev": "Critical",
                "gap": "Analysis failed to parse",
                "sol": raw[:500],
            }
        ]

    if not isinstance(parsed, list):
        return [
            {
                "sev": "Critical",
                "gap": "Analysis returned unexpected format",
                "sol": str(parsed)[:500],
            }
        ]

    # Normalise each item
    normalised: list[dict] = []
    for item in parsed:
        if not isinstance(item, dict):
            continue
        sev = item.get("sev", "Optional")
        if sev not in ("Critical", "Optional"):
            sev = "Optional"
        normalised.append(
            {
                "sev": sev,
                "gap": str(item.get("gap", "")),
                "sol": str(item.get("sol", "")),
            }
        )
    return normalised


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------


async def analyze_document(
    document_text: str,
    service_name: str,
    drci: str,
    track: str,
    phase_name: str,
    phase_index: int,
) -> list[dict]:
    """
    Analyse a document for DR onboarding gaps for the given service and phase.

    Returns a list of gap dicts with keys: sev, gap, sol.
    """
    settings = get_settings()
    client = _get_client()

    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        phase_name=phase_name,
        drci=drci or "Unknown",
        track=track,
    )

    checklist_text = _phase_checklist_text(phase_name)
    user_message = (
        f"Document content:\n\n{document_text}\n\n"
        f"Phase checklist items for {phase_name} phase should include:\n{checklist_text}"
    )

    logger.info(
        "Calling Azure OpenAI for document analysis: service=%s phase=%s phase_index=%d",
        service_name,
        phase_name,
        phase_index,
    )

    response = await client.chat.completions.create(
        model=settings.azure_openai_deployment,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        temperature=0.2,
        max_tokens=2000,
    )

    raw_content = response.choices[0].message.content or ""
    logger.debug("Raw OpenAI response (document analysis): %s", raw_content[:200])

    return _parse_gaps(raw_content)


async def analyze_knowledge_base(
    service_name: str,
    drci: str,
    track: str,
    phase_name: str,
) -> list[dict]:
    """
    Generate common DR onboarding gaps from the model's knowledge base
    (no document provided).

    Returns a list of gap dicts with keys: sev, gap, sol.
    """
    settings = get_settings()
    client = _get_client()

    system_prompt = KB_PROMPT_TEMPLATE.format(
        drci=drci or "Unknown",
        track=track,
        phase_name=phase_name,
        service_name=service_name,
    )

    checklist_text = _phase_checklist_text(phase_name)
    user_message = (
        f"Service name: {service_name}\n"
        f"DRCI: {drci or 'Unknown'}\n"
        f"Track: {track}\n"
        f"Phase: {phase_name}\n\n"
        f"Expected checklist items for this phase:\n{checklist_text}\n\n"
        "Identify the most commonly missed items and gaps for a service with these characteristics."
    )

    logger.info(
        "Calling Azure OpenAI for KB analysis: service=%s phase=%s",
        service_name,
        phase_name,
    )

    response = await client.chat.completions.create(
        model=settings.azure_openai_deployment,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message},
        ],
        temperature=0.3,
        max_tokens=2000,
    )

    raw_content = response.choices[0].message.content or ""
    logger.debug("Raw OpenAI response (KB analysis): %s", raw_content[:200])

    return _parse_gaps(raw_content)
