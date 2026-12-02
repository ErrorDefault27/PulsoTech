# PulsoTech

O PulsoTech é um radar de preços de hardware e periféricos. A página **Explorar** destaca ofertas abaixo da média dos 30 dias anteriores para os modelos acompanhados. A busca encontra outros produtos, e o histórico mostra a evolução do menor preço registrado e as ofertas por loja, quando disponíveis.

## Como executar

### Modo offline

Se você recebeu o projeto em ZIP, extraia todos os arquivos. Abra `index.html` no navegador para explorar o ranking da data indicada, pesquisar nos arquivos incluídos e consultar os históricos disponíveis. As cotações arquivadas refletem o momento da coleta. Imagens externas e páginas das lojas precisam de conexão.

### Modo online

Com Node.js 20 ou superior e acesso à internet, execute na pasta que contém `package.json`:

```sh
npm start
```

Abra <http://127.0.0.1:3000>. O projeto usa HTML, CSS e JavaScript no navegador e um servidor HTTP em Node.js. As dependências são nativas e o comando inicia o servidor diretamente.

Se o PowerShell bloquear `npm.ps1`, execute `npm.cmd start` ou inicie o servidor com `node server/local.mjs`. Se a porta padrão estiver ocupada, use `node server/local.mjs --port 3001` e abra <http://127.0.0.1:3001>.

| Opção | Variável de ambiente | Padrão |
| --- | --- | --- |
| `--host` | `HOST` | `127.0.0.1` |
| `--port` | `PORT` | `3000` |

Os argumentos de linha de comando têm prioridade sobre as variáveis de ambiente.

## Como usar

1. Em **Explorar**, filtre as ofertas por categoria, loja ou preço máximo. Ordene por maior economia percentual, menor preço ou maior preço.
2. Digite pelo menos dois caracteres na busca do topo. Use `/` para focar o campo. Quando houver correspondências, a busca mostra também o histórico de promoções da Grape Tec.
3. Abra o histórico de um produto e escolha **7d**, **30d** ou **90d** para ajustar o gráfico e a mínima do período. Confira as observações por data e os links disponíveis para a loja ou o post original da promoção.
4. Quando a opção **Meus registros** estiver disponível, use **Registrar preço** para anotar loja, valor e data. Um novo valor para o mesmo produto, loja e dia atualiza o registro anterior. Os registros ficam no armazenamento local do navegador (`localStorage`), vinculado ao endereço usado para abrir o aplicativo.

## Como o ranking é calculado

1. Para cada modelo, selecione a menor oferta válida observada na data do ranking. As datas das ofertas do radar seguem o fuso `America/Sao_Paulo`.
2. Para cada dia com dados nos 30 dias anteriores à oferta, use apenas o menor preço observado. Calcule a média aritmética dessas mínimas diárias. O dia da oferta e os dias sem dados ficam fora da média.
3. Calcule a economia com `(média − oferta) ÷ média × 100`. Uma oferta de R$ 800 com média de R$ 1.000 fica 20% abaixo da média.

O ranking inclui ofertas com economia positiva e pelo menos um dia de histórico na janela de referência. Os cartões mostram quantos dos 30 dias contribuíram para a média. O período escolhido no gráfico altera a série exibida, enquanto a referência da economia continua sendo de 30 dias.

Os preços são apresentados em reais, sem frete. Para promoções com cupom, vale o preço final publicado pela Grape Tec. Se houver vários registros no mesmo dia, a mínima diária entra uma vez no cálculo. Cashback fica fora. Estoque, validade do cupom e condições de compra devem ser conferidos no anúncio original.

## Fontes e cobertura

| Fonte | Uso no PulsoTech |
| --- | --- |
| PCFinder | Busca em KaBuM!, Pichau e TerabyteShop. No ranking, cada categoria avalia até oito modelos distintos da primeira página e usa os que retornam oferta e histórico. |
| RadarGPU | Busca por chips reconhecidos, ofertas e histórico por variante. A atualização do ranking de GPUs acompanha modelos arquivados de RTX 5060 e RTX 5070. |
| Grape Tec | Promoções e séries históricas do arquivo público `site_data.json`. Algumas séries abrangem famílias e podem reunir variantes. |
| Info Store, WAZ e Fujioka Distribuidor | Busca e cotação direta nos catálogos das lojas. |

O radar cobre a amostra de modelos e lojas consultados. Ofertas que começam e terminam entre coletas podem ficar fora do histórico. Se uma fonte falhar, os resultados online podem ser parciais, e o radar ou o histórico podem recorrer aos dados arquivados quando disponíveis. O catálogo de demonstração usa preços simulados e tem identificação própria.

## Estrutura do projeto

```text
PulsoTech/
├── index.html             # Página de entrada
├── estilo.css             # Estilos da interface
├── app.js                 # Busca, ranking, gráficos e registros pessoais
├── dados.js               # Catálogo e séries de demonstração
├── mercado.js             # Cotações e históricos de mercado arquivados
├── promocoes.js           # Leitura e normalização das séries da Grape Tec
├── promocoes-arquivo.js   # Cópia arquivada das promoções
├── assets/                # Imagens, ícone, tipografia e créditos
├── package.json           # Versão mínima do Node.js e comando de inicialização
└── server/
    ├── local.mjs          # Servidor HTTP local e arquivos estáticos
    ├── api.mjs            # Rotas e integração com as fontes de preços
    └── pcfinder.mjs       # Integração com PCFinder e normalização do histórico
```

## API local

As rotas aceitam `GET` e retornam JSON. Os preços normalizados pelo PulsoTech são inteiros em centavos. `/api/promocoes` repassa o formato original da fonte.

| Rota | Retorno |
| --- | --- |
| `/api/categorias` | Códigos e nomes das categorias do PCFinder. |
| `/api/destaques` | Ofertas e séries das GPUs acompanhadas pelo radar. |
| `/api/destaques/:categoria` | Amostra de ofertas e séries da categoria do PCFinder. |
| `/api/busca?q=rtx%205060&pagina=1` | Resultados por termo, indicação de próxima página e fontes indisponíveis. |
| `/api/comparar/:slug` | Ofertas e histórico de um modelo do PCFinder. |
| `/api/mercado/:slug` | Ofertas e histórico de um modelo do RadarGPU. |
| `/api/promocoes` | Dados públicos de promoções da Grape Tec. |
| `/api/cotacao/:id` | Cotação de um produto conectado à Info Store, WAZ ou Fujioka Distribuidor. |
| `/api/catalogo` | Catálogo demonstrativo, com filtro opcional `?loja=...`. |
| `/api/historico/:id?dias=30` | Série demonstrativa de um produto por 7, 30 ou 90 dias. |

Com o servidor ativo, abra <http://127.0.0.1:3000/api/categorias> para verificar a API sem consultar fontes externas.

## Créditos visuais

Consulte os [créditos das imagens](assets/creditos.txt) e a [licença da fonte DM Sans](assets/font-license.txt).
