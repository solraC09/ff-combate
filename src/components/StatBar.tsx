interface Props { kind: "hp" | "mp"; value: number; max: number; hidden?: boolean }

/** Barra de HP/MP. Com "hidden", mostra só a barra (sem números) — bom para inimigos. */
export default function StatBar({ kind, value, max, hidden }: Props) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const low = kind === "hp" && max > 0 && value <= Math.floor(max / 2);
  return (
    <div className={`stat ${kind} ${low ? "low" : ""}`}>
      <div className="stat-label">
        <b>{kind.toUpperCase()}</b>
        <span>{hidden ? (max > 0 ? `${Math.round(pct)}%` : "??") : max > 0 ? `${value} / ${max}` : value}</span>
      </div>
      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
