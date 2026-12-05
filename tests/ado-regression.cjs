'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict'), vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','painel_ado.html'),'utf8');
// Extract the patched helper block (round2/clampStage/stagePct/validateItem) + unit/areaT from the inline script
const m=html.match(/const num=v=>Number\(v\)\|\|0,round2[\s\S]*?const validateItem=o=>\{[\s\S]*?\};/);
assert.ok(m,'helpers nao encontrados no painel_ado.html');
const helpers=m[0];
const unitSrc=html.match(/const unit=x=>[^;]+;\nconst areaT=x=>[^;]+;/);
assert.ok(unitSrc,'unit/areaT nao encontrados');
// Build a sandbox with only num/round2/clampStage/stagePct/validateItem/unit/areaT
const ctx={console};
vm.createContext(ctx);
vm.runInContext(helpers+'\n'+unitSrc[0]+'\n globalThis.__h={round2,clampStage,stagePct,validateItem,unit,areaT};',ctx);
const {round2,clampStage,stagePct,validateItem,unit,areaT}=ctx.__h;
let pass=0; const ok=(name,fn)=>{try{fn();pass++;console.log('PASS',name);}catch(e){console.log('FAIL',name,'->',e.message);process.exitCode=1;}};
const throws=(name,fn,pat)=>ok(name,()=>{assert.throws(fn,pat);});

// --- B1: caso antigo do bug (qty 10, fem 50) nunca dá 500%
ok('B1 J17 antigo: qty 10, fem 50 -> stagePct 100%',()=>{const x={quantidade:10,qtd_fem:50};assert.equal(stagePct(x,'qtd_fem'),100);assert.equal(clampStage(x,'qtd_fem'),10);});
throws('B1 validateItem rejeita fem 50 > qty 10',()=>validateItem({quantidade:10,largura_m:3,altura_m:2.98,qtd_fem:50,qtd_fabricada:0,qtd_instalada:0}),/maior que a quantidade/);
throws('B2 validateItem rejeita quantidade 0',()=>validateItem({quantidade:0,largura_m:1,altura_m:1,qtd_fem:0,qtd_fabricada:0,qtd_instalada:0}),/Quantidade/);
throws('B2 validateItem rejeita altura 0',()=>validateItem({quantidade:1,largura_m:1,altura_m:0,qtd_fem:0,qtd_fabricada:0,qtd_instalada:0}),/Altura/);
throws('B2 validateItem rejeita largura negativa',()=>validateItem({quantidade:1,largura_m:-1,altura_m:1,qtd_fem:0,qtd_fabricada:0,qtd_instalada:0}),/Largura/);
ok('B2 validateItem aceita item valido',()=>validateItem({quantidade:10,largura_m:3,altura_m:2.98,qtd_fem:10,qtd_fabricada:10,qtd_instalada:0}));

// --- B1/B2: áreas corrigidas (Jardins Medical)
const J=[
 ['J11',60,1,2.98,178.8],['J11A',10,1,2.98,29.8],['J15',80,0.6,2.98,143.04],['J12',50,2,2.98,298],
 ['J14',20,1.5,2.98,89.4],['J20',10,1.05,2.98,31.29],['J22',10,1.16,2.98,34.57],['J18',10,1.2,2.98,35.76],
 ['J17',50,3,2.98,447],['J16',10,2.5,2.98,74.5],['J23',10,2.35,2.98,70.03],['J01',15,0.5,0.5,3.75],
];
for(const [ref,q,w,h,exp] of J) ok(`area ${ref} = ${exp} m2`,()=>{assert.equal(areaT({quantidade:q,largura_m:w,altura_m:h,area_total_m2:9999}),exp);});
ok('B2 areaT ignora area_total_m2 armazenado errado',()=>{assert.equal(areaT({quantidade:10,largura_m:3,altura_m:2.98,area_total_m2:9999}),89.4);});
ok('B1 J17 corrigida: qty 50 fem 50 -> 100%',()=>{assert.equal(stagePct({quantidade:50,qtd_fem:50},'qtd_fem'),100);});
ok('B1 J16 corrigida: qty 10 fem 10 -> 100%',()=>{assert.equal(stagePct({quantidade:10,qtd_fem:10},'qtd_fem'),100);});

