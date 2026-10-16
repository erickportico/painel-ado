/* Exercita a ponte segura de PDF do Electron com conteúdo inteiramente fictício. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { _electron } = require(process.env.ADO_TEST_PLAYWRIGHT || 'playwright');

const root = process.env.ADO_TEST_SOURCE || path.resolve(__dirname, '../..');
const packagedExe = process.env.ADO_TEST_PACKAGED_EXE;
const fixture = path.join(__dirname, 'tmp/desktop-print');
const output = path.join(__dirname, 'outputs');
fs.mkdirSync(fixture, { recursive: true });
fs.mkdirSync(output, { recursive: true });
fs.writeFileSync(path.join(fixture, '.env'), 'ADO_PRINT_TEST=1\n');
const profile = path.join(fixture, '.painel-ado-profile');
fs.mkdirSync(profile, { recursive: true });
fs.writeFileSync(path.join(profile, 'ado-server-port.json'), JSON.stringify({ port: 48646 }));
process.env.TEMP = fixture;
process.env.TMP = fixture;

(async () => {
  let electron;
  try {
    electron = await _electron.launch({
      executablePath: packagedExe || path.join(root, 'node_modules/electron/dist/electron.exe'),
      args: packagedExe ? ['--no-sandbox'] : [root, '--no-sandbox'],
      env: { ...process.env, PORTABLE_EXECUTABLE_DIR: fixture }
    });
    const page = await electron.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    await page.waitForFunction(() => Boolean(window.adoDesktopPrint));
    const diarioPdf = path.join(output, 'print-diario-sintetico.pdf');
    await electron.evaluate(({ dialog, shell }, paths) => {
      const queue = [...paths];
      globalThis.adoPreviewPaths = [];
      globalThis.adoSaveDialogs = 0;
      dialog.showSaveDialog = async () => { globalThis.adoSaveDialogs += 1; return { canceled: false, filePath: queue.shift() }; };
      shell.openPath = async filePath => { globalThis.adoPreviewPaths.push(filePath); return ''; };
    }, [diarioPdf]);
    await page.evaluate(() => {
      document.querySelector('#authScreen')?.remove();
      document.body.classList.remove('auth-locked');
      const shell = document.querySelector('#shell');
      shell.hidden = false;
      shell.style.display = 'block';
      document.querySelector('#view').innerHTML = '<div class="medicao-shell"><div class="card medicao-head"><h2 class="medicao-title">Boletim sintético de medição</h2></div><div class="card"><table class="medicao-table"><thead><tr><th>Referência</th><th>Área</th></tr></thead><tbody><tr><td>TESTE-IMPRESSAO-ADO</td><td>12,50 m²</td></tr></tbody></table></div></div>';
    });
    assert.equal(await page.locator('#view').isVisible(), true);
    const current = await page.evaluate(() => window.adoDesktopPrint.previewCurrent('Boletim-sintetico'));
    assert.equal(current.previewed, true);
    assert.ok(fs.readFileSync(current.filePath).subarray(0, 5).equals(Buffer.from('%PDF-')));
    const photoData = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#ea580c"/><text x="22" y="96" fill="white" font-size="24">FOTO TESTE ADO</text></svg>').toString('base64')}`;
    const reportHtml = await page.evaluate(photo => diaryReport({
      obra_nome: 'Obra sintética ADO', data: '2026-10-15', numero: 7,
      cliente: 'Cliente de teste', responsavel: 'Pessoa de teste',
      tarefas: [{ item: 'TR-01', empresa: 'Equipe sintética', quantidade: '2', descricao: 'Instalação de teste', observacoes: '' }],
      fotos: [{ data: photo, tipo: 'Geral', legenda: 'Foto de teste' }]
    }), photoData);
    const document = await page.evaluate(html => window.adoDesktopPrint.previewDocument(html, 'Diario-sintetico'), reportHtml);
    assert.equal(document.previewed, true);
    assert.ok(fs.readFileSync(document.filePath).subarray(0, 5).equals(Buffer.from('%PDF-')));
    const previews = await electron.evaluate(() => globalThis.adoPreviewPaths);
    assert.deepEqual(previews, [current.filePath, document.filePath]);
    assert.equal(await electron.evaluate(() => globalThis.adoSaveDialogs), 0);
    const saved = await page.evaluate(html => window.adoDesktopPrint.saveDocument(html, 'Diario-sintetico'), reportHtml);
    assert.equal(saved.canceled, false);
    assert.equal(await electron.evaluate(() => globalThis.adoSaveDialogs), 1);
    assert.ok(fs.readFileSync(diarioPdf).subarray(0, 5).equals(Buffer.from('%PDF-')));
    console.log('Pré-visualização abre sem diálogo de salvamento; Salvar PDF permanece separado.');
  } finally {
    if (electron) await electron.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
