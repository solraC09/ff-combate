// Todas as conversas com o banco ficam aqui. Os componentes só chamam
// estas funções; assim, se um dia trocar o Supabase, muda só este arquivo.
import { supabase, BUCKET } from "./supabase";
import type { Combatant, CombatantDraft, Room, Roll, RollDetail } from "./types";

/** Lança o erro do Supabase como exceção normal (fica mais fácil tratar com try/catch). */
function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

// ---------- Mesa ----------
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O e 1/I para não confundir

export function newRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return "FF-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export function normalizeCode(raw: string): string {
  const c = raw.trim().toUpperCase().replace(/\s+/g, "");
  return c.startsWith("FF-") ? c : c.startsWith("FF") ? "FF-" + c.slice(2) : "FF-" + c;
}

export async function createRoom(name: string): Promise<Room> {
  // tenta alguns códigos caso (muito raramente) já exista um igual
  for (let i = 0; i < 5; i++) {
    const res = await supabase.from("rooms").insert({ code: newRoomCode(), name }).select().single();
    if (!res.error) return res.data as Room;
    if (!/duplicate|unique/i.test(res.error.message)) throw new Error(res.error.message);
  }
  throw new Error("Não consegui gerar um código livre. Tente de novo.");
}

export async function getRoom(code: string): Promise<Room | null> {
  return check(await supabase.from("rooms").select("*").eq("code", code).maybeSingle()) as Room | null;
}

export async function updateRoom(code: string, patch: Partial<Room>): Promise<void> {
  check(await supabase.from("rooms").update(patch).eq("code", code));
}

// ---------- Combatentes ----------
export async function listCombatants(code: string): Promise<Combatant[]> {
  return check(await supabase.from("combatants").select("*").eq("room_code", code)) as Combatant[];
}

export async function addCombatant(code: string, draft: CombatantDraft): Promise<Combatant> {
  return check(await supabase.from("combatants").insert({ ...draft, room_code: code }).select().single()) as Combatant;
}

export async function updateCombatant(id: string, patch: Partial<CombatantDraft>): Promise<Combatant> {
  return check(await supabase.from("combatants").update(patch).eq("id", id).select().single()) as Combatant;
}

export async function removeCombatant(id: string): Promise<void> {
  check(await supabase.from("combatants").delete().eq("id", id));
}

/** Dano/cura atômicos: o banco soma, então dois cliques simultâneos não se atropelam. */
export async function adjustStats(id: string, hp: number, mp: number): Promise<Combatant> {
  return check(await supabase.rpc("adjust_stats", { p_id: id, p_hp: hp, p_mp: mp })) as Combatant;
}

export async function nextTurn(code: string): Promise<Room> {
  return check(await supabase.rpc("next_turn", { p_code: code })) as Room;
}

export async function endCombat(code: string): Promise<void> {
  check(await supabase.rpc("end_combat", { p_code: code }));
}

// ---------- Rolagens ----------
export async function listRolls(code: string, limit = 40): Promise<Roll[]> {
  const rows = check(
    await supabase.from("rolls").select("*").eq("room_code", code).order("created_at", { ascending: false }).limit(limit),
  ) as Roll[];
  return rows;
}

export async function addRoll(code: string, who: string, label: string, formula: string, detail: RollDetail, total: number): Promise<Roll> {
  return check(
    await supabase.from("rolls").insert({ room_code: code, who, label: label || null, formula, detail, total }).select().single(),
  ) as Roll;
}

// ---------- Imagens ----------
/**
 * Reduz a imagem no navegador antes de enviar (economiza o espaço grátis do
 * Supabase e deixa a tela carregar rápido para todos).
 */
export async function shrinkImage(src: Blob, maxSide: number, quality = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(src);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return await new Promise<Blob>((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Falha ao converter imagem"))), "image/webp", quality),
  );
}

export async function uploadImage(code: string, file: Blob, kind: "foto" | "cenario"): Promise<string> {
  const small = await shrinkImage(file, kind === "foto" ? 512 : 1920);
  const path = `${code}/${kind}-${crypto.randomUUID()}.webp`;
  check(await supabase.storage.from(BUCKET).upload(path, small, { contentType: "image/webp", upsert: false }));
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
