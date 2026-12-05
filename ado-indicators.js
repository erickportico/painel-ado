/* Read-only overview. Every section consumes the existing panel state and permissions. */
function vIndicadores(){
  const view=tab=>ADOAccess.canView(tab),read=table=>ADOAccess.canRead(table);
  const firstView=(...tabs)=>tabs.find(view);
  const productionTab=read('itens_producao')&&firstView('producao','dashboard','graficos','liberacao');
  const releaseTab=read('itens_producao')&&firstView('liberacao','dashboard','graficos','producao');
  const measurementTab=read('medicoes')&&firstView('medicoes','dashboard','graficos');
  const receiptTab=read('recebimentos')&&firstView('recebimento','dashboard','graficos');
  const costTab=read('lancamentos_cc')&&firstView('custos','graficos','pagamento');
  const paymentTab=read('pagamentos_producao')&&firstView('pagamento','custos','graficos');
  const project=O(),production=read('itens_producao')?items():[];
  const totalQty=production.reduce((sum,item)=>sum+num(item.quantidade),0);
  const totalArea=production.reduce((sum,item)=>sum+areaT(item),0);
  /* B1 — mesma contagem travada do painel principal (clampStage); fallback para o cálculo anterior se o helper ainda não existir. */
  const stage=key=>production.reduce((sum,item)=>sum+(typeof clampStage==='function'?clampStage(item,key):Math.min(Math.max(0,num(item[key])),Math.max(0,num(item.quantidade))))*unit(item),0);
  const installed=stage('qtd_instalada'),fabricated=stage('qtd_fabricada'),released=stage('qtd_fem');
  const percent=(value,total)=>total>0?Math.min(100,Math.max(0,value/total*100)):0;
  const costs=read('lancamentos_cc')?rows('lancamentos_cc'):[];
  const costTotal=costs.reduce((sum,row)=>sum+num(row.valor),0);
  const receipts=read('recebimentos')?rows('recebimentos'):[];
  const receiptExpected=receipts.reduce((sum,row)=>sum+num(row.quantidade_prevista),0);
  const receiptActual=receipts.reduce((sum,row)=>sum+num(row.quantidade_recebida),0);
  const payments=read('pagamentos_producao')?rows('pagamentos_producao').filter(row=>!row.oculto):[];
  const paymentArea=payments.reduce((sum,row)=>sum+num(row.instalacao_m2),0);
  const tasks=read('eap_tarefas')?pmForObra():[];
  const taskRows=tasks.filter(task=>!['fase','subfase'].includes(task.tipo));
  const late=taskRows.filter(task=>pmTaskStatus(task)==='Atrasada').length;
  const done=taskRows.filter(task=>num(task.percentual)>=100).length;
  const events=read('agenda_eventos')?rows('agenda_eventos'):[];
  const nextEvent=events.filter(event=>String(event.data_inicio||'')>=today()&&event.status!=='Cancelado').sort((a,b)=>String(a.data_inicio).localeCompare(String(b.data_inicio)))[0];
  const diaries=read('diario_obra')?diaryAll().filter(row=>row.obra_id===S.obra):[];
  const meds=read('medicoes')?rows('medicoes').sort((a,b)=>num(a.numero)-num(b.numero)):[];
  const lastMed=meds[meds.length-1];
  const medRows=lastMed&&read('medicao_itens')&&read('itens_producao')?measurementRows(lastMed).rows:[];
  const measured=medRows.reduce((sum,row)=>sum+num(row.accumulatedValue),0);
  const serviceValue=num(project?.contrato_valor)*num(project?.percentual_instalacao)/100;
  const installations=read('lancamentos_instalacao')&&read('itens_producao')?launches():[];
  const month=iso=>String(iso||'').slice(0,7);
  const monthly=new Map();
  installations.forEach(row=>{const key=month(row.data);if(key)monthly.set(key,(monthly.get(key)||0)+num(row.m2));});
  const months=[...monthly].sort((a,b)=>a[0].localeCompare(b[0])).slice(-8);
  const maxMonth=Math.max(1,...months.map(([,value])=>value));
  const tile=(tab,label,value,detail,color,progress)=>view(tab)?`<button type="button" class="ind-tile" style="--ind-accent:${color}" data-a="tab" data-id="${tab}"><small>${esc(label)}</small><strong>${esc(value)}</strong><em>${esc(detail)}</em>${progress==null?'':`<span class="ind-progress"><i style="width:${percent(progress,100)}%"></i></span>`}</button>`:'';
  const panel=(tab,title,body,wide=false)=>view(tab)?`<section class="card ind-panel${wide?' wide':''}"><div class="ind-panel-head"><h3>${esc(title)}</h3><button type="button" class="ind-panel-link" data-a="tab" data-id="${tab}">Abrir módulo →</button></div>${body}</section>`:'';
  const line=(label,value,total,color)=>`<div class="ind-line" style="--ind-accent:${color}"><span>${esc(label)}</span><div class="ind-progress"><i style="width:${percent(value,total)}%"></i></div><b>${fmt(percent(value,total))}%</b></div>`;
  const stat=(label,value)=>`<div class="ind-line"><span>${esc(label)}</span><span></span><b>${esc(value)}</b></div>`;
  const noData=message=>`<p class="ind-muted">${esc(message)}</p>`;
  const moneyService=serviceValue?money(serviceValue):'Não informado';
  const nextDate=nextEvent?.data_inicio?new Date(nextEvent.data_inicio+'T12:00:00').toLocaleDateString('pt-BR'):'—';
  return `<div class="ind-head"><div><h2>${esc(project?.nome||'Obra selecionada')}</h2><p>Indicadores consolidados dos módulos liberados para sua conta · dados da obra atual</p></div><button type="button" class="sec2" data-a="indRefresh">↻ Atualizar dados</button></div>
  <div class="ind-grid">
    ${tile(productionTab,'Área prevista',fmt(totalArea)+' m²',fmt(totalQty)+' peças cadastradas','#3b82f6')}
    ${tile(releaseTab,'Liberada (FEM)',fmt(percent(released,totalArea))+'%',fmt(released)+' m²','#f59e0b',percent(released,totalArea))}
    ${tile(productionTab,'Fabricação',fmt(percent(fabricated,totalArea))+'%',fmt(fabricated)+' m²','#0ea5e9',percent(fabricated,totalArea))}
    ${tile(productionTab,'Instalação',fmt(percent(installed,totalArea))+'%',fmt(installed)+' m²','#10b981',percent(installed,totalArea))}
    ${tile(measurementTab,'Medições',money(measured),meds.length+' boletim(ns) · valor acumulado','#06b6d4')}
    ${tile(costTab,'Custos lançados',money(costTotal),costs.length+' lançamento(s)','#ef4444')}
    ${tile(receiptTab,'Materiais recebidos',fmt(receiptActual),fmt(receiptExpected)+' previstos','#8b5cf6',percent(receiptActual,receiptExpected))}
    ${tile('planoMestre','Plano Mestre',taskRows.length?fmt(percent(done,taskRows.length))+'%':'Sem plano',taskRows.length?`${done} de ${taskRows.length} tarefas/marcos concluídos`:'Cadastre tarefas e marcos','#a78bfa',taskRows.length?percent(done,taskRows.length):null)}
  </div><div class="ind-panels">
    ${panel(releaseTab,'Avanço físico por área',production.length?`${line('Liberada',released,totalArea,'#f59e0b')}${line('Fabricada',fabricated,totalArea,'#0ea5e9')}${line('Instalada',installed,totalArea,'#10b981')}<p class="ind-note">Percentuais calculados em m² a partir dos itens da obra.</p>`:noData('Cadastre itens de produção para acompanhar o avanço.'),true)}
    ${panel('graficos','Instalação lançada por mês',months.length?`<div class="ind-columns">${months.map(([key,value])=>`<div class="ind-col" title="${esc(key)}: ${fmt(value)} m²"><i style="height:${Math.max(2,value/maxMonth*100)}%"></i><span>${esc(key.slice(5))}/${esc(key.slice(2,4))}</span></div>`).join('')}</div><p class="ind-note">Soma dos lançamentos de instalação em m².</p>`:noData('Sem lançamentos de instalação com data para esta obra.'),true)}
    ${panel(measurementTab,'Contrato e medição',`${stat('Contrato global',num(project?.contrato_valor)?money(project.contrato_valor):'Não informado')}${stat('Serviço de instalação',moneyService)}${stat('Valor medido acumulado',meds.length?money(measured):'Sem medição')}${stat('Saldo do serviço',serviceValue?money(Math.max(0,serviceValue-measured)):'Não calculável')}<p class="ind-note">Valor medido não significa valor faturado ou pago.</p>`)}
    ${panel('planoMestre','Situação do Plano Mestre',taskRows.length?`${stat('Tarefas e marcos',fmt(taskRows.length))}${stat('Concluídos',fmt(done))}${stat('Atrasados',fmt(late))}${stat('Em andamento',fmt(taskRows.filter(task=>pmTaskStatus(task)==='Em andamento').length))}`:noData('Ainda não há tarefas ou marcos cadastrados.'))}
    ${panel(costTab,'Custos por categoria',costs.length?Object.entries(costs.reduce((group,row)=>{const key=row.categoria||S.db.centros_custo.find(center=>center.id===row.centro_custo_id)?.nome||'Sem categoria';group[key]=(group[key]||0)+num(row.valor);return group;},{})).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([name,value])=>stat(name,money(value))).join('')+`<p class="ind-note">Inclui pagamentos registrados no Centro de Custos.</p>`:noData('Nenhum custo lançado nesta obra.'))}
    ${panel(receiptTab,'Recebimento de materiais',receipts.length?`${stat('Listas registradas',fmt(receipts.length))}${stat('Quantidade prevista',fmt(receiptExpected))}${stat('Quantidade recebida',fmt(receiptActual))}${stat('Pendentes',fmt(receipts.filter(row=>row.status!=='Recebido').length))}`:noData('Nenhum recebimento cadastrado.'))}
    ${panel(paymentTab,'Pagamento de produção',payments.length?`${stat('Lançamentos ativos',fmt(payments.length))}${stat('Área dos lançamentos',fmt(paymentArea)+' m²')}${stat('Colaboradores cadastrados',read('colaboradores')?fmt(S.db.colaboradores.length):'Sem acesso')}<p class="ind-note">Valores pagos por colaborador não são vinculados exclusivamente a uma obra.</p>`:noData('Nenhum lançamento de pagamento nesta obra.'))}
    ${panel('agenda','Próximo compromisso',nextEvent?`${stat('Data',nextDate)}${stat('Compromisso',nextEvent.titulo||'Sem título')}${stat('Responsável',nextEvent.responsavel||'Não informado')}`:noData('Nenhum compromisso futuro nesta obra.'))}
    ${panel('diarioObra','Diário de Obra',diaries.length?`${stat('Registros',fmt(diaries.length))}${stat('Último registro',diaries.map(row=>row.data||'').sort().at(-1)||'Sem data')}`:noData('Nenhum diário registrado para esta obra.'))}
  </div>`;
}
