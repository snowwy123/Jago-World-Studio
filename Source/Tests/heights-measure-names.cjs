// SPDX-License-Identifier: MIT
// Contour controls, the Measure tool and names that follow a sound. Pass an earlier index.html to compare old maps.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  shots = process.env.SHOTS;

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' }),
    checks = [];
  try {
    const open = async (file) => {
      const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      p.errors = [];
      p.on('pageerror', (e) => p.errors.push(e.message));
      await p.goto('file:///' + path.resolve(file).replaceAll('\\', '/'));
      await p.waitForFunction(() => window.appReady && window.worldShellReady);
      await p.waitForTimeout(800);
      return p;
    };
    const p = await open(path.join(__dirname, '../../index.html'));
    if (process.argv[2]) {
      const old = await open(process.argv[2]);
      const draw = (page) => page.evaluate(() => {
        const out = {};
        for (const style of ['atlas', 'plan', 'painted', 'engraved']) {
          const m = clone(world.maps[0]);
          m.cartographyStyle = style;
          out[style] = mapSVG(m, { exporting: true });
        }
        out.names = ['common', 'elven', 'shadow'].map((culture) => ['person', 'city', 'territory'].map((kind) => generateWorldNames({ culture, kind, seed: 'same', count: 20 })));
        return JSON.stringify(out);
      });
      const file = await old.evaluate(() => JSON.stringify(world));
      await p.evaluate((t) => { world = validateProject(JSON.parse(t)); render(); }, file);
      assert.equal(await draw(p), await draw(old));
      checks.push('Earlier maps and names are unchanged');
    }

    await p.evaluate(() => mutate(() => {
      const m = makeMap('Test land');
      world.maps.push(m);
      selectedMap = m.id;
      installGeneratedMap(m, { kind: 'world', seed: 'height-test', style: 'continent', count: 1, coverage: 75, roughness: 60, mountains: 60, forests: 40, rivers: 4, relief: 75, settlements: 6 });
      m.cartographyStyle = 'painted';
      view = 'maps';
      mapInspectorTab = 'style';
      mapInteractionMode = 'edit';
    }));
    const saved = () => p.evaluate(() => JSON.stringify(currentMap()));

    /* Height */
    const start = await saved();
    await p.locator('#heightDesk summary').click();
    await p.locator('#heightLines').check();
    await p.locator('#heightNumbers').check();
    const set = (id, value) => p.locator('#' + id).evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, value);
    await set('heightCount', '14');
    await set('heightEvery', '2');
    await set('heightTint', '80');
    assert.equal(await p.locator('#mapStage [data-height]').count(), 13);
    assert.ok((await p.locator('#mapStage text[paint-order]').allTextContents()).some((t) => /^\d+$/.test(t)));
    const lines = await p.evaluate(() => {
      // A cone makes one ring per level, and a gap in the land never leaves a broken join.
      const cols = 30, rows = 24, height = [], land = [];
      for (let i = 0; i < cols * rows; i++) { height.push(Math.max(0.01, 0.95 - Math.hypot((i % cols) - 14.5, Math.floor(i / cols) - 11.5) / 13)); land.push(true); }
      const rings = [0.3, 0.5, 0.7].map((l) => JagoWorld.heightLines({ cols, rows, height, land }, l).map((x) => x.closed));
      return { rings };
    });
    assert.deepEqual(lines.rings, [[true], [true], [true]]);
    if (shots) await p.screenshot({ path: shots + '/height.png' });
    assert.ok(await p.evaluate(() => validateProject(JSON.parse(JSON.stringify(world))).maps.at(-1).contours.count === 14));
    assert.match(await p.evaluate(() => { const w = clone(world); w.maps.at(-1).contours.count = 9999; try { validateProject(w); return ''; } catch (e) { return e.message; } }), /height/);
    for (let i = 0; i < 5; i++) await p.locator('#bar [data-action=undo]').click();
    assert.equal(await saved(), start);
    checks.push('Height lines, numbers and colours work in any style and undo');

    /* Measure */
    await p.locator('.map-toolbar [data-tool=measure]').click();
    await p.locator('#measureUnit').fill('miles');
    await p.locator('#measureUnit').press('Tab');
    await p.locator('#measureAcross').fill('800');
    await p.locator('#measureAcross').press('Tab');
    const spots = await p.evaluate(() => {
      const m = currentMap(), towns = m.objects.filter((o) => o.kind === 'symbol' && onLand(m, [o.x, o.y]));
      let best = null;
      for (const a of towns) for (const b of towns) {
        const w = a !== b && JagoWorld.findWay(m, [a.x, a.y], [b.x, b.y], 'walk');
        if (w?.points && (!best || w.points.length > best.n)) best = { n: w.points.length, a: [a.x, a.y], b: [b.x, b.y], wet: w.points.filter((q) => !m.grid.land[Math.floor(q[1] / m.height * m.grid.rows) * m.grid.cols + Math.floor(q[0] / m.width * m.grid.cols)]).length };
      }
      const sea = m.grid.land.map((l, i) => (l ? -1 : i)).filter((i) => i >= 0), at = (i) => [(i % m.grid.cols + .5) * m.width / m.grid.cols, (Math.floor(i / m.grid.cols) + .5) * m.height / m.grid.rows];
      return { ...best, screen: [best.a, best.b].map(([x, y]) => { const q = document.querySelector('#mapStage svg').createSVGPoint(); q.x = x; q.y = y; const s = q.matrixTransform(document.querySelector('#mapStage svg').getScreenCTM()); return [s.x, s.y]; }), ship: JagoWorld.findWay(m, at(sea[0]), at(sea.at(-1)), 'ship').points?.length, wrong: JagoWorld.findWay(m, best.a, best.b, 'ship').blocked };
    });
    assert.ok(spots.n > 4 && spots.wet === 0);
    assert.ok(spots.ship > 4);
    assert.match(spots.wrong, /water/);
    for (const s of spots.screen) await p.mouse.click(...s);
    const read = async () => { const t = await p.locator('#measureResult').textContent(); return [parseFloat(t.replace(/,/g, '')), t]; };
    const straight = await read(), dx = Math.hypot(spots.a[0] - spots.b[0], spots.a[1] - spots.b[1]) * 800 / (await p.evaluate(() => currentMap().width));
    assert.ok(Math.abs(straight[0] - dx) < dx * 0.02 + 1, straight[1] + ' vs ' + dx);
    await p.locator('#measureFind').check();
    const found = await read();
    assert.ok(found[0] >= straight[0] - 1);
    assert.match(found[1], /miles · about .+(day|hour)/);
    if (shots) await p.screenshot({ path: shots + '/measure.png' });
    const before = await p.evaluate(() => currentMap().objects.length);
    await p.locator('[data-action=measure-keep]').click();
    assert.equal(await p.evaluate(() => currentMap().objects.length), before + 1);
    await p.evaluate(() => validateProject(JSON.parse(JSON.stringify(world))));
    await p.locator('#bar [data-action=undo]').click();
    assert.equal(await p.evaluate(() => currentMap().objects.length), before);
    assert.deepEqual(await p.evaluate(() => [1 / 1000, 0.5, 1, 12.4].map(JagoWorld.journeyTime)), ['about 1 min', 'about 4 hours', 'about 1 day', 'about 12 days']);
    checks.push('Measure reads distance and time, keeps to the land and becomes a route');

    /* Names */
    const names = await p.evaluate(() => {
      const samples = 'Aldwyn, Aldric, Edwyn, Edric, Godwyn, Godric, Osric, Oswyn', learned = generateWorldNames({ samples, seed: 's', count: 30 }).map((n) => n.name);
      return { learned, copied: learned.filter((n) => samples.toLowerCase().includes(n.toLowerCase())), again: JSON.stringify(learned) === JSON.stringify(generateWorldNames({ samples, seed: 's', count: 30 }).map((n) => n.name)), sounds: Object.keys(NAME_CULTURES).filter((k) => k.startsWith('sound-')).map((culture) => generateWorldNames({ culture, seed: 'a', count: 12 }).map((n) => n.name)), few: (() => { try { generateWorldNames({ samples: 'One, Two' }); return ''; } catch (e) { return e.message; } })() };
    });
    console.log(JSON.stringify(names));
    assert.ok(names.learned.length >= 5 && names.again);
    assert.match(names.few, /four/);
    assert.ok(names.sounds.every((l) => l.length === 12));
    await p.evaluate(() => JagoWorld.openNameWorkshop());
    await p.locator('#workshopNameSamples').fill('Tamsin, Tobren, Marlow, Merrin, Corvane, Tressa, Morwen');
    if (shots) await p.screenshot({ path: shots + '/names.png' });
    /* New maps arrive already named, so clear a few to see them offered. */
    await p.evaluate(() => currentMap().objects.filter((o) => o.kind === 'symbol' && ['town', 'capital', 'port', 'village', 'city'].includes(o.symbol)).forEach((o, i) => { o.label = o.displayName = 'Settlement ' + (i + 1); }));
    await p.locator('[data-action=names-for-map]').click();
    assert.match(await p.locator('#dialogBody').textContent(), /no name yet/);
    await p.locator('[data-action=names-map-apply]').click();
    const labels = await p.evaluate(() => currentMap().objects.filter((o) => o.kind === 'symbol' && ['town', 'port', 'capital', 'ruin'].includes(o.symbol)).map((o) => o.label));
    assert.ok(labels.length && labels.every(Boolean));
    assert.equal(new Set(labels).size, labels.length);
    assert.deepEqual(p.errors, []);
    checks.push('Names follow examples or a sound, and can fill a whole map');
    console.log(JSON.stringify({ ok: true, checks }, null, 1));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
