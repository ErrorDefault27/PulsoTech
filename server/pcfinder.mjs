// Ferramentas públicas descritas em https://pcfinder.com.br/mcp
export const stores=['Kabum','Pichau','Terabyte'];
const endpoint='https://mcp.pcfinder.com.br';
const cache=new Map();

async function requestTool(name,args){
  const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
    body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('PCFinder indisponível');
  const body=await response.text();
  const payload=response.headers.get('content-type')?.includes('text/event-stream')
    ?body.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>JSON.parse(line.slice(5))).find(msg=>msg.id===1)
    :JSON.parse(body);
  if(!payload?.result||payload.result.isError)throw Error('PCFinder recusou a consulta');
  return payload.result.structuredContent??JSON.parse(payload.result.content[0].text);
}
function cached(key,fn){
  const old=cache.get(key);
  if(old?.expires>Date.now())return old.value;
  if(cache.size>=200)cache.delete(cache.keys().next().value);
  const value=fn().catch(err=>{cache.delete(key);throw err;});
  cache.set(key,{value,expires:Date.now()+180000});
  return value;
}
function link(value){
  try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch{return null;}
}
function offer(p,slug,date){
  const store=typeof p.soldBy==='string'?p.soldBy:p.soldBy?.name;
  if(!store||!Number.isFinite(p.priceAmount)||p.priceAmount<=0||!/^[-\da-f]{36}$/i.test(p.id))return [];
  return [{produto:'pc-'+p.id,slug,modelo:p.name,loja:store==='Kabum'?'KaBuM!':store==='Terabyte'?'TerabyteShop':store,
    fonte:'PCFinder',consultaEm:date,url:link(p.offerUrl),imagem:link(p.imageUrl),preco:Math.round(p.priceAmount*100),disponivel:true}];
}
export function searchPC(q,page,store=''){
  return cached(JSON.stringify([q,page,store]),async()=>{
    const data=await requestTool('search_products',{...(q?{search:q}:{}),soldBy:store||stores,page,pageSize:12});
    const date=new Date().toISOString();
    return {resultados:data.products.flatMap(p=>offer(p,p.canonicalSlug,date)),mais:!!data.nextPage};
  });
}
// Os segmentos descrevem a vigência do menor preço entre as lojas do PCFinder.
const brDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'});
function dailyPrices(segments){
  const daily=new Map();
  for(const segment of segments??[]){
    const start=Date.parse(segment.startsAt),end=Math.min(Date.now(),Date.parse(segment.endsAt));
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!Number.isSafeInteger(segment.priceCents)||segment.priceCents<=0)continue;
    const first=Date.parse(brDate.format(start)+'T00:00:00Z');
    const last=Date.parse(brDate.format(end-1)+'T00:00:00Z');
    for(let day=first;day<=last;day+=86400000){
      const date=new Date(day).toISOString().slice(0,10);
      if(!daily.has(date)||segment.priceCents<daily.get(date).preco)
        daily.set(date,{data:date,preco:segment.priceCents,loja:segment.store});
    }
  }
  return [...daily.values()].sort((a,b)=>a.data.localeCompare(b.data));
}
export function checkedDetail(detail){
  const accessory=/^(?:espelho|chapinha|backplate|i[ /]o shield)\b/i;
  if(accessory.test(detail.nome))return detail;
  const pack=detail.nome.match(/kit\s*(?:com\s*)?(\d+)\s*(?:fans?|ventoinhas?)/i);
  const matchesPack=pack?new RegExp('(?:kit.{0,12}'+pack[1]+'\\b|'+pack[1]+'\\s*(?:fans?|ventoinhas?))','i'):null;
  const offers=detail.ofertas.filter(o=>!accessory.test(o.modelo)&&(!matchesPack||matchesPack.test(o.modelo)));
  if(offers.length===detail.ofertas.length)return detail;
  // A timeline agregada pode conter preços desse acessório sem identificar o anúncio.
  return {...detail,ofertas:offers,historico:null};
}
export function detailPC(slug){
  return cached('produto/'+slug,async()=>{
    const data=await requestTool('get_product',{slug});
    const timeline=data.priceTimeline;
    const date=new Date().toISOString();
    return checkedDetail({nome:data.canonical.name,ofertas:data.offers.flatMap(p=>offer(p,slug,date)).sort((a,b)=>a.preco-b.preco),
      historico:timeline?.status==='ready'?{serie:dailyPrices(timeline.segments),dias:timeline.windowDays,minimo:timeline.summary?.lowest?.priceCents,media:timeline.summary?.average?.priceCents}:null});
  });
}
export async function multiSearch(url,info,home=false){
  const store=url.searchParams.get('loja')||'';
  const term=(url.searchParams.get('q')||'').trim();
  const page=Number(url.searchParams.get('pagina')||1);
  if((!home&&(term.length<2||term.length>100))||!Number.isSafeInteger(page)||page<1||page>209||!['','Info Store',...stores].includes(store))
    return Response.json({erro:'Consulta inválida'},{status:400});
  const sources=[];
  if(store!=='Info Store')sources.push(['PCFinder',searchPC(term,page,store)]);
  if(!store||store==='Info Store')sources.push(['Info Store',info().then(async res=>{if(!res.ok)throw Error();return res.json();})]);
  const outcomes=await Promise.allSettled(sources.map(s=>s[1]));
  const good=outcomes.flatMap(x=>x.status==='fulfilled'?[x.value]:[]);
  const falhas=sources.filter((s,i)=>outcomes[i].status==='rejected').map(s=>s[0]);
  if(good.some(g=>g.falhas?.length))falhas.push('Info Store');
  return Response.json({resultados:good.flatMap(g=>g.resultados),mais:good.some(g=>g.mais),falhas},{status:good.length?200:502});
}

export const hardwareCategories={"processador": "Processador", "placa_de_video": "Placa de vídeo", "memoria_ram": "Memória RAM", "placa_mae": "Placa-mãe", "ssd": "SSD", "hd": "HD", "fonte": "Fonte", "gabinete": "Gabinete", "water_cooler": "Water cooler", "cooler": "Cooler", "ventoinha": "Ventoinha", "monitor": "Monitor", "mouse": "Mouse", "teclado": "Teclado", "headset": "Headset", "mouse_pad": "Mouse pad", "cadeira": "Cadeira"};

export async function categoryFeed(code){
  const label=hardwareCategories[code];
  if(!label)return [];
  return cached('radar-categoria/'+code,async()=>{
    const data=await requestTool('search_products',{category:code,page:1,pageSize:12});
    const models=new Map();
    for(const product of data.products){
      if(product.canonicalSlug)models.set(product.canonicalSlug,product);
    }
    const results=await Promise.allSettled([...models.keys()].slice(0,8).map(async slug=>{
      const detail=await detailPC(slug), best=detail.ofertas[0];
      if(!best||!detail.historico?.serie.length)return null;
      return {row:{...best,modelo:detail.nome,categoria:label},offers:detail.ofertas,series:detail.historico.serie};
    }));
    const entries=results.flatMap(x=>x.status==='fulfilled'&&x.value?[x.value]:[]);
    if(!entries.length)throw Error('Sem observações na categoria');
    return entries;
  });
}
