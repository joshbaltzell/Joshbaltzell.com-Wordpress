// Browser regressions against a running Local WordPress site. From the repo root:
// npm install --prefix tests --no-save --no-package-lock playwright@1.60.0
// (cd tests && npx playwright install chromium)
// node --test tests/cabinet-browser.cjs
// Set CABINET_SITE_URL to use a different local fixture with two batches of published posts.
const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');

const home = process.env.CABINET_SITE_URL || 'http://localhost:10058/';
let browser;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

test('a keyboard hatch pull leaves the first new card visible after its pile settles', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'no-preference' });
  try {
    await page.goto(home);
    const pile = page.locator('[data-cabinet-stack] .pile');
    const lever = page.locator('[data-cabinet-hatch] button');
    await lever.waitFor({ state: 'visible' });
    const beforePull = await pile.locator('> li:not([hidden])').count();
    assert.ok(beforePull > 0 && beforePull < await pile.locator('> li').count(), 'fixture needs two batches');
    const target = pile.locator('> li').nth(beforePull).locator('.blk__link');
    await lever.focus();
    await lever.press('Enter');
    await page.waitForFunction((link) => link === document.activeElement, await target.elementHandle(), { timeout: 15000 });

    // After focus transfers, allow the scroll and moving physics bodies to finish.
    // A check on the very first frame missed a card that subsequently slid above the viewport.
    await page.waitForFunction((link) => {
      const rect = link.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    }, await target.elementHandle());
    await page.waitForTimeout(1000);
    assert.ok(await target.evaluate((link) => {
      const rect = link.getBoundingClientRect();
      return document.activeElement === link && rect.top < window.innerHeight && rect.bottom > 0;
    }), 'the focused card must remain on screen');
  } finally {
    await page.close();
  }
});

test('PageDown during the final hatch pull leaves keyboard focus on the lever', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
  try {
    await page.addInitScript(() => localStorage.setItem('jb-view', 'pile'));
    await page.goto(home);
    const rack = page.locator('[data-cabinet-stack] .rack');
    const lever = page.locator('[data-cabinet-hatch] button');
    const cards = rack.locator('.pile > li');
    const remaining = () => rack.locator('.pile > li[hidden]').count();
    await lever.waitFor({ state: 'visible' });
    const batch = await rack.locator('.pile > li:not([hidden])').count();
    assert.ok(batch > 0 && await remaining() > 0, 'fixture needs two batches');
    while (await remaining() > batch) {
      const next = cards.nth(await cards.count() - await remaining()).locator('.blk__link');
      await lever.press('Enter');
      await page.waitForFunction(link => document.activeElement === link, await next.elementHandle());
    }

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.querySelector('[data-cabinet-stack] .rack').__stack.state().motion);
    await lever.press('Enter');
    await page.keyboard.press('PageDown');
    // Let the final arrivals and their focus handling finish.
    await page.waitForTimeout(5200);
    assert.equal(await remaining(), 0);
    assert.equal(await lever.getAttribute('aria-disabled'), 'true');
    assert.ok(await lever.evaluate(button => document.activeElement === button), 'the canceled reveal keeps the lever focused');
    await page.keyboard.press('Tab');
    await lever.waitFor({ state: 'hidden' });
  } finally {
    await page.close();
  }
});

test('switching to reduced motion during a draw awards one prize and preserves focus', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 }, reducedMotion: 'no-preference' });
  try {
    await page.goto(home);
    const button = page.locator('[data-draw-button]');
    const catalog = await page.locator('[data-draw-catalog]').evaluate(el => JSON.parse(el.textContent));
    assert.ok(catalog.length > 1, 'fixture needs more than one public prize');
    await button.focus();
    await button.press('Enter');
    assert.equal(await button.getAttribute('aria-disabled'), 'true');
    await button.evaluate(el => el.click());
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('[data-draw-button]').getAttribute('aria-disabled') !== 'true');

    const firstCycle = [];
    const tray = page.locator('.cabinet-draw__tray');
    const trayHeights = [];
    for (let i = 0; i < catalog.length; i++) {
      if (i) await button.press('Space');
      firstCycle.push(await page.locator('[data-draw-link]').getAttribute('href'));
      trayHeights.push((await tray.boundingBox()).height);
    }
    assert.deepEqual(firstCycle.sort(), catalog.map(entry => entry.url).sort());
    assert.ok(Math.max(...trayHeights) - Math.min(...trayHeights) <= 1, 'drawing a long title must leave the collection in place');
    assert.ok(await button.evaluate(el => document.activeElement === el));
  } finally {
    await page.close();
  }
});
