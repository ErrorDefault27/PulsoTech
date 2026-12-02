'use strict';
const paths={
  radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 7-7"/><circle cx="12" cy="12" r="1"/>',
  pulse:'<path d="M2 13h5l3-9 4 16 3-10 2 3h3"/>',
  chart:'<path d="M3 3v17h18M6 14l4-4 4 2 6-7"/>',
  trend:'<path d="m3 6 6 6 4-4 7 7m-6 0h6V9"/>',
  heart:'<path d="M20.7 5.9a5.1 5.1 0 0 0-7.3 0L12 7.3l-1.4-1.4a5.1 5.1 0 0 0-7.3 7.2L12 21l8.7-7.9a5.1 5.1 0 0 0 0-7.2Z"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 4.6 4.6"/>',
  bolt:'<path d="m13 2-9 12h7l-1 8 10-14h-7z"/>',
  sliders:'<path d="M3 6h5m4 0h9M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  sort:'<path d="M4 6h16M4 12h11M4 18h6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  gpu:'<rect x="3" y="5" width="18" height="12" rx="1.5"/><circle cx="8.5" cy="11" r="2.5"/><circle cx="16" cy="11" r="2.5"/><path d="M5 18v2m3-3v3m3-3v3"/>',
  cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3"/>',
  board:'<rect x="4" y="3" width="16" height="18" rx="2"/><rect x="7" y="6" width="5" height="5"/><path d="M15 6v7m2-7v7M7 15h5m-5 3h9"/>',
  mouse:'<rect x="5.5" y="2" width="13" height="20" rx="6.5"/><path d="M12 5v5"/>',
  ssd:'<rect x="2" y="7" width="20" height="10" rx="2"/><rect x="5" y="10" width="4" height="4"/><path d="M12 10h3v4h-3zM19 10v4"/>',
  shop:'<path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10c1.1 2.1 3.4 2.1 4.5 0 1.1 2.1 3.4 2.1 4.5 0 1.1 2.1 3.4 2.1 4.5 0 1.1 2.1 3.4 2.1 4.5 0M9 20v-5h6v5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',plus:'<path d="M12 4v16M4 12h16"/>',tag:'<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1"/>'
};
function icon(name,extra=''){return '<svg aria-hidden="true" class="ico '+extra+'" viewBox="0 0 24 24">'+(paths[name]||'')+'</svg>';}
document.querySelectorAll('[data-icon]').forEach(el=>{el.outerHTML=icon(el.dataset.icon);});
const $=id=>document.getElementById(id);
const view=$('view'), search=$('search'), dialog=$('dialog');
const brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const money=cents=>brl.format(cents/100);
const formatDate=(iso,year=false)=>new Date(iso+'T12:00:00Z').toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',...(year?{year:'numeric'}:{}),timeZone:'UTC'});
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const quickCategories=[['Todos','grid'],['Placas de vídeo','gpu'],['Processadores','cpu'],['Periféricos','mouse']];
const sorts=[['relevancia','Maior economia (%)'],['menor','Menor preço'],['maior','Maior preço']];
const state={searchSort:'menor',category:'Todos',sort:'relevancia',q:'',store:'',max:null,days:30,source:'demo',lastProduct:''};
let model,version=0,toastTimer=0;
const cache=new Map();
function readLocal(key){try{const rows=JSON.parse(localStorage.getItem('pulsotech.'+key)||'[]');return Array.isArray(rows)?rows:[];}catch{return [];}}
let personal=readLocal('registros').filter(r=>r && typeof r.produto==='string' && typeof r.loja==='string' && /^\d{4}-\d{2}-\d{2}$/.test(r.data) && Number.isSafeInteger(r.preco) && r.preco>0);
function persist(key,data){try{localStorage.setItem('pulsotech.'+key,JSON.stringify(data));return true;}catch{return false;}}
function notify(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2700);}
function route(){const [page,id]=location.hash.slice(1).split('/');return {page:page==='historico'?page:'radar',id:id||state.lastProduct};}
const dayBR=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(value));
function localDate(){return dayBR(Date.now());}
async function api(path,fallback){
  if(cache.has(path))return cache.get(path);
  const pending=(async()=>{
    if(location.protocol==='file:')return fallback();
    const res=await fetch('api/'+path,{headers:{Accept:'application/json'}});
    if(!res.ok)throw new Error('Falha na consulta.');
    return res.json();
  })();
  cache.set(path,pending);
  try{return await pending;}catch(err){cache.delete(path);throw err;}
}
const catalog=(store='')=>api('catalogo'+(store?'?loja='+encodeURIComponent(store):''),()=>PulsoDados.catalogo(store));
const history=(id,days)=>api('historico/'+id+'?dias='+days,()=>PulsoDados.historico(id,days));
function badge(p){return '<span class="discount" title="Queda em relação ao maior preço da série de 90 dias">'+icon('trend')+' '+p.queda+'%</span>';}
function spark(values){const max=Math.max(...values),min=Math.min(...values);const pts=values.map((v,i)=>(2+65*i/(values.length-1)).toFixed(1)+','+(3+21*(1-(v-min)/(max-min||1))).toFixed(1));return '<svg class="spark" viewBox="0 0 70 30" aria-hidden="true"><path d="M'+pts.join(' L')+' L67,29 L2,29Z" fill="currentColor" opacity=".065"/><polyline points="'+pts.join(' ')+'" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>';}
function productCard(p){const link='#historico/'+p.id;return '<article class="card"><div class="picture '+p.img+'"><a class="image-link" href="'+link+'" aria-label="Analisar '+esc(p.nome)+'"><img src="assets/'+p.img+'.webp" alt="" loading="lazy"></a>'+badge(p)+'</div><div class="card-body"><div class="type">'+p.tipo+'</div><h3><a href="'+link+'">'+p.nome+'</a></h3><p class="model">'+p.modelo+'</p><div class="price-line"><div><del class="old" title="Maior preço da série de 90 dias">'+money(p.maior)+'</del><strong class="price">'+money(p.preco)+'</strong></div>'+spark(p.linha)+'</div></div><div class="card-bottom"><span class="store">'+icon('shop')+p.loja+'</span><a href="'+link+'" aria-label="Ver histórico de '+esc(p.nome)+'">'+icon('chart')+'Histórico</a></div></article>';}
function averageBefore(series,date){
  const start=new Date(Date.parse(date+'T12:00:00Z')-30*86400000).toISOString().slice(0,10);
  const daily=new Map();
  for(const x of series||[]){
    if(x.data>=start&&x.data<date&&x.preco>0)daily.set(x.data,Math.min(daily.get(x.data)??Infinity,x.preco));
  }
  const days=daily.size;
  return {days,avg:days?[...daily.values()].reduce((a,b)=>a+b,0)/days:null};
}
function percent(n){return Math.abs(n).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';}
function comparison(price,avg){
  if(!avg)return 'Sem média disponível';
  const delta=100*(price-avg)/avg;
  return Math.abs(delta)<0.05?'Na média':percent(delta)+(delta<0?' abaixo':' acima')+' da média';
}
function ranking(entries,date){
  const rows=[];
  const promosByName=new Map(promotions.map(a=>[norm(a.row.modelo),a]));
  const names=new Set(entries.map(a=>norm(a.row.modelo)));
  const combined=entries.map(a=>{
    const promo=promosByName.get(norm(a.row.modelo));
    return promo?{...a,series:[...a.series,...promo.series],offers:[...a.offers,...promo.offers]}:a;
  });
  for(const a of [...combined,...promotions.filter(p=>!names.has(norm(p.row.modelo)))]){
    const today=a.offers.filter(o=>o.preco>0&&o.consultaEm&&dayBR(o.consultaEm)===date).sort((a,b)=>a.preco-b.preco)[0];
    if(!today)continue;
    const {avg,days}=averageBefore(a.series,date);
    if(days<1||today.preco>=avg)continue;
    rows.push({...fromQuote({...a.row,...today,produto:a.row.produto,modelo:a.row.modelo,cupom:today.cupom,resgate:today.resgate,post:today.post,loja:today.loja,preco:today.preco,url:today.url,consultaEm:today.consultaEm,disponivel:true}),arquivado:!!a.arquivo||(isPromo(a.row.produto)&&promotionsArchived),avg,days,queda:100*(1-today.preco/avg)});
  }
  return rows.sort((a,b)=>b.queda-a.queda||b.days-a.days);
}
let promotions=lerPromocoes(globalThis.PulsoPosts);
let promotionsArchived=true;
const isPromo=id=>id.startsWith('grape-');
function promoFor(id){return promotions.find(a=>a.row.produto===id);}
function promoSearch(term){
  const words=norm(term).split(/\s+/);
  return promotions.filter(a=>words.every(w=>norm(a.row.modelo+' '+a.row.categoria).includes(w))).map(a=>fromQuote(a.row));
}
const refreshMs=3*60*1000;
let promoRequest,promoTime=0;
async function refreshPosts(){
  if(location.protocol==='file:'||Date.now()-promoTime<refreshMs)return;
  if(!promoRequest){promoTime=Date.now();promoRequest=(async()=>{
    try{
      const r=await fetch('api/promocoes',{signal:AbortSignal.timeout(12000)});
      if(!r.ok)return;
      const next=lerPromocoes(await r.json());
      if(next.length){
        const known=new Map(promotions.flatMap(a=>a.series.filter(x=>x.cupom||x.resgate).map(x=>[x.post,x])));
        for(const a of next)for(const x of a.series){
          const old=known.get(x.post);
          if(old&&old.preco===x.preco){x.cupom||=old.cupom;x.resgate||=old.resgate;}
        }
        promotions=next;promotionsArchived=false;
      }
    }catch{}finally{promoRequest=null;}
  })();}
  return promoRequest;
}
let feed=Object.values(globalThis.PulsoMercado||{}).map(a=>({...a,arquivo:true})),feedArchived=true,feedPending=false,feedTime=0;
let feedTimer;
function homeVisible(){return !document.hidden&&route().page==='radar'&&!state.q;}
function scheduleFeed(){
  clearTimeout(feedTimer);
  if(location.protocol!=='file:'&&homeVisible())feedTimer=setTimeout(refreshFeed,Math.max(0,feedTime+refreshMs-Date.now()));
}
async function refreshFeed(){
  if(location.protocol==='file:'||feedPending||!homeVisible())return;
  if(Date.now()-feedTime<refreshMs){scheduleFeed();return;}
  feedTime=Date.now();
  feedPending=true;
  const request=async path=>{
    const res=await fetch('api/'+path,{signal:AbortSignal.timeout(30000)});
    if(!res.ok)throw Error();
    return res.json();
  };
  async function refreshGroup(path,belongs){
    try{
      const rows=await request(path);
      if(!Array.isArray(rows)||!rows.length)return;
      feed=[...feed.filter(a=>!belongs(a)),...rows];
      feedArchived=feed.every(a=>a.arquivo);
    }catch{}
  }
  async function refreshCategories(){
    const queue=Object.entries(await request('categorias'));
    async function next(){
      while(queue.length){
        const [code,label]=queue.shift();
        await refreshGroup('destaques/'+code,a=>a.row.slug&&a.row.categoria===label);
      }
    }
    await Promise.all([next(),next(),next()]);
  }
  try{await Promise.allSettled([refreshGroup('destaques',a=>!a.row.slug),refreshCategories(),refreshPosts()]);}
  finally{feedPending=false;if(homeVisible())render();scheduleFeed();}
}
function feedDate(){
  if(!feedArchived)return localDate();
  return [...feed,...promotions].flatMap(a=>a.offers).filter(o=>o.consultaEm).map(o=>dayBR(o.consultaEm)).sort().at(-1)||localDate();
}
function storeDestination(value){
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||/(^|\.)(t\.me|telegram\.(me|org)|grapetec\.com\.br)$/.test(url.hostname))return null;
    return url.href;
  }catch{return null;}
}
function offerLink(p){
  const url=storeDestination(p?.url);
  return url?'<a class="btn primary offer-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Ir para a oferta</a>':'';
}
function headline(p){
  const family=p.nome.match(/\b(?:RTX|GTX|RX)\s*[- ]?\s*\d{3,4}(?:\s*(?:Ti|Super|XTX|XT)\b)*/i);
  const title=family?family[0].toUpperCase().replace(/TI\b/,'Ti'):p.nome;
  return '<section class="hero radar-feature"><div class="hero-content"><span class="feature-label">'+icon('bolt')+'Destaque do radar</span><h1>'+esc(title)+'</h1>'+(title.toLowerCase()!==p.nome.toLowerCase()?'<p class="spec">'+esc(p.nome)+'</p>':'')+'<div class="hero-price"><b>'+money(p.preco)+'</b><span>'+esc(p.loja)+'</span></div><div class="offer-actions">'+offerLink(p)+'<button class="btn" data-open-store="'+esc(p.id)+'">'+icon('chart')+' Ver histórico</button></div></div></section>';
}
function dailyCard(p){
  return '<article class="card online-card"><div class="picture online-picture"><button class="online-image-button" data-open-store="'+p.id+'" aria-label="Ver histórico de '+esc(p.nome)+'">'+storePhoto(p)+'</button><span class="discount">'+percent(p.queda)+' abaixo</span>'+'</div><div class="card-body"><div class="type">'+esc(p.tipo)+'</div><h3><button class="store-title" data-open-store="'+p.id+'">'+esc(p.nome)+'</button></h3><p class="model">'+esc(p.loja)+(p.post?' · Promoção publicada':'')+(p.arquivado||feedArchived?' · Arquivo':'')+'</p><div class="online-price">'+money(p.preco)+'</div>'+(p.cupom?'<p class="baseline">Cupom <strong>'+esc(p.cupom)+'</strong></p>':p.resgate?'<p class="baseline">Com resgate de cupom</p>':'')+'<p class="baseline">Média anterior: '+money(p.avg)+' · '+p.days+'/30 dias</p><div class="offer-actions">'+offerLink(p)+'<button class="btn" data-open-store="'+p.id+'">'+icon('chart')+' Ver histórico</button></div></div></article>';
}
function selectOptions(opts,current){return opts.map(([key,label])=>'<option value="'+esc(key)+'"'+(key===current?' selected':'')+'>'+esc(label)+'</option>').join('');}
function empty(title,desc,button=''){return '<div class="empty">'+icon('radar')+'<h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p>'+button+'</div>';}
const tracked=new Map(readLocal('produtos-da-loja').filter(p=>p&&/^(?:grape-|info-|pc-|radar-|fuji-|waz-)[a-z0-9-]+$/.test(p.id)&&typeof p.nome==='string').map(p=>[p.id,p]));
const products=()=>[...model.produtos,...tracked.values()];
const live={term:'',page:1,status:'idle',rows:[],more:false,timer:0,controller:null};
const archive=globalThis.PulsoMercado||{};
const archivedItem=id=>promoFor(id)||archive[id]||archive[id.slice(6)]||Object.values(archive).find(a=>a.row.produto===id);
const cachedModels=new Map();
function archiveDetail(p){
  const a=archivedItem(p.id);
  return a?{serie:a.series,ofertas:a.offers,arquivo:true,fonte:p.slug?'https://pcfinder.com.br':'https://radargpu.com.br/produto/'+p.id.slice(6)+'/'}:null;
}
async function marketInfo(p){
  if(isPromo(p.id)){
    await refreshPosts();
    const a=promoFor(p.id);
    return a?{serie:a.series,ofertas:a.offers.filter(o=>dayBR(o.consultaEm)===localDate()),arquivo:promotionsArchived,fonte:'https://grapetec.com.br/radar/'}:null;
  }
  if(location.protocol==='file:')return archiveDetail(p);
  const prior=cachedModels.get(p.id);
  if(prior&&Date.now()-prior.time<180000)return prior.value;
  const path=p.slug?'api/comparar/'+encodeURIComponent(p.slug):'api/mercado/'+p.id.slice(6);
  try{const r=await fetch(path,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error();
    const value=await r.json();cachedModels.set(p.id,{value,time:Date.now()});return value;
  }catch{return archiveDetail(p);}
}
function marketPage(p,d){
  const promo=isPromo(p.id);
  // Uma família como RTX 5060 tem sua própria série, separada de variantes de varejistas.
  const matches=promo?[]:promotions.filter(a=>norm(a.row.modelo)===norm(p.nome));
  if(d&&matches.length===1)d={...d,serie:[...matches[0].series,...d.serie],ofertas:[...matches[0].offers.filter(o=>dayBR(o.consultaEm)===localDate()),...d.ofertas]};
  const end=!promo&&d?.arquivo&&d?.serie?.length?d.serie.map(x=>x.data).sort().at(-1):localDate(),start=new Date(Date.parse(end+'T12:00:00Z')-(state.days-1)*86400000).toISOString().slice(0,10);
  const days=new Map();
  const observations=[...(d?.serie||[]),...(d?.ofertas||[]).filter(o=>o.consultaEm&&o.preco>0).map(o=>({...o,data:dayBR(o.consultaEm)}))];
  for(const x of observations)if(x.data>=start&&x.data<=end&&x.preco>0&&(!days.has(x.data)||days.get(x.data).preco>x.preco))days.set(x.data,x);
  const series=[...days.values()].sort((a,b)=>a.data.localeCompare(b.data));
  const low=series.reduce((a,x)=>!a||a.preco>x.preco?x:a,null);
  const offers=new Map();
  for(const o of d?.ofertas||[])if(o.preco>0&&(!offers.has(o.loja)||offers.get(o.loja).preco>o.preco))offers.set(o.loja,o);
  const rows=[...offers.values()].sort((a,b)=>a.preco-b.preco);
  const best=rows[0],quoteDay=best?.consultaEm?dayBR(best.consultaEm):null;
  const baseline=quoteDay?averageBefore(d?.serie,quoteDay):{avg:null,days:0};
  const metric=(label,value,detail)=>'<div class="metric"><small>'+label+'</small><b>'+value+'</b><small>'+detail+'</small></div>';
  const ranges=[7,30,90].map(n=>'<button data-days="'+n+'" aria-pressed="'+(n===state.days)+'" class="'+(n===state.days?'sel':'')+'">'+n+'d</button>').join('');
  const link=(url,label)=>typeof url==='string'&&url.startsWith('https://')?'<a class="store-out" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>':esc(label);
  const top='<div class="crumb"><a href="#radar">Explorar</a>'+icon('right')+'Histórico</div><div class="history-top"><h1 class="page-title">Histórico de preços</h1></div><div class="overview">'+storePhoto(p,'thumb')+'<div><div class="type">'+esc(p.tipo)+'</div><h2>'+esc(p.nome)+'</h2></div>'+'</div>';
  const banner=!d?'<p class="help">A fonte não respondeu. Tente novamente mais tarde.</p>':d.arquivo||d.ofertasArquivadas||d.historicoArquivado?'<p class="help">Dados arquivados. Confira a data de cada observação.</p>':'';
  return top+banner+(best?'<div class="offer-actions detail-offer">'+offerLink(best)+'</div>':'')+'<div class="metrics">'+metric(promo?'Oferta publicada hoje':'Menor oferta encontrada',rows.length?money(rows[0].preco):'Sem oferta',rows.length?esc(rows[0].loja)+(quoteDay?' · '+formatDate(quoteDay,true):''):(promo?'Sem publicação na data da fonte':'Sem estoque confirmado'))+metric('Mínima em '+state.days+' dias',low?money(low.preco):'Sem dados',low?formatDate(low.data,true)+' · '+esc(low.loja||'')+(low.cupom?' · '+esc(low.cupom):''):'Sem observações')+metric('Oferta vs. média anterior de 30 dias',baseline.avg?comparison(best.preco,baseline.avg):'Sem histórico',baseline.avg?money(baseline.avg)+' · '+baseline.days+' de 30 dias com registro':'Sem dias anteriores à cotação')+'</div><div class="history-grid"><section class="chart-panel"><div class="panel-head"><h3>Evolução do menor preço</h3><div class="periods">'+ranges+'</div></div>'+(low?chart(series)+'<p class="chart-caption">Cada ponto é a mínima registrada naquele dia.'+(series.some(x=>x.cupom||x.resgate)?' Pontos dourados indicam ofertas com cupom identificado.':'')+' A oferta disponível pode mudar depois do registro. Mínima em '+formatDate(low.data,true)+'.</p>':empty('Sem histórico neste período','Escolha outro período para consultar a cobertura.'))+'</section><section class="table-panel"><h3>Ofertas por loja</h3>'+(rows.length?table(['Loja','Consulta','Preço'],rows.map(o=>[link(storeDestination(o.url),o.loja)+(o.cupom?' · '+esc(o.cupom):o.resgate?' · resgatar cupom':''),o.consultaEm?formatDate(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date(o.consultaEm)),true):'—',money(o.preco)])):'<p class="help">Nenhuma oferta disponível nas fontes consultadas.</p>')+'</section></div>'+(series.length?'<details class="details"><summary>Consultar valores por data</summary><div class="records-scroll">'+table(['Data','Loja','Menor preço','Condição'],series.slice().reverse().map(x=>[formatDate(x.data,true),esc(x.loja||'—'),money(x.preco),x.cupom?'Cupom '+esc(x.cupom):x.resgate?'Com resgate de cupom':x.post?'Promoção registrada':'Preço anunciado']))+'</div></details>':'')+'<p class="chart-caption">'+(promo?'':'Fonte: '+link(d?.fonte,p.slug?'PCFinder':'RadarGPU')+'. ')+'Preços anunciados, sem frete. Ofertas publicadas entram pelo valor final registrado. Confira as condições e a validade na loja. A cobertura varia por modelo.</p>';
}

