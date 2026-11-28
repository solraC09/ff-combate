-- =====================================================================
--  Mesa de Combate · Final Fantasy RPG — banco de dados (Supabase)
--  Como usar: Supabase > SQL Editor > New query > cole TUDO > Run.
--  Pode rodar de novo sem problema (usa "if not exists"/"or replace").
-- =====================================================================

create extension if not exists pgcrypto;  -- gen_random_uuid()

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

-- Uma "mesa" = uma sala de combate, identificada pelo código (ex.: FF-7K2Q)
create table if not exists public.rooms (
  code        text primary key,
  name        text not null default 'Mesa',
  background  text,                       -- URL da imagem ou "preset:<nome>"
  round       int  not null default 0,    -- 0 = fora de combate
  turn_id     uuid,                       -- combatente da vez (iniciativa)
  created_at  timestamptz not null default now()
);

-- Cada personagem ou inimigo na tela
create table if not exists public.combatants (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null references public.rooms(code) on delete cascade,
  side        text not null check (side in ('party','enemy')),
  row_pos     text not null check (row_pos in ('front','back')),
  slot        int  not null default 0,    -- grupo: 0..2 dentro da Row; inimigos: ordem
  name        text not null default '',
  player      text,
  photo_url   text,
  hp          int  not null default 0,
  hp_max      int  not null default 0,
  mp          int  not null default 0,
  mp_max      int  not null default 0,
  initiative  int,
  conditions  jsonb not null default '[]'::jsonb,  -- [{ "n": "Poison", "d": 2 }, { "n": "Auto-Life", "d": null }]
  hide_stats  boolean not null default false,       -- esconde os números (útil em inimigos)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists combatants_room_idx on public.combatants(room_code);

-- Histórico de rolagens de dados (todo mundo vê)
create table if not exists public.rolls (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null references public.rooms(code) on delete cascade,
  who         text not null,
  label       text,
  formula     text not null,
  detail      jsonb not null,
  total       int  not null,
  created_at  timestamptz not null default now()
);
create index if not exists rolls_room_idx on public.rolls(room_code, created_at desc);

-- updated_at automático
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists combatants_touch on public.combatants;
create trigger combatants_touch before update on public.combatants
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- Tempo real: o Supabase só transmite mudanças das tabelas desta publicação.
-- "replica identity full" faz o evento de DELETE trazer a linha inteira.
-- ---------------------------------------------------------------------
alter table public.rooms      replica identity full;
alter table public.combatants replica identity full;
alter table public.rolls      replica identity full;

do $$
begin
  begin alter publication supabase_realtime add table public.rooms;      exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.combatants; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.rolls;      exception when duplicate_object then null; end;
end $$;

-- ---------------------------------------------------------------------
-- Segurança (RLS). Vocês escolheram "qualquer um mexe em tudo", então as
-- regras liberam ler/escrever para quem tem a chave pública do site.
-- Quem não sabe o código da mesa não a encontra pela interface.
-- ---------------------------------------------------------------------
-- Projetos novos do Supabase não liberam sozinhos as tabelas criadas por SQL:
-- estas linhas deixam o usuário do site (papel "anon") usar as tabelas.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.rooms, public.combatants, public.rolls to anon, authenticated;

alter table public.rooms      enable row level security;
alter table public.combatants enable row level security;
alter table public.rolls      enable row level security;

drop policy if exists "rooms_all" on public.rooms;
create policy "rooms_all" on public.rooms for all using (true) with check (true);
drop policy if exists "combatants_all" on public.combatants;
create policy "combatants_all" on public.combatants for all using (true) with check (true);
drop policy if exists "rolls_all" on public.rolls;
create policy "rolls_all" on public.rolls for all using (true) with check (true);

-- ---------------------------------------------------------------------
-- Funções (rodam no servidor, de forma atômica)
-- ---------------------------------------------------------------------

-- Soma/subtrai HP e MP sem perder atualizações quando duas pessoas clicam
-- ao mesmo tempo (o cálculo é feito no banco, não no navegador).
create or replace function public.adjust_stats(p_id uuid, p_hp int default 0, p_mp int default 0)
returns public.combatants
language sql as $$
  update public.combatants set
    hp = greatest(0, case when hp_max > 0 then least(hp_max, hp + p_hp) else hp + p_hp end),
    mp = greatest(0, case when mp_max > 0 then least(mp_max, mp + p_mp) else mp + p_mp end)
  where id = p_id
  returning *;
$$;

-- Passa a vez para o próximo da iniciativa. Ao voltar para o primeiro,
-- começa uma nova Rodada e todas as condições perdem 1 de duração
-- (regra do livro: no início de cada Rodada). Duração null = não expira.
create or replace function public.next_turn(p_code text)
returns public.rooms
language plpgsql as $$
declare
  r     public.rooms;
  ids   uuid[];
  idx   int;
  total int;
begin
  select * into r from public.rooms where code = p_code for update;
  if not found then raise exception 'Mesa % não existe', p_code; end if;

  select array_agg(id order by initiative desc, side, row_pos, slot, created_at)
    into ids
    from public.combatants
   where room_code = p_code and initiative is not null;
  total := coalesce(array_length(ids, 1), 0);

  if total = 0 then
    update public.rooms set turn_id = null where code = p_code returning * into r;
    return r;
  end if;

  idx := array_position(ids, r.turn_id);

  if r.turn_id is null or (idx is null and r.round = 0) then
    -- começo do combate: Rodada 1, vez do primeiro
    update public.rooms set round = greatest(round, 1), turn_id = ids[1]
     where code = p_code returning * into r;
  elsif idx is null or idx >= total then
    -- fim da Rodada: nova Rodada e durações -1 (condição com 1 acaba)
    update public.combatants c set conditions = coalesce((
        select jsonb_agg(
                 case when e->>'d' is null then e
                      else jsonb_set(e, '{d}', to_jsonb((e->>'d')::int - 1)) end
                 order by ord)
          from jsonb_array_elements(c.conditions) with ordinality as t(e, ord)
         where e->>'d' is null or (e->>'d')::int > 1
      ), '[]'::jsonb)
     where c.room_code = p_code;
    update public.rooms set round = round + 1, turn_id = ids[1]
     where code = p_code returning * into r;
  else
    update public.rooms set turn_id = ids[idx + 1]
     where code = p_code returning * into r;
  end if;
  return r;
end $$;

-- Encerrar o combate: zera rodada/turno e as iniciativas
create or replace function public.end_combat(p_code text)
returns void
language sql as $$
  update public.rooms set round = 0, turn_id = null where code = p_code;
  update public.combatants set initiative = null where room_code = p_code;
$$;

grant execute on function public.adjust_stats(uuid, int, int) to anon, authenticated;
grant execute on function public.next_turn(text)               to anon, authenticated;
grant execute on function public.end_combat(text)              to anon, authenticated;

-- ---------------------------------------------------------------------
-- Armazenamento das fotos e cenários (bucket público "imagens")
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('imagens', 'imagens', true)
on conflict (id) do update set public = true;

drop policy if exists "imagens_ler"    on storage.objects;
drop policy if exists "imagens_enviar" on storage.objects;
create policy "imagens_ler"    on storage.objects for select using (bucket_id = 'imagens');
create policy "imagens_enviar" on storage.objects for insert with check (bucket_id = 'imagens');
