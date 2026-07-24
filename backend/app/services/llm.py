import time

import httpx

from app.config import get_settings

settings = get_settings()


class LLMResult:
    def __init__(self, text: str, tokens: int, reasoning: list[str]):
        self.text = text
        self.tokens = tokens
        self.reasoning = reasoning


def _mock_reason(system_prompt: str, goal: str, user_input: str) -> LLMResult:
    """Deterministic, dependency-free 'LLM' so the whole app runs with zero API keys.

    Simulates a short reasoning trace + answer, which is exactly what the
    Observability dashboard wants to display.
    """
    reasoning = [
        f"Parsed goal: {goal or 'respond helpfully to the user request'}",
        f"Interpreted request: '{user_input[:80]}'",
        "Selected response strategy: direct answer (no tool required)",
    ]
    answer = (
        f"[{system_prompt.split('.')[0] if system_prompt else 'Agent'}] "
        f"Based on your request — \"{user_input}\" — here is a structured response:\n\n"
        f"1. Understood the goal: {goal or 'assist the user'}.\n"
        f"2. Key considerations addressed.\n"
        f"3. Recommended next step provided.\n\n"
        f"(This is a demo response from BuildOS's built-in mock LLM provider. "
        f"Set OPENAI_API_KEY in .env to use a real model instead.)"
    )
    tokens = len(user_input.split()) + len(answer.split())
    return LLMResult(text=answer, tokens=tokens, reasoning=reasoning)


async def _real_llm_call(system_prompt: str, user_input: str) -> LLMResult:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{settings.openai_base_url}/chat/completions",
            headers={"Authorization": f"Bearer {settings.openai_api_key}"},
            json={
                "model": settings.openai_model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_input},
                ],
            },
        )
        response.raise_for_status()
        data = response.json()
        text = data["choices"][0]["message"]["content"]
        tokens = data.get("usage", {}).get("total_tokens", len(text.split()))
        return LLMResult(text=text, tokens=tokens, reasoning=["Delegated to real LLM provider"])


async def run_agent(system_prompt: str, goal: str, user_input: str) -> tuple[LLMResult, int]:
    """Returns (result, latency_ms). Uses real LLM if OPENAI_API_KEY is set, else mock."""
    start = time.perf_counter()
    if settings.openai_api_key:
        result = await _real_llm_call(system_prompt, user_input)
    else:
        result = _mock_reason(system_prompt, goal, user_input)
    latency_ms = int((time.perf_counter() - start) * 1000)
    return result, latency_ms
