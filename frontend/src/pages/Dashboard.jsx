import { useEffect, useState } from "react";
import { AlertTriangle, ClipboardList, Package, Timer, Truck } from "lucide-react";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import PageHeader from "../components/PageHeader.jsx";
import StatCard from "../components/StatCard.jsx";
import TempChart from "../components/TempChart.jsx";
import Badge from "../components/Badge.jsx";

const fmt = (d) => new Date(d).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
const greeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "Good morning";
  if (h >= 12 && h < 17) return "Good afternoon";
  if (h >= 17 && h < 21) return "Good evening";
  return "Working late"; // 9 PM to 5 AM
};

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/dashboard").then(setData).catch((e) => setError(e.message));
  }, []);

  const header = <PageHeader title={`${greeting()}, ${user.name.split(" ")[0]}`} subtitle="Here is what is happening across your cold chain." />;

  if (error)
    return (
      <>
        {header}
        <div className="banner error">
          <AlertTriangle size={18} />
          <div><strong>The dashboard could not load.</strong><span>{error}</span></div>
        </div>
      </>
    );

  if (!data)
    return (
      <>
        {header}
        <div className="cards">{[0, 1, 2, 3].map((i) => <div key={i} className="card skeleton" style={{ height: 128 }} />)}</div>
        <div className="panel skeleton" style={{ height: 380 }} />
      </>
    );

  const s = data.stats;
  return (
    <>
      {header}

      {data.warnings?.length > 0 && (
        <div className="banner warn">
          <AlertTriangle size={18} />
          <div>
            <strong>Some dashboard parts could not be loaded.</strong>
            {data.warnings.map((w) => <span key={w}>{w}</span>)}
          </div>
        </div>
      )}

      <section className="cards">
        <StatCard icon={Truck} tone="blue" label="Active shipments" value={s.active_shipments} note={`${s.in_transit} in transit now`} />
        <StatCard icon={Package} tone="green" label="Boxes in stock" value={s.boxes_in_stock.toLocaleString()} note={`across ${s.batches} batches`} />
        <StatCard icon={ClipboardList} tone="orange" label="Pending orders" value={s.pending_orders} note={`of ${s.total_orders} total orders`} />
        <StatCard icon={Timer} tone="red" label="Expiring within 3 days" value={s.expiring_soon}
                  note={s.critical_alerts ? `${s.critical_alerts} critical temperature alert` : "No critical alerts"}
                  noteTone={s.critical_alerts ? "bad" : "good"} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <div className="eyebrow">Transit temperature log</div>
            <div className="big">{data.temperatures.length} readings</div>
          </div>
          <span className="chip">All shipments</span>
        </div>
        <TempChart data={data.temperatures} />
      </section>

      <section className="two-col">
        <div className="panel">
          <div className="panel-head"><h2>Recent shipments</h2></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Shipment</th><th>Store</th><th>Truck</th><th>Expected</th><th>Status</th></tr></thead>
              <tbody>
                {data.recent_shipments.map((r) => (
                  <tr key={r.shipment_id}>
                    <td className="strong">#{r.shipment_id}</td><td>{r.store_name}</td>
                    <td className="mono">{r.license_plate}</td><td>{fmt(r.expected_arrival_time)}</td>
                    <td><Badge value={r.shipment_status} /></td>
                  </tr>
                ))}
                {!data.recent_shipments.length && <tr><td colSpan={5} className="empty">No shipments yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head"><h2>Cold storage zones</h2></div>
          <ul className="zones">
            {data.zones.map((z) => {
              const pct = Math.min(100, Math.round((z.used / z.max_capacity) * 100));
              return (
                <li key={z.zone_name}>
                  <div className="zone-top">
                    <span>{z.zone_name} <em>{Number(z.set_temp)} °C</em></span>
                    <span className="muted">{z.used} / {z.max_capacity}</span>
                  </div>
                  <div className="bar"><div style={{ width: `${pct}%` }} /></div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
