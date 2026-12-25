/* SPDX-License-Identifier: MIT · Moving maps as video, GIF and pictures */
'use strict';
// Most of a map stands still while it moves. The still part is drawn once and only what sits above it is drawn again, so long loops export quickly and look the same as a full redraw.
const loadSVG=async svg=>{const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'})),img=new Image();try{await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(Error('The map could not be rendered.'));img.src=url;});return img;}finally{setTimeout(()=>URL.revokeObjectURL(url),2000);}};
const paintSVG=async(svg,w,h)=>{const img=await loadSVG(svg),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);return c;};
function usedDefs(top,all){const byId=new Map();for(const block of all.match(/<defs[^>]*>[\s\S]*?<\/defs>/g)||[]){const inner=block.replace(/^<defs[^>]*>/,'').replace(/<\/defs>$/,'');for(const id of inner.matchAll(/\bid="([^"]+)"/g))if(!byId.has(id[1]))byId.set(id[1],inner);}const need=new Set(),look=text=>{for(const m of text.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)){const inner=byId.get(m[1]||m[2]);if(inner&&!need.has(inner)){need.add(inner);look(inner);}}};look(top);const style=/<text/.test(top)?(all.match(/<style[^>]*>[\s\S]*?<\/style>/g)||[]).join(''):'';return style+(need.size?'<defs>'+[...need].join('')+'</defs>':'');}
function mapFrameMaker(m,width,alpha=false){
 const w=Math.round(width),h=Math.round(w*m.height/m.width);let still='',picture='';
 return async function frame(time){
  const old=mediaClock;let svg;mediaClock=time;try{svg=mapSVG(m,{exporting:true,transparent:alpha});}finally{mediaClock=old;}
  const cut=svg.indexOf('<clipPath id="life-page-');if(cut<0)return paintSVG(svg,w,h);const under=svg.slice(0,cut);
  if(under!==still){if(still)frame.redraws=(frame.redraws||0)+1;if(frame.redraws>2)return paintSVG(svg,w,h);const c=await paintSVG(under+'</svg>',w,h);picture=c.toDataURL('image/png');still=under;}
  const open=svg.slice(0,svg.indexOf('>')+1),top=svg.slice(cut);return paintSVG(open+usedDefs(top,under)+`<image href="${picture}" width="${m.width}" height="${m.height}" preserveAspectRatio="none"/>`+top,w,h);
 };
}
const mapMoves=m=>!!(m.life?.on||m.weather&&m.weather.kind!=='none'&&m.weather.amount||m.dayCycle?.enabled||m.weatherCycle?.enabled||m.weatherVariation?.enabled||m.objects.some(o=>o.ambientEffect||o.flow||o.animation));
const mapClips=m=>[m.background,...Object.values(m.customSources||{}),...m.objects.filter(o=>o.kind==='image').map(o=>o.assetId)].some(id=>id&&world.assets.find(a=>a.id===id)?.animation);
const loopExportBase=exportMapLoop;exportMapLoop=async function(m,format,width,seconds,fps,alpha,progress,renderer){
 if(renderer&&renderer!==pngMap)return loopExportBase(m,format,width,seconds,fps,alpha,progress,renderer);
 const timing=loopTiming(seconds,fps),video=format==='webm'||format==='mp4',even=v=>video?Math.max(2,v-v%2):v,w=even(Math.round(width)),h=even(Math.round(w*m.height/m.width)),n=timing.count;
 if(!video&&w*h*n>(format==='gif'?260e6:700e6))throw Error(format==='gif'?'That is a very large GIF. Make it narrower or shorter, lower the frame rate, or choose MP4.':'Those pictures are too many or too large. Choose a smaller width, fewer seconds or a lower frame rate.');
 if(video&&(w>4096||h>4096))throw Error('Choose a smaller width for video. The most is 4096 pixels.');
 if(mapClips(m))checkLoopMedia(m,timing.seconds);
 // Imported moving pictures keep their own speed. Everything drawn by World is fitted to the length, so the last frame always meets the first.
 const at=mapClips(m)?i=>i/timing.fps:i=>i/n*m.loop.seconds,oldPlay=mapPlayback,oldView=viewMapMode,frame=mapFrameMaker(m,w,alpha&&!video);mapPlayback=false;if(animationRAF)cancelAnimationFrame(animationRAF);
 const each=async use=>{for(let i=0;i<n;i++){if(worldExportCancel)throw Error('Export cancelled.');await use(await frame(at(i)),i);progress(i+1,n);await new Promise(r=>setTimeout(r,0));}};
 try{
  if(video){
   if(typeof VideoEncoder==='undefined'||typeof Mediabunny==='undefined')return await loopExportBase(m,format,w,seconds,fps,alpha,progress,async(m,width)=>new Promise(async r=>(await frame(mediaClock/timing.seconds*m.loop.seconds)).toBlob(r,'image/png')));
   const codec=format==='mp4'?'avc':'vp9',stage=document.createElement('canvas');stage.width=w;stage.height=h;const g=stage.getContext('2d'),quality=new Mediabunny.Quality({bitrate:Math.round(clamp(w*h*timing.fps*.14,3e6,32e6))});
   if(!await Mediabunny.canEncodeVideo(codec,{width:w,height:h,quality}))throw Error('This computer cannot make that video at this size. Try a smaller width or the other video format.');
   const out=new Mediabunny.Output({format:format==='mp4'?new Mediabunny.Mp4OutputFormat({fastStart:'in-memory'}):new Mediabunny.WebMOutputFormat(),target:new Mediabunny.BufferTarget()}),source=new Mediabunny.CanvasSource(stage,{codec,quality,alpha:'discard'});out.addVideoTrack(source,{frameRate:timing.fps});await out.start();
   try{await each(async(c,i)=>{g.fillStyle=mapTheme(m).sea;g.fillRect(0,0,w,h);g.drawImage(c,0,0,w,h);await source.add(i/timing.fps,1/timing.fps);});source.close();await out.finalize();}catch(e){if(!['finalized','canceled'].includes(out.state))await out.cancel().catch(()=>{});throw e;}
   return new Blob([out.target.buffer],{type:format==='mp4'?'video/mp4':'video/webm'});
  }
  if(format==='gif'){const writer=new GIFWriter(w,h);await each((c,i)=>{const cs=Math.round((i+1)*100/timing.fps)-Math.round(i*100/timing.fps);writer.add(c.getContext('2d').getImageData(0,0,w,h).data,cs/100,alpha);});return writer.finish();}
  const files=[],name=i=>'frame-'+String(i).padStart(4,'0')+'.png';await each(async(c,i)=>{files.push([name(i),new Uint8Array(await (await new Promise(r=>c.toBlob(r,'image/png'))).arrayBuffer())]);});
  files.push(['timing.json',JSON.stringify({format:'jago-png-sequence',version:1,sourceStudio:'worldbuilding',sourceProjectId:world.id,name:m.name,width:w,height:h,frameRate:timing.fps,duration:timing.seconds,frames:Array.from({length:n},(_,i)=>({file:name(i),time:i/timing.fps,duration:1/timing.fps}))})]);return zipFiles(files);
 }finally{mapPlayback=oldPlay;viewMapMode=oldView;startMediaPreview();}
};
const loopDialogBase=mapExportExpanded;mapExportExpanded=function(){loopDialogBase();const m=currentMap(),row=document.querySelector('[data-action="x-map-download"]')?.closest('.row');if(!m||!row)return;
 const pick=(...formats)=>formats.map(f=>row.querySelector(`[data-format="${f}"]`)).filter(Boolean),fields=document.querySelector('#xExportSeconds')?.closest('.fields'),label=id=>document.getElementById(id)?.closest('label.field,.field,label'),moves=mapMoves(m)||mapClips(m),seconds=document.querySelector('#xExportSeconds'),hint=document.querySelector('#dialog .export-hint');
 const part=(title,note,buttons,extra=[])=>{const s=document.createElement('section');s.className='export-part';s.innerHTML=`<h3>${title}</h3><p>${note}</p>`;if(extra.length){const f=document.createElement('div');f.className='fields';f.append(...extra.filter(Boolean));s.append(f);}const r=document.createElement('div');r.className='row';r.append(...buttons);s.append(r);return s;};
 seconds.max=120;seconds.value=m.loop.seconds;document.querySelector('#xExportFPS').value=Math.max(12,m.loop.fps||12);
 const still=part('Picture','A PNG for sharing and print, or an SVG that stays sharp at any size.',pick('png','svg'),[label('xExportWidth'),label('xExportAlpha')]),moving=part('Moving map',moves?'The whole loop is fitted to the length you choose, so it always repeats cleanly. MP4 suits most places.':'This map stands still for now.',moves?pick('mp4','webm','gif','frames'):[],moves?[label('xExportSeconds'),label('xExportFPS')]:[]);
 if(!moves){moving.querySelector('.row').innerHTML=btn('Bring it to life','life-start');const keep=document.createElement('div');keep.hidden=true;keep.append(...[label('xExportSeconds'),label('xExportFPS'),...pick('mp4','webm','gif','frames')].filter(Boolean));moving.append(keep);}
 const vtt=document.querySelector('[data-action="x-vtt"]'),vttRow=vtt?.closest('.row'),games=part('Games and tables','The tabletop file carries the picture, walls, doors and lights. Tiled and Godot get the picture with its places and shapes.',[vtt,...pick('tiled','godot','json')].filter(Boolean));
 vtt?.classList.remove('accent');row.before(still,moving,games);if(row!==vttRow)vttRow?.remove();row.remove();fields?.remove();hint?.remove();
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b?.dataset.action!=='life-start')return;const m=currentMap();if(!m)return;mutate(()=>bringToLife(m,true));mapPlayback=true;render();if($('#dialog')?.open)mapExportExpanded();else toast('The map is moving. Change what moves under Weather.');});
Object.assign(window.JagoWorld,{exportMapLoop,mapFrameMaker});
