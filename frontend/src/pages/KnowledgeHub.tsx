import { useEffect, useRef, useState } from "react";
import { Upload, Trash2, Search } from "lucide-react";
import { api } from "../lib/api";
import Layout from "../components/Layout";

export default function KnowledgeHub() {
  const [docs, setDocs] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<string[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function refresh() {
    api.listDocuments().then(setDocs);
  }
  useEffect(refresh, []);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await api.uploadDocument(file);
      refresh();
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function runQuery() {
    if (!query.trim()) return;
    const result = await api.queryKnowledge(query);
    setMatches(result.matches);
  }

  return (
    <Layout>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Knowledge Hub</h1>
          <p className="text-muted text-sm">Upload documents and make them searchable by your agents.</p>
        </div>
        <label className="btn-primary flex items-center gap-2 cursor-pointer">
          <Upload size={16} /> {uploading ? "Uploading..." : "Upload .txt / .md / .csv"}
          <input ref={fileRef} type="file" accept=".txt,.md,.csv" className="hidden" onChange={handleUpload} />
        </label>
      </div>

      <div className="card mb-6">
        <h2 className="text-sm font-medium mb-3">Ask your knowledge base</h2>
        <div className="flex gap-2">
          <input className="input" placeholder="e.g. What is our refund policy?" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runQuery()} />
          <button className="btn-primary flex items-center gap-1" onClick={runQuery}>
            <Search size={14} /> Search
          </button>
        </div>
        {matches && (
          <div className="mt-4 space-y-2">
            {matches.length === 0 && <p className="text-muted text-sm">No matches yet — upload a document first.</p>}
            {matches.map((m, i) => (
              <div key={i} className="bg-white/5 rounded-lg px-3 py-2 text-sm">{m.slice(0, 400)}</div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        {docs.map((d) => (
          <div key={d.id} className="card flex items-start justify-between">
            <div>
              <div className="font-medium text-sm">{d.filename}</div>
              <div className="text-xs text-muted mt-1">{d.chunks.length} chunk(s) indexed</div>
            </div>
            <button
              onClick={async () => {
                await api.deleteDocument(d.id);
                refresh();
              }}
              className="text-muted hover:text-red-400"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        {docs.length === 0 && <p className="text-muted text-sm col-span-2">No documents yet.</p>}
      </div>
    </Layout>
  );
}
