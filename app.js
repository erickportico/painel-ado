(() => {
"use strict";

const TABLES = ["obras","colaboradores","itens_producao","recebimentos","medicoes","medicao_itens","centros_custo","lancamentos_cc","anexos","app_settings"];
const state = {
  db: Object.fromEntries(TABLES.map(k => [k, []])),
  revision: 0,
  activeTab: decodeURIComponent(location.hash.replace(/^#/, "")) || "dashboard",
  activeObra: "",
  cache: {}, dirty: false, renderQueued: false,
  search: "", stageSearch: {}, cronoSearch: "", cronoStatus: "Todos", progressSubtab: "fem", reportPeriod: "mensal", connected: false,
  moduleStore: {cronograma:[], pagamentos:[], ctm:[], fpdo:[], usuarios:[], permissoes:[], audit:[]},
  installationHistory: {},
  productionColumns: {dimensoes:true,fem:true,fab:true,inst:true}
};
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const num = v => Number(v) || 0;
const money = v => num(v).toLocaleString("pt-BR", {style:"currency", currency:"BRL"});
const fmt = v => num(v).toLocaleString("pt-BR", {maximumFractionDigits:2});
const today = () => new Date().toISOString().slice(0,10);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const debounce = (fn, ms=250) => { let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; };

function normalizeDB(raw={}) {
  const db = Object.fromEntries(TABLES.map(k => [k, Array.isArray(raw[k]) ? raw[k] : []]));
  if (!db.itens_producao.length && Array.isArray(raw.itens)) db.itens_producao = raw.itens;
  return db;
}
function normalizeInstallationHistoryStore(db){
  const row=(db?.app_settings||[]).find(x=>x?.chave==='ado_instalacao_lancamentos_v1');
  const v=row?.valor && typeof row.valor==='object' ? row.valor : {};
  const out={};
  Object.entries(v).forEach(([itemId, list])=>{
    if(!Array.isArray(list))return;
    out[itemId]=list.map(x=>({data:String(x?.data||'').slice(0,10),qtd:Math.max(0,num(x?.qtd??0))}))
      .filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.data)&&x.qtd>0)
      .sort((a,b)=>a.data.localeCompare(b.data));
  });
  return out;
}
function hydrateLegacyInstallationHistory(db){
  const out={...normalizeInstallationHistoryStore(db)};
  (db?.itens_producao||[]).forEach(item=>{
    if(!item?.id || Array.isArray(out[item.id]))return;
    const a=Array.isArray(item.historico_instalacao)?item.historico_instalacao:
      (Array.isArray(item.historicoInstalacao)?item.historicoInstalacao:
      (Array.isArray(item.lancamentos_instalacao)?item.lancamentos_instalacao:[]));
    let list=a.map(x=>({data:String(x?.data||x?.data_instalacao||x?.dataInstalacao||'').slice(0,10),qtd:Math.max(0,num(x?.qtd??x?.quantidade??x?.qtd_instalada))}))
      .filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.data)&&x.qtd>0)
      .sort((a,b)=>a.data.localeCompare(b.data));
    if(!list.length && num(item.qtd_instalada)>0){
      const d=String(item.data_instalacao||item.dataInstalacao||'').slice(0,10);
      if(/^\d{4}-\d{2}-\d{2}$/.test(d))list=[{data:d,qtd:num(item.qtd_instalada)}];
    }
    if(list.length)out[item.id]=list;
  });
  return out;
}
function persistInstallationHistory(){
  const clean={};
  Object.entries(state.installationHistory||{}).forEach(([itemId,list])=>{
    if(!Array.isArray(list))return;
    const v=list.map(x=>({data:String(x?.data||'').slice(0,10),qtd:Math.max(0,num(x?.qtd??0))}))
      .filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.data)&&x.qtd>0)
      .sort((a,b)=>a.data.localeCompare(b.data));
    if(v.length)clean[itemId]=v;
  });
  const row=state.db.app_settings.find(x=>x?.chave==='ado_instalacao_lancamentos_v1');
  if(row){row.valor=clean;row.updated_at=new Date().toISOString();}
  else state.db.app_settings.push({chave:'ado_instalacao_lancamentos_v1',valor:clean,updated_at:new Date().toISOString()});
}

function normalizeModuleStore(db){
  const row=(db?.app_settings||[]).find(x=>x?.chave==='ado_module_store_v1');
  const v=row?.valor && typeof row.valor==='object' ? row.valor : {};
  return {cronograma:Array.isArray(v.cronograma)?v.cronograma:[],pagamentos:Array.isArray(v.pagamentos)?v.pagamentos:[],ctm:Array.isArray(v.ctm)?v.ctm:[],fpdo:Array.isArray(v.fpdo)?v.fpdo:[],usuarios:Array.isArray(v.usuarios)?v.usuarios:[],permissoes:Array.isArray(v.permissoes)?v.permissoes:[],audit:Array.isArray(v.audit)?v.audit:[]};
}
function persistModuleStore(){
  const row=state.db.app_settings.find(x=>x?.chave==='ado_module_store_v1');
  if(row) row.valor={...state.moduleStore};
  else state.db.app_settings.push({chave:'ado_module_store_v1',valor:{...state.moduleStore},updated_at:new Date().toISOString()});
}
function audit(action,entity,entityId='',details={}){state.moduleStore.audit.unshift({id:uid(),action,entity,entity_id:entityId,details,created_at:new Date().toISOString()});state.moduleStore.audit=state.moduleStore.audit.slice(0,500);}
function moduleRows(key){const o=obra();return (state.moduleStore[key]||[]).filter(x=>!x.obra_id||x.obra_id===o?.id);}
function setServerStatus(msg, ok=true) { const e=$("#serverStatus"); if(e){e.textContent=msg;e.className=ok?"ok":"error";} }
function updateShellStatus(h) {
  const sd=$("#serverDot"), sb=$("#supabaseDot");
  if(sd) sd.className=h?.ok?"":"offline";
  if(sb) sb.className=h?.supabase?"":"warn";
  if(sb) sb.title=h?.supabase?"Supabase conectado":"Modo local/contingência";
}
async function api(url, options={}) {
  const r=await fetch(url,{cache:"no-store",...options});
  let j={}; try{j=await r.json();}catch{j={error:await r.text()};}
  if(!r.ok || j.ok===false) throw Object.assign(new Error(j.error||j.message||`HTTP ${r.status}`),{payload:j,status:r.status});
  return j;
}
async function refreshHealth(){
  try{ const h=await api("/api/health"); state.connected=true; updateShellStatus(h); return h; }
  catch(e){ state.connected=false; updateShellStatus(null); setServerStatus("Servidor indisponível",false); return null; }
}
async function load() {
  try {
    const h=await refreshHealth();
    const j=await api("/api/db");
    state.db=normalizeDB(j.db||{}); state.revision=Number(j.revision||0); state.moduleStore=normalizeModuleStore(state.db); state.installationHistory=hydrateLegacyInstallationHistory(state.db);
    const cfg=(state.db.app_settings||[]).find(x=>x?.chave==='ado_producao_config_v1')?.valor;
    if(cfg && typeof cfg==='object') state.productionColumns={...state.productionColumns,...cfg};
    state.activeObra=state.db.obras.some(o=>o.id===state.activeObra)?state.activeObra:(state.db.obras[0]?.id||"");
    try{state.reportPeriod=localStorage.getItem('ado_report_period')||state.reportPeriod;}catch{}
    state.dirty=false; state.cache={}; updateSaveStatus();
    setServerStatus(`Servidor Online • revisão ${state.revision}${h?.supabase===false?" • modo local":""}`,true);
    render();
  } catch(e) {
    setServerStatus(e.message||"Falha de conexão",false);
    throw e;
  }
}
const TABLE_COLUMNS={
  obras:['id','codigo','nome','cliente','endereco','regiao','status','contrato_valor','contrato_m2','percentual_instalacao','created_at','updated_at'],
  colaboradores:['id','nome','cargo','regiao','ativo','created_at','updated_at'],
  itens_producao:['id','obra_id','referencia','tipologia','localizacao','quantidade','largura_m','altura_m','area_unitaria_m2','area_total_m2','vidro','lista_corte','qtd_fem','qtd_fabricada','qtd_instalada','observacoes','created_at','updated_at'],
  recebimentos:['id','obra_id','data_recebimento','lista_corte','nota_fiscal','fornecedor','classe','marca','codigo_cor','descricao','material','referencia','unidade','quantidade_prevista','quantidade_recebida','status','responsavel','local_estoque','observacoes','created_at','updated_at'],
  medicoes:['id','obra_id','numero','data_medicao','consideracoes','encerrada','created_at','updated_at'],
  medicao_itens:['id','medicao_id','item_id','m2_medido','valor','created_at','updated_at'],
  centros_custo:['id','codigo','nome','ativo','created_at','updated_at'],
  lancamentos_cc:['id','obra_id','colaborador_id','centro_custo_id','data_lancamento','competencia','categoria','fornecedor','descricao','documento','quantidade','valor','status','observacoes','created_at','updated_at'],
  anexos:['id','obra_id','entidade_tipo','entidade_id','nome_arquivo','mime_type','storage_path','tamanho_bytes','created_at'],
  app_settings:['chave','valor','updated_at']
};
function buildPersistableDB(){
  const out={};
  for(const table of TABLES){
    const cols=TABLE_COLUMNS[table]||[];
    out[table]=(state.db[table]||[]).map(row=>{
      const clean={};
      for(const c of cols){if(Object.prototype.hasOwnProperty.call(row,c))clean[c]=row[c];}
      return clean;
    });
  }
  return out;
}
async function save() {
  if(!state.db) return;
  const status=$("#saveStatus"); if(status) status.textContent="Salvando...";
  try {
    persistModuleStore();
    persistInstallationHistory();
    const payload=buildPersistableDB();
    const j=await api("/api/db",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({baseRevision:state.revision,db:payload})});
    state.revision=Number(j.revision||state.revision); state.dirty=false; state.cache={};
    updateSaveStatus("Salvo com sucesso");
    setTimeout(()=>updateSaveStatus(),1600);
  } catch(e) {
    updateSaveStatus("Erro ao salvar");
    if(e.payload?.error==="REVISION_CONFLICT") alert("O banco mudou em outro navegador. Recarregue antes de salvar para evitar sobrescrever dados.");
    else alert("Não foi possível salvar: "+e.message);
    throw e;
  }
}

function touch(){state.dirty=true;state.cache={};updateSaveStatus();queueRender();}
function updateSaveStatus(msg){const e=$("#saveStatus");if(!e)return;e.textContent=msg||(state.dirty?"Alterações não salvas":"Tudo salvo");e.className=state.dirty?"dirty":"saved";}
function queueRender(){if(state.renderQueued)return;state.renderQueued=true;requestAnimationFrame(()=>{state.renderQueued=false;render();});}
function obra(){return state.db.obras.find(x=>x.id===state.activeObra)||state.db.obras[0];}
function items(){const o=obra();return state.db.itens_producao.filter(x=>x.obra_id===o?.id);}
function receipts(){const o=obra();return state.db.recebimentos.filter(x=>x.obra_id===o?.id);}
function costs(){const o=obra();return state.db.lancamentos_cc.filter(x=>x.obra_id===o?.id);}
function metrics(){
  if(state.cache.metrics)return state.cache.metrics;
  const xs=items(), q=xs.reduce((a,x)=>a+num(x.quantidade),0), area=xs.reduce((a,x)=>a+num(x.area_total_m2),0), d=q||1;
  return state.cache.metrics={q,area,fem:xs.reduce((a,x)=>a+num(x.qtd_fem),0)/d*100,fab:xs.reduce((a,x)=>a+num(x.qtd_fabricada),0)/d*100,inst:xs.reduce((a,x)=>a+num(x.qtd_instalada),0)/d*100,receb:receipts().length,custos:costs().reduce((a,x)=>a+num(x.valor),0)};
}

