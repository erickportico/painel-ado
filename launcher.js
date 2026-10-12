(() => {
  const root=document.documentElement;
  const drawer=document.getElementById('adoDrawer');
  const configModal=document.getElementById('configModal');
  const fileInput=document.getElementById('backgroundFile');
  const serverDot=document.getElementById('serverDot');
  const supabaseDot=document.getElementById('supabaseDot');
  const BG_KEY='ADO_LAUNCHER_BACKGROUND_V5';

  const icons={
    home:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/></svg>`,
    gear:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.4"/><path d="M19.4 13.4 21 14.6l-1.8 3-2-.7a8 8 0 0 1-1.5.9l-.3 2.1h-3.4l-.3-2.1a8 8 0 0 1-1.5-.9l-2 .7-1.8-3 1.6-1.2a7.6 7.6 0 0 1 0-2.8L6.4 9.4l1.8-3 2 .7a8 8 0 0 1 1.5-.9L12 4.1h3.4l.3 2.1a8 8 0 0 1 1.5.9l2-.7 1.8 3-1.6 1.2a7.6 7.6 0 0 1 0 2.8Z"/></svg>`,
    folder:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5h7l2 2h9v10H3z"/><path d="M3 7.5V5h6l2 2.5"/></svg>`,
    doc:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v5h4M9 12h6M9 16h6"/></svg>`,
    logout:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H5v16h5M13 8l4 4-4 4M8 12h9"/></svg>`,
    wifi:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9.5a12.2 12.2 0 0 1 16 0M7 13a7.6 7.6 0 0 1 10 0M10 16.5a3.1 3.1 0 0 1 4 0M12 20h.01"/></svg>`,
    db:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5.5" rx="7" ry="3"/><path d="M5 5.5v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6M5 11.5v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg>`,
    chart:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V11M10 20V7M16 20V4M3 20h17"/></svg>`,
    money:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h8l4 4v14H7z"/><path d="M15 3v5h4M12 10.8v7.4M14.2 12.2c-.5-.8-1.2-1.1-2.1-1.1-1.2 0-2 .6-2 1.4 0 2.4 4.3 1 4.3 3.4 0 .9-.8 1.5-2.1 1.5-1 0-1.8-.4-2.4-1.1"/></svg>`,
    truck:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>`
  };
  document.querySelectorAll('[data-icon]').forEach(el=>{const name=el.dataset.icon;if(icons[name])el.innerHTML=icons[name]});

  function setBg(data){if(data)root.style.setProperty('--bg',`url("${data}")`);else root.style.setProperty('--bg',"url('ado-background.jpg')")}
  try{setBg(localStorage.getItem(BG_KEY))}catch{setBg(null)}

  document.getElementById('drawerToggle').addEventListener('click',()=>drawer.classList.toggle('collapsed'));
  function openPanel(tab='dashboard'){window.location.href='painel_ado.html#'+encodeURIComponent(tab)}
  document.querySelectorAll('.module[data-target]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.target)));
  
  document.querySelectorAll('[data-action]').forEach(b => {
    b.addEventListener('click', () => {
      const a = b.dataset.action;

      if (a === 'docs') {
        alert('Documentação em breve.');
        return;
      }

      if (a === 'data') {
        alert('Os dados ficam no Supabase (ou no navegador, se não houver chaves). Veja em Configurações do painel.');
        return;
      }

      if (a === 'exit') {
        window.location.replace('about:blank');
      }
    });
  });
  document.getElementById('closeConfig').addEventListener('click',()=>configModal.hidden=true);
  configModal.addEventListener('click',e=>{if(e.target===configModal)configModal.hidden=true});
  fileInput.addEventListener('change',()=>{
    const file=fileInput.files?.[0];if(!file)return;
    if(!file.type.startsWith('image/')){alert('Selecione uma imagem válida.');return}
    const reader=new FileReader();reader.onload=()=>{try{localStorage.setItem(BG_KEY,reader.result);setBg(reader.result)}catch{alert('Imagem muito grande para o armazenamento do navegador. Use uma imagem menor.')}};reader.readAsDataURL(file)
  });
  document.getElementById('resetBackground').addEventListener('click',()=>{try{localStorage.removeItem(BG_KEY)}catch{}setBg(null);fileInput.value=''})
  document.getElementById('openPanelConfig').addEventListener('click',()=>openPanel('config'));
  async function health(){
  serverDot.className='';
  let ok=false;
  try{ok=Object.keys(localStorage).some(k=>/supabase|sb_/i.test(k)&&localStorage.getItem(k))}catch{}
  supabaseDot.className=ok?'':'warn';
  supabaseDot.title=ok?'Supabase conectado':'Supabase não configurado (modo local)';
}
health();
})();
