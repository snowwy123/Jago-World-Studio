/* SPDX-License-Identifier: MIT · Where imported surfaces belong on a map */
'use strict';
// One rule per surface, whatever the kind of map: water fills water, land lies outside, paths follow roads and stone lines passages. Maps saved earlier keep the way they were drawn until a surface is chosen again.
const surfaceArt=(m,role)=>m.materialSources?.[role]&&world.assets.some(a=>a.id===m.materialSources[role])?`url(#material-${role}-${m.id})`:'';
const surfaceOutdoors=m=>m.kind==='city'||m.kind==='building'&&!m.spaceArchitecture&&!m.objects.some(o=>o.rockMass);
function surfaceFor(o,m){
 if(o.kind==='river')return '';if(o.waterway&&o.kind==='region'||o.waterRegion||o.pond||o.lake||/· water$/.test(o.displayName||''))return 'water';
 if(o.kind==='route'){if(o.wall)return m.kind==='city'?'wall':'';if(o.interiorPassage&&m.kind==='building')return o.floorMaterial||'stone';if(o.deckSurface||o.maritime||o.waterRoute)return '';if(o.timberPier)return 'wood';if(o.breakwater)return 'stone';if(o.road&&!o.yardPath&&!o.travelRoad)return 'path';return '';}
 if(o.cityQuay||o.cityPlaza||o.ruinCourt)return 'stone';if(o.cityWallTower)return 'wall';if(o.cityGarden||o.fieldKind==='pasture'||o.fieldKind==='meadow')return 'land';if(o.hallFloor)return '';if(/ · column$/.test(o.displayName||''))return 'wall';return '';
}
const surfaceObjectBase=objectSVG;objectSVG=function(o,m,exporting=false){
 const art=surfaceObjectBase(o,m,exporting);if(!m.surfaceRules||!art||!o.points?.length||o.customColor)return art;const role=surfaceFor(o,m),fill=role&&surfaceArt(m,role);if(!fill)return art;
 const t=mapTheme(m),line=o.kind==='route',d=o.smooth===false?linePath(o.points,!line):line?linePath(sampleCurve(o.points)):cartoPath(o.points,true),soft=o.opacity??1;
 const cover=line?(role==='path'&&(o.stroke||4)>4?`<path d="${d}" fill="none" stroke="${t.ink}" stroke-opacity=".45" stroke-width="${(o.stroke||4)*.74+1.8}" stroke-linecap="round"/>`:'')+`<path d="${d}" fill="none" stroke="${fill}" stroke-width="${Math.max(1,(o.interiorPassage?(o.stroke||30)-6:(o.stroke||4)*(o.wall?.7:.74)))}" stroke-linejoin="round"${o.interiorPassage?'':' stroke-linecap="round"'}/>`:`<path d="${d}" fill="${fill}" stroke="${t.ink}" stroke-width="${role==='water'?1.4:.8}" stroke-opacity=".6"/>`;
 const at=art.search(/<text|<g[^>]*data-label/);return at>0&&!line?art.slice(0,at)+`<g pointer-events="none" opacity="${soft}">${cover}</g>`+art.slice(at):art+`<g pointer-events="none" opacity="${soft}">${cover}</g>`;
};
// The page behind a town or a building is ground, never sea.
const surfacePageBase=mapSVG;mapSVG=function(m,options={}){let svg=surfacePageBase(m,options);if(!m.surfaceRules||!['city','building'].includes(m.kind)||options.transparent)return svg;const rect=role=>`<rect width="${m.width}" height="${m.height}" fill="url(#material-${role}-${m.id})" pointer-events="none"/>`;svg=svg.replace(rect('water'),'');if(surfaceOutdoors(m)&&surfaceArt(m,'land')){const base=`<rect width="${m.width}" height="${m.height}" fill="${mapTheme(m).land}"/>`,at=svg.indexOf(base);if(at>0)svg=svg.slice(0,at+base.length)+rect('land')+svg.slice(at+base.length);}return svg;};
// Rivers and lakes drawn with the land itself.
const surfaceRiverBase=riverArt;riverArt=function(m,r,attrs=''){const art=surfaceRiverBase(m,r,attrs),fill=m.surfaceRules&&!r.customColor&&surfaceArt(m,'water');return fill?art.replace(`<g stroke="${mapTheme(m).sea}">`,`<g stroke="${fill}">`):art;};
const surfaceMakeBase=makeMap;makeMap=function(...a){const m=surfaceMakeBase(...a);m.surfaceRules=true;return m;};
const surfaceInstallBase=installGeneratedMap;installGeneratedMap=function(m,s){if(!Object.values(m.materialSources||{}).some(Boolean))m.surfaceRules=true;return surfaceInstallBase(m,s);};
document.addEventListener('change',e=>{if(e.target.dataset?.cMaterial&&currentMap())currentMap().surfaceRules=true;},true);
const surfaceKitBase=applyWorldKit;applyWorldKit=function(m,kit,replace=false){surfaceKitBase(m,kit,replace);if(kit)m.surfaceRules=true;};
CLOSER_LOOK.push('surfaceRules','materialOffsetX','materialOffsetY','materialRotation');
Object.assign(window.JagoWorld,{surfaceFor});
