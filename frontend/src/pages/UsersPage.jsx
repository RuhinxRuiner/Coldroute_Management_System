import { useCallback, useEffect, useState } from "react";
import { Check, Clock, UserCheck, Users, X } from "lucide-react";
import { api } from "../api.js";
import Badge from "../components/Badge.jsx";
import PageHeader from "../components/PageHeader.jsx";
import RoleAccess from "../components/RoleAccess.jsx";
import StatCard from "../components/StatCard.jsx";
import { useToast } from "../components/Toast.jsx";

const TABS = [["ALL", "All"], ["PENDING", "Pending"], ["APPROVED", "Approved"], ["REJECTED", "Rejected"]];

// Administrator screen: approve/reject registrations, assign roles, and decide what each role may do. Talks to /api/users and /api/access.
export default function UsersPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("ALL");
  const [busy, setBusy] = useState(null);
  const [toast, show] = useToast();

  const load = useCallback(() => api("/users").then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  // run one action, then refresh the list
  const act = async (id, request, okText) => {
    setBusy(id);
    try {
      await request();
      await load();
      show(okText);
    } catch (e) {
      show(e.message, "err");
    }
    setBusy(null);
  };

  if (error) return <div className="banner error"><div><strong>Could not load users.</strong><span>{error}</span></div></div>;
  if (!data) return <><PageHeader title="Users & Access" /><div className="panel skeleton" style={{ height: 360 }} /></>;

  const count = (s) => data.users.filter((u) => u.status === s).length;
  const list = data.users.filter((u) => tab === "ALL" || u.status === tab);

  return (
    <>
      <PageHeader title="Users & Access" subtitle="Approve new registrations and decide what each person can do." />

      <section className="cards three">
        <StatCard icon={Users} tone="blue" label="Total users" value={data.users.length} note="registered accounts" />
        <StatCard icon={Clock} tone="orange" label="Waiting for approval" value={count("PENDING")} note="need your decision" noteTone={count("PENDING") ? "bad" : "good"} />
        <StatCard icon={UserCheck} tone="green" label="Active users" value={count("APPROVED")} note="can sign in" />
      </section>

      <section className="panel">
        <div className="tabs">
          {TABS.map(([k, label]) => (
            <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {label}<span>{k === "ALL" ? data.users.length : count(k)}</span>
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Decided by</th><th className="right">Actions</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.user_id}>
                  <td>
                    <div className="person">
                      <div className="avatar sm">{u.initials}</div>
                      <div><div className="strong">{u.name}{u.is_me && <em className="you">you</em>}</div><div className="muted small">{u.email}</div></div>
                    </div>
                  </td>
                  <td>
                    <select className="select" value={u.role} disabled={u.is_me || busy === u.user_id}
                            onChange={(e) => act(u.user_id, () => api(`/users/${u.user_id}/role`, { method: "PATCH", body: { role_name: e.target.value } }), `${u.name} is now ${e.target.value}`)}>
                      {data.roles.map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </td>
                  <td><Badge value={u.status} /></td>
                  <td className="muted">{u.approved_by ? `${u.approved_by}, ${new Date(u.approved_at).toLocaleDateString([], { dateStyle: "medium" })}` : "-"}</td>
                  <td className="right">
                    {!u.is_me && (
                      <div className="row-actions">
                        {u.status !== "APPROVED" && (
                          <button className="btn sm ok" disabled={busy === u.user_id}
                                  onClick={() => act(u.user_id, () => api(`/users/${u.user_id}/approve`, { method: "POST" }), `${u.name} approved`)}>
                            <Check size={14} /> Approve
                          </button>
                        )}
                        {u.status !== "REJECTED" && (
                          <button className="btn sm danger" disabled={busy === u.user_id}
                                  onClick={() => act(u.user_id, () => api(`/users/${u.user_id}/reject`, { method: "POST" }), `${u.name} rejected`)}>
                            <X size={14} /> Reject
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!list.length && <tr><td colSpan={5} className="empty">No users in this view.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <RoleAccess />
      {toast}
    </>
  );
}