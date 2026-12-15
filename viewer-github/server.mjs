import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('.',import.meta.url));
const dir = process.env.DATA_DIR || join(root,'data');
process.umask(0o077);
mkdirSync(dir,{recursive:true});
const db = new DatabaseSync(join(dir,'viewer.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS waitlist (
  email TEXT PRIMARY KEY COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`);
const save = db.prepare('INSERT OR IGNORE INTO waitlist(email) VALUES (?)');
if (process.argv.includes('--export')) {
  for (const {email} of db.prepare('SELECT email FROM waitlist ORDER BY created_at').iterate()) console.log(email);
  db.close();
  process.exit(0);
}

const files = new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/app.js','app.js']]);
for (const name of readdirSync(join(root,'assets'))) {
  if (name.endsWith('.svg')) files.set('/assets/'+name,'assets/'+name);
}
const mime = {css:'text/css',html:'text/html',js:'text/javascript',svg:'image/svg+xml'};
const attempts = new Map();
setInterval(()=>attempts.clear(),60000).unref();
const server = createServer(async(req,res)=>{
  const reply = (code,ok=false)=>{
    res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({ok}));
  };
  res.setHeader('X-Content-Type-Options','nosniff');
  try {
    const path = req.url.split('?')[0];
    if (path !== '/api/waitlist') {
      if (!files.has(path)) return reply(404);
      if (!['GET','HEAD'].includes(req.method)) return reply(405);
      const name = files.get(path);
      res.setHeader('Content-Type',mime[name.split('.').pop()]+'; charset=utf-8');
      return res.end(readFileSync(join(root,name)));
    }
    const origin = req.headers.origin;
    if (origin && origin === process.env.ALLOWED_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin',origin);
      res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers','Content-Type');
      res.setHeader('Vary','Origin');
    } else if (origin && !['https://'+req.headers.host,'http://'+req.headers.host].includes(origin)) return reply(403);
    if (req.method==='OPTIONS') return reply(204);
    if (req.method!=='POST') return reply(405);
    if (req.headers['content-type']?.split(';')[0]!=='application/json') return reply(415);
    const ip = process.env.TRUST_PROXY==='1' && req.headers['x-real-ip'] || req.socket.remoteAddress;
    attempts.set(ip,(attempts.get(ip)||0)+1);
    if(attempts.get(ip)>15) return reply(429);
    let body='';
    for await(const part of req) {
      body+=part;
      if(body.length>1024) return reply(413);
    }
    let email;
    try { email=JSON.parse(body)?.email; } catch {return reply(400)}
    if(typeof email!=='string') return reply(400);
    email=email.trim().toLowerCase();
    if(email.length>254 || email.includes('..') || !/^[a-z0-9_+%-][a-z0-9._+%-]{0,63}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(email)) return reply(400);
    save.run(email);
    reply(200,true);
  } catch {reply(500)}
});
server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('Viewer port',server.address().port));
