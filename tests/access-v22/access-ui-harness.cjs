/* Standalone UI contract test. All remote traffic is intercepted. No production data is read. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');

const testRoot = __dirname;
const outputRoot = path.join(testRoot, 'outputs');
const tempRoot = path.join(testRoot, 'tmp');
fs.mkdirSync(outputRoot, { recursive: true });
fs.mkdirSync(tempRoot, { recursive: true });
process.env.TEMP = tempRoot;
process.env.TMP = tempRoot;
const { chromium } = require(process.env.ADO_TEST_PLAYWRIGHT || 'playwright');
const sourceRoot = process.env.ADO_TEST_SOURCE || path.resolve(__dirname, '../..');
const edgePath = process.env.ADO_TEST_EDGE || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const fixtureOrigin = 'https://ado-ui-fixture.supabase.co';
const fixturePassword = 'Synthetic-test-only-2026!';
const modules = ['dashboard', 'producao', 'liberacao', 'graficos', 'medicoes', 'recebimento', 'custos', 'pagamento', 'colaboradores', 'agenda', 'diarioObra', 'planoMestre', 'config'];
const ids = {
  obra: '00000000-0000-4000-8000-000000000001',
  item1: '00000000-0000-4000-8000-000000000011',
  item2: '00000000-0000-4000-8000-000000000012',
  administrador: '00000000-0000-4000-8000-000000000101',
  usuario: '00000000-0000-4000-8000-000000000102',
  visitante: '00000000-0000-4000-8000-000000000103'
};
function makeProfile(role) {
  return { security_version: 2, id: ids[role], user_id: ids[role], email: `${role}@example.invalid`, nome: `Conta fictícia ${role}`, perfil: role, ativo: true, abas: role === 'administrador' ? [] : role === 'usuario' ? ['dashboard', 'producao', 'config'] : ['dashboard', 'producao'] };
}
function makeTables() {
  return {
    obras: [{ id: ids.obra, nome: 'Obra fictícia de verificação', codigo: 'UI-TEST', cliente: 'Cliente fictício', endereco: 'Endereço de teste', cidade: 'Cidade fictícia', status: 'Em andamento' }],
    itens_producao: [ids.item1, ids.item2].map((id, i) => ({ id, obra_id: ids.obra, referencia: `TESTE-${i + 1}`, tipologia: 'Janela fictícia', localizacao: `Setor ${i + 1}`, quantidade: 10 + i, largura_m: 1.2, altura_m: 1.5, qtd_fem: 3, qtd_fabricada: 2, qtd_instalada: 1 }))
  };
}
const report = { generatedAt: new Date().toISOString(), sourceRoot, securityScope: 'UI verification with synthetic mocked auth. Does not verify deployed backend, RLS, credentials, or real accounts.', checks: [], failures: [], screenshots: [], scenarios: [] };
async function check(name, run, { soft = false } = {}) {
  try { const details = await run(); report.checks.push({ name, status: 'passed', ...(details === undefined ? {} : { details }) }); console.log(`PASS ${name}`); }
  catch (error) { report.failures.push({ name, message: error.message, stack: error.stack }); console.log(`FAIL ${name}: ${error.message}`); if (!soft) throw error; }
}
async function screenshot(page, name) {
  const file = path.join(outputRoot, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  report.screenshots.push(file);
}
async function centeredModal(page) {
  const box = await page.locator('.modal.open .mbox').boundingBox();
  const size = page.viewportSize();
  assert.ok(box, 'Open modal has no box');
  assert.ok(Math.abs(box.x + box.width / 2 - size.width / 2) <= 2, `Horizontal center differs: ${JSON.stringify(box)}`);
  assert.ok(Math.abs(box.y + box.height / 2 - size.height / 2) <= 2, `Vertical center differs: ${JSON.stringify(box)}`);
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width + 1 && box.y + box.height <= size.height + 1, 'Modal extends outside viewport');
  return box;
}
async function keyboardTrap(page) {
  const focusable = page.locator('#modal button:visible:not([disabled]),#modal input:visible:not([disabled]),#modal select:visible:not([disabled]),#modal textarea:visible:not([disabled]),#modal a[href]:visible');
  const first = focusable.first(), last = focusable.last();
  await first.focus(); await page.keyboard.press('Shift+Tab');
  assert.equal(await last.evaluate(node => document.activeElement === node), true, 'Shift+Tab must wrap to final modal control');
  await page.keyboard.press('Tab');
  assert.equal(await first.evaluate(node => document.activeElement === node), true, 'Tab must wrap to first modal control');
}
async function passwordFieldLayout(page) {
  const label = await page.locator('.access-password-field label').boundingBox();
  const field = await page.locator('#accessPassword').boundingBox();
  const modal = await page.locator('.modal.open .mbox').boundingBox();
  assert.ok(label && field && modal, 'Password field and label must be visible');
  assert.ok(label.y + label.height <= field.y, 'Password label must sit above input');
  assert.ok(field.width <= 421 && field.width > 200, `Password width is ${field.width}`);
  assert.ok(field.height >= 40, `Password height is ${field.height}`);
  assert.ok(field.x >= modal.x && field.x + field.width <= modal.x + modal.width, 'Password field must stay inside modal');
  return { label, field };
}

const allowedLocal = new Set(['painel_ado.html', 'ado-access.js', 'ado-access.css', 'ado-indicators.js', 'ado-indicators.css', 'ado-logo-main.png', 'ado-logo-clean.png', 'ado-background.jpg', 'ado-login-obra.png', 'vendor/supabase.js']);
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  let file = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'painel_ado.html';
  if (file === 'ado-config.js') {
    response.writeHead(200, { 'content-type': contentTypes['.js'], 'cache-control': 'no-store' });
    response.end(`window.ADO_CONFIG=Object.freeze({url:${JSON.stringify(fixtureOrigin)},publishableKey:'sb_publishable_synthetic_ui_fixture'});`);
    return;
  }
  if (!allowedLocal.has(file)) { response.writeHead(404); response.end('Not part of test allowlist'); return; }
  try {
    const buffer = fs.readFileSync(path.join(sourceRoot, ...file.split('/')));
    response.writeHead(200, { 'content-type': contentTypes[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); response.end(buffer);
  } catch (error) { response.writeHead(500); response.end(error.code || 'Unable to read allowlisted source'); }
});

async function createScenario(browser, role, viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const state = { role, profile: makeProfile(role), tables: makeTables(), calls: [], blockedExternal: [], pageErrors: [], dialogs: [], authSignedIn: false };
  page.on('pageerror', error => state.pageErrors.push(error.message));
  page.on('dialog', async dialog => { state.dialogs.push({ type: dialog.type(), message: dialog.message() }); await dialog.accept(); });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === localOrigin) return route.continue();
    if (url.origin !== fixtureOrigin) {
      state.blockedExternal.push({ method: request.method(), url: request.url() });
      return route.abort('blockedbyclient');
    }
    let body = null;
    try { body = request.postDataJSON(); } catch {}
    const call = { method: request.method(), path: url.pathname, action: body?.action, table: body?.table, ids: body?.ids, hasPassword: Object.hasOwn(body || {}, 'password'), passwordMatchesFixture: body?.password === fixturePassword };
    state.calls.push(call);
    const json = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(data) });
    if (request.method() === 'OPTIONS') return json({});
    if (url.pathname === '/auth/v1/token') {
      if (body?.email !== state.profile.email || body?.password !== fixturePassword) return json({ code: 'invalid_credentials', msg: 'Synthetic login rejected' }, 400);
      state.authSignedIn = true;
      const user = { id: ids[role], aud: 'authenticated', role: 'authenticated', email: state.profile.email, email_confirmed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {} };
      const payload = { sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600, aud: 'authenticated', role: 'authenticated' };
      const access_token = `${Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.synthetic_signature`;
      return json({ access_token, token_type: 'bearer', expires_in: 3600, expires_at: payload.exp, refresh_token: 'synthetic_refresh_token', user });
    }
    if (url.pathname === '/auth/v1/user') return json({ id: ids[role], email: state.profile.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} });
    if (url.pathname === '/auth/v1/logout') { state.authSignedIn = false; return json({}); }
    if (url.pathname === '/rest/v1/rpc/ado_access_context') return json(state.profile);
    if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.slice('/rest/v1/'.length);
      if (request.method() === 'GET') return json(state.tables[table] || []);
      return json({ error: 'This UI test does not authorize direct table mutations' }, 403);
    }
    if (url.pathname === '/functions/v1/ado-access') {
      switch (body?.action) {
        case 'users': return json({ users: ['administrador', 'usuario', 'visitante'].map(makeProfile) });
        case 'history': return json({ events: [
          { action: 'delete', table_name: 'itens_producao', actor_email: state.profile.email, created_at: '2026-10-14T12:00:00Z', details: { count: 2 } },
          { action: 'update_user', table_name: null, actor_email: state.profile.email, created_at: '2026-10-14T11:00:00Z', details: {} },
          { action: 'create_user', table_name: null, actor_email: state.profile.email, created_at: '2026-10-14T10:00:00Z', details: {} },
          { action: 'synthetic_unknown', table_name: 'synthetic_unknown_table', actor_email: state.profile.email, created_at: '2026-10-14T09:00:00Z', details: { count: 3 } }
        ] });
        case 'reauth': return body.password === fixturePassword ? json({ ok: true }) : json({ error: 'Senha fictícia incorreta.' });
        case 'delete': {
          if(state.failDelete)return json({error:'Controle de acesso ainda não ativado. Aguarde o administrador.'},503);
          if (role !== 'administrador' && body.password !== fixturePassword) return json({ error: 'Senha fictícia incorreta.' });
          if (role === 'visitante') return json({ error: 'Visitantes não excluem.' });
          state.tables[body.table] = (state.tables[body.table] || []).filter(row => !body.ids.includes(row.id));
          return json({ ok: true, count: body.ids.length });
        }
        case 'update_user': case 'create_user': return json({ ok: true });
      }
    }
    return json({ error: `Unmocked fixture request: ${url.pathname}` }, 500);
  });
  await page.goto(`${localOrigin}/painel_ado.html`, { waitUntil: 'networkidle' });
  await page.locator('#authEmail').waitFor();
  return { context, page, state };
}

async function login(page, role) {
  await page.locator('#authEmail').fill(`${role}@example.invalid`);
  await page.locator('#authPassword').fill(fixturePassword);
  await page.locator('#authSubmit').click();
  await page.locator('#authScreen').waitFor({ state: 'detached' });
  await page.locator('#accessSession').waitFor({ state: 'attached' });
}
async function finishScenario(context, state) {
  await check(`${state.role}: no browser errors`, () => assert.deepEqual(state.pageErrors, []), { soft: true });
  await check(`${state.role}: no unexpected external requests`, () => assert.deepEqual(state.blockedExternal, []), { soft: true });
  report.scenarios.push({ role: state.role, calls: state.calls, dialogs: state.dialogs, blockedExternal: state.blockedExternal, pageErrors: state.pageErrors });
  await context.close();
}
let localOrigin;

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  localOrigin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: edgePath, headless: true, args: ['--disable-background-networking', '--disable-component-update', '--no-first-run'] });
  try {
    for (const scenario of ['desktop-admin', 'desktop-user', 'desktop-visitor', 'mobile', 'mobile-user']) {
      let context, page, state;
      try {
        const role = scenario === 'desktop-user' || scenario === 'mobile-user' ? 'usuario' : scenario === 'desktop-visitor' ? 'visitante' : 'administrador';
        ({ context, page, state } = await createScenario(browser, role, scenario.startsWith('mobile') ? { width: 390, height: 844 } : undefined));
        state.role = scenario;
        if (scenario === 'desktop-admin' || scenario === 'mobile') {
          await check(`${scenario}: logged-out login is visible, panel is hidden, no table reads`, async () => {
            assert.ok(await page.locator('#authScreen').isVisible());
            assert.equal(await page.locator('#shell').isVisible(), false);
            assert.equal(state.calls.filter(call => call.path.startsWith('/rest/v1/')).length, 0);
            assert.equal(await page.locator('#authPassword').getAttribute('type'), 'password');
            await page.locator('#authToggle').click();
            assert.equal(await page.locator('#authPassword').getAttribute('type'), 'text');
            await page.locator('#authToggle').click();
            assert.equal(await page.locator('#authPassword').getAttribute('type'), 'password');
            assert.ok(await page.locator('.auth-brand').evaluate(img => img.complete && img.naturalWidth > 0));
          });
          await check(`${scenario}: login fits viewport width`, async () => {
            const measurements = await page.evaluate(() => ({ width: innerWidth, body: document.body.scrollWidth, login: document.querySelector('#authScreen').scrollWidth }));
            assert.ok(measurements.body <= measurements.width && measurements.login <= measurements.width, JSON.stringify(measurements));
          });
          await screenshot(page, scenario === 'mobile' ? 'mobile-login' : 'desktop-login');
        }
        if(scenario==='desktop-admin')await check('admin: incomplete activation blocks login before data reads',async()=>{
          state.profile.security_version=1;
          await page.locator('#authEmail').fill('administrador@example.invalid');
          await page.locator('#authPassword').fill(fixturePassword);
          await page.locator('#authSubmit').click();
          await page.locator('#authError').filter({hasText:'ainda não foi ativado'}).waitFor();
          assert.equal(await page.locator('#shell').isVisible(),false);
          assert.equal(state.calls.filter(c=>c.method==='GET'&&c.path.startsWith('/rest/v1/')).length,0);
          state.profile.security_version=2;
        });
        await check(`${scenario}: synthetic ${role} signs in`, async () => { await login(page, role); assert.ok((await page.locator('#accessSession').textContent()).includes(role)); });
        await check(`${scenario}: indicators use the selected work and respect module permissions`, async () => {
          await page.locator('#btnIndicadores').click();
          assert.equal(await page.locator('#ttl').textContent(), 'Painel de Indicadores');
          assert.ok((await page.locator('#view').textContent()).includes('Obra fictícia de verificação'));
          assert.ok((await page.locator('#view').textContent()).includes('Área prevista'));
          assert.equal(await page.locator('.ind-tile').count() > 0, true);
          if (role === 'visitante') assert.equal(await page.locator('.ind-panel').filter({hasText:'Custos por categoria'}).count(), 0);
          await page.locator('[data-a="indRefresh"]').click();
          assert.equal(await page.locator('#ttl').textContent(), 'Painel de Indicadores');
          await page.locator('#btnHome').click();
        });
        if (scenario === 'desktop-admin') {
          await check('admin: every rendered module tab is available', async () => {
            const buttons = await page.locator('[data-a="tab"]').evaluateAll(nodes => nodes.map(node => ({ id: node.dataset.id, hidden: node.hidden })));
            assert.ok(buttons.length >= 12); assert.ok(buttons.every(button => !button.hidden));
            assert.deepEqual(await page.evaluate(keys => keys.filter(key => !ADOAccess.canView(key)), modules), []);
          });
          await page.locator('[data-a="tab"][data-id="producao"]').click();
          await check('admin: production and measurement print with synthetic values', async () => {
            await page.emulateMedia({ media: 'print' });
            assert.deepEqual(await page.locator('.production-table th:last-child').evaluateAll(nodes => nodes.map(node => getComputedStyle(node).display)), ['none', 'none']);
            const productionFile = path.join(outputRoot, 'print-production-synthetic.pdf');
            fs.writeFileSync(productionFile, await page.pdf({ format: 'A4', landscape: true, printBackground: true }));
            await page.evaluate(ids => {
              S.db.medicoes = [{ id: '00000000-0000-4000-8000-000000000201', obra_id: ids.obra, numero: 2, data_medicao: '2026-10-15', consideracoes: 'Conferência sintética de instalação' }];
              S.db.medicao_itens = [{ id: '00000000-0000-4000-8000-000000000202', medicao_id: S.db.medicoes[0].id, item_id: ids.item1, m2_medido: 9, valor: 1234.56 }];
              S.tab = 'medicoes'; render();
            }, ids);
            assert.ok((await page.locator('.medicao-table').textContent()).includes('TESTE-1'));
            assert.equal(await page.locator('.medicao-controls-card').evaluate(node => getComputedStyle(node).display), 'none');
            assert.equal(await page.locator('.medicao-history th:last-child').evaluate(node => getComputedStyle(node).display), 'none');
            const measurementFile = path.join(outputRoot, 'print-measurement-synthetic.pdf');
            fs.writeFileSync(measurementFile, await page.pdf({ format: 'A4', landscape: true, printBackground: true }));
            assert.ok(fs.statSync(productionFile).size > 2000 && fs.statSync(measurementFile).size > 2000);
            await page.emulateMedia({ media: 'screen' });
            await page.evaluate(() => { S.tab = 'producao'; render(); });
          });
          await check('admin: selection preserves table DOM and horizontal/vertical scroll', async()=>{
            const result=await page.evaluate(()=>{
              const box=document.querySelector('.bulk-mark input'),table=box.closest('table');
              let scroll=table.parentElement;while(scroll&&scroll.scrollWidth<=scroll.clientWidth)scroll=scroll.parentElement;
              if(!scroll)throw Error('No horizontal scroll container');
              scroll.scrollLeft=scroll.scrollWidth;const before=scroll.scrollLeft;
              const view=document.getElementById('view');view.scrollTop=80;const top=view.scrollTop;
              box.click();const same=table.isConnected&&box.isConnected,after=scroll.scrollLeft;
              document.getElementById('bulkClear').click();
              return {same,before,after,top,afterTop:view.scrollTop,clearAfter:scroll.scrollLeft};
            });
            assert.ok(result.before>0);assert.equal(result.same,true);assert.equal(result.before,result.after);assert.equal(result.before,result.clearAfter);assert.equal(result.top,result.afterTop);
          });
          await check('admin: row checkboxes and select-all update selection', async () => {
            assert.equal(await page.getByLabel('Selecionar registro para exclusão', { exact: true }).count(), 2);
            await page.getByLabel('Selecionar registro para exclusão', { exact: true }).first().check();
            assert.ok((await page.locator('.bulk-bar').textContent()).includes('1 selecionado(s)'));
            assert.equal(await page.locator('#bulkSelectAll').evaluate(node => node.indeterminate), true);
            await page.locator('#bulkSelectAll').click();
            assert.equal(await page.locator('.bulk-mark input:checked').count(), 2);
            assert.ok((await page.locator('.bulk-bar').textContent()).includes('2 selecionado(s)'));
          });
          await check('admin: select-all checkbox reflects full row selection', async () => assert.equal(await page.locator('#bulkSelectAll').isChecked(), true), { soft: true });
          await check('admin: select-all can deselect and reselect every row', async () => {
            await page.locator('#bulkSelectAll').uncheck();
            assert.equal(await page.locator('.bulk-mark input:checked').count(), 0);
            assert.equal(await page.locator('[data-a="bulkDelete"]').isDisabled(), true);
            await page.locator('#bulkSelectAll').check();
            assert.equal(await page.locator('.bulk-mark input:checked').count(), 2);
          });
          await check('admin: HTTP error shows activation message and keeps selection',async()=>{
            state.failDelete=true;await page.locator('[data-a="bulkDelete"]').click();
            await page.waitForFunction(()=>document.querySelectorAll('.bulk-mark input:checked').length===2);
            assert.ok(state.dialogs.some(d=>d.message.includes('Controle de acesso ainda não ativado')));
            state.failDelete=false;
          });
          await check('admin: bulk delete invokes function without password', async () => {
            await page.locator('[data-a="bulkDelete"]').click();
            await page.waitForFunction(() => document.querySelectorAll('.bulk-mark input').length === 0);
            const deletion = state.calls.find(call => call.action === 'delete');
            assert.ok(deletion); assert.equal(deletion.hasPassword, false); assert.deepEqual(deletion.ids.sort(), [ids.item1, ids.item2].sort());
            assert.equal(await page.locator('#accessPassword').count(), 0);
          });
          await check('admin: reopening requires password and legacy session is removed',async()=>{
            await page.evaluate(()=>localStorage.setItem('ado-auth-session-v22','legacy-session-marker'));
            await page.reload();await page.locator('#authEmail').waitFor();
            assert.equal(await page.locator('#shell').isVisible(),false);
            assert.equal(await page.evaluate(()=>localStorage.getItem('ado-auth-session-v22')),null);
            await login(page,'administrador');
          });
          await page.locator('#btnConfig').click();
          await check('admin: fixed connection fields are readonly', async () => {
            assert.equal(await page.getByLabel('Project URL nativo').getAttribute('readonly'), '');
            assert.equal(await page.getByLabel('Chave pública nativa').getAttribute('readonly'), '');
            assert.equal(await page.locator('[data-a="saveCfg"]').count(), 0);
            assert.equal(await page.getByLabel('Project URL nativo').inputValue(), fixtureOrigin);
          });
          await page.locator('[data-a="accessAdmin"]').click();
          await page.locator('.admin-person').first().waitFor();
          await check('admin: management dialog is centered', () => centeredModal(page));
          await check('admin: modal keeps keyboard focus inside', () => keyboardTrap(page));
          await screenshot(page, 'desktop-admin');
          await check('admin: all five admin tabs render', async () => {
            assert.equal(await page.locator('[data-admin-tab]').count(), 5);
            await page.locator('[data-admin-tab="history"]').click(); await page.locator('.admin-event').first().waitFor();
            await check('admin: history translates known actions and tables into Portuguese', async () => {
              const text = await page.locator('.admin-history').textContent();
              assert.equal(await page.locator('.admin-event').count(), 4);
              for (const label of ['Registros excluídos', 'Itens de produção', 'Permissões atualizadas', 'Usuário criado', 'Operação registrada', 'Registros do painel']) assert.ok(text.includes(label), label);
              for (const raw of ['itens_producao', 'update_user', 'create_user', 'synthetic_unknown']) assert.ok(!text.includes(raw), raw);
            });
            await centeredModal(page); await screenshot(page, 'desktop-admin-history');
            await page.locator('[data-admin-tab="permissions"]').click(); await page.locator('#adminRole').waitFor();
            assert.equal(await page.locator('[data-permission]').count(), modules.length);
            await centeredModal(page); await screenshot(page, 'desktop-admin-permissions');
            await page.locator('[data-admin-tab="new"]').click(); await page.locator('#adminInitialPassword').waitFor();
            await centeredModal(page); await screenshot(page, 'desktop-admin-new-user');
            await page.locator('[data-admin-tab="config"]').click(); assert.ok((await page.locator('#adminContent').textContent()).includes('Regras de acesso'));
            await centeredModal(page); await screenshot(page, 'desktop-admin-config');
          });
          await page.locator('#mc').click();
          await check('admin: logout hides panel and removes fixture rows', async () => {
            await page.locator('[data-a="accessLogout"]').click(); await page.locator('#authEmail').waitFor();
            assert.equal(await page.locator('#shell').isVisible(), false);
            assert.equal(await page.evaluate(() => S.db.obras.length), 0);
          });
        }
        if (scenario === 'desktop-user') {
          await check('user: only granted tabs visible and denied navigation rejected', async () => {
            const visible = await page.locator('[data-a="tab"]').evaluateAll(nodes => nodes.filter(node => !node.hidden).map(node => node.dataset.id));
            assert.deepEqual([...new Set(visible)].sort(), ['config', 'dashboard', 'producao']);
            const denial = await page.evaluate(async () => { try { await ADOAccess.guard('tab', 'custos'); return ''; } catch (error) { return error.message; } });
            assert.ok(denial.includes('não foi liberada'));
          });
          await page.locator('#btnConfig').click();
          await page.locator('#accessPassword').waitFor();
          await check('user: own-password configuration modal is centered', () => centeredModal(page));
          await check('user: configuration password label sits above a full-width bounded field', () => passwordFieldLayout(page));
          await screenshot(page, 'desktop-own-password');
          await check('user: own-password modal traps keyboard and Escape cancels navigation', async () => {
            await keyboardTrap(page); await page.keyboard.press('Escape');
            await page.locator('.modal.open').waitFor({ state: 'detached' });
            assert.equal(await page.evaluate(() => S.tab), 'dashboard');
            assert.equal(state.calls.filter(call => call.action === 'reauth').length, 0);
            await page.locator('#btnConfig').click(); await page.locator('#accessPassword').waitFor();
          });
          await check('user: rejected own password stays open and is cleared', async () => {
            await page.locator('#accessPassword').fill('intentionally-wrong-fixture-password'); await page.locator('#ms').click();
            await page.locator('#accessPasswordError').filter({ hasText: 'Senha fictícia incorreta' }).waitFor();
            assert.equal(await page.locator('#accessPassword').inputValue(), '');
          });
          await check('user: own password unlocks config and connection stays readonly', async () => {
            await page.locator('#accessPassword').fill(fixturePassword); await page.locator('#ms').click();
            await page.locator('.modal.open').waitFor({ state: 'detached' });
            await page.getByLabel('Project URL nativo').waitFor();
            assert.equal(await page.getByLabel('Project URL nativo').getAttribute('readonly'), '');
            assert.equal(await page.getByLabel('Chave pública nativa').getAttribute('readonly'), '');
            assert.equal(await page.locator('[data-a="accessAdmin"]').count(), 0);
          });
          await page.locator('[data-a="tab"][data-id="producao"]').click();
          await check('user: edit controls and selection available in granted production tab', async () => {
            assert.ok(await page.locator('[data-a="new"][data-t="itens_producao"]').isVisible());
            assert.equal(await page.locator('[data-a="edit"][data-t="itens_producao"]:visible').count(), 2);
            await page.locator('#bulkSelectAll').click();
            assert.equal(await page.locator('.bulk-mark input:checked').count(), 2);
            await page.locator('#bulkClear').click(); assert.equal(await page.locator('.bulk-mark input:checked').count(), 0);
            await page.locator('#bulkSelectAll').click();
          });
          await check('user: bulk delete asks for own password before function request', async () => {
            await page.locator('[data-a="bulkDelete"]').click(); await page.locator('#accessPassword').waitFor();
            assert.equal(state.calls.filter(call => call.action === 'delete').length, 0);
            assert.ok((await page.locator('#mt').textContent()).includes('Confirmar exclusão'));
            await centeredModal(page);
          });
          await check('user: bulk password label sits above a full-width bounded field', () => passwordFieldLayout(page));
          await screenshot(page, 'desktop-bulk-password');
          await check('user: Escape cancels bulk delete and retains selection', async () => {
            await page.keyboard.press('Escape'); await page.locator('.modal.open').waitFor({ state: 'detached' });
            assert.equal(state.calls.filter(call => call.action === 'delete').length, 0);
            assert.equal(await page.locator('.bulk-mark input:checked').count(), 2);
            await page.locator('[data-a="bulkDelete"]').click(); await page.locator('#accessPassword').waitFor();
          });
          await check('user: bulk delete includes own password and deletes selected fixtures', async () => {
            await page.locator('#accessPassword').fill(fixturePassword); await page.locator('#ms').click();
            await page.waitForFunction(() => document.querySelectorAll('.bulk-mark input').length === 0);
            const deletion = state.calls.find(call => call.action === 'delete');
            assert.ok(deletion?.hasPassword && deletion.passwordMatchesFixture); assert.equal(deletion.ids.length, 2);
          });
        }
        if (scenario === 'desktop-visitor') {
          await page.locator('[data-a="tab"][data-id="producao"]').click();
          await check('visitor: production data visible and all edit/delete controls hidden', async () => {
            assert.ok((await page.locator('#view').textContent()).includes('TESTE-1'));
            assert.equal(await page.locator('#view [data-a="new"]:visible,#view [data-a="edit"]:visible,#view [data-a="del"]:visible,#view [data-a="paste"]:visible,#view [data-a="bulkDelete"]:visible').count(), 0);
            assert.equal(await page.locator('.bulk-mark input').count(), 0);
            assert.ok(await page.locator('#q').isEnabled());
            assert.equal(await page.locator('[data-a="newObra"]').isVisible(), false);
            assert.equal(await page.evaluate(() => ADOAccess.canWrite('itens_producao')), false);
            const denial = await page.evaluate(async () => { try { await ADOAccess.guard('new', null, { dataset: { t: 'itens_producao' } }); return ''; } catch (error) { return error.message; } });
            assert.ok(denial.includes('não permite alterar'));
            assert.equal(state.calls.filter(call => call.action === 'delete' || call.method !== 'GET' && call.path.startsWith('/rest/v1/') && !call.path.includes('/rpc/')).length, 0);
          });
          await check('visitor: ungranted sidebar Configurações is visually hidden', async () => assert.equal(await page.locator('#btnConfig').isVisible(), false), { soft: true });
          await screenshot(page, 'desktop-visitor');
        }
        if (scenario === 'mobile') {
          await check('mobile: navigation and panel remain within viewport', async () => {
            assert.ok(await page.locator('[data-a="menu"]').isVisible());
            const width = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: innerWidth }));
            assert.ok(width.body <= width.viewport, JSON.stringify(width));
          });
          await screenshot(page, 'mobile-panel');
          await page.locator('[data-a="menu"]').click(); await page.locator('#btnConfig').click();
          await page.locator('[data-a="accessAdmin"]').click(); await page.locator('.admin-person').first().waitFor();
          await check('mobile: admin modal fits and remains centered', () => centeredModal(page));
          await screenshot(page, 'mobile-admin');
        }
        if (scenario === 'mobile-user') {
          await page.locator('[data-a="menu"]').click(); await page.locator('#btnConfig').click();
          await page.locator('#accessPassword').waitFor();
          await check('mobile-user: configuration password dialog and field fit viewport', async () => {
            await centeredModal(page); await passwordFieldLayout(page);
          });
          await screenshot(page, 'mobile-own-password');
          await page.keyboard.press('Escape'); await page.locator('.modal.open').waitFor({ state: 'detached' });
          await page.locator('[data-a="tab"][data-id="producao"]').click();
          await page.locator('#bulkSelectAll').check(); await page.locator('[data-a="bulkDelete"]').click();
          await page.locator('#accessPassword').waitFor();
          await check('mobile-user: bulk password dialog and field fit viewport', async () => {
            await centeredModal(page); await passwordFieldLayout(page);
            assert.equal(state.calls.filter(call => call.action === 'delete').length, 0);
          });
          await screenshot(page, 'mobile-bulk-password');
          await page.keyboard.press('Escape'); await page.locator('.modal.open').waitFor({ state: 'detached' });
        }
        await finishScenario(context, state); context = null;
      } catch (error) {
        if (!report.failures.some(failure => failure.message === error.message)) report.failures.push({ name: scenario, message: error.message, stack: error.stack });
        if (page) { try { await screenshot(page, `${scenario}-failure`); } catch {} }
        if (state) report.scenarios.push({ role: state.role, calls: state.calls, dialogs: state.dialogs, blockedExternal: state.blockedExternal, pageErrors: state.pageErrors });
        if (context) await context.close();
      }
    }
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
  fs.writeFileSync(path.join(outputRoot, 'access-ui-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: report.checks.length, failed: report.failures.length, outputRoot }));
  process.exitCode = report.failures.length ? 1 : 0;
})().catch(error => { report.failures.push({ name: 'harness', message: error.message, stack: error.stack }); fs.writeFileSync(path.join(outputRoot, 'access-ui-report.json'), JSON.stringify(report, null, 2)); console.error(error); server.close(); process.exitCode = 1; });
