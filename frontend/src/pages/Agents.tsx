import { useEffect, useState } from "react";
import { Plus, Send, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import Layout from "../components/Layout";

const AVAILABLE_TOOLS = ["web_search", "gmail", "slack", "crm", "calendar", "postgres", "rest_api", "file_storage"];

export default function Agents() {
  const [agents, setAgents] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [runs, setRuns] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);

  const [form, setForm] = useState({
    name: "",
    description: "",
    goal: "",
    system_prompt: "You are a helpful enterprise AI assistant.",
    model: "buildos-mock-1",
    temperature: 0.7,
    tools: [] as string[],
    approval_mode: "auto",
  });

  function refresh() {
    api.listAgents().then(setAgents);
  }

  useEffect(refresh, []);

  useEffect(() => {
    if (selected) api.listRuns(selected.id).then(setRuns);
  }, [selected]);

  async function createAgent(e: React.FormEvent) {
    e.preventDefault();
    const agent = await api.createAgent(form);
    setShowCreate(false);
    setForm({ ...form, name: "", description: "", goal: "" });
    refresh();
    setSelected(agent);
  }

  async function runAgent() {
    if (!input.trim() || !selected) return;
    setRunning(true);
    try {
      await api.runAgent(selected.id, input);
      setInput("");
      api.listRuns(selected.id).then(setRuns);
    } finally {
      setRunning(false);
    }
  }

  async function deleteAgent(id: string) {
    await api.deleteAgent(id);
    if (selected?.id === id) setSelected(null);
    refresh();
  }

  return (
    <Layout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Agent Studio</h1>
          <p className="text-muted text-sm">Create and run autonomous AI agents.</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> New Agent
        </button>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="space-y-2">
          {agents.map((a) => (
            <div
              key={a.id}
              onClick={() => setSelected(a)}
              className={`card cursor-pointer flex items-start justify-between ${
                selected?.id === a.id ? "border-primary" : ""
              }`}
            >
              <div>
                <div className="font-medium text-sm">{a.name}</div>
                <div className="text-xs text-muted mt-1">{a.description || "No description"}</div>
                <div className="flex gap-1 mt-2 flex-wrap">
                  {a.tools.map((t: string) => (
                    <span key={t} className="text-[10px] px-1.5 py-0.5 bg-white/5 rounded text-muted">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); deleteAgent(a.id); }} className="text-muted hover:text-red-400">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          {agents.length === 0 && <p className="text-muted text-sm">No agents yet. Create one to get started.</p>}
        </div>

        <div className="col-span-2">
          {selected ? (
            <div className="card flex flex-col h-[560px]">
              <div className="border-b border-border pb-3 mb-3">
                <div className="font-medium">{selected.name}</div>
                <div className="text-xs text-muted">
                  Model: {selected.model} · Temp: {selected.temperature} · Approval: {selected.approval_mode}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto space-y-4 mb-3">
                {[...runs].reverse().map((r) => (
                  <div key={r.id} className="space-y-2">
                    <div className="text-sm bg-white/5 rounded-lg px-3 py-2 ml-auto max-w-[80%]">{r.input_text}</div>
                    <div className="text-sm bg-primary/10 rounded-lg px-3 py-2 max-w-[90%] whitespace-pre-wrap">
                      {r.output_text}
                    </div>
                    <details className="text-xs text-muted">
                      <summary className="cursor-pointer">
                        Reasoning trace · {r.latency_ms}ms · {r.tokens_used} tokens · ${r.estimated_cost_usd}
                      </summary>
                      <ul className="list-disc ml-4 mt-1 space-y-0.5">
                        {r.reasoning_trace.map((step: string, i: number) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </details>
                  </div>
                ))}
                {runs.length === 0 && <p className="text-muted text-sm">No runs yet. Send a message below.</p>}
              </div>
              <div className="flex gap-2">
                <input
                  className="input"
                  placeholder="Ask the agent something..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runAgent()}
                />
                <button className="btn-primary flex items-center gap-1" onClick={runAgent} disabled={running}>
                  <Send size={14} /> {running ? "Running..." : "Run"}
                </button>
              </div>
            </div>
          ) : (
            <div className="card h-[560px] flex items-center justify-center text-muted text-sm">
              Select an agent to chat, or create a new one.
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowCreate(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={createAgent} className="card w-full max-w-lg space-y-3 max-h-[90vh] overflow-y-auto">
            <h2 className="font-medium mb-2">Create Agent</h2>
            <div>
              <label className="label">Name</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="label">Description</label>
              <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label className="label">Goal</label>
              <input className="input" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
            </div>
            <div>
              <label className="label">System Prompt</label>
              <textarea className="input" rows={3} value={form.system_prompt} onChange={(e) => setForm({ ...form, system_prompt: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Model</label>
                <input className="input" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
              </div>
              <div>
                <label className="label">Temperature</label>
                <input className="input" type="number" step={0.1} min={0} max={2} value={form.temperature} onChange={(e) => setForm({ ...form, temperature: parseFloat(e.target.value) })} />
              </div>
            </div>
            <div>
              <label className="label">Approval Mode</label>
              <select className="input" value={form.approval_mode} onChange={(e) => setForm({ ...form, approval_mode: e.target.value })}>
                <option value="auto">Auto-execute</option>
                <option value="human_approval">Require human approval</option>
              </select>
            </div>
            <div>
              <label className="label">Tools</label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_TOOLS.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() =>
                      setForm({
                        ...form,
                        tools: form.tools.includes(t) ? form.tools.filter((x) => x !== t) : [...form.tools, t],
                      })
                    }
                    className={`text-xs px-2 py-1 rounded border ${
                      form.tools.includes(t) ? "bg-primary/20 border-primary text-primary" : "border-border text-muted"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn-primary flex-1">Create Agent</button>
            </div>
          </form>
        </div>
      )}
    </Layout>
  );
}
