"""Research Run execution and report API routes."""
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from researchpilot.agents.planner import ResearchPlanner
from researchpilot.api.deps import get_current_user
from researchpilot.api.schemas.run_schemas import (
    AgentEventResponse,
    ResearchPlanUpdateRequest,
    ResearchRunCreateRequest,
    ResearchRunResponse,
)
from researchpilot.db.models import AgentEvent, Document, ResearchRun, User
from researchpilot.db.session import get_db_session
from researchpilot.repositories.job_repo import JobRepository
from researchpilot.repositories.project_repo import ProjectRepository
from researchpilot.services.ai_provider import get_ai_provider

router = APIRouter(tags=["Research Runs"])


@router.post("/projects/{project_id}/research-runs", response_model=ResearchRunResponse, status_code=status.HTTP_201_CREATED)
async def create_research_run(
    project_id: str,
    payload: ResearchRunCreateRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Create a research run, validate documents, generate initial plan, and optionally auto-approve."""
    proj_repo = ProjectRepository(session)
    project = await proj_repo.get_by_id_and_owner(project_id, current_user.id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found or unauthorized")

    # Validate selected documents belong to user and are ready
    doc_stmt = select(Document).where(
        Document.id.in_(payload.selected_document_ids),
        Document.project_id == project_id,
        Document.owner_id == current_user.id,
    )
    doc_res = await session.execute(doc_stmt)
    docs = list(doc_res.scalars().all())

    if len(docs) != len(payload.selected_document_ids):
        raise HTTPException(status_code=400, detail="One or more selected documents are invalid or unauthorized")

    for d in docs:
        if d.processing_status != "ready":
            raise HTTPException(
                status_code=400,
                detail=f"Document '{d.original_filename}' is still {d.processing_status}. Please wait until indexing finishes.",
            )

    # Generate initial research plan
    ai_provider = get_ai_provider()
    planner = ResearchPlanner(ai_provider)
    papers_context = [{"title": d.title or d.original_filename, "year": str(d.publication_year or "Unknown")} for d in docs]

    plan = await planner.generate_plan(
        question=payload.research_question,
        papers_context=papers_context,
        user_instructions=payload.user_instructions,
    )

    initial_status = "queued" if payload.quick_run else "awaiting_approval"

    run = ResearchRun(
        project_id=project_id,
        owner_id=current_user.id,
        research_question=payload.research_question,
        selected_document_ids=payload.selected_document_ids,
        citation_style=payload.citation_style,
        status=initial_status,
        plan_json=plan.model_dump(),
    )
    session.add(run)
    await session.flush()

    # Emit initial planning event
    event = AgentEvent(
        run_id=run.id,
        sequence=1,
        event_type="plan_created",
        safe_summary=f"Generated plan for research question: '{payload.research_question[:60]}...'",
        metadata_json={"quick_run": payload.quick_run},
    )
    session.add(event)

    # If quick_run, immediately enqueue execution job
    if payload.quick_run:
        job_repo = JobRepository(session)
        await job_repo.enqueue(
            owner_id=current_user.id,
            project_id=project_id,
            target_id=run.id,
            job_type="execute_research",
        )

    await session.commit()
    return run


@router.get("/research-runs/{run_id}", response_model=ResearchRunResponse)
async def get_research_run(
    run_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Get research run details and current status."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")
    return run


@router.patch("/research-runs/{run_id}/plan", response_model=ResearchRunResponse)
async def update_research_plan(
    run_id: str,
    payload: ResearchPlanUpdateRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Edit research plan before approval."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    if run.status != "awaiting_approval":
        raise HTTPException(status_code=409, detail=f"Cannot edit plan in status '{run.status}'")

    updated_plan = run.plan_json or {}
    updated_plan["objective"] = payload.objective
    updated_plan["sub_questions"] = payload.sub_questions
    updated_plan["steps"] = payload.steps

    run.plan_json = updated_plan
    await session.commit()
    return run


@router.post("/research-runs/{run_id}/approve", response_model=ResearchRunResponse)
async def approve_research_plan(
    run_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Approve research plan and trigger background agent execution."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    if run.status != "awaiting_approval":
        raise HTTPException(status_code=409, detail=f"Run is in state '{run.status}', not awaiting approval")

    run.status = "queued"

    job_repo = JobRepository(session)
    await job_repo.enqueue(
        owner_id=current_user.id,
        project_id=run.project_id,
        target_id=run.id,
        job_type="execute_research",
    )

    event = AgentEvent(
        run_id=run.id,
        sequence=2,
        event_type="plan_approved",
        safe_summary="User reviewed and approved research plan. Execution enqueued.",
    )
    session.add(event)
    await session.commit()
    return run


@router.post("/research-runs/{run_id}/retry", response_model=ResearchRunResponse)
async def retry_research_run(
    run_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Retry a failed research run."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    if run.status not in ["failed", "cancelled"]:
        raise HTTPException(status_code=409, detail=f"Cannot retry run in state '{run.status}'; only 'failed' or 'cancelled' runs can be retried.")

    run.status = "queued"
    run.error_code = None
    run.error_message = None

    job_repo = JobRepository(session)
    await job_repo.enqueue(
        owner_id=current_user.id,
        project_id=run.project_id,
        target_id=run.id,
        job_type="execute_research",
    )

    event = AgentEvent(
        run_id=run.id,
        sequence=100,
        event_type="run_retried",
        safe_summary="Research run execution re-enqueued by user.",
    )
    session.add(event)
    await session.commit()
    return run


@router.post("/research-runs/{run_id}/cancel", response_model=ResearchRunResponse)
async def cancel_research_run(
    run_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Cancel a queued or running research execution."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    if run.status in ["completed", "failed", "cancelled"]:
        raise HTTPException(status_code=409, detail=f"Cannot cancel run in terminal state '{run.status}'")

    run.status = "cancelled"
    event = AgentEvent(
        run_id=run.id,
        sequence=999,
        event_type="run_cancelled",
        safe_summary="Research run cancelled by user.",
    )
    session.add(event)
    await session.commit()
    return run


@router.get("/research-runs/{run_id}/events", response_model=list[AgentEventResponse])
async def get_run_events(
    run_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Retrieve operational timeline events for a research run."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    stmt = (
        select(AgentEvent)
        .where(AgentEvent.run_id == run_id)
        .order_by(AgentEvent.sequence.asc())
    )
    res = await session.execute(stmt)
    return list(res.scalars().all())


@router.get("/research-runs/{run_id}/report")
async def get_run_report(
    run_id: str,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Retrieve synthesized literature review report."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    if run.status != "completed" or not run.report_json:
        raise HTTPException(status_code=409, detail=f"Report not available. Run is in status '{run.status}'")

    return {
        "run_id": run.id,
        "question": run.research_question,
        "report_json": run.report_json,
        "report_markdown": run.report_markdown,
    }


def format_markdown_to_html(md_text: str, title: str) -> str:
    """Render markdown report to publication-grade styled HTML."""
    import html
    lines = md_text.split("\n")
    html_lines = []
    in_table = False
    in_list = False

    for line in lines:
        stripped = line.strip()
        if not stripped:
            if in_list:
                html_lines.append("</ul>")
                in_list = False
            if in_table:
                html_lines.append("</table>")
                in_table = False
            continue

        if stripped.startswith("# "):
            if in_list:
                html_lines.append("</ul>"); in_list = False
            if in_table:
                html_lines.append("</table>"); in_table = False
            html_lines.append(f"<h1 style='color: #0f172a; font-size: 26px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-top: 24px;'>{html.escape(stripped[2:])}</h1>")
        elif stripped.startswith("## "):
            if in_list:
                html_lines.append("</ul>"); in_list = False
            if in_table:
                html_lines.append("</table>"); in_table = False
            html_lines.append(f"<h2 style='color: #1e293b; font-size: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-top: 28px;'>{html.escape(stripped[3:])}</h2>")
        elif stripped.startswith("### "):
            if in_list:
                html_lines.append("</ul>"); in_list = False
            if in_table:
                html_lines.append("</table>"); in_table = False
            html_lines.append(f"<h3 style='color: #334155; font-size: 16px; margin-top: 18px;'>{html.escape(stripped[4:])}</h3>")
        elif stripped.startswith("|") and stripped.endswith("|"):
            if "-|-" in stripped or ":---" in stripped:
                continue
            cols = [html.escape(c.strip()) for c in stripped.split("|")[1:-1]]
            if not in_table:
                in_table = True
                html_lines.append("<table style='width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;'>")
                html_lines.append("<thead><tr style='background: #f8fafc; border-bottom: 2px solid #cbd5e1; text-align: left;'>")
                for c in cols:
                    html_lines.append(f"<th style='padding: 10px 12px; border: 1px solid #e2e8f0;'>{c}</th>")
                html_lines.append("</tr></thead><tbody>")
            else:
                html_lines.append("<tr style='border-bottom: 1px solid #f1f5f9;'>")
                for c in cols:
                    html_lines.append(f"<td style='padding: 8px 12px; border: 1px solid #e2e8f0;'>{c}</td>")
                html_lines.append("</tr>")
        elif stripped.startswith("- "):
            if not in_list:
                in_list = True
                html_lines.append("<ul style='padding-left: 20px; margin: 8px 0; line-height: 1.6;'>")
            html_lines.append(f"<li style='margin-bottom: 4px;'>{html.escape(stripped[2:])}</li>")
        elif stripped.startswith("> "):
            if in_list:
                html_lines.append("</ul>"); in_list = False
            html_lines.append(f"<blockquote style='border-left: 4px solid #6366f1; background: #f8fafc; margin: 12px 0; padding: 10px 16px; color: #475569; font-style: italic;'>{html.escape(stripped[2:])}</blockquote>")
        else:
            if in_list:
                html_lines.append("</ul>"); in_list = False
            if in_table:
                html_lines.append("</tbody></table>"); in_table = False
            html_lines.append(f"<p style='margin: 10px 0; line-height: 1.65; color: #334155;'>{html.escape(stripped)}</p>")

    if in_list:
        html_lines.append("</ul>")
    if in_table:
        html_lines.append("</tbody></table>")

    body_content = "\n".join(html_lines)
    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<style>
@media print {{ body {{ margin: 0; padding: 20px; }} }}
body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; max-width: 900px; margin: 40px auto; padding: 0 24px; color: #1e293b; background: #ffffff; }}
table {{ border-collapse: collapse; width: 100%; }}
th, td {{ border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }}
th {{ background: #f8fafc; font-weight: 600; }}
code {{ background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-family: ui-monospace, monospace; font-size: 12px; }}
.header-badge {{ display: inline-block; padding: 4px 10px; border-radius: 9999px; background: #ecfdf5; color: #047857; font-size: 12px; font-weight: 600; margin-bottom: 12px; border: 1px solid #a7f3d0; }}
</style>
</head>
<body>
<div class="header-badge">✓ Verified & Grounded Literature Review</div>
{body_content}
</body>
</html>"""


@router.get("/research-runs/{run_id}/export")
async def export_run_report(
    run_id: str,
    format: str = "markdown",
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
):
    """Export report as Markdown or publication-ready HTML/PDF."""
    run = await session.get(ResearchRun, run_id)
    if not run or run.owner_id != current_user.id:
        raise HTTPException(status_code=404, detail="Research run not found or unauthorized")

    if run.status != "completed" or not run.report_markdown:
        raise HTTPException(status_code=409, detail="Report not ready for export")

    if format == "pdf":
        html_doc = format_markdown_to_html(run.report_markdown, run.research_question)
        return Response(
            content=html_doc,
            media_type="text/html",
            headers={"Content-Disposition": 'inline; filename="research_report.html"'},
        )

    return PlainTextResponse(
        content=run.report_markdown,
        media_type="text/markdown",
        headers={"Content-Disposition": 'attachment; filename="research_report.md"'},
    )
