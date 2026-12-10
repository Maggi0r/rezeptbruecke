import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {aiSettings,aiReady,updateAI,publicAI,aiFailure,aiSignature,ollamaAddress} from '../src/ai.js';
import {extractRecipe} from '../src/clients.js';
import {Store} from '../src/store.js';
import {Engine} from '../src/engine.js';
import {createApp} from '../src/server.js';
import {login} from './helpers.js';
const jpeg=Buffer.from([255,216,255,1,2,3]);
const recipe=()=>({cover:{page:1,rotation:0},name:'Kartoffeln',description:'',time_text:'30 Minuten',warnings:[],variants:[{servings:2,ingredients:[{food:'Kartoffeln',amount:400,unit:'g',note:''}],steps:[{name:'Garen',instruction:'Kartoffeln garen.'}]}]});
const legacy={aiKey:'old-openai-secret',model:'existing-model',consent:true};
function config(provider){return updateAI(legacy,{aiProvider:provider,aiKey:provider+'-secret',model:'vision-model',consent:true,...(provider==='ollama'?{ollamaUrl:'http://192.168.1.50:11434'}:{})});}
async function fixture(t){const root=await fs.mkdtemp(path.join(os.tmpdir(),'rb-ai-'));const store=new Store(path.join(root,'data'));t.after(async()=>{store.close();await fs.rm(root,{recursive:true,force:true});});const engine=new Engine(store,{scanDir:path.join(root,'scans'),render:async j=>j.files.map(f=>f.stored),extract:async()=>({recipe:recipe()})});await engine.init();return {root,store,engine};}
test('Legacy OpenAI configuration is retained; provider keys and consent are isolated',()=>{
  assert.equal(aiSettings(legacy).provider,'openai');assert.equal(aiSettings(legacy).model,'existing-model');
  let c=updateAI(legacy,{aiProvider:'anthropic',model:'claude-test'});assert.equal(aiSettings(c).aiKey,'');assert.equal(aiReady(c),false);assert.equal(aiSettings(c).consent,false);
  c=updateAI(c,{aiKey:'claude-secret',consent:true});assert.equal(aiReady(c),true);c=updateAI(c,{aiProvider:'gemini',model:'gemini-test',consent:true});assert.equal(aiSettings(c).aiKey,'');assert.equal(aiReady(c),false);
  c=updateAI(c,{aiProvider:'openai',consent:true});assert.equal(aiSettings(c).aiKey,legacy.aiKey);assert.equal(aiSettings(c).model,'existing-model');assert.equal(aiSettings(c,'anthropic').aiKey,'claude-secret');assert.ok(!JSON.stringify(publicAI(c)).includes('secret'));
  const local=config('ollama');assert.equal(aiSettings(local).aiKey,'');assert.equal(aiReady(local),true);assert.throws(()=>updateAI(local,{model:'gemma4:cloud'}),/lokal/);
  for(const url of ['file:///tmp/x','http://name:password@host/','http://host/?key=x','http://host/api/chat'])assert.throws(()=>ollamaAddress(url));assert.throws(()=>updateAI(legacy,{aiProvider:'unknown'}));
});
for(const provider of ['openai','anthropic','gemini','ollama'])test(provider+' sends images only to its own endpoint and validates the recipe',async t=>{
  const {root}=await fixture(t);const image=path.join(root,'scan.jpg');await fs.writeFile(image,jpeg);let requests=0,request;
  const response=provider==='anthropic'?{stop_reason:'end_turn',content:[{type:'text',text:'```json\n'+JSON.stringify(recipe())+'\n```'}],usage:{input_tokens:10,output_tokens:20}}:provider==='ollama'?{done:true,done_reason:'stop',message:{content:JSON.stringify(recipe())},prompt_eval_count:10,eval_count:20}:{choices:[{finish_reason:'stop',message:{content:JSON.stringify(recipe())}}],usage:{total_tokens:30}};
  const result=await extractRecipe(config(provider),[image],async(url,opt)=>{requests++;request={url,...opt,body:JSON.parse(opt.body)};return new Response(JSON.stringify(response));});assert.equal(requests,1);assert.equal(result.provider,provider);assert.equal(result.recipe.variants[0].ingredients[0].amount,400);assert.equal(result.cover.page,1);assert.equal(request.redirect,'error');
  if(provider==='anthropic'){assert.equal(request.url,'https://api.anthropic.com/v1/messages');assert.equal(request.headers.Authorization,'Bearer anthropic-secret');assert.equal(request.headers['anthropic-version'],'2026-10-21');assert.equal(request.body.messages[0].content[0].source.data,jpeg.toString('base64'));}
  else if(provider==='ollama'){assert.equal(request.url,'http://192.168.1.50:11434/api/chat');assert.equal(request.headers.Authorization,undefined);assert.equal(request.body.stream,false);assert.equal(request.body.format,'json');assert.deepEqual(request.body.messages[1].images,[jpeg.toString('base64')]);assert.ok(!JSON.stringify(request).includes('secret'));}
  else{assert.equal(request.url,provider==='openai'?'https://api.openai.com/v1/chat/completions':'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');assert.equal(request.headers.Authorization,'Bearer '+provider+'-secret');assert.equal(request.body.messages[1].content[1].image_url.url,'data:image/jpeg;base64,'+jpeg.toString('base64'));}
});
test('Credit, billing, spend cap, rate limit, access and context errors stay distinct',()=>{
  const cases=[['openai',429,{code:'credit_balance_exhausted'},'credit'],['openai',429,{code:'project_spend_limit_exceeded'},'budget'],['openai',429,{type:'insufficient_quota'},'quota'],['openai',429,{code:'rate_limit_exceeded'},'rate_limit'],['anthropic',400,{message:'Your credit balance is too low to access the API'},'credit'],['anthropic',402,{type:'billing_error'},'billing'],['gemini',429,{status:'RESOURCE_EXHAUSTED'},'rate_limit'],['gemini',402,{message:'Payment required'},'billing'],['openai',403,{code:'model_not_found'},'permission'],['ollama',404,{message:'model not found'},'model'],['openai',400,{message:'maximum context length exceeded'},'request']];
  for(const [provider,status,error,kind] of cases){const e=aiFailure(config(provider),status,{error});assert.equal(e.aiIssue.kind,kind);assert.equal(e.aiIssue.paused,kind!=='request');}
  const error=aiFailure(config('anthropic'),400,{error:{message:'Your credit balance is too low: anthropic-secret old-openai-secret sk-otherkey'}});assert.ok(!error.message.includes('secret'));assert.ok(!error.message.includes('sk-otherkey'));
});
test('Incomplete output is rejected for every provider, never called an empty balance',async()=>{
  for(const provider of ['openai','anthropic','gemini','ollama']){let calls=0;const data=provider==='anthropic'?{stop_reason:'max_tokens'}:provider==='ollama'?{done:true,done_reason:'length'}:{choices:[{finish_reason:'length'}]};await assert.rejects(extractRecipe(config(provider),[],async()=>{calls++;return new Response(JSON.stringify(data));}),e=>/unvollständig/.test(e.message)&&!e.aiIssue);assert.equal(calls,1);}
});
test('Quota response pauses queued recipes persistently, until admin resumes',async t=>{
  const {store,engine,root}=await fixture(t);store.saveConfig(config('openai'));let calls=0;engine.extract=async()=>{calls++;throw aiFailure(store.config(),429,{error:{code:'credit_balance_exhausted'}});};
  const first=(await engine.enqueue([{name:'1.jpg',bytes:jpeg}])).job;const second=(await engine.enqueue([{name:'2.jpg',bytes:Buffer.concat([jpeg,Buffer.from('2')])}])).job;
  await engine.processNext();await engine.processNext();assert.equal(calls,1);assert.equal(engine.get(first.id).status,'error');assert.equal(engine.get(second.id).status,'queued');assert.equal(engine.aiNotice().kind,'credit');assert.equal(engine.aiNotice().signature,undefined);assert.throws(()=>engine.retry(first.id),/pausiert/);
  const restoredStore=new Store(store.dir);try{const restored=new Engine(restoredStore,{scanDir:path.join(root,'scans')});await restored.init();assert.equal(restored.aiNotice().kind,'credit');}finally{restoredStore.close();}
  engine.resumeAI();engine.extract=async()=>({recipe:recipe()});await engine.processNext();assert.equal(engine.get(second.id).status,'review');assert.equal(engine.get(first.id).status,'error');assert.equal(engine.aiNotice(),null);
});
test('Provider changes invalidate old pause; old in-flight error does not pause new provider',async t=>{
  const {store,engine}=await fixture(t);const before=config('openai');store.saveConfig(before);engine.extract=async()=>{store.saveConfig(config('ollama'));throw aiFailure(before,429,{error:{code:'credit_balance_exhausted'}});};await engine.enqueue([{name:'1.jpg',bytes:jpeg}]);await engine.processNext();assert.equal(engine.aiNotice(),null);assert.notEqual(aiSignature(before),aiSignature(store.config()));
});
test('Local inference works without a cloud key and network failure pauses without retry',async t=>{
  const {store,engine}=await fixture(t);store.saveConfig(config('ollama'));await engine.enqueue([{name:'1.jpg',bytes:jpeg}]);await engine.processNext();assert.equal(store.all()[0].status,'review');let calls=0;await assert.rejects(extractRecipe(config('ollama'),[],async()=>{calls++;throw Error('offline');}),e=>e.aiIssue.kind==='connection');assert.equal(calls,1);
});
test('Admin API never exposes provider keys and only admins can resume',async t=>{
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'rb-provider-http-'));const app=await createApp({dataDir:path.join(root,'data'),scanDir:path.join(root,'scans'),password:'long-test-password'});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));t.after(async()=>{await app.close();await fs.rm(root,{recursive:true,force:true});});const base='http://127.0.0.1:'+app.server.address().port,cookie=await login(base);
  const post=(route,data,c=cookie)=>fetch(base+route,{method:'POST',headers:{Cookie:c,'Content-Type':'application/json','X-Rezeptbruecke':'1'},body:JSON.stringify(data)});
  for(const provider of ['openai','anthropic','gemini','ollama']){const res=await post('/api/config',{aiProvider:provider,aiKey:provider+'-secret',model:'vision-model',consent:true,ollamaUrl:'http://192.168.1.50:11434'});assert.equal(res.status,200);}
  const cfg=await(await fetch(base+'/api/config',{headers:{Cookie:cookie}})).json();assert.equal(cfg.aiProvider,'ollama');assert.equal(cfg.aiKey,undefined);assert.equal(cfg.aiProviders,undefined);assert.equal(cfg.aiProfiles.openai.hasAiKey,true);assert.ok(!JSON.stringify(cfg).includes('secret'));
  const stored=app.store.db.prepare("SELECT value FROM settings WHERE key='config'").get().value;assert.ok(!stored.includes('secret'));app.store.saveAiNotice({provider:'ollama',kind:'connection',paused:true,message:'Test',signature:aiSignature(app.store.config())});
  await post('/api/users',{username:'koch',password:'another-long-password'});const userCookie=await login(base,'koch','another-long-password');assert.equal((await post('/api/ai/resume',{},userCookie)).status,403);assert.equal((await post('/api/ai/resume',{})).status,200);assert.equal(app.engine.aiNotice(),null);
});
