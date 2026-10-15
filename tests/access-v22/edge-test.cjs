const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync(require('node:path').join(__dirname,'../../supabase/functions/ado-access/index.ts'),'utf8').replace(/^import .*;\r?\n/,'const createClient = mockCreateClient;\n'),{mode:'transform'});
const actor='00000000-0000-4000-8000-000000000001',record='00000000-0000-4000-8000-000000000002';
let state,handler,checks=0;
function reset(overrides={}){state={role:'administrador',active:true,activation:true,calls:[],rpcError:null,...overrides};}
const admin={auth:{getUser:async token=>({data:{user:token==='valid'?{id:actor,email:'actor@example.invalid'}:null},error:token==='valid'?null:{message:'invalid'}}),admin:{
 createUser:async payload=>{state.calls.push(['create',payload]);return {data:{user:{id:record}},error:null}},
 deleteUser:async id=>{state.calls.push(['cleanup',id]);return {error:state.cleanupError?{message:'cleanup failed'}:null}}
}},from(table){return {select(){return this},eq(){return this},limit:async()=>({data:state.activation?[{id:1}]:[],error:state.activationError?{message:'missing table'}:null}),single:async()=>({data:{id:actor,email:'actor@example.invalid',perfil:state.role,ativo:state.active,abas:['producao']},error:null}),upsert:async payload=>{state.calls.push(['pending',payload]);return {error:null}}}},rpc:async(name,args)=>{state.calls.push(['rpc',name,args]);return {data:name==='ado_delete_records'?1:[],error:state.rpcError?{message:'Sem permissão'}:null}}};
vm.runInNewContext(source,{Request,Response,TextDecoder,Uint8Array,console,mockCreateClient:(_url,key)=>key==='secret'?admin:{auth:{signInWithPassword:async payload=>{state.calls.push(['password',payload]);return {data:{user:{id:state.wrongAccount?record:actor}},error:state.badPassword?{message:'bad'}:null}},signOut:async()=>({error:state.signoutError?{message:'failed'}:null})}},Deno:{env:{get:name=>({SUPABASE_URL:'https://example.invalid',SUPABASE_SERVICE_ROLE_KEY:'secret',SUPABASE_ANON_KEY:'public'}[name])},serve:fn=>handler=fn}});
async function run(name,body,status,overrides={},authorization='Bearer valid'){
 reset(overrides);const res=await handler(new Request('https://example.invalid/functions/v1/ado-access',{method:'POST',headers:{authorization,'content-type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body)}));
 assert.equal(res.status,status,name);checks++;return await res.json();
}
(async()=>{
 await run('sem token',{action:'users'},401,{},'');
 await run('token inválido',{action:'users'},401,{},'Bearer invalid');
 const create={action:'create_user',email:'new@example.invalid',name:'Example',role:'usuario',password:'synthetic-12-chars'};
 await run('migração ausente impede criação Auth',create,503,{activation:false});assert.equal(state.calls.length,0);
 await run('erro de ativação impede criação Auth',create,503,{activationError:true});assert.equal(state.calls.length,0);
 await run('conta inativa',{action:'users'},403,{active:false});
 const del={action:'delete',table:'itens_producao',ids:[record]};
 await run('visitante não exclui',del,403,{role:'visitante'});assert.equal(state.calls.length,0);
 await run('usuário sem senha não exclui',{...del,passwordVerified:true},403,{role:'usuario'});assert.equal(state.calls.length,0);
 await run('senha incorreta',{...del,password:'synthetic-password'},403,{role:'usuario',badPassword:true});
 await run('senha pertence a outra conta',{...del,password:'synthetic-password'},403,{role:'usuario',wrongAccount:true});
 await run('sessão temporária não encerra',{...del,password:'synthetic-password'},503,{role:'usuario',signoutError:true});
 await run('usuário confirma própria senha',{...del,password:'synthetic-password'},200,{role:'usuario'});
 assert.equal(state.calls[0][1].email,'actor@example.invalid');assert.equal(state.calls.find(c=>c[0]==='rpc')[2].p_password_verified,true);
 await run('administrador sem reautenticação',del,200);assert.equal(state.calls.length,1);assert.equal(state.calls[0][2].p_password_verified,false);
 await run('RPC revalida perfil atual',del,400,{rpcError:true});
 await run('abas inválidas',{action:'update_user',id:record,role:'usuario',active:true,tabs:['forged']},400);
 await run('limite de corpo',' '.repeat(33000),413);
 await run('criação autorizada',create,200);assert.equal(state.calls[1][1].perfil,'visitante');assert.equal(state.calls[1][1].ativo,false);assert.equal(state.calls[2][1],'ado_admin_create_profile');
 await run('falha de autorização desfaz Auth',create,400,{rpcError:true});assert.equal(state.calls.at(-1)[0],'cleanup');
 await run('limpeza falhou informa administrador',create,503,{rpcError:true,cleanupError:true});
 console.log(`Endpoint: ${checks} cenários isolados passaram, incluindo bloqueio antes da ativação e confirmação da própria conta.`);
})().catch(e=>{console.error(e);process.exitCode=1});
