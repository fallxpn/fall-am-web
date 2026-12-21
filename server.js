'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { AmClient, extractPresetLinks, replaceMedia, xmlInfo } = require('./lib/client');
const client = new AmClient({ delayMs: 400 });
const PORT = process.env.PORT || 4173;
const MIME = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.png':'image/png', '.svg':'image/svg+xml' };
function json(res, code, obj){ res.writeHead(code, {'Content-Type':'application/json; charset=utf-8'}); res.end(JSON.stringify(obj)); }
async function body(req){ const chunks=[]; let n=0; for await (const c of req){ n+=c.length; if(n>5*1024*1024) throw new Error('Body maks 5MB'); chunks.push(c);} return Buffer.concat(chunks).toString(); }
const server = http.createServer(async (req,res)=>{
  const u = new URL(req.url, 'http://x');
  try{
    if(u.pathname==='/healthz' || u.pathname==='/api/health') return json(res,200,{ok:true,service:'fall-am-web',status:'up',time:new Date().toISOString()});
    if(u.pathname.startsWith('/api/')){
      const q = Object.fromEntries(u.searchParams);
      if(u.pathname==='/api/suggest') return json(res,200, await client.suggest(q.q||''));
      if(u.pathname==='/api/search') return json(res,200, await client.search(q.q||'', {platform:q.p||'tiktok', cursor:q.cursor}));
      if(u.pathname==='/api/find'){ const data=await client.find(q.url||'', {mode:q.mode||'fast'}); return json(res,200,{ok:true,data,links:extractPresetLinks(data)}); }
      if(u.pathname==='/api/presets') return json(res,200, await client.presets());
      if(u.pathname==='/api/player-url') return json(res,200,{ok:true,url:client.playerUrl({alight:q.alight,xml:q.xml,preset:q.preset,resolution:q.res})});
      if(u.pathname==='/api/media-url') return json(res,200,{ok:true,audio:client.audioUrl(q.url||''),video:client.videoUrl(q.url||'')});
      if(u.pathname==='/api/replace-media' && req.method==='POST'){
        const d=JSON.parse(await body(req));
        const out=replaceMedia(d.xml||'', {image:d.image,video:d.video,audio:d.audio});
        return json(res,200,{ok:true,...out,info:xmlInfo(out.xml)});
      }
      if(u.pathname==='/api/xml-info' && req.method==='POST'){
        const d=JSON.parse(await body(req)); return json(res,200,{ok:true,info:xmlInfo(d.xml||'')});
      }
      return json(res,404,{ok:false,error:'Endpoint tidak ada'});
    }
    const file = u.pathname==='/' ? 'index.html' : u.pathname.slice(1);
    const full = path.join(__dirname,'public',path.normalize(file));
    if(!full.startsWith(path.join(__dirname,'public')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()){ res.writeHead(404); return res.end('404'); }
    res.writeHead(200,{'Content-Type':MIME[path.extname(full)]||'application/octet-stream'});
    fs.createReadStream(full).pipe(res);
  }catch(e){ json(res,502,{ok:false,error:e.message}); }
});
if(require.main===module) server.listen(PORT,()=>console.log(`FALL AM Web http://localhost:${PORT}`));
module.exports={server};
module.exports = server;module.exports.server = server;
