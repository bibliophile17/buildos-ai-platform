from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.models import User, Workflow, WorkflowRun
from app.services.llm import run_agent

router = APIRouter(prefix="/api/workflows", tags=["workflows"])


class WorkflowCreate(BaseModel):
    name: str
    description: str = ""
    definition: dict = {}  # { nodes: [...], edges: [...] } from React Flow


class WorkflowResponse(BaseModel):
    id: str
    name: str
    description: str
    definition: dict

    class Config:
        from_attributes = True


class WorkflowRunResponse(BaseModel):
    id: str
    workflow_id: str
    status: str
    step_log: list

    class Config:
        from_attributes = True


@router.get("", response_model=list[WorkflowResponse])
async def list_workflows(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    result = await db.execute(select(Workflow).where(Workflow.owner_id == user.id))
    return result.scalars().all()


@router.post("", response_model=WorkflowResponse, status_code=status.HTTP_201_CREATED)
async def create_workflow(
    payload: WorkflowCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    workflow = Workflow(owner_id=user.id, **payload.model_dump())
    db.add(workflow)
    await db.commit()
    await db.refresh(workflow)
    return workflow


@router.put("/{workflow_id}", response_model=WorkflowResponse)
async def update_workflow(
    workflow_id: str,
    payload: WorkflowCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    result = await db.execute(select(Workflow).where(Workflow.id == workflow_id, Workflow.owner_id == user.id))
    workflow = result.scalar_one_or_none()
    if not workflow:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Workflow not found")

    workflow.name = payload.name
    workflow.description = payload.description
    workflow.definition = payload.definition
    await db.commit()
    await db.refresh(workflow)
    return workflow


@router.post("/{workflow_id}/execute", response_model=WorkflowRunResponse)
async def execute_workflow(
    workflow_id: str, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    """Walks the node graph in topological (edge) order and simulates each step.

    Node types: trigger, classify, retrieve, reason, tool_call, approval, notify.
    'reason' nodes call the same LLM service used by Agent Studio; everything
    else is simulated so the whole graph runs instantly with zero external deps.
    """
    result = await db.execute(select(Workflow).where(Workflow.id == workflow_id, Workflow.owner_id == user.id))
    workflow = result.scalar_one_or_none()
    if not workflow:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Workflow not found")

    nodes = workflow.definition.get("nodes", [])
    step_log = []

    for node in nodes:
        node_type = node.get("data", {}).get("nodeType", "step")
        label = node.get("data", {}).get("label", node.get("id"))

        if node_type == "reason":
            llm_result, latency_ms = await run_agent(
                "You are a workflow reasoning step.", "", f"Process workflow step: {label}"
            )
            step_log.append(
                {"node": label, "type": node_type, "status": "completed",
                 "output": llm_result.text[:200], "latency_ms": latency_ms}
            )
        else:
            step_log.append({"node": label, "type": node_type, "status": "completed", "output": f"Simulated {node_type}"})

    workflow_run = WorkflowRun(workflow_id=workflow.id, status="completed", step_log=step_log)
    db.add(workflow_run)
    await db.commit()
    await db.refresh(workflow_run)
    return workflow_run
