import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { api } from "../lib/api";
import Layout from "../components/Layout";

export default function Dashboard() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api.metricsOverview().then(setData);
  }, []);

  if (!data) return <Layout><p className="text-muted">Loading...</p></Layout>;

  const stats = [
    { label: "Total Runs", value: data.total_runs },
    { label: "Success Rate", value: `${data.success_rate}%` },
    { label: "Avg Latency", value: `${data.avg_latency_ms}ms` },
    { label: "Total Tokens", value: data.total_tokens.toLocaleString() },
    { label: "Est. Cost", value: `$${data.total_cost_usd}` },
    { label: "Pending Approval", value: data.pending_approval },
  ];

  return (
    <Layout>
      <h1 className="text-2xl font-semibold mb-1">Observability Dashboard</h1>
      <p className="text-muted text-sm mb-6">Live telemetry across all your agents.</p>

      <div className="grid grid-cols-3 md:grid-cols-6 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="card">
            <div className="text-xs text-muted mb-1">{s.label}</div>
            <div className="text-xl font-semibold">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="card mb-8">
        <h2 className="text-sm font-medium mb-4">Runs per day</h2>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data.daily_runs}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(217 33% 20%)" />
            <XAxis dataKey="date" stroke="hsl(215 20% 65%)" fontSize={12} />
            <YAxis stroke="hsl(215 20% 65%)" fontSize={12} allowDecimals={false} />
            <Tooltip contentStyle={{ background: "hsl(222 40% 11%)", border: "1px solid hsl(217 33% 20%)" }} />
            <Line type="monotone" dataKey="runs" stroke="hsl(217 91% 60%)" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card">
        <h2 className="text-sm font-medium mb-4">Recent runs</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted border-b border-border">
              <th className="pb-2">Run ID</th>
              <th className="pb-2">Status</th>
              <th className="pb-2">Latency</th>
              <th className="pb-2">Tokens</th>
              <th className="pb-2">Cost</th>
              <th className="pb-2">Time</th>
            </tr>
          </thead>
          <tbody>
            {data.runs.map((r: any) => (
              <tr key={r.id} className="border-b border-border/50">
                <td className="py-2 font-mono text-xs">{r.id}</td>
                <td className="py-2">
                  <span
                    className={`px-2 py-0.5 rounded text-xs ${
                      r.status === "completed"
                        ? "bg-green-500/15 text-green-400"
                        : r.status === "pending_approval"
                        ? "bg-yellow-500/15 text-yellow-400"
                        : "bg-red-500/15 text-red-400"
                    }`}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="py-2">{r.latency_ms}ms</td>
                <td className="py-2">{r.tokens_used}</td>
                <td className="py-2">${r.estimated_cost_usd}</td>
                <td className="py-2 text-muted text-xs">{new Date(r.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {data.runs.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-muted">
                  No runs yet — go create an agent and run it.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
