import { createClient } from "@supabase/supabase-js";

// As variáveis VITE_* vêm do arquivo .env.local (no seu PC) ou das
// "Environment Variables" da Vercel (no site publicado).
// Aceita a URL mesmo se colarem com pedaço a mais (ex.: ".../rest/v1/"):
// o cliente do Supabase quer só "https://xxxx.supabase.co".
const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const url = rawUrl?.replace(/\/(rest|auth|storage|realtime)\/v1\/?.*$/i, "").replace(/\/+$/, "");
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const supabaseConfigured = Boolean(url && key);

// A chave "anon" é pública por natureza (vai para o navegador de todo mundo).
// Quem protege os dados são as regras (RLS) definidas no schema.sql.
export const supabase = createClient(url ?? "http://localhost", key ?? "anon", {
  realtime: { params: { eventsPerSecond: 20 } },
});

export const BUCKET = "imagens";
