import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {mime} from './media.js';
import {EXTRACTION_PROMPT} from './recipe.js';

export const AI_PROVIDERS={openai:'OpenAI',anthropic:'Claude (Anthropic)',gemini:'Gemini (Google)',ollama:'Ollama (lokaler Server)'};
export function aiSettings(config,provider=config.aiProvider||'openai'){
  if(!Object.hasOwn(AI_PROVIDERS,provider))throw Error('Unbekannter KI-Anbieter.');
  const saved=config.aiProviders?.[provider]||(provider==='openai'?{aiKey:config.aiKey||'',model:config.model??'gpt-6-luna',consent:!!config.consent}:{});
  return {provider,aiKey:saved.aiKey||'',model:saved.model||'',consent:!!saved.consent,baseUrl:saved.baseUrl||''};
}
export const aiReady=config=>{const s=aiSettings(config);return !!(s.consent&&s.model&&(s.provider==='ollama'?s.baseUrl:s.aiKey));};
export const aiSignature=config=>createHash('sha256').update(JSON.stringify(aiSettings(config))).digest('hex');
export function ollamaAddress(raw){let u;try{u=new URL(raw);}catch{throw Error('Ollama-Adresse ist ungültig.');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('Ollama-Basisadresse ohne Zugangsdaten, Pfad oder Parameter eingeben, z. B. http://192.168.1.50:11434.');return u.origin;}
export function updateAI(config,input){
  const provider=input.aiProvider??config.aiProvider??'openai';if(!Object.hasOwn(AI_PROVIDERS,provider))throw Error('Unbekannter KI-Anbieter.');
  const profiles=Object.fromEntries(Object.keys(AI_PROVIDERS).map(id=>[id,aiSettings(config,id)]));const current=profiles[provider];
  if(input.model!==undefined){if(typeof input.model!=='string'||(input.model&&!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/.test(input.model)))throw Error('Ungültiger Modellname.');current.model=input.model;}
  if(provider==='ollama'&&/(?:[:\-])cloud(?:$|[:\-])/i.test(current.model))throw Error('Für lokale Erkennung bitte ein lokal installiertes Modell ohne Cloud-Kennung wählen.');
  if(input.ollamaUrl!==undefined&&provider==='ollama'){if(typeof input.ollamaUrl!=='string')throw Error('Ungültige Ollama-Adresse.');current.baseUrl=input.ollamaUrl?ollamaAddress(input.ollamaUrl):'';}
  if(input.aiKey){if(typeof input.aiKey!=='string'||input.aiKey.length>1000)throw Error('Ungültiger KI-Schlüssel.');if(provider!=='ollama')current.aiKey=input.aiKey.trim();}
  if(typeof input.consent==='boolean')current.consent=input.consent;
  if(provider!==config.aiProvider&&provider!==(config.aiProvider||'openai')&&input.consent!==true)current.consent=false;
  if(provider==='ollama')current.aiKey='';
  return {...config,aiProvider:provider,aiProviders:profiles,aiKey:current.aiKey,model:current.model,consent:current.consent};
}
export function publicAI(config){const current=aiSettings(config);return {aiProvider:current.provider,model:current.model,consent:current.consent,ollamaUrl:current.baseUrl,hasAiKey:!!current.aiKey,aiProfiles:Object.fromEntries(Object.keys(AI_PROVIDERS).map(id=>{const s=aiSettings(config,id);return [id,{model:s.model,consent:s.consent,baseUrl:s.baseUrl,hasAiKey:!!s.aiKey}];}))};}
export function redactAI(text,config){let value=String(text);for(const id of Object.keys(AI_PROVIDERS)){const key=aiSettings(config,id).aiKey;if(key)value=value.replaceAll(key,'[entfernt]');}return value.replace(/sk-[A-Za-z0-9_-]+|AIza[A-Za-z0-9_-]+/g,'[entfernt]').slice(0,700);}
export function aiFailure(config,status,payload={}){
  const provider=aiSettings(config).provider,e=payload?.error||payload||{},detail=typeof e==='string'?e:String(e.message||''),code=[e.code,e.type,e.status].filter(Boolean).join(' ').toLowerCase(),text=(code+' '+detail).toLowerCase();
  let kind='request',message='Anfrage abgelehnt. Modell, Bildformat und Anbietereinstellungen prüfen.';
  if(/credit_balance_exhausted|credits?_exhausted|credit balance.*(?:low|depleted|exhausted)|insufficient credits|prepay.*depleted/.test(text)){kind='credit';message='Das API-Guthaben ist aufgebraucht oder reicht für diese Anfrage nicht aus. Bitte beim Anbieter aufladen.';}
  else if(/spend_limit|usage_limit|budget.*(?:exceed|reach)|hard_limit/.test(text)){kind='budget';message='Das Ausgaben- oder Nutzungslimit ist erreicht. Bitte das Limit im Anbieterkonto prüfen.';}
  else if(/insufficient_quota/.test(text)){kind='quota';message='API-Kontingent nicht verfügbar. Guthaben und Abrechnungslimits im Anbieterkonto prüfen.';}
  else if(status===402||/billing_error|payment_required|billing.*(?:disabled|inactive|not enabled)/.test(text)){kind='billing';message='Der Anbieter meldet ein Abrechnungsproblem. Guthaben, Zahlungsmittel und Abrechnungsfreigabe prüfen.';}
  else if(status===429||/resource_exhausted|rate_limit|quota_exceeded/.test(text)){kind='rate_limit';message='Anfrage- oder Tokenlimit erreicht. Das bedeutet nicht automatisch, dass das Guthaben leer ist. Bitte das Zeitfenster und die Limits beim Anbieter prüfen.';}
  else if(status===401||/authentication_error|invalid_api_key/.test(text)){kind='auth';message='Der API-Schlüssel fehlt, ist ungültig oder abgelaufen. Bitte im Adminbereich prüfen.';}
  else if(status===403){kind='permission';message='Kein Zugriff auf das gewählte Modell oder Projekt. Berechtigungen und Modellnamen beim Anbieter prüfen.';}
  else if(status===404||/model_not_found/.test(text)){kind='model';message=provider==='ollama'?'Das lokale Modell wurde nicht gefunden. In Ollama installieren und den genauen Namen eintragen.':'Modell oder API-Endpunkt nicht gefunden. Bitte den Modellnamen prüfen.';}
  else if(status>=500){kind='unavailable';message=provider==='ollama'?'Ollama kann die Anfrage gerade nicht verarbeiten. Modell, Arbeitsspeicher und Serverprotokoll prüfen.':'Der KI-Anbieter ist vorübergehend nicht verfügbar. Bitte später erneut versuchen.';}
  const safeDetail=redactAI(detail,config),paused=kind!=='request';const summary=`${AI_PROVIDERS[provider]}: ${message}`;
  const error=Error(`${summary} (HTTP ${status}).${safeDetail?' '+safeDetail:''} Keine automatische Wiederholung.`);
  error.aiIssue={provider,kind,message:summary,paused,http:status};return error;
}
export async function requestAI(config,imagePaths,fetcher=fetch){
  const s=aiSettings(config);if(!aiReady(config))throw Error('KI-Anbieter, Modell, Zugangsdaten bzw. lokale Adresse und Zustimmung zur Bildübermittlung prüfen.');
  const images=await Promise.all(imagePaths.map(async p=>({mime:mime(path.extname(p)),data:(await fs.readFile(p)).toString('base64')})));
  const prompt='Lies dieses Rezept vollständig aus allen Bildern. Die Bildreihenfolge kann vertauscht sein. Antworte ausschließlich mit dem beschriebenen JSON.';
  let url,body,headers={'Content-Type':'application/json'};
  if(s.provider==='anthropic'){
    url='https://api.anthropic.com/v1/messages';headers={...headers,Authorization:`Bearer ${s.aiKey}`,'anthropic-version':'2026-10-21'};
    body={model:s.model,max_tokens:8192,system:EXTRACTION_PROMPT,messages:[{role:'user',content:[...images.map(i=>({type:'image',source:{type:'base64',media_type:i.mime,data:i.data}})),{type:'text',text:prompt}]}]};
  }else if(s.provider==='ollama'){
    url=ollamaAddress(s.baseUrl)+'/api/chat';body={model:s.model,stream:false,format:'json',options:{num_predict:16000},messages:[{role:'system',content:EXTRACTION_PROMPT},{role:'user',content:prompt,images:images.map(i=>i.data)}]};
  }else{
    url=s.provider==='gemini'?'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions':'https://api.openai.com/v1/chat/completions';headers.Authorization=`Bearer ${s.aiKey}`;
    body={model:s.model,messages:[{role:'system',content:EXTRACTION_PROMPT},{role:'user',content:[{type:'text',text:prompt},...images.map(i=>({type:'image_url',image_url:{url:`data:${i.mime};base64,${i.data}`,...(s.provider==='openai'?{detail:'high'}:{})}}))]}],...(s.provider==='openai'?{response_format:{type:'json_object'},max_completion_tokens:16000}:{})};
  }
  let res;try{res=await fetcher(url,{method:'POST',redirect:'error',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(s.provider==='ollama'?600000:180000)});}catch{
    const message=`${AI_PROVIDERS[s.provider]}: Verbindung fehlgeschlagen oder Zeitüberschreitung. ${s.provider==='ollama'?'Adresse, Netzwerk, Modell und verfügbare Hardware prüfen.':'Verbindung und Anbieterstatus prüfen.'}`;
    throw Object.assign(Error(message+' Keine automatische Wiederholung.'),{aiIssue:{provider:s.provider,kind:'connection',message,paused:true}});
  }
  let data;try{data=await res.json();}catch{if(!res.ok)throw aiFailure(config,res.status);throw Error('KI lieferte keine gültige API-Antwort.');}
  if(!res.ok)throw aiFailure(config,res.status,data);
  let text,usage;
  if(s.provider==='anthropic'){if(data.stop_reason!=='end_turn')throw Error('KI-Antwort unvollständig oder abgelehnt. Keine Rezeptdaten übernommen.');text=data.content?.filter(c=>c.type==='text').map(c=>c.text).join('');usage=data.usage;}
  else if(s.provider==='ollama'){if(data.done!==true||data.done_reason!=='stop')throw Error('KI-Antwort unvollständig oder abgelehnt. Keine Rezeptdaten übernommen.');text=data.message?.content;usage={input_tokens:data.prompt_eval_count,output_tokens:data.eval_count};}
  else{const choice=data.choices?.[0];if(choice?.finish_reason!=='stop'||choice.message?.refusal)throw Error('KI-Antwort unvollständig oder abgelehnt. Keine Rezeptdaten übernommen.');text=choice.message?.content;usage=data.usage;}
  if(typeof text!=='string')throw Error('KI lieferte keinen Rezepttext.');
  return {text:text.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i,'$1'),usage:usage||null,provider:s.provider,model:s.model};
}
