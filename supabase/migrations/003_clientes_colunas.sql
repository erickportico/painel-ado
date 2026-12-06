-- 003_clientes_colunas.sql — Alinha public.clientes ao formulário do painel
-- ============================================================================
-- Diagnóstico em 2026-12-06: a tabela de produção tinha apenas id, nome,
-- documento, tipo, email, telefone, endereco, cidade, uf, cep, observacoes,
-- ativo, created_at e updated_at. O painel (v2.3.0+) envia também
-- nome_fantasia, tipo_documento, contato_nome, contato_telefone,
-- contato_email, bairro, criado_em e atualizado_em; sem essas colunas,
-- qualquer salvamento de cliente falhava. Esta migração adiciona as colunas
-- faltantes sem remover as existentes e copia email/telefone/created_at/
-- updated_at para os nomes usados pelo painel. Reaplicável (if not exists).
-- ============================================================================
begin;

alter table public.clientes
  add column if not exists nome_fantasia text,
  add column if not exists tipo_documento text not null default 'cnpj',
  add column if not exists contato_nome text,
  add column if not exists contato_telefone text,
  add column if not exists contato_email text,
  add column if not exists bairro text,
  add column if not exists criado_em timestamptz not null default now(),
  add column if not exists atualizado_em timestamptz not null default now();

update public.clientes set
  contato_email = coalesce(contato_email, nullif(btrim(email), '')),
  contato_telefone = coalesce(contato_telefone, nullif(btrim(telefone), '')),
  criado_em = coalesce(created_at, criado_em),
  atualizado_em = coalesce(updated_at, atualizado_em);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clientes_tipo_documento_check') then
    alter table public.clientes
      add constraint clientes_tipo_documento_check
      check (tipo_documento in ('cnpj', 'cpf'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'clientes_contato_email_check') then
    alter table public.clientes
      add constraint clientes_contato_email_check
      check (contato_email is null or contato_email ~ '^\S+@\S+\.\S+$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'clientes_documento_formato') then
    alter table public.clientes
      add constraint clientes_documento_formato
      check (documento is null
        or (tipo_documento = 'cnpj' and documento ~ '^[0-9]{14}$')
        or (tipo_documento = 'cpf' and documento ~ '^[0-9]{11}$'));
  end if;
end $$;

create unique index if not exists clientes_documento_unique
  on public.clientes (documento) where documento is not null;

commit;
