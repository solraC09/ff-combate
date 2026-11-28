// Cenário de fundo e nome da mesa.
import { useRef, useState } from "react";
import * as api from "../lib/api";
import { PRESETS, backgroundCss } from "../lib/backgrounds";
import type { Room } from "../lib/types";
import Modal from "./Modal";
import { useToast } from "./Toast";

interface Props { room: Room; onRoom: (r: Room) => void; onClose: () => void }

export default function RoomSettings({ room, onRoom, onClose }: Props) {
  const toast = useToast();
  const [name, setName] = useState(room.name);
  const [url, setUrl] = useState(room.background && !room.background.startsWith("preset:") ? room.background : "");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function setBg(background: string | null) {
    try { await api.updateRoom(room.code, { background }); onRoom({ ...room, background }); toast("Cenário trocado para todos."); }
    catch (e) { toast((e as Error).message, "error"); }
  }
  async function upload(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast("Escolha uma imagem.", "error");
    setBusy(true);
    try { await setBg(await api.uploadImage(room.code, f, "cenario")); } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  }
  async function saveName() {
    const n = name.trim() || "Mesa";
    if (n === room.name) return;
    try { await api.updateRoom(room.code, { name: n }); onRoom({ ...room, name: n }); toast("Nome salvo."); }
    catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <Modal title="Mesa e cenário" onClose={onClose} wide>
      <label className="field">Nome da mesa
        <div className="inline"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
          <button onClick={saveName}>Salvar</button></div>
      </label>

      <h4>Cenário de fundo</h4>
      <div className="bg-grid">
        {PRESETS.map((p) => (
          <button key={p.id} className={`bg-opt ${room.background === `preset:${p.id}` ? "on" : ""}`}
            style={{ background: p.css }} onClick={() => setBg(`preset:${p.id}`)}>
            <span>{p.label}</span>
          </button>
        ))}
        {room.background && !room.background.startsWith("preset:") && (
          <button className="bg-opt on" style={{ background: backgroundCss(room.background) }}><span>Imagem atual</span></button>
        )}
      </div>
      <div className="actions">
        <button className="primary" onClick={() => file.current?.click()} disabled={busy}>{busy ? "Enviando…" : "📷 Enviar imagem do PC/celular"}</button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <label className="field">Ou cole o link de uma imagem
        <div className="inline">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/imagem.jpg" />
          <button onClick={() => { if (/^https?:\/\//i.test(url.trim())) setBg(url.trim()); else toast("O link precisa começar com http:// ou https://", "error"); }}>Usar</button>
        </div>
      </label>
      <p className="hint">A imagem enviada é reduzida automaticamente (até 1920 px) para carregar rápido para todos.</p>
    </Modal>
  );
}
