import { useCallback, useEffect, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  addEdge,
  useNodesState,
  useEdgesState,
  Connection,
  Node,
} from "reactflow";
import "reactflow/dist/style.css";
import { Plus, Play } from "lucide-react";
import { api } from "../lib/api";
import Layout from "../components/Layout";

const NODE_TYPES = ["trigger", "classify", "retrieve", "reason", "tool_call", "approval", "notify"];

let idCounter = 1;
function nextId() {
  return `node_${idCounter++}`;
}

const initialNodes: Node[] = [
  { id: "n1", position: { x: 50, y: 100 }, data: { label: "Email Trigger", nodeType: "trigger" }, type: "default" },
  { id: "n2", position: { x: 300, y: 100 }, data: { label: "Classify Request", nodeType: "classify" }, type: "default" },
  { id: "n3", position: { x: 550, y: 100 }, data: { label: "Reason", nodeType: "reason" }, type: "default" },
];
const initialEdges = [
  { id: "e1-2", source: "n1", target: "n2" },
  { id: "e2-3", source: "n2", target: "n3" },
];

export default function WorkflowBuilder() {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [activeWorkflow, setActiveWorkflow] = useState<any>(null);
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [runResult, setRunResult] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.listWorkflows().then(setWorkflows);
  }, []);

  const onConnect = useCallback((params: Connection) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

  function addNode(nodeType: string) {
    const id = nextId();
    setNodes((nds) => [
      ...nds,
      {
        id,
        position: { x: 100 + Math.random() * 500, y: 250 + Math.random() * 150 },
        data: { label: nodeType.replace("_", " "), nodeType },
        type: "default",
      },
    ]);
  }

  async function saveWorkflow() {
    setSaving(true);
    try {
      const payload = { name: activeWorkflow?.name || "New Workflow", description: "", definition: { nodes, edges } };
      const saved = activeWorkflow
        ? await api.updateWorkflow(activeWorkflow.id, payload)
        : await api.createWorkflow(payload);
      setActiveWorkflow(saved);
      api.listWorkflows().then(setWorkflows);
    } finally {
      setSaving(false);
    }
  }

  async function runWorkflow() {
    if (!activeWorkflow) {
      await saveWorkflow();
      return;
    }
    const result = await api.executeWorkflow(activeWorkflow.id);
    setRunResult(result);
  }

  function loadWorkflow(wf: any) {
    setActiveWorkflow(wf);
    setNodes(wf.definition.nodes || []);
    setEdges(wf.definition.edges || []);
    setRunResult(null);
  }

  return (
    <Layout>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold">Workflow Builder</h1>
          <p className="text-muted text-sm">Design multi-step agent workflows visually.</p>
        </div>
        <div className="flex gap-2">
          <select
            className="input w-48"
            value={activeWorkflow?.id || ""}
            onChange={(e) => {
              const wf = workflows.find((w) => w.id === e.target.value);
              if (wf) loadWorkflow(wf);
            }}
          >
            <option value="">New workflow...</option>
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <button className="btn-secondary" onClick={saveWorkflow} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
          <button className="btn-primary flex items-center gap-1" onClick={runWorkflow}>
            <Play size={14} /> Run
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-3 flex-wrap">
        {NODE_TYPES.map((t) => (
          <button key={t} onClick={() => addNode(t)} className="btn-secondary flex items-center gap-1 text-xs">
            <Plus size={12} /> {t.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="card p-0 overflow-hidden" style={{ height: 480 }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#334155" gap={20} />
          <Controls />
        </ReactFlow>
      </div>

      {runResult && (
        <div className="card mt-4">
          <h2 className="text-sm font-medium mb-3">Execution trace · {runResult.status}</h2>
          <div className="space-y-2">
            {runResult.step_log.map((step: any, i: number) => (
              <div key={i} className="flex items-start gap-3 text-sm">
                <span className="text-xs px-2 py-0.5 bg-green-500/15 text-green-400 rounded">{step.status}</span>
                <div>
                  <div className="font-medium">{step.node} <span className="text-muted text-xs">({step.type})</span></div>
                  <div className="text-muted text-xs">{step.output}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Layout>
  );
}
