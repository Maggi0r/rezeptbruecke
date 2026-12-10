let scannerRequestPending=false;
async function scannerAct(button,fn){
  if(scannerRequestPending)return;
  scannerRequestPending=true;renderScanner(scannerState);
  try{await fn();}catch(e){scannerState={...scannerState,error:e.message};toast(e.message);}
  finally{scannerRequestPending=false;renderScanner(scannerState);}
}
let scannerReady=false,scannerState={busy:false,pages:[],error:''},scannerPageKey='';
let deferredCard='';
const flatbed=()=>/flatbed|flachbett/i.test($('#scannerSource').value);
function renderCard(state){
  const pending=!!state.card,dialog=$('#turnCardDialog');
  $('#cardMode').disabled=state.busy||pending||!flatbed();
  const guided=flatbed()&&$('#cardMode').checked;
  if(guided)$('#scannerCount').value=1;
  $('#scannerCount').disabled=state.busy||guided||pending;
  $('#captureScan').disabled=state.busy||pending||!scannerReady||state.pages.length>=(guided?7:8);
  $('#captureScan').textContent=guided?'Rezeptkarte scannen':'Seite(n) scannen';
  $('#finishScan').disabled=state.busy||pending||!state.pages.length;
  $('#resumeCard').hidden=!pending;$('#resumeCard').disabled=state.busy;
  $('#scanOtherSide').disabled=state.busy||!scannerReady||!flatbed();
  $('#skipCard').disabled=state.busy;
  $('#turnCardMessage').textContent=state.busy?'Scanner arbeitet …':state.error||(!scannerReady?'Zum Fortsetzen zunächst den Scanner suchen und auswählen.':!flatbed()?'Zum Fortsetzen bitte die Papierquelle Flachbett auswählen.':'');
  if(pending&&!state.busy&&!$('#scanner').hidden&&deferredCard!==state.card.firstPage&&!dialog.open)dialog.showModal();
  if((!pending||state.busy)&&dialog.open)dialog.close();
}
function scannerChoices(selector,values,preferred){const select=$(selector);select.replaceChildren();if(!values.length){const option=node('option','Gerätestandard');option.value='';select.append(option);}for(const value of values){const option=node('option',String(value));option.value=value;select.append(option);}if(values.includes(preferred))select.value=preferred;}
function renderScanner(state){scannerState=state;state={...state,busy:state.busy||scannerRequestPending};$('#captureScan').disabled=state.busy||!scannerReady||state.pages.length>=8;$('#cancelScan').disabled=!scannerState.busy||scannerRequestPending;$('#finishScan').disabled=state.busy||!state.pages.length;$('#findScanners').disabled=state.busy;for(const id of ['scannerDevice','scannerSource','scannerMode','scannerResolution','scannerCount'])$('#'+id).disabled=state.busy;
  $('#scannerMessage').textContent=state.busy?'Scanner arbeitet. Bitte warten; ein Scan kann bis zu drei Minuten dauern.':state.error||(state.card?'Erste Kartenseite gespeichert. Bitte Karte wenden und die andere Seite scannen.':`${state.pages.length} Seite(n) im Entwurf. ${scannerReady?'Bereit zum Scannen.':'Scanner suchen und auswählen.'}`);
  renderCard(state);
  const key=JSON.stringify([state.pages,state.busy]);if(key===scannerPageKey)return;scannerPageKey=key;$('#scannerPages').replaceChildren();state.pages.forEach((name,index)=>{const card=node('div',undefined,'scanner-page'),img=node('img');img.src='/api/scanner/page?index='+index+'&v='+encodeURIComponent(name);img.alt='Gescannte Seite '+(index+1);const remove=button('Seite entfernen',async()=>renderScanner(await api('/api/scanner/remove',{index})));remove.disabled=state.busy;card.append(node('strong','Seite '+(index+1)),img,remove);$('#scannerPages').append(card);});
}
async function loadScannerOptions(preferred={}){scannerReady=false;renderScanner(scannerState);const device=$('#scannerDevice').value;if(!device)return;const options=await api('/api/scanner/options',{device});scannerChoices('#scannerSource',options.sources,preferred.source??options.sources.find(s=>/flatbed/i.test(s)));scannerChoices('#scannerMode',options.modes,preferred.mode??'Color');scannerChoices('#scannerResolution',options.resolutions,preferred.resolution??300);scannerReady=true;renderScanner(await api('/api/scanner/state'));}
async function findScanners(){
  const select=$('#scannerDevice'),previous=select.value,previousName=select.selectedOptions[0]?.textContent;
  const preferred=previous?{source:$('#scannerSource').value,mode:$('#scannerMode').value,resolution:Number($('#scannerResolution').value)}:{};
  scannerReady=false;
  const devices=await api('/api/scanner/discover',{});
  select.replaceChildren();
  if(!devices.length){const empty=node('option','Kein Scanner gefunden');empty.value='';select.append(empty);renderScanner({...await api('/api/scanner/state'),error:'Kein Scanner gefunden. Gerät und Netzwerkverbindung prüfen.'});return;}
  for(const device of devices){const option=node('option',device.name);option.value=device.id;select.append(option);}
  const same=devices.find(d=>d.id===previous)||devices.find(d=>d.name===previousName);
  if(previous&&!same){const empty=node('option','Bisherigen Scanner nicht gefunden – bitte Gerät auswählen');empty.value='';select.prepend(empty);select.value='';throw Error('Der bisherige Scanner ist nicht erreichbar. Bitte Gerät prüfen oder einen Scanner auswählen.');}
  if(same)select.value=same.id;
  await loadScannerOptions(preferred);
}
$('#findScanners').onclick=()=>scannerAct($('#findScanners'),findScanners);
document.addEventListener('viewchange',e=>{if(e.detail==='scanner'&&!scannerState.busy)scannerAct($('#findScanners'),findScanners);});
$('#scannerDevice').onchange=()=>scannerAct($('#scannerDevice'),loadScannerOptions);
function captureSettings(cardSide=''){return {device:$('#scannerDevice').value,source:$('#scannerSource').value,mode:$('#scannerMode').value,resolution:$('#scannerResolution').value?Number($('#scannerResolution').value):'',count:cardSide?1:Number($('#scannerCount').value),cardSide,cardId:scannerState.card?.firstPage||''};}
$('#captureScan').onclick=()=>scannerAct($('#captureScan'),async()=>{deferredCard='';renderScanner(await api('/api/scanner/capture',captureSettings(flatbed()&&$('#cardMode').checked?'first':'')));});
$('#cardMode').onchange=()=>renderScanner(scannerState);
$('#scannerSource').onchange=()=>renderScanner(scannerState);
$('#scanOtherSide').onclick=()=>scannerAct($('#scanOtherSide'),async()=>{deferredCard='';renderScanner(await api('/api/scanner/capture',captureSettings('second')));});
function deferCard(){deferredCard=scannerState.card?.firstPage||'';$('#turnCardDialog').close();}
$('#turnCardLater').onclick=deferCard;
$('#turnCardDialog').addEventListener('cancel',e=>{e.preventDefault();deferCard();});
$('#resumeCard').onclick=()=>{deferredCard='';renderScanner(scannerState);};
$('#skipCard').onclick=()=>scannerAct($('#skipCard'),async()=>renderScanner(await api('/api/scanner/card-skip',{cardId:scannerState.card?.firstPage})));
$('#cancelScan').onclick=()=>scannerAct($('#cancelScan'),async()=>renderScanner(await api('/api/scanner/cancel',{})));
$('#finishScan').onclick=()=>scannerAct($('#finishScan'),async()=>{if(dirty&&!confirm('Ungespeicherte Rezeptänderungen verwerfen?'))return;const result=await api('/api/scanner/finish',{});renderScanner(await api('/api/scanner/state'));view('work');await refresh();await loadJob(result.id,false);toast(result.duplicate?'Dieser Scan ist bereits vorhanden.':'Scanseiten zur Erkennung übernommen.');});
for(const id of ['scannerSource','scannerMode','scannerResolution'])scannerChoices('#'+id,[]);
api('/api/scanner/state').then(renderScanner).catch(e=>{$('#scannerMessage').textContent=e.message;});
setInterval(()=>{if(!$('#scanner').hidden&&!scannerRequestPending)api('/api/scanner/state').then(state=>{if(!scannerRequestPending)renderScanner(state);}).catch(e=>{$('#scannerMessage').textContent=e.message;});},2000);
