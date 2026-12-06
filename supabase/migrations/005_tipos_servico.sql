-- 005_tipos_servico.sql — Tipos de serviço no Pagamento de Produção (ADO v2.5.0)
-- ============================================================================
-- ORDEM DE PUBLICAÇÃO (lição da v2.3.0): aplicar ESTA migração no Supabase
-- ANTES de publicar o código v2.5.0 no GitHub/Vercel.
-- Ordem de aplicação: 1) este arquivo; 2) supabase/access-v22/access-policy.sql
-- (atualizado para incluir 'tipos_servico' em modules_for, no laço RLS e em
-- ado_delete_records — a seção 4 deste arquivo aplica as mesmas políticas,
-- para que este arquivo sozinho já deixe a tabela protegida; aplicar o
-- access-policy.sql depois mantém os dois arquivos consistentes).
-- 3) Redeploy da Edge Function: supabase functions deploy ado-access
-- (a lista `tables` inclui 'tipos_servico'; sem o redeploy, excluir um tipo
-- de serviço falha com "Tabela não permitida").
--
-- O painel v2.5.0 tolera a ausência da tabela (ela é OPT no carregamento):
-- se o deploy for antes da migração, o painel abre, a aba Serviços fica vazia
-- e o lançamento segue sem tipo de serviço. Mas sem a migração, salvar
-- serviço ou lançamento com tipo_servico_id/percentuais falha.
--
-- Repetível/idempotente: IF NOT EXISTS em tabela/colunas/índices, seed só
-- insere o que ainda não existe pelo nome. Nenhum dado é apagado nem
-- alterado: lançamentos antigos ficam com tipo_servico_id/percentuais NULL
-- (cálculo legado por taxa separada, intacto).

begin;

-- 1) Tabela de tipos de serviço: taxas (R$/m²), equipe padrão
--    (montadores/ajudantes) e proporção de valor profissional/ajudante.
create table if not exists public.tipos_servico (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  taxa_prof numeric(12,2) not null default 6 check (taxa_prof >= 0),
  taxa_ajud numeric(12,2) not null default 4 check (taxa_ajud >= 0),
  montadores_padrao integer not null default 2 check (montadores_padrao >= 0),
  ajudantes_padrao integer not null default 1 check (ajudantes_padrao >= 0),
  percentual_prof numeric(5,2) check (percentual_prof is null or (percentual_prof >= 0 and percentual_prof <= 100)),
  percentual_ajud numeric(5,2) check (percentual_ajud is null or (percentual_ajud >= 0 and percentual_ajud <= 100)),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint tipos_servico_percentuais_soma_100
    check (percentual_prof is null or percentual_ajud is null
           or percentual_prof + percentual_ajud = 100)
);
-- Um serviço por nome (sem diferenciar caixa): o seed abaixo depende disso
-- para não duplicar em reaplicações, e o painel (servicoPre) valida o mesmo.
create unique index if not exists tipos_servico_nome_unico
  on public.tipos_servico (lower(nome));

-- 2) Colunas novas no lançamento de produção: serviço escolhido, proporção
--    aplicada naquele lançamento e quantidades da equipe. NULL = lançamento
--    legado (cálculo por taxa separada, sem proporção).
alter table public.pagamentos_producao
  add column if not exists tipo_servico_id uuid references public.tipos_servico(id) on delete set null;
alter table public.pagamentos_producao
  add column if not exists percentual_prof numeric(5,2)
  check (percentual_prof is null or (percentual_prof >= 0 and percentual_prof <= 100));
alter table public.pagamentos_producao
  add column if not exists percentual_ajud numeric(5,2)
  check (percentual_ajud is null or (percentual_ajud >= 0 and percentual_ajud <= 100));
alter table public.pagamentos_producao
  add column if not exists montadores_qtd integer
  check (montadores_qtd is null or montadores_qtd >= 0);
alter table public.pagamentos_producao
  add column if not exists ajudantes_qtd integer
  check (ajudantes_qtd is null or ajudantes_qtd >= 0);
