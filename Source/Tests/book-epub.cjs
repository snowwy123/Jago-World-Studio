// SPDX-License-Identifier: MIT
// The world book as an EPUB. book-epub-check.py then reads the saved files the way an e-reader would.
const {chromium}=require('playwright'),a=require('node:assert/strict'),fs=require('fs'),path=require('path'),out=process.env.WORLD_TEST_OUTPUT||path.join(require('os').tmpdir(),'jago-world-epub');key=process.argv[2]||'aster';fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{const p=await b.newPage({viewport:{width:1440,height:900},acceptDownloads:true}),errors=[];p.setDefaultTimeout(25000);p.on('pageerror',e=>errors.push(e.stack));await p.goto(require('url').pathToFileURL(path.resolve(__dirname,'../../index.html')).href);await p.waitForFunction(()=>window.appReady&&window.worldShellReady);p.on('dialog',d=>d.accept());
await p.evaluate(()=>exportDialog());await p.locator('#bookOpen').click();a.ok(await p.evaluate(()=>$('#bookWritingOnly').disabled===!world.documents.length));await p.evaluate(k=>{$('#dialog').close();openExampleWorld(k)},key);await p.waitForFunction(()=>world.documents.length>3);
await p.evaluate(()=>exportDialog());await p.locator('#bookOpen').click();await p.waitForFunction(()=>/MB/.test($('#bookStatus').textContent));await p.locator('#bookAuthor').fill('A & B <Writers>');
const save=async name=>{const w=p.waitForEvent('download');await p.locator('#bookEpub').click();const d=await w;a.match(d.suggestedFilename(),/\.epub$/);await d.saveAs(path.join(out,name));await p.waitForFunction(()=>!$('#bookEpub').disabled);};
await save('World.epub');await p.screenshot({path:path.join(out,'Designer.png')});
for(const look of ['dossier','modern']){await p.locator('[data-book-look="'+look+'"]').click();await save('World-'+look+'.epub');}
await p.locator('#bookWritingOnly').check();await p.waitForTimeout(400);await p.waitForFunction(()=>/MB/.test($('#bookStatus').textContent));await save('Story.epub');await p.screenshot({path:path.join(out,'Designer-story.png')});
a.deepEqual(errors,[]);console.log('EPUB saved: '+out);}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1);});
