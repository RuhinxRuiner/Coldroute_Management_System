import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useToast } from "./Toast.jsx";

// Feature 12: what each role may do. Tick a box to give a role a permission, untick to take it away.
export default function RoleAccess() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();

  const load = useCallback(() => api("/access").then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const change = async (permission, role, granted) => {
    setBusy(true);
    try {
      await api("/access", { method: "PUT", body: { role_name: role, permission_id: permission.permission_id, granted } });
      await load();
      show(`${role} ${granted ? "can now" : "can no longer"}: ${permission.label}`);
    } catch (e) {
      show(e.message, "err");
    }
    setBusy(false);
  };

  if (error) return <div className="banner error"><div><strong>Could not load role access.</strong><span>{error}</span></div></div>;
  if (!data) return null;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>What each role can do</h2>
          <div className="muted small">The menu shows each person only the pages their role holds. People get the new access the next time they sign in.</div>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Permission</th>{data.roles.map((r) => <th key={r} className="center">{r}</th>)}</tr></thead>
          <tbody>
            {data.permissions.map((p) => (
              <tr key={p.permission_id}>
                <td><div className="strong">{p.label}</div><div className="muted small">{p.group} · {p.type}</div></td>
                {data.roles.map((r) => (
                  <td key={r} className="center">
                    <input type="checkbox" checked={p.granted[r]} aria-label={`${r}: ${p.label}`}
                           disabled={busy || (r === "Administrator" && p.type === "users.manage")}
                           style={{ width: 18, height: 18, accentColor: "#60a5fa", cursor: "pointer" }}
                           onChange={(e) => change(p, r, e.target.checked)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {toast}
    </section>
  );
}