import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium, firefox, webkit } from 'playwright';
import { watchRuntimeServices } from './static-requests.mjs';

const base = process.env.ATLAS_URL;
if (!base) throw new Error('Run through with-preview.mjs');
const splash = page => page.locator('#splash-dialog');
const worldBytes = await readFile(new URL('../public/data/myth-world.json', import.meta.url));
const worldVersion = createHash('sha256').update(worldBytes).digest('hex');
const world = JSON.parse(worldBytes);
const brokenWorlds = [
  ['404', { status: 404 }],
  ['invalid JSON', { body: '{' }],
  ['empty object', { json: {} }],
  ['missing revision', { json: { ...world, revision: undefined } }],
  ['missing coordinate note', { json: { ...world, coordinate_note: undefined } }],
  ['wrong chapter order', { json: { ...world, stages: [...world.stages].reverse() } }],
  ['previous revision', { json: { ...world, revision: 'previous-release' } }],
];

async function verifyBootFailures(context) {
  for (const [index, [label, response]] of brokenWorlds.entries()) {
    const page = await context.newPage();
    const url = `${base}?chapter=01&lang=zh&${index % 2 ? 'nosplash' : 'splash=1'}#world`;
    try {
      await page.route('**/data/myth-world.json*', async route => {
        const version = new URL(route.request().url()).searchParams.get('v');
        await route.fulfill(version === worldVersion ? { contentType: 'application/json', ...response } : { status: 409 });
      }, { times: 1 });
      const dataResponse = page.waitForResponse(request => new URL(request.url()).pathname.endsWith('/data/myth-world.json'));
      await page.goto(url);
      assert.equal(new URL((await dataResponse).url()).searchParams.get('v'), worldVersion, 'World data URL matches the build content');
      const retry = page.getByRole('button', { name: '重新加载' });
      await retry.waitFor();
      assert.ok(await retry.evaluate(button => button === document.activeElement), label);
      await page.locator('#splash-placeholder').click();
      await page.keyboard.press('Escape');
      assert.ok(await retry.isVisible() && await retry.isEnabled(), label);
      if (index < 2) {
        await retry.click();
        if (index === 0) {
          await page.locator('#splash-enter').filter({ hasText: '进入网站' }).press('Enter');
          await splash(page).waitFor({ state: 'detached' });
        }
        await page.locator('.brand-replay').waitFor();
        const expected = new URL(url);
        const actual = new URL(page.url());
        assert.equal(actual.pathname, expected.pathname, 'Reload preserves the Pages base path');
        assert.equal(actual.hash, expected.hash, 'Reload preserves the anchor');
        assert.deepEqual([...actual.searchParams].sort(), [...expected.searchParams].sort(), 'Reload preserves the query parameters');
      }
    } finally {
      await page.close();
    }
  }

  const slowPage = await context.newPage();
  let releaseResponse;
  const pendingResponse = new Promise(resolve => { releaseResponse = resolve; });
  try {
    await slowPage.route('**/data/myth-world.json*', async route => {
      await pendingResponse;
      await route.abort().catch(() => {});
    });
    await slowPage.goto(`${base}?nosplash`, { waitUntil: 'domcontentloaded' });
    await slowPage.getByRole('button', { name: '重新加载' }).waitFor({ timeout: 30_000 });
    assert.equal(await slowPage.locator('.brand-replay').count(), 0);
  } finally {
    releaseResponse();
    await slowPage.close();
  }
}

