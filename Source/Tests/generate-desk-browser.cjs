const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright'), assert = require('node:assert/strict'), path = require('path'), url = require('url');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url.pathToFileURL(path.resolve(__dirname, '../../index.html')).href);
    await p.waitForFunction(() => window.appReady && window.worldShellReady);
    await p.evaluate(() => navigate('maps'));
    await p.evaluate(() => { world.personalPresets ??= []; });
    const before = await p.evaluate(() => JSON.stringify(world));
    await p.getByRole('button', { name: 'Generate map' }).last().click();
    await p.locator('#gdPicture svg').waitFor();
    assert.equal(await p.evaluate(() => JSON.stringify(world)), before, 'previewing changes nothing');
    /* Every starter has a card and a picture, and every older control survives. */
    assert.deepEqual(await p.evaluate(() => Object.values(GENERATE_GROUPS).flatMap((g) => Object.keys(g)).filter((k) => !JAGO_GENERATION_PRESETS[k] || !STARTER_THUMBS[k])), []);
    assert.deepEqual(await p.evaluate(() => Object.entries(JAGO_GENERATION_PRESETS).filter(([k, v]) => !v.hidden && !Object.values(GENERATE_GROUPS).some((g) => g[k])).map(([k]) => k)), []);
    for (const id of ['xgenKind', 'siteBlankCanvas', 'jagoGenerationPreset', 'xgen-settlements', 'liveCityScale', 'wrCompareSeeds']) assert.equal(await p.evaluate((id) => !!document.getElementById(id) || !!document.querySelector('[data-action="' + id + '"]'), id), true, id);
    await p.getByRole('button', { name: 'Space', exact: true }).click();
    await p.locator('[data-starter=system]').click();
    await p.waitForFunction(() => generationPreview?.map.kind === 'system');
    await p.selectOption('#mhGenerateTarget', 'new');
    const maps = await p.evaluate(() => world.maps.length);
    await p.locator('#dialog [data-action=n-generate]').click();
    await p.waitForFunction((n) => world.maps.length === n + 1, maps);
    assert.deepEqual(await p.evaluate(() => currentMap().objects.filter((o) => /^(Planet|Star|Settlement) \d+$/.test(o.label || '')).length), 0, 'places are named');
    /* Names can be left off. */
    await p.getByRole('button', { name: 'Generate map' }).last().click();
    await p.locator('[data-starter]').first().waitFor();
    await p.getByRole('button', { name: 'World & land' }).click();
    await p.locator('[data-starter=worldmap]').click();
    await p.locator('#newMapNames').uncheck();
    await p.locator('#dialog [data-action=n-generate]').click();
    await p.waitForFunction(() => !document.querySelector('#dialog').open && currentMap().kind === 'world');
    assert.equal(await p.evaluate(() => currentMap().objects.some((o) => o.waterLabel)), false);
    await p.evaluate(() => validateProject(JSON.parse(JSON.stringify(world))));
    assert.deepEqual(errors, []);
    console.log('ok: starters, live preview, destinations and naming');
  } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
