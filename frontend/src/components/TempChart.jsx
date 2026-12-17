import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Badge from "./Badge.jsx";

// Hover box, styled like the reference design.
function Tip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="tip">
      <div className="tip-date">{p.label}</div>
      <div className="tip-row"><i style={{ background: "#34d399" }} /> <span>Temperature</span><b>{p.temp} °C</b></div>
      <div className="tip-row"><i style={{ background: "#52525b" }} /> <span>Checkpoint</span><b>{p.where}</b></div>
      <div className="tip-row"><i style={{ background: "#52525b" }} /> <span>Alert</span><Badge value={p.alert} /></div>
    </div>
  );
}

export default function TempChart({ data }) {
  const points = data.map((d) => ({
    temp: Number(d.recorded_temp),
    where: d.checkpoint_location,
    alert: d.alert_level,
    label: new Date(d.date).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
  }));

  if (!points.length) return <div className="empty">No temperature readings yet.</div>;

  return (
    <ResponsiveContainer width="100%" height={290}>
      <AreaChart data={points} margin={{ top: 10, right: 8, left: -6, bottom: 0 }}>
        <defs>
          <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity={0.42} />
            <stop offset="100%" stopColor="#34d399" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#ffffff10" strokeDasharray="1 6" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: "#8b8b95", fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={50} />
        <YAxis tick={{ fill: "#8b8b95", fontSize: 12 }} axisLine={false} tickLine={false} unit="°" width={44} />
        <ReferenceLine y={0} stroke="#ffffff25" strokeDasharray="4 4" />
        <Tooltip content={<Tip />} cursor={{ stroke: "#34d399", strokeOpacity: 0.45 }} />
        <Area type="monotone" dataKey="temp" stroke="#4ade9f" strokeWidth={2} fill="url(#fill)"
              activeDot={{ r: 6, fill: "#34d399", stroke: "#0b0b0e", strokeWidth: 3 }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
