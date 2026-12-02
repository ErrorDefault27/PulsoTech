/* Catálogo de demonstração. Preços em centavos, datas em UTC. A mesma lógica atende a API e o modo offline. */
(() => {
  const referencia = '2026-11-30';
  const lojas = ['KaBuM!', 'Pichau', 'TerabyteShop', 'Amazon'];
  const itens = [
    ['rtx-5060','GeForce RTX 5060','MSI Ventus 2X OC','8 GB GDDR7','Placas de vídeo','Placa de vídeo','gpu',219900,279900,0],
    ['ryzen-5700x','AMD Ryzen 7 5700X','8 núcleos · 16 threads','Socket AM4','Processadores','Processador','cpu',89990,119990,1],
    ['g305','Logitech G305 Lightspeed','Sem fio · 12.000 DPI','Sensor HERO','Periféricos','Mouse','mouse',17990,24990,3],
    ['alloy-origins','HyperX Alloy Origins Core','Mecânico · TKL','Iluminação RGB','Periféricos','Teclado','keyboard',39990,54990,2],
    ['b550m-plus','ASUS TUF Gaming B550M-Plus','Chipset B550 · DDR4','Socket AM4','Placas-mãe','Placa-mãe','board',68990,87990,2],
    ['kingston-nv3','Kingston NV3 1 TB','NVMe · PCIe 4.0','Formato M.2','Armazenamento','SSD','ssd',34990,45990,0]
  ];
  const fontes = {
    'rtx-5060': {produto:'12929',sku:'12928'},
    'g305': {produto:'2679',sku:'4072'},
    'kingston-nv3': {produto:'10432',sku:'10433'}
  };
  const day = 86400000;
  const data = i => new Date(Date.parse(referencia+'T12:00:00Z')-(89-i)*day).toISOString().slice(0,10);
  const trajetorias = [
    [1,.95,.95,.74,.80,.71,.71,.50,.56,.42,.44,.31,.31,.19,.27,.14,0],
    [1,.87,.92,.72,.66,.76,.64,.63,.49,.51,.38,.40,.27,.37,.22,.12,0],
    [1,.91,.78,.81,.88,.55,.63,.52,.44,.45,.54,.31,.25,.36,.13,.17,0],
    [1,.94,.88,.76,.74,.87,.69,.57,.63,.44,.47,.40,.51,.27,.22,.15,0],
    [1,.88,.78,.83,.66,.70,.51,.60,.48,.49,.33,.43,.22,.29,.16,.11,0],
    [1,.82,.86,.77,.80,.63,.68,.47,.42,.50,.36,.31,.38,.21,.25,.14,0]
  ];
  const rows = itens.map(([id,nome,modelo,detalhe,categoria,tipo,img,base,alto,loja],n) => {
    const curva=trajetorias[n];
    const cotacoes=Array.from({length:90},(_,i)=>{
      const nivel=curva[Math.floor(i*(curva.length-1)/89)];
      const melhor=base+Math.round((alto-base)*nivel/100)*100;
      const favorita=i===89?loja:(loja+Math.floor((89-i)/14))%lojas.length;
      const precos=lojas.map((_,j)=>melhor+(j===favorita?0:(1+(j+4-favorita)%4)*Math.max(500,Math.round(base*.012/100)*100)));
      return {data:data(i),precos};
    });
    return {id,nome,modelo,detalhe,categoria,tipo,img,cotacoes};
  });
  function serie(produto,dias=90,loja='') {
    const index=lojas.indexOf(loja);
    return produto.cotacoes.slice(-dias).map(p=>({data:p.data,preco:index<0?Math.min(...p.precos):p.precos[index]}));
  }
  function resumo(produto,loja='') {
    const {cotacoes,...info}=produto;
    const serie90=serie(produto,90,loja);
    const ultimo=cotacoes.at(-1);
    const ofertas=ultimo.precos.map((preco,i)=>({loja:lojas[i],preco})).sort((a,b)=>a.preco-b.preco);
    const atual=loja?ofertas.find(x=>x.loja===loja):ofertas[0];
    const maior=Math.max(...serie90.map(x=>x.preco));
    return {...info,consulta:Object.hasOwn(fontes,produto.id),preco:atual.preco,loja:atual.loja,maior,queda:Math.round(100*(maior-atual.preco)/maior),linha:serie90.filter((_,i)=>i%5===0||i===89).map(x=>x.preco),ofertas};
  }
  function catalogo(loja='') {return {referencia,lojas,demonstrativo:true,produtos:rows.map(p=>resumo(p,loja))};}
  function historico(id,dias=30) {
    const p=rows.find(p=>p.id===id); if(!p)return null;
    return {produto:resumo(p),serie:serie(p,dias),referencia,demonstrativo:true};
  }
  globalThis.PulsoDados={catalogo,historico,lojas,fontes};
})();
