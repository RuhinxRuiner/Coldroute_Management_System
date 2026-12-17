import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, PackageCheck, PackageX, Truck, X } from "lucide-react";
import { api } from "../api.js";
import Badge from "../components/Badge.jsx";
import PageHeader from "../components/PageHeader.jsx";
import ShipmentAlerts, { when } from "../components/ShipmentAlerts.jsx";
import StatCard from "../components/StatCard.jsx";
import { useToast } from "../components/Toast.jsx";
import "../features456.css";

// Feature 6 (Store Manager): review an arriving shipment's readings, record rejected boxes per batch
// with a reason, and close the delivery. The checks and the update happen in Python.
export default function DeliveriesPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);
  const [detail, setDetail] = useState(null);
  const [values, setValues] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();

  const load = useCallback(() => api("/deliveries").then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!open) return;
    setDetail(null); setValues({}); setFormError("");
    api(`/shipments/${open}/alerts`).then(setDetail).catch((e) => show(e.message, "err"));
  }, [open, show]);

  const close = () => { setOpen(null); setDetail(null); };

  const submit = async () => {
    setFormError(""); setBusy(true);
    const batches = detail.batches.map((b) => ({
      batch_id: b.batch_id,
      boxes_rejected: values[b.batch_id]?.boxes_rejected || 0,
      spoilage_reason: values[b.batch_id]?.spoilage_reason || "",
    }));
    try {
      const r = await api(`/deliveries/${open}/inspect`, { method: "POST", body: { batches } });
      show(r.message);
      close();
      load();
    } catch (e) {
      setFormError(e.message);
    }
    setBusy(false);
  };

  const header = <PageHeader title="Inspect Deliveries" subtitle="Check arrivals, record rejected boxes and close the delivery" />;
  if (error) return <>{header}<div className="banner error"><div><strong>Could not load deliveries.</strong><span>{error}</span></div></div></>;
  if (!data) return <>{header}<div className="panel skeleton" style={{ height: 320 }} /></>;

  const { stats, shipments } = data;
  const inspecting = detail && detail.shipment.shipment_status === "IN_TRANSIT";

  return (
    <>
      {header}

      <section className="cards">
        <StatCard icon={Truck} tone="blue" label="Awaiting inspection" value={stats.awaiting} note="in transit to your stores" />
        <StatCard icon={CheckCircle2} tone="green" label="Delivered" value={stats.delivered} note="closed deliveries" />
        <StatCard icon={PackageCheck} tone="green" label="Boxes received" value={stats.boxes_received} note="on delivered shipments" />
        <StatCard icon={PackageX} tone="red" label="Boxes rejected" value={stats.boxes_rejected} note="spoiled or damaged on arrival" />
      </section>

      <section className="panel">
        <div className="panel-head"><h2>Shipments to your stores</h2></div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Shipment</th><th>Store</th><th>Truck</th><th>Boxes</th><th>Expected</th><th>Arrived</th><th>Delay</th><th>Alert</th><th>Status</th><th className="right">Actions</th></tr></thead>
            <tbody>
              {shipments.map((s) => (
                <tr key={s.shipment_id} className={open === s.shipment_id ? "selected" : ""}>
                  <td className="strong">#{s.shipment_id}</td>
                  <td>{s.store_name}</td>
                  <td className="mono">{s.license_plate}</td>
                  <td>{s.boxes}</td>
                  <td>{when(s.expected_arrival_time)}</td>
                  <td>{when(s.actual_arrival_time)}</td>
                  <td><Badge value={s.delay_status} /></td>
                  <td><Badge value={s.worst_alert} /></td>
                  <td><Badge value={s.shipment_status} /></td>
                  <td className="right">
                    {s.shipment_status === "IN_TRANSIT"
                      ? <button className="btn sm ok" onClick={() => setOpen(s.shipment_id)}>Inspect</button>
                      : <button className="btn sm" onClick={() => setOpen(s.shipment_id)}>View</button>}
                  </td>
                </tr>
              ))}
              {!shipments.length && <tr><td colSpan={10} className="empty">No shipments for your stores yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {open && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{inspecting ? "Inspect" : "Delivery"} shipment #{open}</h2>
              {inspecting && <div className="muted small">Enter rejected boxes for each batch. Leave it empty if every box is accepted.</div>}
            </div>
            <button className="btn sm" onClick={close}><X size={14} /> Close</button>
          </div>
          {detail ? (
            <>
              <ShipmentAlerts
                data={detail}
                inspect={inspecting ? { values, set: (id, v) => setValues((old) => ({ ...old, [id]: v })) } : undefined}
              />
              {inspecting && (
                <div className="detail-actions">
                  {formError && <div className="form-error">{formError}</div>}
                  <button className="btn" onClick={close}>Cancel</button>
                  <button className="btn primary" disabled={busy} onClick={submit}>{busy ? "Saving…" : "Close delivery"}</button>
                </div>
              )}
            </>
          ) : <div className="skeleton" style={{ height: 200 }} />}
        </section>
      )}
      {toast}
    </>
  );
}
