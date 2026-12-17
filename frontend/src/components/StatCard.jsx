// Number card: tinted icon, label, big value, one-line note. `tone` sets the accent colour.
export default function StatCard({ icon: Icon, tone = "blue", label, value, note, noteTone }) {
  return (
    <div className={`card stat ${tone}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <div className="icon-box"><Icon size={18} /></div>
      </div>
      <div className="stat-value">{value}</div>
      <div className={`stat-note ${noteTone ?? ""}`}>{note}</div>
    </div>
  );
}
