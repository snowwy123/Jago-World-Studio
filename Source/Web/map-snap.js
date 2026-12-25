// SPDX-License-Identifier: MIT
// Furniture sits against the nearest wall, doors and windows sit in it. Holding Ctrl while placing or moving leaves a piece where it is put.
const SNAP_LOOSE=new Set(['rug','table','banquet-table','chart-table','fountain','ritual-circle','reactor','firepit','lantern','candle-cluster','chair']);
const snapWalls=m=>m.gridSettings?.walls!==false;
function wallSpot(m,symbol,size,p){
 const opening=symbol==='door'||symbol==='window',piece=ROOM_PIECES[symbol];if(!opening&&(!piece||SNAP_LOOSE.has(symbol)))return null;
 const s=size/65,half=opening?size*.6:piece[0]*s/2,deep=opening?0:piece[1]*s/2+7,reach=opening?Math.max(14,size*.6):Math.max(12,Math.min(46,piece[1]*s*.45)),up=piece?.[3];let best=null;
 for(const room of roomsOf(m)){const poly=room.points;if(!opening&&!pointInPolygon(p[0],p[1],poly))continue;
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<8)continue;const d=[(b[0]-a[0])/L,(b[1]-a[1])/L];let n=[-d[1],d[0]];const mid=[(a[0]+b[0])/2+n[0]*3,(a[1]+b[1])/2+n[1]*3];if(!pointInPolygon(...mid,poly))n=[-n[0],-n[1]];
   if(up===1&&n[1]<.8)continue;const v=[p[0]-a[0],p[1]-a[1]],along=v[0]*d[0]+v[1]*d[1],off=v[0]*n[0]+v[1]*n[1];if(along<-half||along>L+half||Math.abs(off)>deep+reach)continue;const gap=opening?Math.abs(off):Math.max(0,off-deep);if(gap>reach)continue;
   // Near the end of a wall a piece slides fully into the corner.
   const edge=half+(opening?6:7);let u=clamp(along,0,L);if(L>=edge*2)u=u-edge<reach*.7?edge:L-edge-u<reach*.7?L-edge:u;else if(L<half*1.2&&!opening&&poly.length<9)continue;else u=L/2;
   if(!best||gap<best.gap)best={gap,room,x:a[0]+d[0]*u+n[0]*deep,y:a[1]+d[1]*u+n[1]*deep,rotation:up?0:Math.round(Math.atan2(-n[0],n[1])*180/Math.PI),n,d};}}
 if(!best)return null;
 if(symbol==='door')best.rotation=interiorDoorAngle(best.room.points,[best.x,best.y]);
 if(symbol==='window'){best.rotation=Math.atan2(best.d[1],best.d[0])*180/Math.PI;if(m.objects.some(o=>o.solidWall)){best.x-=best.n[0]*WALL_THICK/2;best.y-=best.n[1]*WALL_THICK/2;}}
 return best;
}
let snapFree=false;
function sitAtWall(m,o,p=[o.x,o.y]){if(snapFree||!snapWalls(m)||o.kind!=='symbol'||m.kind!=='building'&&!roomsOf(m).length)return false;const at=wallSpot(m,o.symbol,o.size,p);if(!at)return false;o.x=at.x;o.y=at.y;o.rotation=at.rotation;return true;}
const snapAddBase=addMapObject;addMapObject=function(kind,p){
 const o=snapAddBase(kind,p);if(kind!=='symbol'||o.kind!=='symbol')return o;const m=currentMap();o.size=mapTool==='symbol'?brushSize:o.size;if(sitAtWall(m,o,p)&&!o.groupId)settleIntoRooms(m,[o]);return o;
};
const snapGhostBase=stampGhost;stampGhost=function(stage,e){
 snapGhostBase(stage,e);const g=stage.querySelector('[data-stamp-ghost]');if(!g||snapFree)return;const m=currentMap(),p=snapMapPoint(mapPoint(e),m);if(!snapWalls(m))return;const at=wallSpot(m,mapSymbol,ghostSize(),p);if(!at)return;
 g.setAttribute('transform',`translate(${at.x} ${at.y}) rotate(${at.rotation}) translate(${-p[0]} ${-p[1]})`);g.dataset.wall='true';
};
const snapBindBase=bindMap;bindMap=function(){
 snapBindBase();const stage=$('#mapStage');if(!stage||mapInteractionMode!=='edit')return;const down=stage.onpointerdown,move=stage.onpointermove;
 stage.onpointerdown=e=>{snapFree=e.ctrlKey||e.metaKey;down?.(e);};
 stage.onpointermove=e=>{snapFree=e.ctrlKey||e.metaKey;move?.(e);const d=cartoPointer;if(d?.mode!=='move'||!d.recorded||d.objects.length!==1)return;const m=currentMap(),o=d.objects[0];if(o.kind!=='symbol'||o.passageId)return;const p=mapPoint(e),free=[d.bases[0].x+p[0]-d.start[0],d.bases[0].y+p[1]-d.start[1]];o.rotation=d.bases[0].rotation;sitAtWall(m,o,free);};
};
// The switch sits beside grid snapping, and only where a map has rooms.
const snapViewBase=enhanceMapView;enhanceMapView=function(){snapViewBase();const grid=$('#nGridSnap')?.closest('label'),m=currentMap();if(!grid||$('#nWallSnap')||!roomsOf(m).length)return;grid.insertAdjacentHTML('afterend',`<label class="check"><input id="nWallSnap" type="checkbox" ${snapWalls(m)?'checked':''}>Furniture sits against walls</label><p class="map-tip">Hold Ctrl to place a piece freely.</p>`);};
document.addEventListener('change',e=>{if(e.target.id==='nWallSnap')mutate(()=>{currentMap().gridSettings.walls=e.target.checked;});});
Object.assign(window.JagoWorld,{wallSpot,addMapObject,bindMap,enhanceMapView});
