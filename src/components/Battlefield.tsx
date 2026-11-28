// Campo de batalha no estilo "visão lateral" dos FF clássicos:
//   [Back Row grupo] [Front Row grupo]   ⚔   [Front Row inimigos] [Back Row inimigos]
// O grupo tem 3 lugares por Row (6 no total). Inimigos: quantos quiser.
// Arrastar e soltar move os cartões (no celular, use "Mover" no painel).
import { useState, type DragEvent } from "react";
import type { Combatant, RowPos, Side } from "../lib/types";
import CombatantCard from "./CombatantCard";

export interface SlotRef { side: Side; row: RowPos; slot: number }

interface Props {
  combatants: Combatant[];
  turnId: string | null;
  background: string;
  onOpen: (id: string) => void;
  onCreate: (where: SlotRef) => void;
  onMove: (id: string, to: SlotRef) => void;
}

const DRAG_MIME = "application/x-ffc-id";

export default function Battlefield({ combatants, turnId, background, onOpen, onCreate, onMove }: Props) {
  const [over, setOver] = useState<string | null>(null);

  const dragStart = (c: Combatant) => (e: DragEvent) => {
    e.dataTransfer.setData(DRAG_MIME, c.id);
    e.dataTransfer.setData("text/plain", c.id);
    e.dataTransfer.effectAllowed = "move";
  };
  const dropProps = (key: string, to: SlotRef) => ({
    onDragOver: (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (over !== key) setOver(key); },
    onDragLeave: () => setOver((o) => (o === key ? null : o)),
    onDrop: (e: DragEvent) => {
      e.preventDefault(); setOver(null);
      const id = e.dataTransfer.getData(DRAG_MIME) || e.dataTransfer.getData("text/plain");
      if (id) onMove(id, to);
    },
  });

  const card = (c: Combatant) => (
    <CombatantCard key={c.id} c={c} isTurn={c.id === turnId} onOpen={() => onOpen(c.id)} onDragStart={dragStart(c)} />
  );

  const partyRow = (row: RowPos) => (
    <div className={`row party ${row}`}>
      <div className="row-label">{row === "front" ? "Front Row" : "Back Row"}</div>
      {[0, 1, 2].map((slot) => {
        const c = combatants.find((x) => x.side === "party" && x.row_pos === row && x.slot === slot);
        const key = `party-${row}-${slot}`;
        return (
          <div key={key} className={`slot ${over === key ? "over" : ""} ${c ? "" : "empty"}`} {...dropProps(key, { side: "party", row, slot })}>
            {c ? card(c) : (
              <button className="slot-add" onClick={() => onCreate({ side: "party", row, slot })}>
                <span>＋</span>Colocar personagem
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  const enemyRow = (row: RowPos) => {
    const list = combatants.filter((x) => x.side === "enemy" && x.row_pos === row).sort((a, b) => a.slot - b.slot);
    const key = `enemy-${row}`;
    const nextSlot = list.length ? Math.max(...list.map((x) => x.slot)) + 1 : 0;
    return (
      <div className={`row enemy ${row} ${over === key ? "over" : ""}`} {...dropProps(key, { side: "enemy", row, slot: nextSlot })}>
        <div className="row-label">{row === "front" ? "Front Row" : "Back Row"}</div>
        {list.map(card)}
        <button className="slot-add small" onClick={() => onCreate({ side: "enemy", row, slot: nextSlot })}>
          <span>＋</span>Inimigo
        </button>
      </div>
    );
  };

  return (
    <div className="battlefield" style={{ background }}>
      <div className="side party-side">
        <h3>Grupo</h3>
        <div className="rows">{partyRow("back")}{partyRow("front")}</div>
      </div>
      <div className="vs" aria-hidden>⚔</div>
      <div className="side enemy-side">
        <h3>Inimigos</h3>
        <div className="rows">{enemyRow("front")}{enemyRow("back")}</div>
      </div>
    </div>
  );
}
