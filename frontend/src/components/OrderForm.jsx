import { useState } from "react";
import { api } from "../api.js";

// Feature 10: a store manager orders boxes of one item that is in stock. Python checks the rules.
export default function OrderForm({ stores, stock, onSaved, onCancel }) {
  const [f, setF] = useState({ store_id: stores.length === 1 ? String(stores[0].store_id) : "", item_name: "", boxes: "" });
  const [error, setError] = useState("");

  const field = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }), required: true });
  const left = Number(stock.find((s) => s.item_name === f.item_name)?.boxes ?? 0);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const r = await api("/my-orders", { method: "POST", body: f });
      onSaved(r.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head"><h2>Place an order</h2></div>
      <form className="intake" onSubmit={submit}>
        <label>Store
          <select {...field("store_id")}>
            <option value="">Choose a store</option>
            {stores.map((s) => <option key={s.store_id} value={s.store_id}>{s.store_name}, {s.city}</option>)}
          </select>
        </label>
        <label>Item
          <select {...field("item_name")}>
            <option value="">Choose an item</option>
            {stock.map((s) => <option key={s.item_name} value={s.item_name}>{s.item_name} ({Number(s.boxes)} boxes in stock)</option>)}
          </select>
        </label>
        <label>Boxes{f.item_name ? ` (up to ${left})` : ""}<input type="number" min={1} max={left || undefined} {...field("boxes")} /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="intake-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary">Place order</button>
        </div>
      </form>
    </section>
  );
}