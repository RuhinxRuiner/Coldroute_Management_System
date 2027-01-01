import { useState } from "react";
import { api } from "../api.js";

const timeLeft = (days) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);

// Feature 2: build a FEFO shipment in two steps. Python checks every rule when you press the button.
export default function ShipmentForm({ stores, trucks, batches, onSaved, onCancel }) {
  const [f, setF] = useState({ store_id: "", truck_id: "", arrival: "" });
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const field = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), required: true });
  const truck = trucks.find((t) => String(t.truck_id) === f.truck_id);
  const boxes = batches.filter((b) => picked.includes(b.batch_id)).reduce((n, b) => n + b.quantity, 0);
  const over = truck && boxes > truck.capacity_boxes;
  const toggle = (id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api("/shipments/new", { method: "POST", body: { ...f, batch_ids: picked } });
      onSaved(r.message);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head"><h2>New shipment</h2></div>
      <form onSubmit={submit}>
        <div className="ship-step">Step 1. Where is it going?</div>
        <div className="intake">
          <label>Store
            <select {...field("store_id")}>
              <option value="">Choose a store</option>
              {stores.map((s) => <option key={s.store_id} value={s.store_id}>{s.store_name}</option>)}
            </select>
          </label>
          <label>Truck
            <select {...field("truck_id")}>
              <option value="">Choose a truck</option>
              {trucks.map((t) => <option key={t.truck_id} value={t.truck_id}>{t.license_plate} (carries {t.capacity_boxes} boxes)</option>)}
            </select>
          </label>
          <label>Expected arrival<input type="datetime-local" {...field("arrival")} /></label>
        </div>

        <div className="ship-step">
          Step 2. What goes on the truck?
          <small>Tick the batches to load. The ones that expire first are at the top, so load those first.</small>
        </div>

        <div className={`load-meter ${over ? "over" : ""}`}>
          <div className="load-meter-top">
            <span>{truck ? <>Truck load: <strong>{boxes}</strong> of {truck.capacity_boxes} boxes</> : <>Selected: <strong>{boxes}</strong> boxes. Choose a truck above to see its limit.</>}</span>
            {over && <strong>Too many boxes for this truck</strong>}
          </div>
          {truck && <div className="load-meter-bar"><div className="load-meter-fill" style={{ width: `${Math.min(100, (boxes / truck.capacity_boxes) * 100)}%` }} /></div>}
        </div>

        <div className="table-wrap">
          <table className="table pick-table">
            <thead>
              <tr><th></th><th>Batch</th><th>Item</th><th>Boxes</th><th>Expires on</th><th>Time left</th></tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.batch_id} className={picked.includes(b.batch_id) ? "picked" : ""} onClick={() => toggle(b.batch_id)}>
                  <td><input type="checkbox" checked={picked.includes(b.batch_id)} onChange={() => {}} aria-label={`Load batch ${b.batch_id}`} /></td>
                  <td>#{b.batch_id}</td>
                  <td className="strong">{b.item_name}</td>
                  <td>{b.quantity}</td>
                  <td>{b.expiry_date}</td>
                  <td><span className={b.days_left <= 3 ? "soon-tag" : ""}>{timeLeft(b.days_left)}</span></td>
                </tr>
              ))}
              {!batches.length && <tr><td colSpan={6} className="empty">No batches are free to load. Every batch is already on a shipment or expired.</td></tr>}
            </tbody>
          </table>
        </div>

        {error && <div className="form-error">{error}</div>}
        <div className="intake-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy || !picked.length}>
            {busy ? "Saving…" : picked.length ? `Create shipment with ${picked.length} ${picked.length === 1 ? "batch" : "batches"}` : "Tick at least one batch"}
          </button>
        </div>
      </form>
    </section>
  );
}