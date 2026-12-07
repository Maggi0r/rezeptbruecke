import {randomBytes,randomUUID,scrypt as derive,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(derive),digest=s=>createHash('sha256').update(s).digest('hex');
const publicUser=u=>({id:u.id,username:u.username,role:u.role,enabled:!!u.enabled});
async function passwordHash(password){
  if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Das Passwort muss 12 bis 256 Zeichen lang sein.');
  const salt=randomBytes(16).toString('hex');return salt+':'+(await scrypt(password,salt,64)).toString('hex');
}
async function matches(password,stored){const [salt,hash]=stored.split(':');const actual=await scrypt(typeof password==='string'&&password.length<=256?password:'',salt,64);return timingSafeEqual(actual,Buffer.from(hash,'hex'));}
export class Auth{
  constructor(store){this.db=store.db;this.attempts=new Map();this.active=0;this.db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,role TEXT NOT NULL,enabled INTEGER NOT NULL,password TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL);`);}
  async init(password){if(!this.db.prepare('SELECT id FROM users LIMIT 1').get()&&password)await this.create({username:'admin',password,role:'admin'});this.dummy=await passwordHash(randomBytes(24).toString('hex'));}
  list(){return this.db.prepare('SELECT id,username,role,enabled FROM users ORDER BY username').all().map(publicUser);}
  async create({username,password,role='user'}){username=typeof username==='string'?username.trim().toLowerCase():'';if(!/^[a-z0-9][a-z0-9._-]{1,39}$/.test(username))throw Error('Benutzername: 2–40 Zeichen (a–z, 0–9, Punkt, Bindestrich, Unterstrich).');if(!['admin','user'].includes(role))throw Error('Ungültige Rolle.');const hashed=await passwordHash(password);if(this.db.prepare('SELECT id FROM users WHERE username=?').get(username))throw Error('Benutzername bereits vergeben.');const id=randomUUID();this.db.prepare('INSERT INTO users VALUES(?,?,?,?,?)').run(id,username,role,1,hashed);return {id,username,role,enabled:true};}
  async update(id,{role,enabled,password},actor){
    const hashed=password?await passwordHash(password):null;
    // Re-read after hashing: concurrent requests must not disable both remaining admins.
    const user=this.db.prepare('SELECT * FROM users WHERE id=?').get(id);if(!user)throw Error('Benutzer nicht gefunden.');
    role=role??user.role;enabled=enabled??!!user.enabled;if(!['admin','user'].includes(role)||typeof enabled!=='boolean')throw Error('Ungültige Rolle oder Freigabe.');
    if(id===actor&&(!enabled||role!=='admin'))throw Error('Das eigene Administratorkonto kann hier nicht herabgestuft oder deaktiviert werden.');
    if(user.role==='admin'&&user.enabled&&(!enabled||role!=='admin')&&this.db.prepare("SELECT count(*) AS n FROM users WHERE role='admin' AND enabled=1").get().n<=1)throw Error('Mindestens ein aktiver Administrator muss bleiben.');
    this.db.prepare('UPDATE users SET role=?,enabled=?,password=? WHERE id=?').run(role,Number(enabled),hashed||user.password,id);this.db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);return {id,username:user.username,role,enabled};
  }
  async login(username,password,address){
    const now=Date.now();for(const [key,value] of this.attempts)if(value.until<=now)this.attempts.delete(key);
    const rate=this.attempts.get(address)||{count:0,until:now+15*60*1000};if(rate.count>=10||this.active>=4||this.attempts.size>=10000)throw Object.assign(Error('Zu viele Anmeldeversuche. Bitte später erneut versuchen.'),{status:429});rate.count++;this.attempts.set(address,rate);this.active++;
    try{const user=this.db.prepare('SELECT * FROM users WHERE username=?').get(typeof username==='string'?username.trim().toLowerCase():'');const valid=await matches(password,user?.password||this.dummy);if(!valid||!user?.enabled)throw Object.assign(Error('Benutzername oder Passwort stimmt nicht.'),{status:401});
      // Account may have changed while scrypt ran.
      const current=this.db.prepare('SELECT * FROM users WHERE id=?').get(user.id);if(!current?.enabled||current.password!==user.password)throw Object.assign(Error('Bitte erneut anmelden.'),{status:401});
      this.attempts.delete(address);this.db.prepare('DELETE FROM sessions WHERE expires<=?').run(now);const token=randomBytes(32).toString('hex');this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),user.id,now+7*86400000);return {token,user:publicUser(current)};
    }finally{this.active--;}
  }
  token(req){return /(?:^|;\s*)rb_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];}
  user(req){const token=this.token(req);if(!token)return null;const row=this.db.prepare('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token=? AND s.expires>? AND u.enabled=1').get(digest(token),Date.now());return row?publicUser(row):null;}
  logout(req){const token=this.token(req);if(token)this.db.prepare('DELETE FROM sessions WHERE token=?').run(digest(token));}
  cookie(req,token){return `rb_session=${token||''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token?604800:0}${(req.socket.encrypted||process.env.SESSION_COOKIE_SECURE==='1')?'; Secure':''}`;}
}
