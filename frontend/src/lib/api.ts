const BASE_URL = "http://localhost:8000";

function getToken() {
  return localStorage.getItem("buildos_token");
}

async function request(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(body.detail || "Request failed");
  }
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  register: (email: string, password: string) =>
    request("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string) =>
    request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  me: () => request("/api/auth/me"),

  listAgents: () => request("/api/agents"),
  createAgent: (payload: any) => request("/api/agents", { method: "POST", body: JSON.stringify(payload) }),
  getAgent: (id: string) => request(`/api/agents/${id}`),
  deleteAgent: (id: string) => request(`/api/agents/${id}`, { method: "DELETE" }),
  runAgent: (id: string, input_text: string) =>
    request(`/api/agents/${id}/run`, { method: "POST", body: JSON.stringify({ input_text }) }),
  listRuns: (id: string) => request(`/api/agents/${id}/runs`),

  listWorkflows: () => request("/api/workflows"),
  createWorkflow: (payload: any) => request("/api/workflows", { method: "POST", body: JSON.stringify(payload) }),
  updateWorkflow: (id: string, payload: any) =>
    request(`/api/workflows/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
  executeWorkflow: (id: string) => request(`/api/workflows/${id}/execute`, { method: "POST" }),

  listDocuments: () => request("/api/knowledge"),
  uploadDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request("/api/knowledge/upload", { method: "POST", body: form });
  },
  deleteDocument: (id: string) => request(`/api/knowledge/${id}`, { method: "DELETE" }),
  queryKnowledge: (query: string) =>
    request("/api/knowledge/query", { method: "POST", body: JSON.stringify({ query }) }),

  metricsOverview: () => request("/api/metrics/overview"),
};

export function setToken(token: string) {
  localStorage.setItem("buildos_token", token);
}
export function clearToken() {
  localStorage.removeItem("buildos_token");
}
export function isLoggedIn() {
  return !!getToken();
}
