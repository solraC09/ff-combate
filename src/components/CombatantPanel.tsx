// Painel de um combatente: dano/cura, MP, condições, iniciativa e edição.
// No modo "criar" mostra só o formulário (com importação da ficha).
import { useEffect, useRef, useState } from "react";
import * as api from "../lib/api";
import { CONDITIONS, conditionInfo } from "../lib/conditions";
import { dataUrlToBlob, parseSheet } from "../lib/importSheet";
import type { Combatant, CombatantDraft, Condition, RowPos, Side } from "../lib/types";
import { initials } from "./CombatantCard";
import Modal from "./Modal";
import StatBar from "./StatBar";
import { useToast } from "./Toast";

interface Props {
  roomCode: string;
  existing: Combatant | null;                 // null = criando
  where: { side: Side; row: RowPos; slot: number };
  occupied: (side: Side, row: RowPos, slot: number) => Combatant | undefined;
  onSaved: (c: Combatant) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}

const blank = (side: Side, row: RowPos, slot: number): CombatantDraft => ({
  side, row_pos: row, slot, name: "", player: null, photo_url: null,
  hp: 0, hp_max: 0, mp: 0, mp_max: 0, initiative: null, conditions: [], hide_stats: false,
});

export default function CombatantPanel({ roomCode, existing, where, occupied, onSaved, onDeleted, onClose }: Props) {
  const toast = useToast();
  const creating = !existing;
  const [draft, setDraft] = useState<CombatantDraft>(() => existing ? { ...existing } : blank(where.side, where.row, where.slot));
  const [editing, setEditing] = useState(creating);
  const [busy, setBusy] = useState(false);
  const [hpAmt, setHpAmt] = useState("");
  const [mpAmt, setMpAmt] = useState("");
  const [newCond, setNewCond] = useState("");
  const [newDur, setNewDur] = useState("1");
  const [pendingPhoto, setPendingPhoto] = useState<Blob | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);

  // Enquanto o painel está aberto, outra pessoa pode mudar o mesmo personagem:
  // os números "ao vivo" vêm de `existing` (atualizado pelo realtime).
  const live = existing ?? null;
  useEffect(() => {
    if (existing && !editing) setDraft({ ...existing });
  }, [existing, editing]);

  const set = <K extends keyof CombatantDraft>(k: K, v: CombatantDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const fail = (e: unknown) => toast((e as Error).message, "error");

  // ---------- HP / MP (atômico no banco) ----------
  async function changeHp(delta: number) {
    if (!live || !delta) return;
    const conds = live.conditions;
    if (delta > 0 && conds.some((c) => c.n === "Battered")) return toast("Battered: não pode recuperar HP.", "error");
    if (delta > 0 && conds.some((c) => c.n === "Zombie")) { toast("Zombie: a cura virou dano!"); delta = -delta; }
    try {
      let c = await api.adjustStats(live.id, delta, 0);
      let msg = `${c.name}: ${delta > 0 ? "+" : ""}${delta} HP`;
      if (c.hp_max > 0 && c.hp <= 0) {
        const al = c.conditions.findIndex((k) => k.n === "Auto-Life");
        if (al >= 0) {
          c = await api.updateCombatant(c.id, {
            hp: Math.max(1, Math.floor(c.hp_max * 0.2)),
            conditions: c.conditions.filter((_, i) => i !== al),
          });
          msg += " · Auto-Life! Voltou com 20% do HP";
        } else msg += " · KO!";
      }
      if (delta < 0 && c.conditions.some((k) => k.n === "Confuse")) {
        c = await api.updateCombatant(c.id, { conditions: c.conditions.filter((k) => k.n !== "Confuse") });
        msg += " · o dano acabou com o Confuse";
      }
      onSaved(c); toast(msg);
    } catch (e) { fail(e); }
  }
  async function changeMp(delta: number) {
    if (!live || !delta) return;
    try { const c = await api.adjustStats(live.id, 0, delta); onSaved(c); toast(`${c.name}: ${delta > 0 ? "+" : ""}${delta} MP`); }
    catch (e) { fail(e); }
  }
  const amt = (s: string) => Math.max(0, Math.trunc(Number(s) || 0));

  // ---------- Condições ----------
  async function saveConds(next: Condition[]) {
    if (!live) { set("conditions", next); return; }
    try { onSaved(await api.updateCombatant(live.id, { conditions: next })); } catch (e) { fail(e); }
  }
  const conds = live ? live.conditions : draft.conditions;
  function addCond() {
    const name = newCond.trim(); if (!name) return;
    const info = conditionInfo(name);
    const d = info?.noDuration ? null : Math.max(1, Math.trunc(Number(newDur) || 1));
    const i = conds.findIndex((c) => c.n.toLowerCase() === name.toLowerCase());
    const next = conds.slice();
    if (i >= 0) {
      // condições iguais não acumulam: fica a maior duração
      const cur = next[i].d;
      next[i] = { n: next[i].n, d: cur === null || d === null ? null : Math.max(cur, d) };
      toast(`${next[i].n} já estava ativa (não acumula; ficou a maior duração).`);
    } else next.push({ n: info?.name ?? name, d });
    saveConds(next); setNewCond(""); setNewDur("1");
  }

  // ---------- Iniciativa ----------
  async function saveInitiative(v: string) {
    const val = v.trim() === "" ? null : Math.trunc(Number(v));
    if (val !== null && Number.isNaN(val)) return toast("Iniciativa precisa ser um número.", "error");
    if (!live) { set("initiative", val); return; }
    if (val === live.initiative) return;
    try { onSaved(await api.updateCombatant(live.id, { initiative: val })); } catch (e) { fail(e); }
  }

  // ---------- Foto e importação ----------
  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Escolha um arquivo de imagem.", "error");
    setPendingPhoto(file);
    set("photo_url", URL.createObjectURL(file));
  }
  async function importSheet(file: File | undefined) {
    if (!file) return;
    try {
      const s = parseSheet(await file.text());
      setDraft((d) => ({ ...d, name: s.name, player: s.player ?? d.player, hp: s.hp, hp_max: s.hp_max, mp: s.mp, mp_max: s.mp_max,
        conditions: s.conditions.length ? s.conditions : d.conditions,
        photo_url: s.photoDataUrl ?? d.photo_url }));
      if (s.photoDataUrl) setPendingPhoto(await dataUrlToBlob(s.photoDataUrl));
      setEditing(true);
      toast(`Ficha de ${s.name} carregada. Confira e clique em Salvar.`);
    } catch (e) { fail(e); }
  }

  // ---------- Salvar / excluir ----------
  async function save() {
    if (!draft.name.trim()) return toast("Dê um nome.", "error");
    setBusy(true);
    try {
      let photo_url = draft.photo_url;
      if (pendingPhoto) photo_url = await api.uploadImage(roomCode, pendingPhoto, "foto");
      const clean: CombatantDraft = {
        ...draft, name: draft.name.trim(), player: draft.player?.trim() || null, photo_url,
        hp_max: Math.max(0, Math.trunc(draft.hp_max)), mp_max: Math.max(0, Math.trunc(draft.mp_max)),
        hp: Math.max(0, Math.trunc(draft.hp)), mp: Math.max(0, Math.trunc(draft.mp)),
      };
      if (creating) {
        // personagem novo começa com HP/MP cheios se o atual ficou em 0
        if (!clean.hp && clean.hp_max) clean.hp = clean.hp_max;
        if (!clean.mp && clean.mp_max) clean.mp = clean.mp_max;
        const c = await api.addCombatant(roomCode, clean);
        onSaved(c); toast(`${c.name} entrou no combate.`); onClose();
      } else {
        const { side, row_pos, slot, ...rest } = clean; void side; void row_pos; void slot;
        const c = await api.updateCombatant(existing!.id, rest);
        onSaved(c); setPendingPhoto(null); setEditing(false); toast("Salvo.");
      }
    } catch (e) { fail(e); } finally { setBusy(false); }
  }
  async function remove() {
    if (!existing || !confirm(`Tirar ${existing.name} do combate?`)) return;
    try { await api.removeCombatant(existing.id); onDeleted(existing.id); onClose(); } catch (e) { fail(e); }
  }
  async function moveTo(value: string) {
    if (!existing) return;
    const [row, slotStr] = value.split(":") as [RowPos, string];
    const slot = Number(slotStr);
    const other = existing.side === "party" ? occupied("party", row, slot) : undefined;
    try {
      if (other && other.id !== existing.id) onSaved(await api.updateCombatant(other.id, { row_pos: existing.row_pos, slot: existing.slot }));
      onSaved(await api.updateCombatant(existing.id, { row_pos: row, slot }));
    } catch (e) { fail(e); }
  }

  const view = live ?? (draft as Combatant);
  const title = creating ? (where.side === "party" ? "Novo personagem" : "Novo inimigo")
    : <span className="panel-title">{view.photo_url ? <img src={view.photo_url} alt="" /> : <i>{initials(view.name)}</i>}{view.name}</span>;

  return (
    <Modal title={title} onClose={onClose} wide>
      {!creating && live && (
        <>
          <div className="panel-stats">
            <section>
              <StatBar kind="hp" value={live.hp} max={live.hp_max} />
              <div className="quick">
                {[-10, -5, -1].map((d) => <button key={d} className="bad" onClick={() => changeHp(d)}>{d}</button>)}
                {[1, 5, 10].map((d) => <button key={d} className="good" onClick={() => changeHp(d)}>+{d}</button>)}
              </div>
              <div className="amount">
                <input type="number" min={0} inputMode="numeric" placeholder="valor" value={hpAmt} onChange={(e) => setHpAmt(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { changeHp(-amt(hpAmt)); setHpAmt(""); } }} />
                <button className="bad" onClick={() => { changeHp(-amt(hpAmt)); setHpAmt(""); }}>Dano</button>
                <button className="good" onClick={() => { changeHp(amt(hpAmt)); setHpAmt(""); }}>Cura</button>
              </div>
            </section>
            <section>
              <StatBar kind="mp" value={live.mp} max={live.mp_max} />
              <div className="quick">
                {[-5, -2, -1].map((d) => <button key={d} className="bad" onClick={() => changeMp(d)}>{d}</button>)}
                {[1, 2, 5].map((d) => <button key={d} className="good" onClick={() => changeMp(d)}>+{d}</button>)}
              </div>
              <div className="amount">
                <input type="number" min={0} inputMode="numeric" placeholder="valor" value={mpAmt} onChange={(e) => setMpAmt(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { changeMp(-amt(mpAmt)); setMpAmt(""); } }} />
                <button className="bad" onClick={() => { changeMp(-amt(mpAmt)); setMpAmt(""); }}>Gastar</button>
                <button className="good" onClick={() => { changeMp(amt(mpAmt)); setMpAmt(""); }}>Recuperar</button>
              </div>
            </section>
          </div>
          <p className="hint">Dano/cura são somados no servidor, então dá para várias pessoas clicarem ao mesmo tempo sem bagunçar o número.
            Zombie, Battered, Confuse e Auto-Life são aplicados sozinhos.</p>
        </>
      )}

      <h4>Condições</h4>
      <div className="cond-list">
        {conds.length === 0 && <span className="mut">Nenhuma.</span>}
        {conds.map((k, i) => {
          const info = conditionInfo(k.n);
          return (
            <div key={i} className={`cond ${info?.kind ?? "custom"}`}>
              <div className="cond-hd">
                <b>{k.n}</b>
                {k.d === null ? <span className="mut">sem duração</span> : (
                  <span className="dur">
                    <button onClick={() => saveConds(conds.map((x, j) => j === i ? { ...x, d: Math.max(1, (x.d ?? 1) - 1) } : x))}>−</button>
                    <b>{k.d}</b>
                    <button onClick={() => saveConds(conds.map((x, j) => j === i ? { ...x, d: (x.d ?? 0) + 1 } : x))}>+</button>
                  </span>
                )}
                <button className="icon x" title="remover" onClick={() => saveConds(conds.filter((_, j) => j !== i))}>✕</button>
              </div>
              {info && <small>{info.text}</small>}
            </div>
          );
        })}
      </div>
      <div className="cond-add">
        <input list="cond-names" value={newCond} onChange={(e) => setNewCond(e.target.value)} placeholder="condição (ex.: Poison)"
          onKeyDown={(e) => { if (e.key === "Enter") addCond(); }} />
        <datalist id="cond-names">{CONDITIONS.map((c) => <option key={c.name} value={c.name}>{c.kind === "neg" ? "negativa" : "positiva"}</option>)}</datalist>
        <input type="number" min={1} value={newDur} onChange={(e) => setNewDur(e.target.value)} title="duração em Rodadas" />
        <button className="primary" onClick={addCond}>+ Condição</button>
      </div>

      <div className="row2">
        <label className="field">Iniciativa
          <input type="number" inputMode="numeric" defaultValue={view.initiative ?? ""} key={`ini-${view.initiative}`}
            onBlur={(e) => saveInitiative(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            placeholder="ex.: 14" />
        </label>
        {!creating && existing && (
          <label className="field">Mover para
            <select value={`${existing.row_pos}:${existing.slot}`} onChange={(e) => moveTo(e.target.value)}>
              {existing.side === "party"
                ? (["front", "back"] as RowPos[]).flatMap((r) => [0, 1, 2].map((s) => {
                    const o = occupied("party", r, s);
                    return <option key={`${r}:${s}`} value={`${r}:${s}`}>{r === "front" ? "Front" : "Back"} Row · lugar {s + 1}{o && o.id !== existing.id ? ` (troca com ${o.name})` : ""}</option>;
                  }))
                : (["front", "back"] as RowPos[]).map((r) => <option key={r} value={`${r}:${r === existing.row_pos ? existing.slot : 999}`}>{r === "front" ? "Front Row" : "Back Row"}</option>)}
            </select>
          </label>
        )}
      </div>

      {!creating && !editing && (
        <div className="actions">
          <button onClick={() => setEditing(true)}>✎ Editar nome, foto e máximos</button>
          <button className="bad" onClick={remove}>Tirar do combate</button>
        </div>
      )}

      {editing && (
        <div className="edit-box">
          <div className="edit-photo">
            <div className="photo-preview" onClick={() => photoInput.current?.click()} title="Trocar foto">
              {draft.photo_url ? <img src={draft.photo_url} alt="" /> : <span>{initials(draft.name)}</span>}
            </div>
            <div className="stack">
              <button onClick={() => photoInput.current?.click()}>📷 Escolher foto</button>
              {draft.photo_url && <button onClick={() => { set("photo_url", null); setPendingPhoto(null); }}>Remover foto</button>}
              <button onClick={() => sheetInput.current?.click()}>📄 Importar da ficha (.json)</button>
            </div>
            <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            <input ref={sheetInput} type="file" accept=".json,application/json" hidden onChange={(e) => { importSheet(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <div className="row2">
            <label className="field">Nome<input value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={40} autoFocus={creating} /></label>
            <label className="field">Jogador<input value={draft.player ?? ""} onChange={(e) => set("player", e.target.value)} maxLength={30} placeholder={draft.side === "enemy" ? "(Mestre)" : ""} /></label>
          </div>
          <div className="row4">
            <label className="field">HP atual<input type="number" value={draft.hp} onChange={(e) => set("hp", Number(e.target.value))} /></label>
            <label className="field">HP máx.<input type="number" value={draft.hp_max} onChange={(e) => set("hp_max", Number(e.target.value))} /></label>
            <label className="field">MP atual<input type="number" value={draft.mp} onChange={(e) => set("mp", Number(e.target.value))} /></label>
            <label className="field">MP máx.<input type="number" value={draft.mp_max} onChange={(e) => set("mp_max", Number(e.target.value))} /></label>
          </div>
          {draft.side === "enemy" && (
            <label className="check"><input type="checkbox" checked={draft.hide_stats} onChange={(e) => set("hide_stats", e.target.checked)} />
              Esconder os números (todo mundo vê só a barra em %)</label>
          )}
          <div className="actions">
            <button className="primary" onClick={save} disabled={busy}>{busy ? "Salvando…" : creating ? "Colocar no combate" : "Salvar"}</button>
            {!creating && <button onClick={() => { setEditing(false); setPendingPhoto(null); if (existing) setDraft({ ...existing }); }}>Cancelar</button>}
          </div>
        </div>
      )}
    </Modal>
  );
}
