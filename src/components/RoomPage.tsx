import { useCallback, useMemo, useState } from "react";
import { useRoom } from "../hooks/useRoom";
import * as api from "../lib/api";
import { backgroundCss } from "../lib/backgrounds";
import { goTo } from "../lib/nav";
import type { Combatant, RowPos, Side } from "../lib/types";
import Battlefield, { type SlotRef } from "./Battlefield";
import CombatantPanel from "./CombatantPanel";
import DicePanel from "./DicePanel";
import InitiativePanel from "./InitiativePanel";
import RoomSettings from "./RoomSettings";
import { useToast } from "./Toast";

interface Props { code: string; myName: string; onRename: (n: string) => void }

export default function RoomPage({ code, myName, onRename }: Props) {
  const toast = useToast();
  const { room, setRoom, combatants, upsertLocal, removeLocal, rolls, setRolls, online, status, error, conn } = useRoom(code, myName);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState<SlotRef | null>(null);
  const [settings, setSettings] = useState(false);

  const occupied = useCallback(
    (side: Side, row: RowPos, slot: number) => combatants.find((c) => c.side === side && c.row_pos === row && c.slot === slot),
    [combatants],
  );
  const open = useMemo(() => combatants.find((c) => c.id === openId) ?? null, [combatants, openId]);
  const turnName = combatants.find((c) => c.id === room?.turn_id)?.name;

  async function move(id: string, to: SlotRef) {
    const c = combatants.find((x) => x.id === id);
    if (!c) return;
    if (c.side !== to.side) return toast("Só dá para mover dentro do mesmo lado (grupo ou inimigos).", "error");
    if (c.row_pos === to.row && (c.side === "enemy" || c.slot === to.slot)) return;
    try {
      // no grupo, soltar em um lugar ocupado troca os dois de lugar
      const other = to.side === "party" ? occupied("party", to.row, to.slot) : undefined;
      if (other) upsertLocal(await api.updateCombatant(other.id, { row_pos: c.row_pos, slot: c.slot }));
      upsertLocal(await api.updateCombatant(c.id, { row_pos: to.row, slot: to.slot }));
    } catch (e) { toast((e as Error).message, "error"); }
  }

  function copyLink() {
    const link = `${location.origin}/m/${code}`;
    navigator.clipboard?.writeText(link).then(() => toast("Link copiado! Mande para o grupo."), () => toast(link));
  }

  if (status === "loading") return <div className="center-page"><div className="spinner" />Carregando a mesa {code}…</div>;
  if (status === "missing") return (
    <div className="center-page"><div className="card narrow">
      <h1>Mesa não encontrada</h1><p>Não existe mesa com o código <b>{code}</b>.</p>
      <button className="primary" onClick={() => goTo("/")}>Voltar</button>
    </div></div>
  );
  if (status === "error" || !room) return (
    <div className="center-page"><div className="card narrow">
      <h1>Erro ao conectar</h1><p className="mut">{error}</p>
      <button className="primary" onClick={() => location.reload()}>Tentar de novo</button>
    </div></div>
  );

  const editingWhere = open ? { side: open.side, row: open.row_pos, slot: open.slot } : creating;

  return (
    <div className="room">
      <header className="topbar">
        <button className="icon" onClick={() => goTo("/")} title="Sair da mesa">⟵</button>
        <div className="title">
          <b>{room.name}</b>
          <button className="code" onClick={copyLink} title="Copiar link da mesa">{code} ⧉</button>
        </div>
        <div className="turninfo">
          {room.round > 0 ? <>Rodada <b>{room.round}</b>{turnName && <> · vez de <b>{turnName}</b></>}</> : <span className="mut">Fora de combate</span>}
        </div>
        <div className="online" title={online.map((o) => o.name).join(", ")}>
          <span className={`dot ${conn}`} />
          {online.length} online
          <span className="names">{online.map((o) => o.name).join(", ")}</span>
        </div>
        <button onClick={() => setSettings(true)}>🖼 Cenário</button>
        <button className="icon" title="Trocar meu nome" onClick={() => { const n = prompt("Seu nome:", myName); if (n?.trim()) onRename(n.trim()); }}>👤</button>
      </header>
      {conn === "offline" && <div className="offline-bar">Sem conexão em tempo real. Tentando reconectar…</div>}

      <main className="layout">
        <Battlefield
          combatants={combatants}
          turnId={room.turn_id}
          background={backgroundCss(room.background)}
          onOpen={(id) => { setCreating(null); setOpenId(id); }}
          onCreate={(w) => { setOpenId(null); setCreating(w); }}
          onMove={move}
        />
        <aside className="sidebar">
          <InitiativePanel room={room} combatants={combatants} onOpen={setOpenId} onRoom={setRoom} onSaved={upsertLocal} />
          <DicePanel code={code} myName={myName} rolls={rolls}
            onRolled={(r) => setRolls((l) => (l.some((x) => x.id === r.id) ? l : [r, ...l].slice(0, 40)))} />
        </aside>
      </main>

      {editingWhere && (
        <CombatantPanel
          key={open?.id ?? `new-${creating?.side}-${creating?.row}-${creating?.slot}`}
          roomCode={code}
          existing={open as Combatant | null}
          where={editingWhere}
          occupied={occupied}
          onSaved={upsertLocal}
          onDeleted={removeLocal}
          onClose={() => { setOpenId(null); setCreating(null); }}
        />
      )}
      {settings && <RoomSettings room={room} onRoom={setRoom} onClose={() => setSettings(false)} />}
    </div>
  );
}
