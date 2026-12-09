import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {MAX_BYTES,fileType} from './media.js';
const exec=promisify(execFile);

export function scannerAddress(value='') {
  if(!value)return '';
  if(typeof value!=='string'||value.length>500||/[\s,#;"\\]/.test(value))throw Error('Ungültige Scanner-Adresse.');
  const u=new URL(value);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('Scanner-Adresse muss eine HTTP(S)-Adresse ohne Zugangsdaten sein.');
  return u.href;
}
export function parseOptions(text) {
  const choices=name=>{
    const line=text.split('\n').find(l=>l.trim().startsWith('--'+name+' '));
    if(!line||line.includes('[inactive]'))return [];
    return line.trim().slice(name.length+3).replace(/\s*\[.*$/,'').split('|').map(v=>v.trim()).filter(v=>v&&v.length<100);
  };
  const sources=choices('source'),modes=choices('mode');
  const line=text.split('\n').find(l=>l.trim().startsWith('--resolution '))||'';
  let resolutions=[];
  if(line&&!line.includes('[inactive]')){
    const spec=line.trim().slice('--resolution '.length).replace(/\s*\[.*$/,'').replace(/dpi/g,'');
    const range=spec.match(/^(\d+)\.\.(\d+)/);
    resolutions=range?[150,200,300,600].filter(n=>n>=Number(range[1])&&n<=Number(range[2])):spec.split('|').map(Number).filter(n=>Number.isInteger(n)&&n>=75&&n<=600);
  }
  return {sources,modes,resolutions};
}

export class Scanner {
  constructor(store,engine,{run=exec}={}){this.store=store;this.engine=engine;this.run=run;this.dir=path.join(store.dir,'scanner');this.configDir=path.join(this.dir,'config');this.devices=[];this.options=new Map();this.busy=false;this.error='';this.pages=[];this.card=null;this.pending=null;this.controller=null;}
  async init(){await fs.mkdir(this.configDir,{recursive:true});try{const data=JSON.parse(await fs.readFile(path.join(this.dir,'draft.json'),'utf8'));this.pages=data.pages.filter(n=>/^scan-[a-f0-9-]+-\d+\.jpg$/.test(n)).slice(0,8);if(data.card?.phase==='turn'&&this.pages.includes(data.card.firstPage))this.card={phase:'turn',firstPage:data.card.firstPage};if(this.pages.length)this.error='Gespeicherte Scanseiten wiederhergestellt. Bitte prüfen.';}catch(e){if(e.code!=='ENOENT')this.error='Scanner-Entwurf konnte nicht geladen werden.';}}
  state(){return {busy:this.busy,error:this.error,pages:[...this.pages],card:this.card?{...this.card}:null};}
  async persist(){const target=path.join(this.dir,'draft.json');await fs.writeFile(target+'.tmp',JSON.stringify({pages:this.pages,card:this.card}));await fs.rename(target+'.tmp',target);}
  async environment(){const c=this.store.config(),url=scannerAddress(c.scannerUrl||''),protocol=c.scannerProtocol==='WSD'?'WSD':'eSCL';await fs.writeFile(path.join(this.configDir,'dll.conf'),'airscan\n');await fs.writeFile(path.join(this.configDir,'airscan.conf'),'[devices]\n'+(url?`Manueller Scanner = ${url}, ${protocol}\n`:'')+'[options]\ndiscovery = enable\n');return {...process.env,LC_ALL:'C',SANE_CONFIG_DIR:this.configDir};}
  async exclusive(fn){if(this.busy)throw Error('Scanner wird gerade verwendet. Bitte warten.');this.busy=true;try{return await fn();}finally{this.busy=false;}}
  async list(){return this.exclusive(async()=>{this.devices=[];this.options.clear();try{const result=await this.run('scanimage',['--formatted-device-list=%d\t%v %m%n'],{env:{...await this.environment(),SANE_DEBUG_AIRSCAN:'1'},timeout:30000,maxBuffer:1024*1024});if(/avahi_client_new failed|access denied|permission denied/i.test(result.stderr||'')){const e=Error('Scanner-Dienst Avahi ist nicht erreichbar oder verweigert den Zugriff. Container aktualisieren bzw. Containerprotokoll prüfen.');e.scannerService=true;throw e;}this.devices=result.stdout.split('\n').filter(Boolean).map(line=>{const [id,...name]=line.split('\t');return {id,name:name.join(' ').trim()||id};}).filter(d=>d.id.startsWith('airscan:')).slice(0,100);this.error='';return this.devices;}catch(e){this.error=e.scannerService?e.message:e.code==='ENOENT'?'Scanner-Unterstützung fehlt in diesem Container. Bitte Image aktualisieren.':'Scannersuche fehlgeschlagen. Netzwerk und manuelle Adresse prüfen.';throw Error(this.error);}});}
  async capabilities(id){return this.exclusive(async()=>{if(!this.devices.some(d=>d.id===id))throw Error('Scanner zuerst suchen und auswählen.');const result=await this.run('scanimage',[`--device-name=${id}`,'--all-options'],{env:await this.environment(),timeout:30000,maxBuffer:1024*1024});const options=parseOptions(result.stdout);this.options.set(id,options);return options;});}
  capture({device,source='',mode='',resolution='',count=1,cardSide='',cardId=''}){
    if(this.busy)throw Error('Scanner ist beschäftigt.');
    const options=this.options.get(device);if(!options)throw Error('Scanner zuerst auswählen und Optionen laden.');
    if(!Number.isInteger(count)||count<1||count+this.pages.length>8)throw Error('Höchstens acht Seiten pro Rezept.');
    for(const [key,value] of [['sources',source],['modes',mode],['resolutions',resolution]])if(value!==''&&!options[key].includes(value))throw Error('Nicht unterstützte Scaneinstellung.');
    if(count>1&&!/ADF|feeder|einzug/i.test(source))throw Error('Auf dem Flachbett jede Seite einzeln scannen.');
    if(/duplex/i.test(source)&&count%2)throw Error('Bei Duplex eine gerade Anzahl Bildseiten wählen.');
    if(!['','first','second'].includes(cardSide))throw Error('Ungültiger Kartenschritt.');
    if(cardSide&&(!/flatbed|flachbett/i.test(source)||count!==1))throw Error('Geführter Kartenscan benötigt das Flachbett und genau eine Seite pro Scan.');
    if(this.card&&cardSide!=='second')throw Error('Bitte die andere Kartenseite scannen oder den Kartenscan ausdrücklich beenden.');
    if(cardSide==='second'&&!this.card)throw Error('Keine erste Kartenseite vorhanden. Entwurf neu laden.');
    if(cardSide==='second'&&cardId!==this.card.firstPage)throw Error('Kartenscan wurde inzwischen geändert. Entwurf neu laden.');
    if(cardSide==='first'&&this.pages.length>6)throw Error('Für die Rezeptkarte müssen noch zwei Seiten frei sein.');
    this.busy=true;this.error='';this.controller=new AbortController();
    this.pending=this.capturePages({device,source,mode,resolution,count,cardSide}).catch(e=>{this.error=e.message;}).finally(()=>{this.busy=false;this.controller=null;this.pending=null;});
    return this.state();
  }
  async capturePages({device,source,mode,resolution,count,cardSide}){
    const prefix='scan-'+randomUUID()+'-',names=Array.from({length:count},(_,i)=>prefix+(i+1)+'.jpg');
    const args=[`--device-name=${device}`,'--format=jpeg',`--batch=${path.join(this.dir,prefix+'%d.jpg')}`,`--batch-count=${count}`];
    if(source)args.push('--source='+source);if(mode)args.push('--mode='+mode);if(resolution)args.push('--resolution='+resolution);
    let tooLarge=false;
    const check=async()=>{const sizes=await Promise.all([...this.pages,...names].map(n=>fs.stat(path.join(this.dir,n)).then(s=>s.size).catch(()=>0)));if(sizes.reduce((a,b)=>a+b,0)>MAX_BYTES){tooLarge=true;this.controller?.abort();}};
    const timer=setInterval(()=>{check().catch(()=>{});},500);
    try{
      await this.run('scanimage',args,{env:await this.environment(),timeout:180000,maxBuffer:1024*1024,signal:this.controller.signal});
      await check();if(tooLarge)throw Error('size');
      for(const name of names){const bytes=await fs.readFile(path.join(this.dir,name));if(fileType(bytes)!=='.jpg')throw Error('format');}
      const previous=this.pages,previousCard=this.card;this.pages=[...previous,...names];if(cardSide==='first')this.card={phase:'turn',firstPage:names[0]};if(cardSide==='second')this.card=null;try{await this.persist();}catch(e){this.pages=previous;this.card=previousCard;throw e;}
    }catch(e){await Promise.all(names.map(n=>fs.rm(path.join(this.dir,n),{force:true})));throw Error(tooLarge?'Scan größer als 25 MiB. Weniger Seiten oder geringere Auflösung wählen.':this.controller.signal.aborted?'Scan abgebrochen. Bereits bestätigte Seiten bleiben erhalten.':'Scan fehlgeschlagen oder unvollständig. Papier, Einzug, Verbindung und gewählte Seitenzahl prüfen. Bereits bestätigte Seiten bleiben erhalten.');}
    finally{clearInterval(timer);}
  }
  cancel(){this.controller?.abort();return this.state();}
  async remove(index){return this.exclusive(async()=>{if(!Number.isInteger(index)||index<0||index>=this.pages.length)throw Error('Seite nicht gefunden.');const previous=this.pages,previousCard=this.card,name=previous[index];this.pages=previous.filter((_,i)=>i!==index);if(this.card?.firstPage===name)this.card=null;try{await this.persist();}catch(e){this.pages=previous;this.card=previousCard;throw e;}await fs.rm(path.join(this.dir,name),{force:true});return this.state();});}
  async skipCard(cardId){return this.exclusive(async()=>{if(this.card&&cardId!==this.card.firstPage)throw Error('Kartenscan wurde inzwischen geändert. Entwurf neu laden.');const previous=this.card;this.card=null;try{await this.persist();}catch(e){this.card=previous;throw e;}this.error='';return this.state();});}
  async finish(){return this.exclusive(async()=>{if(this.card)throw Error('Zuerst die zweite Kartenseite scannen oder ausdrücklich nur die vorhandene Seite behalten.');if(!this.pages.length)throw Error('Zuerst Seiten scannen.');const files=await Promise.all(this.pages.map(async(name,i)=>({name:`Scanner-Seite-${i+1}.jpg`,bytes:await fs.readFile(path.join(this.dir,name))})));const result=await this.engine.enqueue(files,'webscan');const old=this.pages;this.pages=[];try{await this.persist();}catch(e){this.pages=old;throw e;}await Promise.all(old.map(n=>fs.rm(path.join(this.dir,n),{force:true})));return {id:result.job.id,duplicate:result.duplicate};});}
  async media(index){if(!Number.isInteger(index)||index<0||index>=this.pages.length)throw Error('Seite nicht gefunden.');return fs.readFile(path.join(this.dir,this.pages[index]));}
  async close(){this.cancel();if(this.pending)await this.pending;}
}
