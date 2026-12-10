import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

// Exercise the shipped scanner event handlers with a small DOM and scanner API double.
const appSource=await fs.readFile(new URL('../public/app.js',import.meta.url),'utf8');
const viewSource=appSource.split('\n').find(line=>line.startsWith('function view('));
const source=await fs.readFile(new URL('../public/scanner.js',import.meta.url),'utf8');
async function setup(){
  class Element {
    constructor(tag='div',text=''){this.tag=tag;this.textContent=text;this.children=[];this.value='';this.hidden=false;this.checked=false;this.disabled=false;this.open=false;}
    append(...items){this.children.push(...items);if(this.tag==='select'&&this.children.length===items.length)this.value=items[0]?.value??'';}
    prepend(item){this.children.unshift(item);}
    replaceChildren(){this.children=[];this.value='';}
    get selectedOptions(){return this.children.filter(c=>c.value===this.value);}
    addEventListener(){}
    showModal(){this.open=true;}
    close(){this.open=false;}
  }
  const elements=new Map(),selects=['scannerDevice','scannerSource','scannerMode','scannerResolution'];
  const $=s=>{if(!elements.has(s))elements.set(s,new Element(selects.includes(s.slice(1))?'select':'div'));return elements.get(s);};
  $('#scanner').id='scanner';$('#scanner').hidden=true;$('#scannerCount').value=1;
  const listeners={},calls=[],messages=[];let state={busy:false,pages:[],error:'',card:null},available=[{id:'airscan:e0:Brother',name:'Brother'}],ready=false,sequence=0,hold;
  const api=async(url,data)=>{
    const route=url.split('/').pop();calls.push({route,data});
    if(route==='state')return structuredClone(state);
    if(route==='discover'){if(hold)await hold;return available;}
    if(route==='options'){assert.ok(available.some(d=>d.id===data.device));ready=true;return {sources:['Flatbed','ADF'],modes:['Color','Gray'],resolutions:[150,300]};}
    if(route==='capture'){assert.equal(ready,true,'device options must be revalidated');state={...state,pages:['page-'+(++sequence)+'.jpg']};return structuredClone(state);}
    if(route==='cancel'){state={...state,busy:false,error:'Scan abgebrochen.'};return structuredClone(state);}
    if(route==='finish'){state={...state,pages:[]};ready=false;return {id:String(sequence),duplicate:false};}
    throw Error('Unexpected API '+url);
  };
  const ctx=vm.createContext({$,api,node:(tag,text)=>new Element(tag,text),button:(text,fn)=>{const b=new Element('button',text);b.onclick=fn;return b;},signedIn:{role:'admin'},CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail;}},document:{addEventListener:(name,fn)=>listeners[name]=fn,dispatchEvent:event=>listeners[event.type]?.(event),querySelectorAll:selector=>selector==='.view'?[$('#scanner')]:[]},toast:s=>messages.push(s),dirty:false,confirm:()=>true,view:name=>{$('#scanner').hidden=name!=='scanner';return listeners.viewchange?.({detail:name});},refresh:async()=>{},loadJob:async()=>{},setInterval:()=>{}});
  vm.runInContext(viewSource,ctx);vm.runInContext(source,ctx);await new Promise(r=>setImmediate(r));
  const settle=()=>new Promise(r=>setImmediate(r));
  return {$,calls,messages,setState:value=>{state=value;ctx.nextState=value;vm.runInContext('renderScanner(nextState)',ctx);},enter:async()=>{ctx.view('scanner');await settle();},leave:()=>ctx.view('work'),settle,setDevices:d=>available=d,holdDiscovery:p=>hold=p};
}

test('Returning after finish revalidates the selected scanner and scans the next recipe',async()=>{
  const ui=await setup();await ui.enter();assert.equal(ui.$('#captureScan').disabled,false);
  ui.$('#scannerMode').value='Gray';ui.$('#scannerResolution').value='150';
  await ui.$('#captureScan').onclick();await ui.$('#finishScan').onclick();assert.equal(ui.$('#scanner').hidden,true);
  await ui.enter();assert.equal(ui.$('#scannerDevice').value,'airscan:e0:Brother');assert.equal(ui.$('#scannerMode').value,'Gray');assert.equal(Number(ui.$('#scannerResolution').value),150);
  await ui.$('#captureScan').onclick();assert.equal(ui.calls.filter(c=>c.route==='capture').length,2);assert.equal(ui.calls.filter(c=>c.route==='discover').length,2);assert.deepEqual(ui.messages.filter(m=>m!=='Scanseiten zur Erkennung übernommen.'),[]);
});
test('Returning refreshes a changed discovery ID without selecting a different scanner',async()=>{
  const ui=await setup();await ui.enter();ui.leave();ui.setDevices([{id:'airscan:e0:Other',name:'Other'},{id:'airscan:e1:Brother',name:'Brother'}]);await ui.enter();assert.equal(ui.$('#scannerDevice').value,'airscan:e1:Brother');await ui.$('#captureScan').onclick();assert.equal(ui.calls.at(-1).data.device,'airscan:e1:Brother');
});
test('Unavailable selected scanner is reported instead of silently scanning on another device',async()=>{
  const ui=await setup();await ui.enter();ui.leave();ui.setDevices([{id:'airscan:e0:Other',name:'Other'}]);await ui.enter();assert.equal(ui.$('#captureScan').disabled,true);assert.equal(ui.$('#scannerDevice').value,'');assert.match(ui.messages.at(-1),/nicht erreichbar/);
});
test('Discovery locks capture and prevents overlapping discovery, then releases controls',async()=>{
  const ui=await setup();await ui.enter();ui.leave();let release;ui.holdDiscovery(new Promise(r=>release=r));await ui.enter();assert.equal(ui.$('#captureScan').disabled,true);await ui.$('#findScanners').onclick();assert.equal(ui.calls.filter(c=>c.route==='discover').length,2);release();await ui.settle();assert.equal(ui.$('#captureScan').disabled,false);
});
test('No scanner found leaves capture disabled and reports a useful message',async()=>{
  const ui=await setup();ui.setDevices([]);await ui.enter();assert.equal(ui.$('#captureScan').disabled,true);assert.match(ui.$('#scannerMessage').textContent,/Kein Scanner gefunden/);
});

test('Returning during an active scan does not rediscover and cancellation remains available',async()=>{
  const ui=await setup();await ui.enter();ui.setState({busy:true,pages:[],error:'',card:null});ui.leave();await ui.enter();assert.equal(ui.calls.filter(c=>c.route==='discover').length,1);assert.equal(ui.$('#cancelScan').disabled,false);await ui.$('#cancelScan').onclick();assert.equal(ui.calls.at(-1).route,'cancel');assert.equal(ui.$('#captureScan').disabled,false);
});
