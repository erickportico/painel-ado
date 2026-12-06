/* Auth uses Supabase; browser permissions are presentation, RLS is enforcement. */
window.ADOAccess = (() => {
  const modules = {dashboard:'Painel Geral',producao:'Produção e Instalação',liberacao:'Avanço de Liberação',graficos:'Gráficos e Relatórios',medicoes:'Boletim de Medição',recebimento:'Recebimento de Materiais',custos:'Centro de Custos',pagamento:'Pagamento de Produção',colaboradores:'Colaboradores',agenda:'Agenda de Obras',diarioObra:'Diário de Obra',planoMestre:'Plano Mestre da Obra',config:'Configurações'};
  const historyTables={obras:'Obras',clientes:'Clientes',colaboradores:'Colaboradores',centros_custo:'Centros de custo',itens_producao:'Itens de produção',lancamentos_instalacao:'Instalações',recebimentos:'Recebimentos',medicoes:'Medições',medicao_itens:'Itens da medição',lancamentos_cc:'Lançamentos de custos',pagamentos_producao:'Pagamentos de produção',pagamentos_pagos:'Valores pagos',taxas_pagamento:'Taxas de pagamento',pagamentos_historico:'Histórico de pagamentos',tipos_servico:'Tipos de serviço',agenda_eventos:'Agenda de Obras',diario_obra:'Diário de Obra',eap_tarefas:'Plano Mestre da Obra'};
  const historyActions={delete:'Registros excluídos',update:'Registro atualizado',insert:'Registro criado',create_user:'Usuário criado',update_user:'Permissões atualizadas',login:'Entrada no painel','Registros excluídos':'Registros excluídos','Permissões atualizadas':'Permissões atualizadas','Usuário criado':'Usuário criado'};
  /* Clientes v2.3.0: leitura espelha obras (o nome do cliente é exibido em todas as telas, resolvido por lookup via clienteDe()); escrita só com a aba Configurações. */
  const reads = {obras:Object.keys(modules),clientes:Object.keys(modules),itens_producao:['dashboard','producao','liberacao','graficos','medicoes','pagamento'],lancamentos_instalacao:['dashboard','producao','liberacao','graficos','medicoes','pagamento'],colaboradores:['colaboradores','pagamento','custos','diarioObra'],centros_custo:['custos','pagamento','graficos'],lancamentos_cc:['custos','pagamento','graficos'],custos_previsto:['custos','graficos'],recebimentos:['recebimento','dashboard','graficos'],medicoes:['medicoes','dashboard','graficos'],medicao_itens:['medicoes','dashboard','graficos'],pagamentos_producao:['pagamento','custos','graficos'],pagamentos_pagos:['pagamento','graficos'],taxas_pagamento:['pagamento','colaboradores','graficos'],pagamentos_historico:['pagamento','custos','graficos'],tipos_servico:['pagamento'],agenda_eventos:['agenda'],google_agenda_conexoes:['agenda'],painel_config:['agenda','config'],diario_obra:['diarioObra'],eap_tarefas:['planoMestre']};
  const writes = {obras:['config'],clientes:['config'],itens_producao:['producao','liberacao'],lancamentos_instalacao:['producao','liberacao'],colaboradores:['colaboradores','pagamento'],centros_custo:['custos'],lancamentos_cc:['custos','pagamento'],custos_previsto:['custos'],recebimentos:['recebimento'],medicoes:['medicoes'],medicao_itens:['medicoes'],pagamentos_producao:['pagamento'],pagamentos_pagos:['pagamento'],taxas_pagamento:['pagamento'],pagamentos_historico:['pagamento'],tipos_servico:['pagamento'],agenda_eventos:['agenda'],google_agenda_conexoes:['agenda'],painel_config:['config'],diario_obra:['diarioObra'],eap_tarefas:['planoMestre']};
  const readActions = new Set(['indRefresh','collapse','menu','csv','cols','print','pgprint','ccsub','ccdim','ccclear','pgsub','pgmes','pgclear','agvis','agmes','medselect','medprev','mednext','pmScaleSet','pmToggle','pmExpandAll','pmCollapseAll','pmDetails','pmToday','pmView','pmExport','pmPrintTasks','pmPrintGantt','diaryList','diaryNewView','diaryLoad','diaryPrint','diaryPdf','diaryExport','weatherFetch','googleCalendarExport','googleCalendarHelp','exp','lclose','diaryCloseCamera']);
  let user = null, profile = null, settingsUntil = 0, selection = new Map(), currentScope = '', adminTab='users', openedAdmin=false;
  const role = () => ['admin','administrador'].includes(profile?.perfil)?'administrador':profile?.perfil;
  const isAdmin = () => role()==='administrador';
  const ready = () => Boolean(user && profile?.ativo && ['administrador','usuario','visitante'].includes(role()));
  // Indicadores reutiliza apenas os módulos que a conta já pode consultar.
  const canView = tab => ready() && (isAdmin() || (tab==='indicadores' ? (profile.abas||[]).some(key=>key!=='config'&&Object.hasOwn(modules,key)) : (profile.abas||[]).includes(tab)));
  const hasAny = allowed => ready() && (isAdmin() || (allowed||[]).some(canView));
  const canRead = t => hasAny(reads[t]);
  const canWrite = t => ready() && role()!=='visitante' && hasAny(writes[t]);
  function assertWrite(t){if(!canWrite(t))throw new Error('Seu perfil não permite alterar esses dados.');}
  function clearData(){if(typeof S!=='undefined'){for(const t of T)S.db[t]=[];S.diaryRemote=[];S.diaryDraft=null;}selection.clear();settingsUntil=0;}
  function showLogin(message=''){
    document.getElementById('shell').hidden=true;
    let el=document.getElementById('authScreen');
    if(!el){el=document.createElement('section');el.id='authScreen';el.className='auth-screen';document.body.append(el);}
    el.innerHTML=`<div class="auth-panel"><img class="auth-brand" src="ado-logo-main.png" alt="ADO Acompanhamento de Obra"><form class="auth-form" id="authForm"><h1>Bem-vindo ao ADO</h1><p>Acesse sua conta para acompanhar as obras e continuar seu trabalho.</p><label for="authEmail">E-mail</label><input id="authEmail" type="email" autocomplete="username" required placeholder="seu.email@empresa.com.br"><label for="authPassword">Senha</label><div class="auth-password"><input id="authPassword" type="password" autocomplete="current-password" required placeholder="Digite sua senha"><button type="button" id="authToggle" aria-label="Mostrar senha">Mostrar</button></div><button class="auth-login" type="submit" id="authSubmit">Entrar no painel</button><p class="auth-progress" id="authProgressWrap" role="status" aria-live="polite"><span id="authProgress"></span><span class="auth-progress-bar"><i id="authProgressBar"></i></span></p><p class="auth-error" id="authError" role="alert">${esc(message)}</p><p style="font-size:13px;margin:8px 0 0">Precisa de acesso? Solicite uma conta ao administrador.</p></form><div class="auth-footer">ADO • Acompanhamento de Obra<br>O acesso respeita o perfil e as permissões da sua conta.</div></div><div class="auth-photo" role="img" aria-label="Obra de um edifício moderno ao pôr do sol"><div class="auth-caption"><strong>Cada etapa da obra, no mesmo lugar.</strong><span>Planejamento, produção e acompanhamento.</span></div></div>`;
    document.getElementById('authToggle').onclick=()=>{const p=document.getElementById('authPassword'),b=document.getElementById('authToggle');p.type=p.type==='password'?'text':'password';b.textContent=p.type==='password'?'Mostrar':'Ocultar';b.setAttribute('aria-label',p.type==='password'?'Mostrar senha':'Ocultar senha');};
    document.getElementById('authForm').onsubmit=async e=>{e.preventDefault();const b=document.getElementById('authSubmit'),passwordField=document.getElementById('authPassword'),errorField=document.getElementById('authError');b.disabled=true;b.textContent='Entrando…';if(typeof setAuthProgress==='function')setAuthProgress(0,0,'Verificando acesso…');errorField.textContent='';try{await signIn(document.getElementById('authEmail').value.trim(),passwordField.value);}catch(err){errorField.textContent=err.message;}finally{passwordField.value='';b.disabled=false;b.textContent='Entrar no painel';if(typeof setAuthProgress==='function')setAuthProgress(0,0,'');}};
  }
  async function context(){const {data,error}=await sb.rpc('ado_access_context');if(error||data?.security_version!==2)throw new Error('O controle de acesso ainda não foi ativado no Supabase. Solicite a configuração ao administrador.');profile=data;if(!ready()||(!isAdmin()&&!Object.keys(modules).some(canView)))throw new Error('Sua conta está sem acesso ativo ou sem abas liberadas. Solicite liberação ao administrador.');}
  async function enter(){if(typeof setAuthProgress==='function')setAuthProgress(0,0,'Verificando acesso…');await context();clearData();S.tab=canView(S.tab)?S.tab:(Object.keys(modules).find(canView)||'dashboard');await loadAll();document.getElementById('authScreen')?.remove();document.getElementById('shell').hidden=false;render();}
  async function start(){if(!sb){showLogin('Conexão do painel não configurada. Entre em contato com o administrador.');return;}sb.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){user=null;profile=null;clearData();closeModal();showLogin();}});user=null;profile=null;clearData();try{const {data}=await sb.auth.getSession();if(data?.session?.user){user=data.session.user;await enter();return;}}catch{}showLogin();}
  async function signIn(email,password){const {data,error}=await sb.auth.signInWithPassword({email,password});if(error)throw new Error('Não foi possível entrar. Verifique seu e-mail e senha.');user=data.user;await enter();}
  async function logout(){await sb.auth.signOut();user=null;profile=null;clearData();closeModal();showLogin();}
  async function invoke(action,payload={}){const {data,error}=await sb.functions.invoke('ado-access',{body:{action,...payload}});if(error||data?.error){let message=data?.error;const response=error?.context;if(!message&&response&&typeof response.clone==='function'){try{const detail=await response.clone().json();if(typeof detail.error==='string')message=detail.error;}catch{}}throw new Error(message||'Não foi possível comunicar com o controle de acesso. Verifique a conexão e tente novamente.');}return data;}
  function passwordDialog(title,description,onSubmit){return new Promise((resolve,reject)=>{
    openModal(title,`<p>${esc(description)}</p><div class="access-password-field"><label for="accessPassword">Sua senha</label><input id="accessPassword" type="password" autocomplete="current-password"></div><p id="accessPasswordError" class="auth-error" role="alert"></p>`,null);
    const button=document.getElementById('ms');button.style.display='';button.textContent='Confirmar';let settled=false;
    document.addEventListener('ado:modalclosed',()=>{if(!settled){settled=true;resolve(false);}button.textContent='Salvar';document.getElementById('mc').onclick=closeModal;},{once:true});
    const close=()=>{if(!settled){settled=true;resolve(false);}button.textContent='Salvar';document.getElementById('mc').onclick=closeModal;closeModal();};
    document.getElementById('mc').onclick=close;
    button.onclick=async()=>{const field=document.getElementById('accessPassword');button.disabled=true;try{await onSubmit(field.value);field.value='';settled=true;button.textContent='Salvar';document.getElementById('mc').onclick=closeModal;closeModal();resolve(true);}catch(e){field.value='';document.getElementById('accessPasswordError').textContent=e.message;}finally{button.disabled=false;}};
    document.getElementById('accessPassword').focus();
  });}
  async function navigate(tab){if(!canView(tab))throw new Error('Essa aba não foi liberada para sua conta.');if(tab==='config'&&!isAdmin()&&Date.now()>settingsUntil){const ok=await passwordDialog('Acessar Configurações','Confirme a senha da sua conta para abrir as configurações.',async password=>{await invoke('reauth',{password});settingsUntil=Date.now()+5*60*1000;});if(!ok)return false;}selection.clear();return true;}
  async function guard(action,id,b){
    if(!ready())throw new Error('Entre na sua conta para continuar.');
    if(action==='tab')return navigate(id);
    if(action==='sub'){if(!await navigate('liberacao'))return false;}
    if(action==='saveCfg')throw new Error('A conexão é nativa e está bloqueada nesta versão.');
    if(readActions.has(action)||['tab','sub','accessAdmin','accessLogout','bulkDelete'].includes(action))return true;
    const table=b?.dataset.t;if(table){assertWrite(table);return true;}
    if(role()==='visitante')throw new Error('Visitantes podem visualizar, mas não editar ou excluir.');
    if(!canView(S.tab))throw new Error('Acesso não permitido.');
    return true;
  }
  async function remove(table,ids,{confirm=true}={}){
    assertWrite(table);ids=[...new Set(ids)];if(!ids.length)return false;
    /* Clientes v2.3.0 — rede de segurança: excluir cliente com obras vinculadas é
       bloqueado aqui também, para qualquer caminho que chame remove() direto
       (exclusão em massa, Diário, Plano Mestre). O FK on delete restrict no
       banco é a última barreira; a interface avisa antes, com a contagem. */
    if(table==='clientes'&&typeof S!=='undefined'&&Array.isArray(S.db?.obras)){
      for(const id of ids){
        const n=S.db.obras.filter(o=>o.cliente_id===id).length;
        if(n){const c=(S.db.clientes||[]).find(x=>x.id===id);throw new Error(`O cliente "${c?.nome||id}" tem ${n} obra(s) vinculada(s) e não pode ser excluído. Transfira as obras para outro cliente ou exclua as obras primeiro.`);}
      }
    }
    const message=`Excluir ${ids.length} registro(s)? Essa ação não pode ser desfeita pelo painel.`;
    if(confirm&&!window.confirm(message))return false;
    let result;
    if(isAdmin())result=await invoke('delete',{table,ids});
    else {const ok=await passwordDialog('Confirmar exclusão',`Confirme sua senha para excluir ${ids.length} registro(s) selecionado(s).`,async password=>{result=await invoke('delete',{table,ids,password});});if(!ok)return false;}
    selection.clear();await loadAll();render();return true;
  }
  function refreshSelection(){
    const boxes=[...document.querySelectorAll('.bulk-mark input')];
    for(const box of boxes)box.checked=selection.get(box.dataset.table)?.has(box.dataset.id)||false;
    const count=[...selection.values()].reduce((sum,ids)=>sum+ids.size,0);
    const counter=document.getElementById('bulkCount');if(counter)counter.textContent=count+' selecionado(s)';
    const remove=document.querySelector('[data-a="bulkDelete"]');if(remove)remove.disabled=!count;
    const all=document.getElementById('bulkSelectAll'),checked=boxes.filter(box=>box.checked).length;
    if(all){all.checked=boxes.length>0&&checked===boxes.length;all.indeterminate=checked>0&&checked<boxes.length;}
  }
  function decorate(){
    const scope=S.tab+'|'+S.obra;if(scope!==currentScope){selection.clear();currentScope=scope;}
    for(const node of document.querySelectorAll('[data-a="tab"]'))node.hidden=!canView(node.dataset.id);
    for(const node of document.querySelectorAll('#view [data-a],.panel-header [data-a]')){
      const action=node.dataset.a;
      if(['newObra','editObra'].includes(action))node.hidden=!canWrite('obras');
      else if(node.dataset.t&&['new','edit','del'].includes(action))node.hidden=!canWrite(node.dataset.t);
      else if(role()==='visitante'&&!readActions.has(action)&&!['tab','accessLogout'].includes(action)){if(action==='pmEdit'){node.dataset.a='pmView';}else node.hidden=true;}
    }
    if(role()==='visitante')for(const input of document.querySelectorAll('#view input,#view textarea'))if(!['q','pmSearch'].includes(input.id)&&!input.hasAttribute('data-med-search')&&!input.hasAttribute('data-pgf')&&!input.hasAttribute('data-ccf'))input.disabled=true;
    if(!canWrite('eap_tarefas'))document.querySelectorAll('[data-pm-drag-id]').forEach(n=>n.draggable=false);
    let session=document.getElementById('accessSession');if(!session){session=document.createElement('div');session.id='accessSession';session.className='access-profile';document.querySelector('.drawer-bottom').prepend(session);}
    session.innerHTML=`<span>${esc(profile.nome||user.email)}</span><br><span>${esc(role())}</span> <button class="mini sec2" data-a="accessLogout">Sair</button>`;
    const controls=[...document.querySelectorAll('#view [data-a="del"],#view [data-a="pmDelete"],#view [data-a="diaryDelete"]')].filter(n=>!n.hidden);
    for(const control of controls){const table=control.dataset.t||(control.dataset.a==='pmDelete'?'eap_tarefas':'diario_obra'),id=control.dataset.id;if(!canWrite(table)||!id)continue;const label=document.createElement('label');label.className='bulk-mark';const input=document.createElement('input');input.type='checkbox';input.dataset.table=table;input.dataset.id=id;input.setAttribute('aria-label','Selecionar registro para exclusão');input.checked=selection.get(table)?.has(id)||false;input.onchange=()=>{let selected=selection.get(table);if(!selected){selected=new Set();selection.set(table,selected);}input.checked?selected.add(id):selected.delete(id);refreshSelection();};label.append(input);control.after(label);}
    if(controls.length){const bar=document.createElement('div');bar.className='bulk-bar';let count=0;selection.forEach(ids=>count+=ids.size);const selectable=controls.filter(c=>canWrite(c.dataset.t||(c.dataset.a==='pmDelete'?'eap_tarefas':'diario_obra')));const selectedVisible=selectable.filter(c=>selection.get(c.dataset.t||(c.dataset.a==='pmDelete'?'eap_tarefas':'diario_obra'))?.has(c.dataset.id)).length;const allSelected=selectable.length>0&&selectedVisible===selectable.length;bar.innerHTML=`<label><input type="checkbox" id="bulkSelectAll" ${allSelected?'checked':''}> Selecionar registros visíveis</label><span id="bulkCount">${count} selecionado(s)</span><button class="dg" data-a="bulkDelete" ${count?'':'disabled'}>Excluir selecionados</button><button class="sec2" id="bulkClear">Limpar seleção</button>`;document.getElementById('view').prepend(bar);document.getElementById('bulkSelectAll').indeterminate=selectedVisible>0&&!allSelected;
      document.getElementById('bulkSelectAll').onchange=e=>{selection.clear();if(e.target.checked)for(const c of controls){const table=c.dataset.t||(c.dataset.a==='pmDelete'?'eap_tarefas':'diario_obra');if(!canWrite(table))continue;if(!selection.has(table))selection.set(table,new Set());selection.get(table).add(c.dataset.id);}refreshSelection();};document.getElementById('bulkClear').onclick=()=>{selection.clear();refreshSelection();};}
  }
  async function bulkDelete(){const groups=[...selection].filter(([,ids])=>ids.size);if(groups.length!==1)throw new Error('Selecione registros de uma mesma tabela por exclusão.');const [table,ids]=groups[0];await remove(table,[...ids]);}
  function connectionView(){return `<div class="card"><h3>Conexão do painel</h3><div class="fg"><div><label>Project URL</label><input value="${esc(K.u)}" readonly aria-label="Project URL nativo"></div><div><label>Chave pública publishable</label><input type="password" value="${esc(K.k)}" readonly aria-label="Chave pública nativa"></div></div><p class="muted">Conexão nativa e bloqueada para edição. A chave pública identifica o projeto; o acesso é definido pelo login e pelas permissões.</p>${isAdmin()?'<button data-a="accessAdmin">Administrador</button>':''}</div>`;}
  async function admin(tab='users'){
    if(!isAdmin())throw new Error('Somente administradores podem gerenciar usuários.');adminTab=tab;openedAdmin=true;
    const tabs=[['users','Usuários'],['history','Histórico'],['permissions','Permissões'],['new','Novo usuário'],['config','Configuração']];
    openModal('Administrador',`<div class="admin-tabs">${tabs.map(([key,label])=>`<button type="button" data-admin-tab="${key}" class="${tab===key?'active':''}">${label}</button>`).join('')}</div><div id="adminContent">Carregando…</div>`,null);
    document.querySelector('.mbox').classList.add('admin-modal');document.querySelectorAll('[data-admin-tab]').forEach(b=>b.onclick=()=>admin(b.dataset.adminTab).catch(e=>alert(e.message)));
    const body=document.getElementById('adminContent');
    if(tab==='config'){body.innerHTML=`<h3>Regras de acesso</h3><p>Visitante: somente leitura. Usuário: leitura e edição das abas liberadas; exclusão com a própria senha. Administrador: acesso completo após login.</p><p>Configurações pede confirmação da senha de usuários comuns. Administradores não precisam confirmar novamente.</p><p>A conexão Supabase é definida no aplicativo, sem edição pela interface.</p>`;return;}
    if(tab==='history'){const result=await invoke('history');body.innerHTML=`<div class="admin-history">${result.events.map(e=>`<div class="admin-event"><strong>${esc(historyActions[e.action]||'Operação registrada')}</strong> · ${esc(e.table_name?(historyTables[e.table_name]||'Registros do painel'):'Conta')}<small>${esc(e.actor_email||'Sistema')} · ${esc(new Date(e.created_at).toLocaleString('pt-BR'))}${e.details?.count!=null?' · '+esc(e.details.count)+' registro(s)':''}</small></div>`).join('')||'<p>Nenhuma operação registrada.</p>'}</div>`;return;}
    if(tab==='new'){body.innerHTML=`<div class="fg"><div><label for="adminName">Nome</label><input id="adminName" autocomplete="off"></div><div><label for="adminEmail">E-mail</label><input id="adminEmail" type="email" autocomplete="off"></div><div><label for="adminInitialPassword">Senha inicial (mínimo 12 caracteres)</label><input id="adminInitialPassword" type="password" autocomplete="new-password"></div><div><label for="adminNewRole">Perfil</label><select id="adminNewRole"><option value="visitante">Visitante</option><option value="usuario">Usuário</option><option value="administrador">Administrador</option></select></div></div><p class="muted">A conta será criada sem enviar e-mail. Libere as abas em Permissões; entregue a senha inicial ao usuário por um canal apropriado.</p><button id="adminCreateUser" class="ok">Criar usuário</button>`;document.getElementById('adminCreateUser').onclick=async()=>{const button=document.getElementById('adminCreateUser');button.disabled=true;try{await invoke('create_user',{name:document.getElementById('adminName').value.trim(),email:document.getElementById('adminEmail').value.trim(),password:document.getElementById('adminInitialPassword').value,role:document.getElementById('adminNewRole').value});document.getElementById('adminInitialPassword').value='';await admin('permissions');}catch(e){alert(e.message);}finally{button.disabled=false;}};return;}
    const result=await invoke('users');
    if(tab==='users'){body.innerHTML=result.users.map(p=>`<div class="admin-person"><div><strong>${esc(p.nome||p.email)}</strong><small>${esc(p.email)} · ${p.ativo?'Ativo':'Bloqueado'}</small></div><span class="admin-role">${esc(p.perfil)}</span><button class="sec2" data-person="${esc(p.id)}">Gerenciar</button></div>`).join('')||'<p>Nenhuma conta cadastrada.</p>';document.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>permissionEditor(result.users,b.dataset.person));return;}
    permissionEditor(result.users,result.users[0]?.id);
  }
  function permissionEditor(users,id){
    const p=users.find(p=>p.id===id);if(!p)return;const body=document.getElementById('adminContent');
    body.innerHTML=`<label for="adminPerson">Pessoa</label><select id="adminPerson">${users.map(u=>`<option value="${esc(u.id)}" ${u.id===id?'selected':''}>${esc(u.nome||u.email)} · ${esc(u.email)}</option>`).join('')}</select><div class="fg" style="margin-top:18px"><div><label for="adminRole">Perfil</label><select id="adminRole">${['visitante','usuario','administrador'].map(r=>`<option value="${r}" ${(p.perfil===r||(r==='administrador'&&p.perfil==='admin'))?'selected':''}>${r}</option>`).join('')}</select></div><label><input type="checkbox" id="adminActive" style="width:auto" ${p.ativo?'checked':''}> Conta ativa</label></div><div class="admin-permissions">${Object.entries(modules).map(([key,label])=>`<label><input type="checkbox" data-permission="${key}" ${(p.abas||[]).includes(key)?'checked':''}>${label}</label>`).join('')}</div><p class="muted">Sem abas marcadas, a conta não acessa módulos. Administradores veem todas as abas.</p><div class="tb"><button id="adminSavePermissions" class="ok">Salvar permissões</button><button id="adminAll" class="sec2">Todas</button><button id="adminNone" class="sec2">Nenhuma</button></div>`;
    document.getElementById('adminPerson').onchange=e=>permissionEditor(users,e.target.value);
    document.getElementById('adminAll').onclick=()=>document.querySelectorAll('[data-permission]').forEach(c=>c.checked=true);
    document.getElementById('adminNone').onclick=()=>document.querySelectorAll('[data-permission]').forEach(c=>c.checked=false);
    document.getElementById('adminSavePermissions').onclick=async()=>{const button=document.getElementById('adminSavePermissions');button.disabled=true;try{await invoke('update_user',{id,role:document.getElementById('adminRole').value,active:document.getElementById('adminActive').checked,tabs:[...document.querySelectorAll('[data-permission]:checked')].map(n=>n.dataset.permission)});await context();await admin('users');render();}catch(e){alert(e.message);}finally{button.disabled=false;}};
  }
  return {modules,reads,writes,ready,isAdmin,canView,canRead,canWrite,assertWrite,start,showLogin,guard,decorate,remove,bulkDelete,connectionView,admin,logout,role,me:()=>({id:profile?.id||user?.id||null,email:profile?.email||user?.email||null,nome:profile?.nome||null})};
})();
