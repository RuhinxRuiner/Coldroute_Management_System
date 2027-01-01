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
import ShipmentForm from "../components/ShipmentForm.jsx";
import DispatchPanel from "../components/DispatchPanel.jsx";
import OrderForm from "../components/OrderForm.jsx";
import RestockForm from "../components/RestockForm.jsx";
import RestockReceive from "../components/RestockReceive.jsx";
// icon names that the Python API may use in `summary` cards
const ICONS = { loss: TrendingDown, carrier: Truck, supplier: Building2, boxes: PackageX };

// Pages whose action button opens a form (instead of the "coming soon" message)
const FORM_PAGES = ["/batches", "/shipments", "/restock", "/my-orders"];

// One generic page used by every feature: header, optional summary cards, chart, searchable table.
// A module WITH `endpoint` gets everything from the Python API (columns, rows, chart, summary).
// A module without one still shows its placeholder rows until its feature is built.
export default function ModulePage({ module: m }) {
  const [q, setQ] = useState("");
  const [toast, show] = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [receiving, setReceiving] = useState(null); // the restock row being received
  const [version, setVersion] = useState(0); // goes up whenever shipments change, so the dispatch list reloads

  useEffect(() => {
    if (!m.endpoint) return;
    setData(null); setError(""); setAdding(false); setReceiving(null);
    api(m.endpoint).then(setData).catch((e) => setError(e.message));
  }, [m.endpoint]);

  const live = !!m.endpoint;
  const columns = live ? data?.columns ?? [] : m.columns;
  const allRows = live ? data?.rows ?? [] : m.rows;
  const chart = live ? data?.chart : CHARTS[m.path];
  const summary = live ? data?.summary ?? [] : [];

  const rows = allRows.filter((r) => JSON.stringify(Object.values(r)).toLowerCase().includes(q.toLowerCase()));
  const soon = () => show("This feature is coming soon", "info");
  const reload = () => api(m.endpoint).then(setData).catch((e) => setError(e.message));

  // A column of type "actions": each row lists buttons that Python decided to show.
  // {open: "receive"} opens the receive form; {path} sends a POST to the API (asking first if there is a `confirm` text).
  const runAction = (a) => {
    if (a.open === "receive") { setReceiving(a); setAdding(false); return; }
    if (a.confirm && !window.confirm(a.confirm)) return;
    api(a.path, { method: "POST" }).then((r) => { show(r.message); reload(); }).catch((e) => show(e.message, "err"));
  };

  const header = (
    <PageHeader title={m.label} subtitle={m.subtitle}>
      {m.action && <button className="btn primary" onClick={FORM_PAGES.includes(m.path) ? () => setAdding(true) : soon}><Plus size={16} /> {m.action}</button>}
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

      {adding && m.path === "/shipments" && data?.trucks && (
        <ShipmentForm
          stores={data.stores}
          trucks={data.trucks}
          batches={data.batches}
          onCancel={() => setAdding(false)}
          onSaved={(message) => {
            setAdding(false);
            show(message);
            setVersion((v) => v + 1);
            api(m.endpoint).then(setData).catch((e) => setError(e.message));
          }}
        />
      )}

      {adding && m.path === "/my-orders" && data?.stores && (
        <OrderForm
          stores={data.stores}
          stock={data.stock}
          onCancel={() => setAdding(false)}
          onSaved={(message) => { setAdding(false); show(message); reload(); }}
        />
      )}

      {adding && m.path === "/restock" && data?.suppliers && (
        <RestockForm
          items={data.items}
          suppliers={data.suppliers}
          zones={data.zones}
          onCancel={() => setAdding(false)}
          onSaved={(message) => { setAdding(false); show(message); reload(); }}
        />
      )}

      {receiving && m.path === "/restock" && (
        <RestockReceive
          restock={receiving}
          onCancel={() => setReceiving(null)}
          onSaved={(message) => { setReceiving(null); show(message); reload(); }}
        />
      )}

      {m.path === "/shipments" && data?.trucks && (
        <DispatchPanel
          refresh={version}
          onDispatched={(message) => {
            show(message);
            setVersion((v) => v + 1);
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
                    <td key={c.key} className={ci === 0 ? "strong" : ""}>
                      {c.type === "badge" ? <Badge value={r[c.key]} />
                        : c.type === "actions" ? <span className="row-actions">{(r.actions ?? []).map((a) => <button key={a.label} className={`btn sm ${a.tone ?? ""}`} onClick={() => runAction(a)}>{a.label}</button>)}</span>
                        : r[c.key]}
                    </td>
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