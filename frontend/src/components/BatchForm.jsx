import { useState } from "react";
import { api } from "../api.js";

const EMPTY = { item_name: "", supplier_id: "", quantity: "", unit_cost: "", min_temp: "", max_temp: "", expiry_date: "", storage_id: "" };

// Feature 1 intake form. All checks and the zone choice happen in Python.
export default function BatchForm({ suppliers, zones, onSaved, onCancel }) {
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const field = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), required: true });
  const number = (k, extra) => <input type="number" step="0.01" {...field(k)} {...extra} />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const r = await api("/intake", { method: "POST", body: { ...f, storage_id: f.storage_id || null } });
      onSaved(r.message);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head"><h2>Log intake</h2></div>
      <form className="intake" onSubmit={submit}>
        <label>Item name<input maxLength={150} autoFocus {...field("item_name")} /></label>
        <label>Supplier
          <select {...field("supplier_id")}>
            <option value="">Choose a supplier</option>
            {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.company_name}</option>)}
          </select>
        </label>
        <label>Boxes{number("quantity", { step: 1, min: 1 })}</label>
        <label>Cost per box (৳){number("unit_cost", { min: 0 })}</label>
        <label>Min temperature (°C){number("min_temp")}</label>
        <label>Max temperature (°C){number("max_temp")}</label>
        <label>Expiry date<input type="date" {...field("expiry_date")} /></label>
        <label>Storage zone
          <select {...field("storage_id")} required={false}>
            <option value="">Choose automatically</option>
            {zones.map((z) => (
              <option key={z.storage_id} value={z.storage_id}>
                {z.zone_name} ({Number(z.set_temp)} °C, {z.free} free)
              </option>
            ))}
          </select>
        </label>
        {error && <div className="form-error">{error}</div>}
        <div className="intake-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? "Saving…" : "Save batch"}</button>
        </div>
      </form>
    </section>
  );
}
