// SPDX-License-Identifier: MIT
// Portraits: every choice draws, old portraits are untouched, words and family are used, and saving is safe.
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright'), assert = require('node:assert/strict'), path = require('node:path'), url = require('node:url');
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }), p = await b.newPage({ viewport: { width: 1400, height: 950 } }), errors = [];
  p.on('pageerror', (e) => errors.push(e.stack));
  p.on('dialog', (d) => d.accept());
  await p.goto(url.pathToFileURL(path.resolve(__dirname, '../../index.html')).href);
  await p.waitForFunction(() => window.JagoWorld?.portraitFromWords);
  const facts = await p.evaluate(() => {
    const bad = [], A = PortraitArtist, base = seededPortrait('check', {}), test = (a, n) => {
      const s = portraitArt(a), d = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + s + '</svg>', 'image/svg+xml');
      if (/NaN|undefined|Infinity/.test(s) || d.querySelector('parsererror')) bad.push(n);
      const ids = [...d.querySelectorAll('[id]')].map((x) => x.id);
      if (new Set(ids).size !== ids.length) bad.push(n + ' ids');
    };
    for (const people of A.choices.people) for (const art of A.choices.art) test({ ...base, skin: A.skins[people][0], look: { ...base.look, people, art } }, people + ' ' + art);
    for (const [k, list] of Object.entries(A.choices)) for (const v of list) for (const gaze of ['left', 'ahead', 'right']) test({ ...base, look: { ...base.look, gaze, [k]: v } }, k + ' ' + v + ' ' + gaze);
    for (let i = 0; i < 300; i++) test(seededPortrait('sweep' + i, {}), 'sweep ' + i);
    const old = { ...portraitDefaults({ id: 'x' }), hairStyle: 'curls', facialHair: 'beard', accessory: 'glasses' };
    const w = blankWorld(); upgradeWorld(w);
    const mk = (id, name, summary) => { const e = newEntry('Character', name); e.id = id; e.summary = summary; return e; };
    w.entries = [mk('a', 'Mira', 'A 34 year old elven ranger with long silver hair, green eyes and a scar.'), mk('b', 'Bram', 'An elderly dwarf blacksmith with a braided beard.'), mk('c', 'Pip', 'A cheerful child.'), mk('d', 'Vex', '')];
    w.familyLinks = [['a', 'c'], ['b', 'c']].map(([from, to], i) => ({ id: 'l' + i, from, to, role: 'parent', since: null, until: null, notes: '' }));
    w.entries[3].avatar = old;
    JagoWorld.setWorld(w);
    const words = Object.fromEntries(['a', 'b', 'c'].map((id) => [id, portraitFromWords(entry(id), seededPortrait(id, entry(id), { people: 'human' })).avatar]));
    for (const id of ['a', 'b']) entry(id).avatar = words[id];
    const child = portraitResemble({ ...words.c, seed: 'kid' }, portraitRelatives('c'));
    const kept = JSON.stringify(validateProject(clone(world)).entries[0].avatar) === JSON.stringify(entry('a').avatar), refuse = (f) => { const c = clone(world); f(c.entries[0].avatar); try { validateProject(c); return false; } catch { return true; } };
    return { bad, choices: A.choices.people.length, oldSame: portraitArt(old) === portraitArtFirst(old), words, child: child.look, kept, refuses: refuse((a) => (a.look.ears = '"><script>')) && refuse((a) => (a.look.eye = 'url(x)')) && refuse((a) => (a.look = [])), repeat: JSON.stringify(seededPortrait('same', {})) === JSON.stringify(seededPortrait('same', {})), mixed: portraitArt({ ...base, look: { ...base.look, people: 'human', hair: 'cropped', ears: 'fox' } }) !== portraitArt({ ...base, look: { ...base.look, people: 'human', hair: 'cropped', ears: 'round' } }) };
  });
  assert.deepEqual(facts.bad, []);
  assert(facts.choices >= 28 && facts.oldSame && facts.kept && facts.refuses && facts.repeat && facts.mixed, JSON.stringify({ ...facts, words: 0 }));
  const { a, b: smith, c } = facts.words;
  assert.deepEqual([a.look.people, a.look.hair, a.hair, a.look.eye, a.look.mark, a.look.wear], ['elf', 'long', '#f2eee4', '#5f7a45', 'scar', 'leather']);
  assert.deepEqual([smith.look.people, smith.look.beard, smith.look.wear, smith.look.age], ['dwarf', 'braided beard', 'apron', 'elder']);
  assert.deepEqual([c.look.age, c.look.mood], ['child', 'laughing']);
  assert(['elf', 'dwarf'].includes(facts.child.people));
  // By hand: open, choose, shuffle, save, undo.
  await p.evaluate(() => { selectedEntry = 'c'; view = 'entries'; render(); openPortrait('c'); });
  await p.click('[data-pick=people][data-value=foxkin]');
  await p.click('[data-pick=ears][data-value=rabbit]');
  await p.click('[data-part=clothes]');
  await p.click('[data-pick=wear][data-value=robe]');
  await p.click('[data-colour=shirt] >> nth=3');
  await p.waitForFunction(() => [...document.querySelectorAll('#portraitParts .portrait-tile')].every((x) => x.querySelector('img')));
  await p.click('#portraitShuffleTab');
  await p.click('#portraitFamily');
  await p.click('#portraitShuffle');
  await p.click('#portraitSuit');
  assert(/child/.test(await p.textContent('#portraitSaid')));
  await p.click('#portraitSave');
  assert(await p.evaluate(() => !!entry('c').avatar.look && !!document.querySelector('.portrait-list-thumb img')));
  await p.evaluate(() => undo());
  assert(await p.evaluate(() => !entry('c').avatar));
  // A portrait from before opens as it was, and only changes when asked and saved.
  await p.evaluate(() => openPortrait('d'));
  await p.click('#portraitRedraw');
  assert.deepEqual(await p.evaluate(() => [portraitDraft.look.hair, portraitDraft.look.beard, portraitDraft.look.mark, !!entry('d').avatar.look]), ['curls', 'full beard', 'glasses', false]);
  await p.evaluate(() => { $('#dialog').close(); batchPortraitDialog(); });
  await p.check('#portraitBatchOld');
  await p.click('#portraitBatchSave');
  assert(await p.evaluate(() => world.entries.every((e) => e.avatar?.look)));
  assert.deepEqual(errors, []);
  console.log('portraits ok: ' + facts.choices + ' peoples, every choice draws');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
