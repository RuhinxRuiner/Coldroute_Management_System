import { Boxes, Snowflake, Thermometer, TrendingDown } from "lucide-react";

const POINTS = [
  [Boxes, "FEFO shipments", "Oldest stock leaves first, every time."],
  [Thermometer, "Live temperature alerts", "Know the moment a reading leaves the safe range."],
  [TrendingDown, "Spoilage reports", "See what was lost and who is liable."],
];

// Split screen: brand panel on the left, form on the right.
export default function AuthShell({ children }) {
  return (
    <div className="auth-shell">
      <aside className="auth-hero">
        <div className="brand">
          <div className="brand-logo"><Snowflake size={20} /></div>
          <div className="brand-text"><strong>ColdRoute</strong><span>Cold-chain logistics</span></div>
        </div>
        <div>
          <h2>Keep every delivery<br />fresh, tracked and accountable.</h2>
          <ul>
            {POINTS.map(([Icon, t, d]) => (
              <li key={t}><div className="icon-box"><Icon size={17} /></div><div><strong>{t}</strong><span>{d}</span></div></li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="auth-main">{children}</main>
    </div>
  );
}
