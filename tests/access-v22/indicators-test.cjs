'use strict';
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../..','ado-indicators.js'),'utf8');
function render(visible,readable){
  const obra={id:'obra-1',nome:'Obra sintética',contrato_valor:10000,percentual_instalacao:10};
  const db={centros_custo:[],colaboradores:[],medicoes:[{id:'med-1',obra_id:obra.id,numero:1}],pagamentos_producao:[],eap_tarefas:[],agenda_eventos:[],lancamentos_cc:[{obra_id:obra.id,valor:99,categoria:'Custo reservado'}],recebimentos:[]};
  const item={id:'item-1',obra_id:obra.id,quantidade:10,largura_m:2,altura_m:1,qtd_fem:5,qtd_fabricada:4,qtd_instalada:3};
  const ctx={
    ADOAccess:{canView:key=>visible.includes(key),canRead:key=>readable.includes(key)},
    S:{obra:obra.id,db}, O:()=>obra,items:()=>[item],rows:key=>(db[key]||[]).filter(row=>row.obra_id===obra.id),
    num:value=>Number(value)||0,unit:row=>row.largura_m*row.altura_m,areaT:row=>row.quantidade*row.largura_m*row.altura_m,
    fmt:value=>(Number(value)||0).toLocaleString('pt-BR',{maximumFractionDigits:2}),
    money:value=>(Number(value)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),
    esc:value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])),
    today:()=> '2026-10-18',pmForObra:()=>[],pmTaskStatus:()=>'',diaryAll:()=>[],measurementRows:()=>({rows:[{accumulatedValue:500}]}),launches:()=>[]
  };
  vm.createContext(ctx);vm.runInContext(source,ctx,{filename:'ado-indicators.js'});
  return ctx.vIndicadores();
}
const admin=render(['dashboard','producao','liberacao','medicoes','recebimento','custos','pagamento','planoMestre','graficos','agenda','diarioObra'],['itens_producao','medicoes','medicao_itens','lancamentos_cc']);
assert.match(admin,/Obra sintética/);
assert.match(admin,/20 m²/);
assert.match(admin,/50%/); // 5 de 10 peças liberadas, ponderadas por área
assert.match(admin,/Custo reservado/);
assert.match(admin,/Valor medido acumulado/);
const visitor=render(['dashboard'],['itens_producao']);
assert.match(visitor,/Área prevista/);
assert.doesNotMatch(visitor,/Custo reservado|Custos por categoria|Valor medido acumulado/);
assert.doesNotMatch(visitor,/data-id="custos"|data-id="medicoes"/);
console.log('Indicadores: agregação por obra e ocultação de módulos sem acesso passaram.');
