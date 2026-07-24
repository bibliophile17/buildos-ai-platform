import pytest
from httpx import ASGITransport, AsyncClient

from app.db.database import init_db
from app.main import app


@pytest.mark.asyncio
async def test_full_flow(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    await init_db()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r = await client.get("/health")
        assert r.status_code == 200

        r = await client.post(
            "/api/auth/register", json={"email": "demo@buildos.dev", "password": "pass1234"}
        )
        assert r.status_code == 200
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        r = await client.post(
            "/api/agents",
            headers=headers,
            json={"name": "Support Agent", "goal": "Answer customer questions", "tools": ["web_search"]},
        )
        assert r.status_code == 201
        agent_id = r.json()["id"]

        r = await client.post(
            f"/api/agents/{agent_id}/run", headers=headers, json={"input_text": "What is BuildOS?"}
        )
        assert r.status_code == 200
        assert r.json()["status"] == "completed"

        r = await client.get("/api/metrics/overview", headers=headers)
        assert r.status_code == 200
        assert r.json()["total_runs"] == 1
