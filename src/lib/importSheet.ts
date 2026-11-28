// Lê o arquivo .json exportado pela ficha (ficha-ff-completa.html) e
// transforma no formato da mesa de combate.
import type { Condition } from "./types";

export interface ImportedSheet {
  name: string;
  player: string | null;
  hp: number; hp_max: number;
  mp: number; mp_max: number;
  conditions: Condition[];
  photoDataUrl: string | null;   // a ficha guarda a foto como data:image/...;base64
}

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : 0);

export function parseSheet(text: string): ImportedSheet {
  let s: Record<string, unknown>;
  try { s = JSON.parse(text); } catch { throw new Error("Esse arquivo não é um .json válido."); }
  if (!s || typeof s !== "object" || !("hpMax" in s || "name" in s || "race" in s)) {
    throw new Error("Não parece um arquivo exportado pela ficha (use o botão Exportar da ficha).");
  }
  const conds = Array.isArray(s.conds) ? (s.conds as { n?: unknown; d?: unknown }[]) : [];
  const hpMax = num(s.hpMax), mpMax = num(s.mpMax);
  return {
    name: String(s.name ?? "").trim() || "Sem nome",
    player: s.player ? String(s.player) : null,
    hp_max: hpMax, hp: s.hpCur === "" || s.hpCur === undefined ? hpMax : num(s.hpCur),
    mp_max: mpMax, mp: s.mpCur === "" || s.mpCur === undefined ? mpMax : num(s.mpCur),
    conditions: conds
      .filter((c) => typeof c.n === "string" && c.n)
      .map((c) => ({ n: String(c.n), d: c.d === "" || c.d === null || c.d === undefined ? null : num(c.d) })),
    photoDataUrl: typeof s.photo === "string" && s.photo.startsWith("data:image") ? s.photo : null,
  };
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return await (await fetch(dataUrl)).blob();
}
