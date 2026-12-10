import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
export class Store{
  constructor(dir){this.dir=dir;fs.mkdirSync(dir,{recursive:true});this.db=new DatabaseSync(path.join(dir,'rezeptbruecke.sqlite'));this.db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,hash TEXT UNIQUE NOT NULL,data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);');const keyPath=path.join(dir,'secret.key');if(!fs.existsSync(keyPath))fs.writeFileSync(keyPath,randomBytes(32),{mode:0o600,flag:'wx'});this.key=fs.readFileSync(keyPath);if(this.key.length!==32)throw Error('Ungültige secret.key');}
  seal(value){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',this.key,iv);const data=Buffer.concat([cipher.update(JSON.stringify(value)),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64');}
  unseal(value){const b=Buffer.from(value,'base64'),d=createDecipheriv('aes-256-gcm',this.key,b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString());}
  config(){const r=this.db.prepare('SELECT value FROM settings WHERE key=?').get('config');return r?this.unseal(r.value):{tandoorUrl:'',tandoorToken:'',aiKey:'',model:'gpt-6-luna',scanEnabled:false,consent:false};}
  saveConfig(c){this.db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('config',this.seal(c));}
  aiNotice(){const r=this.db.prepare('SELECT value FROM settings WHERE key=?').get('aiNotice');return r?this.unseal(r.value):null;}
  saveAiNotice(value){if(value)this.db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').run('aiNotice',this.seal(value));else this.db.prepare('DELETE FROM settings WHERE key=?').run('aiNotice');}
  all(){return this.db.prepare('SELECT data FROM jobs ORDER BY rowid DESC').all().map(r=>JSON.parse(r.data));}
  get(id){const r=this.db.prepare('SELECT data FROM jobs WHERE id=?').get(id);return r?JSON.parse(r.data):null;}
  byHash(hash){const r=this.db.prepare('SELECT data FROM jobs WHERE hash=?').get(hash);return r?JSON.parse(r.data):null;}
  put(j){j.updatedAt=new Date().toISOString();this.db.prepare('INSERT INTO jobs(id,hash,data) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(j.id,j.hash,JSON.stringify(j));return j;}
  recover(){for(const j of this.all()){if(j.status==='processing'){j.status='error';j.error='Erkennung durch Neustart unterbrochen. Erneut starten kann KI-Kosten verursachen.';this.put(j);}if(j.status==='importing'){j.status=j.tandoorId?'imported':'uncertain';j.error=j.tandoorId?'Rezept gespeichert. Archiv/Bild ggf. nachholen.':'Import unterbrochen. Vor erneutem Versuch in Tandoor nach dem Import-Marker suchen.';this.put(j);}}}
  close(){this.db.close();}
}
