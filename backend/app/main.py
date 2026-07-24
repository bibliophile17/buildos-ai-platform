from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import agents, auth, knowledge, metrics, workflows
from app.db.database import init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_db()  # creates buildos.db + tables automatically on first run
    yield


app = FastAPI(
    title="BuildOS",
    description="The Operating System for Enterprise AI Agents.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # demo/local only
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(agents.router)
app.include_router(workflows.router)
app.include_router(knowledge.router)
app.include_router(metrics.router)


@app.get("/health", tags=["system"])
async def health():
    return {"status": "ok", "service": "buildos-backend"}