function fromQuote(q){
  return {id:q.produto,nome:q.modelo,tipo:q.categoria||'Produto',categoria:categoryFor(q.categoria),
    cupom:q.cupom,resgate:q.resgate,post:q.post,slug:q.slug,ofertas:q.ofertas,modelo:q.loja,detalhe:'Catálogo da loja',externo:true,consulta:true,loja:q.loja,imagem:q.imagem,
    url:q.url,preco:q.preco,disponivel:q.disponivel,consultaEm:q.consultaEm};
}
function categoryFor(label=''){
  const s=norm(label||'');
  if(s.includes('placa de video'))return 'Placas de vídeo';
  if(s.includes('processador'))return 'Processadores';
  if(s.includes('placa mae')||s.includes('placa-mae'))return 'Placas-mãe';
  if(/ssd|disco|armazenamento|^hd$/.test(s))return 'Armazenamento';
  if(/teclado|mouse|headset|periferico/.test(s))return 'Periféricos';
  if(/^monitor(es)?$/.test(s))return 'Monitores';
  if(/^coolers?$/.test(s))return 'Coolers';
  return label||'Tecnologia';
}
function remember(p){
  if(model.produtos.some(x=>x.id===p.id))return true;
  const next=new Map(tracked).set(p.id,p);
  if(!persist('produtos-da-loja',[...next.values()]))return false;
  tracked.set(p.id,p);return true;
}
function referencePhoto(p){
  const type=norm(p.tipo||p.categoria||'');
  if(type.includes('notebook')&&/asus.*tuf/i.test(p.nome))return 'tuf';
  if(/placa.*video/.test(type))return 'gpu';
  if(/processador/.test(type))return 'cpu';
  if(/placa.*mae/.test(type))return 'board';
  if(/teclado/.test(type))return 'keyboard';
  if(/mouse/.test(type)&&!/pad/.test(type))return 'mouse';
  if(/ssd/.test(type))return 'ssd';
  return '';
}
function storePhoto(p,cls=''){
  const ref=referencePhoto(p);
  const src=p.imagem||(ref?'assets/'+ref+'.webp':'');
  const caption='<small class="image-caption">Imagem de referência</small>';
  const img=src?'<img class="'+cls+'" src="'+esc(src)+'" alt="" loading="lazy" referrerpolicy="no-referrer" data-image-ref="'+ref+'">':'';
  return '<span class="product-visual '+cls+(p.imagem?'':ref?' reference':' no-photo')+'">'+img+caption+'<span class="missing-image">Foto indisponível</span></span>';
}
function stopSearch(){
  clearTimeout(live.timer);live.controller?.abort();
  Object.assign(live,{term:'',page:1,status:'idle',rows:[],more:false,controller:null});
}
function runSearch(term,page=1,delay=350){
  stopSearch();
  if(term.length<2)return;
  if(location.protocol==='file:'){const words=norm(term).split(/\s+/);live.rows=Object.values(archive).map(a=>fromQuote(a.row)).filter(p=>words.every(w=>norm(p.nome+' '+p.id).includes(w)));live.status='ready';live.note='Arquivo local · consulta online disponível com o backend';return;}
  const controller=new AbortController();
  Object.assign(live,{term,page,controller,status:'loading'});
  live.timer=setTimeout(async()=>{
    const timeout=setTimeout(()=>controller.abort(),14000);
    try{
      const params=new URLSearchParams({q:term,pagina:String(page)});
      const res=await fetch('api/busca?'+params,{signal:controller.signal,cache:'no-store'});
      if(!res.ok)throw new Error('Busca indisponível');
      const answer=await res.json();
      if(live.controller!==controller)return;
      live.note=(answer.indisponiveis||[]).length?'Fontes indisponíveis: '+answer.indisponiveis.join(', '):'';live.rows=answer.resultados.map(fromQuote);live.more=answer.mais;live.status='ready';
    }catch{if(live.controller===controller)live.status='error';}
    finally{clearTimeout(timeout);if(live.controller===controller&&route().page==='radar')render();}
  },delay);
}
function storeCard(p,stored=false){
  const promo=isPromo(p.id);const price=promo?'Último preço · '+money(p.preco):p.disponivel?money(p.preco):'Sem estoque';
  const open='<button class="store-title" data-open-store="'+p.id+'">'+esc(p.nome)+'</button>';
  const date=new Date(p.consultaEm);
  const when=stored&&Number.isFinite(date.getTime())?' · '+date.toLocaleDateString('pt-BR'):'';
  const action=stored||promo||p.slug||p.id.startsWith('radar-')?'<button class="btn" data-open-store="'+p.id+'">'+icon('chart')+' Histórico</button>':
    '<button class="btn" data-track="'+p.id+'">'+icon(p.disponivel?'plus':'chart')+(p.disponivel?' Salvar preço':' Acompanhar')+'</button>';
  const outbound=(p.disponivel||promo)?offerLink(p):'';
  return '<article class="card online-card"><div class="picture online-picture"><button class="online-image-button" data-open-store="'+p.id+'" aria-label="Ver histórico de '+esc(p.nome)+'">'+storePhoto(p)+'</button>'+'</div><div class="card-body"><div class="type">'+esc(p.tipo)+'</div><h3>'+open+'</h3><p class="model">'+icon('shop')+' '+esc(p.loja)+(promo?' · '+formatDate(dayBR(p.consultaEm),true):when)+'</p><div class="online-price">'+price+'</div><div class="online-actions">'+action+outbound+'</div></div></article>';
}
function sortSearch(rows,term){
  const query=norm(term);
  function relevance(p){
    const name=norm(p.nome), words=name.split(/[^a-z0-9]+/);
    if(name===query)return 0;
    if(name.startsWith(query+' '))return 1;
    if(words.includes(query)||name.includes(query))return 2;
    return 3;
  }
  const price=p=>(isPromo(p.id)||p.disponivel)&&p.preco>0?p.preco:null;
  return [...rows].sort((a,b)=>{
    const x=price(a),y=price(b);
    if((x===null)!==(y===null))return x===null?1:-1;
    if(state.searchSort==='relevancia')return relevance(a)-relevance(b);
    return state.searchSort==='maior'?y-x:x-y;
  });
}
function searchView(data){
  const term=state.q.trim();
  let body;
  if(term.length<2)body=empty('Digite mais uma letra','A busca na loja começa a partir de dois caracteres.');
  else if(live.status==='error')body=empty('A loja não respondeu','Tente novamente para consultar as fontes de preços.','<button class="btn" data-act="retry-search">Tentar novamente</button>');
  else if(live.status!=='ready')body='<div class="loading" role="status">Buscando nas lojas…</div>';
  else if(!live.rows.length)body=empty('Nenhum modelo encontrado','Tente uma marca, modelo ou categoria mais ampla.');
  else {
    body='<div class="grid">'+sortSearch(live.rows,term).map(p=>storeCard(p)).join('')+'</div>';
    if(live.page>1||live.more)body+='<div class="search-pages"><button class="btn" data-page="'+(live.page-1)+'" '+(live.page===1?'disabled':'')+'>Anterior</button><span>Página '+live.page+'</span><button class="btn" data-page="'+(live.page+1)+'" '+(!live.more?'disabled':'')+'>Próxima</button></div>';
  }
  const posted=term.length>=2?sortSearch(promoSearch(term),term).slice(0,20):[];
  const order='<div class="search-toolbar"><span>Resultados para <b>“'+esc(term)+'”</b></span><label>Ordenar por <span class="select-wrap"><select id="search-sort">'+selectOptions([['menor','Menor preço'],['relevancia','Relevância'],['maior','Maior preço']],state.searchSort)+'</select>'+icon('down','chev')+'</span></label></div>';
  return order+(posted.length?'<section class="section"><h2 class="page-title">Histórico de promoções</h2><p class="view-sub">Menores preços registrados nas promoções. Uma série de família pode reunir variantes.</p><div class="grid">'+posted.map(p=>storeCard(p)).join('')+'</div></section>':'')+'<section class="section search-results"><div class="section-head"><div class="title"><span class="heading-icon">'+icon('search')+'</span><h1 class="page-title">Busca nas lojas</h1></div><button class="small-btn" data-act="reset">Limpar busca</button></div>'+(live.more||live.page>1?'<p class="view-sub">Ordenação dos resultados desta página.</p>':'')+''+(live.note?'<p class="help">'+esc(live.note)+'</p>':'')+body+'</section>';
}
function openStoreItem(id,save){
  const p=live.rows.find(p=>p.id===id)||(promoFor(id)?fromQuote(promoFor(id).row):null)||ranking(feed,feedDate()).find(p=>p.id===id)||tracked.get(id)||(archivedItem(id)?fromQuote(archivedItem(id).row):null);
  if(!p)return;
  if(!remember(p)){notify('O navegador não conseguiu salvar o produto.');return;}
  if((save||(!isPromo(p.id)&&!p.slug&&!p.id.startsWith('radar-')))&&p.disponivel){
    const observations=p.ofertas?.length?p.ofertas:[p];
    if(!observations.every(o=>saveObservedPrice(p.id,o.loja,o.preco,o.consultaEm))){notify('O navegador não conseguiu salvar a cotação.');return;}
    notify('Cotação salva no histórico.');
  }
  state.source='personal';state.lastProduct=p.id;
  if(route().page==='historico'&&route().id===id)render();else location.hash='historico/'+id;
}
function saveObservedPrice(produto,loja,preco,consultaEm){
  const dt=new Date(consultaEm);
  const data=[dt.getFullYear(),String(dt.getMonth()+1).padStart(2,'0'),String(dt.getDate()).padStart(2,'0')].join('-');
  return upsertRecord({produto,loja,preco,data,origem:'loja'});
}

