import fs from 'node:fs/promises';
import path from 'node:path';
import {validateRecipe} from './recipe.js';
import {requestAI,redactAI} from './ai.js';
import {mime,coverSelection} from './media.js';
export async function extractRecipe(config,imagePaths,fetcher=fetch){
  const response=await requestAI(config,imagePaths,fetcher);
  let recipe;try{recipe=JSON.parse(response.text);}catch{throw Error('KI lieferte kein gültiges JSON.');}if(recipe.error)throw Error(redactAI(recipe.error,config));let cover;try{cover=recipe.cover==null?null:coverSelection(recipe.cover,imagePaths.length);}catch{recipe.warnings=Array.isArray(recipe.warnings)?recipe.warnings:[];recipe.warnings.push('Deckblatt-Ausrichtung nicht sicher erkannt. Bitte Deckblatt manuell auswählen und drehen.');}delete recipe.cover;
  if(recipe.variants?.length===1&&recipe.variants[0].servings==null)recipe.variants[0].servings=null;
  recipe.kind??=recipe.variants?.length>1?'card':'classic';
  recipe.yieldUnit??='Portionen';
  return {recipe:validateRecipe(recipe),cover,usage:response.usage||null,provider:response.provider,model:response.model};
}
export function validateTandoorUrl(raw){let u;try{u=new URL(raw);}catch{throw Error('Tandoor-Adresse ist ungültig.');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash)throw Error('Tandoor-Adresse muss eine HTTP(S)-Basisadresse ohne Zugangsdaten sein.');return u.href.replace(/\/$/,'');}
export class Tandoor{
  constructor(config,fetcher=fetch){this.base=validateTandoorUrl(config.tandoorUrl);this.token=config.tandoorToken;this.fetcher=fetcher;if(!this.token)throw Error('Tandoor-API-Schlüssel fehlt.');}
  async request(route,{method='GET',body}={}){const headers={Authorization:`Bearer ${this.token}`};if(body&&!(body instanceof FormData))headers['Content-Type']='application/json';const res=await this.fetcher(this.base+'/api/'+route,{method,headers,redirect:'error',body:body instanceof FormData?body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(90000)});if(!res.ok){const e=Error(`Tandoor: HTTP ${res.status}. Adresse, API-Schlüssel und Berechtigungen prüfen.`);e.definite=[400,401,403,404,405,413,415,422,429].includes(res.status);e.status=res.status;throw e;}return await res.json();}
  async check(){const data=await this.request('recipe/?page_size=1');if(!Array.isArray(data)&&!Array.isArray(data.results))throw Error('Antwort ist keine Tandoor-Rezeptliste. Basisadresse prüfen.');return true;}
  async create(payload){const result=await this.request('recipe/',{method:'POST',body:payload});if(!Number.isInteger(result.id)||result.id<1)throw Error('Tandoor-Antwort enthält keine Rezept-ID. Importstatus unklar.');return result;}
  async image(id,file){const form=new FormData();form.append('image',new Blob([await fs.readFile(file)],{type:mime(path.extname(file))}),'rezept'+path.extname(file));return this.request(`recipe/${id}/image/`,{method:'PUT',body:form});}
  async get(id){return this.request(`recipe/${id}/`);}
  link(id){return this.base+'/recipe/'+id;}
}
