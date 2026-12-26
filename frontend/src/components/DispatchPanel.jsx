import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { api } from "../api.js";

// Feature 3: planned shipments waiting to go. Python runs the safety checks when you press Dispatch.
export default function DispatchPanel({ refresh, onDispatched }) {
  const [planned, setPlanned] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    api("/dispatch").then((d) => setPlanned(d.shipments)).catch((e) => setError(e.message));
  }, [refresh]);

  const send = async (id) => {
    setError("");
    setBusyId(id);
    try {
      const r = await api("/dispatch", { method: "POST", body: { shipment_id: id } });
      onDispatched(r.message);
    } catch (err) {
      setError(`Shipment #${id} was not dispatched. ${err.message}`);
    }
    setBusyId(null);
  };

  if (!planned) return null;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Ready to dispatch</h2>
          <div className="muted small">Before a truck leaves we check three things: the truck is free, the boxes fit, and the batches can share one temperature.</div>
        </div>
      </div>
      {error && <div className="form-error" style={{ marginBottom: 12 }}>{error}</div>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th>Shipment</th><th>Store</th><th>Truck</th><th>Load</th><th>Items</th><th>Expected</th><th></th></tr>
          </thead>
          <tbody>
            {planned.map((s) => (
              <tr key={s.shipment_id}>
                <td className="strong">#{s.shipment_id}</td>
                <td>{s.store_name}</td>
                <td>{s.license_plate}</td>
                <td>{Number(s.boxes)} of {s.capacity_boxes} boxes</td>
                <td style={{ maxWidth: 240 }}>{s.items || "No batches yet"}</td>
                <td>{new Date(s.expected_arrival_time).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</td>
                <td className="right">
                  <button className="btn sm ok" disabled={busyId === s.shipment_id} onClick={() => send(s.shipment_id)}>
                    <Send size={14} /> {busyId === s.shipment_id ? "Checking…" : "Dispatch"}
                  </button>
                </td>
              </tr>
            ))}
            {!planned.length && <tr><td colSpan={7} className="empty">No planned shipments are waiting. Use “New shipment” to build one.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}