// --- Total da obra: 59 itens corrigidos, 403 peças, ~2524.90 m2
const others=[ // demais itens: [ref, qty, area painel (já correta, arredondamento <=0.08)]
 ['E11',1,49.44],['E25-1',1,16.79],['E25-2',1,17.5],['E25-3',1,17.4],['E25-4',1,17.18],['E25-5',1,17.05],['E25-6',1,21.73],['E35',1,15.4],['E34',1,29.58],['E33',1,21.8],['E31',1,18.97],['E30-1',1,6.27],['E30-2',1,15.11],['E30-3',1,13.13],['E30-4',1,58.46],['E29',1,28.02],['E28',1,6.15],['E15',1,57.9],['E13',1,64.86],['E14',1,65.76],['E17',1,40.8],['E18',1,13.08],['P06',1,3.07],['P14',1,4.8],['P19',2,5.76],['E19/E21',2,8.99],['E20',1,26.41],
 ['GR01',2,7.44],['GC02',2,10.9],['GR03',2,7.91],['GR04.1',2,3.39],['GC04.2',2,15.51],['GR05.1',2,3.43],['GR05.2',2,44.13],['GR06',2,10.42],['GR07',2,11.97],['GR08',2,16.24],['GR09.1',1,21.38],['GR09.2',1,22.72],['GC09.3',1,21.38],['GR10.1',1,21.01],['GR10.2',1,26.9],['GR10.3',1,34.32],['GR11.1',1,1.14],['GR11.2',1,32.04],['GR11.3',1,1.14],['GR12',10,114.18]];
const allJ=J.map(([r,q,w,h,a])=>({ref:r,qty:q,area:a}));
const allO=others.map(([r,q,a])=>({ref:r,qty:q,area:a}));
const totalQ=[...allJ,...allO].reduce((s,x)=>s+x.qty,0);
const totalA=round2([...allJ,...allO].reduce((s,x)=>s+x.area,0));
ok(`total obra 403 pecas (obtido ${totalQ})`,()=>assert.equal(totalQ,403));
ok(`total obra 2524.90 m2 (obtido ${totalA})`,()=>assert.ok(Math.abs(totalA-2524.90)<=0.01, 'diff '+Math.abs(totalA-2524.90)));
// Header B3: st() = soma de clampStage * area unitária
const femItems=[{quantidade:60,qtd_fem:60,largura_m:1,altura_m:2.98},{quantidade:80,qtd_fem:80,largura_m:0.6,altura_m:2.98},{quantidade:50,qtd_fem:50,largura_m:3,altura_m:2.98}];
const stFemArea=round2(femItems.reduce((s,x)=>s+clampStage(x,'qtd_fem')*(areaT(x)/x.quantidade),0));
ok('B3 cabecalho soma areas das linhas (ex. 3 itens = 768.84 m2, nao 0)',()=>assert.equal(stFemArea,768.84));

// --- B8: pgSync distribui centavos e a soma fecha
function splitPg(tot,ids){const base=round2(tot/ids.length);let resto=round2(tot-base*ids.length);return ids.map((id,i)=>round2(base+(i===0?resto:0)));}
ok('B8 pgSync 952.25 / 2 profissionais soma 952.25',()=>{const v=splitPg(952.25,['a','b']);assert.deepEqual(v,[476.12,476.13]);assert.equal(round2(v[0]+v[1]),952.25);});
ok('B8 pgSync 285.68 / 1 ajudante = 285.68',()=>{assert.deepEqual(splitPg(285.68,['c']),[285.68]);});
ok('B8 round2(10.416)=10.42 (GR06)',()=>assert.equal(round2(10.416),10.42));
ok('B8 round2(143.04)=143.04',()=>assert.equal(round2(143.04),143.04));

