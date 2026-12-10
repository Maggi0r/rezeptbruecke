import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Auth} from './auth.js';
import {Store} from './store.js';
import {Engine} from './engine.js';
import {Scanner,scannerAddress} from './scanner.js';
import {Tandoor,validateTandoorUrl} from './clients.js';
import {mime} from './media.js';
import {aiReady,publicAI,updateAI,aiSignature} from './ai.js';
const publicDir=fileURLToPath(new URL('../public/',import.meta.url));
async function body(req){let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>36*1024*1024)throw Error('Upload zu groß (maximal 25 MiB Originaldaten).');chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString());}catch{throw Error('Ungültige JSON-Anfrage.');}}
const safeJob=j=>{const out=structuredClone(j);out.files.forEach(f=>delete f.origin);return out;};
export async function createApp({dataDir,scanDir,password,host='127.0.0.1',stableMs=30000,engineOptions={},scannerOptions={},allowLocalNoAuth=false}={}){
  if(!password&&!allowLocalNoAuth)throw Error('APP_PASSWORD muss gesetzt sein (mindestens 12 Zeichen).');if(password&&password.length<12)throw Error('APP_PASSWORD muss mindestens 12 Zeichen haben.');if(allowLocalNoAuth&&!['127.0.0.1','::1'].includes(host))throw Error('Ohne Passwort ist nur Loopback erlaubt.');
  const store=new Store(dataDir),auth=new Auth(store);await auth.init(password);const engine=new Engine(store,{scanDir,stableMs,...engineOptions});await engine.init();const scanner=new Scanner(store,engine,scannerOptions);await scanner.init();
  const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
  const server=http.createServer(async(req,res)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; object-src 'none'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
    const url=new URL(req.url,'http://localhost');if(url.pathname==='/health'){send(res,200,{ok:true});return;}
    try{
      if(!['GET','HEAD'].includes(req.method)){if(req.headers['x-rezeptbruecke']!=='1')throw Error('Ungültige Anfrage.');if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)throw Error('Fremde Herkunft nicht erlaubt.');if(!req.headers['content-type']?.startsWith('application/json'))throw Error('JSON erforderlich.');}
      const route=url.pathname;
      if(route==='/api/auth/login'&&req.method==='POST'){const input=await body(req);const result=await auth.login(input.username,input.password,req.socket.remoteAddress);res.setHeader('Set-Cookie',auth.cookie(req,result.token));send(res,200,{user:result.user});return;}
      const publicFiles={'/login':'login.html','/login.js':'login.js','/style.css':'style.css','/production.css':'production.css'};
      if(req.method==='GET'&&publicFiles[route]){const name=publicFiles[route];res.writeHead(200,{'Content-Type':name.endsWith('.js')?'text/javascript; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8'});res.end(await fs.readFile(path.join(publicDir,name)));return;}
      const user=password?auth.user(req):{id:'preview',username:'Vorschau',role:'admin',enabled:true};
      if(!user){if(route==='/'&&req.method==='GET'){res.writeHead(302,{Location:'/login'});res.end();}else send(res,401,{error:'Bitte anmelden.'});return;}
      if(route==='/api/auth/me'&&req.method==='GET'){send(res,200,user);return;}
      if(route==='/api/auth/logout'&&req.method==='POST'){auth.logout(req);res.setHeader('Set-Cookie',auth.cookie(req,''));send(res,200,{ok:true});return;}
      if((['/api/config','/api/check-tandoor','/api/ai/resume'].includes(route)||route.startsWith('/api/users'))&&user.role!=='admin'){send(res,403,{error:'Dieser Bereich ist nur für Administratoren verfügbar.'});return;}
      if(route==='/api/users'&&req.method==='GET'){send(res,200,auth.list());return;}
      if(route==='/api/users'&&req.method==='POST'){send(res,200,await auth.create(await body(req)));return;}
      const userMatch=route.match(/^\/api\/users\/([a-f0-9-]{36})$/);if(userMatch&&req.method==='POST'){send(res,200,await auth.update(userMatch[1],await body(req),user.id));return;}

      if(route==='/api/ai/resume'&&req.method==='POST'){engine.resumeAI();send(res,200,{ok:true});return;}
      if(route==='/api/status'&&req.method==='GET'){const c=store.config();send(res,200,{version:'0.4.0-beta.2',tandoorTarget:'2.7.9',configured:!!(aiReady(c)&&c.tandoorToken&&c.tandoorUrl),aiNotice:engine.aiNotice(),scanEnabled:c.scanEnabled,scanError:engine.scanError,processing:engine.busy});return;}
      if(route==='/api/config'&&req.method==='GET'){const c=store.config();send(res,200,{...c,aiKey:undefined,aiProviders:undefined,tandoorToken:undefined,...publicAI(c),hasTandoorToken:!!c.tandoorToken});return;}
      if(route==='/api/config'&&req.method==='POST'){const input=await body(req),previous=store.config();const c=updateAI(previous,input);if(typeof input.tandoorUrl==='string')c.tandoorUrl=input.tandoorUrl?validateTandoorUrl(input.tandoorUrl):'';if(c.tandoorUrl!==previous.tandoorUrl&&!input.tandoorToken)c.tandoorToken='';for(const k of ['tandoorToken'])if(typeof input[k]==='string'&&input[k]){if(input[k].length>1000)throw Error('Schlüssel zu lang.');c[k]=input[k].trim();}if(input.scannerUrl!==undefined||input.scannerProtocol!==undefined){if(scanner.busy)throw Error('Scanner ist beschäftigt.');const scannerUrl=scannerAddress(input.scannerUrl??c.scannerUrl??'');const scannerProtocol=input.scannerProtocol??c.scannerProtocol??'eSCL';if(!['eSCL','WSD'].includes(scannerProtocol))throw Error('Ungültiges Scanprotokoll.');if(scannerUrl!==c.scannerUrl||scannerProtocol!==c.scannerProtocol){scanner.options.clear();scanner.devices=[];}c.scannerUrl=scannerUrl;c.scannerProtocol=scannerProtocol;}for(const k of ['scanEnabled'])if(typeof input[k]==='boolean')c[k]=input[k];store.saveConfig(c);if(aiSignature(c)!==aiSignature(previous))store.saveAiNotice(null);send(res,200,{ok:true});return;}
      if(route==='/api/check-tandoor'&&req.method==='POST'){await new Tandoor(store.config()).check();send(res,200,{ok:true,message:'Tandoor-Rezeptliste erreichbar. Schreibrechte werden beim ersten freigegebenen Import geprüft.'});return;}
      if(route==='/api/jobs'&&req.method==='GET'){send(res,200,store.all().map(j=>({id:j.id,name:j.recipe?.name||j.files.map(f=>f.name).join(', '),status:j.status,error:j.error,createdAt:j.createdAt,importedAt:j.importedAt||null,source:j.source||(j.files.some(f=>f.origin)?'folder':'unknown'),tandoorUrl:j.tandoorUrl,archiveDone:j.archiveDone})));return;}
      if(route==='/api/upload'&&req.method==='POST'){const input=await body(req);if(!Array.isArray(input.files))throw Error('Dateien fehlen.');const files=input.files.map(f=>{if(typeof f.name!=='string'||typeof f.base64!=='string'||!f.name||f.name.length>240)throw Error('Ungültige Datei.');return {name:f.name,bytes:Buffer.from(f.base64,'base64')};});const result=await engine.enqueue(files);send(res,200,{id:result.job.id,duplicate:result.duplicate});return;}
      if(route==='/api/scanner/state'&&req.method==='GET'){send(res,200,scanner.state());return;}
      if(route==='/api/scanner/page'&&req.method==='GET'){const bytes=await scanner.media(Number(url.searchParams.get('index')));res.writeHead(200,{'Content-Type':'image/jpeg'});res.end(bytes);return;}
      if(route.startsWith('/api/scanner/')&&req.method==='POST'){const input=await body(req);let result;switch(route){case '/api/scanner/discover':result=await scanner.list();break;case '/api/scanner/options':result=await scanner.capabilities(input.device);break;case '/api/scanner/capture':result=scanner.capture(input);break;case '/api/scanner/card-skip':result=await scanner.skipCard(input.cardId);break;case '/api/scanner/cancel':result=scanner.cancel();break;case '/api/scanner/remove':result=await scanner.remove(input.index);break;case '/api/scanner/finish':result=await scanner.finish();break;default:throw Error('Unbekannte Scanner-Aktion.');}send(res,200,result);return;}
      const match=route.match(/^\/api\/jobs\/([a-f0-9-]{36})(?:\/(save|approve|retry|resolve|finalize|media|cover))?$/);if(match){const [,id,action]=match;
        if(!action&&req.method==='GET'){send(res,200,safeJob(engine.get(id)));return;}
        if(action==='media'&&req.method==='GET'){const j=engine.get(id),name=url.searchParams.get('name');if(![...j.images,...j.files.map(f=>f.stored),...(j.cover?.image?[j.cover.image]:[])].includes(name))throw Error('Datei nicht gefunden.');const file=await fs.readFile(path.join(dataDir,'jobs',id,name));res.writeHead(200,{'Content-Type':mime(path.extname(name))});res.end(file);return;}
        if(req.method==='POST'){const input=await body(req);let result;if(action==='save')result=engine.save(id,input.recipe,input.servings,input.revision);else if(action==='approve'){if(input.confirmed!==true)throw Error('Prüfung muss bestätigt werden.');result=await engine.approve(id,input.revision);}else if(action==='cover')result=await engine.setCover(id,input,input.revision);else if(action==='retry')result=engine.retry(id);else if(action==='finalize')result=await engine.finalize(id);else if(action==='resolve')result=await engine.resolve(id,input);else throw Error('Unbekannte Aktion.');send(res,200,safeJob(result));return;}}
      const staticFiles={'/':'index.html','/app.js':'app.js','/scanner.js':'scanner.js','/style.css':'style.css','/production.css':'production.css'};if(req.method==='GET'&&staticFiles[route]){const name=staticFiles[route];res.writeHead(200,{'Content-Type':name.endsWith('.js')?'text/javascript; charset=utf-8':name.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8'});res.end(await fs.readFile(path.join(publicDir,name)));return;}
      send(res,404,{error:'Nicht gefunden.'});
    }catch(e){send(res,e.status||400,{error:e.message});}
  });
  server.requestTimeout=240000;server.headersTimeout=30000;
  const timer=setInterval(()=>{engine.scan().then(()=>engine.processNext()).catch(()=>{engine.scanError='Verarbeitung fehlgeschlagen; Ordnerrechte und Speicherplatz prüfen.';});},3000);timer.unref();
  return {server,store,engine,scanner,close:async()=>{clearInterval(timer);await scanner.close();await new Promise(r=>server.close(r));while(engine.busy||engine.scanning||engine.locks.size)await new Promise(r=>setTimeout(r,100));store.close();}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const host=process.env.HOST||'0.0.0.0';const app=await createApp({dataDir:path.resolve(process.env.DATA_DIR||'./data'),scanDir:path.resolve(process.env.SCAN_DIR||'./scans'),password:process.env.APP_PASSWORD,host,allowLocalNoAuth:process.env.LOCAL_PREVIEW==='1',stableMs:Math.max(1000,Number(process.env.SCAN_STABLE_SECONDS||30)*1000)});
  app.server.listen(Number(process.env.PORT||8080),host,()=>console.log(`Rezeptbrücke bereit auf Port ${process.env.PORT||8080}.`));
  let closing=false;for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{if(closing)return;closing=true;await app.close();process.exit(0);});
}
