const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {_electron}=require(process.env.ADO_TEST_PLAYWRIGHT || 'playwright');
const root=process.env.ADO_TEST_SOURCE || path.resolve(__dirname,'../..');
const fixture=path.join(__dirname,'tmp/desktop-v221');fs.mkdirSync(fixture,{recursive:true});
process.env.TEMP=fixture;process.env.TMP=fixture;
const profile=path.join(fixture,'.painel-ado-profile');fs.mkdirSync(profile,{recursive:true});
fs.writeFileSync(path.join(profile,'ado-server-port.json'),JSON.stringify({port:48645}));
async function launch(){return _electron.launch({executablePath:path.join(root,'release/v2.2.1/win-unpacked/Painel ADO.exe'),args:['--no-sandbox'],env:{...process.env,PORTABLE_EXECUTABLE_DIR:fixture}})}
(async()=>{
 let app;
 try{
  app=await launch();let page=await app.firstWindow();await page.waitForLoadState('domcontentloaded');
  await page.getByRole('button',{name:'Entrar no painel',exact:true}).waitFor();
  const info=await page.evaluate(async()=>({origin:location.origin,locked:Object.isFrozen(window.ADO_CONFIG),sdk:typeof window.supabase?.createClient,photo:await new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i.naturalWidth>0);i.onerror=()=>resolve(false);i.src='ado-login-obra.png'})}));
  assert.equal(info.origin,'http://127.0.0.1:48645');assert.equal(info.locked,true);assert.equal(info.sdk,'function');assert.equal(info.photo,true);
  assert.equal((await page.request.get(info.origin+'/api/db')).status(),404);
  // Rotas não reconhecidas devolvem a interface; nunca o código ou arquivo privado.
  for(const url of ['/server.js','/.env']){const res=await page.request.get(info.origin+url);assert.match(res.headers()['content-type'],/text\/html/);assert.ok((await res.text()).includes('ado-access.js'));}
  await page.evaluate(()=>localStorage.setItem('ado_v22_test_marker','persistent'));
  await app.evaluate(({session})=>session.defaultSession.flushStorageData());await app.close();app=null;
  app=await launch();page=await app.firstWindow();await page.getByRole('button',{name:'Entrar no painel',exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('ado_v22_test_marker')),'persistent');
  console.log('EXE 2.2: login, foto, conexão nativa, SDK local, APIs antigas bloqueadas e persistência após reinício passaram. Perfil isolado; sem login real.');
 }finally{if(app)await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
