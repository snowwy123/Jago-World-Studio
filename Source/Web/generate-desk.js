/* SPDX-License-Identifier: MIT */
'use strict';
// The generator opens on what matters: a starter to pick, a live picture of the result, and where it goes.
// Every older control is still here, under All settings.
Object.assign(JAGO_GENERATION_PRESETS,{
 worldmap:{name:'World · continents & seas',kind:'world','xgen-settlements':8},
 regionmap:{name:'Region · one stretch of coast',kind:'region','xgen-settlements':8}
});
const GENERATE_GROUPS={
 'World & land':{worldmap:'World',regionmap:'Region',islands:'Trading islands',countryside:'Countryside',valleyland:'Valley',forest:'Forest'},
 Towns:{harbour:'Harbour town',valley:'River town',terraces:'Terraced city',fortified:'Walled city',village:'Open village'},
 Buildings:{guild:'Guild house',forge:'Forge',temple:'Temple'},
 'Adventure sites':{dungeon:'Dungeon',ruins:'Ruined keep',encampment:'Monster camp',fortifiedsite:'Castle grounds'},
 Space:{galaxy:'Galaxy',system:'Solar system',ringstation:'Ring station',researchstation:'Research station',relaystation:'Relay station',freighter:'Freighter',cruiser:'Cruiser'},
 Blank:{blankland:'Empty land',blankocean:'Empty ocean',blankspace:'Empty space',blankinterior:'Empty interior'}
};
let generateGroup='World & land',generateAuto=true,generateTimer=0,generateRun=0;
const generateGroupFor=m=>({city:'Towns',building:'Buildings',space:'Space'})[m.kind]||'World & land';
function generateCards(){
 const host=$('#gdCards'),q=($('#fullStarterSearch')?.value||'').trim().toLowerCase(),chosen=$('#jagoGenerationPreset')?.value,mine=q?Object.assign({},...Object.values(GENERATE_GROUPS)):GENERATE_GROUPS[generateGroup];if(!host)return;
 const shown=Object.entries(mine).filter(([k,n])=>JAGO_GENERATION_PRESETS[k]&&(!q||(n+' '+JAGO_GENERATION_PRESETS[k].name).toLowerCase().includes(q)));
 host.innerHTML=shown.map(([k,n])=>`<button type="button" class="gd-card" data-starter="${k}" aria-pressed="${k===chosen}">${STARTER_THUMBS[k]?`<img alt="" src="${STARTER_THUMBS[k]}">`:'<span class="gd-blank"></span>'}<span>${esc(n)}</span></button>`).join('')||'<p class="map-tip">No starter matches that.</p>';
 for(const b of document.querySelectorAll('#gdTabs button'))b.setAttribute('aria-pressed',String(!q&&b.dataset.group===generateGroup));
}
function generatePicture(wait=260){
 clearTimeout(generateTimer);const status=$('#gdStatus');if(!status)return;
 if(!generateAuto){status.textContent='Settings changed.';$('#gdShow').hidden=false;return;}
 const run=++generateRun;status.textContent='Drawing…';generateTimer=setTimeout(()=>drawGeneratePicture(run),wait);
}
function drawGeneratePicture(run=++generateRun){
 const host=$('#gdPicture');if(!host||!$('#dialog').open)return;const started=performance.now();
 try{const m=previewGeneration();if(run!==generateRun)return;host.innerHTML=mapSVG(m,{exporting:true});const svg=host.querySelector('svg');if(svg){svg.removeAttribute('width');svg.removeAttribute('height');svg.setAttribute('preserveAspectRatio','xMidYMid meet');svg.setAttribute('role','img');svg.setAttribute('aria-label','Preview of the generated map');}
  const took=performance.now()-started;generateAuto=took<2500;$('#gdShow').hidden=generateAuto;$('#gdStatus').textContent=`${m.objects.length} editable pieces. Your project has not changed.`;
 }catch(error){host.innerHTML='';$('#gdStatus').textContent=error.message;}
}
function generateButtonText(){const b=$('#dialog [data-action="n-generate"]'),fresh=$('#mhGenerateTarget')?.value==='new';if(b)b.textContent=fresh?'Make this map':'Replace this map';if($('#gdDestinationNote'))$('#gdDestinationNote').textContent=fresh?'Your current map stays as it is.':'Generated land and details are redrawn. Anything you added by hand stays, and Undo brings the old map back.';}
// A guild house does not belong on top of a coastline: a starter of another kind offers itself as a new map,
// unless the person has already said where it should go.
let generateChose=false;
function suggestDestination(key){
 const target=$('#mhGenerateTarget'),p=JAGO_GENERATION_PRESETS[key],m=currentMap();if(!target||!p||generateChose||!$('#gdCards'))return;
 const family=k=>['space','system'].includes(k)?'space':['world','region'].includes(k)?'land':k,other=family(p.kind)!==family(m.kind)&&m.objects.length>0,want=other?'new':'current',name=$('#mhNewName'),short=Object.assign({},...Object.values(GENERATE_GROUPS))[key]||p.name;
 if(name&&(!name.value||name.value==='New map'||name.dataset.suggested===name.value)){const taken=new Set(world.maps.map(x=>x.name));let n=short,i=2;while(taken.has(n))n=short+' '+i++;name.value=n;name.dataset.suggested=n;}
 if(target.value!==want){target.value=want;target.dispatchEvent(new Event('change',{bubbles:true}));}
}
const generatePresetBase=applyCompleteGenerationPreset;applyCompleteGenerationPreset=function(key){const keep=['mhGenerateTarget','mhNewName','mhNewParent'].map(id=>[id,document.getElementById(id)?.value]);generatePresetBase(key);for(const [id,value] of keep){const e=document.getElementById(id);if(e&&value!==undefined)e.value=value;}suggestDestination(key);};
const generateDeskBase=generationDialogSmart;generationDialogSmart=function(...args){
 generateDeskBase(...args);const body=$('#dialogBody'),head=body?.querySelector('.dialog-head'),foot=body?.querySelector('.dialog-foot'),preset=$('#jagoGenerationPreset');if(!head||!preset||$('#gdCards'))return;
 generateAuto=true;generateChose=false;generateGroup=generateGroupFor(currentMap());$('#dialog').classList.add('generate-dialog');$('#dialog').addEventListener('close',()=>{$('#dialog').classList.remove('generate-dialog');clearTimeout(generateTimer);generateRun++;},{once:true});
 for(const [k,p]of Object.entries(JAGO_GENERATION_PRESETS))if(p.hidden)preset.querySelector(`option[value="${k}"]`)?.remove();
 const rest=[...body.children].filter(e=>e!==head&&e!==foot),desk=document.createElement('div'),all=document.createElement('details');desk.className='gd-desk';all.className='gd-all';all.innerHTML='<summary>All settings</summary>';all.append(...rest);
 desk.innerHTML=`<div class="gd-pick"><div id="gdTabs" class="gd-tabs" role="group" aria-label="Kinds of map">${Object.keys(GENERATE_GROUPS).map(g=>`<button type="button" data-group="${esc(g)}">${esc(g)}</button>`).join('')}</div><div id="gdFind"></div><div id="gdCards" class="gd-cards"></div></div><div class="gd-result"><div id="gdPicture" class="gd-picture"></div><div class="gd-line"><span id="gdStatus" role="status"></span><button type="button" id="gdShow" hidden>Show preview</button><button type="button" id="gdAnother">Another version</button></div><div id="gdChoices" class="gd-choices"></div><label class="check"><input id="newMapNames" type="checkbox" checked>Name the places</label><p id="gdDestinationNote" class="map-tip"></p></div>`;
 head.after(desk,all);
 const take=(id,to)=>{const e=$('#'+id)?.closest('label');if(e)$(to).append(e);return e;};take('fullStarterSearch','#gdFind');take('xgenSeed','#gdChoices');const where=take('mhGenerateTarget','#gdChoices');if($('#mhNewFields'))$('#gdChoices').append($('#mhNewFields'));$('#mhGenerateWarning')?.classList.add('gd-covered');
 if(where?.firstChild?.nodeType===3)where.firstChild.textContent='Put it in ';
 $('#dialog [data-action="x-gen-random"]')?.remove();$('#dialog [data-action="full-generation-preview"]')?.remove();$('#fullGenerationSummary')?.setAttribute('hidden','');
 generateCards();generateButtonText();generatePicture(60);
};
document.addEventListener('click',e=>{
 const tab=e.target.closest('#gdTabs button'),card=e.target.closest('.gd-card');
 if(tab){generateGroup=tab.dataset.group;if($('#fullStarterSearch'))$('#fullStarterSearch').value='';generateCards();}
 if(card){const select=$('#jagoGenerationPreset');select.value=card.dataset.starter;select.dispatchEvent(new Event('change',{bubbles:true}));for(const b of document.querySelectorAll('.gd-card'))b.setAttribute('aria-pressed',String(b===card));generatePicture(30);}
 if(e.target.id==='gdAnother'){$('#xgenSeed').value='map-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36);generatePicture(30);}
 if(e.target.id==='gdShow'){$('#gdStatus').textContent='Drawing…';setTimeout(drawGeneratePicture,30);}
});
document.addEventListener('input',e=>{if(!$('#gdCards')||!e.target.closest('#dialogBody'))return;if(e.target.id==='fullStarterSearch')generateCards();else if(!['mhNewName','personalPresetName'].includes(e.target.id)&&e.target.id!=='mhNewParent')generatePicture();});
document.addEventListener('change',e=>{if(!$('#gdCards')||!e.target.closest('#dialogBody'))return;if(e.target.id==='mhGenerateTarget'){if(e.isTrusted)generateChose=true;setTimeout(generateButtonText);if(e.isTrusted)generatePicture();}else if(!['fullStarterSearch','mhNewName','mhNewParent'].includes(e.target.id))generatePicture();});
Object.assign(window.JagoWorld,{generationDialogSmart});
