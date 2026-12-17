import { useEffect, useState } from "react";
import { Building2, Filter, PackageX, Plus, Search, TrendingDown, Truck } from "lucide-react";
import { api } from "../api.js";
import BatchForm from "../components/BatchForm.jsx";
import Badge from "../components/Badge.jsx";
import ModuleChart from "../components/ModuleChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import { useToast } from "../components/Toast.jsx";
import { CHARTS } from "../charts.js";

// icon names that the Python API may use in `summary` cards
const ICONS = { loss: TrendingDown, carrier: Truck, supplier: Building2, boxes: PackageX };

// One generic page used by every feature: header, optional summary cards, chart, searchable table.
// A module WITH `endpoint` gets everything from the Python API (columns, rows, chart, summary).
// A module without one still shows its placeholder rows until its feature is built.
export default function ModulePage({ module: m }) {
  const [q, setQ] = useState("");
  const [toast, show] = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!m.endpoint) return;
    setData(null); setError(""); setAdding(false);
    api(m.endpoint).then(setData).catch((e) => setError(e.message));
  }, [m.endpoint]);

  const live = !!m.endpoint;
  const columns = live ? data?.columns ?? [] : m.columns;
  const allRows = live ? data?.rows ?? [] : m.rows;
  const chart = live ? data?.chart : CHARTS[m.path];
  const summary = live ? data?.summary ?? [] : [];

  const rows = allRows.filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(q.toLowerCase()));
  const soon = () => show("This feature is coming soon", "info");

  const header = (
    <PageHeader title={m.label} subtitle={m.subtitle}>
      {m.action && <button className="btn primary" onClick={m.path === "/batches" ? () => setAdding(true) : soon}><Plus size={16} /> {m.action}</button>}
    </PageHeader>
  );

  if (live && error) return <>{header}<div className="banner error"><div><strong>Could not load this report.</strong><span>{error}</span></div></div></>;
  if (live && !data) return <>{header}<div className="cards three">{[0, 1, 2].map((i) => <div key={i} className="card skeleton" style={{ height: 128 }} />)}</div><div className="panel skeleton" style={{ height: 320 }} /></>;

  return (
    <>
      {header}

      {adding && m.path === "/batches" && data?.suppliers && (
        <BatchForm
          suppliers={data.suppliers}
          zones={data.zones}
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setAdding(false);
            show(message);
            api(m.endpoint).then(setData).catch((e) => setError(e.message));
          }}
        />
      )}

      {summary.length > 0 && (
        <section className="cards three">
          {summary.map((c) => <StatCard key={c.label} icon={ICONS[c.icon] ?? TrendingDown} tone={c.tone} label={c.label} value={c.value} note={c.note} />)}
        </section>
      )}

      {chart && chart.data.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div><h2>{chart.title}</h2><div className="muted small">{chart.subtitle}</div></div>
          </div>
          <ModuleChart chart={chart} />
        </section>
      )}

      <section className="panel">
        <div className="toolbar">
          <div className="search wide">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${m.label.toLowerCase()}`} />
          </div>
          <button className="btn" onClick={soon}><Filter size={15} /> Filter</button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead><tr>{columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {columns.map((c, ci) => (
                    <td key={c.key} className={ci === 0 ? "strong" : ""}>{c.type === "badge" ? <Badge value={r[c.key]} /> : r[c.key]}</td>
                  ))}
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={columns.length || 1} className="empty">{allRows.length ? `Nothing matches “${q}”.` : "No records yet."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-foot">Showing {rows.length} of {allRows.length}</div>
      </section>
      {toast}
    </>
  );
}
