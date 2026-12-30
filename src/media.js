import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const exec=promisify(execFile);
export function coverSelection(value,count){if(!value||!Number.isInteger(value.page)||value.page<1||value.page>count||![0,90,180,270].includes(value.rotation))throw Error('Deckblatt: gültige Seite und Drehung wählen.');const selection={page:value.page,rotation:value.rotation};
  if(value.crop!=null){
    const c=value.crop;
    if(!Array.isArray(c)||c.length!==4||!c.every(n=>Number.isFinite(n)&&n>=0&&n<=1)||c[2]-c[0]<0.05||c[3]-c[1]<0.05)throw Error('Ungültiger Fotoausschnitt.');
    selection.crop=c;
  }
  return selection;}
export async function makeCover(job,dir,selection){const cover=coverSelection(selection,job.images.length),folder=path.join(dir,'jobs',job.id),name='cover-'+randomUUID()+'.jpg',target=path.join(folder,name);try{await exec(process.env.PYTHON_BIN||'python3',[fileURLToPath(new URL('./rotate.py',import.meta.url)),path.join(folder,job.images[cover.page-1]),target,String(cover.rotation),...(cover.crop||[]).map(String)],{timeout:30000,maxBuffer:1024*1024});return {...cover,image:name};}catch{await fs.rm(target,{force:true});throw Error('Deckblatt konnte nicht gedreht werden. Bildverarbeitung und Dateiformat prüfen.');}}
export const MAX_BYTES=25*1024*1024;
export function fileType(b){if(b.subarray(0,5).toString()==='%PDF-')return '.pdf';if(b[0]===255&&b[1]===216&&b[2]===255)return '.jpg';if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return '.png';if(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP')return '.webp';throw Error('Nur gültige PDF-, JPEG-, PNG- und WebP-Dateien sind erlaubt.');}
export async function renderSources(job,dir){const out=path.join(dir,'jobs',job.id);let images=[];for(let i=0;i<job.files.length;i++){const f=job.files[i],source=path.join(out,f.stored);if(f.ext!=='.pdf'){images.push(f.stored);continue;}let info;try{info=(await exec('pdfinfo',[source],{timeout:30000,maxBuffer:1024*1024})).stdout;}catch{throw Error('PDF nicht lesbar oder pdfinfo fehlt. Verschlüsselte/beschädigte PDFs werden nicht verarbeitet.');}const count=Number(info.match(/^Pages:\s+(\d+)/m)?.[1]);if(!count||count>8||images.length+count>8)throw Error('Maximal 8 Seiten pro Rezept erlaubt. Bitte PDF aufteilen.');const prefix=path.join(out,`page-${i}`);await exec('pdftoppm',['-scale-to','2200','-jpeg','-jpegopt','quality=88',source,prefix],{timeout:120000,maxBuffer:1024*1024});const rendered=(await fs.readdir(out)).filter(n=>n.startsWith(`page-${i}-`)&&n.endsWith('.jpg')).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));if(rendered.length!==count)throw Error('PDF-Seiten konnten nicht vollständig gerendert werden.');images.push(...rendered);}if(images.length>8)throw Error('Maximal 8 Seiten/Bilder pro Rezept erlaubt.');return images;}
export const mime=ext=>({'.pdf':'application/pdf','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'}[ext]||'application/octet-stream');