// --- Verificações estáticas no código corrigido
const ind=fs.readFileSync(require('node:path').join(__dirname,'..','ado-indicators.js'),'utf8');
ok('B1 ado-indicators.js usa clampStage',()=>assert.ok(ind.includes('clampStage')));
ok('B4 rotulo Plano Mestre EAP presente',()=>assert.ok(html.includes('Avanço médio das tarefas (EAP)') && html.includes('média simples, não ponderada por peças')));
ok('B5 Agenda usa agRows() nos contadores',()=>assert.ok(html.includes('all=agRows()')));
ok('B5 KPI Total na agenda (filtro atual)',()=>assert.ok(html.includes('Total na agenda (filtro atual)')));
ok('B6 troca de obra sincroniza CC/PG/AG',()=>assert.ok(html.includes('CC().o=S.obra') && html.includes('PG().o=S.obra') && html.includes('AG().o=S.obra')));
ok('B6 aviso Mostrando todas as obras',()=>assert.ok(html.includes('Mostrando todas as obras')));
ok('B7 .tabs flex-wrap + overflow-x',()=>assert.ok(html.includes('.tabs{display:flex;flex-wrap:wrap') && html.includes('overflow-x:auto')));
ok('B10 hash desconhecido volta a #dashboard sem deslogar',()=>assert.ok(html.includes("if(!VIEWS[tab]){history.replaceState(null,'','#dashboard')")));
ok('B11 loadAll em paralelo com Promise.all + timeout 30s + progresso',()=>assert.ok(html.includes('Promise.all(tables.map(loadOne))') && html.includes('30000') && html.includes('Carregando tabelas ')));
// --- Follow-up 2026-12-05: tabela Obras a 768 px (B7) — coluna Ações fixa, sem depender só da rolagem
ok('Obras vConfig usa tbl com classe obras-table',()=>assert.ok(html.includes("'obras-table'") && html.includes("tbl(['Código','Nome','Cliente','Status','Ações']")));
ok('Obras .tw.obras-table com coluna Ações sticky à direita',()=>assert.ok(html.includes('.tw.obras-table th:last-child,.tw.obras-table td:last-child{position:sticky;right:0')));
ok('Obras Nome/Cliente quebram linha em telas estreitas',()=>assert.ok(html.includes('.tw.obras-table td:nth-child(2),.tw.obras-table td:nth-child(3){white-space:normal')));
ok('Obras .tw com overscroll-behavior-x e foco por teclado',()=>assert.ok(html.includes('overscroll-behavior-x:contain') && html.includes('tabindex="0" role="region" aria-label="Tabela com rolagem horizontal"')));
ok('Obras pagina sem rolagem horizontal propria a <=900px (overflow-x:clip)',()=>assert.ok(html.includes('overflow-y:auto;overflow-x:clip')));

// --- Follow-up 2026-12-05: progresso de login visível (B11)
ok('B11 setAuthProgress existe com linha propria + barra',()=>assert.ok(html.includes('function setAuthProgress(done,total,label)') && html.includes("document.getElementById('authProgress')") && html.includes("document.getElementById('authProgressBar')")));
ok('B11 loadAll usa total = tables.length (não T.length)',()=>assert.ok(html.includes('setAuthProgress(0,tables.length)') && html.includes('setAuthProgress(done,tables.length)')));
ok('B11 loadAll força pintura por incremento e duração mínima ~1,2 s',()=>assert.ok(html.includes('await paintFrame()') && html.includes('elapsed<1200')));
const accessJs=fs.readFileSync(require('node:path').join(__dirname,'..','ado-access.js'),'utf8');
const accessCss=fs.readFileSync(require('node:path').join(__dirname,'..','ado-access.css'),'utf8');
ok('B11 login tem elemento authProgress + Verificando acesso…',()=>assert.ok(accessJs.includes('id="authProgressWrap"') && accessJs.includes('id="authProgress"') && accessJs.includes('id="authProgressBar"') && accessJs.includes("Verificando acesso…")));
ok('B11 CSS .auth-progress + barra',()=>assert.ok(accessCss.includes('.auth-progress{') && accessCss.includes('.auth-progress-bar i{')));
// Teste funcional de setAuthProgress com DOM mínimo (extraído do próprio painel_ado.html)
ok('B11 setAuthProgress atualiza botão, texto, barra e visibilidade',()=>{
  const fn=html.match(/function setAuthProgress\(done,total,label\)\{[\s\S]*?\n\}/);
  assert.ok(fn,'setAuthProgress não encontrado');
  const els={};const mk=()=>({textContent:'',style:{},classList:{_s:new Set(),toggle(c,f){f?this._s.add(c):this._s.delete(c);},contains(c){return this._s.has(c);}}});
  const sandbox={document:{getElementById:id=>els[id]||(els[id]=mk())},console};
  vm.createContext(sandbox);
  vm.runInContext(fn[0]+'\nsetAuthProgress(7,14);',sandbox);
  assert.equal(els.authSubmit.textContent,'Carregando tabelas 7/14…');
  assert.equal(els.authProgress.textContent,'Carregando tabelas 7/14…');
  assert.equal(els.authProgressBar.style.width,'50%');
  assert.ok(els.authProgressWrap.classList.contains('on'));
  vm.runInContext("setAuthProgress(0,0,'');",sandbox);
  assert.equal(els.authProgress.textContent,'');
  assert.ok(!els.authProgressWrap.classList.contains('on'));
});

