// As séries da Grape Tec representam os preços finais publicados pelo canal.
globalThis.lerPromocoes=function lerPromocoes(data){
  if(!Array.isArray(data?.P)||!data.stores||!/^\d{4}-\d{2}-\d{2}$/.test(data.d0))return [];
  const posts=new Map();
  for(const [dia,group] of Object.entries(data.dias||{})){
    for(const x of group.items||[])if(!x.bucket&&Number.isSafeInteger(x.post)&&x.p>0){
      posts.set(x.post,{dia,preco:Math.round(x.p*100),destino:/^https:\/\//.test(x.url)?x.url:'',cupom:x.cup||'',resgate:/^https:\/\//.test(x.cupurl)?x.cupurl:'',imagem:x.img,loja:x.loja,h:x.h});
    }
  }
  const result=[];
  for(const p of data.P){
    if(p.cat_bucket||!/^[-a-z0-9]+$/.test(p.id)||!Array.isArray(p.s))continue;
    const series=[];
    for(const [offset,value,shop,post] of p.s){
      if(!Number.isInteger(offset)||offset<0||offset>5000||!(value>0)||!Number.isSafeInteger(post)||post<=0)continue;
      const day=new Date(Date.parse(data.d0+'T12:00:00Z')+offset*86400000).toISOString().slice(0,10);
      const preco=Math.round(value*100), info=posts.get(post);
      const extra=info?.dia===day&&info.preco===preco?info:{};
      series.push({data:day,preco,loja:data.stores[shop]||shop,post,destino:extra.destino,cupom:extra.cupom,resgate:extra.resgate,imagem:extra.imagem,h:extra.h});
    }
    series.sort((a,b)=>a.data.localeCompare(b.data));
    if(!series.length)continue;
    const last=series.at(-1);
    const offer={...last,consultaEm:last.data+'T'+(/^\d\d:\d\d$/.test(last.h)?last.h:'12:00')+':00-03:00',url:last.destino||null};
    const row={produto:'grape-'+p.id,modelo:p.n,categoria:p.c,disponivel:false,...offer,imagem:last.imagem||series.slice().reverse().find(x=>x.imagem)?.imagem};
    result.push({row,series,offers:last.data===data.gen?[offer]:[]});
  }
  return result;
};
