-- 002_custos_pagamento.sql — Centro de Custos / Pagamento de Produção (ADO v2.4.0)
-- ============================================================================
-- NÃO EXECUTADO. Aplicar primeiro em STAGING, com o backup JSON do painel
-- exportado antes (Configurações > Backup > Exportar JSON).
-- ORDEM DE PUBLICAÇÃO (lição da v2.3.0): aplicar ESTA migração no Supabase
-- ANTES de publicar o código v2.4.0 no GitHub/Vercel.
-- Ordem de aplicação: 1) este arquivo; 2) supabase/access-v22/access-policy.sql
-- (atualizado para incluir 'taxas_pagamento' e 'pagamentos_historico' — a
-- seção 4 deste arquivo aplica as mesmas políticas, para que este arquivo
-- sozinho já deixe as tabelas protegidas; aplicar o access-policy.sql depois
-- mantém os dois arquivos consistentes).
-- 3) Redeploy da Edge Function: supabase functions deploy ado-access
-- (a lista `tables` inclui as duas tabelas novas; sem o redeploy, excluir
-- uma taxa ou uma baixa falha com "Tabela não permitida").
--
-- O painel v2.4.0 tolera a ausência das tabelas novas (elas são OPT no
-- carregamento): se o deploy for antes da migração, o painel abre e as telas
-- novas caem para os valores padrão (taxa 6/4; histórico vazio; pago lido de
-- pagamentos_pagos). Mas sem a migração, salvar taxa ou baixa falha.
--
-- Decisões aplicadas (Plano_Melhorias_Centro_Custos_Pagamento.md, D4 alterada):
-- D1 taxa varia por colaborador/obra/tipologia, fallback 6/4; D2 divisão com
-- peso opcional, padrão 1, resto para o maior peso; D3 lançamento oculto NÃO
-- vai para o Centro de Custos; D4 (ALTERADA) m² divergente BLOQUEIA, não só
-- avisa; D5 vencido calculado por data_vencimento passada; D6 "Custo por dia"
-- por dia com lançamento; D7 pagamento parcelado / por obra, cada baixa com
-- obra opcional e data própria; D8 edição manual de lançamento gerado
-- bloqueada para valor/data.
--
-- Repetível: IF NOT EXISTS / ON CONFLICT DO NOTHING / NOT EXISTS na migração
-- de dados. Nenhum dado é apagado: pagamentos_pagos é preservado (o painel
-- lê o histórico quando existir e cai para pagamentos_pagos quando não
-- existir) e a categoria em texto livre é preservada nos lançamentos antigos.

begin;

-- 3.4 — levantamento somente-leitura ANTES da migração final (executar
-- separadamente no SQL Editor para conferir os números; não altera nada):
--   select 'lancamentos_cc sem centro' as q, count(*) from public.lancamentos_cc where centro_custo_id is null;
--   select 'lancamentos_cc com categoria texto' as q, count(*) from public.lancamentos_cc where categoria is not null and categoria <> '';
--   select categoria, count(*) from public.lancamentos_cc where centro_custo_id is null group by 1 order by 2 desc;
--   select 'previsto com categoria texto' as q, count(*) from public.custos_previsto where centro_custo_id is null and categoria is not null;
--   select 'pagamentos_producao ocultos' as q, count(*) from public.pagamentos_producao where oculto = true;
--   select 'pagamentos_pagos com valor' as q, count(*) from public.pagamentos_pagos where valor_pago > 0;
--   select colaborador_id, mes, sum(valor_pago) as total from public.pagamentos_pagos group by 1, 2 order by 3 desc limit 20;

-- 1) M1/M2/M3 — colunas novas em lancamentos_cc.
--    centro_custo_id: um lançamento tem um só centro de custo (a categoria em
--    texto livre deixa de ser chave de agrupamento).
--    data_vencimento + status: status Lançado/A pagar/Pago; "Vencido" é
--    calculado no painel pela data de vencimento passada, nunca gravado.
--    documento: documento/NF do lançamento. origem: 'manual' ou
--    'pagamento_producao' (gerado pelo Pagamento; valor/data só mudam lá — D8).
--    competencia: mês de competência (AAAA-MM) do lançamento.
alter table public.lancamentos_cc add column if not exists centro_custo_id uuid references public.centros_custo(id);
alter table public.lancamentos_cc add column if not exists data_vencimento date;
alter table public.lancamentos_cc add column if not exists documento text;
alter table public.lancamentos_cc add column if not exists origem text default 'manual';
alter table public.lancamentos_cc add column if not exists competencia text;
alter table public.lancamentos_cc add column if not exists status text default 'Lançado';

-- 2) M1/M6 — custos_previsto aponta para o centro de custo; a categoria em
--    texto fica só como compatibilidade com o previsto antigo.
alter table public.custos_previsto add column if not exists centro_custo_id uuid references public.centros_custo(id);
update public.custos_previsto p set centro_custo_id = c.id
from public.centros_custo c
where p.centro_custo_id is null and p.categoria is not null and c.nome = p.categoria;
-- Lançamentos antigos sem centro NÃO são reclassificados automaticamente:
-- a correspondência por nome de categoria antiga pode ser ambígua. Eles
-- aparecem como "Sem centro de custo" até serem reclassificados no painel.