const titles={
 dashboard:["Painel Geral","Visão consolidada do acompanhamento da obra."],
 producao:["Produção e Instalação","Itens, tipologias, quantitativos e acompanhamento físico."],
 liberacao:["FEM — Avanço de Liberação","Controle da liberação das esquadrias."],
 fabricacao:["Fabricação","Acompanhamento da fabricação das peças."],
 instalacao:["Instalação","Acompanhamento da instalação em obra."],
 medicoes:["Boletim de Medição (Financeiro)","Medições e acompanhamento financeiro."],
 recebimento:["Recebimento de Materiais","Entradas e controle dos materiais recebidos."],
 custos:["Centro de Custos","Lançamentos e acompanhamento dos custos da obra."],
 colaboradores:["Colaboradores","Equipe e vínculos das obras."],
 graficos:["Gráficos & Relatórios","Indicadores e relatórios do acompanhamento."],
 config:["Configurações","Configurações administrativas do ADO."],
 cronograma:["Gestão de Obra","Cronograma, tarefas, responsáveis, prazos e acompanhamento."],
 pagamento:["Pagamento de Produção","Lançamentos, valores, status e resumo por colaborador."],
 ctm:["Contramarco CTM","Controle de referências, dimensões, fabricação e instalação."],
 fpdo:["Relatório FPDO","Registro, acompanhamento, histórico e impressão de relatórios."],
 admin:["Administração","Usuários, permissões e histórico de alterações do sistema."]
};
const VALID_TABS=Object.keys(titles);
function setTab(t, updateHash=true){
  if(t==="fabricacao"||t==="instalacao"){state.progressSubtab=t==="fabricacao"?"fab":"inst";t="liberacao";}
  state.activeTab=VALID_TABS.includes(t)?t:"dashboard";
  if(updateHash){const h="#"+encodeURIComponent(state.activeTab);if(location.hash!==h)history.replaceState(null,"",h);}
  render();
}
function setProgressSubtab(key){
  const k=key==="fab"||key==="inst"?key:"fem";
  state.progressSubtab=k;
  state.activeTab="liberacao";
  if(location.hash!=="#liberacao")history.replaceState(null,"","#liberacao");
  render();
}
function render(){
  renderObraSelector();
  $$(".panel").forEach(p=>p.classList.toggle("active",p.id===`panel-${state.activeTab}`));
  $$(".tab[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===state.activeTab));
  $$('[data-shell-tab]').forEach(b=>b.classList.toggle('active',b.dataset.shellTab===state.activeTab));
  $$('[data-substage]').forEach(b=>b.classList.toggle('active',state.activeTab==='liberacao'&&b.dataset.substage===state.progressSubtab));
  const h=titles[state.activeTab]||titles.dashboard;
  if($("#panelTitle"))$("#panelTitle").textContent=h[0]; if($("#panelSubtitle"))$("#panelSubtitle").textContent=h[1];
  ({dashboard:renderDashboard,producao:renderProducao,liberacao:renderProgressModule,fabricacao:()=>renderStage("fabricacao","Fabricação","qtd_fabricada","Qtd Fabricada"),instalacao:()=>renderStage("instalacao","Instalação","qtd_instalada","Qtd Instalada"),medicoes:renderMedicoes,recebimento:renderRecebimento,custos:renderCustos,colaboradores:renderColaboradores,graficos:renderGraficos,cronograma:renderCronograma,pagamento:renderPagamento,ctm:renderCTM,fpdo:renderFPDO,admin:renderAdmin,config:renderConfig}[state.activeTab]||renderDashboard)();
}
function renderObraSelector(){
  const s=$("#obraSelect");if(!s)return;
  s.innerHTML=state.db.obras.map(o=>`<option value="${esc(o.id)}">${esc(o.nome||o.codigo||"Obra sem nome")}</option>`).join("")||'<option value="">Nenhuma obra</option>';
  s.value=state.activeObra;
}


/* ADO — helpers restored from the advanced layer. */
function closeModal(){$("#modal").classList.remove("open");$("#modal").setAttribute("aria-hidden","true");}

function download(name,data,type="text/plain;charset=utf-8"){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}

async function exportDB(){try{const r=await fetch("/api/export",{cache:"no-store"});const text=await r.text();if(!r.ok)throw new Error(text);download("Banco_Obras.json",text,"application/json;charset=utf-8");}catch(e){alert("Falha ao exportar: "+e.message);}}

async function importDB(file){try{const o=JSON.parse(await file.text());const incoming=normalizeDB(o.db||o);if(!incoming.obras.length&&!incoming.itens_producao.length)throw new Error("Nenhum dado ADO reconhecido.");state.db=incoming;state.moduleStore=normalizeModuleStore(state.db);state.activeObra=state.db.obras[0]?.id||"";touch();await save();render();alert("Banco importado com sucesso.");}catch(e){alert("Falha ao importar: "+e.message);}}

function importItemsFile(){const input=document.createElement("input");input.type="file";input.accept=".json,.csv,text/csv,application/json";input.onchange=async()=>{const f=input.files?.[0];if(!f)return;try{const text=await f.text();let rows=[];if(f.name.toLowerCase().endsWith(".json")){const o=JSON.parse(text);rows=Array.isArray(o)?o:(o.itens_producao||o.itens||o.db?.itens_producao||[]);}else rows=parseCSV(text);const o=obra();if(!o||!rows.length)throw new Error("Nenhum item reconhecido.");rows.forEach(r=>state.db.itens_producao.push({...r,id:r.id||uid(),obra_id:o.id,quantidade:num(r.quantidade),largura_m:num(r.largura_m??r.largura),altura_m:num(r.altura_m??r.altura),area_total_m2:num(r.area_total_m2)||(num(r.largura_m??r.largura)*num(r.altura_m??r.altura)*num(r.quantidade))}));touch();await save();render();alert(`${rows.length} item(ns) importado(s).`);}catch(e){alert("Falha na importação: "+e.message);}};input.click();}

function importModuleCSV(key, fields, label){
  const input=document.createElement('input'); input.type='file'; input.accept='.csv,text/csv';
  input.onchange=async()=>{const f=input.files?.[0]; if(!f)return; try{
    const rows=parseCSV(await f.text()); const o=obra(); if(!o)throw new Error('Selecione uma obra antes da importação.');
    let added=0;
    for(const r of rows){const obj={id:uid(),obra_id:o.id}; fields.forEach(([dst,src,type])=>{let v=r[src]??r[dst]??''; if(type==='number')v=num(v); obj[dst]=v;}); state.moduleStore[key].push(obj); added++;}
    audit('importar',key,'',{arquivo:f.name,registros:added}); touch(); await save(); render(); alert(`${added} registro(s) importado(s) em ${label}.`);
  }catch(e){alert(`Falha ao importar ${label}: ${e.message}`)}}; input.click();
}

async function loadScriptOnce(src, test){
  if(test && test())return; await new Promise((resolve,reject)=>{const sc=document.createElement('script');sc.src=src;sc.onload=resolve;sc.onerror=()=>reject(new Error('Não foi possível carregar a biblioteca externa.'));document.head.appendChild(sc);});
}

async function ocrImage(file){
  await loadScriptOnce('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',()=>window.Tesseract);
  if(!window.Tesseract)throw new Error('OCR indisponível neste navegador.');
  const result=await window.Tesseract.recognize(file,'por+eng',{logger:m=>{if(m.status==='recognizing text')setServerStatus(`OCR ${Math.round((m.progress||0)*100)}%`,true);}});
  return result?.data?.text||'';
}

function openCol(x=null){openModal(x?"Editar colaborador":"Novo colaborador",formGrid(field("n","Nome","text",x?.nome||"")+field("c","Cargo","text",x?.cargo||"")+field("r","Região","text",x?.regiao||"")+selectField("a","Ativo",[["true","Sim"],["false","Não"]],String(x?.ativo!==false))),async()=>{const obj=x||{id:uid()};Object.assign(obj,{nome:$("#n").value,cargo:$("#c").value,regiao:$("#r").value,ativo:$("#a").value==="true"});if(!x)state.db.colaboradores.push(obj);});}

function openCost(x=null){const o=obra();if(!o){alert("Cadastre ou selecione uma obra antes de lançar custos.");return;}const colOpts=[["","Sem colaborador"],...state.db.colaboradores.map(c=>[c.id,c.nome])],ccOpts=[["","Sem centro de custo"],...state.db.centros_custo.map(c=>[c.id,c.nome])];openModal(x?"Editar lançamento":"Novo lançamento",formGrid(field("cData","Data","date",x?.data_lancamento||today())+selectField("cCol","Colaborador",colOpts,x?.colaborador_id||"")+selectField("cCC","Centro de Custo",ccOpts,x?.centro_custo_id||"")+field("cCat","Categoria","text",x?.categoria||"")+field("cFor","Fornecedor","text",x?.fornecedor||"")+field("cDesc","Descrição","text",x?.descricao||"")+field("cVal","Valor","number",x?.valor??0)),async()=>{const obj=x||{id:uid(),obra_id:o.id};Object.assign(obj,{obra_id:o.id,data_lancamento:$("#cData").value,competencia:$("#cData").value.slice(0,7),colaborador_id:$("#cCol").value||null,centro_custo_id:$("#cCC").value||null,categoria:$("#cCat").value,fornecedor:$("#cFor").value,descricao:$("#cDesc").value,valor:num($("#cVal").value),status:x?.status||"Lançado"});if(!x)state.db.lancamentos_cc.push(obj);});}

function openItem(x=null){
  const o=obra();if(!o){alert("Cadastre ou selecione uma obra antes de adicionar itens.");return;}
  openModal(x?"Editar item de produção":"Novo item de produção",formGrid(field("iRef","Referência", "text",x?.referencia||"")+field("iTipo","Tipologia","text",x?.tipologia||"")+field("iLoc","Localização","text",x?.localizacao||"")+field("iQtd","Quantidade","number",x?.quantidade??1)+field("iL","Largura (m)","number",x?.largura_m??0)+field("iA","Altura (m)","number",x?.altura_m??0)+field("iVid","Vidro","text",x?.vidro||"")+field("iLC","Lista de Corte","text",x?.lista_corte||"")),async()=>{const q=num($("#iQtd").value),l=num($("#iL").value),a=num($("#iA").value),obj=x||{id:uid(),obra_id:o.id,qtd_fem:0,qtd_fabricada:0,qtd_instalada:0};Object.assign(obj,{obra_id:o.id,referencia:$("#iRef").value,tipologia:$("#iTipo").value,localizacao:$("#iLoc").value,quantidade:q,largura_m:l,altura_m:a,area_unitaria_m2:l*a,area_total_m2:l*a*q,vidro:$("#iVid").value,lista_corte:$("#iLC").value});if(!x)state.db.itens_producao.push(obj);});
}

function openMeasurement(x=null){const o=obra();if(!o){alert("Cadastre ou selecione uma obra antes de criar uma medição.");return;}const ms=state.db.medicoes.filter(m=>m.obra_id===o.id),n=x?.numero??(Math.max(0,...ms.map(m=>num(m.numero)))+1);openModal(x?"Editar medição":"Nova medição",formGrid(field("mNum","Número","number",n)+field("mData","Data","date",x?.data_medicao||today())+field("mCons","Considerações","text",x?.consideracoes||"")+selectField("mStatus","Status",[["false","Aberta"],["true","Encerrada"]],String(Boolean(x?.encerrada)))),async()=>{const obj=x||{id:uid(),obra_id:o.id};Object.assign(obj,{obra_id:o.id,numero:num($("#mNum").value),data_medicao:$("#mData").value,consideracoes:$("#mCons").value,encerrada:$("#mStatus").value==="true"});if(!x)state.db.medicoes.push(obj);});}

function openMeasurementItems(medId){const m=state.db.medicoes.find(x=>x.id===medId),its=items();if(!m)return;openModal(`Itens da medição ${m.numero}`,`<div class="table-wrap"><table>${tableHead(["Ref","Área atual","M² medido","Valor"])}<tbody>${its.map(it=>{const mi=state.db.medicao_itens.find(v=>v.medicao_id===medId&&v.item_id===it.id)||{};return `<tr><td>${esc(it.referencia)}</td><td>${fmt(it.area_total_m2)}</td><td><input class="med-area" data-item="${esc(it.id)}" type="number" value="${esc(mi.m2_medido??0)}"></td><td><input class="med-value" data-item="${esc(it.id)}" type="number" value="${esc(mi.valor??0)}"></td></tr>`}).join("")||'<tr><td colspan="4">Nenhum item de produção nesta obra.</td></tr>'}</tbody></table></div>`,async()=>{its.forEach(it=>{const a=$(`.med-area[data-item="${CSS.escape(it.id)}"]`),v=$(`.med-value[data-item="${CSS.escape(it.id)}"]`);let mi=state.db.medicao_itens.find(x=>x.medicao_id===medId&&x.item_id===it.id);const area=num(a?.value),valor=num(v?.value);if(area||valor){if(!mi){mi={id:uid(),medicao_id:medId,item_id:it.id,m2_medido:0,valor:0};state.db.medicao_itens.push(mi);}mi.m2_medido=area;mi.valor=valor;}else if(mi){state.db.medicao_itens=state.db.medicao_itens.filter(x=>x.id!==mi.id);}});});}

function openModal(title,html,onSave){
  $("#modalTitle").textContent=title;$("#modalBody").innerHTML=html;$("#modal").classList.add("open");$("#modal").setAttribute("aria-hidden","false");
  $("#modalSave").onclick=async()=>{try{await onSave();closeModal();touch();await save();render();}catch(e){alert("Não foi possível concluir: "+e.message);}};
  $("#modalCancel").onclick=closeModal;
}

async function openNewObra(x=null){openModal(x?"Editar obra":"Nova obra",formGrid(field("oNome","Nome da obra","text",x?.nome||"")+field("oCliente","Cliente","text",x?.cliente||"")+field("oEnd","Endereço","text",x?.endereco||"")+field("oReg","Região","text",x?.regiao||"")+field("oValor","Valor do contrato","number",x?.contrato_valor??0)+field("oM2","M² contrato","number",x?.contrato_m2??0)+selectField("oStatus","Status",[["Em Andamento","Em Andamento"],["Concluída","Concluída"],["Paralisada","Paralisada"]],x?.status||"Em Andamento")),async()=>{const obj=x||{id:uid()};Object.assign(obj,{nome:$("#oNome").value,cliente:$("#oCliente").value,endereco:$("#oEnd").value,regiao:$("#oReg").value,contrato_valor:num($("#oValor").value),contrato_m2:num($("#oM2").value),status:$("#oStatus").value});if(!x){state.db.obras.push(obj);state.activeObra=obj.id;}});}

function openObraManager(){const o=obra();openModal("Gerenciar obra",`<p>Obra atual: <b>${esc(o?.nome||"Nenhuma")}</b></p><div class="toolbar"><button id="editCurrent">Editar obra</button><button class="danger" id="deleteCurrent">Excluir obra</button></div>`,async()=>{});$("#modalSave").style.display="none";$("#editCurrent").onclick=()=>{closeModal();openNewObra(o)};$("#deleteCurrent").onclick=async()=>{if(!o)return;if(!confirm("Excluir a obra e os dados vinculados?"))return;const removedMedicaoIds=new Set(state.db.medicoes.filter(v=>v.obra_id===o.id).map(v=>v.id));state.db.obras=state.db.obras.filter(v=>v.id!==o.id);state.db.itens_producao=state.db.itens_producao.filter(v=>v.obra_id!==o.id);state.db.recebimentos=state.db.recebimentos.filter(v=>v.obra_id!==o.id);state.db.medicoes=state.db.medicoes.filter(v=>v.obra_id!==o.id);state.db.medicao_itens=state.db.medicao_itens.filter(v=>!removedMedicaoIds.has(v.medicao_id));state.db.lancamentos_cc=state.db.lancamentos_cc.filter(v=>v.obra_id!==o.id);for(const k of ["cronograma","pagamentos","ctm","fpdo"])state.moduleStore[k]=state.moduleStore[k].filter(v=>v.obra_id!==o.id);audit("excluir","obra",o.id,{nome:o.nome});state.activeObra=state.db.obras[0]?.id||"";closeModal();touch();await save();render();};}

function openReceipt(x=null){const o=obra();if(!o){alert("Cadastre ou selecione uma obra antes de registrar recebimentos.");return;}openModal(x?"Editar recebimento":"Novo recebimento",formGrid(field("rData","Data","date",x?.data_recebimento||today())+field("rLC","Lista de Corte","text",x?.lista_corte||"")+field("rNF","NF","text",x?.nota_fiscal||"")+field("rFor","Fornecedor","text",x?.fornecedor||"")+field("rClasse","Classe","text",x?.classe||"")+field("rMarca","Marca","text",x?.marca||"")+field("rCod","Código-Cor/Referência","text",x?.codigo_cor||x?.referencia||"")+field("rDesc","Descrição","text",x?.descricao||"")+field("rPrev","Qtd. Prevista","number",x?.quantidade_prevista??0)+field("rRec","Qtd. Recebida","number",x?.quantidade_recebida??0)+field("rResp","Responsável","text",x?.responsavel||"")+field("rLocal","Local/Estoque","text",x?.local_estoque||"")),async()=>{const prev=num($("#rPrev").value),rec=num($("#rRec").value),obj=x||{id:uid(),obra_id:o.id};Object.assign(obj,{obra_id:o.id,data_recebimento:$("#rData").value,lista_corte:$("#rLC").value,nota_fiscal:$("#rNF").value,fornecedor:$("#rFor").value,classe:$("#rClasse").value,marca:$("#rMarca").value,codigo_cor:$("#rCod").value,referencia:x?.referencia||$("#rCod").value,descricao:$("#rDesc").value,quantidade_prevista:prev,quantidade_recebida:rec,status:rec>=prev?"Recebido":"Pendente",responsavel:$("#rResp").value,local_estoque:$("#rLocal").value});if(!x)state.db.recebimentos.push(obj);});}

function openStageEdit(x,key,title){if(!x)return;openModal(title,formGrid(field("stageDone","Quantidade concluída","number",x[key])),async()=>{x[key]=Math.max(0,Math.min(num(x.quantidade),num($("#stageDone").value)));});}

function parseProductionText(text, filename='documento'){
  const lines=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean), out=[];
  const refRe=/\b([A-Z]{1,5}\d{1,4}(?:[-\/_][A-Z0-9]+)?)\b/i;
  const dimRe=/\b(\d{2,5})\s*[xX×]\s*(\d{2,5})\b/;
  for(const line of lines){
    const rm=line.match(refRe); if(!rm)continue;
    const dm=line.match(dimRe); const qty=(line.match(/(?:qtd|quantidade|qt)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i)||[])[1];
    const clean=line.replace(refRe,'').replace(dimRe,'').replace(/(?:qtd|quantidade|qt)\s*[:=]?\s*\d+(?:[.,]\d+)?/i,'').replace(/\s{2,}/g,' ').trim();
    const width=dm?num(dm[1])/1000:0, height=dm?num(dm[2])/1000:0, q=qty?num(qty.replace(',','.')):1;
    out.push({referencia:rm[1].toUpperCase(),descricao:clean,quantidade:q,largura_m:width,altura_m:height,area_total_m2:width*height*q,origem_documento:filename});
  }
  const unique=new Map(); out.forEach(x=>unique.set(x.referencia,x)); return [...unique.values()];
}

function printRows(title, rows, columns){
  const w=window.open('','_blank','width=1200,height=800'); if(!w)return;
  const th=columns.map(c=>`<th>${esc(c[1])}</th>`).join('');
  const body=rows.map(r=>`<tr>${columns.map(c=>`<td>${esc(r[c[0]]??'')}</td>`).join('')}</tr>`).join('');
  w.document.write(`<html><head><title>${esc(title)}</title><style>body{font-family:Arial;padding:24px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:7px;font-size:12px}th{background:#eee;text-align:left}h1{font-size:20px}</style></head><body><h1>${esc(title)}</h1><table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`); w.document.close();
}

function toCSV(rows){if(!rows.length)return "";const keys=Object.keys(rows[0]);return [keys.join(";"),...rows.map(r=>keys.map(k=>`"${String(r[k]??"").replace(/"/g,'""')}"`).join(";"))].join("\n");}

