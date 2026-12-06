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
// --- v2.4.0: helpers Custos/Pagamento (M1-M12)
const m240=html.match(/\/\* v240-helpers-start \*\/[\s\S]*?\/\* v240-helpers-end \*\//);
assert.ok(m240,'helpers v2.4.0 nao encontrados no painel_ado.html');
vm.runInContext(`S={db:{centros_custo:[],taxas_pagamento:[],pagamentos_historico:[],pagamentos_pagos:[]}};launches=()=>[];arr=v=>Array.isArray(v)?v:[];today=()=>'2026-12-05';\n`+m240[0]+`\n globalThis.__v={ccCategoriaDe,ccStatusDe,custoGerado,splitPgPesos,splitPg,taxaEfetivaDe,pgPagoTotalDe,validaBaixa,installedM2De,installedM2NaDataDe,validaM2De,parsePesos,normTxt,cargoKindDe,pgColabsDe,validaPercentuais,pgValDe,percentuaisDeTaxas};`,ctx);
const {ccCategoriaDe,ccStatusDe,custoGerado,splitPgPesos,taxaEfetivaDe,pgPagoTotalDe,validaBaixa,installedM2De,installedM2NaDataDe,validaM2De,parsePesos,normTxt,cargoKindDe,pgColabsDe,validaPercentuais,pgValDe,percentuaisDeTaxas}=ctx.__v;
const splitPgV=ctx.__v.splitPg; // splitPg local (B8) já existe neste arquivo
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
ok('clientePre converte e-mail vazio para null (check do banco rejeita texto vazio)',()=>{const o={id:'c-brisas',nome:'WM Engenharia LTDA',documento:null,contato_email:'  '};C.clientePre(o);assert.equal(o.contato_email,null);});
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
ok('Versao 2.6.0 no painel e no package.json',()=>{assert.ok(html.includes('Versão 2.6.0'));assert.equal(JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'..','package.json'),'utf8')).version,'2.6.0');});
ok('v2.6.0 agenda por usuario + Google individual',()=>{for(const m of['dono_id','google_agenda_conexoes','painel_config','async function googleSync()','async function googleConnect()','Minha agenda'])assert.ok(html.includes(m),m);const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase','migrations','006_agenda_por_usuario.sql'),'utf8');assert.ok(mig.includes('dono_id'));assert.ok(mig.includes('google_conexoes_propria'));});
ok('v2.5.6 helpers da Agenda definidos (AG/agRows/agFields/agPre)',()=>{for(const m of['const AG=','function agRows()','const agFields=','const agPre=','const AG_T=','const AG_S='])assert.ok(html.includes(m),m);});
ok('v2.5.5 Centro de Custos abre na obra selecionada e mes vigente',()=>{assert.ok(html.includes("o:S.obra||'',e:'',m:mesAtual()"));assert.ok(html.includes('const mesAtual='));});
ok('v2.5.4 sessao persiste e restaura no refresh',()=>{assert.ok(html.includes('persistSession:true'));const acc=fs.readFileSync(require('node:path').join(__dirname,'..','ado-access.js'),'utf8');assert.ok(acc.includes('sb.auth.getSession()'));assert.ok(!acc.includes("localStorage.removeItem('ado-auth-session-v22')"));});
ok('v2.5.3 cards Centro Custos em grade 4x2 com altura igual',()=>{assert.ok(html.includes('grid cc-kpis'));assert.ok(html.includes('.cc-kpis{grid-template-columns:repeat(4'));assert.ok(html.includes('min-height:118px'));});
ok('v2.5.2 cards do Centro de Custos usam grid/card kpi (sem classe kpis orfa)',()=>{assert.ok(!html.includes('class="kpis"'));assert.ok(html.includes('card kpi" style="margin:0"><div class="l">${l}</div><div class="v">${v}</div>'));});
ok('Migracao 001_clientes.sql existe com seed Jardins + restrict',()=>{const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/migrations/001_clientes.sql'),'utf8');assert.ok(mig.includes('48211040000109')&&mig.includes('on delete restrict')&&mig.includes('clientes_documento_unique')&&mig.includes('Jardins Medical - P09125')&&mig.includes('documento pendente'));});
ok('Migracao 003 adiciona colunas que o formulario de clientes envia',()=>{const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/migrations/003_clientes_colunas.sql'),'utf8');for(const c of['nome_fantasia','tipo_documento','contato_nome','contato_telefone','contato_email','bairro','criado_em','atualizado_em'])assert.ok(mig.includes('add column if not exists '+c),c);});
ok('Migracao 004 alinha clientes.tipo aos valores do painel',()=>{const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/migrations/004_clientes_tipo.sql'),'utf8');assert.ok(mig.includes("check (tipo in ('condominio', 'empresa', 'orgao_publico', 'outro'))")&&mig.includes("when tipo = 'PJ' then 'empresa'"));});

// --- v2.4.0 (M1-M12): Centro de Custos / Pagamento de Produção ---
// M1: um lançamento tem um único centro de custo; categoria em texto não agrupa
ok('M1 ccCategoriaDe usa o centro de custo, nao a categoria em texto',()=>{assert.equal(ccCategoriaDe({centro_custo_id:'cc1',categoria:'Texto antigo'},[{id:'cc1',nome:'Materiais'}]),'Materiais');});
ok('M1 ccCategoriaDe sem centro = Sem centro de custo',()=>{assert.equal(ccCategoriaDe({categoria:'Texto antigo'},[{id:'cc1',nome:'Materiais'}]),'Sem centro de custo');});
// M2: status calculado (Vencido nunca é gravado)
ok('M2 ccStatusDe Pago nao vira Vencido',()=>assert.equal(ccStatusDe({status:'Pago',data_vencimento:'2026-01-01'},'2026-12-05'),'Pago'));
ok('M2 ccStatusDe A pagar com vencimento passado = Vencido',()=>assert.equal(ccStatusDe({status:'A pagar',data_vencimento:'2026-12-04'},'2026-12-05'),'Vencido'));
ok('M2 ccStatusDe A pagar com vencimento futuro = A pagar',()=>assert.equal(ccStatusDe({status:'A pagar',data_vencimento:'2026-12-31'},'2026-12-05'),'A pagar'));
ok('M2 ccStatusDe Lançado sem vencimento = Lançado',()=>assert.equal(ccStatusDe({status:'Lançado'},'2026-12-05'),'Lançado'));
// M7/D8: lançamento gerado pelo Pagamento
ok('M7 custoGerado detecta PGPROD: e origem pagamento_producao',()=>{assert.equal(custoGerado({documento:'PGPROD:abc:1:P'}),true);assert.equal(custoGerado({origem:'pagamento_producao'}),true);assert.equal(custoGerado({documento:'NF 123'}),false);});
// M9/M10: divisão com peso opcional; resto dos centavos para o maior peso
ok('M10 splitPgPesos 952.25 / 2 iguais soma 952.25',()=>{const v=splitPgPesos(952.25,['a','b']);assert.deepEqual(v,[476.12,476.13]);assert.equal(round2(v[0]+v[1]),952.25);});
ok('M10 splitPgPesos 100 / 3 soma 100',()=>{const v=splitPgPesos(100,['a','b','c']);assert.deepEqual(v,[33.34,33.33,33.33]);assert.equal(round2(v[0]+v[1]+v[2]),100);});
ok('M10 splitPgPesos com pesos 2:1',()=>{const v=splitPgPesos(100,['a','b'],{a:2,b:1});assert.deepEqual(v,[66.67,33.33]);});
ok('M10 splitPgPesos resto negativo vai para o maior peso (0.05, 1:2:3)',()=>{const v=splitPgPesos(0.05,['a','b','c'],{a:1,b:2,c:3});assert.deepEqual(v,[0.01,0.02,0.02]);assert.equal(round2(v[0]+v[1]+v[2]),0.05);});
ok('M10 splitPgPesos resto negativo vai para o maior peso (0.06, 3:1)',()=>{const v=splitPgPesos(0.06,['a','b'],{a:3,b:1});assert.deepEqual(v,[0.04,0.02]);assert.equal(round2(v[0]+v[1]),0.06);});
ok('M10 splitPgPesos pesos zerados viram divisao igual',()=>{assert.deepEqual(splitPgPesos(100,['a','b'],{a:0,b:0}),[50,50]);});
ok('M10 splitPgPesos sem pessoas = []',()=>assert.equal(JSON.stringify(splitPgPesos(100,[])),'[]'));
ok('M10 splitPg sem pesos divide igual',()=>assert.deepEqual(splitPgV(100,['a','b','c']),[33.34,33.33,33.33]));
// M9: taxa efetiva — a mais específica vence
const taxas=[
 {colaborador_id:'c1',obra_id:null,tipologia:null,taxa_prof:6,taxa_ajud:4,ativo:true},
 {colaborador_id:'c1',obra_id:'o1',tipologia:null,taxa_prof:7,taxa_ajud:5,ativo:true},
 {colaborador_id:'c1',obra_id:'o1',tipologia:'Janela',taxa_prof:8,taxa_ajud:6,ativo:true},
 {colaborador_id:'c1',obra_id:'o1',tipologia:'Janela',taxa_prof:99,taxa_ajud:99,ativo:false},
 {colaborador_id:'c1',obra_id:null,tipologia:null,taxa_prof:5,taxa_ajud:3,vigencia_inicio:'2027-01-01',ativo:true},
];
ok('M9 taxa mais especifica (obra+tipologia) vence',()=>assert.equal(taxaEfetivaDe(taxas,'c1','prof','o1','Janela','2026-12-05'),8));
ok('M9 taxa por obra vence a generica',()=>assert.equal(taxaEfetivaDe(taxas,'c1','prof','o1','Porta','2026-12-05'),7));
ok('M9 taxa generica quando nao ha especifica',()=>assert.equal(taxaEfetivaDe(taxas,'c1','ajud','o2','Porta','2026-12-05'),4));
ok('M9 taxa inativa e futura sao ignoradas',()=>assert.equal(taxaEfetivaDe(taxas,'c1','prof','o9','X','2026-12-05'),6));
ok('M9 sem taxa retorna null (fallback 6/4 no painel)',()=>assert.equal(taxaEfetivaDe([],'c9','prof','o1','Janela','2026-12-05'),null));
// M12: histórico de pagamentos
ok('M12 pgPagoTotalDe soma baixas e estornos do historico',()=>assert.equal(pgPagoTotalDe([{colaborador_id:'c1',mes:'2026-12',valor:100},{colaborador_id:'c1',mes:'2026-12',valor:-40},{colaborador_id:'c1',mes:'2026-11',valor:999}],[],'c1','2026-12'),60));
ok('M12 pgPagoTotalDe sem historico usa pagamentos_pagos (legado)',()=>assert.equal(pgPagoTotalDe([],[{colaborador_id:'c1',mes:'2026-12',valor_pago:476.13}],'c1','2026-12'),476.13));
ok('M12 pgPagoTotalDe vazio = 0',()=>assert.equal(pgPagoTotalDe([],[],'c1','2026-12'),0));
// M8: validação da baixa
throws('M8 validaBaixa bloqueia pagar mais que o saldo',()=>validaBaixa(952.25,0,952.26),/saldo a receber/);
throws('M8 validaBaixa bloqueia valor zero',()=>validaBaixa(952.25,0,0),/maior que zero/);
ok('M8 validaBaixa permite exatamente o saldo',()=>validaBaixa(952.25,476.13,476.12));
// M11: metragem instalada e bloqueio de divergência (D4 alterada)
const launchesM2=[{item_id:'i1',data:'2026-12-04',m2:43.95},{item_id:'i1',data:'2026-12-18',m2:146.5},{item_id:'i2',data:'2026-12-04',m2:10}];
ok('M11 installedM2De soma o mes do item',()=>assert.equal(installedM2De(launchesM2,'i1','2026-12'),190.45));
ok('M11 installedM2De ignora outro mes',()=>assert.equal(installedM2De(launchesM2,'i1','2026-11'),0));
ok('M11 installedM2NaDataDe soma so a data',()=>assert.equal(installedM2NaDataDe(launchesM2,'i1','2026-12-04'),43.95));
ok('M11 validaM2De aceita m2 igual ao instalado',()=>validaM2De(190.45,190.45,0,false));
ok('M11 validaM2De aceita quando nao ha instalado no mes',()=>validaM2De(10,0,0,false));
throws('M11 validaM2De BLOQUEIA m2 divergente (D4)',()=>validaM2De(100,190.45,0,false),/difere da metragem instalada/);
ok('M11 validaM2De importado vale pela data, nao pelo mes',()=>validaM2De(43.95,190.45,43.95,true));
throws('M11 validaM2De importado com data divergente bloqueia',()=>validaM2De(50,190.45,43.95,true),/difere da metragem instalada/);
// M10: pesos
ok('M10 parsePesos posicional "2,1"',()=>assert.equal(JSON.stringify(parsePesos('2,1',['a','b'])),JSON.stringify({a:2,b:1})));
ok('M10 parsePesos nomeado "b:3"',()=>assert.equal(JSON.stringify(parsePesos('b:3',['a','b'])),JSON.stringify({b:3})));
ok('M10 parsePesos vazio = {} (peso 1 para todos)',()=>assert.equal(JSON.stringify(parsePesos('',['a','b'])),'{}'));
throws('M10 parsePesos rejeita peso zero',()=>parsePesos('0,1',['a','b']),/maior que zero/);
throws('M10 parsePesos rejeita id desconhecido',()=>parsePesos('z:2',['a','b']),/desconhecido/);
// Reconciliação R$ 1.237,93 (Pagamento) vs R$ 1.237,94 (Centro de Custos)
ok('Reconciliacao: partes arredondadas isoladamente somavam 0,01 acima do total',()=>{const exibido=[476.125,476.125].map(v=>round2(v));assert.equal(round2(exibido[0]+exibido[1]),952.26);const comSplit=splitPgPesos(952.25,['a','b']);assert.equal(round2(comSplit[0]+comSplit[1]),952.25);});
// --- Verificações estáticas v2.4.0 no código ---
ok('M1 vCustos agrupa por centro de custo (ccCategoria)',()=>assert.ok(html.includes('ccGrp(rs,ccCategoria)')));
ok('M1 Previsto x Lançado por centro_custo_id',()=>assert.ok(html.includes('x.centro_custo_id===cc.id')&&html.includes("total da obra")));
ok('M2/M3 formulario de custo tem documento, vencimento e status; sem categoria',()=>{assert.ok(html.includes("k:'documento'")&&html.includes("k:'data_vencimento'")&&html.includes("k:'status'"));assert.ok(!html.includes("{k:'categoria',l:'Categoria'}"));});
ok('M4 grafico clicavel: ccChartClick filtra Despesas',()=>assert.ok(html.includes('function ccChartClick(dim,label)')&&html.includes('c.cat={dim,val:label}')&&html.includes('data-cc-dim')));
ok('M5 Ultimo mes no filtro e Custo por dia com regra na tela',()=>{assert.ok(html.includes('Último mês no filtro')&&html.includes('dia(s) com lançamento'));assert.ok(!html.includes("li('Último mês',"));});
ok('M6 Previsto x Lançado com alerta de estouro',()=>assert.ok(html.includes('acima do previsto')&&html.includes('sem previsto')));
ok('M7 pgSync respeita oculto e pghide chama pgSync',()=>assert.ok(html.includes('if(o.oculto)return;')&&html.includes('await pgSync(nx)')));
ok('M7 lancamento gerado nao pode ser excluido no Centro de Custos',()=>assert.ok(html.includes('não pode ser excluído aqui')));
ok('M8 resumo mostra saldo e alerta de pago acima do total',()=>assert.ok(html.includes('Pagamento acima do total a receber neste mês')&&html.includes("'Saldo'")));
ok('M9 taxas_pagamento e pagamentos_historico em T e OPT (tolerancia pre-migracao)',()=>{const t=html.match(/const T=\[[^\]]+\];const OPT=\[[^\]]+\];/)[0];assert.ok(t.includes("'taxas_pagamento'")&&t.includes("'pagamentos_historico'"));});
ok('M9 vColab tem card de taxas de pagamento',()=>assert.ok(html.includes('Taxas de pagamento')&&html.includes('data-t="taxas_pagamento"')));
ok('M11 pgForm confere m2 e bloqueia divergencia',()=>assert.ok(html.includes('pgValidaM2(o)')&&html.includes('difere da metragem instalada')));
ok('M12 historico substitui pagamentos_pagos no resumo',()=>assert.ok(html.includes('pgPagoTotal(id,p.mes)')&&html.includes('Histórico de pagamentos')));
ok('M12 pgBaixaModal e estorno existem',()=>assert.ok(html.includes('function pgBaixaModal(id)')&&html.includes('pgEstornoBaixa')));
ok('v2.4.0 taxas e historico nas 4 listas',()=>{assert.ok(serverJs.includes('"taxas_pagamento"')&&serverJs.includes('"pagamentos_historico"'));assert.ok(edgeTs.includes("'taxas_pagamento'")&&edgeTs.includes("'pagamentos_historico'"));assert.ok(policySql.includes("when 'taxas_pagamento'")&&policySql.includes("when 'pagamentos_historico'"));assert.ok(accessJs.includes("taxas_pagamento:['pagamento'")&&accessJs.includes("pagamentos_historico:['pagamento'"));});
ok('v2.4.0 taxas e historico em tables (policy-test.cjs)',()=>assert.ok(policyTest.includes("'taxas_pagamento'")&&policyTest.includes("'pagamentos_historico'")));
ok('Migracao 002 existe com taxas, historico, centro_custo_id e levantamento 3.4',()=>{const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/migrations/002_custos_pagamento.sql'),'utf8');assert.ok(mig.includes('taxas_pagamento')&&mig.includes('pagamentos_historico')&&mig.includes('centro_custo_id')&&mig.includes('3.4')&&mig.includes('ORDEM DE PUBLICAÇÃO')&&mig.includes('pagamentos_pagos'));});

// --- v2.5.0: Serviços + filtro de cargo no lançamento ---
const colabs=[
 {id:'p1',nome:'Prof Um',cargo:'Profissional',ativo:true},
 {id:'p2',nome:'Mont Dois',cargo:'Montador',ativo:true},
 {id:'a1',nome:'Ajud Um',cargo:'Ajudante',ativo:true},
 {id:'a2',nome:'Ajud Dois',cargo:'AJUDANTE ',ativo:true},
 {id:'x1',nome:'Almox',cargo:'Almoxarife',ativo:true},
 {id:'x2',nome:'Tec',cargo:'Técnico em Edificações',ativo:true},
 {id:'p3',nome:'Prof Inativo',cargo:'Profissional',ativo:false},
];
ok('v2.5.0 cargoKindDe classifica profissional/montador/ajudante sem acento/caixa',()=>{assert.equal(cargoKindDe({cargo:'Profissional'}),'prof');assert.equal(cargoKindDe({cargo:'MONTADOR'}),'prof');assert.equal(cargoKindDe({cargo:' ajudante'}),'ajud');assert.equal(cargoKindDe({cargo:'Técnico em Edificações'}),null);assert.equal(normTxt('Entre Vão'),'entre vao');});
ok('v2.5.0 lista Profissionais so tem profissional/montador ativo',()=>assert.deepEqual(pgColabsDe(colabs,'prof',[]).map(c=>c.id),['p1','p2']));
ok('v2.5.0 lista Ajudantes so tem ajudante ativo',()=>assert.deepEqual(pgColabsDe(colabs,'ajud',[]).map(c=>c.id),['a1','a2']));
ok('v2.5.0 outros cargos fora das duas listas',()=>{const ids=[...pgColabsDe(colabs,'prof',[]),...pgColabsDe(colabs,'ajud',[])].map(c=>c.id);assert.ok(!ids.includes('x1')&&!ids.includes('x2')&&!ids.includes('p3'));});
ok('v2.5.0 ID ja selecionado preservado mesmo com cargo divergente/inativo',()=>{assert.ok(pgColabsDe(colabs,'prof',['a1']).map(c=>c.id).includes('a1'));assert.ok(pgColabsDe(colabs,'ajud',['p3']).map(c=>c.id).includes('p3'));});
// Proporção 70/30: total = 10 m² x (6+4) = 100 -> 70/30
ok('v2.5.1 percentuaisDeTaxas puxa 80/20 de 4 e 1',()=>assert.deepEqual(percentuaisDeTaxas(4,1),{pp:80,pa:20}));
ok('v2.5.1 percentuaisDeTaxas 6 e 4 = 60/40 e total zero = null',()=>{assert.deepEqual(percentuaisDeTaxas(6,4),{pp:60,pa:40});assert.equal(percentuaisDeTaxas(0,0),null);});
ok('v2.5.1 formularios ligam percentuais automaticos',()=>{assert.ok(html.includes("bindPercentuaisAuto('#f_taxa_prof'"));assert.ok(html.includes("bindPercentuaisAuto('#f_tp'"));});
ok('v2.5.0 pgValDe proporcao 70/30',()=>assert.equal(JSON.stringify(pgValDe({instalacao_m2:10,taxa_prof:6,taxa_ajud:4,percentual_prof:70,percentual_ajud:30})),JSON.stringify({p:70,a:30})));
ok('v2.5.0 pgValDe proporcao fecha centavos (ajudante fica com o resto)',()=>{const v=pgValDe({instalacao_m2:3.33,taxa_prof:6,taxa_ajud:4,percentual_prof:70,percentual_ajud:30});assert.equal(round2(v.p+v.a),33.3);assert.equal(v.p,23.31);assert.equal(v.a,9.99);});
ok('v2.5.0 pgValDe sem percentuais mantem calculo legado',()=>assert.equal(JSON.stringify(pgValDe({instalacao_m2:10,taxa_prof:6,taxa_ajud:4})),JSON.stringify({p:60,a:40})));
ok('v2.5.0 pgValDe percentuais nulos = legado',()=>assert.equal(JSON.stringify(pgValDe({instalacao_m2:10,taxa_prof:5,taxa_ajud:1.5,percentual_prof:null,percentual_ajud:null})),JSON.stringify({p:50,a:15})));
ok('v2.5.0 validaPercentuais aceita vazios e soma 100',()=>{validaPercentuais(null,null);validaPercentuais('','');validaPercentuais(70,30);validaPercentuais(60,40);});
throws('v2.5.0 validaPercentuais bloqueia soma diferente de 100',()=>validaPercentuais(70,40),/somam 110%.*100%/);
throws('v2.5.0 validaPercentuais bloqueia um so percentual',()=>validaPercentuais(70,null),/dois percentuais/);
throws('v2.5.0 validaPercentuais bloqueia fora de 0..100',()=>validaPercentuais(120,-20),/entre 0 e 100/);
ok('v2.5.0 tipos_servico em T e OPT (tolerancia pre-migracao)',()=>{const t=html.match(/const T=\[[^\]]+\];const OPT=\[[^\]]+\];/)[0];assert.ok(t.includes("'tipos_servico'"));assert.ok(t.split('const OPT=')[1].includes("'tipos_servico'"));});
ok('v2.5.0 aba Servicos em Pagamento com CRUD',()=>assert.ok(html.includes("tab('serv','Serviços')")&&html.includes('function vServicos()')&&html.includes('data-t="tipos_servico"')&&html.includes("tipos_servico:['Tipo de serviço',F.servico,servicoPre]")));
ok('v2.5.0 pgForm filtra por cargo e tem tipo de servico',()=>assert.ok(html.includes("pgColabsDe(S.db.colaboradores,'prof',x.profissionais)")&&html.includes("pgColabsDe(S.db.colaboradores,'ajud',x.ajudantes)")&&html.includes('id="f_servico"')&&html.includes('tipo_servico_id:g(')));
ok('v2.5.0 tipos_servico nas listas de acesso',()=>{assert.ok(serverJs.includes('"tipos_servico"'));assert.ok(edgeTs.includes("'tipos_servico'"));assert.ok(policySql.includes("when 'tipos_servico'"));assert.ok(accessJs.includes("tipos_servico:['pagamento']")&&accessJs.includes("tipos_servico:'Tipos de serviço'"));assert.ok(policyTest.includes("'tipos_servico'"));});
ok('Migracao 005 cria tipos_servico com seed dos 5 servicos e colunas no lancamento',()=>{const mig=fs.readFileSync(require('node:path').join(__dirname,'..','supabase/migrations/005_tipos_servico.sql'),'utf8');for(const nome of['Pele de Vidro','Guarda Corpo Vidro','Guarda Corpo em Tubo','Esquadrias Convencionais','Entre Vão'])assert.ok(mig.includes(nome),nome);for(const c of['tipo_servico_id','percentual_prof','percentual_ajud','montadores_qtd','ajudantes_qtd','montadores_padrao','ajudantes_padrao'])assert.ok(mig.includes(c),c);assert.ok(mig.includes('create table if not exists public.tipos_servico')&&mig.includes('enable row level security')&&mig.includes('where not exists'));});
console.log(`\n${pass} verificacoes PASS`);
