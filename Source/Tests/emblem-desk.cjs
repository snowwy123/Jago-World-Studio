// SPDX-License-Identifier: MIT
// Emblems: every choice draws, words are used, saved work from before is untouched, and exports carry their lettering.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright'), assert = require('node:assert/strict'), path = require('node:path'), url = require('node:url'), fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage({ viewport: { width: 1400, height: 950 }, acceptDownloads: true }), errors = [];
  p.on('pageerror', (e) => errors.push(e.stack));
  p.on('dialog', (d) => d.accept());
  await p.goto(url.pathToFileURL(path.resolve(__dirname, '../../index.html')).href);
  await p.waitForFunction(() => window.JagoWorld?.seededEmblem);
  const facts = await p.evaluate(() => {
    const bad = [], base = seededEmblem('check'), C = EmblemArtist.choices, test = (e, n) => {
      const s = emblemSVG(e), d = new DOMParser().parseFromString(s, 'image/svg+xml'), ids = [...d.querySelectorAll('[id]')].map((x) => x.id);
      if (/NaN|undefined|Infinity/.test(s) || d.querySelector('parsererror')) bad.push(n);
      if (new Set(ids).size !== ids.length) bad.push(n + ' ids');
    };
    for (const [k, list] of Object.entries(C)) for (const v of list) test({ ...base, look: { ...base.look, [k]: v, motto: 'A <bold> & true "word"' } }, k + ' ' + v);
    for (const frame of C.frame) for (const finish of C.finish) for (const around of C.around) test({ ...base, look: { ...base.look, frame, finish, around, motto: 'Hold' } }, [frame, finish, around].join());
    for (let i = 0; i < 200; i++) test(seededEmblem('s' + i), 'sweep ' + i);
    const w = blankWorld(); upgradeWorld(w);
    const f = newEntry('Faction', 'House Greywolf'); f.id = 'grey'; f.summary = 'A noble house in blue and silver. Their motto: "Winter keeps us".';
    w.entries = [f];
    const old = { id: 'old', name: 'Old one', shape: 'shield', division: 'quarters', charge: 'star', base: '#315e50', second: '#d6b166', ink: '#fff4d8', scale: 1, border: 6 };
    w.emblems = [old];
    JagoWorld.setWorld(w);
    const m = emblemFromWords(f, seededEmblem('x')).emblem, refuse = (c) => { const x = clone(world); x.emblems[0].look = { ...base.look, ...c }; try { validateProject(x); return false; } catch { return true; } };
    return { bad, symbols: C.charge.length, m, old: emblemSVG(old) === emblemFirst(old), refuses: refuse({ charge: 'x"' }) && refuse({ trim: 'red' }) && refuse({ motto: 'x'.repeat(60) }) && !refuse({}), same: JSON.stringify({ ...seededEmblem('q'), id: 0 }) === JSON.stringify({ ...seededEmblem('q'), id: 0 }) };
  });
  assert.deepEqual(facts.bad, []);
  assert(facts.symbols > 60 && facts.old && facts.refuses && facts.same, JSON.stringify({ ...facts, m: 0 }));
  assert.deepEqual([facts.m.look.charge, facts.m.look.motto, facts.m.look.around, facts.m.base], ['wolf', 'Winter keeps us', 'helm', '#23477a']);
  await p.evaluate(() => openEmblemWorkshop('grey'));
  await p.click('[data-pick=charge][data-value=bear]');
  await p.fill('#emblemFind', 'justice');
  assert.equal(await p.locator('[data-pick=charge]:visible').count(), 1);
  await p.fill('#emblemFind', '');
  for (const t of ['shape', 'field', 'around', 'colours']) { await p.click(`[data-part=${t}]`); await p.waitForFunction(() => [...document.querySelectorAll('#emblemParts .portrait-tile')].every((x) => x.querySelector('img'))); await p.click('#emblemShuffleTab'); }
  await p.click('#emblemBack');
  const [svg] = await Promise.all([p.waitForEvent('download'), p.click('#emblemSvg')]), text = fs.readFileSync(await svg.path(), 'utf8');
  assert(text.includes('Winter keeps us') && text.includes("font-family:'Cinzel'"));
  const [png] = await Promise.all([p.waitForEvent('download'), p.click('#emblemPng')]);
  assert(fs.statSync(await png.path()).size > 20000);
  await p.click('#emblemSave');
  await p.waitForFunction(() => world.emblems.length === 2 && !$('#dialog').open);
  assert(await p.evaluate(() => { const e = world.emblems[1]; validateProject(clone(world)); return e.look && EMBLEM_CHARGES.includes(e.charge) && entry('grey').references.includes(e.assetId) && world.assets.some((a) => a.id === e.assetId); }));
  // Opening the owner again edits the same emblem; an emblem from before is only replaced when saved.
  await p.evaluate(() => openEmblemWorkshop('grey'));
  await p.click('#emblemSave');
  await p.waitForFunction(() => !$('#dialog').open);
  assert.equal(await p.evaluate(() => world.emblems.length), 2);
  await p.evaluate(() => openEmblemWorkshop());
  await p.click('[data-part=saved]');
  await p.click('[data-open=old]');
  await p.waitForFunction(() => emblemDraft?.id === 'old');
  assert(await p.evaluate(() => emblemDraft.look.field === 'quarters' && !world.emblems[0].look));
  assert.deepEqual(errors, []);
  console.log('emblems ok: ' + (facts.symbols - 2) + ' symbols, every choice draws');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
