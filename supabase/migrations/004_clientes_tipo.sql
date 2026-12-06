-- 004_clientes_tipo.sql — Alinha clientes.tipo aos valores do painel
-- ============================================================================
-- Diagnóstico em 2026-12-06: em produção, clientes.tipo só aceitava 'PF'/'PJ'
-- (clientes_tipo_check), mas o formulário do painel envia
-- condominio/empresa/orgao_publico/outro. Todo salvamento de cliente era
-- rejeitado pela check. Esta migração troca a check pelos valores do painel
-- e converte os registros existentes: Condomínio Jardins Medical vira
-- 'condominio'; os demais 'PJ' viram 'empresa' e 'PF' vira 'outro'.
-- Reaplicável.
-- ============================================================================
begin;

alter table public.clientes drop constraint if exists clientes_tipo_check;

update public.clientes set tipo = case
  when nome = 'Condomínio Jardins Medical' then 'condominio'
  when tipo = 'PJ' then 'empresa'
  when tipo = 'PF' then 'outro'
  else tipo
end
where tipo in ('PF', 'PJ');

alter table public.clientes
  add constraint clientes_tipo_check
  check (tipo in ('condominio', 'empresa', 'orgao_publico', 'outro'));

commit;
