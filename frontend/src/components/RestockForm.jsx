import { useState } from "react";
import { api } from "../api.js";

const EMPTY = {
  item_name: "", is_new_item: false, min_temp: "", max_temp: "",
  supplier_id: "", storage_id: "", boxes_ordered: "", unit_cost: ""
};

export default function RestockForm({ items = [], suppliers = [], zones = [], onSaved, onCancel }) {
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState("");

  const field = (k) => ({
    value: f[k],
    onChange: (e) => setF({ ...f, [k]: e.target.value }),
    required: true
  });

  const chooseItem = (value) => {
    if (value === "__new__") {
      setF({ ...f, item_name: "", is_new_item: true, min_temp: "", max_temp: "" });
    } else {
      setF({ ...f, item_name: value, is_new_item: false, min_temp: "", max_temp: "" });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const body = { ...f };
      if (!body.is_new_item) {
        delete body.min_temp;
        delete body.max_temp;
      }
      const r = await api("/restock", { method: "POST", body });
      onSaved(r.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head"><h2>New restock</h2></div>
      <form className="intake" onSubmit={submit}>
        <label>Item
          <select value={f.is_new_item ? "__new__" : f.item_name} onChange={(e) => chooseItem(e.target.value)} required>
            <option value="">Choose an item</option>
            {items.map((i) => (
              <option key={i.item_name} value={i.item_name}>
                {i.item_name} ({Number(i.boxes)} boxes left)
              </option>
            ))}
            <option value="__new__">+ Add a new item</option>
          </select>
        </label>

        {f.is_new_item && (
          <>
            <label>New item name
              <input value={f.item_name} onChange={(e) => setF({ ...f, item_name: e.target.value })} maxLength={150} required />
            </label>
            <label>Minimum safe temperature (°C)
              <input type="number" step="0.1" value={f.min_temp} onChange={(e) => setF({ ...f, min_temp: e.target.value })} required />
            </label>
            <label>Maximum safe temperature (°C)
              <input type="number" step="0.1" value={f.max_temp} onChange={(e) => setF({ ...f, max_temp: e.target.value })} required />
            </label>
          </>
        )}

        <label>Supplier
          <select {...field("supplier_id")}>
            <option value="">Choose a supplier</option>
            {suppliers.map((s) => <option key={s.supplier_id} value={s.supplier_id}>{s.company_name}</option>)}
          </select>
        </label>
        <label>Storage zone
          <select {...field("storage_id")}>
            <option value="">Choose a zone</option>
            {zones.map((z) => <option key={z.storage_id} value={z.storage_id}>{z.zone_name} ({Number(z.set_temp)} °C)</option>)}
          </select>
        </label>
        <label>Boxes<input type="number" min={1} {...field("boxes_ordered")} /></label>
        <label>Cost per box (৳)<input type="number" min={0} step="0.01" {...field("unit_cost")} /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="intake-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary">Place restock order</button>
        </div>
      </form>
    </section>
  );
}
