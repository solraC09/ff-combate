// Tipos que espelham as tabelas do banco (supabase/schema.sql).
// Se mudar uma coluna lá, mude aqui também: o TypeScript avisa onde quebrou.

export type Side = "party" | "enemy";
export type RowPos = "front" | "back";

/** Condição ativa. d = duração em Rodadas; null = sem duração (ex.: Auto-Life). */
export interface Condition {
  n: string;
  d: number | null;
}

export interface Room {
  code: string;
  name: string;
  background: string | null;
  round: number;
  turn_id: string | null;
  created_at?: string;
}

export interface Combatant {
  id: string;
  room_code: string;
  side: Side;
  row_pos: RowPos;
  slot: number;
  name: string;
  player: string | null;
  photo_url: string | null;
  hp: number;
  hp_max: number;
  mp: number;
  mp_max: number;
  initiative: number | null;
  conditions: Condition[];
  hide_stats: boolean;
  created_at?: string;
  updated_at?: string;
}

/** Campos que dá para mandar ao criar/editar (o resto o banco preenche). */
export type CombatantDraft = Omit<Combatant, "id" | "room_code" | "created_at" | "updated_at">;

export interface DiceTerm {
  expr: string;     // ex.: "2d6", "+3"
  dice: number[];   // resultados de cada dado (vazio para número fixo)
  value: number;    // soma do termo (já com sinal)
}

export interface RollDetail {
  terms: DiceTerm[];
  boons: number;
  banes: number;
  boonDice: number[];       // d6 rolados para Boons/Banes
  boonValue: number;        // + ou − aplicado
  natural: number | null;   // resultado do d20, se houve
  crit: "success" | "fail" | null;
}

export interface Roll {
  id: string;
  room_code: string;
  who: string;
  label: string | null;
  formula: string;
  detail: RollDetail;
  total: number;
  created_at: string;
}

/** Quem está conectado na mesa agora (Supabase Presence). */
export interface OnlineUser {
  key: string;
  name: string;
}
