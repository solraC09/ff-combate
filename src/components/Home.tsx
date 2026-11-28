import { useState, type FormEvent } from "react";
import { goTo } from "../lib/nav";
import * as api from "../lib/api";
import { useToast } from "./Toast";

interface Props { initialCode: string | null; name: string; onName: (n: string) => void }

export default function Home({ initialCode, name, onName }: Props) {
  const toast = useToast();
  const [myName, setMyName] = useState(name);
  const [code, setCode] = useState(initialCode ?? "");
  const [roomName, setRoomName] = useState("");
  const [busy, setBusy] = useState(false);

  const needName = () => {
    if (!myName.trim()) { toast("Escreva seu nome primeiro.", "error"); return true; }
    onName(myName.trim()); return false;
  };

  async function join(e: FormEvent) {
    e.preventDefault();
    if (needName()) return;
    if (!code.trim()) return toast("Digite o código da mesa.", "error");
    setBusy(true);
    try {
      const c = api.normalizeCode(code);
      if (!(await api.getRoom(c))) return toast(`Não achei a mesa ${c}. Confira o código.`, "error");
      goTo(`/m/${c}`);
    } catch (err) { toast((err as Error).message, "error"); }
    finally { setBusy(false); }
  }

  async function create() {
    if (needName()) return;
    setBusy(true);
    try {
      const r = await api.createRoom(roomName.trim() || "Mesa de combate");
      goTo(`/m/${r.code}`);
    } catch (err) { toast((err as Error).message, "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="center-page home">
      <div className="card narrow">
        <div className="logo">✦</div>
        <h1>Mesa de Combate</h1>
        <p className="mut">Final Fantasy RPG · todo mundo vê o combate ao vivo</p>

        <label className="field">Seu nome
          <input value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="ex.: Carlos" maxLength={30} autoFocus={!name} />
        </label>

        <form onSubmit={join} className="stack">
          <label className="field">Código da mesa
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="FF-7K2Q" maxLength={10} />
          </label>
          <button className="primary big" disabled={busy}>Entrar na mesa</button>
        </form>

        <div className="divider"><span>ou</span></div>

        <label className="field">Nome da nova mesa (opcional)
          <input value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="ex.: Campanha de sexta" maxLength={40} />
        </label>
        <button className="big" onClick={create} disabled={busy}>Criar mesa nova</button>
        <p className="hint">Depois é só mandar o link ou o código para o grupo.</p>
      </div>
    </div>
  );
}
