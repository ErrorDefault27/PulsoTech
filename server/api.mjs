import {searchPC,detailPC,hardwareCategories,categoryFeed} from './pcfinder.mjs';
// API compartilhada pelo servidor local e pela publicação.
const catalogoLoja='https://www.infostore.com.br/api/catalog_system/pub/products/search/';
const porPagina=12;
const limiteCatalogo=2500;
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

async function consultarLoja(query){
  const res=await fetch(catalogoLoja+'?'+query,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw new Error('Falha na consulta.');
  const produtos=await res.json();
  if(!Array.isArray(produtos))throw new Error('Resposta inválida.');
  const faixa=res.headers.get('resources')||'';
  const match=faixa.match(/\/(\d+)$/);
  return {produtos,total:match?Number(match[1]):null};
}
function linkSeguro(valor,imagem=false){
  if(typeof valor!=='string')return null;
  try{
    const url=new URL(valor);
    const hosts=imagem?['www.infostore.com.br','infostore.vteximg.com.br','infostore.vtexassets.com']:['www.infostore.com.br','infostore.com.br'];
    return url.protocol==='https:'&&hosts.includes(url.hostname)?url.href:null;
  }catch{return null;}
}
function cotacao(produto,sku,id,consultaEm){
  const precos=(sku.sellers||[]).map(s=>s.commertialOffer)
    .filter(o=>o?.IsAvailable===true&&Number.isFinite(o.Price)&&o.Price>0).map(o=>o.Price);
  const nome=String(produto.productName||sku.name||'Produto');
  const variante=String(sku.name||'').trim();
  const modelo=produto.items.length>1&&variante&&!nome.includes(variante)?nome+' · '+variante:nome;
  return {produto:id,modelo,loja:'Info Store',consultaEm,url:linkSeguro(produto.link),
    imagem:linkSeguro(sku.images?.[0]?.imageUrl,true),categoria:produto.categories?.[0]?.split('/').filter(Boolean).pop()||'Tecnologia',
    disponivel:precos.length>0,preco:precos.length?Math.round(Math.min(...precos)*100):null};
}
function idDaFonte(modelo,produto,sku){
  const local=Object.entries(modelo.fontes).find(([,f])=>f.produto===produto&&f.sku===sku);
  return local?local[0]:'info-'+produto+'-'+sku;
}
const shops=[
  {key:'info',name:'Info Store',host:'www.infostore.com.br'},
  {key:'waz',name:'WAZ',host:'www.waz.com.br'},
  {key:'fuji',name:'Fujioka Distribuidor',host:'www.fujiokadistribuidor.com.br'}
];
const radarOrigin='https://api.radardehardware.com.br';
const cacheMercado=new Map();
async function radar(path){
  const old=cacheMercado.get(path);
  if(old&&old.until>Date.now())return old.data;
  const r=await fetch(radarOrigin+'/v1/'+path,{signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Error('Fonte indisponível');
  const data=await r.json();
  if(cacheMercado.size>=70)cacheMercado.delete(cacheMercado.keys().next().value);
  cacheMercado.set(path,{until:Date.now()+180000,data});
  return data;
}
function modelChip(text){
  const m=text.toLowerCase().match(/\b(?:(rtx|gtx|rx)\s*[- ]?\s*)?([1-9]\d{3})(?:\s*(ti|xtx|xt))?(?:\s*(super))?\b/);
  if(!m)return null;
  const family=m[1]||(/^([2345]0[56978]0)$/.test(m[2])?'rtx':null);
  if(!family)return null;
  return [family,m[2],m[3],m[4]].filter(Boolean).join('-');
}
function radarOffer(o){
  if(!o?.in_stock||!(o.price?.cash>0)||o.price_flag&&o.price_flag!=='ok'&&o.price_flag!=='normal')return null;
  return {loja:o.store.name,preco:Math.round(o.price.cash*100),consultaEm:o.collected_at,
    url:/^\/go\/\d+/.test(o.go_url)?radarOrigin+o.go_url:null};
}
function radarRow(p,o){
  const a=radarOffer(o);
  return {produto:'radar-'+p.slug,modelo:p.full_name,categoria:'Placa de vídeo',imagem:p.images?.[0]?.thumb_url||null,
    loja:a?.loja||'RadarGPU',preco:a?.preco??null,url:a?.url||null,disponivel:!!a,consultaEm:a?.consultaEm||null,
    mpn:p.mpn?.startsWith('SYN-')?'':p.mpn,ean:p.ean};
}
function savedModels(){return globalThis.PulsoMercado||{};}
function filterGpu(rows,q){
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const tokens=norm(q).match(/[a-z0-9]+/g)||[];
  return rows.filter(p=>tokens.every(t=>norm(p.modelo+' '+p.produto+' '+(p.mpn||'')).includes(t)))
    .sort((a,b)=>(a.preco??Infinity)-(b.preco??Infinity));
}
async function gpuSearch(chip,q){
  try{const {products}=await radar('chips/'+chip);if(!Array.isArray(products))throw Error();
    return {rows:filterGpu(products.map(x=>radarRow(x.product,x.best_offer)),q),saved:false};
  }catch{
    const rows=Object.values(savedModels()).filter(x=>!x.row.slug).map(x=>x.row);
    const matches=filterGpu(rows,q);
    return {rows:matches,saved:matches.length>0,failed:!matches.length};
  }
}
async function shopQuery(shop,query){
  const r=await fetch('https://'+shop.host+'/api/catalog_system/pub/products/search/?'+query,{signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Error();
  const list=await r.json();if(!Array.isArray(list))throw Error();
  return {list,total:Number(r.headers.get('resources')?.split('/')[1]||0)};
}
function shopRow(p,s,shop,modelo){
  const key=shop.key==='info'?idDaFonte(modelo,p.productId,s.itemId):shop.key+'-'+p.productId+'-'+s.itemId;
  const row=cotacao(p,s,key,new Date().toISOString());row.loja=shop.name;
  try{const u=new URL(p.link);if(u.hostname===shop.host&&u.protocol==='https:')row.url=u.href;}catch{}
  const img=s.images?.[0]?.imageUrl;if(typeof img==='string'&&/^https:\/\/[\w.-]+\.(?:vteximg\.com\.br|vtexassets\.com)\//.test(img))row.imagem=img;
  row.ean=/^\d{8,14}$/.test(s.ean||'')?s.ean:null;
  row.marca=p.brand;return row;
}
async function directSearch(q,inicio,fim,modelo){
  const sets=await Promise.allSettled(shops.map(async shop=>{
    const {list,total}=await shopQuery(shop,'ft='+encodeURIComponent(q)+'&_from='+inicio+'&_to='+fim);
    return {rows:list.flatMap(p=>(p.items||[]).filter(s=>/^\d+$/.test(s.itemId)&&/^\d+$/.test(p.productId)).map(s=>shopRow(p,s,shop,modelo))),more:fim+1<total};
  }));
  const grouped=new Map();let more=false;const failed=[];
  sets.forEach((s,i)=>{if(s.status==='rejected'){failed.push(shops[i].name);return;}
    more||=s.value.more;for(const r of s.value.rows){
      const key=r.ean?r.ean+'|'+String(r.marca).toLowerCase():r.produto;
      const group=grouped.get(key)||[];group.push(r);grouped.set(key,group);
    }
  });
  const rows=[...grouped.values()].map(list=>{list.sort((a,b)=>(a.preco??Infinity)-(b.preco??Infinity));return {...list[0],ofertas:list.filter(x=>x.disponivel)};});
  return {rows,more,failed};
}
async function radarDetail(slug){
  const archived=savedModels()[slug];
  const [d,h]=await Promise.allSettled([radar('products/'+slug),radar('products/'+slug+'/history?range=all')]);
  const detail=d.status==='fulfilled'?d.value:null;
  const offers=detail?detail.offers.map(radarOffer).filter(Boolean):archived?.offers||[];
  const row=detail?radarRow(detail.product,detail.best_offer):archived?.row;
  const series=h.status==='fulfilled'&&Array.isArray(h.value.series)?h.value.series.filter(x=>x.min>0).map(x=>({data:x.day,preco:Math.round(x.min*100),loja:x.store})):archived?.series||[];
  if(!row&&!series.length)throw Error('Dados indisponíveis');
  const fail=[];
  if(row?.ean&&/^\d{8,14}$/.test(row.ean)){
    await Promise.all(shops.map(async shop=>{
      try{const {list}=await shopQuery(shop,'fq=alternateIds_Ean%3A'+row.ean);
        for(const p of list)for(const s of p.items||[])if(s.ean===row.ean){
          const a=shopRow(p,s,shop,{fontes:{}});if(a.disponivel)offers.push(a);
        }
      }catch{fail.push(shop.name);}
    }));
  }
  const best=new Map();
  for(const o of offers){if(!best.has(o.loja)||o.preco<best.get(o.loja).preco)best.set(o.loja,o);}
  return {row,ofertas:[...best.values()].sort((a,b)=>a.preco-b.preco),serie:series,
    historicoArquivado:h.status!=='fulfilled',ofertasArquivadas:!detail,indisponiveis:fail,fonte:'https://radargpu.com.br/produto/'+slug+'/'};
}

async function observedFeed(){
  const entries=Object.entries(savedModels()).filter(([,x])=>!x.row.slug);
  const groups=await Promise.allSettled(['rtx-5060','rtx-5070'].map(chip=>radar('chips/'+chip)));
  const offers=new Map(groups.flatMap(g=>g.status==='fulfilled'?g.value.products:[]).map(x=>[x.product.slug,x]));
  return Promise.all(entries.map(async ([slug,a])=>{
    const item=offers.get(slug);
    if(!item)return {...a,arquivo:true};
    const row=radarRow(item.product,item.best_offer);
    let series=a.series;
    try{
      const history=await radar('products/'+slug+'/history?range=all');
      series=history.series.filter(x=>x.min>0).map(x=>({data:x.day,preco:Math.round(x.min*100),loja:x.store}));
    }catch{}
    return {row,series,offers:row.disponivel?[row]:[]};
  }));
}

let grapeCache;
async function publicPromotions(){
  if(grapeCache&&grapeCache.until>Date.now())return grapeCache.data;
  const response=await fetch('https://raw.githubusercontent.com/brunograpetec/radar-grapetec/main/site_data.json',{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Fonte indisponível');
  const data=await response.json();
  if(!data.P?.length||!data.dias)throw Error('Dados incompletos');
  grapeCache={data,until:Date.now()+180000};
  return data;
}

export async function api(request, modelo) {
  const url=new URL(request.url);
  if(request.method!=='GET')return new Response(null,{status:405,headers:{Allow:'GET'}});
  if(url.pathname==='/api/promocoes'){try{return json(await publicPromotions());}catch{return json({erro:'Fonte indisponível'},503);}}
  if(url.pathname==='/api/categorias')return json(hardwareCategories);
  const group=url.pathname.match(/^\/api\/destaques\/([a-z_]+)$/);
  if(group&&Object.hasOwn(hardwareCategories,group[1])){
    try{return json(await categoryFeed(group[1]));}
    catch{return json({erro:'Fonte indisponível para esta categoria.'},503);}
  }
  if(url.pathname==='/api/destaques')return json(await observedFeed());
  if(url.pathname==='/api/catalogo'){
    const loja=url.searchParams.get('loja')||'';
    if(loja&&!modelo.lojas.includes(loja))return json({erro:'Loja desconhecida.'},400);
    return json(modelo.catalogo(loja));
  }
  if(url.pathname==='/api/busca'){
    const q=(url.searchParams.get('q')||'').trim().replace(/\s+/gu,' ');
    const pagina=Number(url.searchParams.get('pagina')??1);
    if(q.length<2||q.length>100)return json({erro:'Digite de 2 a 100 caracteres.'},400);
    if(!Number.isSafeInteger(pagina)||pagina<1||(pagina-1)*porPagina>=limiteCatalogo)return json({erro:'Página inválida.'},400);
    const inicio=(pagina-1)*porPagina,fim=Math.min(inicio+porPagina,limiteCatalogo)-1;
    const chip=modelChip(q);
    const [pc,gpu,direto]=await Promise.all([searchPC(q,pagina).catch(()=>null),chip?gpuSearch(chip,q):Promise.resolve({rows:[]}),directSearch(q,inicio,fim,modelo)]);
    const gpuPage=gpu.rows.slice(inicio,inicio+porPagina);
    const codes=new Set(gpu.rows.map(p=>p.ean).filter(Boolean));
    const extra=direto.rows.filter(p=>!p.ean||!codes.has(p.ean));
    if(!pc&&direto.failed.length===shops.length&&!gpu.rows.length)return json({erro:'Fontes indisponíveis.'},502);
    const variants=new Map();
    for(const r of pc?.resultados||[]){if(!r.slug)continue;const old=variants.get(r.slug);if(!old||old.preco>r.preco)variants.set(r.slug,r);}
    return json({resultados:[...variants.values(),...gpuPage,...extra],pagina,mais:pc?.mais||inicio+porPagina<gpu.rows.length||direto.more,
      indisponiveis:[...direto.failed,...(pc?[]:['PCFinder']),...(gpu.failed?['RadarGPU']:[])],arquivo:!!gpu.saved});
  }
  const pcModel=url.pathname.match(/^\/api\/comparar\/([a-z0-9-]{1,350})$/);
  if(pcModel){try{const d=await detailPC(pcModel[1]);return json({ofertas:d.ofertas,serie:d.historico?.serie||[],fonte:'https://pcfinder.com.br',nome:d.nome});}catch{return json({erro:'PCFinder indisponível'},502);}}
  const market=url.pathname.match(/^\/api\/mercado\/([a-z0-9-]{1,160})$/);
  if(market){try{return json(await radarDetail(market[1]));}catch{return json({erro:'Histórico indisponível.'},502);}}
  const retail=url.pathname.match(/^\/api\/cotacao\/(waz|fuji)-(\d{1,12})-(\d{1,12})$/);
  if(retail){
    const shop=shops.find(s=>s.key===retail[1]);
    try{const {list}=await shopQuery(shop,'fq=productId%3A'+retail[2]);const p=list.find(p=>p.productId===retail[2]);const item=p?.items.find(i=>i.itemId===retail[3]);
      return item?json(shopRow(p,item,shop,modelo)):json({erro:'Produto indisponível.'},404);
    }catch{return json({erro:'Loja indisponível.'},502);}
  }
  const consulta=url.pathname.match(/^\/api\/cotacao\/([a-z0-9-]+)$/);
  if(consulta){
    const id=consulta[1],externo=id.match(/^info-(\d{1,12})-(\d{1,12})$/);
    const fonte=Object.hasOwn(modelo.fontes,id)?modelo.fontes[id]:externo?{produto:externo[1],sku:externo[2]}:null;
    if(!fonte)return json({erro:'Produto sem fonte conectada.'},404);
    try{
      const {produtos}=await consultarLoja('fq=productId%3A'+fonte.produto);
      const produto=produtos.find(p=>p.productId===fonte.produto);
      const sku=produto?.items?.find(i=>i.itemId===fonte.sku);
      if(!sku)return json({erro:'A loja retirou este modelo do catálogo.'},404);
      return json(cotacao(produto,sku,id,new Date().toISOString()));
    }catch{return json({erro:'A loja não respondeu com uma cotação. Tente novamente em instantes.'},502);}
  }
  const rota=url.pathname.match(/^\/api\/historico\/([a-z0-9-]+)$/);
  if(rota){
    const dias=Number(url.searchParams.get('dias')??30);
    if(![7,30,90].includes(dias))return json({erro:'Escolha 7, 30 ou 90 dias.'},400);
    const h=modelo.historico(rota[1],dias);
    return h?json(h):json({erro:'Produto desconhecido.'},404);
  }
  return json({erro:'Rota desconhecida.'},404);
}