function ensureAdvancedStore(){
  state.moduleStore={cronograma:[],pagamentos:[],ctm:[],fpdo:[],usuarios:[],permissoes:[],audit:[],...state.moduleStore};
}
function addEvents(){
  $$(".tab[data-tab]").forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
  $$('[data-shell-tab]').forEach(b=>b.onclick=()=>b.dataset.shellTab==="dashboard"?setTab("dashboard"):setTab(b.dataset.shellTab));
  $$('[data-progress-subtab]').forEach(b=>b.onclick=()=>setProgressSubtab(b.dataset.progressSubtab));
  $$('[data-substage]').forEach(b=>b.onclick=()=>setProgressSubtab(b.dataset.substage));
  $("#obraSelect").onchange=e=>{state.activeObra=e.target.value;state.cache={};render();};
  window.addEventListener("hashchange",()=>setTab(decodeURIComponent(location.hash.slice(1)||"dashboard"),false));
}
function kpi(a,b){return `<div class="card kpi"><div class="label">${esc(a)}</div><div class="value">${b}</div></div>`}
function bar(a,v){return `<div class="card"><b>${esc(a)}</b><div>${fmt(v)}%</div><div class="progress"><i style="width:${Math.min(100,Math.max(0,v))}%"></i></div></div>`}
function tableHead(cols){return `<thead><tr>${cols.map(x=>`<th>${esc(x)}</th>`).join("")}</tr></thead>`}
function productionColumnClass(key){
  if(['qtd_fem','_femSaldo','_femPct'].includes(key)) return 'prod-fem';
  if(['qtd_fabricada','_fabSaldo','_fabPct'].includes(key)) return 'prod-fab';
  if(['qtd_instalada','_instM2','_instSaldo','_instPct'].includes(key)) return 'prod-inst';
  return '';
}
function installProductionColorStyles(){
  if(document.getElementById('ado-production-colors')) return;
  const st=document.createElement('style'); st.id='ado-production-colors';
  st.textContent=`
    #dashboard .production-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0 0 14px}
    #dashboard .production-summary .stage-summary{border:1px solid rgba(255,255,255,.10);border-radius:10px;padding:12px 14px;background:rgba(15,25,43,.72);min-width:0}
    #dashboard .production-summary .stage-summary .stage-label{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;opacity:.82}
    #dashboard .production-summary .stage-summary .stage-value{font-size:22px;font-weight:900;margin-top:4px}
    #dashboard .production-summary .stage-summary .stage-pct{font-size:12px;margin-top:2px;opacity:.88}
    #dashboard .production-summary .stage-summary.total{border-color:rgba(255,255,255,.16)}
    #dashboard .production-summary .stage-summary.fem{border-color:rgba(255,145,0,.55);background:rgba(255,145,0,.10)}
    #dashboard .production-summary .stage-summary.fab{border-color:rgba(0,153,255,.55);background:rgba(0,153,255,.10)}
    #dashboard .production-summary .stage-summary.inst{border-color:rgba(0,205,105,.55);background:rgba(0,205,105,.10)}
    #dashboard .production-table th.prod-fem{background:rgba(255,120,0,.72)!important;color:#fff}
    #dashboard .production-table td.prod-fem{background:rgba(255,120,0,.075)}
    #dashboard .production-table th.prod-fab{background:rgba(0,119,190,.78)!important;color:#fff}
    #dashboard .production-table td.prod-fab{background:rgba(0,119,190,.075)}
    #dashboard .production-table th.prod-inst{background:rgba(0,125,70,.78)!important;color:#fff}
    #dashboard .production-table td.prod-inst{background:rgba(0,125,70,.075)}
    #dashboard .production-table tr:hover td.prod-fem{background:rgba(255,120,0,.14)}
    #dashboard .production-table tr:hover td.prod-fab{background:rgba(0,119,190,.14)}
    #dashboard .production-table tr:hover td.prod-inst{background:rgba(0,125,70,.14)}
    #dashboard .production-group-head th{font-size:10px;text-transform:uppercase;letter-spacing:.04em;text-align:center;padding:7px 6px}
    #dashboard .production-group-head .g-basic{background:rgba(90,110,140,.38)}
    #dashboard .production-group-head .g-fem{background:rgba(255,120,0,.72)}
    #dashboard .production-group-head .g-fab{background:rgba(0,119,190,.78)}
    #dashboard .production-group-head .g-inst{background:rgba(0,125,70,.78)}
    @media(max-width:900px){#dashboard .production-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
    /* Painel Geral: garantir rolagem vertical completa sem cortar os itens */
    html,body{min-height:100%;height:auto!important;overflow-y:auto!important}
    .ado-panel-shell{min-height:100vh;height:auto!important;overflow:visible!important}
    .panel-main{min-height:100vh;height:auto!important;overflow-x:hidden!important;overflow-y:visible!important}
    .panel{height:auto!important;min-height:0!important;overflow:visible!important}
    #panel-dashboard{padding-bottom:90px!important}
    #dashboard{min-height:0!important;overflow:visible!important}
    #dashboard .card{overflow:visible!important}
    #dashboard .table-wrap{width:100%;max-height:none!important;height:auto!important;overflow-x:auto!important;overflow-y:visible!important}
    #dashboard .production-table{min-width:1500px;width:max-content;max-width:none}
    #dashboard .production-table tbody tr{height:42px}
    #dashboard .production-summary .stage-pct{line-height:1.45}
    #dashboard .production-summary .stage-m2{font-size:12px;font-weight:700;margin-top:5px;opacity:.96}
  `; document.head.appendChild(st);
}
function field(id,label,type="text",value="",extra=""){return `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" type="${type}" value="${esc(value)}" ${extra}></div>`}
function selectField(id,label,options,value=""){return `<div class="field"><label for="${id}">${esc(label)}</label><select id="${id}">${options.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(value)?"selected":""}>${esc(t)}</option>`).join("")}</select></div>`}
function formGrid(html){return `<div class="form-grid">${html}</div>`}

function persistProductionConfig(){
  let row=state.db.app_settings.find(x=>x?.chave==='ado_producao_config_v1');
  if(!row){row={id:uid(),chave:'ado_producao_config_v1',valor:{...state.productionColumns}};state.db.app_settings.push(row);}else row.valor={...state.productionColumns};
}
function openProductionConfig(){
  const c=state.productionColumns;
  openModal('⚙️ Configuração de Visibilidade da Produção',formGrid(
    `<label class="config-item"><input id="pcDim" type="checkbox" ${c.dimensoes?'checked':''}> Exibir Largura/Altura</label>`+
    `<label class="config-item"><input id="pcFem" type="checkbox" ${c.fem?'checked':''}> Exibir Módulo FEM</label>`+
    `<label class="config-item"><input id="pcFab" type="checkbox" ${c.fab?'checked':''}> Exibir Módulo Fabricação</label>`+
    `<label class="config-item"><input id="pcInst" type="checkbox" ${c.inst?'checked':''}> Exibir Módulo Instalação</label>`
  ),async()=>{state.productionColumns={dimensoes:$('#pcDim').checked,fem:$('#pcFem').checked,fab:$('#pcFab').checked,inst:$('#pcInst').checked};persistProductionConfig();});
}
function parsePasteNumber(v){return num(String(v??'').replace(/\./g,'').replace(',','.').trim());}
function openProductionPaste(){
  openModal('📋 Copiar e Colar Planilha Geral',`<p class="muted">Cole diretamente do Excel. Ordem esperada: Ref, Tipologia, Localização, Qtd, Largura, Altura e, opcionalmente, colunas de FEM, Fabricação e Instalação.</p><textarea id="productionPaste" rows=12 style="width:100%;resize:vertical" placeholder="REF	TIPOLOGIA	LOCALIZAÇÃO	QTD	LARGURA	ALTURA	..."></textarea>`,async()=>{
    const text=$('#productionPaste').value.trim(); if(!text)throw new Error('Cole os dados da planilha antes de continuar.');
    const o=obra(); if(!o)throw new Error('Selecione uma obra.');
    const rows=text.split(/\r?\n/).map(x=>x.split('\t')); let added=0;
    for(const col of rows){if(col.length<6)continue; const ref=String(col[0]||'').trim(); if(!ref)continue;
      const q=parsePasteNumber(col[3])||1,l=parsePasteNumber(col[4]),a=parsePasteNumber(col[5]);
      state.db.itens_producao.push({id:uid(),obra_id:o.id,referencia:ref,tipologia:String(col[1]||'').trim(),localizacao:String(col[2]||'').trim(),quantidade:q,largura_m:l,altura_m:a,area_unitaria_m2:l*a,area_total_m2:l*a*q,qtd_fem:parsePasteNumber(col[7]),qtd_fabricada:parsePasteNumber(col[10]),qtd_instalada:parsePasteNumber(col[13]),vidro:'',lista_corte:''}); added++;
    }
    if(!added)throw new Error('Nenhuma linha válida foi encontrada.'); audit('importar','planilha_producao','',{registros:added});
  });
}
function renderProductionTable(targetId='dashboard',compact=false){
  installProductionColorStyles();
  const xs=items(),q=(state.search||'').trim().toLowerCase(),f=q?xs.filter(x=>JSON.stringify(x).toLowerCase().includes(q)):xs,c=state.productionColumns;
  const cols=[['referencia','Referência'],['tipologia','Descrição da Tipologia'],['localizacao','Localização'],['quantidade','Qtd']];
  if(c.dimensoes)cols.push(['largura_m','Largura (m)'],['altura_m','Altura (m)']);
  cols.push(['area_total_m2','Área Total']);
  if(c.fem)cols.push(['qtd_fem','FEM'],['_femSaldo','Saldo'],['_femPct','% FEM']);
  if(c.fab)cols.push(['qtd_fabricada','Fabricado'],['_fabSaldo','Saldo'],['_fabPct','% FAB']);
  if(c.inst)cols.push(['qtd_instalada','Instalado'],['_instM2','M² Inst.'],['_instSaldo','M² Saldo'],['_instPct','% INST']);
  const rows=f.map(x=>{
    const total=num(x.quantidade),unit=num(x.largura_m)*num(x.altura_m),area=num(x.area_total_m2)||total*unit;
    const row={...x,_femSaldo:Math.max(0,total-num(x.qtd_fem)),_femPct:total?num(x.qtd_fem)/total*100:0,_fabSaldo:Math.max(0,total-num(x.qtd_fabricada)),_fabPct:total?num(x.qtd_fabricada)/total*100:0,_instM2:num(x.qtd_instalada)*unit,_instSaldo:Math.max(0,area-num(x.qtd_instalada)*unit),_instPct:area?num(x.qtd_instalada)*unit/area*100:0};
    return `<tr>${cols.map(([k])=>{const cls=productionColumnClass(k);const value=['quantidade','largura_m','altura_m','area_total_m2','qtd_fem','qtd_fabricada','qtd_instalada','_femSaldo','_fabSaldo','_instM2','_instSaldo'].includes(k)?fmt(row[k]):(['_femPct','_fabPct','_instPct'].includes(k)?fmt(row[k])+'%':esc(row[k]));return `<td class="${cls}">${value}</td>`}).join('')}<td><button class="mini" data-dash-edit="${esc(x.id)}">Editar</button></td></tr>`;
  }).join('')||`<tr><td colspan="${cols.length+1}" class="empty">Nenhum item de produção.</td></tr>`;
  const basicCount=cols.filter(x=>!productionColumnClass(x[0])).length;
  const femCount=cols.filter(x=>productionColumnClass(x[0])==='prod-fem').length;
  const fabCount=cols.filter(x=>productionColumnClass(x[0])==='prod-fab').length;
  const instCount=cols.filter(x=>productionColumnClass(x[0])==='prod-inst').length;
  const groupHead=`<tr class="production-group-head"><th class="g-basic" colspan="${basicCount}">DADOS BÁSICOS</th>${femCount?`<th class="g-fem" colspan="${femCount}">LIBERAÇÃO (FEM)</th>`:''}${fabCount?`<th class="g-fab" colspan="${fabCount}">FABRICAÇÃO</th>`:''}${instCount?`<th class="g-inst" colspan="${instCount}">INSTALAÇÃO</th>`:''}<th class="g-basic">AÇÕES</th></tr>`;
  const head=`<thead>${groupHead}<tr>${cols.map(([k,label])=>`<th class="${productionColumnClass(k)}">${esc(label)}</th>`).join('')}<th>Ações</th></tr></thead>`;
  const summarySource=xs;
  const totalQtd=summarySource.reduce((a,x)=>a+num(x.quantidade),0),totalFem=summarySource.reduce((a,x)=>a+Math.min(num(x.quantidade),num(x.qtd_fem)),0),totalFab=summarySource.reduce((a,x)=>a+Math.min(num(x.quantidade),num(x.qtd_fabricada)),0),totalInst=summarySource.reduce((a,x)=>a+Math.min(num(x.quantidade),num(x.qtd_instalada)),0);
  const pct=v=>totalQtd?Math.min(100,v/totalQtd*100):0;
  const totalArea=summarySource.reduce((a,x)=>a+(num(x.area_total_m2)||num(x.quantidade)*num(x.largura_m)*num(x.altura_m)),0);
  const areaStage=(field)=>summarySource.reduce((a,x)=>{const unit=num(x.area_total_m2)&&num(x.quantidade)?num(x.area_total_m2)/num(x.quantidade):num(x.largura_m)*num(x.altura_m);return a+Math.min(num(x.quantidade),num(x[field]))*unit;},0);
  const areaFem=areaStage('qtd_fem'),areaFab=areaStage('qtd_fabricada'),areaInst=areaStage('qtd_instalada');
  const areaPct=v=>totalArea?Math.min(100,v/totalArea*100):0;
  const summary=`<div class="production-summary"><div class="stage-summary total"><div class="stage-label">Total de peças</div><div class="stage-value">${fmt(totalQtd)}</div><div class="stage-pct">${fmt(summarySource.length)} linha(s) cadastrada(s)</div><div class="stage-m2">${fmt(totalArea)} m² previstos</div></div><div class="stage-summary fem"><div class="stage-label">FEM • Liberação</div><div class="stage-value">${fmt(totalFem)} / ${fmt(totalQtd)} peças</div><div class="stage-pct">${fmt(pct(totalFem))}% liberado</div><div class="stage-m2">${fmt(areaFem)} / ${fmt(totalArea)} m² • ${fmt(areaPct(areaFem))}%</div></div><div class="stage-summary fab"><div class="stage-label">Fabricação</div><div class="stage-value">${fmt(totalFab)} / ${fmt(totalQtd)} peças</div><div class="stage-pct">${fmt(pct(totalFab))}% fabricado</div><div class="stage-m2">${fmt(areaFab)} / ${fmt(totalArea)} m² • ${fmt(areaPct(areaFab))}%</div></div><div class="stage-summary inst"><div class="stage-label">Instalação</div><div class="stage-value">${fmt(totalInst)} / ${fmt(totalQtd)} peças</div><div class="stage-pct">${fmt(pct(totalInst))}% instalado</div><div class="stage-m2">${fmt(areaInst)} / ${fmt(totalArea)} m² • ${fmt(areaPct(areaInst))}%</div></div></div>`;
  const host=$('#'+targetId);if(!host)return; host.innerHTML=`${summary}<div class="card"><div class="toolbar"><input id="dashSearch" value="${esc(state.search||'')}" placeholder="Filtrar por ref, tipologia, localização..."><button class="secondary" id="dashConfig">⚙️ Colunas</button><button class="secondary" id="dashPaste">📋 Colar Planilha Geral</button><button class="success" id="dashAdd">+ Adicionar Item</button><button class="secondary" id="dashPrint">🖨️ Imprimir</button></div><div class="table-wrap"><table class="production-table">${head}<tbody>${rows}</tbody></table></div></div>`;
  $('#dashSearch').oninput=debounce(e=>{state.search=e.target.value;renderProductionTable(targetId,compact)});$('#dashConfig').onclick=openProductionConfig;$('#dashPaste').onclick=openProductionPaste;$('#dashAdd').onclick=openItem;$('#dashPrint').onclick=()=>printRows(`Produção — ${obra()?.nome||''}`,f,cols.filter(x=>!x[0].startsWith('_')));host.onclick=e=>{const b=e.target.closest('[data-dash-edit]');if(b)openItem(state.db.itens_producao.find(x=>x.id===b.dataset.dashEdit));};
}
function renderDashboard(){
  const m=metrics(),o=obra();
  $('#dashboard').innerHTML=`<div class="grid">${kpi('Peças',fmt(m.q))}${kpi('Área prevista',fmt(m.area)+' m²')}${kpi('Liberação FEM',fmt(m.fem)+'%')}${kpi('Fabricação',fmt(m.fab)+'%')}${kpi('Instalação',fmt(m.inst)+'%')}${kpi('Recebimentos',fmt(m.receb))}${kpi('Centro de Custos',money(m.custos))}</div><div class="card"><h3>${esc(o?.nome||'Nenhuma obra selecionada')}</h3><p>${esc(o?.cliente||'')} ${esc(o?.endereco||'')}</p><div class="grid">${bar('FEM',m.fem)}${bar('Fabricação',m.fab)}${bar('Instalação',m.inst)}</div></div>`;
  renderProductionTable('dashboard');
}
const itemCols=[["referencia","Ref"],["tipologia","Tipologia"],["localizacao","Localização"],["quantidade","Qtd"],["largura_m","Largura m"],["altura_m","Altura m"],["area_total_m2","Área m²"],["vidro","Vidro"],["lista_corte","Lista de Corte"]];


function installProgressStyles(){
  if(document.getElementById('ado-progress-v2-styles'))return;
  const st=document.createElement('style');st.id='ado-progress-v2-styles';
  st.textContent=`
    .progress-subtabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;padding:6px;background:rgba(30,41,59,.45);border:1px solid rgba(148,163,184,.18);border-radius:10px}
    .progress-subtabs button{border:0;background:transparent;color:var(--text-light,#94a3b8);padding:10px 14px;border-radius:8px;font-weight:800;cursor:pointer}
    .progress-subtabs button.active{background:#22314d;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.2)}
    .stage-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}
    .stage-card-head h3{margin:0}
    .stage-table{width:100%;min-width:1280px;border-collapse:collapse}
    .stage-table th,.stage-table td{border:1px solid rgba(148,163,184,.18);padding:8px 9px;vertical-align:middle}
    .stage-table th{background:#17233a;color:#e5edf8;font-size:11px;text-transform:uppercase;letter-spacing:.03em;white-space:nowrap}
    .stage-table td{font-size:12px}
    .stage-table th.fem-col{background:#8a4605;color:#fff}.stage-table td.fem-col{background:rgba(255,122,0,.08)}
    .stage-table th.inst-col{background:#075c36;color:#fff}.stage-table td.inst-col{background:rgba(0,180,95,.08)}
    .stage-table .center{text-align:center}.stage-table .num{text-align:right;font-variant-numeric:tabular-nums}
    .stage-table .vista{width:52px;text-align:center}.stage-table .vista span{display:inline-flex;width:30px;height:30px;align-items:center;justify-content:center;border:1px solid #90a4bf;border-radius:5px;background:#eef4fb}
    .stage-table .vista span::before{content:'▧';font-size:18px;color:#536b85}
    .stage-table .progress-mini{min-width:88px;height:8px;background:#24324b;border-radius:99px;overflow:hidden;margin-bottom:4px}.stage-table .progress-mini i{display:block;height:100%;background:#14b8a6}
    .launch-count{font-size:11px;opacity:.8;margin-top:3px}.launch-btn{white-space:nowrap}.launch-count-badge{display:inline-block;padding:4px 8px;border-radius:6px;background:rgba(148,163,184,.10);border:1px solid rgba(148,163,184,.22);font-size:11px;font-weight:800;white-space:nowrap}.action-col{width:62px}.launch-arrow{width:32px;height:30px;border:1px solid rgba(245,158,11,.45);border-radius:6px;background:rgba(245,158,11,.12);color:#f59e0b;font-size:17px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}.launch-arrow:hover{background:rgba(245,158,11,.24);transform:translateX(2px)}
    .launch-modal-table{width:100%;border-collapse:collapse}.launch-modal-table th,.launch-modal-table td{border:1px solid rgba(148,163,184,.2);padding:7px}.launch-modal-table input{width:100%}
    .report-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}.report-grid .card{margin:0}
    .stage-chart-card{margin:0 0 12px}.stage-chart-card h3{margin:0 0 10px;font-size:14px}.stage-bars{min-height:245px;display:flex;align-items:flex-end;justify-content:center;gap:26px;padding:18px 22px 8px;border-top:1px solid rgba(148,163,184,.14);overflow-x:auto}.stage-bar-item{width:92px;min-width:92px;height:220px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:7px}.stage-bar-percent{font-size:11px;font-weight:900;color:#f8fafc;white-space:nowrap}.stage-bar-track{height:170px;width:58px;display:flex;align-items:flex-end;justify-content:center;background:rgba(30,41,59,.38);border-radius:7px 7px 0 0;overflow:hidden}.stage-bar-fill{width:100%;min-height:2px;border-radius:7px 7px 0 0}.stage-bar-label{font-size:9px;color:#94a3b8;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}.stage-chart-note{margin:7px 0 0;color:#94a3b8;font-size:10px}.summary-chart-card .stage-bars{gap:90px}.summary-chart-card .stage-bar-item{width:120px;min-width:120px}.summary-chart-card .stage-bar-track{width:70px}

    .period-chart{position:relative;height:455px;display:flex;align-items:stretch;justify-content:center;gap:10px;padding:26px 28px 105px;overflow-x:auto;border-top:1px solid rgba(148,163,184,.14)}
    .period-chart-inner{position:relative;width:min(100%,1100px);height:calc(100% - 45px);display:flex;align-items:stretch;justify-content:center;gap:14px;margin:0 auto}
    .period-col{position:relative;z-index:2;min-width:70px;max-width:150px;flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:7px}.period-bar-wrap{height:235px;width:100%;display:flex;align-items:flex-end;justify-content:center}.period-bar{width:62%;min-height:2px;border-radius:7px 7px 0 0;background:#10b981;box-shadow:0 0 10px rgba(16,185,129,.16)}.period-value{font-size:10px;font-weight:800;white-space:nowrap}.period-percent{font-size:10px;font-weight:900;color:#f8fafc;white-space:nowrap;min-height:13px}.period-label{font-size:10px;color:#94a3b8;white-space:nowrap}.period-projection{position:absolute;z-index:3;left:0;right:0;top:25px;width:100%;height:235px;pointer-events:none;overflow:visible}.period-projection-line{fill:none;stroke:#f59e0b;stroke-width:2.5;stroke-dasharray:9 6;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 2px rgba(245,158,11,.35))}.period-projection-dot{fill:#f59e0b;stroke:#0b1220;stroke-width:1.5}.period-legend{position:absolute;left:50%;bottom:-38px;transform:translateX(-50%);z-index:4;display:flex;gap:22px;align-items:center;justify-content:center;font-size:12px;color:#cbd5e1;white-space:nowrap}.period-legend span{display:inline-flex;align-items:center;gap:6px}.period-legend .swatch-bar{width:24px;height:8px;border-radius:3px;background:#10b981}.period-legend .swatch-line{width:24px;height:0;border-top:3px dashed #f59e0b}.period-empty{height:220px;display:flex;align-items:center;justify-content:center;color:#94a3b8}
    @media(max-width:900px){.report-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `;document.head.appendChild(st);
}
function normalizeInstallHistory(item){
  if(item?.id && Array.isArray(state.installationHistory?.[item.id])) return state.installationHistory[item.id].map(v=>({...v}));
  const a=Array.isArray(item?.historico_instalacao)?item.historico_instalacao:Array.isArray(item?.historicoInstalacao)?item.historicoInstalacao:Array.isArray(item?.lancamentos_instalacao)?item.lancamentos_instalacao:[];
  const out=a.map(x=>({data:String(x?.data||x?.data_instalacao||x?.dataInstalacao||'').slice(0,10),qtd:Math.max(0,num(x?.qtd??x?.quantidade??x?.qtd_instalada))})).filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.data)&&x.qtd>0).sort((a,b)=>a.data.localeCompare(b.data));
  if(!out.length && num(item?.qtd_instalada)>0){const d=String(item?.data_instalacao||item?.dataInstalacao||'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(d))out.push({data:d,qtd:num(item.qtd_instalada)});}
  return out;
}

function installLaunches(){
  const out=[];
  items().forEach(it=>{const unit=num(it.largura_m)*num(it.altura_m);normalizeInstallHistory(it).forEach(l=>out.push({item_id:it.id,referencia:it.referencia||'',tipologia:it.tipologia||'',data:l.data,qtd:l.qtd,m2:l.qtd*unit}));});
  return out;
}
function periodoInstalacao(dataStr,periodo){
  const p=String(dataStr||'').slice(0,10).split('-');if(p.length<3)return null;const y=+p[0],m=+p[1],d=+p[2];const dt=new Date(y,m-1,d);if(!y||!m||!d||Number.isNaN(dt.getTime()))return null;
  if(periodo==='anual')return {ord:y*10000,label:String(y)};
  if(periodo==='mensal'){const n=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];return {ord:y*10000+m*100,label:`${n[m-1]}/${String(y).slice(-2)}`};}
  if(periodo==='quinzenal'){const q=d<=15?1:2;return {ord:y*10000+m*100+q,label:`${String(m).padStart(2,'0')}/${String(y).slice(-2)} - ${q}ª quinz.`};}
  const dow=dt.getDay(),offset=dow===0?-6:1-dow,mon=new Date(y,m-1,d+offset);return {ord:mon.getFullYear()*10000+(mon.getMonth()+1)*100+mon.getDate(),label:`sem. ${String(mon.getDate()).padStart(2,'0')}/${String(mon.getMonth()+1).padStart(2,'0')}/${String(mon.getFullYear()).slice(-2)}`};
}
function aggregateInstall(periodo){
  const map=new Map();installLaunches().forEach(l=>{const k=periodoInstalacao(l.data,periodo);if(!k)return;const prev=map.get(k.ord)||{ord:k.ord,label:k.label,qtd:0,m2:0};prev.qtd+=l.qtd;prev.m2+=l.m2;map.set(k.ord,prev);});return [...map.values()].sort((a,b)=>a.ord-b.ord);
}
function openInstallationLaunches(x){
  if(!x)return;
  installProgressStyles();
  let draft=normalizeInstallHistory(x).map(v=>({...v}));
  const id='installLaunchModal-'+x.id;
  document.getElementById(id)?.remove();
  const bg=document.createElement('div');bg.id=id;bg.className='modal';bg.style.cssText='display:flex;align-items:center;justify-content:center;position:fixed;inset:0;background:rgba(2,6,23,.76);z-index:9999';
  bg.innerHTML=`<div class="modal-box" style="width:min(760px,94vw);max-height:90vh;overflow:auto"><div class="toolbar"><div><h2>📅 Lançamentos de Instalação</h2><p style="margin:3px 0 0;color:#94a3b8">${esc(x.referencia||'S/N')} — ${esc(x.tipologia||'')} | Qtd total: <b>${fmt(x.quantidade)}</b> | Área unitária: <b>${fmt(num(x.largura_m)*num(x.altura_m))} m²</b></p></div><button class="secondary" id="ilClose">✕</button></div><table class="launch-modal-table"><thead><tr><th>Data</th><th>Qtd instalada</th><th></th></tr></thead><tbody id="ilBody"></tbody></table><div style="display:flex;gap:8px;margin-top:10px"><button class="secondary" id="ilAdd">+ Adicionar lançamento</button></div><div class="lanc-resumo" id="ilResumo" style="display:flex;gap:16px;flex-wrap:wrap;margin-top:12px"><span>Total lançado: <b id="ilTotal">0</b></span><span>Qtd total do item: <b>${fmt(x.quantidade)}</b></span><span>Saldo: <b id="ilSaldo">0</b></span></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="secondary" id="ilCancel">Cancelar</button><button class="success" id="ilSave">Salvar</button></div></div>`;
  document.body.appendChild(bg);
  const body=bg.querySelector('#ilBody');
  const repaint=()=>{body.innerHTML='';draft.forEach((r,i)=>{const tr=document.createElement('tr');tr.innerHTML=`<td><input type="date" value="${esc(r.data||today())}"></td><td><input type="number" min="0" step="1" value="${r.qtd||0}"></td><td><button class="danger mini">Remover</button></td>`;tr.querySelector('input[type=date]').oninput=e=>r.data=e.target.value;tr.querySelector('input[type=number]').oninput=e=>r.qtd=Math.max(0,num(e.target.value));tr.querySelector('button').onclick=()=>{draft.splice(i,1);repaint();};body.appendChild(tr);});const total=draft.reduce((s,r)=>s+num(r.qtd),0);bg.querySelector('#ilTotal').textContent=fmt(total);bg.querySelector('#ilSaldo').textContent=fmt(num(x.quantidade)-total);};
  const close=()=>bg.remove();bg.querySelector('#ilClose').onclick=close;bg.querySelector('#ilCancel').onclick=close;bg.onclick=e=>{if(e.target===bg)close()};bg.querySelector('#ilAdd').onclick=()=>{draft.push({data:today(),qtd:0});repaint();};
  bg.querySelector('#ilSave').onclick=async()=>{const clean=draft.map(r=>({data:String(r.data||'').slice(0,10),qtd:Math.max(0,num(r.qtd))})).filter(r=>r.data&&r.qtd>0);if(clean.some(r=>!/\d{4}-\d{2}-\d{2}$/.test(r.data)))return alert('Informe uma data válida em todos os lançamentos.');const total=clean.reduce((s,r)=>s+r.qtd,0);if(total>num(x.quantidade))return alert(`A soma dos lançamentos (${total}) não pode ultrapassar a quantidade total do item (${num(x.quantidade)}).`);clean.sort((a,b)=>a.data.localeCompare(b.data));state.installationHistory[x.id]=clean;x.qtd_instalada=total;touch();try{await save();close();}catch(e){/* mantém o modal aberto para preservar os lançamentos em memória */}};
  repaint();
}
function renderFEMStage(){
  installProgressStyles();const xs=items(),q=(state.stageSearch.fem||'').trim().toLowerCase(),f=q?xs.filter(x=>`${x.referencia||''} ${x.tipologia||''} ${x.localizacao||''} ${x.vidro||''}`.toLowerCase().includes(q)):xs;const host=$('#progressStageHost')||$('#liberacao');if(!host)return;
  host.innerHTML=`<div class="card"><div class="stage-card-head"><h3>ACOMPANHAMENTO DETALHADO DE LIBERAÇÃO TÉCNICA (FEM)</h3><div class="toolbar"><input id="femSearch" value="${esc(state.stageSearch.fem||'')}" placeholder="Filtrar liberação..."><button class="secondary" id="femPrint">🖨️ Imprimir</button></div></div><div class="table-wrap"><table class="stage-table"><thead><tr><th class="vista">Vista</th><th>Referência</th><th style="min-width:240px">Descrição da Tipologia</th><th style="min-width:170px">Localização</th><th style="min-width:120px">Vidros</th><th>Qtd Total</th><th>Área Total</th><th class="fem-col">Qtd Liberada (FEM)</th><th class="fem-col">Qtd Saldo a Liberar</th><th class="fem-col">Área Liberada</th><th class="fem-col" style="min-width:120px">Avanço % FEM</th><th class="fem-col">Status</th></tr></thead><tbody>${f.map(x=>{const total=num(x.quantidade),done=Math.min(total,num(x.qtd_fem)),area=num(x.area_total_m2)||total*num(x.largura_m)*num(x.altura_m),a=total?done/total*100:0;return `<tr><td class="vista"><span title="${esc(x.referencia||'')}"></span></td><td>${esc(x.referencia)}</td><td>${esc(x.tipologia)}</td><td>${esc(x.localizacao)}</td><td>${esc(x.vidro)}</td><td class="num">${fmt(total)}</td><td class="num">${fmt(area)} m²</td><td class="num fem-col">${fmt(done)}</td><td class="num fem-col">${fmt(Math.max(0,total-done))}</td><td class="num fem-col">${fmt(done*(area/(total||1)))} m²</td><td class="fem-col"><div class="progress-mini"><i style="width:${Math.min(100,a)}%"></i></div><div class="center">${fmt(a)}%</div></td><td class="center fem-col">${a>=100?'Liberado':a>0?'Parcial':'Pendente'}</td></tr>`;}).join('')||'<tr><td colspan="12" class="empty">Nenhum item de produção nesta obra.</td></tr>'}</tbody></table></div></div>`;
  $('#femSearch').oninput=e=>{state.stageSearch.fem=e.target.value;renderFEMStage();};$('#femPrint').onclick=()=>window.print();
}
function renderInstallationStage(){
  installProgressStyles();
  const xs=items(),q=(state.stageSearch.inst||'').trim().toLowerCase(),f=q?xs.filter(x=>`${x.referencia||''} ${x.tipologia||''} ${x.localizacao||''}`.toLowerCase().includes(q)):xs;
  const host=$('#progressStageHost')||$('#liberacao');
  if(!host)return;
  host.innerHTML=`<div class="card"><div class="stage-card-head"><h3>EVOLUÇÃO DE INSTALAÇÕES</h3><div class="toolbar"><input id="instSearch" value="${esc(state.stageSearch.inst||'')}" placeholder="Filtrar instalação..."><button class="secondary" id="instPrint">🖨️ Imprimir</button></div></div><div class="table-wrap"><table class="stage-table"><thead><tr><th>Referência</th><th style="min-width:240px">Tipologia</th><th style="min-width:170px">Localização</th><th>Qtd Total</th><th>Área Total</th><th class="inst-col">Qtd Instalada</th><th class="inst-col">M² Instalado</th><th class="inst-col">M² Saldo</th><th class="inst-col">Avanço %</th><th class="inst-col">Status Instalação</th><th class="inst-col">Lançamentos</th><th class="inst-col action-col">Ação</th></tr></thead><tbody>${f.map(x=>{const total=num(x.quantidade),done=Math.min(total,num(x.qtd_instalada)),unit=num(x.largura_m)*num(x.altura_m),area=num(x.area_total_m2)||total*unit,instM2=Math.min(done,total)*unit,saldoM2=Math.max(0,area-instM2),p=total?done/total*100:0,ls=normalizeInstallHistory(x);return `<tr><td>${esc(x.referencia)}</td><td>${esc(x.tipologia)}</td><td>${esc(x.localizacao)}</td><td class="num">${fmt(total)}</td><td class="num">${fmt(area)} m²</td><td class="num inst-col">${fmt(done)}</td><td class="num inst-col">${fmt(instM2)} m²</td><td class="num inst-col">${fmt(saldoM2)} m²</td><td class="inst-col"><div class="progress-mini"><i style="width:${Math.min(100,p)}%"></i></div><div class="center">${fmt(p)}%</div></td><td class="center inst-col">${p>=100?'100% Instalado':p>0?'Em Instalação':'Pendente'}</td><td class="center inst-col"><span class="launch-count-badge">${ls.length?`${ls.length} lancs.`:'0 lanc.'}</span></td><td class="center inst-col action-col"><button type="button" class="launch-arrow" data-launch="${esc(x.id)}" title="Abrir lançamentos de instalação" aria-label="Abrir lançamentos de instalação">➜</button></td></tr>`;}).join('')||'<tr><td colspan="12" class="empty">Nenhum item.</td></tr>'}</tbody></table></div></div>`;
  $('#instSearch').oninput=e=>{state.stageSearch.inst=e.target.value;renderInstallationStage();};
  $('#instPrint').onclick=()=>window.print();
  host.querySelectorAll('[data-launch]').forEach(b=>b.onclick=()=>openInstallationLaunches(state.db.itens_producao.find(x=>x.id===b.dataset.launch)));
}
function renderProgressModule(){
  installProgressStyles();const current=state.progressSubtab||'fem';
  const tabs=[['fem','Liberação (FEM)'],['fab','Evolução de Fabricação'],['inst','Evolução de Instalações']];
  const host=$('#liberacao');if(!host)return;host.innerHTML=`<div class="progress-subtabs fem-subtabs">${tabs.map(([k,label])=>`<button class="fem-subtab ${current===k?'active':''}" data-progress-subtab="${k}">${label}</button>`).join('')}</div><div id="progressStageHost"></div>`;host.querySelectorAll('[data-progress-subtab]').forEach(b=>b.onclick=()=>{state.progressSubtab=b.dataset.progressSubtab;renderProgressModule();});
  if(current==='fem')renderFEMStage();else if(current==='fab'){const inner=$('#progressStageHost');inner.id='fabricacao';renderStage('fabricacao','Fabricação','qtd_fabricada','Qtd Fabricada');}else{const inner=$('#progressStageHost');inner.id='instalacao';renderInstallationStage();}
}
function renderStage(stage,title,key,status){
  const xs=items(),q=(state.stageSearch[stage]||"").toLowerCase(),f=q?xs.filter(x=>`${x.referencia||""} ${x.tipologia||""} ${x.localizacao||""}`.toLowerCase().includes(q)):xs;
  const host=$("#"+stage);if(!host)return;
  host.innerHTML=`<div class="card"><div class="toolbar"><input id="stageSearch" value="${esc(state.stageSearch[stage]||"")}" placeholder="Filtrar ${esc(title.toLowerCase())}..."><button class="secondary" id="stagePrint">🖨️ Imprimir</button></div><div class="table-wrap"><table>${tableHead(["Ref","Tipologia","Localização","Qtd","Área m²",status,"Saldo","Avanço","Status","Ações"])}<tbody>${f.map(x=>{const total=num(x.quantidade),done=num(x[key]),p=total?done/total*100:0;return `<tr><td>${esc(x.referencia)}</td><td>${esc(x.tipologia)}</td><td>${esc(x.localizacao)}</td><td>${fmt(total)}</td><td>${fmt(x.area_total_m2)}</td><td>${fmt(done)}</td><td>${fmt(Math.max(0,total-done))}</td><td>${fmt(p)}%</td><td>${p>=100?"Concluído":"Em andamento"}</td><td><button class="mini" data-stage-edit="${esc(x.id)}">Atualizar</button></td></tr>`;}).join("")||'<tr><td colspan="10" class="empty">Nenhum item.</td></tr>'}</tbody></table></div></div>`;
  $("#stageSearch").oninput=e=>{state.stageSearch[stage]=e.target.value;renderStage(stage,title,key,status);};$("#stagePrint").onclick=()=>window.print();
  host.querySelectorAll("[data-stage-edit]").forEach(b=>b.onclick=()=>openStageEdit(state.db.itens_producao.find(x=>x.id===b.dataset.stageEdit),key,title));
}
function renderMedicoes(){
  const o=obra(),ms=state.db.medicoes.filter(x=>x.obra_id===o?.id).sort((a,b)=>num(a.numero)-num(b.numero));
  $("#medicoes").innerHTML=`<div class="card"><div class="toolbar"><button class="success" id="newMed">+ Nova Medição</button><button class="secondary" id="printMed">🖨️ Imprimir</button></div><div class="table-wrap"><table>${tableHead(["Nº","Data","Status","Itens","Considerações","Ações"])}<tbody>${ms.map(m=>{const n=state.db.medicao_itens.filter(i=>i.medicao_id===m.id).length;return `<tr><td>${fmt(m.numero)}</td><td>${esc(m.data_medicao||"")}</td><td>${m.encerrada?"Encerrada":"Aberta"}</td><td>${n}</td><td>${esc(m.consideracoes)}</td><td><button class="mini" data-med-edit="${esc(m.id)}">Editar</button> <button class="mini" data-med-items="${esc(m.id)}">Itens</button> <button class="danger mini" data-med-del="${esc(m.id)}">Excluir</button></td></tr>`}).join("")||'<tr><td colspan="6" class="empty">Nenhuma medição.</td></tr>'}</tbody></table></div></div>`;
  $("#newMed").onclick=()=>openMeasurement();$("#printMed").onclick=()=>window.print();
  $("#medicoes").onclick=async e=>{const a=e.target.closest("[data-med-edit]"),b=e.target.closest("[data-med-items]"),c=e.target.closest("[data-med-del]");if(a)openMeasurement(state.db.medicoes.find(x=>x.id===a.dataset.medEdit));if(b)openMeasurementItems(b.dataset.medItems);if(c&&confirm("Excluir a medição e seus itens?")){const idd=c.dataset.medDel;state.db.medicoes=state.db.medicoes.filter(x=>x.id!==idd);state.db.medicao_itens=state.db.medicao_itens.filter(x=>x.medicao_id!==idd);touch();await save().catch(()=>{});}};
}
function renderRecebimento(){
  const rs=receipts();
  $("#recebimento").innerHTML=`<div class="grid">${kpi("Registros",rs.length)}${kpi("Recebidos",rs.filter(x=>x.status==="Recebido").length)}${kpi("Pendentes",rs.filter(x=>x.status!=="Recebido").length)}</div><div class="card"><div class="toolbar"><button class="success" id="newRec">+ Novo Recebimento</button><button class="secondary" id="exportRec">Exportar Consolidado</button></div><div class="table-wrap"><table>${tableHead(["Data","Lista de Corte","NF","Classe","Código/Ref","Descrição","Qtd Prev.","Qtd Rec.","Status","Ações"])}<tbody>${rs.map(x=>`<tr><td>${esc(x.data_recebimento)}</td><td>${esc(x.lista_corte)}</td><td>${esc(x.nota_fiscal)}</td><td>${esc(x.classe)}</td><td>${esc(x.codigo_cor||x.referencia)}</td><td>${esc(x.descricao)}</td><td>${fmt(x.quantidade_prevista)}</td><td>${fmt(x.quantidade_recebida)}</td><td>${esc(x.status)}</td><td><button class="mini" data-rec-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-rec-del="${esc(x.id)}">Excluir</button></td></tr>`).join("")||'<tr><td colspan="10" class="empty">Nenhum recebimento.</td></tr>'}</tbody></table></div></div>`;
  $("#newRec").onclick=()=>openReceipt();$("#exportRec").onclick=()=>download("materiais_consolidados.csv",toCSV(rs),"text/csv;charset=utf-8");
  $("#recebimento").onclick=async e=>{const a=e.target.closest("[data-rec-edit]"),b=e.target.closest("[data-rec-del]");if(a)openReceipt(state.db.recebimentos.find(x=>x.id===a.dataset.recEdit));if(b&&confirm("Excluir este recebimento?")){state.db.recebimentos=state.db.recebimentos.filter(x=>x.id!==b.dataset.recDel);touch();await save().catch(()=>{});}};
}
function renderCustos(){
  const xs=costs();
  $("#custos").innerHTML=`<div class="grid">${kpi("Lançamentos",xs.length)}${kpi("Total",money(xs.reduce((a,x)=>a+num(x.valor),0)))}${kpi("Mês atual",money(xs.filter(x=>String(x.data_lancamento||"").slice(0,7)===today().slice(0,7)).reduce((a,x)=>a+num(x.valor),0)))}</div><div class="card"><div class="toolbar"><button class="success" id="newCost">+ Novo Lançamento</button><button class="secondary" id="exportCost">Exportar CSV</button></div><div class="table-wrap"><table>${tableHead(["Data","Colaborador","Centro de Custo","Categoria","Fornecedor","Descrição","Valor","Ações"])}<tbody>${xs.map(x=>`<tr><td>${esc(x.data_lancamento)}</td><td>${esc(state.db.colaboradores.find(c=>c.id===x.colaborador_id)?.nome||"")}</td><td>${esc(state.db.centros_custo.find(c=>c.id===x.centro_custo_id)?.nome||"")}</td><td>${esc(x.categoria)}</td><td>${esc(x.fornecedor)}</td><td>${esc(x.descricao)}</td><td>${money(x.valor)}</td><td><button class="mini" data-cost-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-cost-del="${esc(x.id)}">Excluir</button></td></tr>`).join("")||'<tr><td colspan="8" class="empty">Nenhum lançamento.</td></tr>'}</tbody></table></div></div>`;
  $("#newCost").onclick=()=>openCost();$("#exportCost").onclick=()=>download("centro_de_custos.csv",toCSV(xs),"text/csv;charset=utf-8");
  $("#custos").onclick=async e=>{const a=e.target.closest("[data-cost-edit]"),b=e.target.closest("[data-cost-del]");if(a)openCost(state.db.lancamentos_cc.find(x=>x.id===a.dataset.costEdit));if(b&&confirm("Excluir este lançamento?")){state.db.lancamentos_cc=state.db.lancamentos_cc.filter(x=>x.id!==b.dataset.costDel);touch();await save().catch(()=>{});}};
}
function renderColaboradores(){
  const cs=state.db.colaboradores;
  $("#colaboradores").innerHTML=`<div class="card"><div class="toolbar"><button class="success" id="newCol">+ Colaborador</button></div><div class="table-wrap"><table>${tableHead(["Nome","Cargo","Região","Ativo","Ações"])}<tbody>${cs.map(x=>`<tr><td>${esc(x.nome)}</td><td>${esc(x.cargo)}</td><td>${esc(x.regiao)}</td><td>${x.ativo?"Sim":"Não"}</td><td><button class="mini" data-col-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-col-del="${esc(x.id)}">Excluir</button></td></tr>`).join("")||'<tr><td colspan="5" class="empty">Nenhum colaborador.</td></tr>'}</tbody></table></div></div>`;
  $("#newCol").onclick=()=>openCol();$("#colaboradores").onclick=async e=>{const a=e.target.closest("[data-col-edit]"),b=e.target.closest("[data-col-del]");if(a)openCol(state.db.colaboradores.find(x=>x.id===a.dataset.colEdit));if(b&&confirm("Excluir este colaborador?")){state.db.colaboradores=state.db.colaboradores.filter(x=>x.id!==b.dataset.colDel);touch();await save().catch(()=>{});}};
}
function renderGraficos(){
  installProgressStyles();
  const m=metrics(), xs=items(), rows=aggregateInstall(state.reportPeriod||'mensal'), launch=installLaunches(), totalQtd=launch.reduce((s,x)=>s+x.qtd,0),totalM2=launch.reduce((s,x)=>s+x.m2,0),max=Math.max(1,...rows.map(x=>x.m2));
  const stageChart=(title,key,color)=>{
    const data=xs.map(x=>({ref:x.referencia||'—',p:num(x.quantidade)?(num(x[key])/num(x.quantidade)*100):0}));
    return `<div class="card stage-chart-card"><h3>${title}</h3><div class="stage-bars">${data.map(x=>`<div class="stage-bar-item" title="${esc(x.ref)} — ${fmt(x.p)}%"><div class="stage-bar-percent">${fmt(x.p)}%</div><div class="stage-bar-track"><div class="stage-bar-fill" style="height:${Math.max(2,Math.min(100,x.p))}%;background:${color}"></div></div><div class="stage-bar-label">${esc(x.ref)}</div></div>`).join('')||'<div class="empty">Nenhum item.</div>'}</div><p class="stage-chart-note">Percentual por referência, calculado a partir da quantidade total da obra.</p></div>`;
  };
  const resumo=[['Liberação FEM',m.fem,'#f59e0b'],['Fabricação',m.fab,'#3b82f6'],['Instalação',m.inst,'#10b981']];
  const resumoHtml=`<div class="card stage-chart-card summary-chart-card"><h3>RESUMO / AVANÇO GLOBAL</h3><div class="stage-bars summary-bars">${resumo.map(x=>`<div class="stage-bar-item" title="${x[0]} — ${fmt(x[1])}%"><div class="stage-bar-percent">${fmt(x[1])}%</div><div class="stage-bar-track"><div class="stage-bar-fill" style="height:${Math.max(2,Math.min(100,x[1]))}%;background:${x[2]}"></div></div><div class="stage-bar-label">${x[0]}</div></div>`).join('')}</div></div>`;
  const totalPeriodoM2=rows.reduce((s,r)=>s+num(r.m2),0);
  const acumulado=[]; let somaAcumulada=0; rows.forEach(r=>{somaAcumulada+=num(r.m2); acumulado.push(somaAcumulada)});
  const projectionMax=Math.max(1,totalPeriodoM2);
  const projectionPoints=rows.map((r,i)=>{
    const x=rows.length===1?500:(i/(rows.length-1))*900+50;
    const y=220-(acumulado[i]/projectionMax)*190;
    return {x,y,acc:acumulado[i]};
  });
  const projectionPolyline=projectionPoints.map(p=>`${p.x},${p.y}`).join(' ');
  $('#graficos').innerHTML=`<div class="report-grid">${kpi('Liberação FEM',fmt(m.fem)+'%')}${kpi('Fabricação',fmt(m.fab)+'%')}${kpi('Instalação',fmt(m.inst)+'%')}${kpi('Instalação lançada',fmt(totalQtd)+' peças • '+fmt(totalM2)+' m²')}</div>${stageChart('LIBERAÇÃO FEM','qtd_fem','#f59e0b')}${stageChart('FABRICAÇÃO','qtd_fabricada','#3b82f6')}${stageChart('INSTALAÇÃO','qtd_instalada','#10b981')}${resumoHtml}<div class="card"><div class="toolbar" style="justify-content:space-between"><div><h3 style="margin:0">INSTALAÇÃO POR PERÍODO</h3><p class="muted" style="margin:4px 0 0">Baseado exclusivamente nos lançamentos por data registrados na aba Evolução de Instalações.</p></div><select id="reportPeriod"><option value="semanal" ${state.reportPeriod==='semanal'?'selected':''}>Semanal</option><option value="quinzenal" ${state.reportPeriod==='quinzenal'?'selected':''}>Quinzenal</option><option value="mensal" ${state.reportPeriod==='mensal'?'selected':''}>Mensal</option><option value="anual" ${state.reportPeriod==='anual'?'selected':''}>Anual</option></select></div><div class="period-chart">${rows.length?`<div class="period-chart-inner">${rows.map((r,i)=>{const pct=totalPeriodoM2?(num(r.m2)/totalPeriodoM2*100):0;return `<div class="period-col" title="${esc(`${r.label}: ${fmt(r.qtd)} peças • ${fmt(r.m2)} m² • ${fmt(pct)}% do período`)}"><div class="period-percent">${fmt(pct)}%</div><div class="period-value">${fmt(r.m2)} m²</div><div class="period-bar-wrap"><div class="period-bar" style="height:${Math.max(2,num(r.m2)/max*100)}%"></div></div><div class="period-label">${esc(r.label)}</div></div>`}).join('')}<svg class="period-projection" viewBox="0 0 1000 235" preserveAspectRatio="none" aria-hidden="true"><polyline class="period-projection-line" points="${projectionPolyline}"/>${projectionPoints.map(p=>`<circle class="period-projection-dot" cx="${p.x}" cy="${p.y}" r="3.2"/>`).join('')}</svg><div class="period-legend"><span><i class="swatch-bar"></i> m² instalado no período</span><span><i class="swatch-line"></i> Evolução acumulada</span></div></div>`:'<div class="period-empty">Nenhum lançamento de instalação com data registrado.</div>'}</div></div><div class="card"><div class="stage-card-head"><h3>RELATÓRIO DE LANÇAMENTOS DE INSTALAÇÃO</h3><button class="secondary" id="printInstallReport">🖨️ Imprimir</button></div><div class="table-wrap"><table class="stage-table"><thead><tr><th>Data</th><th>Referência</th><th>Tipologia</th><th>Qtd instalada</th><th>Área instalada</th></tr></thead><tbody>${launch.sort((a,b)=>a.data.localeCompare(b.data)).map(x=>`<tr><td>${esc(new Date(x.data+'T00:00:00').toLocaleDateString('pt-BR'))}</td><td>${esc(x.referencia)}</td><td>${esc(x.tipologia)}</td><td class="num">${fmt(x.qtd)}</td><td class="num">${fmt(x.m2)} m²</td></tr>`).join('')||'<tr><td colspan="5" class="empty">Nenhum lançamento.</td></tr>'}</tbody></table></div></div>`;
  $('#reportPeriod').onchange=e=>{state.reportPeriod=e.target.value;try{localStorage.setItem('ado_report_period',state.reportPeriod)}catch{};renderGraficos()};$('#printInstallReport').onclick=()=>window.print();
}
function dateDiffDays(a,b){
  const aa=new Date(`${a}T00:00:00`), bb=new Date(`${b}T00:00:00`);
  if(Number.isNaN(aa.getTime())||Number.isNaN(bb.getTime())) return 0;
  return Math.round((bb-aa)/86400000);
}
function taskDefaults(x={}){
  return {
    percentual:num(x.percentual), prioridade:x.prioridade||'Normal', dependencia_id:x.dependencia_id||'',
    status:x.status||'Planejada', data_inicio:x.data_inicio||today(), data_fim:x.data_fim||x.data_inicio||today(),
    codigo:x.codigo||'', titulo:x.titulo||'', responsavel:x.responsavel||'', observacoes:x.observacoes||''
  };
}
function renderCronograma(){
  const all=moduleRows('cronograma').map(x=>Object.assign(x,taskDefaults(x)));
  const search=(state.cronoSearch||'').trim().toLowerCase();
  const statusFilter=state.cronoStatus||'Todos';
  const rows=all
    .filter(x=>statusFilter==='Todos'||x.status===statusFilter)
    .filter(x=>!search||`${x.codigo} ${x.titulo} ${x.responsavel} ${x.observacoes}`.toLowerCase().includes(search))
    .sort((a,b)=>String(a.data_inicio).localeCompare(String(b.data_inicio))||String(a.codigo).localeCompare(String(b.codigo)));
  const total=all.length;
  const done=all.filter(x=>x.status==='Concluída'||num(x.percentual)>=100).length;
  const running=all.filter(x=>x.status==='Em andamento').length;
  const late=all.filter(x=>x.status==='Atrasada').length;
  const avg=total?all.reduce((s,x)=>s+Math.max(0,Math.min(100,num(x.percentual))),0)/total:0;
  const validDates=all.flatMap(x=>[x.data_inicio,x.data_fim]).filter(Boolean).sort();
  const min=validDates[0]||today(), max=validDates[validDates.length-1]||today();
  const span=Math.max(1,dateDiffDays(min,max)+1);
  const todayPos=Math.max(0,Math.min(100,dateDiffDays(min,today())/span*100));
  const dateLabel=v=>v?new Date(`${v}T00:00:00`).toLocaleDateString('pt-BR'):'';
  const barFor=x=>{
    const start=Math.max(0,dateDiffDays(min,x.data_inicio));
    const duration=Math.max(1,dateDiffDays(x.data_inicio,x.data_fim)+1);
    const left=start/span*100, width=Math.min(100-left,duration/span*100);
    return `<span class="gantt-bar" title="${esc(`${x.titulo} • ${dateLabel(x.data_inicio)} a ${dateLabel(x.data_fim)} • ${fmt(x.percentual)}%`)}" style="left:${left}%;width:${Math.max(.8,width)}%"></span>`;
  };
  const statusClass=s=>s==='Concluída'?'done':s==='Atrasada'?'late':s==='Em andamento'?'run':'plan';
  $('#cronograma').innerHTML=`
    <div class="grid">
      ${kpi('Tarefas',fmt(total))}${kpi('Concluídas',fmt(done))}${kpi('Em andamento',fmt(running))}${kpi('Atrasadas',fmt(late))}${kpi('Avanço médio',fmt(avg)+'%')}
    </div>
    <div class="card">
      <div class="toolbar crono-toolbar">
        <button class="success" id="newTask">+ Nova tarefa</button>
        <input id="cronoSearch" value="${esc(state.cronoSearch||'')}" placeholder="Buscar código, tarefa ou responsável...">
        <select id="cronoStatus">
          ${['Todos','Planejada','Em andamento','Concluída','Atrasada'].map(v=>`<option value="${esc(v)}" ${v===statusFilter?'selected':''}>${esc(v)}</option>`).join('')}
        </select>
        <button class="secondary" id="printCrono">🖨️ Imprimir</button>
        <button class="secondary" id="exportCrono">Exportar CSV</button>
      </div>
      <div class="table-wrap">
        <table>
          ${tableHead(['Código','Tarefa','Início','Fim','Responsável','Prioridade','Avanço','Status','Ações'])}
          <tbody>${rows.map(x=>`<tr>
            <td>${esc(x.codigo||'—')}</td>
            <td><b>${esc(x.titulo)}</b>${x.dependencia_id?`<div class="muted">Depende de: ${esc(all.find(d=>d.id===x.dependencia_id)?.titulo||'tarefa removida')}</div>`:''}</td>
            <td>${esc(dateLabel(x.data_inicio))}</td><td>${esc(dateLabel(x.data_fim))}</td>
            <td>${esc(x.responsavel||'—')}</td><td>${esc(x.prioridade)}</td>
            <td><div class="task-progress"><i style="width:${Math.max(0,Math.min(100,num(x.percentual)))}%"></i></div><small>${fmt(x.percentual)}%</small></td>
            <td><span class="task-status ${statusClass(x.status)}">${esc(x.status)}</span></td>
            <td class="task-actions">
              <button class="mini" data-task-edit="${esc(x.id)}">Editar</button>
              <button class="mini" data-task-done="${esc(x.id)}">${x.status==='Concluída'?'Reabrir':'Concluir'}</button>
              <button class="danger mini" data-task-del="${esc(x.id)}">Excluir</button>
            </td>
          </tr>`).join('')||'<tr><td colspan="9" class="empty">Nenhuma tarefa encontrada.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
    <div class="card">
      <h3>Visão do cronograma</h3>
      <div class="gantt-wrap">
        <div class="gantt-axis"><span>${esc(dateLabel(min))}</span><span>${esc(dateLabel(max))}</span></div>
        <div class="gantt-track-header"><i style="left:${todayPos}%"></i><span style="left:${todayPos}%">Hoje</span></div>
        ${rows.map(x=>`<div class="gantt-row"><b>${esc(x.codigo?`${x.codigo} — `:'')}${esc(x.titulo)}</b><div class="gantt-track"><span class="gantt-today" style="left:${todayPos}%"></span>${barFor(x)}</div></div>`).join('')||'<div class="empty">Cadastre tarefas para visualizar o cronograma.</div>'}
      </div>
    </div>`;
  $('#newTask').onclick=()=>openTask();
  $('#cronoSearch').oninput=debounce(e=>{state.cronoSearch=e.target.value;renderCronograma();});
  $('#cronoStatus').onchange=e=>{state.cronoStatus=e.target.value;renderCronograma();};
  $('#printCrono').onclick=()=>window.print();
  $('#exportCrono').onclick=()=>download('cronograma.csv',toCSV(all.map(x=>({...x,obra_id:obra()?.id||''}))),'text/csv;charset=utf-8');
  $('#cronograma').onclick=async e=>{
    const edit=e.target.closest('[data-task-edit]'), doneBtn=e.target.closest('[data-task-done]'), del=e.target.closest('[data-task-del]');
    if(edit){openTask(all.find(x=>x.id===edit.dataset.taskEdit));return;}
    if(doneBtn){
      const x=all.find(x=>x.id===doneBtn.dataset.taskDone); if(!x)return;
      if(x.status==='Concluída'){x.status='Em andamento';x.percentual=Math.min(99,Math.max(1,num(x.percentual)));audit('reabrir','cronograma',x.id,{titulo:x.titulo});}
      else {x.status='Concluída';x.percentual=100;audit('concluir','cronograma',x.id,{titulo:x.titulo});}
      touch(); await save().catch(()=>{}); renderCronograma(); return;
    }
    if(del&&confirm('Excluir esta tarefa?')){
      state.moduleStore.cronograma=state.moduleStore.cronograma.filter(x=>x.id!==del.dataset.taskDel);
      state.moduleStore.cronograma.forEach(x=>{if(x.dependencia_id===del.dataset.taskDel)x.dependencia_id='';});
      audit('excluir','cronograma',del.dataset.taskDel);touch();await save().catch(()=>{});renderCronograma();
    }
  };
}
function openTask(x=null){
  const o=obra();
  if(!o){alert('Cadastre ou selecione uma obra antes de criar tarefas.');return;}
  const base=taskDefaults(x||{});
  const other=state.moduleStore.cronograma.filter(t=>t.obra_id===o.id&&t.id!==x?.id);
  const depOpts=[['','Nenhuma'],...other.map(t=>[t.id,`${t.codigo?`${t.codigo} — `:''}${t.titulo}`])];
  openModal(x?'Editar tarefa':'Nova tarefa',formGrid(
    field('tCod','Código','text',base.codigo,'maxlength="30"')+
    field('tProj','Projeto / Grupo','text',x?.projeto_grupo||'')+
    field('tTitle','Nome da Tarefa','text',base.titulo,'maxlength="120" required')+
    field('tIni','Data Início','date',base.data_inicio,'required')+
    field('tFim','Término Previsto','date',base.data_fim,'required')+
    field('tReal','Término Real (opcional)','date',x?.termino_real||'')+
    field('tResp','Responsável','text',base.responsavel,'maxlength="100"')+
    selectField('tStatus','Status',[['Planejada','Planejada'],['Em andamento','Em andamento'],['Concluída','Concluída'],['Atrasada','Atrasada']],base.status)+
    field('tPct','Avanço (%)','number',base.percentual,'min="0" max="100" step="1"')+
    selectField('tPri','Prioridade',[['Baixa','Baixa'],['Normal','Normal'],['Alta','Alta'],['Crítica','Crítica']],base.prioridade)+
    selectField('tDep','Precedência / Dependência',depOpts,base.dependencia_id)+
    selectField('tCor','Cor da Barra',[['verde','Verde'],['azul','Azul'],['laranja','Laranja'],['vermelho','Vermelho'],['roxo','Roxo'],['amarelo','Amarelo'],['rosa','Rosa'],['cinza','Cinza']],x?.cor||'verde')+
    field('tObs','Observações','text',base.observacoes,'maxlength="500"')
  ),async()=>{
    const titulo=$('#tTitle').value.trim(),ini=$('#tIni').value,fim=$('#tFim').value,pct=Math.max(0,Math.min(100,num($('#tPct').value)));
    if(!titulo)throw new Error('Informe o nome da tarefa.');
    if(!ini||!fim)throw new Error('Informe as datas inicial e final.');
    if(dateDiffDays(ini,fim)<0)throw new Error('A data final não pode ser anterior à data inicial.');
    if($('#tDep').value===x?.id)throw new Error('Uma tarefa não pode depender dela mesma.');
    const duplicateCode=$('#tCod').value.trim()&&other.some(t=>String(t.codigo).trim().toLowerCase()===$('#tCod').value.trim().toLowerCase());
    if(duplicateCode)throw new Error('Já existe uma tarefa com este código nesta obra.');
    const obj=x||{id:uid(),obra_id:o.id};
    const finalPct=$('#tStatus').value==='Concluída'?100:pct;
    const finalStatus=finalPct>=100?'Concluída':$('#tStatus').value;
    Object.assign(obj,{obra_id:o.id,codigo:$('#tCod').value.trim(),projeto_grupo:$('#tProj').value.trim(),titulo,data_inicio:ini,data_fim:fim,termino_real:$('#tReal').value,responsavel:$('#tResp').value.trim(),status:finalStatus,percentual:finalPct,prioridade:$('#tPri').value,dependencia_id:$('#tDep').value||'',cor:$('#tCor').value,observacoes:$('#tObs').value.trim()});
    if(!x)state.moduleStore.cronograma.push(obj);
    audit(x?'editar':'criar','cronograma',obj.id,{titulo:obj.titulo,status:obj.status,percentual:obj.percentual,projeto_grupo:obj.projeto_grupo});
  });
}

function exportExcelLike(name, rows, columns){
  const head=columns.map(c=>`<th>${esc(c[1])}</th>`).join('');
  const body=rows.map(r=>`<tr>${columns.map(c=>`<td>${esc(r[c[0]]==null?'':String(r[c[0]]))}</td>`).join('')}</tr>`).join('');
  const html=`<!doctype html><html><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-family:Arial}th,td{border:1px solid #999;padding:5px}th{font-weight:bold;background:#eee}</style></head><body><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  download(name,html,'application/vnd.ms-excel;charset=utf-8');
}
function dxfPairMap(text){
  const lines=text.replace(/\r/g,'').split('\n').map(x=>x.trim()); const out=[];
  for(let i=0;i<lines.length-1;i+=2){ const code=Number(lines[i]); if(Number.isFinite(code)) out.push([code,lines[i+1]||'']); }
  return out;
}
function parseDXF(text){
  const pairs=dxfPairMap(text), ents=[]; let inEnt=false, cur=null;
  for(const [c,v] of pairs){
    if(c===0){
      if(v==='ENTITIES'){inEnt=true;continue;}
      if(inEnt&&cur){ents.push(cur);cur=null;}
      if(inEnt&&['ENDSEC','EOF'].includes(v)){inEnt=false;continue;}
      if(inEnt)cur={type:v};
      continue;
    }
    if(!inEnt||!cur)continue;
    if(c===8)cur.layer=v;
    else if(c===1||c===3)cur.text=(cur.text?cur.text+' ': '')+v;
    else if(c===10)cur.x=Number(v);
    else if(c===20)cur.y=Number(v);
    else if(c===11)cur.x2=Number(v);
    else if(c===21)cur.y2=Number(v);
    else if(c===70)cur.flags=Number(v);
    else if(c===40)cur.height=Number(v);
  }
  if(cur)ents.push(cur);
  return ents;
}
function dxfTextCandidates(ents){
  return ents.filter(e=>['TEXT','MTEXT','ATTRIB'].includes(e.type)&&e.text).map(e=>({text:e.text.replace(/\\P/g,' '),layer:e.layer||'',x:e.x,y:e.y}));
}
function extractDimensionsFromText(text){
  const nums=[...String(text||'').matchAll(/(?:^|[^0-9])([0-9]{2,5}(?:[.,][0-9]{1,2})?)\s*(?:x|×|X)\s*([0-9]{2,5}(?:[.,][0-9]{1,2})?)(?:[^0-9]|$)/g)];
  if(nums[0])return {largura:num(nums[0][1].replace(',','.')),altura:num(nums[0][2].replace(',','.'))};
  return {largura:0,altura:0};
}
function importDXFForCTM(file){
  const r=new FileReader(); r.onload=async()=>{try{
    const ents=parseDXF(String(r.result||'')), texts=dxfTextCandidates(ents), o=obra(); if(!o)throw new Error('Selecione uma obra antes de importar DXF.');
    const refs=[]; for(const t of texts){const m=t.text.match(/\b[A-Z]{1,5}\d{1,4}(?:[-_/][A-Z0-9]+)*\b/i); if(m){const d=extractDimensionsFromText(t.text);refs.push({referencia:m[0].toUpperCase(),largura:d.largura,altura:d.altura,tipo:t.layer||'CTM',observacoes:t.text});}}
    const unique=[...new Map(refs.map(x=>[x.referencia,x])).values()]; if(!unique.length)throw new Error('Nenhuma referência legível foi encontrada no DXF.');
    let added=0,updated=0; for(const r of unique){let x=state.moduleStore.ctm.find(v=>v.obra_id===o.id&&String(v.referencia).toUpperCase()===r.referencia);if(!x){x={id:uid(),obra_id:o.id,referencia:r.referencia,tipo:r.tipo,quantidade:1,largura:r.largura,altura:r.altura,status:'Pendente',data:today(),observacoes:r.observacoes};state.moduleStore.ctm.push(x);added++;}else{Object.assign(x,{largura:r.largura||x.largura,altura:r.altura||x.altura,observacoes:r.observacoes||x.observacoes});updated++;}}
    audit('importar','dxf_ctm','',{arquivo:file.name,adicionados:added,atualizados:updated});touch();await save();renderCTM();alert(`DXF processado: ${added} novo(s), ${updated} atualizado(s).`);
  }catch(e){alert('Falha ao ler DXF: '+e.message)}}; r.readAsText(file);
}
function exportCTMAsDXF(rows){
  const out=['0','SECTION','2','ENTITIES'];
  rows.forEach(x=>{const w=num(x.largura),h=num(x.altura),ref=String(x.referencia||'CTM'); if(!w||!h)return; const pts=[[0,0],[w,0],[w,h],[0,h],[0,0]]; for(let i=0;i<4;i++){out.push('0','LINE','8',ref,'10',String(pts[i][0]),'20',String(pts[i][1]),'30','0','11',String(pts[i+1][0]),'21',String(pts[i+1][1]),'31','0');} out.push('0','TEXT','8',ref,'10','0','20',String(h+50),'40','25','1',ref);}); out.push('0','ENDSEC','0','EOF'); download('contramarco_ctm.dxf',out.join('\r\n'),'application/dxf');
}
function printAdvancedPayment(rows){
  const by={}; rows.forEach(x=>{const k=x.colaborador||'Sem colaborador';(by[k]??=[]).push(x)}); const body=Object.entries(by).map(([k,rs])=>`<h2>${esc(k)}</h2><table><tr><th>Data</th><th>Atividade</th><th>Ref.</th><th>Qtd</th><th>Total</th><th>Status</th></tr>${rs.map(x=>`<tr><td>${esc(x.data)}</td><td>${esc(x.atividade)}</td><td>${esc(x.referencia)}</td><td>${fmt(x.quantidade)}</td><td>${money(x.valor_total)}</td><td>${esc(x.status)}</td></tr>`).join('')}<tr><th colspan="4">Subtotal</th><th>${money(rs.reduce((a,x)=>a+num(x.valor_total),0))}</th><th></th></tr></table>`).join(''); const w=window.open('','_blank','width=1100,height=850'); if(!w)return; w.document.write(`<html><head><title>Pagamento de Produção</title><style>body{font-family:Arial;padding:30px}table{width:100%;border-collapse:collapse;margin-bottom:25px}th,td{border:1px solid #aaa;padding:6px}th{background:#eee;text-align:left}</style></head><body><h1>Pagamento de Produção — Relatório detalhado</h1>${body}<script>window.onload=()=>window.print()</script></body></html>`);w.document.close();
}
function printAdvancedFPDO(x){
  if(!x)return; const imgs=(x.anexos||[]).filter(a=>String(a.tipo||'').startsWith('image/')).map(a=>`<figure><img src="${a.data_url}" style="max-width:100%;max-height:600px"><figcaption>${esc(a.nome)}</figcaption></figure>`).join(''); const w=window.open('','_blank','width=1100,height=850');if(!w)return;w.document.write(`<html><head><title>FPDO ${esc(x.numero)}</title><style>body{font-family:Arial;padding:35px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #aaa;padding:7px;text-align:left}th{width:180px;background:#eee}figure{page-break-inside:avoid;text-align:center;margin:25px 0}img{object-fit:contain}</style></head><body><h1>RELATÓRIO FPDO</h1><table><tr><th>Nº</th><td>${esc(x.numero)}</td></tr><tr><th>Data</th><td>${esc(x.data)}</td></tr><tr><th>Cliente</th><td>${esc(x.cliente)}</td></tr><tr><th>Obra</th><td>${esc(x.obra_nome)}</td></tr><tr><th>Responsável</th><td>${esc(x.responsavel)}</td></tr><tr><th>Motivo</th><td>${esc(x.motivo)}</td></tr><tr><th>Serviço</th><td>${esc(x.servico)}</td></tr><tr><th>Histórico</th><td>${esc(x.historico)}</td></tr><tr><th>Observações</th><td>${esc(x.observacoes)}</td></tr></table><h2>Registro fotográfico</h2>${imgs||'<p>Sem fotografias anexadas.</p>'}<script>window.onload=()=>window.print()</script></body></html>`);w.document.close();
}


function openPagamento(x=null){
  const o=obra();
  if(!o){alert('Cadastre ou selecione uma obra antes de lançar pagamento.');return;}
  const opts=[['','Sem colaborador'],...state.db.colaboradores.map(c=>[c.id,c.nome])];
  const profs=Array.isArray(x?.profissionais)?x.profissionais.join(', '):(x?.profissionais||'');
  const ajud=Array.isArray(x?.ajudantes)?x.ajudantes.join(', '):(x?.ajudantes||'');
  const terc=Array.isArray(x?.terceirizados)?x.terceirizados.join(', '):(x?.terceirizados||'');
  openModal(x?'Editar pagamento':'Novo pagamento',formGrid(
    field('pData','Data da Tarefa','date',x?.data||today())+
    field('pMaterial','Material Instalado','text',x?.material||x?.atividade||'')+
    field('pM2','Instalação M²','number',x?.instalacao_m2??x?.quantidade??0,'step="0.01" min="0"')+
    field('pTaxaProf','Taxa Profissional (R$/m²)','number',x?.taxa_prof??6,'step="0.01" min="0"')+
    field('pTaxaAjud','Taxa Ajudante (R$/m²)','number',x?.taxa_ajud??4,'step="0.01" min="0"')+
    field('pProf','Profissional(is)','text',profs,'placeholder="Nomes separados por vírgula"')+
    field('pAjud','Ajudante(s)','text',ajud,'placeholder="Nomes separados por vírgula"')+
    field('pTerc','Terceirizado(s)','text',terc,'placeholder="Nomes separados por vírgula"')+
    selectField('pCol','Colaborador principal',opts,x?.colaborador_id||'')+
    field('pAtv','Atividade','text',x?.atividade||'')+
    field('pRef','Referência','text',x?.referencia||'')+
    field('pQtd','Quantidade','number',x?.quantidade??1)+
    field('pUnit','Valor unitário','number',x?.valor_unitario??0,'step="0.01" min="0"')+
    selectField('pStatus','Status',[['Pendente','Pendente'],['Pago','Pago'],['Cancelado','Cancelado']],x?.status||'Pendente')+
    field('pObs','Observações','text',x?.observacoes||'')
  ),async()=>{
    const q=num($('#pQtd').value),u=num($('#pUnit').value),m2=num($('#pM2').value);
    const tp=num($('#pTaxaProf').value),ta=num($('#pTaxaAjud').value);
    const profsArr=$('#pProf').value.split(',').map(v=>v.trim()).filter(Boolean);
    const ajudArr=$('#pAjud').value.split(',').map(v=>v.trim()).filter(Boolean);
    const tercArr=$('#pTerc').value.split(',').map(v=>v.trim()).filter(Boolean);
    const calculado=m2>0 ? m2*(tp*Math.max(1,profsArr.length)+ta*ajudArr.length) : q*u;
    const obj=x||{id:uid(),obra_id:o.id};
    Object.assign(obj,{
      obra_id:o.id,data:$('#pData').value,material:$('#pMaterial').value,instalacao_m2:m2,
      taxa_prof:tp,taxa_ajud:ta,profissionais:profsArr,ajudantes:ajudArr,terceirizados:tercArr,
      colaborador_id:$('#pCol').value||'',colaborador:state.db.colaboradores.find(c=>c.id===$('#pCol').value)?.nome||'',
      atividade:$('#pAtv').value,referencia:$('#pRef').value,quantidade:q,valor_unitario:u,
      valor_total:calculado,status:$('#pStatus').value,observacoes:$('#pObs').value
    });
    if(!x)state.moduleStore.pagamentos.push(obj);
    audit(x?'editar':'criar','pagamento',obj.id,{valor_total:obj.valor_total,instalacao_m2:obj.instalacao_m2});
  });
}

function openCTM(x=null){
  const o=obra();
  if(!o){alert('Cadastre ou selecione uma obra antes de cadastrar CTM.');return;}
  openModal(x?'Editar CTM':'Novo CTM',formGrid(
    field('cRef','Referência','text',x?.referencia||'')+
    field('cTipo','Tipo de Medida / CTM','text',x?.tipo||'')+
    field('cQtd','Qtd a Liberar','number',x?.quantidade??1,'min="0" step="1"')+
    field('cL','Medido L (mm)','number',x?.largura??0,'min="0" step="0.1"')+
    field('cA','Medido H (mm)','number',x?.altura??0,'min="0" step="0.1"')+
    field('cTol','Tolerância Diagonal (mm)','number',x?.tolerancia_diagonal??0,'min="0" step="0.1"')+
    field('cD1','Diagonal 1 (mm)','number',x?.diagonal1??0,'min="0" step="0.1"')+
    field('cD2','Diagonal 2 (mm)','number',x?.diagonal2??0,'min="0" step="0.1"')+
    field('cLocal','Local / Bloco','text',x?.local||'')+
    field('cConf','Conferente','text',x?.conferente||'')+
    field('cEscopo','Escopo','text',x?.escopo||'')+
    selectField('cStatus','Status',[['Pendente','Pendente'],['Em fabricação','Em fabricação'],['Liberado','Liberado'],['Instalado','Instalado']],x?.status||'Pendente')+
    field('cData','Data','date',x?.data||today())+
    field('cObs','Observações','text',x?.observacoes||'')
  ),async()=>{
    const obj=x||{id:uid(),obra_id:o.id};
    Object.assign(obj,{
      obra_id:o.id,referencia:$('#cRef').value,tipo:$('#cTipo').value,quantidade:num($('#cQtd').value),
      largura:num($('#cL').value),altura:num($('#cA').value),tolerancia_diagonal:num($('#cTol').value),
      diagonal1:num($('#cD1').value),diagonal2:num($('#cD2').value),local:$('#cLocal').value,
      conferente:$('#cConf').value,escopo:$('#cEscopo').value,status:$('#cStatus').value,
      data:$('#cData').value,observacoes:$('#cObs').value
    });
    if(!x)state.moduleStore.ctm.push(obj);
    audit(x?'editar':'criar','ctm',obj.id,{referencia:obj.referencia,status:obj.status});
  });
}


function printFPDO(x){if(!x)return;const w=window.open('','_blank','width=1000,height=800');if(!w)return;w.document.write(`<html><head><title>FPDO ${esc(x.numero)}</title><style>body{font-family:Arial;padding:35px;color:#111}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:8px}th{text-align:left;background:#eee}</style></head><body><h1>RELATÓRIO FPDO</h1><table><tr><th>Nº</th><td>${esc(x.numero)}</td></tr><tr><th>Data</th><td>${esc(x.data)}</td></tr><tr><th>Cliente</th><td>${esc(x.cliente)}</td></tr><tr><th>Obra</th><td>${esc(x.obra_nome)}</td></tr><tr><th>Responsável</th><td>${esc(x.responsavel)}</td></tr><tr><th>Motivo</th><td>${esc(x.motivo)}</td></tr><tr><th>Serviço</th><td>${esc(x.servico)}</td></tr><tr><th>Histórico</th><td>${esc(x.historico)}</td></tr><tr><th>Observações</th><td>${esc(x.observacoes)}</td></tr></table><script>window.onload=()=>window.print()</script></body></html>`);w.document.close();}


async function readProductionDocumentAdvanced(file){
  try{
    let text='';
    if(file.type==='application/pdf'){
      const pdfjs=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
      const pdf=await pdfjs.getDocument({data:await file.arrayBuffer()}).promise;
      for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),tc=await page.getTextContent();text+=tc.items.map(it=>it.str).join(' ')+'\n';}
    } else if(file.type.startsWith('image/')) text=await ocrImage(file); else throw new Error('Formato não suportado.');
    const parsed=parseProductionText(text,file.name); const o=obra(); if(!o)throw new Error('Selecione uma obra antes da leitura.');
    let added=0,updated=0;
    for(const r of parsed){const old=state.db.itens_producao.find(x=>x.obra_id===o.id&&String(x.referencia||'').toUpperCase()===r.referencia); if(old){Object.assign(old,{quantidade:r.quantidade||old.quantidade,largura_m:r.largura_m||old.largura_m,altura_m:r.altura_m||old.altura_m,area_total_m2:r.area_total_m2||old.area_total_m2,descricao:r.descricao||old.descricao});updated++;}else{state.db.itens_producao.push({id:uid(),obra_id:o.id,referencia:r.referencia,tipologia:r.descricao,localizacao:'',quantidade:r.quantidade,largura_m:r.largura_m,altura_m:r.altura_m,area_unitaria_m2:r.largura_m*r.altura_m,area_total_m2:r.area_total_m2,vidro:'',lista_corte:file.name,qtd_fem:0,qtd_fabricada:0,qtd_instalada:0,origem_documento:file.name});added++;}}
    audit('importar','pdf_ocr','',{arquivo:file.name,adicionados:added,atualizados:updated});touch();await save();render();alert(`Leitura concluída. ${added} novo(s), ${updated} atualizado(s).`);
  }catch(e){setServerStatus('Pronto',true);alert(`Falha na leitura automática: ${e.message}`)}
}
function renderProducao(){
  const xs=items(), q=state.search.trim().toLowerCase(); const f=xs.filter(x=>!q||JSON.stringify(x).toLowerCase().includes(q));
  const itemCols=[['referencia','Ref'],['tipologia','Tipologia'],['localizacao','Localização'],['quantidade','Qtd'],['largura_m','Largura m'],['altura_m','Altura m'],['area_total_m2','Área m²'],['qtd_fem','FEM'],['qtd_fabricada','Fab.'],['qtd_instalada','Inst.']];
  $('#producao').innerHTML=`<div class="card"><div class="toolbar"><input id="gridSearch" value="${esc(state.search||'')}" placeholder="Filtrar referência, tipologia, localização..."><button class="success" id="addItem">+ Adicionar Item</button><button class="secondary" id="importItems">Importar CSV/JSON</button><button class="secondary" id="importExcel">Importar Excel</button><button class="secondary" id="readPdf">📐 Ler PDF/Imagem (OCR)</button><button class="secondary" id="printItems">🖨️ Imprimir</button><button class="secondary" id="exportItems">Exportar CSV</button><input id="pdfReaderInput" type="file" accept="application/pdf,image/png,image/jpeg" hidden></div><div class="notice">Leitura automática: PDF textual ou imagem (OCR). O sistema tenta identificar referência, descrição, quantidade e dimensões. Revise os dados antes de usar na produção.</div><div class="table-wrap"><table>${tableHead([...itemCols.map(x=>x[1]),'Ações'])}<tbody>${f.map(x=>`<tr>${itemCols.map(([k])=>`<td>${esc(['quantidade','largura_m','altura_m','area_total_m2','qtd_fem','qtd_fabricada','qtd_instalada'].includes(k)?fmt(x[k]):x[k])}</td>`).join('')}<td><button class="mini" data-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-del="${esc(x.id)}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="10" class="empty">Nenhum item.</td></tr>'}</tbody></table></div></div>`;
  $('#gridSearch').oninput=debounce(e=>{state.search=e.target.value;renderProducao()}); $('#addItem').onclick=()=>openItem(); $('#importItems').onclick=importItemsFile;
  $('#importExcel').onclick=async()=>{try{await loadScriptOnce('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',()=>window.XLSX);const input=document.createElement('input');input.type='file';input.accept='.xlsx,.xls';input.onchange=async()=>{const f=input.files?.[0];if(!f)return;const data=await f.arrayBuffer(),wb=XLSX.read(data,{type:'array'}),rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:''}),o=obra();if(!o)throw new Error('Selecione uma obra.');rows.forEach(r=>state.db.itens_producao.push({id:uid(),obra_id:o.id,referencia:r.Referencia||r.REF||r.referencia||'',tipologia:r.Tipologia||r.Descrição||r.Descricao||'',localizacao:r.Localização||r.Localizacao||'',quantidade:num(r.Quantidade||r.Qtd||1),largura_m:num(r.Largura||r.largura_m)/1000,altura_m:num(r.Altura||r.altura_m)/1000,area_total_m2:num(r['Área Total']||r.area_total_m2),qtd_fem:0,qtd_fabricada:0,qtd_instalada:0}));audit('importar','excel_producao','',{arquivo:f.name,registros:rows.length});touch();await save();render();alert(`${rows.length} item(ns) importado(s).`)};input.click()}catch(e){alert('Falha ao importar Excel: '+e.message)}};
  $('#readPdf').onclick=()=>$('#pdfReaderInput').click(); $('#pdfReaderInput').onchange=()=>{const f=$('#pdfReaderInput').files?.[0];if(f)readProductionDocumentAdvanced(f)};
  $('#printItems').onclick=()=>printRows(`Produção — ${obra()?.nome||''}`,f,itemCols); $('#exportItems').onclick=()=>download('itens_producao.csv',toCSV(f),'text/csv;charset=utf-8');
  $('#producao').onclick=async e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-del]');if(edit)openItem(state.db.itens_producao.find(x=>x.id===edit.dataset.edit));if(del&&confirm('Excluir este item de produção?')){state.db.itens_producao=state.db.itens_producao.filter(x=>x.id!==del.dataset.del);touch();await save().catch(()=>{});}};
}
function renderPagamento(){
  const rows=moduleRows('pagamentos').sort((a,b)=>String(b.data||'').localeCompare(String(a.data||''))), total=rows.reduce((s,x)=>s+num(x.valor_total),0), paid=rows.filter(x=>x.status==='Pago').reduce((s,x)=>s+num(x.valor_total),0), pending=rows.filter(x=>x.status==='Pendente').reduce((s,x)=>s+num(x.valor_total),0), cancelled=rows.filter(x=>x.status==='Cancelado').reduce((s,x)=>s+num(x.valor_total),0), by={}; rows.forEach(x=>by[x.colaborador||'Sem colaborador']=(by[x.colaborador||'Sem colaborador']||0)+num(x.valor_total));
  $('#pagamento').innerHTML=`<div class="grid">${kpi('Lançamentos',rows.length)}${kpi('Total',money(total))}${kpi('Pago',money(paid))}${kpi('Pendente',money(pending))}${kpi('Cancelado',money(cancelled))}</div><div class="card"><div class="toolbar"><button class="success" id="newPgto">+ Novo lançamento</button><button class="secondary" id="importPgto">Importar CSV</button><button class="secondary" id="exportPgto">Exportar CSV</button><button class="secondary" id="excelPgto">Excel</button><button class="secondary" id="detailPgto">Relatório detalhado</button><button class="secondary" id="backupPgto">📤 Backup</button><button class="secondary" id="restorePgto">📥 Restaurar</button><button class="secondary" id="printPgto">🖨️ Imprimir</button></div><div class="table-wrap"><table>${tableHead(['Data','Colaborador','Atividade','Referência','Qtd','Unitário','Total','Status','Ações'])}<tbody>${rows.map(x=>`<tr><td>${esc(x.data)}</td><td>${esc(x.colaborador)}</td><td>${esc(x.atividade)}</td><td>${esc(x.referencia)}</td><td>${fmt(x.quantidade)}</td><td>${money(x.valor_unitario)}</td><td>${money(x.valor_total)}</td><td>${esc(x.status)}</td><td><button class="mini" data-pgto-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-pgto-del="${esc(x.id)}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="9" class="empty">Nenhum lançamento.</td></tr>'}</tbody></table></div></div><div class="card"><h3>Resumo por colaborador</h3><div class="table-wrap"><table>${tableHead(['Colaborador','Total'])}<tbody>${Object.entries(by).map(([n,v])=>`<tr><td>${esc(n)}</td><td>${money(v)}</td></tr>`).join('')||'<tr><td colspan="2" class="empty">Sem dados.</td></tr>'}</tbody></table></div></div>`;
  $('#newPgto').onclick=()=>openPagamento();$('#excelPgto').onclick=()=>exportExcelLike('pagamento_producao.xls',rows,[['data','Data'],['material','Material'],['instalacao_m2','Instalação M²'],['profissionais','Profissional(is)'],['ajudantes','Ajudante(s)'],['terceirizados','Terceirizado(s)'],['taxa_prof','Taxa Prof.'],['taxa_ajud','Taxa Ajud.'],['valor_total','Valor Total'],['status','Status']]);$('#detailPgto').onclick=()=>printAdvancedPayment(rows);$('#backupPgto').onclick=()=>parityDownloadBackup();$('#restorePgto').onclick=()=>parityChooseImport();$('#excelPgto').onclick=()=>exportExcelLike('pagamento_producao.xls',rows,[['data','Data'],['colaborador','Colaborador'],['atividade','Atividade'],['referencia','Referência'],['quantidade','Qtd'],['valor_unitario','Unitário'],['valor_total','Total'],['status','Status']]);$('#detailPgto').onclick=()=>printAdvancedPayment(rows);$('#importPgto').onclick=()=>importModuleCSV('pagamentos',[['data','Data'],['colaborador','Colaborador'],['atividade','Atividade'],['referencia','Referência'],['quantidade','Quantidade','number'],['valor_unitario','Valor Unitário','number'],['valor_total','Valor Total','number'],['status','Status']], 'Pagamento');$('#exportPgto').onclick=()=>download('pagamento_producao.csv',toCSV(rows),'text/csv;charset=utf-8');$('#printPgto').onclick=()=>printRows('Pagamento de Produção',rows,[['data','Data'],['colaborador','Colaborador'],['atividade','Atividade'],['referencia','Referência'],['quantidade','Qtd'],['valor_total','Total'],['status','Status']]);
  $('#pagamento').onclick=async e=>{const a=e.target.closest('[data-pgto-edit]'),d=e.target.closest('[data-pgto-del]');if(a)openPagamento(rows.find(x=>x.id===a.dataset.pgtoEdit));if(d&&confirm('Excluir este lançamento?')){state.moduleStore.pagamentos=state.moduleStore.pagamentos.filter(x=>x.id!==d.dataset.pgtoDel);audit('excluir','pagamento',d.dataset.pgtoDel);touch();await save().catch(()=>{});}};
}
function renderCTM(){
  const rows=moduleRows('ctm'),total=rows.reduce((s,x)=>s+num(x.quantidade),0);$('#ctm').innerHTML=`<div class="grid">${kpi('Registros',rows.length)}${kpi('Quantidade',fmt(total))}${kpi('Liberados',fmt(rows.filter(x=>x.status==='Liberado').reduce((s,x)=>s+num(x.quantidade),0)))}${kpi('Instalados',fmt(rows.filter(x=>x.status==='Instalado').reduce((s,x)=>s+num(x.quantidade),0)))}</div><div class="card"><div class="toolbar"><button class="success" id="newCtm">+ Novo CTM</button><button class="secondary" id="importCtm">Importar CSV</button><button class="secondary" id="importDxfCtm">Importar DXF</button><button class="secondary" id="exportCtm">Exportar CSV</button><button class="secondary" id="excelCtm">Excel</button><button class="secondary" id="exportDxfCtm">Exportar DXF</button><button class="secondary" id="printCtm">🖨️ Imprimir</button><input id="dxfCtmInput" type="file" accept=".dxf,text/plain" hidden></div><div class="table-wrap"><table>${tableHead(['Ref','Tipo','Qtd','Largura','Altura','Status','Data','Ações'])}<tbody>${rows.map(x=>`<tr><td>${esc(x.referencia)}</td><td>${esc(x.tipo)}</td><td>${fmt(x.quantidade)}</td><td>${fmt(x.largura)}</td><td>${fmt(x.altura)}</td><td>${esc(x.status)}</td><td>${esc(x.data)}</td><td><button class="mini" data-ctm-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-ctm-del="${esc(x.id)}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="8" class="empty">Nenhum contramarco cadastrado.</td></tr>'}</tbody></table></div></div>`;$('#newCtm').onclick=()=>openCTM();$('#importDxfCtm').onclick=()=>$('#dxfCtmInput').click();$('#dxfCtmInput').onchange=e=>{const f=e.target.files?.[0];if(f)importDXFForCTM(f);e.target.value='';};$('#excelCtm').onclick=()=>exportExcelLike('contramarco_ctm.xls',rows,[['referencia','Referência'],['tipo','Tipo'],['quantidade','Qtd'],['largura','Largura'],['altura','Altura'],['status','Status'],['data','Data']]);$('#exportDxfCtm').onclick=()=>exportCTMAsDXF(rows);$('#importCtm').onclick=()=>importModuleCSV('ctm',[['referencia','Referência'],['tipo','Tipo'],['quantidade','Quantidade','number'],['largura','Largura','number'],['altura','Altura','number'],['status','Status'],['data','Data'],['observacoes','Observações']], 'CTM');$('#exportCtm').onclick=()=>download('contramarco_ctm.csv',toCSV(rows),'text/csv;charset=utf-8');$('#printCtm').onclick=()=>printRows('Contramarco CTM',rows,[['referencia','Referência'],['tipo','Tipo'],['quantidade','Qtd'],['largura','Largura'],['altura','Altura'],['status','Status'],['data','Data']]);$('#ctm').onclick=async e=>{const a=e.target.closest('[data-ctm-edit]'),d=e.target.closest('[data-ctm-del]');if(a)openCTM(rows.find(x=>x.id===a.dataset.ctmEdit));if(d&&confirm('Excluir este CTM?')){state.moduleStore.ctm=state.moduleStore.ctm.filter(x=>x.id!==d.dataset.ctmDel);audit('excluir','ctm',d.dataset.ctmDel);touch();await save().catch(()=>{});}};
}
function renderFPDO(){
  const rows=moduleRows('fpdo').sort((a,b)=>String(b.data||'').localeCompare(String(a.data||'')));$('#fpdo').innerHTML=`<div class="grid">${kpi('Relatórios',rows.length)}${kpi('Este mês',rows.filter(x=>String(x.data||'').slice(0,7)===today().slice(0,7)).length)}${kpi('Com anexos',rows.filter(x=>Array.isArray(x.anexos)&&x.anexos.length).length)}</div><div class="card"><div class="toolbar"><button class="success" id="newFpdo">+ Novo relatório</button><button class="secondary" id="importFpdo">Importar CSV</button><button class="secondary" id="exportFpdo">Exportar CSV</button><button class="secondary" id="excelFpdo">Excel</button><button class="secondary" id="printAllFpdo">🖨️ Imprimir</button></div><div class="table-wrap"><table>${tableHead(['Nº','Data','Cliente','Obra','Responsável','Serviço','Anexos','Ações'])}<tbody>${rows.map(x=>`<tr><td>${esc(x.numero)}</td><td>${esc(x.data)}</td><td>${esc(x.cliente)}</td><td>${esc(x.obra_nome)}</td><td>${esc(x.responsavel)}</td><td>${esc(x.servico)}</td><td>${fmt((x.anexos||[]).length)}</td><td><button class="mini" data-fpdo-edit="${esc(x.id)}">Editar</button> <button class="mini" data-fpdo-print="${esc(x.id)}">Imprimir</button> <button class="danger mini" data-fpdo-del="${esc(x.id)}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="8" class="empty">Nenhum relatório FPDO.</td></tr>'}</tbody></table></div></div>`;$('#newFpdo').onclick=()=>openFPDO();$('#excelFpdo').onclick=()=>exportExcelLike('relatorios_fpdo.xls',rows,[['numero','Número'],['data','Data'],['cliente','Cliente'],['obra_nome','Obra'],['responsavel','Responsável'],['servico','Serviço'],['motivo','Motivo'],['historico','Histórico'],['observacoes','Observações']]);$('#printAllFpdo').onclick=()=>printAdvancedFPDO(rows[0]);$('#excelFpdo').onclick=()=>exportExcelLike('relatorios_fpdo.xls',rows,[['numero','Número'],['data','Data'],['cliente','Cliente'],['obra_nome','Obra'],['responsavel','Responsável'],['servico','Serviço'],['motivo','Motivo'],['historico','Histórico'],['observacoes','Observações']]);$('#importFpdo').onclick=()=>importModuleCSV('fpdo',[['numero','Número'],['data','Data'],['cliente','Cliente'],['obra_nome','Obra'],['responsavel','Responsável'],['motivo','Motivo'],['servico','Serviço'],['historico','Histórico'],['observacoes','Observações']], 'FPDO');$('#exportFpdo').onclick=()=>download('relatorios_fpdo.csv',toCSV(rows),'text/csv;charset=utf-8');$('#fpdo').onclick=async e=>{const a=e.target.closest('[data-fpdo-edit]'),p=e.target.closest('[data-fpdo-print]'),d=e.target.closest('[data-fpdo-del]');if(a)openFPDO(rows.find(x=>x.id===a.dataset.fpdoEdit));if(p)printFPDO(rows.find(x=>x.id===p.dataset.fpdoPrint));if(d&&confirm('Excluir este relatório?')){state.moduleStore.fpdo=state.moduleStore.fpdo.filter(x=>x.id!==d.dataset.fpdoDel);audit('excluir','fpdo',d.dataset.fpdoDel);touch();await save().catch(()=>{});}};
}
function openFPDO(x=null){const o=obra();if(!o){alert('Cadastre ou selecione uma obra antes de criar o FPDO.');return;}openModal(x?'Editar FPDO':'Novo FPDO',formGrid(field('fNum','Número','text',x?.numero||'')+field('fData','Data','date',x?.data||today())+field('fCli','Cliente','text',x?.cliente||o.cliente||'')+field('fObra','Obra','text',x?.obra_nome||o.nome||'')+field('fResp','Responsável','text',x?.responsavel||'')+field('fMot','Motivo','text',x?.motivo||'')+field('fServ','Serviço','text',x?.servico||'')+field('fHist','Histórico','text',x?.historico||'')+field('fObs','Observações','text',x?.observacoes||'')+`<div class="field"><label>Anexar fotos/documentos</label><input id="fFiles" type="file" multiple accept="image/*,.pdf"></div>`),async()=>{const obj=x||{id:uid(),obra_id:o.id,anexos:[]};Object.assign(obj,{obra_id:o.id,numero:$('#fNum').value,data:$('#fData').value,cliente:$('#fCli').value,obra_nome:$('#fObra').value,responsavel:$('#fResp').value,motivo:$('#fMot').value,servico:$('#fServ').value,historico:$('#fHist').value,observacoes:$('#fObs').value});const files=[...($('#fFiles')?.files||[])];obj.anexos=Array.isArray(obj.anexos)?obj.anexos:[];for(const file of files){if(file.size>2*1024*1024)continue;obj.anexos.push({id:uid(),nome:file.name,tipo:file.type,tamanho:file.size,data_url:await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file)})});}if(!x)state.moduleStore.fpdo.push(obj);audit(x?'editar':'criar','fpdo',obj.id,{numero:obj.numero,anexos:obj.anexos.length});});}
function renderAdmin(){
  const us=state.moduleStore.usuarios,logs=state.moduleStore.audit.slice(0,30),modules=Object.keys(titles).filter(k=>!['dashboard','config','admin'].includes(k));$('#admin').innerHTML=`<div class="grid">${kpi('Usuários',us.length)}${kpi('Administradores',us.filter(x=>x.tipo==='Administrador').length)}${kpi('Eventos',state.moduleStore.audit.length)}</div><div class="card"><div class="toolbar"><button class="success" id="newUser">+ Novo usuário</button><button class="secondary" id="exportAudit">Exportar histórico</button><button class="secondary" id="exportPerm">Exportar permissões</button></div><div class="table-wrap"><table>${tableHead(['Nome','E-mail','Tipo','Ativo','Ações'])}<tbody>${us.map(x=>`<tr><td>${esc(x.nome)}</td><td>${esc(x.email)}</td><td>${esc(x.tipo)}</td><td>${x.ativo!==false?'Sim':'Não'}</td><td><button class="mini" data-user-edit="${esc(x.id)}">Editar</button> <button class="danger mini" data-user-del="${esc(x.id)}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="5" class="empty">Nenhum usuário cadastrado.</td></tr>'}</tbody></table></div></div><div class="card"><h3>Permissões por módulo</h3><div class="table-wrap"><table><thead><tr><th>Usuário</th>${modules.map(m=>`<th>${esc(titles[m][0])}</th>`).join('')}</tr></thead><tbody>${us.map(u=>`<tr><td>${esc(u.nome)}</td>${modules.map(m=>{const p=state.moduleStore.permissoes.find(v=>v.usuario_id===u.id&&v.modulo===m);return `<td><input type="checkbox" data-perm-user="${esc(u.id)}" data-perm-mod="${esc(m)}" ${p?.permitido!==false?'checked':''}></td>`}).join('')}</tr>`).join('')||'<tr><td colspan="20">Cadastre usuários para configurar permissões.</td></tr>'}</tbody></table></div></div><div class="card"><h3>Histórico de alterações</h3><div class="table-wrap"><table>${tableHead(['Data','Ação','Módulo','Detalhes'])}<tbody>${logs.map(x=>`<tr><td>${esc(x.created_at)}</td><td>${esc(x.action)}</td><td>${esc(x.entity)}</td><td>${esc(JSON.stringify(x.details||{}))}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">Nenhum evento.</td></tr>'}</tbody></table></div></div>`;
  $('#newUser').onclick=()=>openUser();$('#exportAudit').onclick=()=>download('historico_ado.csv',toCSV(state.moduleStore.audit),'text/csv;charset=utf-8');$('#exportPerm').onclick=()=>download('permissoes_ado.csv',toCSV(state.moduleStore.permissoes),'text/csv;charset=utf-8');$('#admin').onclick=async e=>{const a=e.target.closest('[data-user-edit]'),d=e.target.closest('[data-user-del]'),p=e.target.closest('[data-perm-user]');if(a)openUser(us.find(x=>x.id===a.dataset.userEdit));if(d&&confirm('Excluir usuário?')){state.moduleStore.usuarios=state.moduleStore.usuarios.filter(x=>x.id!==d.dataset.userDel);state.moduleStore.permissoes=state.moduleStore.permissoes.filter(x=>x.usuario_id!==d.dataset.userDel);audit('excluir','usuario',d.dataset.userDel);touch();await save().catch(()=>{});}if(p){const user=p.dataset.permUser,mod=p.dataset.permMod;let row=state.moduleStore.permissoes.find(x=>x.usuario_id===user&&x.modulo===mod);if(!row){row={id:uid(),usuario_id:user,modulo:mod,permitido:p.checked};state.moduleStore.permissoes.push(row)}else row.permitido=p.checked;audit('permissao','admin',user,{modulo:mod,permitido:p.checked});touch();await save().catch(()=>{});}};
}
function openUser(x=null){
  const modules=Object.keys(titles).filter(k=>!['dashboard','config','admin'].includes(k));
  const selected=new Set((state.moduleStore.permissoes||[]).filter(p=>p.usuario_id===x?.id&&p.permitido!==false).map(p=>p.modulo));
  const checks=`<div class="field"><label>Módulos autorizados</label><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">${modules.map(k=>`<label style="display:flex;gap:6px;align-items:center;font-weight:400"><input type="checkbox" class="uPerm" value="${k}" ${selected.has(k)?'checked':''}> ${esc(titles[k]?.[0]||k)}</label>`).join('')}</div></div>`;
  openModal(x?'Editar usuário':'Novo usuário',formGrid(field('uNome','Nome completo','text',x?.nome||'','required')+field('uEmail','E-mail / Usuário','email',x?.email||'','required')+selectField('uTipo','Tipo de acesso',[['Administrador','Administrador'],['Gestor','Gestor'],['Somente consulta','Somente consulta']],x?.tipo||'Somente consulta')+field('uSenha','Senha','password',x?.senha||'','minlength="6" autocomplete="new-password"')+selectField('uAtivo','Ativo',[['true','Sim'],['false','Não']],String(x?.ativo!==false)))+checks,async()=>{
    const senha=$('#uSenha').value;
    if(senha && senha.length<6) throw new Error('A senha deve ter no mínimo 6 caracteres.');
    const obj=x||{id:uid()};
    Object.assign(obj,{nome:$('#uNome').value.trim(),email:$('#uEmail').value.trim(),tipo:$('#uTipo').value,ativo:$('#uAtivo').value==='true',senha:senha||x?.senha||''});
    if(!obj.nome||!obj.email) throw new Error('Nome e e-mail são obrigatórios.');
    if(!x) state.moduleStore.usuarios.push(obj);
    state.moduleStore.permissoes=state.moduleStore.permissoes.filter(p=>p.usuario_id!==obj.id);
    [...document.querySelectorAll('.uPerm:checked')].map(e=>e.value).forEach(mod=>state.moduleStore.permissoes.push({id:uid(),usuario_id:obj.id,modulo:mod,permitido:true}));
    audit(x?'editar':'criar','usuario',obj.id,{email:obj.email,tipo:obj.tipo,permissoes:[...document.querySelectorAll('.uPerm:checked')].map(e=>e.value)});
  });
}

/* ================================================================
   ADO — CAMADA DE PARIDADE FUNCIONAL COM O PAINEL ANTIGO
   Importa funções/formatos antigos sem substituir a arquitetura nova.
================================================================ */
function parityPackage(){
  if(!state.db) return {db:{},revision:state.revision||0,exported_at:new Date().toISOString(),source:"ADO_NOVA_ARQUITETURA"};
  persistModuleStore();
  return {db:JSON.parse(JSON.stringify(state.db)),revision:state.revision||0,exported_at:new Date().toISOString(),source:"ADO_NOVA_ARQUITETURA"};
}
function parityDownloadBackup(){
  const p=parityPackage();
  download(`Banco_Obras_ADO_${new Date().toISOString().slice(0,10)}.json`,JSON.stringify(p,null,2),"application/json;charset=utf-8");
  audit("exportar","backup","",{tipo:"backup_local"});
}
function parityReadPackage(raw){
  let p=raw;
  if(p?.db && typeof p.db==="object" && !Array.isArray(p.db)) p=p.db;
  if(Array.isArray(p)) p={obras:p};
  return p||{};
}
function parityLegacyToCurrent(raw){
  const legacy=parityReadPackage(raw);
  const out=normalizeDB(legacy);
  const moduleStore=normalizeModuleStore(out);
  const legacyObras=Array.isArray(legacy.obras)?legacy.obras:[];
  const topItems=Array.isArray(legacy.itens)?legacy.itens:(Array.isArray(legacy.itens_producao)?legacy.itens_producao:[]);
  const topReceb=Array.isArray(legacy.recebimentos)?legacy.recebimentos:[];
  const topCol=Array.isArray(legacy.colaboradores)?legacy.colaboradores:[];
  const topMed=Array.isArray(legacy.medicoes)?legacy.medicoes:[];
  const topCC=Array.isArray(legacy.centros_custo)?legacy.centros_custo:[];
  const topLanc=Array.isArray(legacy.lancamentos_cc)?legacy.lancamentos_cc:[];
  const currentIds=new Set(out.obras.map(x=>x.id));
  for(const lo of legacyObras){
    const oid=lo.id||uid();
    if(currentIds.has(oid)) continue;
    out.obras.push({
      id:oid,nome:lo.nome||lo.nomeObra||lo.obra||lo.titulo||"Obra recuperada",
      cliente:lo.cliente||lo.contratante||"",endereco:lo.endereco||lo.local||"",
      regiao:lo.regiao||lo.cidade||"",contrato_valor:num(lo.contrato_valor??lo.valorContrato??lo.valor_contrato??0),
      contrato_m2:num(lo.contrato_m2??lo.m2_contrato??0),status:lo.status||"Em Andamento"
    });
  }
  const obraByName=new Map(out.obras.map(o=>[String(o.nome||"").trim().toLowerCase(),o.id]));
  function resolveObraId(r){
    if(r?.obra_id && out.obras.some(o=>o.id===r.obra_id)) return r.obra_id;
    const n=String(r?.obra||r?.nome_obra||r?.obra_nome||"").trim().toLowerCase();
    if(n&&obraByName.has(n)) return obraByName.get(n);
    return out.obras[0]?.id||"";
  }
  function addItem(it,oid){
    const x={
      id:it.id||uid(),obra_id:oid,referencia:it.referencia||it.ref||it.codigo||"",
      tipologia:it.tipologia||it.descricao||it.descricao_tipologia||it.tipo||"",
      localizacao:it.localizacao||it.local||"",
      quantidade:num(it.quantidade??it.qtd??it.qtd_total??1),
      largura_m:num(it.largura_m??it.largura??it.dimensoes?.largura??0),
      altura_m:num(it.altura_m??it.altura??it.dimensoes?.altura??0),
      area_unitaria_m2:num(it.area_unitaria_m2??it.area_unitaria??0),
      area_total_m2:num(it.area_total_m2??it.areaTotal??it.area_total??0),
      vidro:it.vidro||it.vidros||"",lista_corte:it.lista_corte||it.listaCorte||it.numero_lista_corte||"",
      qtd_fem:num(it.qtd_fem??it.qtdLiberada??it.qtd_liberada??0),
      qtd_fabricada:num(it.qtd_fabricada??it.qtdFabricada??0),
      qtd_instalada:num(it.qtd_instalada??it.qtdInstalada??0)
    };
    if(!x.area_total_m2 && x.area_unitaria_m2)x.area_total_m2=x.area_unitaria_m2*x.quantidade;
    if(!x.area_unitaria_m2 && x.largura_m && x.altura_m)x.area_unitaria_m2=x.largura_m*x.altura_m;
    if(!x.area_total_m2 && x.largura_m && x.altura_m)x.area_total_m2=x.largura_m*x.altura_m*x.quantidade;
    if(!out.itens_producao.some(v=>v.id===x.id))out.itens_producao.push(x);
  }
  for(const lo of legacyObras){
    const oid=out.obras.find(o=>o.id===lo.id)?.id||resolveObraId(lo);
    for(const it of (Array.isArray(lo.itens)?lo.itens:[]))addItem(it,oid);
    for(const r of (Array.isArray(lo.recebimentos)?lo.recebimentos:[])) topReceb.push({...r,obra_id:r.obra_id||oid});
  }
  for(const it of topItems) addItem(it,resolveObraId(it));
  for(const r of topReceb){
    const x={...r,id:r.id||uid(),obra_id:resolveObraId(r)};
    if(!out.recebimentos.some(v=>v.id===x.id))out.recebimentos.push(x);
  }
  for(const c of topCol){
    const x={...c,id:c.id||uid(),nome:c.nome||c.name||"",funcao:c.funcao||c.cargo||"",empresa:c.empresa||"",regiao:c.regiao||"",obra_id:c.obra_id||resolveObraId(c)};
    if(!out.colaboradores.some(v=>v.id===x.id))out.colaboradores.push(x);
  }
  for(const m of topMed){const x={...m,id:m.id||uid(),obra_id:resolveObraId(m)};if(!out.medicoes.some(v=>v.id===x.id))out.medicoes.push(x);}
  for(const c of topCC){const x={...c,id:c.id||uid()};if(!out.centros_custo.some(v=>v.id===x.id))out.centros_custo.push(x);}
  for(const l of topLanc){const x={...l,id:l.id||uid(),obra_id:resolveObraId(l)};if(!out.lancamentos_cc.some(v=>v.id===x.id))out.lancamentos_cc.push(x);}
  const legacyModules=legacy.moduleStore||{};
  for(const key of ["cronograma","pagamentos","ctm","fpdo","usuarios","permissoes","audit"]){
    const rows=Array.isArray(legacy[key])?legacy[key]:(Array.isArray(legacyModules[key])?legacyModules[key]:[]);
    if(rows.length) moduleStore[key]=rows.map(v=>({...v,id:v.id||uid(),obra_id:v.obra_id||resolveObraId(v)}));
  }
  return {db:out,moduleStore};
}
async function parityImportFile(file){
  if(!file)return;
  try{
    const raw=JSON.parse(await file.text());
    const converted=parityLegacyToCurrent(raw);
    if(!converted.db.obras.length && !converted.db.itens_producao.length) throw new Error("Nenhuma obra ou item de produção reconhecido.");
    const backup=parityPackage();
    try{localStorage.setItem("ADO_PRE_IMPORT_"+Date.now(),JSON.stringify(backup));}catch{}
    state.db=converted.db;
    state.moduleStore=converted.moduleStore;
    state.activeObra=state.db.obras[0]?.id||"";
    touch(); await save(); render();
    alert(`Importação concluída.\n\nObras: ${state.db.obras.length}\nItens de produção: ${state.db.itens_producao.length}\nRecebimentos: ${state.db.recebimentos.length}\nO banco anterior foi preservado localmente.`);
  }catch(e){alert("Falha ao importar/recuperar banco: "+(e.message||e));}
}
function parityChooseImport(){
  const input=document.createElement("input"); input.type="file"; input.accept=".json,application/json";
  input.onchange=()=>parityImportFile(input.files?.[0]); input.click();
}
function parityLoadCloud(){
  load().catch(e=>alert("Não foi possível carregar o banco da nuvem/servidor: "+e.message));
}
function paritySaveNow(){
  save().catch(()=>{});
}
function parityOldRecovery(){
  const keys=["obrasDB","obrasDB_v2","obrasDB_v3","obrasDB_v4","obrasDB_v5","obrasDB_v6","obrasDB_v7","obrasDB_v8","painel_obras_dados"];
  const rows=[];
  for(const key of keys){
    try{
      const raw=localStorage.getItem(key); if(!raw)continue;
      const parsed=JSON.parse(raw), legacy=parityReadPackage(parsed);
      const obras=Array.isArray(legacy.obras)?legacy.obras:[];
      let itens=Array.isArray(legacy.itens)?legacy.itens.length:Array.isArray(legacy.itens_producao)?legacy.itens_producao.length:0;
      let receb=Array.isArray(legacy.recebimentos)?legacy.recebimentos.length:0;
      for(const o of obras){itens+=Array.isArray(o.itens)?o.itens.length:0;receb+=Array.isArray(o.recebimentos)?o.recebimentos.length:0;}
      rows.push({key,obras:obras.length,itens,receb});
    }catch{}
  }
  if(!rows.length){alert("Nenhuma versão antiga do banco foi encontrada neste navegador.");return;}
  openModal("Recuperar Dados Antigos",`<p>Foram encontradas <b>${rows.length}</b> versões locais antigas. A recuperação converte os dados para o banco da arquitetura nova.</p><div class="table-wrap"><table>${tableHead(["Versão","Obras","Itens","Recebimentos","Ação"])}<tbody>${rows.map(r=>`<tr><td>${esc(r.key)}</td><td>${r.obras}</td><td>${r.itens}</td><td>${r.receb}</td><td><button class="mini" data-recover-key="${esc(r.key)}">Recuperar</button></td></tr>`).join("")}</tbody></table></div>`,async()=>{});
  $("#modalSave").style.display="none";
  $("#modalBody").onclick=async e=>{
    const b=e.target.closest("[data-recover-key]"); if(!b)return;
    const key=b.dataset.recoverKey;
    try{
      const raw=JSON.parse(localStorage.getItem(key)); const converted=parityLegacyToCurrent(raw);
      if(!converted.db.obras.length&&!converted.db.itens_producao.length)throw new Error("Versão sem dados reconhecíveis.");
      if(!confirm(`Recuperar ${key} e substituir o banco atual?\n\nObras: ${converted.db.obras.length}\nItens: ${converted.db.itens_producao.length}\nRecebimentos: ${converted.db.recebimentos.length}\n\nO banco atual será preservado antes da recuperação.`))return;
      try{localStorage.setItem("ADO_PRE_RECUPERACAO_"+Date.now(),JSON.stringify(parityPackage()));}catch{}
      state.db=converted.db;state.moduleStore=converted.moduleStore;state.activeObra=state.db.obras[0]?.id||"";
      closeModal();touch();await save();render();
      alert("Recuperação concluída e convertida para a arquitetura nova.");
    }catch(err){alert("Falha na recuperação: "+err.message);}
  };
}
function paritySharedBank(){
  const d=state.db||{}; const itemCount=d.itens_producao?.length||0,recCount=d.recebimentos?.length||0,obraCount=d.obras?.length||0;
  openModal("Banco Compartilhado",`<div class="grid">${kpi("Obras",obraCount)}${kpi("Itens",itemCount)}${kpi("Recebimentos",recCount)}</div><p class="notice">O Banco Compartilhado da arquitetura nova usa o servidor atual e sua contingência local. Nenhuma tabela antiga é reinstalada.</p><div class="toolbar"><button id="sharedSave" class="success">☁️ Salvar agora</button><button id="sharedLoad" class="secondary">☁️ Carregar Nuvem</button><button id="sharedExport" class="secondary">💾 Fazer Backup</button><button id="sharedImport" class="secondary">📥 Restaurar Backup</button></div>`,async()=>{});
  $("#modalSave").style.display="none";
  $("#sharedSave").onclick=()=>paritySaveNow();
  $("#sharedLoad").onclick=()=>parityLoadCloud();
  $("#sharedExport").onclick=()=>parityDownloadBackup();
  $("#sharedImport").onclick=()=>parityChooseImport();
}
function renderConfig(){
  $("#config").innerHTML=`
    <div class="card">
      <h3>Configurações</h3>
      <div class="toolbar">
        <button id="theme">Alternar tema</button>
        <button class="secondary" id="backup">💾 Exportar banco</button>
        <button class="secondary" id="restore">📥 Importar / Restaurar</button>
        <button class="secondary" id="saveNow">💾 Salvar agora</button>
        <button class="secondary" id="loadCloud">☁️ Carregar Nuvem</button>
        <button class="secondary" id="sharedBank">🌐 Banco Compartilhado</button>
        <button class="secondary" id="recoverOld">🧿 Recuperar Dados Antigos</button>
        <button class="secondary" id="healthCheck">Testar conexão</button>
      </div>
      <p class="notice">A arquitetura nova permanece responsável pelo banco. Os comandos acima recuperam as funções do painel antigo sem reinstalar a estrutura antiga.</p>
    </div>
    <div class="card">
      <h3>Paridade funcional recuperada</h3>
      <div class="grid">
        ${kpi("Backup local","OK")}
        ${kpi("Banco compartilhado","OK")}
        ${kpi("Recuperação histórica","OK")}
        ${kpi("Salvar / Nuvem","OK")}
      </div>
      <p class="muted">Também foram preservados campos antigos em Gestão de Obra, Pagamento de Produção, CTM e FPDO.</p>
    </div>`;
  $("#theme").onclick=()=>{document.body.classList.toggle("dark");localStorage.setItem("v2_theme",document.body.classList.contains("dark")?"dark":"light")};
  $("#backup").onclick=parityDownloadBackup;
  $("#restore").onclick=parityChooseImport;
  $("#saveNow").onclick=paritySaveNow;
  $("#loadCloud").onclick=parityLoadCloud;
  $("#sharedBank").onclick=paritySharedBank;
  $("#recoverOld").onclick=parityOldRecovery;
  $("#healthCheck").onclick=async()=>{const h=await refreshHealth();alert(h?.ok?`Servidor OK. Supabase: ${h.supabase?"conectado":"modo local"}`:"Servidor indisponível");};
}

function validarEstruturaRuntime(){
  const ids=['producao','pagamento','ctm','fpdo','admin','cronograma','config'];
  const faltantes=ids.filter(id=>!document.getElementById(id));
  if(faltantes.length) console.warn('ADO: painéis ausentes no DOM:',faltantes);
}

function setup(){
  if(localStorage.getItem("v2_theme")==="dark")document.body.classList.add("dark");
  addEvents(); validarEstruturaRuntime(); $("#modalClose").onclick=closeModal; $("#modal").onclick=e=>{if(e.target.id==="modal")closeModal()};
  const hidden=document.createElement("input");hidden.type="file";hidden.accept=".json,application/json";hidden.hidden=true;hidden.id="globalImportFile";document.body.appendChild(hidden);hidden.onchange=()=>hidden.files[0]&&importDB(hidden.files[0]);
  $("#importBtn").onclick=()=>hidden.click();$("#save").onclick=()=>save().catch(()=>{});$("#export").onclick=exportDB;$("#obraNew").onclick=()=>openNewObra();
  // Duplo clique no seletor abre a edição da obra ativa; mantém o layout existente.
  $("#obraSelect").ondblclick=()=>openObraManager();
  const wsUrl=`${location.protocol==="https:"?"wss":"ws"}://${location.host}/ws`;
  let ws; const connectWS=()=>{try{ws=new WebSocket(wsUrl);ws.onmessage=e=>{try{const j=JSON.parse(e.data);if(j.type==="db-updated"&&!state.dirty)load();}catch{}};ws.onclose=()=>setTimeout(connectWS,3000);}catch{setTimeout(connectWS,5000);}};connectWS();
  load().catch(e=>alert("Falha ao carregar ADO: "+e.message));
}
window.V2={state,save,load,setTab};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",setup);else setup();
})();
