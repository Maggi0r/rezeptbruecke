import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileType,MAX_BYTES,renderSources,makeCover,coverSelection} from './media.js';
import {extractRecipe,Tandoor} from './clients.js';
import {validateRecipe,toTandoor} from './recipe.js';
import {aiReady,aiSettings,aiSignature} from './ai.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const supported=n=>/\.(pdf|jpe?g|png|webp)$/i.test(n);
export class Engine{
  constructor(store,{scanDir,stableMs=30000,extract=extractRecipe,render=renderSources,cover=makeCover,tandoor=c=>new Tandoor(c)}={}){this.store=store;this.scanDir=scanDir;this.stableMs=stableMs;this.extract=extract;this.render=render;this.makeCover=cover;this.tandoor=tandoor;this.seen=new Map();this.locks=new Set();this.busy=false;this.scanning=false;this.scanError='';}
  async init(){await fs.mkdir(path.join(this.scanDir,'Scan-Eingang'),{recursive:true});await fs.mkdir(path.join(this.scanDir,'Archiv'),{recursive:true});await fs.mkdir(path.join(this.store.dir,'jobs'),{recursive:true});this.store.recover();}
  async enqueue(files,source='upload'){
    if(!['upload','webscan','folder'].includes(source))throw Error('Ungültige Herkunft.');
    if(!files.length||files.length>8)throw Error('Pro Rezept sind 1 bis 8 Dateien erlaubt.');
    let total=0;const inspected=files.map(f=>{total+=f.bytes.length;if(!f.bytes.length||total>MAX_BYTES)throw Error('Ein Rezept darf insgesamt höchstens 25 MiB groß sein.');return {...f,ext:fileType(f.bytes),hash:hash(f.bytes)};});
    if(inspected.filter(f=>f.ext==='.pdf').length&&inspected.length!==1)throw Error('Eine PDF pro Rezept oder mehrere zusammengehörende Bilder auswählen.');
    const digest=hash(Buffer.from(inspected.map(f=>f.hash).sort().join(':'))),previous=this.store.byHash(digest);if(previous)return {job:previous,duplicate:true};
    const id=randomUUID(),dir=path.join(this.store.dir,'jobs',id);await fs.mkdir(dir,{recursive:true});
    const job={id,source,hash:digest,status:'queued',createdAt:new Date().toISOString(),revision:0,files:[],images:[],recipe:null,selectedServings:null,error:'',tandoorId:null,archiveDone:false};
    for(let i=0;i<inspected.length;i++){const f=inspected[i],stored=`source-${i}${f.ext}`;await fs.writeFile(path.join(dir,stored),f.bytes,{flag:'wx',mode:0o600});job.files.push({name:path.basename(f.name),stored,ext:f.ext,hash:f.hash,origin:f.origin||null});}
    // The UNIQUE hash also closes concurrent upload/scanner races.
    try{this.store.put(job);}catch(e){const existing=this.store.byHash(digest);if(existing)return {job:existing,duplicate:true};throw e;}return {job,duplicate:false};
  }
  async scan(now=Date.now()){
    if(this.scanning||!this.store.config().scanEnabled)return;this.scanning=true;
    try{const root=path.join(this.scanDir,'Scan-Eingang'),entries=await fs.readdir(root,{withFileTypes:true}),groups=[];
      for(const entry of entries){if(entry.isSymbolicLink()||entry.name.startsWith('.'))continue;const full=path.join(root,entry.name);if(entry.isFile()&&supported(entry.name))groups.push([full]);if(entry.isDirectory()){const children=await fs.readdir(full,{withFileTypes:true});const list=children.filter(x=>x.isFile()&&!x.name.startsWith('.')&&supported(x.name)).map(x=>path.join(full,x.name)).sort();if(list.length&&children.every(x=>x.isFile()&&!x.name.endsWith('.part')&&!x.name.endsWith('.tmp')))groups.push(list);}}
      const active=new Set();for(const paths of groups){const key=paths.join('|');active.add(key);try{const stats=await Promise.all(paths.map(p=>fs.lstat(p)));if(stats.some(s=>!s.isFile()||s.isSymbolicLink()))continue;const signature=stats.map(s=>`${s.size}:${s.mtimeMs}`).join('|');const old=this.seen.get(key);if(!old||old.signature!==signature){this.seen.set(key,{signature,since:now});continue;}if(old.done||now-old.since<this.stableMs||stats.some(s=>now-s.mtimeMs<this.stableMs))continue;
          if(stats.reduce((a,s)=>a+s.size,0)>MAX_BYTES)throw Error('Scan größer als 25 MiB.');
          const files=await Promise.all(paths.map(async p=>({name:path.basename(p),origin:p,bytes:await fs.readFile(p)})));const after=await Promise.all(paths.map(p=>fs.stat(p)));if(after.map(s=>`${s.size}:${s.mtimeMs}`).join('|')!==signature){this.seen.delete(key);continue;}
          const result=await this.enqueue(files,'folder');old.done=true;if(result.duplicate){this.scanError=`Doppelter Scan übersprungen: ${files[0].name}. Das Original bleibt im Eingang.`;}
        }catch(e){this.scanError=`${path.basename(paths[0])}: ${e.message}`;}}
      for(const key of this.seen.keys())if(!active.has(key))this.seen.delete(key);
    }catch(e){this.scanError='Scan-Ordner nicht erreichbar: '+e.message;}finally{this.scanning=false;}
  }
  aiNotice(){const notice=this.store.aiNotice();if(!notice||notice.signature!==aiSignature(this.store.config()))return null;const {signature,...safe}=notice;return safe;}
  resumeAI(){if(this.busy)throw Error('Bitte die laufende Erkennung abwarten.');this.store.saveAiNotice(null);}
  async processNext(){if(this.busy)return;const config=this.store.config();if(!aiReady(config)||this.aiNotice()?.paused)return;const job=this.store.all().reverse().find(j=>j.status==='queued');if(!job)return;this.busy=true;job.status='processing';job.error='';job.aiError=null;job.aiProvider=aiSettings(config).provider;job.aiModel=aiSettings(config).model;this.store.put(job);
    try{job.cover=null;job.noPhoto=false;job.pageOrder=null;job.images=await this.render(job,this.store.dir);this.store.put(job);const result=await this.extract(config,job.images.map(n=>path.join(this.store.dir,'jobs',job.id,n)));job.recipe=validateRecipe(result.recipe);job.usage=result.usage;if(result.cover){try{const selection=coverSelection(result.cover,job.images.length);job.cover=await this.makeCover(job,this.store.dir,selection);const front=selection.page-1;job.pageOrder=[front,...job.images.map((_,i)=>i).filter(i=>i!==front)].map(i=>i+1);job.images=job.pageOrder.map(n=>job.images[n-1]);job.cover.page=1;}catch(e){job.recipe.warnings.push(e.message+' Bitte vor dem Import korrigieren.');}}job.noPhoto=!job.cover&&result.cover!==undefined||(!job.cover&&!!job.recipe.kind);job.selectedServings=job.recipe.variants[0].servings;job.revision++;job.status='review';}
    catch(e){job.status='error';job.error=e.message;if(e.aiIssue){job.aiError=e.aiIssue;if(e.aiIssue.paused)this.store.saveAiNotice({...e.aiIssue,at:new Date().toISOString(),signature:aiSignature(config)});}}finally{this.store.put(job);this.busy=false;}
  }
  get(id){const j=this.store.get(id);if(!j)throw Error('Auftrag nicht gefunden.');return j;}
  async setCover(id,selection,revision){if(this.locks.has(id))throw Error('Auftrag wird bearbeitet.');const j=this.get(id);if(j.status!=='review'||j.revision!==revision)throw Error('Entwurf vor Bildänderung neu laden.');this.locks.add(id);try{j.cover=selection.noPhoto===true?null:await this.makeCover(j,this.store.dir,selection);j.noPhoto=!j.cover;j.revision++;return this.store.put(j);}finally{this.locks.delete(id);}}
  save(id,recipe,servings,revision){if(this.locks.has(id))throw Error('Auftrag wird bearbeitet.');const j=this.get(id);if(j.status!=='review')throw Error('Nur prüfbare Entwürfe können geändert werden.');if(j.revision!==revision)throw Error('Entwurf wurde zwischenzeitlich geändert. Bitte neu öffnen.');validateRecipe(recipe);if(!recipe.variants.some(v=>v.servings===servings))throw Error('Ungültige Portionswahl.');j.recipe=recipe;j.selectedServings=servings;j.revision++;return this.store.put(j);}
  retry(id){if(this.aiNotice()?.paused)throw Error('Die KI-Erkennung ist pausiert. Ein Administrator muss das Anbieterproblem beheben und die Erkennung wieder freigeben.');const j=this.get(id);if(j.status!=='error')throw Error('Nur fehlgeschlagene Erkennungen können erneut gestartet werden.');j.status='queued';j.error='';return this.store.put(j);}
  async approve(id,revision){if(this.locks.has(id))throw Error('Import läuft bereits.');const j=this.get(id);if(j.status!=='review'||j.revision!==revision)throw Error('Entwurf vor dem Import neu laden und prüfen.');const client=this.tandoor(this.store.config());const marker='rezeptbruecke:'+j.id;const payload=toTandoor(j.recipe,j.selectedServings,marker);this.locks.add(id);j.status='importing';j.importTarget=client.base;j.error='';this.store.put(j);
    try{const result=await client.create(payload);j.tandoorId=result.id;j.tandoorUrl=client.link(result.id);j.status='imported';j.importedAt=new Date().toISOString();this.store.put(j);await this.finish(j,client);return j;}
    catch(e){if(!j.tandoorId){j.status=e.definite?'review':'uncertain';j.error=e.message+(e.definite?'':' Vor Wiederholung in Tandoor den Marker '+marker+' prüfen.');this.store.put(j);}throw e;}finally{this.locks.delete(id);}
  }
  async finish(j,client){const errors=[];if(j.noPhoto)j.imageDone=true;if(j.images.length&&!j.imageDone){try{await client.image(j.tandoorId,path.join(this.store.dir,'jobs',j.id,j.cover?.image||j.images[0]));j.imageDone=true;}catch{errors.push('Rezept gespeichert, Bildübertragung fehlgeschlagen.');}}
    try{await this.archive(j);}catch{errors.push('Rezept gespeichert, Archivierung fehlgeschlagen. Original und Arbeitskopie bleiben erhalten.');}j.status='imported';j.error=errors.join(' ');this.store.put(j);return j;}
  async finalize(id){if(this.locks.has(id))throw Error('Auftrag wird bereits bearbeitet.');const j=this.get(id);if(j.status!=='imported')throw Error('Rezept ist noch nicht importiert.');const c=this.tandoor(this.store.config());if(c.base!==j.importTarget)throw Error('Tandoor-Adresse wurde geändert. Zuerst ursprüngliche Verbindung wiederherstellen.');this.locks.add(id);try{return await this.finish(j,c);}finally{this.locks.delete(id);}}
  async archive(j){if(j.archiveDone)return;const destination=path.join(this.scanDir,'Archiv',j.id);await fs.mkdir(destination,{recursive:true});for(let i=0;i<j.files.length;i++){const f=j.files[i],safeName=`${i+1}-${f.name.replace(/[^\p{L}\p{N}._ -]/gu,'_')}`,target=path.join(destination,safeName);const source=path.join(this.store.dir,'jobs',j.id,f.stored);try{await fs.copyFile(source,target,1);}catch(e){if(e.code!=='EEXIST')throw e;}if(hash(await fs.readFile(target))!==f.hash)throw Error('Archivkopie stimmt nicht mit Original überein.');
      if(f.origin){try{const st=await fs.lstat(f.origin);if(st.isFile()&&!st.isSymbolicLink()&&hash(await fs.readFile(f.origin))===f.hash){await fs.unlink(f.origin);}}catch(e){if(e.code!=='ENOENT')throw e;}}}
    await fs.writeFile(path.join(destination,'rezept.json'),JSON.stringify(j.recipe,null,2));j.archiveDone=true;this.store.put(j);
  }
  async resolve(id,{existingId,confirmedAbsent=false}){if(this.locks.has(id))throw Error('Auftrag wird bearbeitet.');const j=this.get(id);if(j.status!=='uncertain')throw Error('Kein unklarer Import vorhanden.');const c=this.tandoor(this.store.config());if(c.base!==j.importTarget)throw Error('Ursprüngliche Tandoor-Adresse wiederherstellen.');this.locks.add(id);try{if(existingId){if(!Number.isInteger(existingId)||existingId<1)throw Error('Ungültige Rezept-ID.');const recipe=await c.get(existingId);if(!recipe.description?.includes('rezeptbruecke:'+j.id))throw Error('Dieses Rezept enthält nicht den passenden Import-Marker.');j.tandoorId=existingId;j.tandoorUrl=c.link(existingId);j.status='imported';j.importedAt=new Date().toISOString();this.store.put(j);return await this.finish(j,c);}if(!confirmedAbsent)throw Error('Bitte zuerst prüfen, ob das Rezept in Tandoor existiert.');j.status='review';j.error='Manuell bestätigt: Noch kein Rezept in Tandoor vorhanden.';j.revision++;return this.store.put(j);}finally{this.locks.delete(id);}}
}