for (const name of (process.env.ATLAS_BROWSERS || 'chromium,webkit').split(',')) {
  const browser = await ({ chromium, firefox, webkit }[name]).launch();
  try {
    const errors = [];
    const monitor = page => page.on('pageerror', error => errors.push(error.message));
    const openSplash = async (context, path = '') => {
      const page = await context.newPage();
      monitor(page);
      await page.goto(`${base}${path}`);
      await splash(page).waitFor({ state: 'visible', timeout: 15000 });
      assert.equal(await page.evaluate(() => document.documentElement.dataset.splash), 'active', 'Splash marks the document while it is open');
      return page;
    };
    const dismissGuide = async page => {
      if (await page.locator('.onboarding-skip').count()) await page.locator('.onboarding-skip').click();
    };

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const unexpectedRequests = watchRuntimeServices(context);

    // 1. First visit: any click in the window ends the opening.
    const page = await openSplash(context);
    await page.mouse.click(640, 300);
    await splash(page).waitFor({ state: 'detached', timeout: 15000 });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.splash), 'done', 'Click-anywhere marks the splash done');
    assert.ok(await page.evaluate(() => localStorage.getItem('shanhai-splash:v12:seen') === '1'), 'Click-anywhere records the seen marker');
    await page.locator('.brand-replay').waitFor();
    await dismissGuide(page);

    // 2. A corner click works the same as a centre click.
    await page.evaluate(() => { window.__splashMarker = 'kept'; document.body.dataset.splashMarker = 'kept'; });
    await page.locator('.brand-replay').click();
    await splash(page).waitFor({ state: 'visible', timeout: 15000 });
    await page.mouse.click(8, 8);
    await splash(page).waitFor({ state: 'detached', timeout: 15000 });
    assert.equal(await page.evaluate(() => window.__splashMarker), 'kept', 'Replay click does not remount the app');
    assert.equal(await page.locator('body').getAttribute('data-splash-marker'), 'kept');
    await page.close();

    // 3. The enter button and Escape keep working.
    const buttonPage = await openSplash(context, '?splash=1');
    assert.ok(await buttonPage.locator('#splash-enter').evaluate(button => button === document.activeElement), 'The enter action receives focus');
    await buttonPage.keyboard.press('Enter');
    await splash(buttonPage).waitFor({ state: 'detached', timeout: 15000 });
    assert.equal(await buttonPage.evaluate(() => document.documentElement.dataset.splash), 'done', 'Enter button still closes the splash');
    await buttonPage.close();

    const escapePage = await openSplash(context, '?splash=1');
    await escapePage.keyboard.press('Escape');
    await splash(escapePage).waitFor({ state: 'detached', timeout: 15000 });
    assert.equal(await escapePage.evaluate(() => document.documentElement.dataset.splash), 'done', 'Escape still closes the splash');
    await escapePage.close();

    // 4. Explicit skip, deep links and reduced motion never open the dialog.
    for (const [label, path] of [['?splash=0', '?splash=0'], ['deep link', '?chapter=01&lang=zh']]) {
      const skipPage = await context.newPage();
      monitor(skipPage);
      await skipPage.goto(`${base}${path}`);
      await skipPage.locator('.brand-replay').waitFor();
      await skipPage.waitForTimeout(400);
      assert.equal(await splash(skipPage).count(), 0, `${label} skips the splash`);
      assert.equal(await skipPage.evaluate(() => document.documentElement.dataset.splash), 'done');
      await skipPage.close();
    }

    const reduced = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    const reducedPage = await reduced.newPage();
    monitor(reducedPage);
    await reducedPage.goto(base);
    await reducedPage.locator('.brand-replay').waitFor();
    await reducedPage.waitForTimeout(400);
    assert.equal(await splash(reducedPage).count(), 0, 'Reduced motion skips the splash');
    await reduced.close();

    // 5. The bookplate is the only entry into the opening film.
    const filmPage = await context.newPage();
    monitor(filmPage);
    await filmPage.goto(`${base}?splash=0`);
    const bookplate = filmPage.locator('.bookplate-link');
    await bookplate.scrollIntoViewIfNeeded();
    const href = await bookplate.getAttribute('href');
    assert.ok(href && href.endsWith('opening-film.html'), 'The bookplate links to the opening film');
    await Promise.all([filmPage.waitForURL(/opening-film\.html$/, { timeout: 20000 }), bookplate.click()]);
    assert.equal(await filmPage.title(), '山海寻踪 · 开篇影像', 'The film keeps its own title');
    assert.equal(await filmPage.locator('a.back-home').getAttribute('href'), './', 'The film links back to the atlas');
    await filmPage.locator('#skipMin').click();
    await filmPage.locator('.bookplate-link').waitFor({ timeout: 20000 });
    assert.equal(await filmPage.locator('a.back-home').count(), 0, 'Skip returns to the atlas');
    await filmPage.close();

    await verifyBootFailures(context);
    assert.deepEqual(unexpectedRequests, [], 'The app does not request a runtime API or online tiles');
    await context.close();
    assert.deepEqual(errors, []);
    console.log(`PASS ${name}: splash controls, replay without remount, malformed and stale world data, startup deadline, and reload with deep links`);
  } finally {
    await browser.close();
  }
}
