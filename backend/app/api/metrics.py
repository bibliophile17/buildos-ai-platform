from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.db.database import get_db
from app.models.models import Agent, Run, User

router = APIRouter(prefix="/api/metrics", tags=["metrics"])


@router.get("/overview")
async def overview(db: AsyncSession = Depends(get_db), user: User = Depends(get_current_user)):
    agent_ids_result = await db.execute(select(Agent.id).where(Agent.owner_id == user.id))
    agent_ids = [row[0] for row in agent_ids_result.all()]

    if not agent_ids:
        return {
            "total_runs": 0, "completed": 0, "failed": 0, "pending_approval": 0,
            "avg_latency_ms": 0, "total_tokens": 0, "total_cost_usd": 0.0,
            "success_rate": 0.0, "daily_runs": [], "runs": [],
        }

    runs_result = await db.execute(
        select(Run).where(Run.agent_id.in_(agent_ids)).order_by(Run.created_at.desc())
    )
    runs = runs_result.scalars().all()

    total = len(runs)
    completed = sum(1 for r in runs if r.status == "completed")
    failed = sum(1 for r in runs if r.status == "failed")
    pending = sum(1 for r in runs if r.status == "pending_approval")
    avg_latency = round(sum(r.latency_ms for r in runs) / total, 1) if total else 0
    total_tokens = sum(r.tokens_used for r in runs)
    total_cost = round(sum(r.estimated_cost_usd for r in runs), 4)
    success_rate = round((completed / total) * 100, 1) if total else 0.0

    daily = {}
    for r in runs:
        day = r.created_at.strftime("%Y-%m-%d")
        daily[day] = daily.get(day, 0) + 1
    daily_runs = [{"date": d, "runs": c} for d, c in sorted(daily.items())]

    return {
        "total_runs": total,
        "completed": completed,
        "failed": failed,
        "pending_approval": pending,
        "avg_latency_ms": avg_latency,
        "total_tokens": total_tokens,
        "total_cost_usd": total_cost,
        "success_rate": success_rate,
        "daily_runs": daily_runs,
        "runs": [
            {
                "id": r.id, "agent_id": r.agent_id, "status": r.status,
                "latency_ms": r.latency_ms, "tokens_used": r.tokens_used,
                "estimated_cost_usd": r.estimated_cost_usd,
                "created_at": r.created_at.isoformat(),
            }
            for r in runs[:20]
        ],
    }
