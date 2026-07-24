import { NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Bot, Workflow, Database, LogOut } from "lucide-react";
import { clearToken } from "../lib/api";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/agents", label: "Agent Studio", icon: Bot },
  { to: "/workflows", label: "Workflow Builder", icon: Workflow },
  { to: "/knowledge", label: "Knowledge Hub", icon: Database },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r border-border bg-surface flex flex-col">
        <div className="px-5 py-5 border-b border-border">
          <div className="text-lg font-semibold tracking-tight">BuildOS</div>
          <div className="text-xs text-muted">Enterprise AI Agent Platform</div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${
                  isActive ? "bg-primary/15 text-primary" : "text-muted hover:bg-white/5 hover:text-foreground"
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-border">
          <button
            onClick={() => {
              clearToken();
              navigate("/login");
            }}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted hover:bg-white/5 hover:text-foreground w-full"
          >
            <LogOut size={16} />
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-8">{children}</div>
      </main>
    </div>
  );
}
