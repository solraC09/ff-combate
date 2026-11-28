import { useState } from "react";
import * as api from "../lib/api";
import { roll } from "../lib/dice";
import type { Roll } from "../lib/types";
import { useToast } from "./Toast";

interface Props { code: string; myName: string; rolls: Roll[]; onRolled: (r: Roll) => void }

const QUICK = [4, 6, 8, 10, 12, 20, 100];

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export default function DicePanel({ code, myName, rolls, onRolled }: Props) {
  const toast = useToast();
  const [formula, setFormula] = useState("d20");
  const [label, setLabel] = useState("");
  const [boons, setBoons] = useState(0);
  const [banes, setBanes] = useState(0);
  const [busy, setBusy] = useState(false);

  async function doRoll(f = formula) {
    let res: ReturnType<typeof roll>;
    try { res = roll(f, boons, banes); } catch (e) { return toast((e as Error).message, "error"); }
    setBusy(true);
    try {
      const r = await api.addRoll(code, myName, label.trim(), f.replace(/\s+/g, ""), res.detail, res.total);
      onRolled(r); setBoons(0); setBanes(0);
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  }

  const stepper = (lbl: string, v: number, setV: (n: number) => void, cls: string) => (
    <div className={`stepper ${cls}`}>
      <span>{lbl}</span>
      <button onClick={() => setV(Math.max(0, v - 1))} aria-label={`menos ${lbl}`}>−</button>
      <b>{v}</b>
      <button onClick={() => setV(Math.min(10, v + 1))} aria-label={`mais ${lbl}`}>+</button>
    </div>
  );

  return (
    <div className="panel">
      <div className="panel-hd"><h3>Dados</h3><span className="mut small">todo mundo vê</span></div>
      <div className="dice-form">
        <input value={formula} onChange={(e) => setFormula(e.target.value)} placeholder="ex.: d20+5, 2d6+3"
          onKeyDown={(e) => { if (e.key === "Enter") doRoll(); }} aria-label="Fórmula" />
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="para quê? (opcional)" maxLength={40} aria-label="Descrição" />
        <div className="steppers">{stepper("Boons", boons, setBoons, "good")}{stepper("Banes", banes, setBanes, "bad")}</div>
        <button className="primary" onClick={() => doRoll()} disabled={busy}>🎲 Rolar</button>
        <div className="quick-dice">
          {QUICK.map((d) => <button key={d} onClick={() => { setFormula(`d${d}`); doRoll(`d${d}`); }} disabled={busy}>d{d}</button>)}
        </div>
      </div>
      <ul className="roll-feed">
        {rolls.length === 0 && <li className="mut small">Nenhuma rolagem ainda.</li>}
        {rolls.map((r) => (
          <li key={r.id} className={r.detail.crit ?? ""}>
            <div className="roll-top">
              <b>{r.who}</b>{r.label && <span className="mut"> · {r.label}</span>}
              <span className="when">{timeAgo(r.created_at)}</span>
            </div>
            <div className="roll-main">
              <span className="total">{r.total}</span>
              <span className="breakdown">
                {r.detail.terms.map((t, i) => (
                  <span key={i}>{t.dice.length ? `${t.expr.replace(/^\+/, i === 0 ? "" : "+ ")} [${t.dice.join(", ")}]` : ` ${t.expr.replace(/^([+−])/, "$1 ")}`} </span>
                ))}
                {r.detail.boonDice.length > 0 && (
                  <span className={r.detail.boonValue >= 0 ? "good" : "bad"}>
                    {r.detail.boonValue >= 0 ? `+ Boon ${r.detail.boonValue}` : `− Bane ${-r.detail.boonValue}`} [{r.detail.boonDice.join(", ")}]
                  </span>
                )}
              </span>
            </div>
            {r.detail.crit === "success" && <div className="crit">★ Sucesso Crítico (20 natural)</div>}
            {r.detail.crit === "fail" && <div className="crit">✖ Falha Crítica (1 natural)</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
