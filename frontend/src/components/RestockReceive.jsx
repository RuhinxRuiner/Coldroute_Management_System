import { useState } from "react";
import { api } from "../api.js";

// Feature 11: the boxes arrived. Python adds them to the zone as a new batch (if there is room) and marks the order RECEIVED.
export default function RestockReceive({ restock, onSaved, onCancel }) {
  const [expiry, setExpiry] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const r = await api(`/restock/${restock.id}/receive`, { method: "POST", body: { expiry_date: expiry } });
      onSaved(r.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>Receive restock #{restock.id}</h2>
          <div className="muted small">{restock.boxes} boxes of {restock.item} are going into {restock.zone}. The saved safe temperature range is checked before the boxes are added to inventory.</div>
        </div>
      </div>
      <form className="intake" onSubmit={submit}>
        <label>Expiry date printed on the boxes<input type="date" autoFocus value={expiry} onChange={(e) => setExpiry(e.target.value)} required /></label>
        {error && <div className="form-error">{error}</div>}
        <div className="intake-actions">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn primary">Mark as received</button>
        </div>
      </form>
    </section>
  );
}