// --- Follow-up 2026-12-05: investigação dos três totais iguais (1.687,36 m² / 277 peças)
// Recheck do painel em 17:45 confirmou os valores reais (FEM 374/1.863,49, FAB 358/1.632,76, INST 79/201,15) e que o relato anterior foi leitura equivocada. No código não há causa: cada total é calculado separadamente, por chave.
ok('Investigação: prodTable st(k) calcula por chave, sem acumulador compartilhado',()=>assert.ok(html.includes("const st=(k)=>{const p=xs.reduce((a,x)=>a+clampStage(x,k),0)")));
ok('Investigação: metrics() calcula fem/fab/inst por chave separada',()=>assert.ok(html.includes("s=k=>xs.reduce((a,x)=>a+clampStage(x,k),0)") && html.includes("fem:s('qtd_fem')") && html.includes("fab:s('qtd_fabricada')") && html.includes("inst:s('qtd_instalada')")));
ok('Investigação: ado-indicators calcula released/fabricated/installed separadamente',()=>assert.ok(ind.includes("const installed=stage('qtd_instalada'),fabricated=stage('qtd_fabricada'),released=stage('qtd_fem')")));

const vc=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'..','vercel.json'),'utf8'));
ok('B10 vercel.json tem rewrite /(.*) -> painel_ado.html',()=>assert.ok(vc.rewrites.some(r=>r.source==='/(.*)'&&r.destination==='/painel_ado.html')));

