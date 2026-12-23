/* SPDX-License-Identifier: MIT · Contour lines, height colours and height numbers for any map with terrain */
'use strict';
// m.contours is absent until someone changes it, so earlier maps keep the lines their style always drew.
const HEIGHT_UNITS=['m','ft'];let heightOpen=false;
function heightSettings(m){const auto=['atlas','plan'].includes(cartoStyleKey(m));return {lines:auto,count:5,weight:35,every:0,numbers:false,tint:0,peak:1200,unit:'m',...(m.contours||{})};}
const heightCache=new WeakMap();
// Joins the crossings of one level into whole lines, so they can curve and carry a number.
function heightLines(g,level){
 const near=new Map(),pos=new Map(),add=(a,b)=>{if(!near.has(a))near.set(a,[]);near.get(a).push(b);},{cols,rows,height,land}=g;
 for(let y=0;y<rows-1;y++)for(let x=0;x<cols-1;x++){
  const at=[y*cols+x,y*cols+x+1,(y+1)*cols+x+1,(y+1)*cols+x];if(!at.some(i=>land[i]))continue;
  const spot=[[x+.5,y+.5],[x+1.5,y+.5],[x+1.5,y+1.5],[x+.5,y+1.5]],hits=[];
  for(let j=0;j<4;j++){const i=at[j],k=at[(j+1)%4],a=height[i],b=height[k];if((a>=level)===(b>=level))continue;const r=(level-a)/(b-a),p=spot[j],q=spot[(j+1)%4],key=Math.min(i,k)+':'+Math.max(i,k);pos.set(key,[p[0]+(q[0]-p[0])*r,p[1]+(q[1]-p[1])*r]);hits.push(key);}
  for(let j=1;j<hits.length;j+=2){add(hits[j-1],hits[j]);add(hits[j],hits[j-1]);}
 }
 const out=[],left=new Map([...near].map(([k,v])=>[k,[...v]]));
 const walk=start=>{const line=[start];let at=start;for(;;){const next=left.get(at)[0];if(next===undefined)return line;left.get(at).shift();const back=left.get(next);back.splice(back.indexOf(at),1);line.push(next);at=next;}};
 for(const [k,v]of near)if(v.length===1&&left.get(k).length)out.push(walk(k));
 for(const k of near.keys())while(left.get(k).length)out.push(walk(k));
 return out.map(line=>({closed:line.length>3&&line[0]===line.at(-1),points:line.map(k=>pos.get(k))})).filter(l=>l.points.length>3);
}
function heightLevels(m,s){
 const g=m.terrain.grid,key=[s.count,m.width,m.height].join();let hit=heightCache.get(g);if(hit?.height===g.height&&hit.key===key)return hit.levels;
 const sx=m.width/g.cols,sy=m.height/g.rows,levels=[];
 for(let i=1;i<s.count;i++)levels.push({i,lines:heightLines(g,i/s.count).map(l=>{const p=l.points.map(([x,y])=>[x*sx,y*sy]);return {closed:l.closed,points:sampleCurve(l.closed?p.slice(0,-1):p,l.closed)};})});
 heightCache.set(g,{height:g.height,key,levels});return levels;
}
function heightTint(m,s,t){
 const g=m.terrain.grid,scale=Math.max(2,Math.min(6,Math.ceil(420/g.cols))),w=g.cols*scale,h=g.rows*scale,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h),hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),low=/^#[0-9a-f]{6}$/i.test(t.land)?t.land:'#dce0ae',stops=[low,'#a9b97c','#cdb77f','#a5805d','#8b7468','#f4f2ec'].map(hex),at=(x,y)=>g.height[clamp(y,0,g.rows-1)*g.cols+clamp(x,0,g.cols-1)];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=(x+.5)/scale-.5,v=(y+.5)/scale-.5,a=Math.floor(u),b=Math.floor(v),p=u-a,q=v-b,z=(at(a,b)*(1-p)+at(a+1,b)*p)*(1-q)+(at(a,b+1)*(1-p)+at(a+1,b+1)*p)*q;
  const step=clamp(Math.floor(z*s.count)/(s.count-1),0,1)*(stops.length-1),k=Math.min(stops.length-2,Math.floor(step)),f=step-k,i=(y*w+x)*4;
  for(let c=0;c<3;c++)image.data[i+c]=Math.round(stops[k][c]*(1-f)+stops[k+1][c]*f);image.data[i+3]=255;
 }
 ctx.putImageData(image,0,0);return canvas.toDataURL();
}
const heightTints=new WeakMap();
const heightContoursBase=cartoContours;cartoContours=function(m,t){
 if(!m.contours)return heightContoursBase(m,t);
 const g=m.terrain?.grid,s=heightSettings(m);if(!g)return '';let art='';
 if(s.tint){const key=[s.count,t.land].join();let hit=heightTints.get(g);if(hit?.height!==g.height||hit.key!==key){hit={height:g.height,key,src:heightTint(m,s,t)};heightTints.set(g,hit);}art+=`<image href="${hit.src}" width="${m.width}" height="${m.height}" preserveAspectRatio="none" opacity="${s.tint/100}"/>`;}
 if(!s.lines)return art;
 const strong=s.weight/100,size=Math.min(m.width,m.height)/1000,numbers=[];
 for(const {i,lines}of heightLevels(m,s)){
  const bold=s.every&&i%s.every===0;
  art+=`<path data-height="${i}" d="${lines.map(l=>linePath(l.points,l.closed)).join('')}" fill="none" stroke="${t.ink}" stroke-width="${((bold?1.5:.7)*(.6+strong)*Math.max(.7,size)).toFixed(2)}" stroke-linejoin="round" opacity="${clamp(bold?.25+strong*.75:.1+strong*.65,0,1).toFixed(2)}"/>`;
  if(!s.numbers||s.every&&!bold)continue;
  for(const l of [...lines].sort((a,b)=>b.points.length-a.points.length).slice(0,2)){
   if(l.points.length<24)continue;
   for(const part of [.5,.25,.75]){
    const n=Math.floor(l.points.length*part),p=l.points[n],a=l.points[Math.max(0,n-4)],b=l.points[Math.min(l.points.length-1,n+4)];
    if(numbers.some(q=>Math.hypot(q.p[0]-p[0],q.p[1]-p[1])<46*size+20)||!onLand(m,p))continue;
    let turn=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;if(turn>90)turn-=180;if(turn<-90)turn+=180;
    numbers.push({p,turn,value:Math.round(i/s.count*s.peak)});break;
   }
  }
 }
 const font=Math.max(9,11*size);
 return art+numbers.map(n=>`<text x="${n.p[0].toFixed(1)}" y="${n.p[1].toFixed(1)}" transform="rotate(${n.turn.toFixed(1)} ${n.p[0].toFixed(1)} ${n.p[1].toFixed(1)})" dy=".35em" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="600" font-size="${font.toFixed(1)}" fill="${t.ink}" stroke="${t.land}" stroke-width="${(font*.3).toFixed(1)}" stroke-linejoin="round" paint-order="stroke">${n.value}</text>`).join('');
};
const heightEnhanceBase=enhanceMapView;enhanceMapView=function(){
 heightEnhanceBase();const m=currentMap(),host=$('#mapInspector');if(!m?.terrain?.grid||!host||mapInteractionMode!=='edit'||mapInspectorTab!=='style')return;
 const s=heightSettings(m),step=s.peak/s.count,box=document.createElement('details');box.id='heightDesk';box.open=!!m.contours||heightOpen;box.ontoggle=()=>{heightOpen=box.open;};box.className='carto-detail';
 box.innerHTML=`<summary>Height & contour lines</summary><label class="check"><input id="heightLines" type="checkbox" ${s.lines?'checked':''}>Contour lines</label>${field('Steps',`<input id="heightCount" type="range" min="3" max="30" step="1" value="${s.count}">`)}${field('Strength',`<input id="heightWeight" type="range" min="5" max="100" step="1" value="${s.weight}">`)}${field('Heavier line',`<select id="heightEvery"><option value="0">None</option><option value="2">Every 2nd</option><option value="4">Every 4th</option><option value="5">Every 5th</option></select>`)}<label class="check"><input id="heightNumbers" type="checkbox" ${s.numbers?'checked':''}>Height numbers</label>${field('Colour by height',`<input id="heightTint" type="range" min="0" max="100" step="1" value="${s.tint}">`)}${field('Highest point',`<input id="heightPeak" type="number" min="10" max="100000" value="${s.peak}">`)}${field('Unit',`<select id="heightUnit">${options(HEIGHT_UNITS,s.unit)}</select>`)}<p class="map-tip">One step is ${step>=10?Math.round(step):step.toFixed(1)} ${s.unit}.</p>${m.contours?btn('Use the style’s own lines','height-reset'):''}`;
 const style=host.querySelector('.workshop-style');if(style)style.after(box);else host.append(box);box.querySelector('#heightEvery').value=String(s.every);
};
const HEIGHT_KEYS={heightLines:'lines',heightCount:'count',heightWeight:'weight',heightEvery:'every',heightNumbers:'numbers',heightTint:'tint',heightPeak:'peak',heightUnit:'unit'};
document.addEventListener('change',e=>{const key=HEIGHT_KEYS[e.target.id];if(!key)return;const t=e.target,value=t.type==='checkbox'?t.checked:key==='unit'?t.value:key==='peak'?clamp(Math.round(+t.value||1200),10,100000):+t.value;mutate(()=>{const m=currentMap();m.contours={...heightSettings(m),[key]:value};});});
document.addEventListener('click',e=>{if(e.target.closest('[data-action="height-reset"]'))mutate(()=>{delete currentMap().contours;});});
const heightValidateBase=validateProject;validateProject=function(w){
 heightValidateBase(w);
 for(const m of w.maps||[]){
  const s=m.contours;if(s===undefined)continue;if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Invalid height settings.');
  for(const [k,a,b]of [['count',3,30],['weight',0,100],['every',0,10],['tint',0,100],['peak',10,100000]])if(typeof s[k]!=='number'||!Number.isFinite(s[k])||s[k]<a||s[k]>b)throw Error('Invalid height settings.');
  if(!Number.isInteger(s.count)||!Number.isInteger(s.every)||!HEIGHT_UNITS.includes(s.unit))throw Error('Invalid height settings.');
  m.contours={lines:!!s.lines,count:s.count,weight:s.weight,every:s.every,numbers:!!s.numbers,tint:s.tint,peak:s.peak,unit:s.unit};
 }
 return w;
};
Object.assign(window.JagoWorld,{heightLines,heightSettings,validateProject,enhanceMapView});
