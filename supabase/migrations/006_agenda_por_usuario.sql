-- Agenda por usuário + conexão Google individual (v2.6.0). Idempotente.
begin;
alter table public.agenda_eventos add column if not exists dono_id uuid;
alter table public.agenda_eventos add column if not exists dono_email text;
create index if not exists agenda_eventos_dono_idx on public.agenda_eventos(dono_id);
create unique index if not exists agenda_eventos_google_uidx on public.agenda_eventos(dono_id,google_event_id) where google_event_id is not null;
create table if not exists public.google_agenda_conexoes(
  user_id uuid primary key,
  email text,
  calendar_id text,
  calendar_nome text,
  conectado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.google_agenda_conexoes enable row level security;
revoke all on public.google_agenda_conexoes from public,anon;
grant select,insert,update,delete on public.google_agenda_conexoes to authenticated;
grant all on public.google_agenda_conexoes to service_role;
drop policy if exists google_conexoes_propria on public.google_agenda_conexoes;
create policy google_conexoes_propria on public.google_agenda_conexoes for all to authenticated
  using (user_id=auth.uid()) with check (user_id=auth.uid());
create table if not exists public.painel_config(
  chave text primary key,
  valor text,
  atualizado_em timestamptz not null default now()
);
alter table public.painel_config enable row level security;
revoke all on public.painel_config from public,anon;
grant select,insert,update,delete on public.painel_config to authenticated;
grant all on public.painel_config to service_role;
drop policy if exists painel_config_leitura on public.painel_config;
create policy painel_config_leitura on public.painel_config for select to authenticated using (true);
drop policy if exists painel_config_escrita_admin on public.painel_config;
create policy painel_config_escrita_admin on public.painel_config for all to authenticated
  using (exists(select 1 from public.painel_perfis p where p.id=auth.uid() and p.ativo=true and p.perfil in ('admin','administrador')))
  with check (exists(select 1 from public.painel_perfis p where p.id=auth.uid() and p.ativo=true and p.perfil in ('admin','administrador')));
commit;