-- 3) M9 — taxas de pagamento por colaborador (obra/tipologia opcionais;
--    NULL = todas). A taxa mais específica vence; sem taxa vigente, o painel
--    usa o padrão R$ 6,00 (profissional) / R$ 4,00 (ajudante) por m².
create table if not exists public.taxas_pagamento (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.colaboradores(id) on delete cascade,
  obra_id uuid references public.obras(id) on delete cascade,
  tipologia text,
  taxa_prof numeric(12,2) not null default 6,
  taxa_ajud numeric(12,2) not null default 4,
  vigencia_inicio date,
  vigencia_fim date,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
-- Uma só taxa ativa por (colaborador, obra, tipologia). O painel (taxaPre)
-- valida o mesmo antes de salvar; o índice protege contra corrida.
create unique index if not exists taxas_pagamento_unica_ativa
  on public.taxas_pagamento (colaborador_id, coalesce(obra_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(tipologia, ''))
  where ativo;

-- 4) M12 — histórico de pagamentos: uma linha por baixa/estorno, por
--    colaborador e mês. Estorno é uma baixa de valor negativo apontando para
--    a baixa original (estorno_de). Substitui o valor único sobrescrito de
--    pagamentos_pagos (que é preservado — ver passo 6).
create table if not exists public.pagamentos_historico (
  id uuid primary key default gen_random_uuid(),
  colaborador_id uuid not null references public.colaboradores(id) on delete cascade,
  obra_id uuid references public.obras(id) on delete set null,
  mes text not null check (mes ~ '^\d{4}-\d{2}$'),
  valor numeric(12,2) not null,
  data_pagamento date not null,
  forma_pagamento text not null default 'outro',
  documento text,
  observacoes text,
  estorno_de uuid references public.pagamentos_historico(id),
  criado_em timestamptz not null default now()
);
create index if not exists pagamentos_historico_colab_mes_idx
  on public.pagamentos_historico (colaborador_id, mes);

-- 5) M10/M11 — pesos e conferência de m² no lançamento de produção.
--    pesos_profissionais / pesos_ajudantes: {"<colaborador_id>": peso}; vazio
--    = peso 1 para todos (divisão igual). m2_conferido: true quando o m²
--    lançado bateu com o instalado no mês (D4: divergência bloqueia).
alter table public.pagamentos_producao add column if not exists pesos_profissionais jsonb not null default '{}'::jsonb;
alter table public.pagamentos_producao add column if not exists pesos_ajudantes jsonb not null default '{}'::jsonb;
alter table public.pagamentos_producao add column if not exists m2_conferido boolean;

-- 6) M12 — migrar o pago antigo (pagamentos_pagos, um valor por
--    colaborador×mês) para o histórico, como uma única baixa por
--    colaborador×mês, datada no último dia do mês. Não apaga pagamentos_pagos.
insert into public.pagamentos_historico (colaborador_id, mes, valor, data_pagamento, forma_pagamento, documento, observacoes)
select p.colaborador_id, p.mes, p.valor_pago,
       (date_trunc('month', (p.mes || '-01')::date) + interval '1 month - 1 day')::date,
       'outro', 'Migração v2.4.0 (pagamentos_pagos)', 'Baixa migrada do total pago antigo'
from public.pagamentos_pagos p
where p.valor_pago > 0
  and not exists (select 1 from public.pagamentos_historico h
                  where h.colaborador_id = p.colaborador_id and h.mes = p.mes
                    and h.documento = 'Migração v2.4.0 (pagamentos_pagos)');

-- 7) M9 — seed das taxas atuais (6/4) por colaborador, como taxa genérica
--    vigente. Sem o seed o painel usa o mesmo padrão 6/4 por fallback; o seed
--    só deixa a taxa visível e editável na tela de Colaboradores.
insert into public.taxas_pagamento (colaborador_id, taxa_prof, taxa_ajud)
select id, 6, 4 from public.colaboradores where ativo is not false
on conflict do nothing;

-- 8) RLS: mesmo padrão das demais tabelas (access-policy.sql) -----------------
-- Espelha o laço ado_v22_* para as duas tabelas novas. Leitura/escrita só com
-- a aba 'pagamento' (modules_for, ver access-policy.sql). Exclusão direta pelo
-- cliente continua bloqueada (policy ado_v22_delete using(false)); excluir é
-- só via Edge Function ado-access -> ado_delete_records.
do $$ declare t text; begin
 foreach t in array array['taxas_pagamento','pagamentos_historico'] loop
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

-- 9) Depois de aplicar: -------------------------------------------------------
-- - Aplicar supabase/access-v22/access-policy.sql (atualizado, inclui as duas
--   tabelas no laço, em modules_for() e em ado_delete_records).
-- - Redeploy da Edge Function: supabase functions deploy ado-access.
-- - Conferir no painel (staging): Colaboradores > Taxas de pagamento lista
--   uma taxa 6/4 por colaborador; Pagamento de Produção > resumo do mês mostra
--   o mesmo pago de antes (o histórico migrado); Centro de Custos > Despesas
--   mostra Documento e Status; clicar numa fatia do gráfico filtra a lista.
