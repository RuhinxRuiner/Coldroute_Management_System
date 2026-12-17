import Badge from "./Badge.jsx";
import TempChart from "./TempChart.jsx";
import "../features456.css";

// Feature 5 display: one shipment's readings (alert level from the database view) and its batches,
// with AT RISK on every batch that a reading went outside of. All values come from
// GET /api/shipments/<id>/alerts. With `inspect` (feature 6) the batch table also gets input boxes.
export const when = (d) =>
  d ? new Date(d).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "-";
const range = (b) => `${Number(b.min_temp)} to ${Number(b.max_temp)} °C`;

export default function ShipmentAlerts({ data, inspect }) {
  const { shipment: s, readings, batches, at_risk } = data;

  return (
    <>
      <div className="chips">
        <span className="chip">{s.store_name}, {s.city}</span>
        <span className="chip">Truck {s.license_plate}</span>
        <span className="chip">Expected {when(s.expected_arrival_time)}</span>
        {s.actual_arrival_time && <span className="chip">Arrived {when(s.actual_arrival_time)}</span>}
        <Badge value={s.shipment_status} />
        <Badge value={s.delay_status} />
        <Badge value={s.worst_alert} />
      </div>

      <div className="section-title">Temperature readings</div>
      {readings.length > 0 && <TempChart data={readings} />}
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Time</th><th>Checkpoint</th><th>Reading</th><th>Alert level</th><th>Recorded by</th></tr></thead>
          <tbody>
            {readings.map((r) => (
              <tr key={r.temperature_id}>
                <td className="strong">{when(r.date)}</td>
                <td>{r.checkpoint_location}</td>
                <td>{Number(r.recorded_temp)} °C</td>
                <td><Badge value={r.alert_level} /></td>
                <td className="muted">{r.recorded_by}</td>
              </tr>
            ))}
            {!readings.length && <tr><td colSpan={5} className="empty">No readings recorded for this shipment.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="section-title">Batches on board ({at_risk} at risk)</div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Batch</th><th>Item</th><th>Supplier</th><th>Boxes</th><th>Safe range</th><th>Worst alert</th><th>Status</th>
              {inspect ? <><th>Rejected</th><th>Accepted</th><th>Spoilage reason</th></>
                       : <><th>Rejected</th><th>Reason</th></>}
            </tr>
          </thead>
          <tbody>
            {batches.map((b) => {
              const v = inspect?.values[b.batch_id] ?? { boxes_rejected: "", spoilage_reason: "" };
              const n = Number(v.boxes_rejected || 0);
              const bad = inspect && (n < 0 || n > b.quantity || !Number.isInteger(n));
              return (
                <tr key={b.batch_id} className={b.risk === "AT_RISK" ? "risk-row" : ""}>
                  <td className="strong">#{b.batch_id}</td>
                  <td>{b.item_name}</td>
                  <td className="muted">{b.supplier}</td>
                  <td>{b.quantity}</td>
                  <td>{range(b)}</td>
                  <td><Badge value={b.alert_level} /></td>
                  <td><Badge value={b.risk} /></td>
                  {inspect ? (
                    <>
                      <td>
                        <input className={`cell-input num ${bad ? "bad" : ""}`} type="number" min={0} max={b.quantity} step={1}
                               value={v.boxes_rejected} placeholder="0"
                               onChange={(e) => inspect.set(b.batch_id, { ...v, boxes_rejected: e.target.value })} />
                      </td>
                      <td>{bad ? "-" : b.quantity - n}</td>
                      <td>
                        <input className="cell-input" maxLength={255} value={v.spoilage_reason} disabled={!n}
                               placeholder={n ? "Required" : "Only if boxes are rejected"}
                               onChange={(e) => inspect.set(b.batch_id, { ...v, spoilage_reason: e.target.value })} />
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{s.shipment_status === "DELIVERED" ? b.boxes_rejected : "-"}</td>
                      <td className="muted">{b.spoilage_reason ?? "-"}</td>
                    </>
                  )}
                </tr>
              );
            })}
            {!batches.length && <tr><td colSpan={inspect ? 10 : 9} className="empty">No batches are loaded on this shipment.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