-- Soma 100 quando os dois percentuais estão presentes (o painel valida o
-- mesmo em validaPercentuais antes de salvar). Constraint adicionada à parte
-- porque ADD COLUMN IF NOT EXISTS não aceita constraint de tabela.
do $$ begin
  if not exists (select 1 from pg_constraint
                 where conname = 'pagamentos_producao_percentuais_soma_100'
                   and conrelid = 'public.pagamentos_producao'::regclass) then
    alter table public.pagamentos_producao
      add constraint pagamentos_producao_percentuais_soma_100
      check (percentual_prof is null or percentual_ajud is null
             or percentual_prof + percentual_ajud = 100);
  end if;
end $$;

-- 3) Seed dos serviços iniciais (taxas 6/4, equipe 2 montadores/1 ajudante,
--    proporção 60/40). Só insere o que ainda não existe pelo nome; valores
--    já editados no painel NÃO são sobrescritos em reaplicações.
insert into public.tipos_servico
  (nome, taxa_prof, taxa_ajud, montadores_padrao, ajudantes_padrao, percentual_prof, percentual_ajud, ativo)
select v.nome, 6, 4, 2, 1, 60, 40, true
from (values
  ('Pele de Vidro'),
  ('Guarda Corpo Vidro'),
  ('Guarda Corpo em Tubo'),
  ('Esquadrias Convencionais'),
  ('Entre Vão')
) as v(nome)
where not exists (
  select 1 from public.tipos_servico t where lower(t.nome) = lower(v.nome)
);

-- 4) RLS: mesmo padrão das demais tabelas (access-policy.sql) -----------------
-- Espelha o laço ado_v22_* para a tabela nova. Leitura/escrita só com a aba
-- 'pagamento' (modules_for, ver access-policy.sql). Exclusão direta pelo
-- cliente continua bloqueada (policy ado_v22_delete using(false)); excluir é
-- só via Edge Function ado-access -> ado_delete_records.
do $$ declare t text; begin
 foreach t in array array['tipos_servico'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon',t);
  execute format('revoke truncate, references, trigger on public.%I from public,anon,authenticated',t);
  execute format('grant select, insert, update, delete on public.%I to authenticated',t);
  execute format('drop policy if exists ado_v22_authenticated on public.%I',t);
  execute format('drop policy if exists ado_v22_no_anon on public.%I',t);
  execute format('drop policy if exists ado_v22_read on public.%I',t);
  execute format('drop policy if exists ado_v22_insert on public.%I',t);
  execute format('drop policy if exists ado_v22_update on public.%I',t);
  execute format('drop policy if exists ado_v22_delete on public.%I',t);
  execute format('create policy ado_v22_authenticated on public.%I for all to authenticated using (true) with check (true)',t);
  execute format('create policy ado_v22_no_anon on public.%I as restrictive for all to anon using (false) with check (false)',t);
  execute format('create policy ado_v22_read on public.%I as restrictive for select to authenticated using ((select ado_private.allowed_current(%L,false)))',t,t);
  execute format('create policy ado_v22_insert on public.%I as restrictive for insert to authenticated with check ((select ado_private.allowed_current(%L,true)))',t,t);
  execute format('create policy ado_v22_update on public.%I as restrictive for update to authenticated using ((select ado_private.allowed_current(%L,true))) with check ((select ado_private.allowed_current(%L,true)))',t,t,t);
  execute format('create policy ado_v22_delete on public.%I as restrictive for delete to authenticated using (false)',t);
 end loop;
end $$;

commit;

-- 5) Depois de aplicar: -------------------------------------------------------
-- - Aplicar supabase/access-v22/access-policy.sql (atualizado, inclui
--   'tipos_servico' no laço, em modules_for() e em ado_delete_records).
-- - Redeploy da Edge Function: supabase functions deploy ado-access.
-- - Conferir no painel: Pagamento de Produção > Serviços lista os 5 serviços
--   (Pele de Vidro, Guarda Corpo Vidro, Guarda Corpo em Tubo, Esquadrias
--   Convencionais, Entre Vão) com taxas 6/4, equipe 2/1 e proporção 60/40;
--   novo lançamento lista só profissionais na lista de Profissionais e só
--   ajudantes na de Ajudantes; escolher um serviço preenche taxas,
--   percentuais e quantidades da equipe.
