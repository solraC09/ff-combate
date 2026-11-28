import type { DragEvent } from "react";
import type { Combatant } from "../lib/types";
import { conditionInfo } from "../lib/conditions";
import StatBar from "./StatBar";

interface Props {
  c: Combatant;
  isTurn: boolean;
  onOpen: () => void;
  onDragStart: (e: DragEvent) => void;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
}

export default function CombatantCard({ c, isTurn, onOpen, onDragStart }: Props) {
  const ko = c.hp_max > 0 && c.hp <= 0;
  const sos = !ko && c.hp_max > 0 && c.hp <= Math.floor(c.hp_max / 2);
  return (
    <div
      className={`cbt ${c.side} ${isTurn ? "turn" : ""} ${ko ? "ko" : ""}`}
      draggable
      onDragStart={onDragStart}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      title="Clique para dano, cura, condições e edição"
    >
      <div className="cbt-photo">
        {c.photo_url ? <img src={c.photo_url} alt="" draggable={false} /> : <span>{initials(c.name)}</span>}
        {c.initiative !== null && <em className="ini" title="Iniciativa">{c.initiative}</em>}
        {isTurn && <em className="turn-tag">VEZ</em>}
        {ko && <em className="ko-tag">KO</em>}
        {sos && <em className="sos-tag" title="HP em 50% ou menos: Limit Break liberado">S.O.S.</em>}
      </div>
      <div className="cbt-info">
        <div className="cbt-name" title={c.name}>{c.name || "Sem nome"}</div>
        {c.player && <div className="cbt-player">{c.player}</div>}
        <StatBar kind="hp" value={c.hp} max={c.hp_max} hidden={c.hide_stats} />
        {(c.mp_max > 0 || c.mp > 0) && <StatBar kind="mp" value={c.mp} max={c.mp_max} hidden={c.hide_stats} />}
        {c.conditions.length > 0 && (
          <div className="chips">
            {c.conditions.map((k, i) => {
              const info = conditionInfo(k.n);
              return (
                <span key={i} className={`chip ${info?.kind ?? "custom"}`} title={info?.text ?? k.n}>
                  {k.n}{k.d !== null && <b>{k.d}</b>}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
