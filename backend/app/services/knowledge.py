import re


def chunk_text(text: str, chunk_size: int = 400) -> list[str]:
    words = text.split()
    return [" ".join(words[i : i + chunk_size]) for i in range(0, len(words), chunk_size)] or [""]


def _tokenize(text: str) -> set[str]:
    return set(re.findall(r"[a-zA-Z0-9]+", text.lower()))


def retrieve_relevant_chunks(query: str, chunks: list[str], top_k: int = 3) -> list[str]:
    """Simple keyword-overlap retriever standing in for a vector similarity search.

    Ranks chunks by Jaccard overlap with the query. Swappable later for real
    embeddings + pgvector without touching callers (same function signature).
    """
    query_tokens = _tokenize(query)
    if not query_tokens:
        return chunks[:top_k]

    scored = []
    for chunk in chunks:
        chunk_tokens = _tokenize(chunk)
        if not chunk_tokens:
            continue
        overlap = len(query_tokens & chunk_tokens) / len(query_tokens | chunk_tokens)
        scored.append((overlap, chunk))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:top_k]] or chunks[:top_k]
