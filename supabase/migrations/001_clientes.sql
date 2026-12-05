-- 001_clientes.sql — Cadastro de clientes com CNPJ ou CPF (ADO v2.3.0)
-- ============================================================================
-- NÃO EXECUTADO. Aplicar primeiro em STAGING, com o backup JSON do painel
-- exportado antes (Configurações > Backup > Exportar JSON).
-- Ordem de aplicação: 1) este arquivo; 2) supabase/access-v22/access-policy.sql
-- (atualizado para incluir 'clientes' — a seção 5 deste arquivo aplica as
-- mesmas políticas, para que este arquivo sozinho já deixe a tabela protegida;
-- aplicar o access-policy.sql depois mantém os dois arquivos consistentes).
--
-- INCERTEZAS REGISTRADAS (05/12/2026, inspeção por leitura pública REST):
-- - A tabela public.clientes NÃO existe (PostgREST PGRST205: "Could not find the
--   table 'public.clientes' in the schema cache").
-- - Os tipos das colunas de public.obras NÃO puderam ser confirmados por leitura:
--   o papel anon não tem SELECT em obras (42501, "permission denied for table
--   obras") e o OpenAPI exposto (/rest/v1/) veio sem definições. Assume-se, com
--   base no código do painel: obras.id é uuid (diario_obra.sql referencia
--   public.obras(id) com obra_id uuid; tests/access-v22/policy-test.cjs cria
--   todas as tabelas com id uuid primary key) e obras.cliente_id NÃO existe
--   (nenhuma referência no código). O DDL abaixo usa `if not exists` e checagens
--   de existência, então é seguro mesmo que alguma premissa esteja errada —
--   mas conferir os tipos no SQL Editor antes de aplicar em produção.
-- - Os textos de cliente das 11 obras (exceto os dois conhecidos abaixo) só
--   existem no banco de produção. O passo 3 levanta os textos distintos antes
--   de criar os registros; nenhum documento foi inventado: clientes migrados
--   entram com documento NULL ("documento pendente") e o documento será
--   preenchido depois, um a um, no próprio painel.
--
-- Decisões aplicadas (Plano_Cadastro_Clientes_CNPJ.md, D7 alterada):
-- D1 documento só no cliente; D2 nome resolvido por lookup clienteDe() no painel;
-- D3 criar/editar/excluir só quem tem acesso a Configurações; D4 um cliente pode
-- ter várias obras (1:N); D5 o texto obras.cliente é mantido como fallback;
-- D6 migração automática por texto distinto, com revisão dos documentos;
-- D7 ALTERADA: v1 suporta CNPJ OU CPF (tipo_documento cnpj/cpf);
-- D8 importação JSON valida clientes (no painel).
-- ============================================================================
begin;

-- 1) Tabela de clientes -------------------------------------------------------
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (btrim(nome) <> ''),
  nome_fantasia text,
  tipo_documento text not null default 'cnpj'
    check (tipo_documento in ('cnpj', 'cpf')),
  -- Só dígitos; formatação (00.000.000/0000-00 ou 000.000.000-00) só na exibição.
  -- NULL permitido só para os registros migrados sem documento (D6).
  documento text,
  tipo text not null default 'condominio'
    check (tipo in ('condominio', 'empresa', 'orgao_publico', 'outro')),
  contato_nome text,
  contato_telefone text,
  contato_email text
    check (contato_email is null or contato_email ~ '^\S+@\S+\.\S+$'),
  endereco text,
  bairro text,
  cidade text,
  uf char(2),
  cep text,
  observacoes text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Unicidade do documento normalizado (só dígitos), quando preenchido.
-- Vários NULLs permitidos (clientes migrados sem documento).
create unique index if not exists clientes_documento_unique
  on public.clientes (documento) where documento is not null;

-- Formato: 14 dígitos se CNPJ, 11 dígitos se CPF. A validação completa dos
-- dígitos verificadores (algoritmo mod 11) fica no painel na v1; aqui fica a
-- barreira mínima de formato. Reaplicável: só cria a constraint se não existir.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clientes_documento_formato') then
    alter table public.clientes
      add constraint clientes_documento_formato
      check (documento is null
        or (tipo_documento = 'cnpj' and documento ~ '^[0-9]{14}$')
        or (tipo_documento = 'cpf' and documento ~ '^[0-9]{11}$'));
  end if;
end $$;

create index if not exists clientes_nome_idx on public.clientes (nome);
create index if not exists clientes_ativo_idx on public.clientes (ativo);

-- 2) A obra referencia o cliente (anulável; obrigatório no formulário) --------
alter table public.obras
  add column if not exists cliente_id uuid
  references public.clientes (id) on delete restrict;
create index if not exists obras_cliente_id_idx on public.obras (cliente_id);
-- A coluna texto obras.cliente NÃO é apagada nesta versão: ela passa a ser o
-- nome de exibição (snapshot) e o fallback quando cliente_id é nulo (D5).

