/* SPDX-License-Identifier: MIT · Names that follow a sound: from your own examples, or from invented sound patterns */
'use strict';
// Invented syllable patterns, not samples of any real language.
const SOUND_PATTERNS={
 open:{name:'Open & airy',on:['','l','m','n','v','r','s','h'],mid:['a','e','i','o','ia','ea','ai'],off:['','','','l','n','r'],size:[2,4]},
 clipped:{name:'Short & hard',on:['k','t','g','d','b','kr','dr','br','gr','st'],mid:['a','o','u','e'],off:['k','g','t','rk','rd','nd','sk','d'],size:[1,2]},
 rolling:{name:'Long & rolling',on:['r','br','m','v','d','l','t','ph','th'],mid:['a','o','u','ae','au','e'],off:['r','n','','m','nd','l',''],size:[3,4]},
 hushed:{name:'Hushed & soft',on:['s','sh','h','f','th','w','y'],mid:['i','e','a','ee','u'],off:['sh','s','','n','f','th',''],size:[2,3]},
 singing:{name:'Sing-song',on:['p','t','k','m','n','l','r','w'],mid:['a','i','u','o','e'],off:['','','','','ng'],size:[2,4]},
 buzzing:{name:'Strange & buzzing',on:['z','x','zh','v','q','ts','kz'],mid:['i','y','u','a','ee'],off:['z','x','k','th','','zz','r'],size:[1,3]}
};
for(const [key,p]of Object.entries(SOUND_PATTERNS))NAME_CULTURES['sound-'+key]={...NAME_CULTURES.common,name:'Sound: '+p.name,pattern:key};
function patternRoots(key,r,count){
 const p=SOUND_PATTERNS[key],pick=a=>a[Math.floor(r()*a.length)],out=new Set();
 for(let i=0;i<count*12&&out.size<count;i++){
  const size=p.size[0]+Math.floor(r()*(p.size[1]-p.size[0]+1));let word='';
  for(let k=0;k<size;k++){let on=pick(p.on);if(!on&&/[aeiouy]$/.test(word))on=pick(p.on.filter(Boolean));word+=on+pick(p.mid)+(k===size-1||r()<.3?pick(p.off):'');}
  word=word.replace(/(.)\1\1+/g,'$1$1');if(word.length>2&&word.length<13&&!/[^aeiouy]{4}/.test(word))out.add(word[0].toUpperCase()+word.slice(1));
 }
 return [...out];
}
// Learns which letters follow which from the examples, and never hands an example back.
function exampleRoots(text,r,count){
 const words=[...new Set(String(text).split(/[\s,;]+/).map(w=>w.toLocaleLowerCase()).filter(w=>/^[\p{L}'’-]{2,30}$/u.test(w)))];if(words.length<4)throw Error('Give at least four example names to learn a sound from.');
 const next=new Map(),known=new Set(words),sizes=words.map(w=>w.length),longest=Math.min(16,Math.max(...sizes)+1),shortest=Math.max(2,Math.min(...sizes));
 for(const w of words){const s='^^'+w+'$';for(let i=2;i<s.length;i++)for(const k of [s.slice(i-2,i),s[i-1]]){if(!next.has(k))next.set(k,[]);next.get(k).push(s[i]);}}
 const out=new Set();
 for(let tries=0;tries<count*60&&out.size<count;tries++){
  let w='^^',ended=false;
  while(w.length<longest+3){const two=next.get(w.slice(-2)),one=next.get(w.at(-1)),pool=two&&(r()<.72||!one)?two:one;if(!pool)break;const c=pool[Math.floor(r()*pool.length)];if(c==='$'){ended=true;break;}w+=c;}
  w=w.slice(2);if(ended&&w.length>=shortest&&w.length<=longest&&!known.has(w)&&!/(.)\1\1/.test(w)&&/\p{L}$/u.test(w))out.add(w.replace(/(^|['’-])(\p{L})/gu,(x,a,b)=>a+b.toLocaleUpperCase()));
 }
 // Close-knit examples join in few ways, so their own vowels are also tried in each other's places.
 const vowels=[...new Set(words.join('').match(/[aeiouy]/g)||[])];
 for(let tries=0;vowels.length>1&&out.size<Math.min(count,24)&&tries<600;tries++){const w=words[Math.floor(r()*words.length)],spots=[...w.matchAll(/[aeiouy]/g)].map(x=>x.index);if(!spots.length)continue;const at=spots[Math.floor(r()*spots.length)],n=w.slice(0,at)+vowels[Math.floor(r()*vowels.length)]+w.slice(at+1);if(!known.has(n))out.add(n.replace(/(^|['’-])(\p{L})/gu,(x,a,b)=>a+b.toLocaleUpperCase()));}
 if(!out.size)throw Error('These examples are too alike to make new names. Add a few more.');return [...out];
}
nameRoots=function({culture,seed,kind,samples}){const r=rng((seed||'names')+'|sound|'+(samples?'':culture)+'|'+kind);if(samples?.trim())return exampleRoots(samples,r,90);const p=NAME_CULTURES[culture]?.pattern;return p?patternRoots(p,r,90):null;};
const soundDialogBase=openNameWorkshop;openNameWorkshop=function(){
 soundDialogBase();const count=$('#workshopNameCount');if(!count||$('#workshopNameSamples'))return;
 count.closest('.fields').insertAdjacentHTML('afterend',`<div class="fields" id="soundFields">${field('Sound like these (optional)',`<textarea id="workshopNameSamples" rows="2" maxlength="2000" placeholder="At least four names, such as your own characters or towns">${esc(workshopNameSettings.samples||'')}</textarea>`,true)}</div>`);
 const m=currentMap();if(m)$('#dialogBody [data-action="workshop-names-generate"]')?.insertAdjacentHTML('afterend',btn('Name the places on '+esc(m.name)+'…','names-for-map'));
};
/* ---------- A whole map at once ---------- */
const MAP_NAME_KINDS={town:'city',capital:'city',port:'city',village:'city',farm:'family',castle:'dungeon',fort:'dungeon',ruin:'dungeon',cave:'dungeon',mountain:'mountain',hill:'mountain',volcano:'mountain',cliff:'mountain',forest:'forest',jungle:'forest',swamp:'forest',temple:'faction',cathedral:'faction',monastery:'faction',manor:'family',landmark:'city',camp:'city',station:'city',planet:'person',moon:'person',star:'person',habitat:'city',shipyard:'city'};
// The generator's own numbers count as having no name yet.
const placeholder=o=>/^(Capital|Settlement|Town|Port|Village|Outpost|Station)( \d+)?$/.test(o.label||'');
function mapPlaces(m,all){return m.objects.filter(o=>o.kind==='symbol'&&Object.hasOwn(MAP_NAME_KINDS,o.symbol)&&!o.ambientEffect&&!o.locked&&!o.entryId&&(all||!o.label||placeholder(o)));}
function nameMapPlaces(m,settings,all){
 const places=mapPlaces(m,all),used=new Set([...world.entries.map(e=>e.name),...m.objects.map(o=>o.label)].filter(Boolean)),pools={};let n=0;
 for(const o of places){
  const kind=MAP_NAME_KINDS[o.symbol];if(!pools[kind]){pools[kind]=[];for(let round=0;round<Math.ceil(places.length/40)+2;round++)pools[kind].push(...generateWorldNames({...settings,kind,count:40,seed:settings.seed+'|map|'+round}).map(x=>x.name));}
  const name=pools[kind].find(x=>!used.has(x));if(!name)continue;used.add(name);const old=o.label;o.label=name;o.displayName=name;n++;
  // Roads are called after the places they join.
  if(old)for(const r of m.objects)if(r.linkFrom===o.id||r.linkTo===o.id)for(const key of ['displayName','label'])if(typeof r[key]==='string')r[key]=r[key].split(' → ').map(x=>x===old?name:x).join(' → ');
 }
 return n;
}
document.addEventListener('click',e=>{
 const a=e.target.closest('[data-action]')?.dataset.action;if(a!=='names-for-map'&&a!=='names-map-apply')return;
 try{
  if(a==='names-for-map'){
   const m=currentMap(),empty=mapPlaces(m,false).length,every=mapPlaces(m,true).length,named=every-empty,settings={...workshopNameSettings};for(const [key,id]of [['culture','Culture'],['seed','Seed'],['starts','Starts'],['ends','Ends'],['prefix','Prefix'],['suffix','Suffix'],['samples','Samples']])settings[key]=$('#workshopName'+id).value;if(settings.samples.trim())exampleRoots(settings.samples,rng('check'),1);workshopNameSettings=settings;
   modal('Name the places on '+m.name,every?`<p>${empty?empty+(empty===1?' place has':' places have')+' no name yet.':'Every place already has a name.'} Places linked to an entry, and locked ones, keep theirs.</p>${named?`<div class="fields"><label class="check"><input id="nameEveryPlace" type="checkbox" ${empty?'':'checked'}>Also rename the ${named} already named</label></div>`:''}`:'<p>This map has no free towns, ruins or other marked places to name.</p>',btn('Back','workshop-names')+(every?btn('Name them','names-map-apply','','accent'):''));
  }else{
   const all=!!$('#nameEveryPlace')?.checked;let n=0;mutate(()=>{n=nameMapPlaces(currentMap(),workshopNameSettings,all);});$('#dialog').close();toast(n?n+(n===1?' place named.':' places named.')+' Undo brings the old names back.':'Nothing to name.');
  }
 }catch(error){toast(error.message);}
});
Object.assign(window.JagoWorld,{openNameWorkshop,generateWorldNames,nameMapPlaces});
