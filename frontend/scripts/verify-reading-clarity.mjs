import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = process.env.ATLAS_URL;
if (!base) throw new Error('Run through with-preview.mjs');

async function assertClear(page) {
  assert.equal(await page.locator('.blur-reveal-text:visible').evaluateAll(nodes =>
    nodes.filter(node => getComputedStyle(node).filter !== 'none' || node.hasAttribute('data-reveal-state')).length), 0);
}

for (const name of (process.env.ATLAS_BROWSERS || 'chromium,webkit').split(',')) {
  const browser = await ({ chromium, webkit }[name]).launch();
  try {
    for (const [width, locale] of [[320, 'zh'], [390, 'en'], [1440, 'zh']]) {
      const context = await browser.newContext({ viewport: { width, height: 850 }, hasTouch: width < 768 });
      await context.addInitScript(() => localStorage.setItem('shanhai-onboarding-v1', '1'));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`${base}?chapter=03&lang=${locale}&splash=0`);
      const caption = page.locator('.woodcut-caption');
      await caption.waitFor();
      assert.equal(await caption.locator('select').inputValue(), '03-05');
      assert.equal(await page.locator('.woodcut-route').count(), 1, 'Authored route is visible before playback');
      for (const position of [0, 300, 1000, 500, 0]) {
        await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), position);
        await assertClear(page);
      }
      await caption.getByRole('button').press('Enter');
      const drawer = page.locator('.detail-drawer');
      await drawer.waitFor();
      await drawer.locator('.detail-sources > summary').press('Enter');
      assert.equal(await drawer.locator('.detail-sources').evaluate(node => node.open), true);
      await assertClear(page);
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'hidden' });
      await page.locator('.global-search-trigger').click();
      await page.locator('.global-search-input').fill('精卫');
      await page.locator('.search-result').first().waitFor();
      await assertClear(page);
      await page.keyboard.press('Escape');
      await page.locator('.global-search-input').waitFor({ state: 'hidden' });
      const chooser = caption.getByRole('combobox');
      const other = await chooser.locator('option').evaluateAll(options => options.find(option => !option.disabled && option.value !== '03-05').value);
      await chooser.selectOption(other);
      assert.equal(await chooser.inputValue(), other);
      await caption.getByRole('button').press('Enter');
      await drawer.waitFor();
      await page.keyboard.press('Escape');
      await drawer.waitFor({ state: 'hidden' });
      assert.equal(await chooser.inputValue(), other, 'Closing the source drawer preserves the selected map location');
      await page.locator('.map-mode-switch button').nth(1).click();
      await page.locator('.geography-atlas').waitFor();
      await caption.waitFor({ state: 'detached' });
      await page.locator('.map-mode-switch button').first().click();
      await caption.waitFor();
      assert.equal(await caption.getByRole('combobox').inputValue(), other);
      await page.locator('.map-fullscreen').click();
      await page.locator('.is-map-fullscreen .woodcut-caption').waitFor();
      await page.locator('.map-fullscreen').click();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const playback = page.locator('.map-animation-choice select');
      await playback.selectOption('03-05');
      await page.locator('.myth-map-wrap.has-journey').waitFor();
      await page.locator('.woodcut-route').waitFor();
      assert.equal(await caption.getByRole('combobox').inputValue(), '03-05');
      assert.equal(await caption.getByRole('button').isEnabled(), true);
      await page.locator('canvas[data-paper-ready="true"]').waitFor();
      if (locale === 'zh') {
        await page.goto(`${base}?chapter=03&item=passage-nanshan-zhaoyao&lang=zh&splash=0`);
        await page.locator('.detail-drawer blockquote').filter({ hasText: '䧿山' }).waitFor();
        await assertClear(page);
        if (width === 1440) {
          await page.goto(`${base}?chapter=00&lang=zh&splash=0`);
          const scene = page.locator('.prologue-scene');
          const poster = scene.locator('.pangu-static-poster');
          await poster.waitFor();
          assert.equal(await poster.evaluate(node => getComputedStyle(node).objectFit), 'contain');
          const paper = () => scene.evaluate(node => getComputedStyle(node).backgroundImage);
          const before = await paper();
          assert.match(before, /myth-paper\.webp/);
          await page.getByRole('button', { name: '播放盘古序章' }).click();
          await scene.locator('.pangu-composition').waitFor();
          assert.equal(await paper(), before, 'The paper frame is unchanged when playback starts');
        }
      }
      assert.deepEqual(errors, []);
      await context.close();
    }
    console.log(`PASS ${name}: clear text on scroll/search/disclosure, map route, location, geography and fullscreen at 320/390/1440px`);
  } finally { await browser.close(); }
}
