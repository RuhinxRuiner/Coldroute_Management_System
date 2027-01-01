import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const AXIS = { fill: "#8b8b95", fontSize: 12 };

function Tip({ active, payload, label, unit }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tip">
      <div className="tip-date">{label}</div>
      {payload.map((p) => (
        <div className="tip-row" key={p.dataKey}>
          <i style={{ background: p.color || p.fill }} /> <span>{p.name}</span>
          <b>{p.value}{unit}</b>
        </div>
      ))}
    </div>
  );
}
// Round a size up to a tidy axis end: 9 -> 10, 13 -> 20, 42 -> 50.
function roundUp(n) {
  const step = 10 ** Math.floor(Math.log10(n));
  const f = n / step;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * step;
}
// One chart component for every feature page. `chart` comes from charts.js.
export default function ModuleChart({ chart }) {
  const { type, data, series, unit = "" } = chart;
  const axisUnit = unit.trim();
  const values = data.flatMap((d) => series.map((s) => d[s.key])).filter((v) => typeof v === "number");
  const lowest = Math.min(...values);
  const allNegative = values.length > 0 && lowest < 0 && Math.max(...values) <= 0;
  const bottom = allNegative ? roundUp(-lowest) : 0; // e.g. -9 -> 10
  const domain = allNegative ? [-bottom, 0] : undefined;
  const ticks = allNegative ? [0, 1, 2, 3, 4, 5].map((i) => Number((-bottom + (bottom / 5) * i).toFixed(4))) : undefined;
  const common = { data, margin: { top: 8, right: 8, left: -6, bottom: 0 } };
  const grid = <CartesianGrid stroke="#ffffff0f" strokeDasharray="2 6" vertical={false} />;
  const x = <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />;
  const y = <YAxis domain={domain} ticks={ticks} reversed={allNegative} tick={AXIS} axisLine={false} tickLine={false} width={46} tickFormatter={(v) => v} unit={axisUnit.length <= 2 ? axisUnit : ""} />;
  const tip = <Tooltip content={<Tip unit={unit} />} cursor={type === "bar" ? { fill: "#ffffff08" } : { stroke: "#ffffff30" }} />;
  const legend = series.length > 1 ? <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12.5, color: "#a1a1aa" }} /> : null;

  return (
    <ResponsiveContainer width="100%" height={250}>
      {type === "area" ? (
        <AreaChart {...common}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.4} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {grid}{x}{y}{tip}{legend}
          <ReferenceLine y={0} stroke="#ffffff22" />
          {series.map((s) => (
            <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2}
                  fill={`url(#g-${s.key})`} dot={{ r: 3, fill: s.color, strokeWidth: 0 }} activeDot={{ r: 5 }} />
          ))}
        </AreaChart>
      ) : (
        <BarChart {...common} barGap={4}>
          {grid}{x}{y}{tip}{legend}
            <ReferenceLine y={0} stroke="#ffffff22" />
                      {chart.divider && <ReferenceLine x={chart.divider} stroke="#ffffff55" strokeDasharray="5 5" />}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={44} />
          ))}
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}
