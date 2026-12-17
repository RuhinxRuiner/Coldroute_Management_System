import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Clock, Plus, Search, Thermometer, Truck, X } from "lucide-react";
import { api } from "../api.js";
import Badge from "../components/Badge.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ShipmentAlerts, { when } from "../components/ShipmentAlerts.jsx";
import StatCard from "../components/StatCard.jsx";
import { useToast } from "../components/Toast.jsx";
import "../features456.css";

// Feature 4 (Warehouse Manager): record checkpoint readings for in-transit shipments and see which
// ones are DELAYED. Clicking a shipment opens its feature 5 alert view. All rules run in Python.
const nowLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
const EMPTY = { shipment_id: "", checkpoint_location: "", recorded_temp: "", date: "" };

function ReadingForm({ shipments, preset, onSaved, onCancel }) {
  const [f, setF] = useState({ ...EMPTY, shipment_id: preset ?? "", date: nowLocal() });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const field = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), required: true });

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const r = await api("/temperature", { method: "POST", body: f });
      onSaved(r);
    } catch (err) {
      setError(err.message); setBusy(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head"><h2>Record reading</h2></div>
      <form className="intake" onSubmit={submit}>
        <label>Shipment
          <select {...field("shipment_id")}>
            <option value="">Choose an in-transit shipment</option>
            {shipments.map((s) => (
              <option key={s.shipment_id} value={s.shipment_id}>#{s.shipment_id} to {s.store_name} ({s.license_plate})</option>
            ))}
          </select>
        </label>
        <label>Checkpoint location<input maxLength={150} placeholder="e.g. Savar Checkpoint" {...field("checkpoint_location")} /></label>
        <label>Recorded temperature (°C)<input type="number" step="0.01" {...field("recorded_temp")} /></label>
        <label>Date and time<input type="datetime-local" max={nowLocal()} {...field("date")} /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="intake-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? "Saving…" : "Save reading"}</button>
        </div>
      </form>
    </section>
  );
}

export default function TemperaturePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(null); // null = closed, "" = any shipment, id = that shipment
  const [open, setOpen] = useState(null);     // shipment id whose alert view is shown
  const [detail, setDetail] = useState(null);
  const [q, setQ] = useState("");
  const [toast, show] = useToast();

  const load = useCallback(() => api("/temperature").then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const loadDetail = useCallback((id) => {
    setDetail(null);
    api(`/shipments/${id}/alerts`).then(setDetail).catch((e) => show(e.message, "err"));
  }, [show]);
  useEffect(() => { if (open) loadDetail(open); }, [open, loadDetail]);

  const header = (
    <PageHeader title="Temperature" subtitle="Record transit readings at checkpoints and watch for delays">
      <button className="btn primary" onClick={() => setAdding("")}><Plus size={16} /> Record reading</button>
    </PageHeader>
  );

  if (error) return <>{header}<div className="banner error"><div><strong>Could not load temperature data.</strong><span>{error}</span></div></div></>;
  if (!data) return <>{header}<div className="panel skeleton" style={{ height: 320 }} /></>;

  const { stats, shipments, readings } = data;
  const shown = readings.filter((r) =>
    JSON.stringify([r.shipment_id, r.checkpoint_location, r.store_name, r.alert_level]).toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      {header}

      {adding !== null && (
        <ReadingForm
          key={adding}
          shipments={shipments}
          preset={adding}
          onCancel={() => setAdding(null)}
          onSaved={(r) => {
            setAdding(null);
            show(r.message, r.alert_level === "NONE" ? "ok" : "err");
            load();
            if (open) loadDetail(open);
          }}
        />
      )}

      <section className="cards">
        <StatCard icon={Truck} tone="blue" label="In transit" value={stats.in_transit} note="shipments on the road" />
        <StatCard icon={Clock} tone="red" label="Delayed" value={stats.delayed} note="latest reading after expected arrival" />
        <StatCard icon={AlertTriangle} tone="orange" label="With alerts" value={stats.alerts} note="in-transit shipments outside a safe range" />
        <StatCard icon={Thermometer} tone="green" label="Readings" value={stats.readings} note="recorded in total" />
      </section>

      <section className="panel">
        <div className="panel-head"><div><h2>Shipments in transit</h2><div className="muted small">Pick one to see its readings and batches at risk</div></div></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Shipment</th><th>Store</th><th>Truck</th><th>Expected</th><th>Latest reading</th><th>Delay</th><th>Alert</th><th className="right">Actions</th></tr></thead>
            <tbody>
              {shipments.map((s) => (
                <tr key={s.shipment_id} className={open === s.shipment_id ? "selected" : ""}>
                  <td className="strong">#{s.shipment_id}</td>
                  <td>{s.store_name}</td>
                  <td className="mono">{s.license_plate}</td>
                  <td>{when(s.expected_arrival_time)}</td>
                  <td>{s.last_reading_at ? `${Number(s.last_temp)} °C at ${s.last_checkpoint}, ${when(s.last_reading_at)}` : "No readings yet"}</td>
                  <td><Badge value={s.delay_status} /></td>
                  <td><Badge value={s.worst_alert} /></td>
                  <td className="right">
                    <div className="row-actions">
                      <button className="btn sm" onClick={() => setOpen(s.shipment_id)}>View</button>
                      <button className="btn sm ok" onClick={() => setAdding(s.shipment_id)}>Add reading</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!shipments.length && <tr><td colSpan={8} className="empty">No shipment is in transit right now.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {open && (
        <section className="panel">
          <div className="panel-head">
            <h2>Shipment #{open}</h2>
            <button className="btn sm" onClick={() => { setOpen(null); setDetail(null); }}><X size={14} /> Close</button>
          </div>
          {detail ? <ShipmentAlerts data={detail} /> : <div className="skeleton" style={{ height: 200 }} />}
        </section>
      )}

      <section className="panel">
        <div className="panel-head"><h2>All readings</h2></div>
        <div className="toolbar">
          <div className="search wide">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search readings" />
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Shipment</th><th>Store</th><th>Checkpoint</th><th>Reading</th><th>Time</th><th>Alert</th><th className="right"></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.temperature_id}>
                  <td className="strong">#{r.shipment_id}</td>
                  <td>{r.store_name}</td>
                  <td>{r.checkpoint_location}</td>
                  <td>{Number(r.recorded_temp)} °C</td>
                  <td>{when(r.date)}</td>
                  <td><Badge value={r.alert_level} /></td>
                  <td className="right"><button className="btn sm" onClick={() => setOpen(r.shipment_id)}>View shipment</button></td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={7} className="empty">{readings.length ? `Nothing matches “${q}”.` : "No readings yet."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-foot">Showing {shown.length} of {readings.length}</div>
      </section>
      {toast}
    </>
  );
}
