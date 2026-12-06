const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {PGlite}=require(process.env.ADO_TEST_PGLITE || '@electric-sql/pglite');
const db=new PGlite();
const ids={admin:'2855897f-fa4c-4765-ada3-fb0416439279',otherAdmin:'00000000-0000-4000-8000-000000000002',user:'00000000-0000-4000-8000-000000000003',visitor:'00000000-0000-4000-8000-000000000004',obra:'00000000-0000-4000-8000-000000000005',item:'00000000-0000-4000-8000-000000000006'};
const tables=['obras','colaboradores','centros_custo','itens_producao','lancamentos_instalacao','recebimentos','medicoes','medicao_itens','lancamentos_cc','pagamentos_producao','pagamentos_pagos','taxas_pagamento','pagamentos_historico','tipos_servico','agenda_eventos','custos_previsto','eap_tarefas','diario_obra','clientes'];
async function actor(role,id){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);await db.query("select set_config('request.jwt.claim.role',$1,false)",[role]);await db.exec('set role '+role);}
async function denied(sql,params=[]){let error;try{await db.query(sql,params);}catch(e){error=e;}assert.ok(error,'A operação deveria ser negada: '+sql);return error.message;}
(async()=>{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;grant usage on schema auth to anon,authenticated,service_role;create table auth.users(id uuid primary key,email text unique,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create table public.painel_perfis(id uuid primary key references auth.users(id),email text,nome text,perfil text not null default 'visitante',ativo boolean default true,abas text[] default '{}',atualizado_em timestamptz default now());`);
 for(const [key,email,role] of [['admin','ericksantos@porticoesquadrias.com.br','admin'],['otherAdmin','other@example.invalid','admin'],['user','user@example.invalid','usuario'],['visitor','visitor@example.invalid','visitante']]){
  await db.query('insert into auth.users(id,email) values($1,$2)',[ids[key],email]);
  await db.query('insert into painel_perfis(id,email,nome,perfil,abas) values($1,$2,$2,$3,$4)',[ids[key],email,role,role==='admin'?[]:['producao']]);
 }
 for(const table of tables){
  // Clientes v2.3.0: sem obra_id (o cliente não pertence a uma obra; é o contrário).
  const extra=(table==='obras'||table==='clientes')?'':',obra_id uuid references public.obras(id) on delete cascade';
  const fields=table==='eap_tarefas'?',pai_id uuid references public.eap_tarefas(id) on delete cascade,predecessora_id uuid references public.eap_tarefas(id) on delete set null':table==='lancamentos_cc'?',documento text':table==='clientes'?',nome text':'';
  await db.exec(`create table public.${table}(id uuid primary key${extra}${fields});alter table public.${table} enable row level security;create policy legacy_open on public.${table} for all to anon,authenticated using(true) with check(true);`);
 }
 for(const table of ['painel_dados','painel_nuvem','painel_registros','painel_arquivos'])await db.exec(`create table public.${table}(id uuid primary key);alter table public.${table} enable row level security;create policy legacy_open on public.${table} for all to anon,authenticated using(true) with check(true);`);
 await db.exec('alter table public.painel_perfis enable row level security;create policy old_profiles on public.painel_perfis for all to anon,authenticated using(true) with check(true);grant all on all tables in schema public to public,anon,authenticated,service_role;');
 await db.query('insert into obras(id) values($1)',[ids.obra]);await db.query('insert into itens_producao values($1,$2)',[ids.item,ids.obra]);
 // Clientes v2.3.0: obras.cliente_id com on delete restrict (001_clientes.sql).
 await db.exec(`alter table public.obras add column cliente_id uuid references public.clientes(id) on delete restrict;`);
 // Reproduz o trigger antigo que aceitava um perfil arbitrário informado no signup.
 await db.exec(`create function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$begin insert into public.painel_perfis(id,email,nome,perfil,ativo) values(new.id,new.email,new.email,coalesce(new.raw_user_meta_data->>'perfil','visitante'),true);return new;end$$;create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();`);
 const sql=fs.readFileSync(path.join(__dirname,'../../supabase/access-v22/access-policy.sql'),'utf8');await db.exec(sql);
 const bootstrap=(await db.query('select id,perfil,abas from painel_perfis order by id')).rows;
 assert.equal(bootstrap.filter(p=>p.perfil==='administrador'||p.perfil==='admin').length,1);
 assert.equal(bootstrap.find(p=>p.id===ids.admin).perfil,'administrador');
 for(const p of bootstrap.filter(p=>p.id!==ids.admin)){assert.equal(p.perfil,'visitante');assert.deepEqual(p.abas,[]);}
 // O administrador libera pessoas após revisar as permissões; uma reaplicação preserva isso.
 await db.query("update painel_perfis set perfil='usuario',abas=array['producao'] where id=$1",[ids.user]);
 await db.query("update painel_perfis set abas=array['producao'] where id=$1",[ids.visitor]);
 await db.exec(sql);
 assert.equal((await db.query('select perfil from painel_perfis where id=$1',[ids.user])).rows[0].perfil,'usuario');
 const signupAdmin='00000000-0000-4000-8000-000000000020';
 await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[signupAdmin,'signup@example.invalid',{perfil:'admin',ativo:true,abas:['config'],nome:'  Signup\n visitor  '}]);
 const signupProfile=(await db.query('select * from public.painel_perfis where id=$1',[signupAdmin])).rows[0];
 assert.equal(signupProfile.perfil,'visitante');assert.equal(signupProfile.ativo,false);assert.deepEqual(signupProfile.abas,[]);assert.equal(signupProfile.nome,'Signup visitor');
 const signupName='00000000-0000-4000-8000-000000000021';
 await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[signupName,'fallback@example.invalid',{perfil:'administrador',nome:{malicious:true},name:'N'.repeat(200)}]);
 const nameProfile=(await db.query('select * from public.painel_perfis where id=$1',[signupName])).rows[0];assert.equal(nameProfile.nome.length,120);assert.equal(nameProfile.perfil,'visitante');assert.equal(nameProfile.ativo,false);
 const signupEmail='00000000-0000-4000-8000-000000000022';
 await db.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[signupEmail,'email-fallback@example.invalid',{nome:123,name:[]}]);
 assert.equal((await db.query('select nome from public.painel_perfis where id=$1',[signupEmail])).rows[0].nome,'email-fallback@example.invalid');
 assert.equal((await db.query("select has_function_privilege('authenticated','public.handle_new_user()','EXECUTE') as allowed")).rows[0].allowed,false);
 assert.equal((await db.query("select has_function_privilege('anon','public.handle_new_user()','EXECUTE') as allowed")).rows[0].allowed,false);
 await actor('authenticated',signupAdmin);assert.equal((await db.query('select * from itens_producao')).rows.length,0);
 await denied('insert into itens_producao values($1,$2)',['00000000-0000-4000-8000-000000000040',ids.obra]);
 await actor('service_role');
 await denied('select public.ado_admin_create_profile($1,$2,$3,$4,$5)',[signupAdmin,signupEmail,'administrador','email-fallback@example.invalid','New']);
 await db.query('select public.ado_admin_create_profile($1,$2,$3,$4,$5)',[ids.admin,signupName,'usuario','fallback@example.invalid','Authorized']);
 await actor('postgres');const authorizedSignup=(await db.query('select * from public.painel_perfis where id=$1',[signupName])).rows[0];assert.equal(authorizedSignup.perfil,'usuario');assert.equal(authorizedSignup.ativo,true);
 await actor('anon');assert.equal((await db.query('select * from itens_producao')).rows.length,0);assert.equal((await db.query('select * from painel_perfis')).rows.length,0);
 await denied('insert into itens_producao values($1,$2)',['00000000-0000-4000-8000-000000000009',ids.obra]);await denied('truncate itens_producao');
 await actor('authenticated',ids.visitor);assert.equal((await db.query('select * from itens_producao')).rows.length,1);
 await denied('insert into itens_producao values($1,$2)',['00000000-0000-4000-8000-000000000009',ids.obra]);
 assert.equal((await db.query('update painel_perfis set perfil=\'administrador\' where id=$1 returning id',[ids.visitor])).rows.length,0);
 assert.equal((await db.query('delete from itens_producao returning id')).rows.length,0);
 await denied('select public.ado_delete_records($1,$2,$3,true)',[ids.visitor,'itens_producao',[ids.item]]);
 await actor('authenticated',ids.user);await db.query('insert into itens_producao values($1,$2)',['00000000-0000-4000-8000-000000000009',ids.obra]);
 // Clientes v2.3.0: leitura espelha obras (qualquer aba liberada lê); escrita só com 'config'.
 const clienteId='00000000-0000-4000-8000-000000000050',clienteComObra='00000000-0000-4000-8000-000000000051';
 await actor('authenticated',ids.visitor);assert.equal((await db.query('select * from clientes')).rows.length,0);
 await denied('insert into clientes(id,nome) values($1,$2)',[clienteId,'Visitante']);
 await actor('authenticated',ids.user);await denied('insert into clientes(id,nome) values($1,$2)',[clienteId,'Usuário sem config']);
 await actor('authenticated',ids.admin);await db.query('insert into clientes(id,nome) values($1,$2)',[clienteId,'Administrador']);
 assert.equal((await db.query('delete from clientes returning id')).rows.length,0); // exclusão direta negada
 await db.query('insert into clientes(id,nome) values($1,$2)',[clienteComObra,'Com obra']);
 await db.query('update obras set cliente_id=$1 where id=$2',[clienteComObra,ids.obra]);
 await actor('service_role');await denied('select public.ado_delete_records($1,$2,$3,false)',[ids.admin,'clientes',[clienteComObra]]); // FK on delete restrict
 const delCli=await db.query('select public.ado_delete_records($1,$2,$3,false) as count',[ids.admin,'clientes',[clienteId]]);assert.equal(delCli.rows[0].count,1);
 await db.query('update obras set cliente_id=null where id=$1',[ids.obra]);
 await actor('authenticated',ids.user);
 // Custos/Pagamento v2.4.0: taxas e histórico — escrita só com a aba 'pagamento'.
 await actor('authenticated',ids.visitor);await denied('insert into taxas_pagamento values($1,$2)',['00000000-0000-4000-8000-000000000060',ids.obra]);
 await actor('authenticated',ids.user);await denied('insert into taxas_pagamento values($1,$2)',['00000000-0000-4000-8000-000000000060',ids.obra]);
 await actor('authenticated',ids.admin);await db.query('insert into taxas_pagamento values($1,$2)',['00000000-0000-4000-8000-000000000060',ids.obra]);
 await actor('authenticated',ids.visitor);await denied('insert into pagamentos_historico values($1,$2)',['00000000-0000-4000-8000-000000000061',ids.obra]);
 await actor('authenticated',ids.admin);await db.query('insert into pagamentos_historico values($1,$2)',['00000000-0000-4000-8000-000000000061',ids.obra]);
 // Serviços v2.5.0: tipos_servico — escrita só com a aba 'pagamento'.
 await actor('authenticated',ids.visitor);await denied('insert into tipos_servico values($1,$2)',['00000000-0000-4000-8000-000000000062',ids.obra]);
 await actor('authenticated',ids.user);await denied('insert into tipos_servico values($1,$2)',['00000000-0000-4000-8000-000000000062',ids.obra]);
 await actor('authenticated',ids.admin);await db.query('insert into tipos_servico values($1,$2)',['00000000-0000-4000-8000-000000000062',ids.obra]);
 await actor('authenticated',ids.user); // volta ao ator que o trecho original assume
 await denied('select public.handle_new_user()');
 assert.equal((await db.query('select * from agenda_eventos')).rows.length,0);assert.equal((await db.query('select * from painel_perfis')).rows.length,1);
 await denied('insert into agenda_eventos values($1,$2)',['00000000-0000-4000-8000-000000000010',ids.obra]);
 await actor('service_role');await denied('select public.ado_delete_records($1,$2,$3,false)',[ids.user,'itens_producao',[ids.item]]);
 const result=await db.query('select public.ado_delete_records($1,$2,$3,true) as count',[ids.user,'itens_producao',[ids.item]]);assert.equal(result.rows[0].count,1);
 await denied('select public.ado_admin_update_user($1,$2,$3,$4,$5)',[ids.user,ids.visitor,'administrador',true,[]]);
 await denied('select public.ado_delete_records($1,$2,$3,true)',[ids.user,'obras',[ids.obra]]);
 await db.query('select public.ado_admin_update_user($1,$2,$3,$4,$5)',[ids.admin,ids.otherAdmin,'visitante',false,[]]);
 await denied('select public.ado_admin_update_user($1,$2,$3,$4,$5)',[ids.admin,ids.admin,'visitante',false,[]]);
 await actor('postgres');await db.exec(sql); // repeatability is required for rollout/retry.
 console.log('PostgreSQL isolado: metadata de signup não promove/ativa, nomes validados, trigger privado, anônimo bloqueado, visitante leitura, usuário edição, exclusão só endpoint/senha, abas no banco, perfis protegidos, último admin preservado e migração repetível.');
 await db.close();
})().catch(async e=>{console.error(e.message);try{await db.close();}catch{}process.exitCode=1;});
