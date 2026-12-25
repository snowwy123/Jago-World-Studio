// SPDX-License-Identifier: MIT
// Rain-worn hills: the map's own heights given detail, worn by rain, shaded, and saved as height maps or solids.
// contours.hills is absent until used. The rivers already on the map stay where they are and the land dips towards them.
const wornCache=new WeakMap(),wornShades=new WeakMap();
const wornRivers=m=>[...(m.terrain?.riverNetwork?.length?m.terrain.riverNetwork:(m.terrain?.rivers||[]).map(points=>({points}))),...m.objects.filter(o=>o.kind==='river'&&!o.hidden)].filter(r=>r.points?.length>1);
function wornLand(m,across=440){
 const g=m.terrain?.grid;if(!g?.height)return null;const rivers=wornRivers(m),key=across+'|'+m.width+'x'+m.height+'|'+rivers.map(r=>r.points.length+':'+Math.round(r.points.reduce((n,p)=>n+p[0]*3+p[1],0))).join();
 let hit=wornCache.get(g);if(hit?.height===g.height&&hit.key===key)return hit.made;
 const w=across,h=clamp(Math.round(w*m.height/m.width),40,900),n=w*h,seed=[...String(m.generationSettings?.seed||m.id)].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261),size=Math.max(w,h),detail=JagoLand.ground(size,seed,{ridges:.7,scale:5,wrap:false}),land=new Uint8Array(n),near=new Float32Array(n);
 const mask=document.createElement('canvas');mask.width=w;mask.height=h;const c=mask.getContext('2d',{willReadFrequently:true}),sx=w/m.width,sy=h/m.height;c.scale(sx,sy);c.fillStyle='#fff';for(const poly of cartoLands(m)){c.fill(new Path2D(linePath(sampleCurve(poly,true),true)));}
 let px=c.getImageData(0,0,w,h).data;for(let i=0;i<n;i++)land[i]=px[i*4+3]>127?1:0;
 c.clearRect(0,0,m.width,m.height);c.lineCap=c.lineJoin='round';c.strokeStyle='#fff';for(const [wide,a]of [[34,.12],[22,.2],[12,.35],[5,.7]]){c.globalAlpha=a;c.lineWidth=wide*m.width/1200;for(const r of rivers)c.stroke(new Path2D(linePath(sampleCurve(r.points,false),false)));}
 px=c.getImageData(0,0,w,h).data;for(let i=0;i<n;i++)near[i]=px[i*4+3]/255;
 const at=(x,y)=>g.height[clamp(y,0,g.rows-1)*g.cols+clamp(x,0,g.cols-1)]||0,out=new Float32Array(n);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!land[i])continue;const u=(x+.5)/w*g.cols-.5,v=(y+.5)/h*g.rows-.5,a=Math.floor(u),b=Math.floor(v),p=u-a,q=v-b,P=p*p*(3-2*p),Q=q*q*(3-2*q),z=(at(a,b)*(1-P)+at(a+1,b)*P)*(1-Q)+(at(a,b+1)*(1-P)+at(a+1,b+1)*P)*Q;out[i]=Math.max(.02,(z*z*.62+z*.1+detail[y*size+x]*(.05+z*z*.42))*(1-near[i]*.55));}
 JagoLand.rain(out,w,h,{drops:Math.round(n*.55),seed,strength:1});
 let top=1e-6;for(let i=0;i<n;i++){out[i]=land[i]?Math.max(.012,out[i]):0;top=Math.max(top,out[i]);}for(let i=0;i<n;i++)out[i]/=top;
 const made={height:out,land,width:w,tall:h};wornCache.set(g,{height:g.height,key,made});return made;
}
// An average of the land around each point, leaving the sea out.
function wornSoft(z,land,w,h,r){let v=z,k=land;for(const [step,run,lines,gap]of [[1,w,h,w],[w,h,w,1]]){const a=new Float32Array(z.length),b=new Float32Array(z.length);for(let l=0;l<lines;l++){let sum=0,n=0;const at=i=>l*gap+i*step;for(let i=-r;i<run;i++){if(i+r<run){sum+=v[at(i+r)];n+=k[at(i+r)];}if(i-r-1>=0){sum-=v[at(i-r-1)];n-=k[at(i-r-1)];}if(i>=0){a[at(i)]=sum;b[at(i)]=n;}}}v=a;k=b;}return v.map((q,i)=>k[i]>.5?q/k[i]:0);}
// Light from the top left, as printed maps do: shadow goes down in ink and light goes down in paper.
function wornShade(m){
 const r=wornLand(m);if(!r)return '';let hit=wornShades.get(r);if(hit)return hit;const {height:z,land,width:w,tall:h}=r,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),d=g.createImageData(w,h),rise=w*.055;
 // Whole mountainsides are eased back so the small valleys carry the picture.
 const wide=wornSoft(z,land,w,h,Math.round(w/26)),slope=(x,y,i,dx,dy)=>{const j=clamp(y+dy,0,h-1)*w+clamp(x+dx,0,w-1);return land[j]?z[j]-wide[j]*.62:z[i]-wide[i]*.62;};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!land[i])continue;const dx=(slope(x,y,i,1,0)-slope(x,y,i,-1,0))*rise,dy=(slope(x,y,i,0,1)-slope(x,y,i,0,-1))*rise,light=(dx*.5+dy*.62+.6)/Math.hypot(dx,dy,1)-.6,dark=light<0;d.data.set(dark?[44,34,40,165*(1-Math.exp(light*3.4))]:[255,248,226,150*(1-Math.exp(-light*3.4))],i*4);}
 g.putImageData(d,0,0);hit=c.toDataURL();wornShades.set(r,hit);return hit;
}
const reliefContoursBase=cartoContours;cartoContours=function(m,t){const art=reliefContoursBase(m,t),hills=m.contours?.hills;if(!hills||!m.terrain?.grid)return art;return `<image data-worn-hills href="${wornShade(m)}" width="${m.width}" height="${m.height}" preserveAspectRatio="none" opacity="${(hills/100).toFixed(2)}"/>`+art;};
const reliefEnhanceBase=enhanceMapView;enhanceMapView=function(){reliefEnhanceBase();const box=document.querySelector('#heightDesk');if(!box)return;const s=currentMap().contours||{},row=document.createElement('div');row.innerHTML=field('Rain-worn hills',`<input id="heightHills" type="range" min="0" max="100" step="1" value="${s.hills||0}">`)+'<p class="map-tip">Shades the land as if rain had worn it down, with valleys that follow your rivers.</p>';box.querySelector('summary').after(...row.children);};
document.addEventListener('change',e=>{if(e.target.id!=='heightHills')return;const value=+e.target.value;mutate(()=>{const m=currentMap(),next={...heightSettings(m)};delete next.hills;if(value)next.hills=value;m.contours=next;});});
const reliefValidateBase=validateProject;validateProject=function(w){const kept=(w?.maps||[]).map(m=>m?.contours?.hills);reliefValidateBase(w);(w.maps||[]).forEach((m,i)=>{const v=kept[i];if(v===undefined||!m.contours)return;if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>100)throw Error('Invalid height settings.');if(v)m.contours.hills=v;});return w;};
// 16-bit greyscale, the depth Blender, Unreal, Unity and World Machine expect of a height map.
async function heightMapPNG(m,across=1024){
 const r=wornLand(m,across);if(!r)throw Error('This map has no height yet. Generate or sculpt some land first.');const {height:z,width:w,tall:h}=r,raw=new Uint8Array(h*(w*2+1));for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.round(clamp(z[y*w+x],0,1)*65535),o=y*(w*2+1)+1+x*2;raw[o]=v>>8;raw[o+1]=v&255;}
 const packed=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()),chunk=(name,data)=>{const b=new Uint8Array(data.length+12),v=new DataView(b.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)b[4+i]=name.charCodeAt(i);b.set(data,8);v.setUint32(data.length+8,crc32(b.subarray(4,data.length+8))>>>0);return b;},head=new Uint8Array(13),v=new DataView(head.buffer);v.setUint32(0,w);v.setUint32(4,h);head[8]=16;
 return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',packed),chunk('IEND',new Uint8Array())],{type:'image/png'});
}
// A closed solid with a flat back, longest side in millimetres, sea a clear step below the shore.
function landSolid(m,{size=160,tall=22,base=3}={}){
 const r=wornLand(m,260);if(!r)throw Error('This map has no height yet. Generate or sculpt some land first.');const {height:z,land,width:w,tall:h}=r,k=size/Math.max(w-1,h-1),n=w*h,rim=[],points=new Float32Array((n+2*(w+h-2)+1)*3),faces=[];
 for(let i=0;i<n;i++)points.set([(i%w)*k,(h-1-Math.floor(i/w))*k,base+(land[i]?1+z[i]*tall:0)],i*3);
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){const a=y*w+x,b=a+1,c=a+w,d=c+1;faces.push(a,c,b,b,c,d);}
 for(let x=0;x<w-1;x++)rim.push(x);for(let y=0;y<h-1;y++)rim.push(y*w+w-1);for(let x=w-1;x>0;x--)rim.push((h-1)*w+x);for(let y=h-1;y>0;y--)rim.push(y*w);
 rim.forEach((q,i)=>points.set([points[q*3],points[q*3+1],0],(n+i)*3));const mid=n+rim.length;points.set([(w-1)*k/2,(h-1)*k/2,0],mid*3);rim.forEach((q,i)=>{const j=(i+1)%rim.length;faces.push(q,rim[j],n+i,rim[j],n+j,n+i,mid,n+i,n+j);});
 return {points,faces};
}
function landSTL(m,options){const {points,faces}=landSolid(m,options),count=faces.length/3,b=new ArrayBuffer(84+count*50),v=new DataView(b);v.setUint32(80,count,true);let o=84;for(let i=0;i<faces.length;i+=3){const p=[0,1,2].map(k=>[...points.subarray(faces[i+k]*3,faces[i+k]*3+3)]),u=p[1].map((q,k)=>q-p[0][k]),t=p[2].map((q,k)=>q-p[0][k]),c=[u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]],l=Math.hypot(...c)||1;for(const q of [c.map(q=>q/l),...p])for(const e of q){v.setFloat32(o,e,true);o+=4;}o+=2;}return new Blob([b],{type:'model/stl'});}
const reliefMapDialogBase=mapExportExpanded;mapExportExpanded=function(){reliefMapDialogBase();if(!currentMap()?.terrain?.grid)return;const at=document.querySelector('[data-action="x-vtt"]');at?.closest('.row')?.insertAdjacentHTML('afterend',`<div class="row" id="landExports">${btn('Land for 3D printing · STL','x-land-stl')}${btn('Height map · 16-bit PNG','x-land-height')}</div>`);};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action="x-land-stl"],[data-action="x-land-height"]');if(!b)return;b.disabled=true;try{const m=currentMap(),name=slug(m.name||'map');if(b.dataset.action==='x-land-stl'){download(name+'-land.stl',landSTL(m));toast('Land saved, 160 mm along its longest side. It opens in slicers and in Jago 3D.');}else{download(name+'-height.png',await heightMapPNG(m));toast('Height map saved. White is the highest point and black is the sea.');}}catch(x){toast(x.message);}finally{b.disabled=false;}});
Object.assign(window.JagoWorld,{wornLand,heightMapPNG,landSolid,landSTL,validateProject,enhanceMapView,mapExportDialog:()=>mapExportExpanded()});
