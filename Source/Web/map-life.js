/* SPDX-License-Identifier: MIT */
'use strict';
// A map that moves by itself. The map is read once for its water, roads, chimneys and lamps; every movement is a whole number of
// turns per loop, so the last frame always runs into the first. Nothing is added to the map's own artwork.
const LIFE_PARTS={
 waves:['Waves','Small crests drifting on open water'],
 currents:['River currents','Light running downstream'],
 travel:['Travellers','Ships on sea lanes, boats on rivers, carts on roads'],
 clouds:['Cloud shadows','Soft shade crossing the land'],
 birds:['Birds','A flock passing now and then'],
 smoke:['Chimney smoke','From homes, inns and forges'],
 lights:['Lamps & fires','Windows, torches and hearths; brightest at night'],
 stars:['Stars & engines','Twinkling sky, engine glow and signal lamps']
};
function lifeFits(m){const k=m.kind,space=m.spaceArchitecture||['space','system'].includes(k);if(space)return ['stars'];if(k==='building')return m.objects.some(o=>o.rockMass)?['lights']:['lights','clouds'];if(k==='city')return ['waves','currents','travel','clouds','birds','smoke','lights'];return ['waves','currents','travel','clouds','birds','lights'];}
const lifeOn=(m,k)=>!!m.life?.on&&m.life[k]!==false&&lifeFits(m).includes(k);
const lifeCache=new Map(),lifeAmount=m=>clamp(m.life?.amount??50,5,100)/50;
const lifeNight=(m,time)=>{if(m.dayCycle?.enabled)return (1-Math.cos(cyclePhase(time,m.loop.seconds,m.dayCycle)*Math.PI*2))/2*clamp(m.dayCycle.nightStrength/45,.4,1);if(m.lighting?.kind==='night')return clamp(m.lighting.strength/45,.4,1);return 0;};
function lineOf(points){const at=[0];for(let i=1;i<points.length;i++)at.push(at[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));return{points,at,length:at.at(-1)};}
function alongLine(line,d){d=clamp(d,0,line.length);let lo=1,hi=line.at.length-1;while(lo<hi){const k=lo+hi>>1;if(line.at[k]<d)lo=k+1;else hi=k;}const a=line.points[lo-1],b=line.points[lo],u=(d-line.at[lo-1])/((line.at[lo]-line.at[lo-1])||1);return{x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,dx:b[0]-a[0],dy:b[1]-a[1]};}
// What there is to move. Kept until the map's artwork changes.
function lifeScene(m){
 const real=world.maps.find(x=>x.id===m.id)||m,key=[m.objects.length,m.width,m.height,m.life?.amount,m.life?.seed,m.loop.seconds,(m.terrain?.riverNetwork||[]).length,(m.terrain?.lands||[]).length,m.objects.reduce((n,o)=>n+(o.points?o.points.length*3+o.points[0][0]:(o.x||0)+(o.y||0)*.7)+(o.hidden?1:0),0).toFixed(1)].join('|'),old=lifeCache.get(real.id);if(old?.key===key)return old;
 const r=rng((m.life?.seed||m.id)+'life'),amount=lifeAmount(m),W=m.width,H=m.height,s={key,waves:[],currents:[],travel:[],clouds:[],birds:[],smoke:[],lights:[],stars:[],engines:[],beacons:[]},land=['world','region'].includes(m.kind),pick=(list,n)=>{const c=[...list];for(let i=c.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[c[i],c[j]]=[c[j],c[i]];}return c.slice(0,Math.round(n));};
 const seen=m.objects.filter(o=>!o.hidden),water=seen.filter(o=>(o.waterRegion||o.waterway&&o.kind==='region'||o.kind==='lake')&&o.points?.length>2);
 if(lifeOn(m,'waves')){
  if(land&&(m.terrain||cartoLands(m).length)){const g=travelGrid(m),lands=cartoLands(m);for(let i=0;i<900&&s.waves.length<95*amount;i++){const x=30+r()*(W-60),y=30+r()*(H-60);if([[0,0],[13,0],[-13,0],[0,8],[0,-8]].some(([a,b])=>{const c=g.cell(clamp(x+a,0,W-1),clamp(y+b,0,H-1));return g.land[c];})||lands.some(p=>pointInPolygon(x,y,p)))continue;s.waves.push([x,y,.75+r()*.6,r(),r()<.5?1:-1]);}}
  else for(const o of water){const b=objectBounds(o),n=clamp(b.w*b.h/9000,3,60)*amount;for(let i=0,k=0;i<n*8&&k<n;i++){const x=b.x+r()*b.w,y=b.y+r()*b.h;if(![[0,0],[11,0],[-11,0]].every(([a,c])=>pointInPolygon(x+a,y+c,o.points))||x<20||y<20||x>W-20||y>H-20)continue;s.waves.push([x,y,.6+r()*.5,r(),r()<.5?1:-1]);k++;}}
 }
 const candidates=travelCandidates(m),river=c=>c.terrain||c.object?.kind==='river'||c.object?.river;
 if(lifeOn(m,'currents'))for(const c of candidates.filter(river)){const pts=c.terrain?.points||c.object.points;if(!pts||pts.length<2||c.object?.hidden)continue;const wide=c.object?.stroke||c.terrain?.width||3,line=lineOf(sampleCurve(pts));if(line.length<50)continue;s.currents.push({d:linePath(line.points),w:clamp(wide*.26,.6,3.2),gap:clamp(18+wide*3,22,60),turns:Math.max(1,Math.round(m.loop.seconds*.7)),phase:r()});}
 if(lifeOn(m,'travel')){
  const speed=m.kind==='city'?20:land&&m.kind==='world'?11:15,ways=[];for(const c of candidates){const o=c.object;if(!o||o.hidden||o.wall||o.breakwater||o.interiorPassage||o.kind!=='route')continue;const sea=o.maritime||o.routeType==='sea',boat=!!o.riverTravel;if(!sea&&!boat&&!o.road&&!['road','path'].includes(o.routeType))continue;const line=lineOf(sea&&!boat?safeSeaCurve(m,o.points):o.smooth===false?o.points:sampleCurve(o.points));if(line.length<(m.kind==='city'?150:70))continue;ways.push({line,kind:sea||boat?'ship':'cart',boat});}
  ways.sort((a,b)=>b.line.length-a.line.length);const cap=Math.round((m.kind==='city'?26:16)*amount),many=ways.slice(0,cap*2);let left=cap;
  for(const kind of ['ship','cart'])for(const w of many.filter(w=>w.kind===kind)){if(left<=0)break;const loops=Math.max(1,Math.round(speed*m.loop.seconds/w.line.length)),n=w.line.length>420?2:1;
   // A long road takes more than one loop to walk, so the travellers on it are spaced one loop apart and each takes the next one's place.
   const reach=speed*m.loop.seconds,slots=w.line.length>reach?Math.max(1,Math.round(w.line.length/reach)):0,back=r()<.5;if(slots){const keep=Math.min(slots,4),every=Math.max(1,Math.round(slots/keep));s.travel.push({...w,slots,every,back,phase:r()});left-=Math.ceil(slots/every);}else for(let i=0;i<n&&left>0;i++){s.travel.push({...w,loops,back:i%2?!back:back,phase:r()});left--;}}
 }
 if(lifeOn(m,'clouds')){const lanes=Math.max(2,Math.round(3*amount)),space=Math.max(W*.55,520);for(let i=0;i<lanes;i++){const size=(.09+r()*.07)*W;s.clouds.push({y:H*(i+.5)/lanes+(r()-.5)*H*.16,space,phase:r(),puffs:Array.from({length:7},(_,k)=>[(k/6-.5)*size*1.7+(r()-.5)*size*.3,(r()-.5)*size*.32,size*(.24+r()*.2),size*(.13+r()*.09)])});}}
 if(lifeOn(m,'birds'))for(let i=0;i<Math.max(1,Math.round(1.4*amount));i++){const a=(r()-.5)*.7+(r()<.5?0:Math.PI),n=5+Math.floor(r()*5);s.birds.push({x:W*(.25+r()*.5),y:H*(.25+r()*.5),a,phase:r(),size:m.kind==='city'?1.35:1,flock:Array.from({length:n},(_,k)=>{const row=Math.ceil(k/2),side=k%2?1:-1;return[-row*11+(r()-.5)*4,side*row*8+(r()-.5)*4,r()];})});}
 const homes=seen.filter(o=>o.points?.length>2&&(o.building||o.cityBuilding||/ · (house|home|inn|forge|shop|temple|cottage|barn|farm)/i.test(o.displayName||''))),mid=o=>{const b=objectBounds(o);return[b.x+b.w/2,b.y+b.h/2,Math.min(b.w,b.h)];};
 if(lifeOn(m,'smoke')&&homes.length){const hot=homes.filter(o=>/inn|forge|smith|kiln|bake/i.test(o.displayName||'')),list=[...pick(hot,8*amount),...pick(homes.filter(o=>!hot.includes(o)),15*amount)];for(const o of list){const [x,y,w]=mid(o);s.smoke.push([x+w*.2,y-w*.15,.75+r()*.5,r(),Math.max(1,Math.round(m.loop.seconds/(4+r()*2)))]);}}
 if(lifeOn(m,'lights')){
  if(m.kind==='building')for(const o of seen){if(o.kind!=='symbol')continue;const fire=/firepit|furnace|stove|hearth|brazier/.test(o.symbol)?2.1:/torch|candle|lantern|lamp|chandelier/.test(o.symbol)?1.35:/crystal|ritual/.test(o.symbol)?1.1:0;if(fire)s.lights.push({x:o.x,y:o.y,size:(o.size||24)*fire,fire:true,always:.62,phase:r()});}
  else if(m.kind==='city'){for(const o of pick(homes,130*amount)){const [x,y,w]=mid(o);s.lights.push({x:x+(r()-.5)*w*.4,y:y+(r()-.5)*w*.4,size:clamp(w*.75,6,18),phase:r(),wake:r()});}for(const o of seen.filter(o=>o.cityPlaza))s.lights.push({x:mid(o)[0],y:mid(o)[1],size:46,phase:r(),wake:0,fire:true});}
  else for(const o of seen)if(o.kind==='symbol'&&travelRank(o)){const n=2+travelRank(o)*2;for(let i=0;i<n;i++)s.lights.push({x:o.x+(r()-.5)*(o.size||30)*.7,y:o.y+(r()-.15)*(o.size||30)*.42,size:(o.size||30)*.17,phase:r(),wake:r()});}
 }
 if(lifeOn(m,'stars')){
  const hull=seen.find(o=>o.buildingShell);for(let i=0;i<52*amount;i++){const x=r()*W,y=r()*H;if(hull&&hull.points?.length>2&&pointInPolygon(x,y,hull.points))continue;s.stars.push([x,y,1.2+r()*2.6,r(),1+Math.floor(r()*3)]);}
  for(const o of seen){if(o.kind!=='symbol')continue;if(/^engine$|reactor|thruster/.test(o.symbol))s.engines.push([o.x,o.y,(o.size||40)*1.15,r()]);else if(/console|medical-pod/.test(o.symbol)&&r()<.7)s.beacons.push([o.x,o.y,(o.size||24)*.3,r(),1+Math.floor(r()*3)]);}
  if(['space','system'].includes(m.kind))for(const o of seen)if(o.kind==='symbol'&&/station|ship|beacon|gate/.test(o.symbol))s.beacons.push([o.x,o.y-(o.size||30)*.35,(o.size||30)*.22,r(),2]);
 }
 lifeCache.set(real.id,s);if(lifeCache.size>8)lifeCache.delete(lifeCache.keys().next().value);return s;
}
const lifeDark=c=>{const n=parseInt(String(c||'#888888').slice(1),16);return((n>>16)*.3+(n>>8&255)*.59+(n&255)*.11)<118;},turn=(p)=>((p%1)+1)%1,edge=(p,w=.08)=>clamp(Math.min(p,1-p)/w,0,1);
const LIFE_ART={
 // Side-on on drawn maps, like the towns; seen from above in a city plan.
 ship:(t,ink)=>`<path d="M-8 2.2H8L5.6 6.4H-5.4Z" fill="${ink}"/><path d="M-.4 1.4V-9M-.4-8.6C4.2-7.4 6-4 5.6.4H-.4ZM-1.4-7C-4.6-5-6-2.4-6.2.4H-1.4Z" fill="${t.land}" stroke="${ink}" stroke-width=".9"/><path d="M-10.5 8.2q2.6-1.8 5.2 0t5.2 0 5.2 0 5.2 0" fill="none" stroke="${t.land}" stroke-width=".9" opacity=".75"/>`,
 cart:(t,ink)=>`<path d="M-8-3.4H0V1.2H-8Z" fill="${t.land}" stroke="${ink}" stroke-width="1"/><path d="M-8-3.4Q-4-8.4 0-3.4" fill="${t.land}" stroke="${ink}" stroke-width="1"/><circle cx="-6" cy="2.4" r="1.9" fill="${t.land}" stroke="${ink}" stroke-width="1"/><circle cx="-1.6" cy="2.4" r="1.9" fill="${t.land}" stroke="${ink}" stroke-width="1"/><path d="M0 0H2.6M2.4-1.8Q5-2.6 7-1.8L8.8-4.6L10.2-3.2L8.6-.4L8.2 4M7 .2V4M3.6.4V4M2.4-1.8L2.8 4" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/>`,
 above:(t,ink)=>`<path d="M-7-2.3H.6V2.3H-7Z" fill="${t.land}" stroke="${ink}" stroke-width=".9"/><path d="M.6 0H3M3-1.2Q6-1.9 8.4 0Q6 1.9 3 1.2Z" fill="${ink}" stroke="${ink}" stroke-width=".7"/>`,
 boat:(t,ink)=>`<path d="M-8-2.6H2Q6.4-1.8 8.6 0Q6.4 1.8 2 2.6H-8Z" fill="${t.land}" stroke="${ink}" stroke-width="1"/><path d="M-5-2.4V2.4M-1.4-2.5V2.5M2-2.5V2.5" stroke="${ink}" stroke-width=".7"/>`
};
function lifeTravelArt(m,s,time,t){
 const p0=time/m.loop.seconds,plan=m.kind==='city',ink=t.ink,k=plan?1:m.kind==='world'?1.05:1.2;let art='';
 const put=(w,u)=>{const f=edge(u,Math.min(.2,24/w.line.length));if(f<=0)return;const q=alongLine(w.line,(w.back?1-u:u)*w.line.length),dir=w.back?-1:1,dx=q.dx*dir,dy=q.dy*dir;if(plan){const a=Math.atan2(dy,dx)*180/Math.PI;art+=`<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${a.toFixed(1)}) scale(${k})" opacity="${f.toFixed(2)}">${LIFE_ART[w.kind==='ship'?'boat':'above'](t,ink)}</g>`;}else{const flip=dx<0?-1:1,bob=w.kind==='ship'?Math.sin((p0*Math.max(1,Math.round(m.loop.seconds/3))+w.phase)*Math.PI*2):0;art+=`<g transform="translate(${q.x.toFixed(1)} ${(q.y-3+bob*.7).toFixed(1)}) scale(${(flip*k).toFixed(2)} ${k}) rotate(${(bob*3).toFixed(1)})" opacity="${f.toFixed(2)}">${LIFE_ART[w.kind](t,ink)}</g>`;}};
 for(const w of s.travel){if(w.slots)for(let i=0;i<w.slots;i+=w.every)put(w,turn((p0*w.every+i+w.phase*0)/Math.ceil(w.slots/w.every)/w.every));else put(w,turn(p0*w.loops+w.phase));}return art;
}
function lifeSVG(m,time){
 if(!m.life?.on)return '';const s=lifeScene(m),t=mapTheme(m),L=m.loop.seconds,p=turn(time/L),TAU=Math.PI*2,pale=lifeDark(t.sea)?'#eef5f4':mixInk(t.land,'#ffffff',.55),plan=cartoStyleKey(m)==='plan';let art='';
 if(s.currents.length)art+=`<g fill="none" stroke="${pale}" stroke-linecap="round">${s.currents.map(c=>[[1,.16,1,.42],[1.7,.1,.6,.3]].map(([g,len,w,o],i)=>`<path d="${c.d}" stroke-width="${(c.w*w).toFixed(2)}" opacity="${o}" stroke-dasharray="${(c.gap*g*len).toFixed(2)} ${(c.gap*g*(1-len)).toFixed(2)}" stroke-dashoffset="${(-(p*Math.max(1,Math.round(c.turns/g))+c.phase+i*.4)*c.gap*g).toFixed(2)}"/>`).join('')).join('')}</g>`;
 if(s.waves.length){const n=Math.max(1,Math.round(L/6));art+=`<g fill="none" stroke="${pale}" stroke-width="1.15" stroke-linecap="round">${s.waves.map(([x,y,k,q,d])=>{const u=turn(p*n+q),f=Math.sin(u*Math.PI);return f<.04?'':`<path transform="translate(${(x+(u-.5)*15*d).toFixed(1)} ${y.toFixed(1)}) scale(${(k*(.7+f*.3)).toFixed(2)})" d="M-8 0q4-4.6 8 0q4-4.6 8 0" opacity="${(f*.8).toFixed(2)}"/>`;}).join('')}</g>`;}
 art+=lifeTravelArt(m,s,time,t);
 if(s.smoke.length)art+=`<g fill="${plan?t.ink:'#ece7dc'}">${s.smoke.map(([x,y,k,q,n])=>[0,1,2,3].map(i=>{const u=turn(p*n+q+i/4);return `<circle cx="${(x+(u*u*15+Math.sin((u*1.4+q)*TAU)*2.2)*k).toFixed(1)}" cy="${(y-u*25*k).toFixed(1)}" r="${((1.5+u*5.4)*k).toFixed(1)}" opacity="${(Math.min(1,u*6)*(1-u)*.5).toFixed(2)}"/>`;}).join('')).join('')}</g>`;
 if(s.clouds.length){const id='life-soft-'+m.id;art+=`<filter id="${id}" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="${(m.width*.009).toFixed(1)}"/></filter><g fill="${lifeDark(t.land)?'#000':mixInk(t.ink,'#26324a',.5)}" opacity="${plan?.07:.13}">${s.clouds.map(c=>{const out=[];for(let x=(turn(p+c.phase)-1)*c.space;x<m.width+c.space;x+=c.space)out.push(`<g filter="url(#${id})" transform="translate(${x.toFixed(1)} ${c.y.toFixed(1)})">${c.puffs.map(([a,b,rx,ry])=>`<ellipse cx="${a.toFixed(0)}" cy="${b.toFixed(0)}" rx="${rx.toFixed(0)}" ry="${ry.toFixed(0)}"/>`).join('')}</g>`);return out.join('');}).join('')}</g>`;}
 if(s.birds.length){const flaps=Math.max(2,Math.round(L*1.6));art+=`<g fill="none" stroke="${t.ink}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${s.birds.map(b=>{const u=turn(p+b.phase),reach=Math.min(m.width*.85,L*34),d=(u-.5)*reach,x=b.x+Math.cos(b.a)*d,y=b.y+Math.sin(b.a)*d+Math.sin(u*TAU)*14,flip=Math.cos(b.a)<0?-1:1;return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip*b.size} ${b.size})" opacity="${(edge(u,.12)*.8).toFixed(2)}">${b.flock.map(([a,c,q])=>{const w=Math.sin((p*flaps+q)*TAU)*3;return `<path d="M${(a-5).toFixed(1)} ${(c-w).toFixed(1)}Q${(a-2).toFixed(1)} ${(c-w*.5-1.4).toFixed(1)} ${a.toFixed(1)} ${c.toFixed(1)}Q${(a+2).toFixed(1)} ${(c-w*.5-1.4).toFixed(1)} ${(a+5).toFixed(1)} ${(c-w).toFixed(1)}"/>`;}).join('')}</g>`;}).join('')}</g>`;}
 return art;
}
// Lamps are drawn over the dusk, not under it.
function lifeLightSVG(m,time){
 if(!m.life?.on)return '';const s=lifeScene(m),p=turn(time/m.loop.seconds),L=m.loop.seconds,TAU=Math.PI*2,night=lifeNight(m,time),id='life-glow-'+m.id,flick=q=>.82+.1*Math.sin((p*Math.round(L*1.5)+q)*TAU)+.08*Math.sin((p*Math.round(L*2.6)+q*3)*TAU);let art='';
 if(s.lights.length){const glow=s.lights.map(l=>{const k=(l.always||0)+(night>(l.wake??0)*.55+.12?clamp((night-(l.wake??0)*.55-.12)*5,0,1):0);if(k<=.02)return '';const f=clamp(k,0,1)*(l.fire?flick(l.phase):1),z=l.size*(l.fire?.94+.06*flick(l.phase):1);return `<circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="${(z*1.5).toFixed(1)}" fill="url(#${id})" opacity="${f.toFixed(2)}"/>`+(l.always?'':`<circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="${clamp(z*.13,.7,2.6).toFixed(1)}" fill="#fff3c4" opacity="${f.toFixed(2)}"/>`);}).join('');if(glow)art+=`<radialGradient id="${id}"><stop offset="0" stop-color="#ffd27a" stop-opacity=".78"/><stop offset=".4" stop-color="#ffb347" stop-opacity=".32"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient><g style="mix-blend-mode:screen">${glow}</g>`;}
 if(s.engines.length||s.beacons.length)art+=`<radialGradient id="${id}-e"><stop offset="0" stop-color="#c9fbff" stop-opacity=".95"/><stop offset=".35" stop-color="#5fe0f0" stop-opacity=".5"/><stop offset="1" stop-color="#2aa8d8" stop-opacity="0"/></radialGradient>${s.engines.map(([x,y,z,q])=>{const f=.55+.35*Math.sin((p*Math.max(1,Math.round(L/2.5))+q)*TAU);return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(z*(.9+f*.2)).toFixed(1)}" fill="url(#${id}-e)" opacity="${f.toFixed(2)}"/>`;}).join('')}${s.beacons.map(([x,y,z,q,n])=>{const f=Math.pow(Math.max(0,Math.sin((p*n*Math.max(1,Math.round(L/6))+q)*TAU)),3);return f<.03?'':`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(z*2).toFixed(1)}" fill="url(#${id}-e)" opacity="${f.toFixed(2)}"/>`;}).join('')}`;
 if(s.stars.length)art+=`<g fill="#eef7ff">${s.stars.map(([x,y,z,q,n])=>{const f=Math.pow(.5+.5*Math.sin((p*n*Math.max(1,Math.round(L/8))+q)*TAU),2);if(f<.04)return '';const w=(z*(.6+f*.7));return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${w.toFixed(2)})" d="M-1.6 0Q-.15-.15 0-1.6Q.15-.15 1.6 0Q.15 .15 0 1.6Q-.15 .15-1.6 0Z" opacity="${f.toFixed(2)}"/>`;}).join('')}</g>`;
 return art;
}
const lifeMapBase=mapSVG;mapSVG=function(m,opts={}){
 let svg=lifeMapBase(m,opts);if(!m.life?.on)return svg;const old=renderingMap;renderingMap=m;try{
  // The weather layer sits on the page itself, so everything here lines up with the artwork. Movement stops at the frame; lamps go over the dusk.
  const inset=m.border?Math.min(m.width,m.height)*.026:0,clip='life-page-'+m.id,under=`<clipPath id="${clip}"><rect x="${inset}" y="${inset}" width="${m.width-inset*2}" height="${m.height-inset*2}"/></clipPath><g data-life="${m.id}" pointer-events="none" clip-path="url(#${clip})">${lifeSVG(m,mediaClock)}</g>`,over=`<g data-life-lights="${m.id}" pointer-events="none">${lifeLightSVG(m,mediaClock)}</g>`,end=svg.lastIndexOf('</svg>'),weather=svg.indexOf('<g data-weather=');svg=svg.slice(0,end)+over+svg.slice(end);const low=weather>0?weather:end;svg=svg.slice(0,low)+under+svg.slice(low);
 }finally{renderingMap=old;}return svg;
};
let lifeRAF=null;const lifePreviewBase=startMediaPreview;startMediaPreview=function(){lifePreviewBase();if(lifeRAF)cancelAnimationFrame(lifeRAF);lifeRAF=null;if(!mapPlayback||view!=='maps'||!currentMap()?.life?.on)return;let last=0;const tick=now=>{const m=currentMap();if(!mapPlayback||view!=='maps'||!m?.life?.on)return;if(now-last>1000/25){last=now;const old=renderingMap;renderingMap=m;try{const a=$('#mapStage [data-life]'),b=$('#mapStage [data-life-lights]');if(a)a.innerHTML=lifeSVG(m,mediaClock);if(b)b.innerHTML=lifeLightSVG(m,mediaClock);}finally{renderingMap=old;}}lifeRAF=requestAnimationFrame(tick);};lifeRAF=requestAnimationFrame(tick);};
function bringToLife(m,on=true){m.life={...(m.life||{}),on,amount:m.life?.amount??50,seed:m.life?.seed||'life-1'};if(on&&(m.loop.seconds||8)<16)m.loop={...m.loop,seconds:16};return m.life;}

// ---- Controls --------------------------------------------------------------------------------------------------------
function lifePanel(m){const fits=lifeFits(m),l=m.life||{};return `<section class="carto-detail life-panel"><h3>Bring it to life</h3><p>Moves what is already on the map. It loops cleanly and exports as a video, GIF or picture sequence.</p><label class="check"><input id="lifeOn" type="checkbox" ${l.on?'checked':''}>Living map</label>${l.on?`<div class="life-parts">${fits.map(k=>`<label class="check" title="${LIFE_PARTS[k][1]}"><input type="checkbox" data-life-part="${k}" ${l[k]!==false?'checked':''}>${LIFE_PARTS[k][0]}</label>`).join('')}</div>${field('How much',`<input id="lifeAmount" type="range" min="10" max="100" value="${l.amount??50}">`)}${field('Loop length',`<select id="lifeLoop">${[8,12,16,24,32,48,64].map(n=>`<option ${n===m.loop.seconds?'selected':''} value="${n}">${n} seconds</option>`).join('')}${[8,12,16,24,32,48,64].includes(m.loop.seconds)?'':`<option selected value="${m.loop.seconds}">${m.loop.seconds} seconds</option>`}</select>`)}${fits.includes('lights')&&m.kind!=='building'?`<label class="check"><input id="lifeDay" type="checkbox" ${m.dayCycle?.enabled?'checked':''}>Day turns to night and back</label>`:''}<div class="row">${btn('Other places & times','life-again')}${btn(mapPlayback?'Stop':'Play','life-play','','accent')}</div>`:''}</section>`;}
const lifeEnhanceBase=enhanceMapView;enhanceMapView=function(){lifeEnhanceBase();if(view!=='maps')return;const m=currentMap(),host=$('#mapInspector');if(!m||!host)return;
 if(mapInteractionMode==='edit'&&mapInspectorTab==='motion'){host.querySelector('.life-panel')?.remove();const at=host.querySelector('.inspector-tabs')||host.firstElementChild;at?.insertAdjacentHTML('afterend',lifePanel(m));}
};
document.addEventListener('change',e=>{const t=e.target,m=currentMap();if(!m)return;
 if(t.id==='lifeOn'){mutate(()=>bringToLife(m,t.checked));mapPlayback=t.checked;render();}
 else if(t.dataset?.lifePart)mutate(()=>{m.life={...m.life,[t.dataset.lifePart]:t.checked};});
 else if(t.id==='lifeAmount')mutate(()=>{m.life={...m.life,amount:+t.value};});
 else if(t.id==='lifeLoop')mutate(()=>{m.loop={...m.loop,seconds:+t.value};});
 else if(t.id==='lifeDay')mutate(()=>{m.dayCycle={...(m.dayCycle||{}),nightStrength:m.dayCycle?.nightStrength||58,twilightStrength:m.dayCycle?.twilightStrength||22,cycles:1,phase:m.dayCycle?.phase||0,enabled:t.checked};});
});
document.addEventListener('click',e=>{const a=e.target.closest('[data-action]')?.dataset.action;if(a==='life-play'){mapPlayback=!mapPlayback;render();}if(a==='life-again'){const m=currentMap();mutate(()=>{m.life={...m.life,seed:'life-'+uid().slice(0,6)};});}});
const lifeValidBase=validateProject;validateProject=function(w){const out=lifeValidBase(w);for(const m of w.maps||[])if(m.life!==undefined){const l=m.life;if(!l||typeof l!=='object'||Array.isArray(l)||l.amount!==undefined&&!(Number.isFinite(l.amount)&&l.amount>=0&&l.amount<=100)||l.seed!==undefined&&(typeof l.seed!=='string'||l.seed.length>200))throw Error('A living map has invalid settings.');}return out;};
Object.assign(window.JagoWorld,{lifeSVG,lifeLightSVG,bringToLife,lifeScene,mapSVG,enhanceMapView,validateProject});