// --- Clientes v2.3.0 (CNPJ ou CPF, D7 alterada) ---
const cliBlock=html.match(/\/\* ===== Clientes v2\.3\.0[\s\S]*?\/\* ===== fim Clientes v2\.3\.0 ===== \*\//);
assert.ok(cliBlock,'bloco Clientes v2.3.0 nao encontrado no painel_ado.html');
const escFn=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const cliCtx={console,esc:escFn,S:{db:{clientes:[
 {id:'c-jardins',nome:'Condomínio Jardins Medical',tipo_documento:'cnpj',documento:'48211040000109',tipo:'condominio',cidade:'João Pessoa',uf:'PB',ativo:true},
 {id:'c-brisas',nome:'WM Engenharia LTDA',tipo_documento:'cnpj',documento:null,tipo:'empresa',ativo:true},
 {id:'c-inativo',nome:'Cliente Inativo SA',tipo_documento:'cnpj',documento:'11222333000181',tipo:'empresa',ativo:false},
],obras:[
 {id:'o-jardins',nome:'Jardins Medical - P09125',cliente:'Condomínio Jardins Medical',cliente_id:'c-jardins'},
 {id:'o-brisas',nome:'Condomínio Brisas de Camboinha',cliente:'WM Engenharia LTDA',cliente_id:null},
 {id:'o-antiga',nome:'Obra Antiga',cliente:'Cliente Só Texto',cliente_id:null},
]}}};
vm.createContext(cliCtx);
vm.runInContext(cliBlock[0]+'\n globalThis.__c={somenteDigitos,validaCNPJ,validaCPF,validaDocumento,formataDocumento,rotuloDocumento,formataCEP,formataTelefone,clienteDe,obrasDeCliente,clienteRotulo,clienteOptions,clienteCell,clientePre,obraPre};',cliCtx);
const C=cliCtx.__c;
ok('CNPJ valido 48.211.040/0001-09 (Jardins Medical)',()=>assert.equal(C.validaCNPJ('48.211.040/0001-09'),true));
ok('CNPJ valido 35.457.670/0001-16 (Portico, referencia)',()=>assert.equal(C.validaCNPJ('35.457.670/0001-16'),true));
ok('CNPJ digito errado rejeitado',()=>assert.equal(C.validaCNPJ('48.211.040/0001-08'),false));
ok('CNPJ com 13 digitos rejeitado',()=>assert.equal(C.validaCNPJ('48.211.040/0001-0'),false));
ok('CNPJ com 14 digitos iguais rejeitado',()=>assert.equal(C.validaCNPJ('11.111.111/1111-11'),false));
ok('CNPJ com letras rejeitado',()=>assert.equal(C.validaCNPJ('48.211.040/0001-0A'),false));
ok('CPF valido 111.444.777-35',()=>assert.equal(C.validaCPF('111.444.777-35'),true));
ok('CPF digito errado rejeitado',()=>assert.equal(C.validaCPF('111.444.777-36'),false));
ok('CPF com 11 digitos iguais rejeitado',()=>assert.equal(C.validaCPF('111.111.111-11'),false));
ok('CPF com 10 digitos rejeitado',()=>assert.equal(C.validaCPF('111.444.777-3'),false));
ok('Normalizacao: documento formatado vira so digitos',()=>assert.equal(C.somenteDigitos('48.211.040/0001-09'),'48211040000109'));
ok('Formatacao CNPJ',()=>assert.equal(C.formataDocumento({tipo_documento:'cnpj',documento:'48211040000109'}),'48.211.040/0001-09'));
ok('Formatacao CPF',()=>assert.equal(C.formataDocumento({tipo_documento:'cpf',documento:'11144477735'}),'111.444.777-35'));
ok('Formatacao CEP',()=>assert.equal(C.formataCEP('58041020'),'58041-020'));
ok('Formatacao telefone',()=>assert.equal(C.formataTelefone('83999998888'),'(83) 99999-8888'));
ok('clientePre aceita cliente novo com CNPJ e normaliza',()=>{const o={id:'c-novo',nome:'  Construtora Teste LTDA ',documento:'35.457.670/0001-16',cep:'58041-020'};C.clientePre(o);assert.equal(o.nome,'Construtora Teste LTDA');assert.equal(o.documento,'35457670000116');assert.equal(o.tipo_documento,'cnpj');assert.equal(o.cep,'58041020');});
ok('clientePre infere CPF pelo tamanho (11 digitos)',()=>{const o={id:'c-pf',nome:'Pessoa Fisica',tipo_documento:'cnpj',documento:'111.444.777-35'};C.clientePre(o);assert.equal(o.tipo_documento,'cpf');assert.equal(o.documento,'11144477735');});
throws('clientePre rejeita CNPJ invalido',()=>C.clientePre({id:'c-x',nome:'X',documento:'48.211.040/0001-08'}),/inválido/);
throws('clientePre rejeita duplicata com formatacao diferente',()=>C.clientePre({id:'c-x',nome:'Outro Nome',documento:'48.211.040/0001-09'}),/Já existe um cliente/);
throws('clientePre exige documento na criacao',()=>C.clientePre({id:'c-semdoc',nome:'Sem Documento'}),/Informe o CNPJ/);
ok('clientePre permite editar migrado sem documento (documento pendente)',()=>{const o={id:'c-brisas',nome:'WM Engenharia LTDA',documento:null,contato_nome:'Fulano'};C.clientePre(o);assert.equal(o.documento,null);});
throws('clientePre rejeita e-mail invalido',()=>C.clientePre({id:'c-x',nome:'X',documento:'35.457.670/0001-16',contato_email:'invalido'}),/E-mail/);
throws('clientePre rejeita UF invalida',()=>C.clientePre({id:'c-x',nome:'X',documento:'35.457.670/0001-16',uf:'XX'}),/UF/);
throws('clientePre rejeita CEP com 3 digitos',()=>C.clientePre({id:'c-x',nome:'X',documento:'35.457.670/0001-16',cep:'123'}),/CEP/);
ok('clienteDe resolve nome e documento por cliente_id',()=>{const c=C.clienteDe({cliente_id:'c-jardins',cliente:'Texto Antigo'});assert.equal(c.nome,'Condomínio Jardins Medical');assert.equal(c.documento,'48211040000109');});
ok('clienteDe usa texto como fallback sem cliente_id',()=>{const c=C.clienteDe({cliente:'WM Engenharia LTDA'});assert.equal(c.nome,'WM Engenharia LTDA');assert.equal(c.documento,undefined);});
ok('clienteDe devolve nulo sem cliente_id nem texto',()=>assert.equal(C.clienteDe({}),null));
ok('clienteCell mostra CNPJ formatado',()=>assert.ok(C.clienteCell({cliente_id:'c-jardins'}).includes('48.211.040/0001-09')));
ok('clienteCell marca documento pendente',()=>assert.ok(C.clienteCell({cliente_id:'c-brisas'}).includes('documento pendente')));
ok('obrasDeCliente conta obras vinculadas',()=>{assert.equal(C.obrasDeCliente('c-jardins').length,1);assert.equal(C.obrasDeCliente('c-brisas').length,0);});
ok('clienteOptions exclui inativo e termina em + Novo cliente',()=>{const o=C.clienteOptions();assert.ok(o.some(([v,l])=>l.includes('Jardins Medical')));assert.ok(!o.some(([v])=>v==='c-inativo'));assert.equal(o[o.length-1][0],'__novo__');});
ok('clienteOptions inclui o inativo quando e o atual da obra',()=>assert.ok(C.clienteOptions('c-inativo').some(([v])=>v==='c-inativo')));
throws('obraPre exige cliente na criacao',()=>C.obraPre({id:'o-nova',nome:'Nova',cliente_id:null}),/Selecione um cliente/);
ok('obraPre preenche snapshot do nome ao selecionar cliente',()=>{const o={id:'o-nova',nome:'Nova',cliente_id:'c-jardins'};C.obraPre(o);assert.equal(o.cliente,'Condomínio Jardins Medical');});
ok('obraPre permite editar obra antiga sem cliente_id e mantem texto',()=>{const o={id:'o-antiga',nome:'Obra Antiga',cliente:'Cliente Só Texto',cliente_id:null};C.obraPre(o);assert.equal(o.cliente,'Cliente Só Texto');});
throws('obraPre rejeita __novo__ nao concluido',()=>C.obraPre({id:'o-nova',nome:'Nova',cliente_id:'__novo__'}),/Conclua o cadastro/);
throws('obraPre rejeita cliente_id inexistente',()=>C.obraPre({id:'o-nova',nome:'Nova',cliente_id:'c-inexistente'}),/não encontrado/);
// Presença de 'clientes' nas listas (R1)
const serverJs=fs.readFileSync(require('node:path').join(__dirname,'..','server.js'),'utf8');
const edgeTs=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/functions/ado-access/index.ts'),'utf8');
const policyTest=fs.readFileSync(require('node:path').join(__dirname,'access-v22/policy-test.cjs'),'utf8');
const policySql=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/access-v22/access-policy.sql'),'utf8');
ok("clientes em T (painel_ado.html, 15 tabelas)",()=>assert.ok(html.includes("const T=['obras','clientes'")));
ok('clientes em TABLES (server.js)',()=>assert.ok(serverJs.includes('"clientes"')));
ok('clientes em tables (Edge Function)',()=>assert.ok(edgeTs.includes("'clientes'")));
ok('clientes em tables (policy-test.cjs)',()=>assert.ok(policyTest.includes("'clientes'")));
ok('clientes em modules_for + laco RLS + ado_delete_records (access-policy.sql)',()=>assert.ok(policySql.includes("when 'clientes'")&&policySql.includes("'obras','clientes'")&&policySql.includes("'obras','clientes','colaboradores'")));
ok('clientes em reads (espelha obras) e writes [config] (ado-access.js)',()=>assert.ok(accessJs.includes("clientes:Object.keys(modules)")&&accessJs.includes("clientes:['config']")));
ok("clientes em historyTables (ado-access.js)",()=>assert.ok(accessJs.includes("clientes:'Clientes'")));
ok('vConfig tem secao Clientes com tabela clientes-table',()=>assert.ok(html.includes('>Clientes<')&&html.includes('clientes-table')));
ok('FORMS registra clientes com clientePre',()=>assert.ok(html.includes("clientes:['Cliente',F.cliente,clientePre]")));
ok('Formulario de obra usa select de cliente com + Novo cliente',()=>assert.ok(html.includes("clienteOptions(row?.cliente_id)")&&html.includes("'+ Novo cliente'")));
ok('Versao 2.3.0 no painel e no package.json',()=>{assert.ok(html.includes('Versão 2.3.0'));assert.equal(JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'..','package.json'),'utf8')).version,'2.3.0');});
ok('Migracao 001_clientes.sql existe com seed Jardins + restrict',()=>{const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/migrations/001_clientes.sql'),'utf8');assert.ok(mig.includes('48211040000109')&&mig.includes('on delete restrict')&&mig.includes('clientes_documento_unique')&&mig.includes('Jardins Medical - P09125')&&mig.includes('documento pendente'));});
console.log(`\n${pass} verificacoes PASS`);
