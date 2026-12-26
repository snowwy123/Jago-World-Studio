const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),web=path.join(__dirname,'Web');
const modules=['look','app','world-model','continental-layout','geography','world-views','world-actions','map-worlds','interiors','map-checks','animation-codecs','world-exports','suite-bridge','suite-adapter','validation','bootstrap','studio-next','map-art','map-generation-next','map-interaction','story-desk','atmosphere','next-validation','map-explore','desk-polish','architecture','map-assets-expanded','map-cycles','cartography-geography','cartography-render','cartography-editor','city-structure','geography-quality','story-workspace','friendly-writing','map-refinement','story-presentation','living-maps','living-world','world-scripts','next-stage','city-depth','reader-depth','interior-details','city-terraces','generation-usability','water-polish','city-natural-fabric','city-landscape','city-network','regional-route-network','city-building-detail','map-usability','studio-desks','world-workshop','interior-workshop','map-workshop','world-workshop-polish','map-shape-studio','map-blueprints'];
modules.push('studio-appearance');
modules.push('story-navigation');
modules.push('builtin-kits');
modules.push('kit-creator','map-living-detail','world-workshop-expansion','map-home','moody-cartography','map-performance','map-room-footprints','final-refinement','adventure-refinement','region-refinement','city-final-polish','refinement-atmosphere','refinement-maps','refinement-world','refinement-sites','refinement-finish','fortified-followup');
modules.push('space-architecture','family-studio','world-continuity','generation-review','manual-workshop','environment-fields','site-architecture-depth','studio-usability-round','refinement-showcases','local-generation','map-furniture-workshop','consolidation-workflows');
const fonts=[['Cinzel','Cinzel.ttf'],['IM Fell English','IM-Fell-English.ttf'],['Rajdhani','Rajdhani.ttf']];
modules.push('studio-completion','suite-round','portrait-artist','portrait-workshop','portrait-desk','emblem-artist','emblem-desk','family-workshop');
modules.push('world-refresher','harbour-refresher','authoring-ux','coast-analysis','world-book','choice-reader','generation-guard','book-presentations');
modules.push('height-lines','map-measure','name-sounds','lore-faces');
modules.push('map-variety','map-hands','map-fast','map-names','stamp-art','starter-thumbs','generate-desk','map-places','map-walls','room-furnish','map-legible','map-travel','map-trims','map-town','map-closer','map-countryside','map-floors','map-materials','map-life','map-snap','shell');
const fontCSS=fonts.map(([name,file])=>`@font-face{font-family:'${name}';src:url(data:font/ttf;base64,${fs.readFileSync(path.join(__dirname,'Fonts',file)).toString('base64')}) format('truetype');font-weight:100 900;font-display:swap;}`).join('\n');
const audio=JSON.parse(fs.readFileSync(path.join(__dirname,'Audio/catalog.json'),'utf8')).map(a=>{const data=fs.readFileSync(path.join(__dirname,'Audio',a.file));return {...a,credit:a.credit||'Kenney',license:a.license||'CC0',url:a.url||'https://kenney.nl/assets/rpg-audio',bytes:data.length,src:'data:'+a.mime+';base64,'+data.toString('base64')};});
modules.push('land-carve','outside-exports','height-relief','book-design','book-epub','map-loop-export','example-aster','example-wayfarer','example-worlds');
// The page holds each typeface once, in its style sheet. Scripts read it from there.
let js='const JAGO_STARTER_AUDIO='+JSON.stringify(audio)+";\nconst BUNDLED_FONT_CSS=document.getElementById('bundledFonts').textContent;\nconst BUNDLED_FONT_DATA=name=>BUNDLED_FONT_CSS.split(\"font-family:'\"+name+\"'\")[1].split('base64,')[1].split(')')[0];\n"+modules.map(n=>fs.readFileSync(path.join(web,n+'.js'),'utf8')).join('\n');
for(const [name,file] of fonts){const data=JSON.stringify(fs.readFileSync(path.join(__dirname,'Fonts',file)).toString('base64'));if(js.split(data).length!==2)throw Error(name+' should appear once in the scripts');js=js.replace(data,()=>'BUNDLED_FONT_DATA('+JSON.stringify(name)+')');}
new(require('vm').Script)(js);
let html=fs.readFileSync(path.join(web,'shell.html'),'utf8').replace('<style>',()=>'<style id="bundledFonts">'+fontCSS+'</style>\n<style>');
// The shared look comes first, then World's desks and dialogs, then World's own colours and parts.
const css=name=>fs.readFileSync(path.join(web,name+'.css'),'utf8').replace(/\r\n/g,'\n').replace(/url\((fonts\/[^)]+)\)/g,(_,file)=>'url(data:font/'+path.extname(file).slice(1)+';base64,'+fs.readFileSync(path.join(web,file)).toString('base64')+')');
html=html.replace('/*STYLE*/',()=>['look','features','world'].map(css).join('\n')).replace('<script>/*APP*/',()=>'<script>'+fs.readFileSync(path.join(__dirname,'Vendor/mediabunny.min.js'),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>\n<script>'+js.replace(/<\/script/gi,'<\\/script'));
const previewInjectionAt=html.lastIndexOf('</body>');html=html.slice(0,previewInjectionAt)+'<script>'+fs.readFileSync(path.join(__dirname,'project-preview.js'),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>'+html.slice(previewInjectionAt);
fs.writeFileSync(path.join(root,'Jago-Worldbuilding-Studio.html'),html);fs.writeFileSync(path.join(root,'index.html'),html);console.log('Offline HTML built with map assets and fonts.');






