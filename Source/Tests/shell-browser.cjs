// SPDX-License-Identifier: MIT
// The page around the world: areas, pages, map tools, sliders, Undo, Find, appearances and window sizes.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' }),
    checks = [];
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } }),
      errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('file:///' + path.resolve(__dirname, '../../index.html').replaceAll('\\', '/'));
    await p.waitForFunction(() => window.appReady && window.worldShellReady);
    await p.waitForTimeout(1200);

    const tiny = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('svg') && e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.outerHTML.slice(0, 90))),
      wide = () => p.evaluate(() => document.querySelector('#main').scrollWidth - document.querySelector('#main').clientWidth);
    let pages = 0;
    for (const area of ['Home', 'Lore', 'Story', 'Time', 'Maps', 'Kit']) {
      await p.locator(`#tasks [data-area=${area}]`).click();
      const views = await p.evaluate(() => [...document.querySelectorAll('#nav [data-view]:not([hidden])')].map((b) => b.dataset.view));
      for (const id of views) {
        if (area !== 'Maps') await p.locator(`#nav [data-view=${id}]`).click();
        assert.equal(await p.evaluate(() => view), id);
        assert.deepEqual(await tiny(), [], id);
        assert.ok((await wide()) < 2, id + ' fits');
        pages++;
      }
    }
    assert.ok(pages >= 19);
    checks.push(pages + ' pages open from the bar and rail with readable text');

    await p.locator('#tasks [data-area=Maps]').click();
    for (const tab of ['style', 'assets', 'layers', 'motion']) {
      await p.locator(`.inspector-tabs [data-tab=${tab}]`).click();
      assert.equal(await p.evaluate(() => document.querySelector('#mapInspector').firstElementChild.className), 'inspector-tabs');
      assert.equal(await p.locator('.map-navigation #mapSelect').count(), 1);
      assert.deepEqual(await tiny(), [], tab);
    }
    const saved = () => p.evaluate(() => JSON.stringify(Object.entries({ ...world, updated: 0 }).sort((a, b) => (a[0] < b[0] ? -1 : 1)))),
      start = await saved(),
      row = p.locator('#mapInspector .slide:has(#nWeatherAmount)');
    await row.scrollIntoViewIfNeeded();
    const box = await row.boundingBox();
    await p.mouse.move(box.x + 20, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2, { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(200);
    assert.notEqual(await saved(), start);
    await p.locator('#bar [data-action=undo]').click();
    assert.equal(await saved(), start);
    checks.push('Map tabs stay in place; one slider drag is one Undo step');

    for (const name of ['texture', 'river', 'select']) {
      await p.locator(`.map-toolbar [data-tool=${name}]`).click();
      assert.equal(await p.evaluate(() => mapTool), name);
    }
    await p.locator('.wr-map-more>summary').click();
    for (const action of ['new-map', 'x-map-export']) assert.ok(await p.locator(`.wr-map-more [data-action=${action}]`).isVisible(), action);
    await p.locator('.wr-map-more>summary').click();
    await p.locator('[data-action=c-focus]').click();
    assert.equal(await p.locator('#mapInspector').isVisible(), false);
    await p.locator('[data-action=c-focus]').click();
    await p.locator('.map-navigation [data-mode=explore]').click();
    assert.equal(await p.locator('.map-toolbar').isVisible(), false);
    await p.locator('.map-navigation [data-mode=edit]').click();
    checks.push('Map tools, the tools menu, Hide settings and Explore work');

    await p.keyboard.press('Control+k');
    await p.keyboard.type('lantern harbour');
    await p.waitForTimeout(150);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => view + ':' + entry(selectedEntry)?.name), 'entries:Lantern Harbour');
    await p.keyboard.press('Control+k');
    await p.keyboard.type('gothic');
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('#finder[open]').count(), 0);
    checks.push('Find opens an entry by name');

    const looks = await p.evaluate(() => {
      const out = {};
      for (const key of Object.keys(APP_THEMES)) {
        world.appTheme = key;
        render();
        const lum = (c) => {
            const [r, g, b] = c.match(/[\d.]+/g).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          },
          ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
          s = getComputedStyle(document.querySelector('.editor')),
          q = getComputedStyle(document.querySelector('.list-item:not(.active) small'));
        out[key] = [ratio(lum(s.color), lum(s.backgroundColor)), ratio(lum(q.color), lum(s.backgroundColor))];
      }
      world.appTheme = 'jago';
      render();
      return out;
    });
    for (const [key, [text, quiet]] of Object.entries(looks)) assert.ok(text >= 7 && quiet >= 4.5, key + ' ' + text.toFixed(1) + ' ' + quiet.toFixed(1));
    checks.push(Object.keys(looks).length + ' appearances keep readable contrast');

    for (const [width, height] of [[1280, 720], [1024, 768], [760, 900]]) {
      await p.setViewportSize({ width, height });
      for (const id of ['home', 'entries', 'writing', 'maps', 'timeline', 'connections']) {
        await p.evaluate((v) => navigate(v), id);
        await p.waitForTimeout(80);
        assert.ok((await wide()) < 2, `${id} at ${width}`);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `page at ${width}`);
        assert.ok(await p.locator('#exportWorld').isVisible());
      }
    }
    checks.push('Main pages fit at 1280, 1024 and 760 wide');

    assert.deepEqual(errors, []);
    checks.push('No page errors');
    console.log(JSON.stringify({ ok: true, checks }, null, 1));
  } catch (e) {
    console.log(JSON.stringify({ ok: false, checks }), e.stack.slice(0, 900));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
