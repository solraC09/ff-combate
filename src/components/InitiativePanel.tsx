import * as api from "../lib/api";
import type { Combatant, Room } from "../lib/types";
import { initials } from "./CombatantCard";
import { useToast } from "./Toast";

interface Props {
  room: Room;
  combatants: Combatant[];
  onOpen: (id: string) => void;
  onRoom: (r: Room) => void;
  onSaved: (c: Combatant) => void;
}

// mesma ordem que a função next_turn usa no banco
export function initiativeOrder(list: Combatant[]) {
  return list.filter((c) => c.initiative !== null).sort((a, b) =>
    (b.initiative! - a.initiative!) || a.side.localeCompare(b.side) || a.row_pos.localeCompare(b.row_pos) || a.slot - b.slot ||
    (a.created_at ?? "").localeCompare(b.created_at ?? ""));
}

export default function InitiativePanel({ room, combatants, onOpen, onRoom, onSaved }: Props) {
  const toast = useToast();
  const order = initiativeOrder(combatants);
  const without = combatants.filter((c) => c.initiative === null);
  const inCombat = room.round > 0 && room.turn_id !== null;

  async function next() {
    if (!order.length) return toast("Coloque a iniciativa de pelo menos um combatente.", "error");
    try {
      const before = room.round;
      const r = await api.nextTurn(room.code); onRoom(r);
      if (r.round > before && before > 0) toast(`Rodada ${r.round}! Condições −1 de duração.`);
    } catch (e) { toast((e as Error).message, "error"); }
  }
  async function end() {
    if (!confirm("Encerrar o combate? Zera a rodada, o turno e as iniciativas.")) return;
    try { await api.endCombat(room.code); onRoom({ ...room, round: 0, turn_id: null }); } catch (e) { toast((e as Error).message, "error"); }
  }
  async function setIni(c: Combatant, v: string) {
    const val = v.trim() === "" ? null : Math.trunc(Number(v));
    if (val !== null && Number.isNaN(val)) return toast("Iniciativa precisa ser um número.", "error");
    if (val === c.initiative) return;
    try { onSaved(await api.updateCombatant(c.id, { initiative: val })); } catch (e) { toast((e as Error).message, "error"); }
  }

  const line = (c: Combatant, idx: number | null) => (
    <li key={c.id} className={`${c.side} ${c.id === room.turn_id ? "now" : ""} ${c.hp_max > 0 && c.hp <= 0 ? "ko" : ""}`}>
      <span className="pos">{idx !== null ? idx + 1 : "–"}</span>
      <button className="who" onClick={() => onOpen(c.id)} title="Abrir painel">
        {c.photo_url ? <img src={c.photo_url} alt="" /> : <i>{initials(c.name)}</i>}
        <span>{c.name}</span>
      </button>
      <input type="number" inputMode="numeric" defaultValue={c.initiative ?? ""} key={`${c.id}-${c.initiative}`}
        placeholder="—" aria-label={`Iniciativa de ${c.name}`}
        onBlur={(e) => setIni(c, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
    </li>
  );

  return (
    <div className="panel">
      <div className="panel-hd">
        <h3>Iniciativa</h3>
        <span className="round">{room.round > 0 ? `Rodada ${room.round}` : "Fora de combate"}</span>
      </div>
      <div className="ini-btns">
        <button className="primary" onClick={next}>{inCombat ? "▶ Próximo turno" : "▶ Começar combate"}</button>
        {room.round > 0 && <button onClick={end}>Encerrar</button>}
      </div>
      <ol className="ini-list">{order.map((c, i) => line(c, i))}</ol>
      {without.length > 0 && (
        <>
          <div className="mut small">Sem iniciativa ainda (digite o valor rolado):</div>
          <ol className="ini-list dim">{without.map((c) => line(c, null))}</ol>
        </>
      )}
      {combatants.length === 0 && <p className="mut small">Coloque personagens no campo para montar a ordem.</p>}
      <p className="hint">Ao dar a volta na ordem, começa uma nova Rodada e todas as condições perdem 1 de duração.</p>
    </div>
  );
}