-- 3) Migração dos clientes atuais (textos distintos de obras.cliente) ---------
-- Passo 3.1 — levantar antes de rodar (não executar às cegas):
--   select distinct cliente from public.obras order by cliente;
--   Contar quantos textos distintos existem e quantas obras cada um tem.
--   Normalização aplicada abaixo: trim + colapso de espaços duplos + comparação
--   sem diferenciar maiúsculas/minúsculas. Variantes que diferem só por acento
--   ("Condomínio" x "Condominio") NÃO são agrupadas automaticamente — revisar
--   manualmente os casos ambíguos antes de vincular (D6).
--
-- Passo 3.2 — cliente de referência (único documento conhecido com certeza).
--   CNPJ 48.211.040/0001-09 conferido pelo algoritmo (1º dígito: soma 99, resto 0,
--   dígito 0; 2º dígito: soma 112, resto 2, dígito 9).
insert into public.clientes (nome, tipo_documento, documento, tipo, cidade, uf)
  values ('Condomínio Jardins Medical', 'cnpj', '48211040000109', 'condominio',
          'João Pessoa', 'PB')
  on conflict (documento) where documento is not null do nothing;

-- Passo 3.3 — um registro por texto distinto, com documento NULL ("documento
--   pendente"). O cliente de referência acima já existe, então o texto
--   "Condomínio Jardins Medical" é ignorado aqui pela checagem por nome.
do $$
declare
  r record;
  v_nome text;
begin
  for r in
    select distinct btrim(regexp_replace(cliente, '\s+', ' ', 'g')) as nome
    from public.obras
    where cliente is not null and btrim(cliente) <> ''
  loop
    v_nome := r.nome;
    if not exists (
      select 1 from public.clientes
      where lower(btrim(nome)) = lower(v_nome)
    ) then
      insert into public.clientes (nome, tipo_documento, documento)
        values (v_nome, 'cnpj', null);
    end if;
  end loop;
end $$;

-- Passo 3.4 — vincular cada obra ao seu registro (só obras ainda sem cliente_id).
--   A vinculação do Condomínio Jardins Medical está incluída aqui (o texto
--   "Condomínio Jardins Medical" casa com o registro do passo 3.2, que já tem
--   o CNPJ), e a obra é a Jardins Medical - P09125 (contrato P-091/25).
update public.obras o
  set cliente_id = c.id
  from public.clientes c
  where o.cliente_id is null
    and o.cliente is not null and btrim(o.cliente) <> ''
    and lower(c.nome) = lower(btrim(regexp_replace(o.cliente, '\s+', ' ', 'g')));

-- Passo 3.5 — conferir (deve retornar 0 ao fim da migração, ou listar os casos
--   para revisão manual):
--   select count(*) from public.obras where cliente_id is null;
--   select id, nome, cliente from public.obras where cliente_id is null;
--   select id, nome, documento from public.clientes where documento is null;
--   -- "documento pendente": os clientes com documento NULL aparecem no painel
--   -- com esse selo e devem ter o documento preenchido depois, um a um.
--   -- NÃO inventar documentos.

-- 4) RLS: mesmo padrão das demais tabelas (access-policy.sql) -----------------
-- Espelha o laço ado_v22_* para a tabela clientes. Leitura para quem vê
-- qualquer módulo (o nome do cliente é exibido em todas as telas, resolvido por
-- lookup); escrita só com a aba Configurações (modules_for, ver
-- access-policy.sql). Exclusão direta pelo cliente continua bloqueada
-- (policy ado_v22_delete using(false)); excluir é só via Edge Function
-- ado-access -> ado_delete_records, e o FK on delete restrict impede excluir
-- cliente com obras vinculadas.
alter table public.clientes enable row level security;
revoke all on public.clientes from anon;
revoke truncate, references, trigger on public.clientes from public, anon, authenticated;
grant select, insert, update, delete on public.clientes to authenticated;
drop policy if exists ado_v22_authenticated on public.clientes;
drop policy if exists ado_v22_no_anon on public.clientes;
drop policy if exists ado_v22_read on public.clientes;
drop policy if exists ado_v22_insert on public.clientes;
drop policy if exists ado_v22_update on public.clientes;
drop policy if exists ado_v22_delete on public.clientes;
create policy ado_v22_authenticated on public.clientes for all to authenticated using (true) with check (true);
create policy ado_v22_no_anon on public.clientes as restrictive for all to anon using (false) with check (false);
create policy ado_v22_read on public.clientes as restrictive for select to authenticated using ((select ado_private.allowed_current('clientes', false)));
create policy ado_v22_insert on public.clientes as restrictive for insert to authenticated with check ((select ado_private.allowed_current('clientes', true)));
create policy ado_v22_update on public.clientes as restrictive for update to authenticated using ((select ado_private.allowed_current('clientes', true))) with check ((select ado_private.allowed_current('clientes', true)));
create policy ado_v22_delete on public.clientes as restrictive for delete to authenticated using (false);

commit;

-- 5) Depois de aplicar: -------------------------------------------------------
-- - Aplicar supabase/access-v22/access-policy.sql (atualizado, inclui
--   'clientes' no laço, em modules_for() e em ado_delete_records).
-- - Redeploy da Edge Function: supabase functions deploy ado-access
--   (a lista `tables` em supabase/functions/ado-access/index.ts inclui
--   'clientes'; sem o redeploy, excluir um cliente falha com
--   "Tabela não permitida").
-- - Conferir no painel (staging): Configurações > Clientes lista o Condomínio
--   Jardins Medical com o CNPJ; o Painel Geral da obra Jardins Medical - P09125
--   mostra nome + CNPJ; tentar excluir o cliente é bloqueado com a contagem
--   de obras vinculadas.
