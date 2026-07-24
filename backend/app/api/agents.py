from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.models import Agent, Run, User
from app.services.llm import run_agent

router = APIRouter(prefix="/api/agents", tags=["agents"])


class AgentCreate(BaseModel):
    name: str
    description: str = ""
    goal: str = ""
    system_prompt: str = "You are a helpful enterprise AI assistant."
    model: str = "buildos-mock-1"
    temperature: float = 0.7
    tools: list[str] = []
    approval_mode: str = "auto"


class AgentResponse(BaseModel):
    id: str
    name: str
    description: str
    goal: str
    system_prompt: str
    model: str
    temperature: float
    tools: list[str]
    approval_mode: str

    class Config:
        from_attributes = True


class RunRequest(BaseModel):
    input_text: str


class RunResponse(BaseModel):
    id: str
    input_text: str
    output_text: str
    status: str
    reasoning_trace: list[str]
    tool_calls: list
    tokens_used: int
    latency_ms: int
    estimated_cost_usd: float

    class Config:
        from_attributes = True


@router.get("", response_model=list[AgentResponse])
async def list_agents(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    result = await db.execute(select(Agent).where(Agent.owner_id == user.id))
    return result.scalars().all()


@router.post("", response_model=AgentResponse, status_code=status.HTTP_201_CREATED)
async def create_agent(
    payload: AgentCreate, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)
):
    agent = Agent(owner_id=user.id, **payload.model_dump())
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    return agent


async def _get_owned_agent(agent_id: str, db: AsyncSession, user: User) -> Agent:
    result = await db.execute(select(Agent).where(Agent.id == agent_id, Agent.owner_id == user.id))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent not found")
    return agent


@router.get("/{agent_id}", response_model=AgentResponse)
async def get_agent(agent_id: str, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    return await _get_owned_agent(agent_id, db, user)


@router.delete("/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_agent(agent_id: str, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    agent = await _get_owned_agent(agent_id, db, user)
    await db.delete(agent)
    await db.commit()


@router.post("/{agent_id}/run", response_model=RunResponse)
async def run_agent_endpoint(
    agent_id: str,
    payload: RunRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    agent = await _get_owned_agent(agent_id, db, user)

    result, latency_ms = await run_agent(agent.system_prompt, agent.goal, payload.input_text)

    status_value = "pending_approval" if agent.approval_mode == "human_approval" else "completed"
    estimated_cost = round(result.tokens * 0.000002, 6)  # nominal demo pricing

    run = Run(
        agent_id=agent.id,
        input_text=payload.input_text,
        output_text=result.text,
        status=status_value,
        reasoning_trace=result.reasoning,
        tool_calls=[{"tool": t, "status": "simulated"} for t in agent.tools],
        tokens_used=result.tokens,
        latency_ms=latency_ms,
        estimated_cost_usd=estimated_cost,
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)
    return run


@router.get("/{agent_id}/runs", response_model=list[RunResponse])
async def list_runs(agent_id: str, db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    await _get_owned_agent(agent_id, db, user)
    result = await db.execute(select(Run).where(Run.agent_id == agent_id).order_by(Run.created_at.desc()))
    return result.scalars().all()
