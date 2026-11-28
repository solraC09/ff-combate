// Rolador de dados com as regras do FF RPG (Legend Edition):
//  · Boons/Banes: role 1d6 por Boon (ou Bane) e some (ou subtraia) o MAIOR.
//    Boons e Banes se cancelam um a um antes de rolar.
//  · 20 natural no d20 = Sucesso Crítico; 1 natural = Falha Crítica.
import type { DiceTerm, RollDetail } from "./types";

const TERM = /([+-])?\s*(?:(\d*)d(\d+)|(\d+))/gi;

export function rollDie(sides: number): number {
  // crypto dá números melhores que Math.random (e ninguém reclama de dado viciado 😄)
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] % sides) + 1;
}

export interface ParsedTerm { sign: 1 | -1; count: number; sides: number | null; flat: number }

/** "2d6+1d4-1" → lista de termos. Lança erro se a fórmula for inválida. */
export function parseFormula(formula: string): ParsedTerm[] {
  const clean = formula.replace(/\s+/g, "").toLowerCase();
  if (!clean) throw new Error("Escreva uma fórmula, ex.: d20+5");
  const terms: ParsedTerm[] = [];
  let consumed = "";
  for (const m of clean.matchAll(TERM)) {
    consumed += m[0];
    const sign = m[1] === "-" ? -1 : 1;
    if (m[3]) {
      const count = m[2] ? parseInt(m[2], 10) : 1;
      const sides = parseInt(m[3], 10);
      if (count < 1 || count > 100) throw new Error("Use de 1 a 100 dados por termo.");
      if (sides < 2 || sides > 1000) throw new Error("Dado precisa ter de 2 a 1000 lados.");
      terms.push({ sign, count, sides, flat: 0 });
    } else {
      terms.push({ sign, count: 0, sides: null, flat: parseInt(m[4], 10) });
    }
  }
  if (consumed !== clean) throw new Error(`Não entendi “${formula}”. Exemplos: d20+5, 2d6+3, 1d8+1d4`);
  return terms;
}

export function roll(formula: string, boons = 0, banes = 0): { detail: RollDetail; total: number } {
  const parsed = parseFormula(formula);
  const terms: DiceTerm[] = [];
  let natural: number | null = null;

  for (const t of parsed) {
    if (t.sides === null) {
      terms.push({ expr: `${t.sign < 0 ? "−" : "+"}${t.flat}`, dice: [], value: t.sign * t.flat });
      continue;
    }
    const dice = Array.from({ length: t.count }, () => rollDie(t.sides!));
    if (t.sides === 20 && natural === null) natural = dice[0];
    terms.push({ expr: `${t.sign < 0 ? "−" : "+"}${t.count}d${t.sides}`, dice, value: t.sign * dice.reduce((a, b) => a + b, 0) });
  }

  // Boons e Banes se cancelam; o que sobrar rola d6 e usa o maior
  const net = boons - banes;
  const boonDice = Array.from({ length: Math.min(Math.abs(net), 20) }, () => rollDie(6));
  const boonValue = boonDice.length ? Math.sign(net) * Math.max(...boonDice) : 0;

  const total = terms.reduce((a, t) => a + t.value, 0) + boonValue;
  const crit = natural === 20 ? "success" : natural === 1 ? "fail" : null;
  return { detail: { terms, boons, banes, boonDice, boonValue, natural, crit }, total };
}
