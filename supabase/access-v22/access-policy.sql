-- ADO 2.2: ativar somente junto com o endpoint, o site e os novos EXEs.
-- Não apaga tabelas nem registros. A versão antiga sem login perde acesso.
-- Reaplicável: substitui somente políticas desta versão e preserva as demais.
begin;
create schema if not exists ado_private;
revoke all on schema ado_private from public;
grant usage on schema ado_private to authenticated, service_role;

create table if not exists public.ado_audit (
  id bigint generated always as identity primary key,
  actor_id uuid,
  actor_email text,
  action text not null,
  table_name text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ado_audit_created_at_idx on public.ado_audit(created_at desc);
alter table public.ado_audit enable row level security;
revoke all on public.ado_audit from public,anon,authenticated;
grant select on public.ado_audit to authenticated;
grant all on public.ado_audit to service_role;
grant usage,select on sequence public.ado_audit_id_seq to service_role;

create or replace function ado_private.role_for(p_user uuid)
returns text language sql stable security definer set search_path='' as $$
  select case when p.perfil in ('admin','administrador') then 'administrador' else p.perfil end
  from public.painel_perfis p where p.id=p_user and p.ativo=true
$$;
revoke all on function ado_private.role_for(uuid) from public,anon,authenticated;
grant execute on function ado_private.role_for(uuid) to service_role;

create or replace function ado_private.modules_for(p_table text,p_write boolean)
returns text[] language sql immutable set search_path='' as $$
select case p_table
 when 'obras' then case when p_write then array['config'] else array['dashboard','producao','liberacao','graficos','medicoes','recebimento','custos','pagamento','colaboradores','agenda','diarioObra','planoMestre','config'] end
 -- Clientes v2.3.0: leitura espelha obras (o nome do cliente é exibido em todas
 -- as telas, resolvido por lookup); escrita só com a aba Configurações.
 when 'clientes' then case when p_write then array['config'] else array['dashboard','producao','liberacao','graficos','medicoes','recebimento','custos','pagamento','colaboradores','agenda','diarioObra','planoMestre','config'] end
 when 'itens_producao' then case when p_write then array['producao','liberacao'] else array['dashboard','producao','liberacao','graficos','medicoes','pagamento'] end
 when 'lancamentos_instalacao' then case when p_write then array['producao','liberacao'] else array['dashboard','producao','liberacao','graficos','medicoes','pagamento'] end
 when 'colaboradores' then case when p_write then array['colaboradores','pagamento'] else array['colaboradores','pagamento','custos','diarioObra'] end
 when 'centros_custo' then case when p_write then array['custos'] else array['custos','pagamento','graficos'] end
 when 'lancamentos_cc' then case when p_write then array['custos','pagamento'] else array['custos','pagamento','graficos'] end
 when 'custos_previsto' then case when p_write then array['custos'] else array['custos','graficos'] end
 when 'recebimentos' then case when p_write then array['recebimento'] else array['recebimento','dashboard','graficos'] end
 when 'medicoes' then case when p_write then array['medicoes'] else array['medicoes','dashboard','graficos'] end
 when 'medicao_itens' then case when p_write then array['medicoes'] else array['medicoes','dashboard','graficos'] end
 when 'pagamentos_producao' then case when p_write then array['pagamento'] else array['pagamento','custos','graficos'] end
 when 'pagamentos_pagos' then case when p_write then array['pagamento'] else array['pagamento','graficos'] end
 when 'taxas_pagamento' then case when p_write then array['pagamento'] else array['pagamento','colaboradores','graficos'] end
 when 'pagamentos_historico' then case when p_write then array['pagamento'] else array['pagamento','custos','graficos'] end
 when 'tipos_servico' then array['pagamento']
 when 'agenda_eventos' then array['agenda']
 when 'google_agenda_conexoes' then array['agenda']
 when 'painel_config' then case when p_write then array['config'] else array['agenda','config'] end
 when 'diario_obra' then array['diarioObra']
 when 'eap_tarefas' then array['planoMestre']
 else array[]::text[] end
$$;
revoke all on function ado_private.modules_for(text,boolean) from public;

create or replace function ado_private.allowed(p_table text,p_write boolean,p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.painel_perfis p where p.id=p_user and p.ativo=true
   and (p.perfil in ('admin','administrador') or
     (p.perfil in ('visitante','usuario') and (not p_write or p.perfil='usuario')
      and coalesce(p.abas,array[]::text[]) && ado_private.modules_for(p_table,p_write))))
$$;
revoke all on function ado_private.allowed(text,boolean,uuid) from public,anon,authenticated;
grant execute on function ado_private.allowed(text,boolean,uuid) to service_role;

-- Clientes podem consultar somente a própria autorização.
create or replace function ado_private.allowed_current(p_table text,p_write boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select ado_private.allowed(p_table,p_write,auth.uid())
$$;
revoke all on function ado_private.allowed_current(text,boolean) from public,anon;
grant execute on function ado_private.allowed_current(text,boolean) to authenticated,service_role;

create or replace function ado_private.is_admin()
returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(ado_private.role_for(auth.uid())='administrador',false)
$$;
revoke all on function ado_private.is_admin() from public,anon;
grant execute on function ado_private.is_admin() to authenticated,service_role;

create or replace function public.ado_access_context()
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'email',p.email,'nome',p.nome,'perfil',
 case when p.perfil in ('admin','administrador') then 'administrador' else p.perfil end,
 'ativo',p.ativo,'abas',coalesce(p.abas,array[]::text[]),'security_version',2)
 from public.painel_perfis p where p.id=auth.uid()
$$;
revoke all on function public.ado_access_context() from public,anon;
grant execute on function public.ado_access_context() to authenticated;

-- O trigger Auth existente nunca pode confiar em raw_user_meta_data para dar acesso.
-- O administrador ativa a conta somente pelo RPC autorizado, após a criação Auth.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path='' as $$
declare safe_name text; begin
 if jsonb_typeof(new.raw_user_meta_data->'nome')='string' then
  safe_name:=nullif(btrim(new.raw_user_meta_data->>'nome'),'');
 end if;
 if safe_name is null and jsonb_typeof(new.raw_user_meta_data->'name')='string' then
  safe_name:=nullif(btrim(new.raw_user_meta_data->>'name'),'');
 end if;
 safe_name:=left(regexp_replace(coalesce(safe_name,new.email,'Novo usuário'),'[[:cntrl:]]','','g'),120);
 if nullif(btrim(safe_name),'') is null then safe_name:='Novo usuário';end if;
 insert into public.painel_perfis(id,email,nome,perfil,ativo,abas)
 values(new.id,new.email,safe_name,'visitante',false,array[]::text[])
 on conflict(id) do nothing;
 return new;
end $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;

-- Políticas restritivas fecham as políticas permissivas antigas sem removê-las.
do $$ declare t text; begin
 foreach t in array array['obras','clientes','colaboradores','centros_custo','itens_producao','lancamentos_instalacao','recebimentos','medicoes','medicao_itens','lancamentos_cc','pagamentos_producao','pagamentos_pagos','taxas_pagamento','pagamentos_historico','tipos_servico','agenda_eventos','custos_previsto','eap_tarefas','diario_obra'] loop
  if to_regclass('public.'||t) is null then raise exception 'Tabela necessária ausente: %',t; end if;
  execute format('alter table public.%I enable row level security',t);
  -- RLS não protege TRUNCATE e ele nunca faz parte do acesso do cliente.
  execute format('revoke all on public.%I from anon',t);
  execute format('revoke truncate, references, trigger on public.%I from public,anon,authenticated',t);
  execute format('grant select, insert, update, delete on public.%I to authenticated',t);
  execute format('drop policy if exists ado_v22_authenticated on public.%I',t);
  execute format('drop policy if exists ado_v22_no_anon on public.%I',t);
  execute format('drop policy if exists ado_v22_read on public.%I',t);
  execute format('drop policy if exists ado_v22_insert on public.%I',t);
  execute format('drop policy if exists ado_v22_update on public.%I',t);
  execute format('drop policy if exists ado_v22_delete on public.%I',t);
  -- Uma política permissiva é necessária mesmo quando a instalação não tem a antiga.
  execute format('create policy ado_v22_authenticated on public.%I for all to authenticated using(true) with check(true)',t);
  execute format('create policy ado_v22_no_anon on public.%I as restrictive for all to anon using(false) with check(false)',t);
  execute format('create policy ado_v22_read on public.%I as restrictive for select to authenticated using ((select ado_private.allowed_current(%L,false)))',t,t);
  execute format('create policy ado_v22_insert on public.%I as restrictive for insert to authenticated with check ((select ado_private.allowed_current(%L,true)))',t,t);
  execute format('create policy ado_v22_update on public.%I as restrictive for update to authenticated using ((select ado_private.allowed_current(%L,true))) with check ((select ado_private.allowed_current(%L,true)))',t,t,t);
  -- Exclusão somente pelo endpoint, que verifica senha e executa uma transação.
  execute format('create policy ado_v22_delete on public.%I as restrictive for delete to authenticated using(false)',t);
 end loop;
end $$;

-- Perfis não podem ser promovidos por requisições diretas, mesmo pelo próprio usuário.
alter table public.painel_perfis enable row level security;
revoke all on public.painel_perfis from anon,authenticated;
revoke truncate,references,trigger on public.painel_perfis from public,anon,authenticated;
grant select on public.painel_perfis to authenticated;
grant all on public.painel_perfis to service_role;
drop policy if exists ado_v22_profile_authenticated on public.painel_perfis;
drop policy if exists ado_v22_profile_no_anon on public.painel_perfis;
drop policy if exists ado_v22_profile_read on public.painel_perfis;
drop policy if exists ado_v22_profile_insert on public.painel_perfis;
drop policy if exists ado_v22_profile_update on public.painel_perfis;
drop policy if exists ado_v22_profile_delete on public.painel_perfis;
create policy ado_v22_profile_authenticated on public.painel_perfis for select to authenticated using(true);
create policy ado_v22_profile_no_anon on public.painel_perfis as restrictive for all to anon using(false) with check(false);
create policy ado_v22_profile_read on public.painel_perfis as restrictive for select to authenticated using(id=auth.uid());
create policy ado_v22_profile_insert on public.painel_perfis as restrictive for insert to authenticated with check(false);
create policy ado_v22_profile_update on public.painel_perfis as restrictive for update to authenticated using(false) with check(false);
create policy ado_v22_profile_delete on public.painel_perfis as restrictive for delete to authenticated using(false);

-- Fluxos legados em coleções JSON só permanecem disponíveis ao administrador.
do $$ declare t text; begin
 foreach t in array array['painel_dados','painel_nuvem','painel_registros','painel_arquivos'] loop
  if to_regclass('public.'||t) is not null then
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from anon',t);
   execute format('revoke truncate, references, trigger on public.%I from public,anon,authenticated',t);
   execute format('grant select, insert, update, delete on public.%I to authenticated',t);
   execute format('drop policy if exists ado_v22_legacy_authenticated on public.%I',t);
   execute format('drop policy if exists ado_v22_legacy_no_anon on public.%I',t);
   execute format('drop policy if exists ado_v22_legacy_admin on public.%I',t);
   execute format('create policy ado_v22_legacy_authenticated on public.%I for all to authenticated using(true) with check(true)',t);
   execute format('create policy ado_v22_legacy_no_anon on public.%I as restrictive for all to anon using(false) with check(false)',t);
   execute format('create policy ado_v22_legacy_admin on public.%I as restrictive for all to authenticated using ((select ado_private.is_admin())) with check ((select ado_private.is_admin()))',t);
  end if;
 end loop;
end $$;

create or replace function public.ado_admin_update_user(p_actor uuid,p_id uuid,p_role text,p_active boolean,p_tabs text[])
returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(228822);
 if ado_private.role_for(p_actor) is distinct from 'administrador' then raise exception 'Administrador necessário';end if;
 if p_role is null or p_role not in ('visitante','usuario','administrador') or p_active is null then raise exception 'Perfil inválido';end if;
 if cardinality(p_tabs)>13 or array_position(p_tabs,null) is not null or exists(select 1 from unnest(p_tabs) t where t <> all(array['dashboard','producao','liberacao','graficos','medicoes','recebimento','custos','pagamento','colaboradores','agenda','diarioObra','planoMestre','config'])) then raise exception 'Aba inválida';end if;
 if (p_role<>'administrador' or not p_active) and ado_private.role_for(p_id)='administrador'
 and not exists(select 1 from public.painel_perfis where id<>p_id and ativo and perfil in ('admin','administrador')) then raise exception 'O último administrador ativo não pode ser bloqueado ou rebaixado';end if;
 update public.painel_perfis set perfil=p_role,ativo=p_active,abas=coalesce(p_tabs,array[]::text[]),atualizado_em=now() where id=p_id;
 if not found then raise exception 'Usuário não encontrado';end if;
 insert into public.ado_audit(actor_id,actor_email,action,details) select p_actor,email,'Permissões atualizadas',jsonb_build_object('user_id',p_id,'role',p_role,'active',p_active) from public.painel_perfis where id=p_actor;
end $$;
revoke all on function public.ado_admin_update_user(uuid,uuid,text,boolean,text[]) from public,anon,authenticated;
grant execute on function public.ado_admin_update_user(uuid,uuid,text,boolean,text[]) to service_role;

-- Remove o RPC antigo; deixá-lo seria um caminho sem a prova de senha.
drop function if exists public.ado_delete_records(uuid,text,uuid[]);
create or replace function public.ado_delete_records(p_actor uuid,p_table text,p_ids uuid[],p_password_verified boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare affected integer; expected integer; v_current_role text; dependent record; begin
 -- Mesmo bloqueio de ado_admin_update_user: um rebaixamento não dispensa a senha.
 perform pg_advisory_xact_lock(228822);
 v_current_role:=ado_private.role_for(p_actor);
 if v_current_role is distinct from 'administrador' and (v_current_role is distinct from 'usuario' or p_password_verified is distinct from true) then raise exception 'Confirme a senha da sua conta para excluir';end if;
 if p_table is null or p_table<>all(array['obras','clientes','colaboradores','centros_custo','itens_producao','lancamentos_instalacao','recebimentos','medicoes','medicao_itens','lancamentos_cc','pagamentos_producao','pagamentos_pagos','taxas_pagamento','pagamentos_historico','tipos_servico','agenda_eventos','custos_previsto','eap_tarefas','diario_obra']) then raise exception 'Tabela não permitida';end if;
 if not ado_private.allowed(p_table,true,p_actor) then raise exception 'Sem permissão para excluir';end if;
 if cardinality(p_ids) is null or cardinality(p_ids)<1 or cardinality(p_ids)>500 or array_position(p_ids,null) is not null then raise exception 'Selecione entre 1 e 500 registros';end if;
 -- Uma chave estrangeira pode excluir/alterar dados de outras abas sem passar pelo RLS.
 -- Usuários precisam de edição em todas as tabelas potencialmente afetadas; admin é pleno.
 if v_current_role='usuario' then
  for dependent in
   with recursive dependencies(relid,path) as (
    select to_regclass('public.'||p_table)::oid,array[to_regclass('public.'||p_table)]::oid[]
    union all
    select fk.conrelid,dependencies.path||fk.conrelid
    from dependencies join pg_catalog.pg_constraint fk on fk.confrelid=dependencies.relid
    where fk.contype='f' and fk.confdeltype in ('c','n','d') and not(fk.conrelid=any(dependencies.path))
   )
   select distinct ns.nspname,rel.relname from dependencies
   join pg_catalog.pg_class rel on rel.oid=dependencies.relid
   join pg_catalog.pg_namespace ns on ns.oid=rel.relnamespace
   where dependencies.relid<>to_regclass('public.'||p_table)
  loop
   if dependent.nspname<>'public' or not ado_private.allowed(dependent.relname,true,p_actor) then
    raise exception 'Esta exclusão afeta dados de outras abas. Peça acesso de edição às abas relacionadas ou solicite a um administrador';
   end if;
  end loop;
 end if;
 select count(distinct x) into expected from unnest(p_ids) x;
 if p_table='eap_tarefas' then
  -- Bloqueia também inserções/edições que poderiam criar subitens após a conferência.
  lock table public.eap_tarefas in share row exclusive mode;
  if exists(select 1 from public.eap_tarefas where pai_id=any(p_ids) and not(id=any(p_ids))) then raise exception 'Inclua todos os subitens antes de excluir uma fase';end if;
  update public.eap_tarefas set predecessora_id=null where predecessora_id=any(p_ids);
 end if;
 if p_table='pagamentos_producao' then delete from public.lancamentos_cc where documento like 'PGPROD:%' and split_part(documento,':',2)=any(p_ids::text[]);end if;
 execute format('delete from public.%I where id=any($1)',p_table) using p_ids;
 get diagnostics affected=row_count;
 if affected<>expected then raise exception 'Um registro não existe mais; atualize a lista antes de excluir';end if;
 insert into public.ado_audit(actor_id,actor_email,action,table_name,details)
 select p_actor,email,'Registros excluídos',p_table,jsonb_build_object('count',affected,'ids',p_ids) from public.painel_perfis where id=p_actor;
 return affected;
end $$;
revoke all on function public.ado_delete_records(uuid,text,uuid[],boolean) from public,anon,authenticated;
grant execute on function public.ado_delete_records(uuid,text,uuid[],boolean) to service_role;

-- Leituras administrativas são autorizadas na transação, sem reutilizar perfil antigo do endpoint.
create or replace function public.ado_admin_list_users(p_actor uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 perform pg_advisory_xact_lock_shared(228822);
 if ado_private.role_for(p_actor) is distinct from 'administrador' then raise exception 'Administrador necessário';end if;
 select coalesce(jsonb_agg(to_jsonb(p) order by p.nome,p.email),'[]'::jsonb) into result
 from (select id,email,nome,perfil,ativo,abas from public.painel_perfis) p;
 return result;
end $$;
revoke all on function public.ado_admin_list_users(uuid) from public,anon,authenticated;
grant execute on function public.ado_admin_list_users(uuid) to service_role;

create or replace function public.ado_admin_history(p_actor uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 perform pg_advisory_xact_lock_shared(228822);
 if ado_private.role_for(p_actor) is distinct from 'administrador' then raise exception 'Administrador necessário';end if;
 select coalesce(jsonb_agg(to_jsonb(e) order by e.created_at desc,e.id desc),'[]'::jsonb) into result
 from (select id,actor_email,action,table_name,details,created_at from public.ado_audit order by created_at desc,id desc limit 100) e;
 return result;
end $$;
revoke all on function public.ado_admin_history(uuid) from public,anon,authenticated;
grant execute on function public.ado_admin_history(uuid) to service_role;

-- Auth cria a conta fora da transação; o perfil só recebe acesso após esta conferência.
create or replace function public.ado_admin_create_profile(p_actor uuid,p_id uuid,p_role text,p_email text,p_name text)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(228822);
 if ado_private.role_for(p_actor) is distinct from 'administrador' then raise exception 'Administrador necessário';end if;
 if p_role is null or p_role not in ('visitante','usuario','administrador') or p_id is null or p_id=p_actor then raise exception 'Perfil inválido';end if;
 if p_email is null or p_name is null or length(btrim(p_name)) not between 1 and 120 then raise exception 'Dados inválidos';end if;
 if not exists(select 1 from auth.users where id=p_id and lower(email)=lower(p_email)) then raise exception 'Conta Auth inválida';end if;
 insert into public.painel_perfis(id,email,nome,perfil,ativo,abas)
 values(p_id,lower(btrim(p_email)),btrim(p_name),p_role,true,array[]::text[])
 on conflict(id) do update set email=excluded.email,nome=excluded.nome,perfil=excluded.perfil,ativo=true,abas=array[]::text[],atualizado_em=now();
 insert into public.ado_audit(actor_id,actor_email,action,details)
 select p_actor,email,'Usuário criado',jsonb_build_object('user_id',p_id,'role',p_role) from public.painel_perfis where id=p_actor;
end $$;
revoke all on function public.ado_admin_create_profile(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.ado_admin_create_profile(uuid,uuid,text,text,text) to service_role;

-- Nenhuma senha é criada ou alterada. Usa a conta Auth existente indicada pelo usuário.
do $$ declare admin_id uuid; begin
 -- A reaplicação não reativa uma conta que outro administrador tenha bloqueado depois.
 if exists(select 1 from public.ado_audit where action='Controle de acesso ativado') then return;end if;
 select id into admin_id from auth.users where lower(email)=lower('ericksantos@porticoesquadrias.com.br');
 if admin_id is null then raise exception 'A conta do primeiro administrador precisa existir no Supabase Auth';end if;
 -- Decisão do responsável: somente Erick administra na primeira ativação.
 -- Guarda os acessos anteriores para revisão; não altera contas Auth nem senhas.
 insert into public.ado_audit(actor_id,actor_email,action,details)
 select admin_id,'ericksantos@porticoesquadrias.com.br','Perfis legados enviados para revisão',
 jsonb_build_object('profiles',coalesce(jsonb_agg(jsonb_build_object('id',id,'perfil',perfil,'ativo',ativo,'abas',abas)),'[]'::jsonb))
 from public.painel_perfis where id<>admin_id;
 update public.painel_perfis set perfil='visitante',abas=array[]::text[],atualizado_em=now() where id<>admin_id;
 insert into public.painel_perfis(id,email,nome,perfil,ativo,abas)
 values(admin_id,'ericksantos@porticoesquadrias.com.br','Erick Santos','administrador',true,array[]::text[])
 on conflict(id) do update set perfil='administrador',ativo=true,atualizado_em=now();
 insert into public.ado_audit(actor_id,actor_email,action) values(admin_id,'ericksantos@porticoesquadrias.com.br','Controle de acesso ativado');
end $$;
commit;
