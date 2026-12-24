/* SPDX-License-Identifier: MIT */
'use strict';
// The land of a map is by far its largest part. While its coast, colours and terrain stay the same, the page keeps the land it already
// drew and only replaces what sits around it. Exports and pictures never pass through here.
let landHeld=null,landWanted=null,landSlim=false;
const landArtBase=cartoTerrainArt;cartoTerrainArt=function(m,t,exporting){const art=landArtBase(m,t,exporting);if(!landSlim||exporting||art.length<60000)return art;landWanted={id:m.id,art};return '<g data-land-slot="true"></g>';};
function slimMapSVG(m,opts){landSlim=true;landWanted=null;try{return mapSVG(m,opts);}finally{landSlim=false;}}
function fillLand(stage){
 const slot=stage?.querySelector('[data-land-slot]');if(!slot||!landWanted)return;
 if(landHeld?.art!==landWanted.art){const box=document.createElementNS('http://www.w3.org/2000/svg','svg');box.innerHTML=landWanted.art;landHeld={art:landWanted.art,nodes:[...box.childNodes]};}
 slot.append(...landHeld.nodes);
}
function paintStage(stage){
 if(!stage)return;const markup=slimMapSVG(currentMap()),live=stage.firstElementChild,slot=live?.querySelector(':scope > [data-land-slot]');
 if(!landWanted||!slot||slot.dataset.landId!==landWanted.id||landHeld?.art!==landWanted.art||landHeld.nodes[0]?.parentNode!==slot){stage.innerHTML=markup;fillLand(stage);const now=stage.querySelector('[data-land-slot]');if(now&&landWanted)now.dataset.landId=landWanted.id;return;}
 const box=document.createElement('div');box.innerHTML=markup;const next=box.firstElementChild,hole=next?.querySelector(':scope > [data-land-slot]');if(!hole){stage.innerHTML=markup;fillLand(stage);return;}
 for(const a of [...live.attributes])if(!next.hasAttribute(a.name))live.removeAttribute(a.name);for(const a of next.attributes)if(live.getAttribute(a.name)!==a.value)live.setAttribute(a.name,a.value);
 // Pieces that did not change stay where they are; the land is never lifted out.
 const swap=(old,fresh,before)=>{let i=0;while(i<old.length&&i<fresh.length&&old[i].isEqualNode(fresh[i]))i++;let j=0;while(j<old.length-i&&j<fresh.length-i&&old[old.length-1-j].isEqualNode(fresh[fresh.length-1-j]))j++;const at=j?old[old.length-j]:before;for(const n of old.slice(i,old.length-j))n.remove();for(const n of fresh.slice(i,fresh.length-j))live.insertBefore(n,at);};
 const split=(svg,mark)=>{const all=[...svg.childNodes],k=all.indexOf(mark);return[all.slice(0,k),all.slice(k+1)];},[oldBefore,oldAfter]=split(live,slot),[newBefore,newAfter]=split(next,hole);swap(oldBefore,newBefore,slot);swap(oldAfter,newAfter,null);
}
const landRenderBase=renderMaps;renderMaps=function(){landSlim=true;landWanted=null;try{return landRenderBase();}finally{landSlim=false;}};
const landBindBase=bindMap;bindMap=function(){const stage=$('#mapStage');if(stage?.querySelector('[data-land-slot]:empty')){fillLand(stage);if(landWanted)stage.querySelector('[data-land-slot]').dataset.landId=landWanted.id;}landBindBase();};
Object.assign(window.JagoWorld,{bindMap});
