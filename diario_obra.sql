-- ADO — Diário de Obra no Supabase (migração ADITIVA)
-- Executar UMA vez no SQL Editor do Supabase. Pode repetir sem problema.
-- Não altera, não apaga e não substitui nenhuma tabela existente.
-- O diário completo (turnos, TR, OI, observações e fotos) fica na coluna "dados" (jsonb),
-- no mesmo formato que o painel já usava no navegador.

create table if not exists public.diario_obra (
  id uuid primary key default gen_random_uuid(),
  obra_id uuid references public.obras(id) on delete cascade,
  numero text,
  data date,
  responsavel text,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz default now(),
  created_at timestamptz default now()
);
create index if not exists idx_diario_obra_obra_data on public.diario_obra(obra_id, data);

-- Mesmo padrão de acesso das demais tabelas do painel (agenda_eventos, pagamentos_producao)
grant select, insert, update, delete on public.diario_obra to anon, authenticated;
alter table public.diario_obra enable row level security;
drop policy if exists ado_acesso on public.diario_obra;
create policy ado_acesso on public.diario_obra for all to anon, authenticated using (true) with check (true);

-- Conferência: deve retornar a tabela com segurança ativa e 1 política
select c.relname as tabela, c.relrowsecurity as seguranca_por_linha_ativa,
  (select count(*) from pg_policies p where p.tablename = c.relname) as politicas
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname = 'diario_obra';
