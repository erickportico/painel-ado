// Publish only the browser interface. The desktop server and local data stay out.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'public');
const assets = ['ado-config.js', 'ado-access.js', 'ado-access.css', 'ado-indicators.js', 'ado-indicators.css', 'ado-login-obra.png', 'ado-background.jpg', 'ado-logo-main.png', 'ado-logo-clean.png',
  'vendor/supabase.js', 'vendor/SUPABASE-LICENSE.txt'];
for (const script of ['ado-config.js','ado-access.js','ado-indicators.js']) new vm.Script(fs.readFileSync(path.join(root,script),'utf8'),{filename:script});
const html = fs.readFileSync(path.join(root, 'painel_ado.html'), 'utf8');
for (const [i, match] of [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].entries()) {
  if (!/\bsrc\s*=/.test(match[1])) new vm.Script(match[2], { filename: `painel-script-${i}.js` });
}
const expected = new Set(['index.html', 'painel_ado.html', 'version.json', ...assets]);
function inventory(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isSymbolicLink()) throw new Error('Link simbólico não permitido na saída web.');
    const name = prefix + entry.name;
    return entry.isDirectory() ? inventory(path.join(dir, entry.name), name + '/') : [name];
  });
}
for (const file of inventory(out)) {
  if (!expected.has(file)) throw new Error(`Arquivo inesperado em public: ${file}. Revise antes de publicar.`);
}
fs.mkdirSync(out, { recursive: true });
for (const file of assets) {
  const source = path.join(root, file);
  if (!fs.lstatSync(source).isFile()) throw new Error(`Asset inválido: ${file}`);
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'painel_ado.html'), html);
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({
  version: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
  entrypoint: 'painel_ado.html', mode: 'static-browser'
}) + '\n');
const published = inventory(out);
if (published.length !== expected.size || published.some(file => !expected.has(file))) {
  throw new Error('A saída web não corresponde à lista permitida.');
}
console.log(`Interface web validada: ${published.length} arquivos, sem servidor, chaves administrativas ou dados locais.`);
