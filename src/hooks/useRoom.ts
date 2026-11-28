// useRoom: carrega a mesa e mantém tudo sincronizado em tempo real.
//
// Como funciona:
//  1. Busca o estado inicial (mesa, combatentes, rolagens) uma vez.
//  2. Abre um "canal" do Supabase Realtime que avisa toda vez que alguém
//     insere/edita/apaga uma linha dessas tabelas para esta mesa.
//  3. Cada aviso atualiza o estado do React → a tela redesenha sozinha.
//  4. O mesmo canal usa "Presence" para saber quem está online.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import * as api from "../lib/api";
import type { Combatant, OnlineUser, Roll, Room } from "../lib/types";

export type ConnState = "connecting" | "online" | "offline";

const MAX_ROLLS = 40;

// id por aba do navegador (sessionStorage): cada aba aberta conta como uma conexão no Presence
function clientId(): string {
  let id = sessionStorage.getItem("ffc-client");
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("ffc-client", id); }
  return id;
}

export function useRoom(code: string, myName: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [combatants, setCombatants] = useState<Combatant[]>([]);
  const [rolls, setRolls] = useState<Roll[]>([]);
  const [online, setOnline] = useState<OnlineUser[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [conn, setConn] = useState<ConnState>("connecting");
  const channelRef = useRef<RealtimeChannel | null>(null);

  // Junta/atualiza um combatente na lista (usado pelo realtime E pelas ações locais,
  // para a tela responder na hora sem esperar o eco do servidor).
  const upsertLocal = useCallback((c: Combatant) => {
    setCombatants((list) => {
      const i = list.findIndex((x) => x.id === c.id);
      if (i < 0) return [...list, c];
      // ignora eventos atrasados (mais velhos que o que já temos)
      if (list[i].updated_at && c.updated_at && c.updated_at < list[i].updated_at!) return list;
      const copy = list.slice(); copy[i] = c; return copy;
    });
  }, []);
  const removeLocal = useCallback((id: string) => setCombatants((l) => l.filter((x) => x.id !== id)), []);

  const loadAll = useCallback(async () => {
    const [r, cs, rs] = await Promise.all([api.getRoom(code), api.listCombatants(code), api.listRolls(code, MAX_ROLLS)]);
    if (!r) { setStatus("missing"); return false; }
    setRoom(r); setCombatants(cs); setRolls(rs); setStatus("ready");
    return true;
  }, [code]);

  useEffect(() => {
    let alive = true;
    setStatus("loading"); setError(null);

    loadAll().catch((e: Error) => { if (alive) { setError(e.message); setStatus("error"); } });

    const ch = supabase.channel(`mesa:${code}`, { config: { presence: { key: clientId() } } });

    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${code}` },
      (p) => setRoom(p.new as Room));
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "combatants", filter: `room_code=eq.${code}` },
      (p) => upsertLocal(p.new as Combatant));
    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "combatants", filter: `room_code=eq.${code}` },
      (p) => upsertLocal(p.new as Combatant));
    // DELETE não aceita filtro no Supabase: chega de todas as mesas, então só
    // removemos se o id for de um combatente que temos aqui.
    ch.on("postgres_changes", { event: "DELETE", schema: "public", table: "combatants" },
      (p) => { const id = (p.old as Partial<Combatant>).id; if (id) removeLocal(id); });
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "rolls", filter: `room_code=eq.${code}` },
      (p) => setRolls((l) => (l.some((x) => x.id === (p.new as Roll).id) ? l : [p.new as Roll, ...l].slice(0, MAX_ROLLS))));

    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState<{ name: string }>();
      setOnline(Object.entries(state).map(([key, metas]) => ({ key, name: metas[0]?.name ?? "?" })));
    });

    ch.subscribe(async (status) => {
      if (!alive) return;
      const s = String(status); // o Supabase usa um enum; comparar como texto é mais simples
      if (s === "SUBSCRIBED") {
        setConn("online");
        await ch.track({ name: myName });
        // ao (re)conectar, recarrega tudo: pode ter perdido eventos enquanto caiu
        loadAll().catch(() => undefined);
      } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
        setConn("offline");
      }
    });
    channelRef.current = ch;

    return () => { alive = false; supabase.removeChannel(ch); channelRef.current = null; };
  }, [code, myName, loadAll, upsertLocal, removeLocal]);

  return { room, setRoom, combatants, upsertLocal, removeLocal, rolls, setRolls, online, status, error, conn, reload: loadAll };
}
