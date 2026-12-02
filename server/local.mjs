// Servidor em Node.js, sem dependências externas. Rode "node server/local.mjs".
import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {api} from './api.mjs';

const raiz=fileURLToPath(new URL('../',import.meta.url));
const publicDir=existsSync(path.join(raiz,'public/index.html'))?path.join(raiz,'public'):raiz;
await import(pathToFileURL(path.join(publicDir,'dados.js')));
await import(pathToFileURL(path.join(publicDir,'mercado.js')));
const tipos={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.zip':'application/zip'};
const args=process.argv.slice(2);
const option=(name)=>{const i=args.indexOf(name);return i>=0?args[i+1]:undefined;};
const porta=Number(option('--port')||process.env.PORT||3000);
const host=option('--host')||process.env.HOST||'127.0.0.1';

http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/')){
      const result=await api(new Request(url,{method:req.method}),globalThis.PulsoDados);
      res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));return;
    }
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return;}
    const rel=url.pathname==='/'?'index.html':url.pathname.slice(1);
    if(!/^(?:index\.html|promocoes(?:-arquivo)?\.js|dados\.js|mercado\.js|app\.js|estilo\.css|assets\/[a-z0-9.-]+|PulsoTech\.zip)$/.test(rel)){
      res.writeHead(404);res.end();return;
    }
    const file=rel==='PulsoTech.zip'?path.join(raiz,'outputs','PulsoTech.zip'):path.join(publicDir,rel);
    const size=(await stat(file)).size;
    res.writeHead(200,{'Content-Type':tipos[path.extname(file)]||'application/octet-stream','Content-Length':size,...(rel.endsWith('.zip')?{'Content-Disposition':'attachment; filename="PulsoTech.zip"'}:{})});
    res.end(req.method==='HEAD'?undefined:await readFile(file));
  }catch(err){res.writeHead(err.code==='ENOENT'?404:500);res.end();}
}).listen(porta,host,()=>console.log('PulsoTech em http://'+host+':'+porta));
