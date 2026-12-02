// Strict local static preview: no Vite SPA fallback can conceal a missing asset.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function createPagesPreview({port=0,host='127.0.0.1'}={}) {
  const root=path.resolve('dist');
  const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.jpg':'image/jpeg'};
  const httpServer=createServer(async(req,res)=>{
    try {
      const url=new URL(req.url,'http://localhost');
      if (['/poker', '/ja'].includes(url.pathname)) {
        res.writeHead(308, { Location: url.pathname + '/' + url.search });
        res.end();
        return;
      }
      const pathname=decodeURIComponent(url.pathname);
      let filename=path.resolve(root,'.'+pathname);
      if(!(filename===root||filename.startsWith(root+path.sep))||pathname.split('/').some(p=>p.startsWith('_'))){res.writeHead(404);res.end();return;}
      if((await stat(filename)).isDirectory())filename=path.join(filename,'index.html');
      const data=await readFile(filename);res.writeHead(200,{'Content-Type':mime[path.extname(filename)]??'application/octet-stream','Cache-Control':'no-store'});res.end(req.method==='HEAD'?undefined:data);
    }catch{res.writeHead(404,{'Content-Type':'text/html; charset=utf-8'});res.end(await readFile(path.join(root,'poker/404.html')));}
  });
  await new Promise((resolve,reject)=>{httpServer.once('error',reject);httpServer.listen(port,host,resolve);});
  return {httpServer};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const server=await createPagesPreview({port:Number(process.env.PORT??4173)});
  console.log(`MIXTABLE production preview: http://127.0.0.1:${server.httpServer.address().port}/poker`);
}
