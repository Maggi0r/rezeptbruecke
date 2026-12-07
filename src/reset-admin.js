import path from 'node:path';
import {Store} from './store.js';
import {Auth} from './auth.js';
const store=new Store(path.resolve(process.env.DATA_DIR||'./data'));
try{
  const auth=new Auth(store),password=process.env.APP_PASSWORD;
  if(typeof password!=='string'||password.length<12||password.length>256)throw Error('APP_PASSWORD muss 12 bis 256 Zeichen haben.');
  const admin=auth.list().find(u=>u.username==='admin');
  if(admin)await auth.update(admin.id,{role:'admin',enabled:true,password},admin.id);else await auth.create({username:'admin',role:'admin',password});
  console.log('Zugang admin auf APP_PASSWORD zurückgesetzt. Vorhandene Admin-Sitzungen wurden beendet.');
}finally{store.close();}