function resetFilters(){stopSearch();Object.assign(state,{category:'Todos',sort:'relevancia',q:'',store:'',max:null});search.value='';}
function listing(page,data){
  const extraCategory=!quickCategories.some(([name])=>name===state.category);
  const filtered=extraCategory||state.store||state.max!==null;
  const date=feedDate(),ranked=ranking(feed,date);
  const pool=ranked;
  const rows=pool.filter(p=>(!state.store||p.loja===state.store)&&(state.category==='Todos'||p.categoria===state.category)&&(state.max===null||(p.preco!=null&&p.preco<=state.max)));
  if(state.sort==='menor')rows.sort((a,b)=>(a.preco??Infinity)-(b.preco??Infinity));
  if(state.sort==='maior')rows.sort((a,b)=>b.preco-a.preco);
  if(state.sort==='queda')rows.sort((a,b)=>(b.queda??-1)-(a.queda??-1));
  const featured=!state.q&&!filtered&&state.category==='Todos'?ranked.find(p=>p.categoria==='Placas de vídeo'):null;
  const filtersLabel=filtered?'Mais filtros •':'Mais filtros';
  const header='<div class="section-head"><div class="title"><span class="heading-icon">'+icon('radar')+'</span><h2 class="page-title">'+(state.q?'Resultados da busca':(date===localDate()?'Melhores preços de hoje':'Ofertas de '+formatDate(date,true)))+'</h2><span class="count" aria-label="'+rows.length+' produtos">'+rows.length+'</span></div><div class="head-actions"><button class="small-btn '+(filtered?'filtered':'')+'" data-act="filters">'+icon('sliders')+filtersLabel+'</button><label class="select-wrap">'+icon('sort')+'<select id="sort" aria-label="Ordenar ofertas">'+selectOptions(sorts,state.sort)+'</select>'+icon('down','chev')+'</label></div></div>';
  const cats='<div class="categories" aria-label="Categorias">'+quickCategories.map(([c,i])=>'<button class="chip '+(state.category===c?'chosen':'')+'" data-cat="'+c+'" aria-pressed="'+(state.category===c)+'">'+icon(i)+c+'</button>').join('')+'</div>';
  let content=rows.length?'<div class="grid">'+rows.map(dailyCard).join('')+'</div>':empty(!ranked.length?'Nenhuma oferta abaixo da média':'Nenhum produto encontrado',!ranked.length?'Sem cotação elegível entre os modelos acompanhados nesta data.':'Ajuste a categoria ou a faixa de preço.','<button class="btn" data-act="reset">Limpar filtros</button>');
  const summary=[extraCategory?esc(state.category):'',esc(state.store||''),state.max!==null?'Até '+money(state.max):'',state.q?'Busca por “'+esc(state.q)+'”':''].filter(Boolean).join(' · ');
  return (featured?headline(featured):'')+'<section class="section">'+header+cats+(summary?'<div class="filter-summary">'+summary+' <button data-act="reset">Limpar filtros</button></div>':'')+content+'</section>';
}
function chart(points){
  const nums=points.map(p=>p.preco),low=Math.min(...nums),high=Math.max(...nums),mid=(low+high)/2;
  const t=points.map(p=>Date.parse(p.data+'T12:00:00Z')),td=t.at(-1)-t[0];
  const lowestIndex=nums.indexOf(low);
  const xy=points.map((p,i)=>[(td?7+586*(t[i]-t[0])/td:300).toFixed(2),(high===low?70:6+128*(high-p.preco)/(high-low)).toFixed(2)]);
  const line=xy.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ');
  const couponPoints=points.flatMap((p,i)=>p.cupom||p.resgate?['<circle cx="'+xy[i][0]+'" cy="'+xy[i][1]+'" r="4.2" fill="#ffca67" stroke="#1e1524" stroke-width="1.4"><title>'+esc(formatDate(p.data)+' · '+money(p.preco)+' · '+(p.cupom||'Resgate de cupom'))+'</title></circle>']:[]).join('');
  const observations=points.map((p,i)=>({x:Number(xy[i][0])/600,y:Number(xy[i][1])/140,date:formatDate(p.data,true),store:p.loja&&p.loja!=='?'?p.loja:'Loja não informada',price:money(p.preco),coupon:p.cupom||''}));
  const plot='<div class="chart-plot" tabindex="0" role="group" aria-label="Explorar preços. Use as setas para percorrer as datas." data-observations="'+esc(JSON.stringify(observations))+'">';
  const ticks=(high===low?[low]:[high,mid,low]).map(v=>'<span>'+money(v)+'</span>').join('');
  return '<div class="chart-area"><div class="chart-scale"'+(high===low?' style="justify-content:center"':'')+'>'+ticks+'</div>'+plot+'<svg class="chart-svg" role="img" aria-label="Histórico com '+points.length+(points.length===1?' observação diária':' observações diárias')+'. Valores disponíveis na tabela." viewBox="0 0 600 140" preserveAspectRatio="none"><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff69b7" stop-opacity=".26"/><stop offset="1" stop-color="#ff69b7" stop-opacity="0"/></linearGradient></defs><path d="M0 6h600M0 70h600M0 134h600" fill="none" stroke="#46404c" stroke-dasharray="4 5" vector-effect="non-scaling-stroke"/><path d="'+line+' L'+xy.at(-1)[0]+' 140 L'+xy[0][0]+' 140Z" fill="url(#chartFill)"/><path d="'+line+'" stroke="#fc7dbb" fill="none" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="'+xy[lowestIndex][0]+'" cy="'+xy[lowestIndex][1]+'" r="4.7" fill="#79eab3"><title>Mínimo: '+money(low)+'</title></circle><circle cx="'+xy.at(-1)[0]+'" cy="'+xy.at(-1)[1]+'" r="4" fill="#ffa1cc"/>'+couponPoints+'</svg><span class="chart-guide" hidden></span><span class="chart-dot" hidden></span><output class="chart-pop" hidden><span></span><strong></strong></output></div></div><div class="xlabels"><span>'+formatDate(points[0].data)+'</span><span>'+formatDate(points.at(-1).data)+'</span></div>';
}
function bindChart(plot){
  const points=JSON.parse(plot.dataset.observations);
  const tip=plot.querySelector('.chart-pop'),guide=plot.querySelector('.chart-guide'),dot=plot.querySelector('.chart-dot');
  let selected=-1;
  function hide(){
    tip.hidden=guide.hidden=dot.hidden=true;
    selected=-1;
  }
  function show(index){
    const p=points[index];
    selected=index;
    tip.firstElementChild.textContent=p.date+' · '+p.store;
    tip.lastElementChild.textContent=p.price+(p.coupon?' · Cupom '+p.coupon:'');
    tip.hidden=guide.hidden=dot.hidden=false;
    guide.style.left=dot.style.left=(100*p.x)+'%';
    dot.style.top=(100*p.y)+'%';
    const x=p.x*plot.clientWidth;
    tip.style.left=Math.max(0,Math.min(x-tip.offsetWidth/2,plot.clientWidth-tip.offsetWidth))+'px';
    const y=p.y*plot.clientHeight;
    tip.style.top=(y>=tip.offsetHeight+12?y-tip.offsetHeight-9:Math.min(y+10,plot.clientHeight-tip.offsetHeight))+'px';
  }
  function inspect(e){
    const box=plot.getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width;
    const i=points.reduce((best,p,k)=>Math.abs(p.x-x)<Math.abs(points[best].x-x)?k:best,0);
    show(i);
  }
  plot.addEventListener('pointermove',inspect);
  plot.addEventListener('pointerdown',inspect);
  plot.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')hide();});
  plot.addEventListener('focus',()=>{if(selected<0)show(0);});
  plot.addEventListener('blur',hide);
  plot.addEventListener('keydown',e=>{
    if(e.key==='Escape'){hide();return;}
    const targets={ArrowLeft:Math.max(0,selected-1),ArrowRight:Math.min(points.length-1,selected+1),Home:0,End:points.length-1};
    if(Object.hasOwn(targets,e.key)){e.preventDefault();show(targets[e.key]);}
  });
}
function table(head,rows,caption=''){return '<table class="price-table">'+(caption?'<caption>'+esc(caption)+'</caption>':'')+'<thead><tr>'+head.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';}
function personalHistory(id){
  const records=personal.filter(r=>r.produto===id).sort((a,b)=>a.data.localeCompare(b.data));
  const daily=new Map(),stores=new Map();
  for(const r of records){daily.set(r.data,Math.min(daily.get(r.data)??Infinity,r.preco));stores.set(norm(r.loja),r);}
  const cutoff=Date.parse(localDate()+'T12:00:00Z')-(state.days-1)*86400000;
  const points=[...daily].filter(([d])=>Date.parse(d+'T12:00:00Z')>=cutoff).map(([data,preco])=>({data,preco}));
  return {points,stores:[...stores.values()].sort((a,b)=>a.preco-b.preco),records:records.filter(r=>Date.parse(r.data+'T12:00:00Z')>=cutoff).reverse()};
}
function historyPage(p,h){
  const demo=!p.externo&&state.source==='demo',mine=personalHistory(p.id),points=demo?h.serie:mine.points;
  const periods='<div class="periods" aria-label="Período">'+[7,30,90].map(d=>'<button data-days="'+d+'" class="'+(state.days===d?'sel':'')+'" aria-pressed="'+(state.days===d)+'">'+d+'d</button>').join('')+'</div>';
  const tabs=p.externo?'<div class="history-tools"><h3>Meus registros</h3><button class="btn primary" data-act="register">'+icon('plus')+' Registrar preço</button></div>':'<div class="history-tools"><div class="history-tabs"><button data-source="demo" class="'+(demo?'sel':'')+'" aria-pressed="'+demo+'">Demonstração</button><button data-source="personal" class="'+(!demo?'sel':'')+'" aria-pressed="'+(!demo)+'">Meus registros</button></div>'+(!demo?'<button class="btn primary" data-act="register">'+icon('plus')+' Registrar preço</button>':'')+'</div>';
  const top='<div class="crumb"><a href="#radar">Explorar</a>'+icon('right')+'Histórico</div><div class="history-top"><div><h1 class="page-title">Histórico de preços</h1><p class="view-sub">'+(demo?'Compare a evolução do menor preço entre as lojas do catálogo demonstrativo.':'Acompanhe os preços que você registrou neste navegador.')+'</p></div></div><div class="overview">'+(p.externo?storePhoto(p,'thumb'):'<img class="thumb" src="assets/'+p.img+'.webp" alt="">')+'<div><div class="type">'+esc(p.tipo)+'</div><h2>'+esc(p.nome)+'</h2><p class="model">'+p.modelo+' · '+p.detalhe+'</p></div>'+'</div>';
  const vals=points.map(p=>p.preco);
  const metrics=vals.length?'<div class="metrics">'+[['Último preço do período',vals.at(-1)],['Menor no período',Math.min(...vals)],['Maior no período',Math.max(...vals)]].map(([l,v])=>'<div class="metric"><small>'+l+'</small><b>'+money(v)+'</b></div>').join('')+'</div>':'';
  const storeRows=demo?p.ofertas:mine.stores;
  const storeTable=storeRows.length?table(demo?['Loja','Preço']:['Loja','Data','Preço'],storeRows.map((x,i)=>[esc(x.loja),...(demo?[]:[formatDate(x.data,true)]),'<strong class="'+(!i?'best':'')+'">'+money(x.preco)+'</strong>']),demo?'Preços simulados de '+formatDate(model.referencia,true):'Último registro de cada loja'):'<p class="chart-caption">As lojas aparecem após o primeiro registro.</p>';
  const live=p.consulta?'<div class="live-source"><button class="btn" data-act="quote">'+icon('shop')+' Consultar loja</button><p class="help">Preço e estoque informados pela loja no momento da consulta.</p></div>':'';
  const rawRows=demo?[...points].reverse().map(x=>[formatDate(x.data,true),money(x.preco)]):mine.records.map(x=>[formatDate(x.data,true),esc(x.loja),money(x.preco)]);
  return top+tabs+metrics+'<div class="history-grid"><section class="chart-panel"><div class="panel-head"><h3>Evolução do preço</h3>'+periods+'</div>'+(points.length?chart(points)+'<p class="chart-caption">Menor preço registrado por dia · '+(demo?'série demonstrativa':'registros pessoais')+'</p>':empty('Sem registros neste período','Registre um preço ou selecione um período maior.'))+'</section><section class="table-panel"><h3>Preços por loja</h3>'+storeTable+live+'</section></div>'+(rawRows.length?'<details class="details"><summary>Consultar valores por data ('+rawRows.length+')</summary><div class="records-scroll">'+table(demo?['Data','Menor preço']:['Data','Loja','Preço'],rawRows)+'</div></details>':'');
}
async function render(){
  const current=++version, {page,id}=route();
  document.querySelectorAll('[data-nav]').forEach(a=>{a.classList.toggle('active',a.dataset.nav===page);if(a.dataset.nav===page)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  view.setAttribute('aria-busy','true');
  try{
    model=PulsoDados.catalogo();
    let html;
    if(page==='historico'){
      const p=products().find(x=>x.id===id)||(!id?ranking(feed,feedDate())[0]:null)||(archivedItem(id)?fromQuote(archivedItem(id).row):null);
      if(!p){if(current===version)view.innerHTML=empty('Produto não salvo neste navegador','Pesquise o modelo na loja para abrir seu histórico.','<a class="btn" href="#radar">Explorar</a>');return;}
      state.lastProduct=p.id;
      const market=isPromo(p.id)||p.slug||p.id.startsWith('radar-');
      if(market&&!cachedModels.has(p.id))view.innerHTML='<p class="loading">Consultando lojas e histórico do modelo…</p>';
      const h=market?await marketInfo(p):p.externo?null:await history(p.id,state.days);
      if(current!==version)return;
      html=market?marketPage(p,h):historyPage(p,h);
    }else if(page==='radar'&&state.q.trim()){html=searchView(model);}
    else{if(page==='radar')refreshFeed();html=listing(page,model);}
    if(current!==version)return;
    view.innerHTML=html;document.querySelectorAll('.chart-plot').forEach(bindChart);document.title=({radar:'Radar de ofertas',historico:'Histórico de preços'})[page]+' | PulsoTech';
  }catch{if(current===version)view.innerHTML=empty('O radar não carregou','Confira a conexão e tente novamente.','<button class="btn" data-act="retry">Tentar novamente</button>');}
  finally{if(current===version)view.removeAttribute('aria-busy');}
}
function openDialog(title,body){
  $('dialog-body').innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+title+'</h2><button class="close" data-act="close" aria-label="Fechar">'+icon('close')+'</button></div>'+body;
  dialog.setAttribute('aria-labelledby','dialog-title'); dialog.showModal();
}
function about(){openDialog('Como comparamos os preços','<div class="explain"><p>Para cada modelo, comparamos a menor oferta observada na data indicada à média dos menores preços diários nos 30 dias anteriores. Cada dia com registro tem o mesmo peso. O dia da cotação e os dias sem dados ficam fora da média.</p><p>Economia (%) = (média − oferta) ÷ média × 100. A página inicial ordena os modelos acompanhados pela maior economia percentual. Usamos o preço anunciado informado pela fonte. Descontos públicos já incorporados podem aparecer. Quando há um preço final com cupom, usamos esse valor no ranking e na mínima diária. Cashback fica fora. Ofertas relâmpago entre coletas podem ficar fora do histórico.</p></div>');}
function filters(){
  const ranked=ranking(feed,feedDate());
  const options=[...new Set([...ranked.map(p=>p.categoria),state.category])].filter(c=>c!=='Todos').sort((a,b)=>a.localeCompare(b,'pt-BR'));
  openDialog('Filtrar ofertas','<form id="filter-form"><label class="field">Categoria<select name="category">'+selectOptions([['Todos','Todas as categorias'],...options.map(c=>[c,c])],state.category)+'</select></label><label class="field">Loja<select name="store">'+selectOptions([['','Todas as lojas'],...[...new Set(ranked.map(p=>p.loja).filter(Boolean))].map(l=>[l,l])],state.store)+'</select></label><label class="field">Preço máximo (R$)<input name="max" type="number" inputmode="decimal" step=".01" min="0" max="9999999" placeholder="Sem limite" value="'+(state.max!==null?state.max/100:'')+'"></label><div class="dialog-actions"><button type="button" class="btn" data-act="clear-advanced">Limpar</button><button class="btn primary">Aplicar filtros</button></div></form>');}
let quoteToken=0,quoteCurrent=null;
function upsertRecord(item){
  const next=personal.filter(r=>!(r.produto===item.produto&&r.data===item.data&&norm(r.loja)===norm(item.loja)));
  next.push(item);
  if(!persist('registros',next))return false;
  personal=next;return true;
}
async function quote(){
  const token=++quoteToken;quoteCurrent=null;
  if(location.protocol==='file:'){
    openDialog('Consulta à loja','<p class="explain">Para consultar preços reais, abra o aplicativo publicado ou execute o backend com <strong>npm start</strong>. O catálogo demonstrativo e os registros manuais funcionam offline.</p>');return;
  }
  openDialog('Consulta à loja','<div id="quote-body" aria-live="polite"><p class="help">Consultando preço e estoque na loja…</p></div>');
  try{
    const res=await fetch('api/cotacao/'+state.lastProduct,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    const result=await res.json();
    const body=$('quote-body');if(token!==quoteToken||!dialog.open||!body)return;
    if(!res.ok)throw new Error(result.erro||'Consulta indisponível.');
    const link=result.url?'<a class="btn" target="_blank" rel="noopener noreferrer" href="'+esc(result.url)+'">Abrir loja</a>':'';
    const time=new Date(result.consultaEm);
    const observed=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(time);
    quoteCurrent=result;
    body.innerHTML='<div class="type">Cotação da loja</div><h3 class="quote-name">'+esc(result.modelo)+'</h3><p class="quoted-price">'+(result.disponivel?money(result.preco):'Sem estoque')+'</p><p class="help">'+esc(result.loja)+' · '+esc(observed)+'</p><p class="help">'+(result.disponivel?'Preço do produto antes de frete e descontos de pagamento.':'A loja não oferece este modelo para compra no momento.')+'</p><div class="dialog-actions">'+link+(result.disponivel?'<button class="btn primary" data-act="save-quote">Salvar no histórico</button>':'')+'</div>';
  }catch(e){
    const body=$('quote-body');
    if(token===quoteToken&&dialog.open&&body){body.innerHTML='<p class="explain">Não foi possível obter uma cotação agora. Você pode tentar de novo ou anotar o preço em Meus registros.</p><div class="dialog-actions"><button class="btn" data-act="retry-quote">Tentar novamente</button></div>';}
  }
}
function saveQuote(){
  if(!quoteCurrent?.disponivel)return;
  const q=quoteCurrent;
  if(!remember(fromQuote(q))||!saveObservedPrice(q.produto,q.loja,q.preco,q.consultaEm)){notify('O navegador não conseguiu salvar o registro.');return;}
  state.source='personal';quoteCurrent=null;dialog.close();render();notify('Cotação da loja salva no histórico.');
}
function register(){const today=localDate();openDialog('Registrar preço','<form id="record-form"><p class="help">Anote o preço que você encontrou para '+esc(products().find(x=>x.id===state.lastProduct).nome)+'.</p><label class="field">Loja<input name="store" list="known-stores" maxlength="60" required placeholder="Nome da loja"><datalist id="known-stores">'+model.lojas.map(l=>'<option value="'+l+'">').join('')+'</datalist></label><label class="field">Preço (R$)<input name="price" type="number" min=".01" max="9999999" step=".01" inputmode="decimal" placeholder="0,00" required></label><label class="field">Data<input name="date" type="date" required max="'+today+'" value="'+today+'"></label><p class="help">Um novo valor na mesma loja e data atualiza o registro anterior.</p><div class="dialog-actions"><button type="button" class="btn" data-act="close">Cancelar</button><button class="btn primary">Salvar registro</button></div></form>');}
document.addEventListener('click',event=>{
  const el=event.target.closest('button,[data-act]');if(!el)return;
  if(el.dataset.openStore){openStoreItem(el.dataset.openStore,false);return;}
  if(el.dataset.track){openStoreItem(el.dataset.track,true);return;}
  if(el.dataset.page){runSearch(state.q.trim(),Number(el.dataset.page),0);window.scrollTo(0,0);render();return;}
  if(el.dataset.cat){state.category=el.dataset.cat;render();return;}
  if(el.dataset.days){state.days=Number(el.dataset.days);render();return;}
  if(el.dataset.source){state.source=el.dataset.source;render();return;}
  switch(el.dataset.act){
    case 'filters':filters();break;
    case 'about':about();break;
    case 'register':register();break;
    case 'quote':quote();break;
    case 'retry-quote':dialog.close();quote();break;
    case 'save-quote':saveQuote();break;
    case 'close':dialog.close();break;
    case 'retry':render();break;
    case 'retry-search':runSearch(state.q.trim(),live.page,0);render();break;
    case 'clear-advanced':state.category='Todos';state.store='';state.max=null;dialog.close();render();break;
    case 'reset':resetFilters();render();break;
  }
});
document.addEventListener('change',event=>{if(event.target.id==='search-sort'){state.searchSort=event.target.value;render().then(()=>document.getElementById('search-sort')?.focus({preventScroll:true}));}if(event.target.id==='sort'){state.sort=event.target.value;render();}});
document.addEventListener('submit',event=>{
  const form=event.target; if(!['filter-form','record-form'].includes(form.id))return;event.preventDefault();
  if(form.id==='filter-form'){state.category=form.elements.category.value;state.store=form.elements.store.value;state.max=form.elements.max.value===''?null:Math.round(form.elements.max.valueAsNumber*100);dialog.close();render();return;}
  const loja=form.elements.store.value.trim().replace(/\s+/g,' ');
  if(!loja){form.elements.store.setCustomValidity('Informe a loja.');form.elements.store.reportValidity();return;}
  const item={loja,produto:state.lastProduct,data:form.elements.date.value,preco:Math.round(form.elements.price.valueAsNumber*100)};
  if(!upsertRecord(item)){form.elements.store.setCustomValidity('O navegador não conseguiu salvar. Verifique o armazenamento.');form.elements.store.reportValidity();return;}
  dialog.close();notify('Preço registrado.');render();
});
dialog.addEventListener('input',event=>{if(event.target.setCustomValidity)event.target.setCustomValidity('');if($('record-form'))$('record-form').elements.store.setCustomValidity('');});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
$('data-note').addEventListener('click',about);
search.addEventListener('input',()=>{
  state.q=search.value;runSearch(state.q.trim());
  if(route().page!=='radar')location.hash='radar';else render();
});
search.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&state.q.trim().length>=2){e.preventDefault();runSearch(state.q.trim(),1,0);if(route().page!=='radar')location.hash='radar';else render();}
});
document.addEventListener('error',e=>{
  const img=e.target;
  if(!(img instanceof HTMLImageElement)||!img.hasAttribute('data-image-ref'))return;
  const visual=img.parentElement;
  if(img.dataset.imageRef&&!visual.classList.contains('reference')){
    visual.classList.add('reference');img.src='assets/'+img.dataset.imageRef+'.webp';
  }else{visual.classList.remove('reference');visual.classList.add('no-photo');img.remove();}
},true);
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!dialog.open&&!['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();search.focus();}});
document.querySelector('.brand').addEventListener('click',()=>{resetFilters();if(route().page==='radar')render();});
document.querySelectorAll('[data-nav]').forEach(a=>a.addEventListener('click',()=>{resetFilters();if(a.dataset.nav===route().page)render();}));
document.addEventListener('visibilitychange',()=>{if(homeVisible())refreshFeed();else clearTimeout(feedTimer);});
window.addEventListener('hashchange',()=>{window.scrollTo(0,0);render();});
render();
