import { clickPlaybackControl, openChapterRail } from './ui-controls.mjs';
import { BASE_PLAYBACK_RATE } from '../src/playback.js';
import assert from 'node:assert/strict';
import { access, mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import View from 'ol/View.js';
import Projection from 'ol/proj/Projection.js';

const { chromium } = await import(process.env.PLAYWRIGHT_PACKAGE ? pathToFileURL(process.env.PLAYWRIGHT_PACKAGE).href : 'playwright');
const output = new URL('../../output/qa/', import.meta.url);
await mkdir(output, { recursive: true });
const titles = ['盘古开天', '造人与补天', '三皇五氏', '炎黄', '五帝后期', '禹夏', '夏商之际', '周穆王西巡'];
const projection = new Projection({ code: 'mythic-plane', units: 'pixels', extent: [0, 0, 1200, 800] });
const failures = [];
const atlasUrl = `${(process.env.ATLAS_URL || 'http://127.0.0.1:5173').replace(/[?#].*$/, '').replace(/\/+$/, '')}/`;
async function enterAtlas(page, url) {
  const target = new URL(url);
  target.searchParams.set('splash', '0');
  await page.goto(target.href);
  await page.locator('.world-layout').waitFor();
  if (await page.locator('.onboarding-skip').count()) await page.locator('.onboarding-skip').click();
}
const catalog = JSON.parse(await readFile(new URL('../public/data/atlas/catalog.json', import.meta.url), 'utf8'));
const { beasts } = JSON.parse(await readFile(new URL('../public/data/myth-world.json', import.meta.url), 'utf8'));
const artworkManifest = JSON.parse(await readFile(new URL('../public/data/atlas/artwork-manifest.json', import.meta.url), 'utf8'));
const optimizedAssets = JSON.parse(await readFile(new URL('../src/optimized-assets.json', import.meta.url), 'utf8'));
const previews = JSON.parse(await readFile(new URL('../src/preview-assets.json', import.meta.url), 'utf8'));
const refinedArtwork = JSON.parse(await readFile(new URL('../src/refined-artwork.json', import.meta.url), 'utf8'));
const publishedArtwork = (artwork, variant = 'full') => (refinedArtwork[`/data/atlas/myth-icons/${artwork}`]?.[variant]?.path || previews[`/data/atlas/myth-icons/${artwork}`]?.[variant]?.path || optimizedAssets[`/data/atlas/myth-icons/${artwork}`]?.path || `/data/atlas/myth-icons/${artwork}`).slice(1);
const animations = JSON.parse(await readFile(new URL('../public/data/atlas/story-animations.json', import.meta.url), 'utf8'));
const journey = JSON.parse(await readFile(new URL('../public/data/atlas/kuafu-journey.json', import.meta.url), 'utf8'));
const panguSource = await readFile(new URL('../src/animations/PanguOpening.jsx', import.meta.url), 'utf8');
assert.match(panguSource, /const DURATION = 390;/);
const storyAnimationSource = await readFile(new URL('../src/animations/StoryAnimation.jsx', import.meta.url), 'utf8');
assert.match(storyAnimationSource, /data-hit-sun-position=/);
assert.match(storyAnimationSource, /playbackRateRef\.current/);
assert.equal(journey.event_id, '03-05');
assert.equal(journey.coordinate_system, 'diagram-units');
assert.equal(catalog.events.find(event => event.id === journey.event_id).geometry, null);
assert.ok(journey.nodes.find(node => node.id === 'end').position[1] < journey.nodes.find(node => node.id === 'marsh').position[1]);
assert.equal(journey.sprites.run.frames.length, 8);
for (const sheet of Object.values(journey.sprites)) await access(new URL(`../public${sheet.url}`, import.meta.url));
for (const landscape of journey.landscapes || []) await access(new URL(`../public${landscape.image}`, import.meta.url));
assert.equal(journey.nodes.find(node => node.id === 'marsh').unreached, true, 'Great Marsh stays unreached');
assert.deepEqual(journey.landscapes.map(landscape => landscape.id), ['rivers-scene', 'marsh-scene']);
assert.deepEqual(animations.stories.find(story => story.id === '03-04').landmarks.map(landmark => landmark.id), ['west-mountain', 'east-sea']);
assert.equal(animations.stories.find(story => story.id === '05-01').landmarks[0].mode, 'channel');
const animatedChapters = new Set([...animations.stories.map(story => story.stage_id), journey.stage_id]);
for (const chapterId of ['01', '02', '03', '04', '05', '06', '07']) assert.ok(animatedChapters.has(chapterId), `chapter ${chapterId} has a story animation`);
const nuwaStory = animations.stories.find(story => story.id === '01-02');
assert.equal(nuwaStory.kind, 'creation');
assert.equal(nuwaStory.sheet.frames.length, 6);
assert.equal(nuwaStory.size_ratio, 0.28);
assert.equal(nuwaStory.origin[0], catalog.events.find(event => event.id === '01-02').properties.layout_hint[0]);
await access(new URL(`../public${nuwaStory.sheet.url}`, import.meta.url));
const suirenStory = animations.stories.find(story => story.id === '02-04');
assert.equal(suirenStory.sheet.frames.length, 6);
assert.equal(suirenStory.sheet.url, '/data/atlas/myth-icons/animations/suiren-after-fire-v3.webp');
assert.deepEqual(suirenStory.sheet.frames, [[0,0,512,512],[512,0,512,512],[1024,0,512,512],[0,512,512,512],[512,512,512,512],[1024,512,512,512]]);
assert.deepEqual(Object.keys(suirenStory.effect_assets || {}), [], 'Suiren fire and woodpile remain only in the integrated actor sprite frames');
await access(new URL('../artwork-source/archived/suiren-after-fire-v2-original.webp', import.meta.url));
const suirenManifest = artworkManifest.assets.find(asset => asset.id === 'animation-suiren-after-fire-poses');
assert.ok(suirenManifest.destination.endsWith('suiren-after-fire-v3.webp'));
assert.ok(suirenManifest.preserved_previous_destination.endsWith('suiren-after-fire-v2-original.webp'));
assert.equal(artworkManifest.assets.find(asset => asset.id === 'animation-suiren-flame-loop').runtime_status, 'archived_not_used_in_runtime');
assert.match(storyAnimationSource, /story\.kind === 'fire'[\s\S]*?frame = time < 3500/);
assert.doesNotMatch(storyAnimationSource, /fireLoop|fireScale|effectFrame/);
for (const asset of Object.values(suirenStory.effect_assets || {})) await access(new URL(`../public${asset.url}`, import.meta.url));
const dayiStory = animations.stories.find(story => story.id === '04-02');
assert.deepEqual(dayiStory.shot_timing_ms, [6500, 7600, 9200]);
assert.deepEqual(dayiStory.effect_assets.sunImpact.grid, [2, 2]);
assert.equal(dayiStory.effect_assets.projectile.optional, true);
assert.equal(dayiStory.effect_assets.sunImpact.optional, undefined);
for (const asset of Object.values(dayiStory.effect_assets)) await access(new URL(`../public${asset.url}`, import.meta.url));
for (const assetId of ['animation-dayi-projectile', 'animation-dayi-sun-impact']) assert.ok(artworkManifest.assets.some(asset => asset.id === assetId && asset.event_id === '04-02'));
assert.equal(animations.stories.find(story => story.id === '05-01').duration_ms, 14000);
assert.match(animations.stories.find(story => story.id === '07-journey').note, /不表示实际路线/);
for (const story of animations.stories) {
  if (story.actor_art) await access(new URL(`../public/data/atlas/myth-icons/${story.actor_art}`, import.meta.url));
  for (const artwork of story.scene_artworks || []) await access(new URL(`../public/data/atlas/myth-icons/${artwork}`, import.meta.url));
  for (const landmark of story.landmarks || []) await access(new URL(`../public${landmark.image}`, import.meta.url));
}
const correctedFuxi = await readFile(new URL('../public/data/atlas/myth-icons/characters/fuxi-corrected.svg', import.meta.url), 'utf8');
assert.equal((correctedFuxi.match(/transform="translate\(/g) || []).length, 8);
assert.match(correctedFuxi, /乾/); assert.match(correctedFuxi, /坤/); assert.match(correctedFuxi, /离/); assert.match(correctedFuxi, /坎/);
assert.deepEqual(catalog.stages.find(stage => stage.id === '01').event_ids, ['01-02', '01-03-a', '01-03-b', '01-03-c', '01-03-d']);
assert.deepEqual(catalog.stages.find(stage => stage.id === '02').event_ids, ['02-04', '02-05', '02-01', '02-03']);
assert.deepEqual(catalog.stages.find(stage => stage.id === '06').event_ids, ['06-01', '06-02', '06-03', '06-05', '06-04']);
assert.deepEqual(catalog.stages.find(stage => stage.id === '07').event_ids, ['07-03', '07-01', '07-02', '07-04']);
assert.equal(catalog.events.find(event => event.id === '01-04').properties.presentation, 'archive');
for (const chapterId of ['05', '06', '07']) {
const chapterEvents = catalog.events.filter(event => event.properties.stage_id === chapterId && event.properties.map_visible);
assert.equal(chapterEvents.length, { '05': 4, '06': 5, '07': 4 }[chapterId]);
assert.equal(new Set(chapterEvents.map(event => event.properties.artwork)).size, chapterEvents.length);
for (const event of chapterEvents) {
  const record = event.properties;
  assert.equal(event.geometry, null);
  assert.equal(record.map_visible, true);
  assert.equal(record.analysis_eligible, false);
  assert.match(record.location_label, /示意/);
  assert.ok(record.layout_hint.every((value, index) => Number.isFinite(value) && value >= 0 && value <= [1200, 800][index]));
  const source = catalog.sources.find(source => source.id === record.source_ids[0]);
  assert.equal(source.quote, record.source_quote);
  assert.equal(source.url, record.source_url);
  assert.ok(artworkManifest.assets.some(asset => asset.id === record.asset_id && asset.event_id === event.id && asset.destination.replaceAll('\\', '/').endsWith(`/myth-icons/${record.artwork}`)));
  await access(new URL(`../public/data/atlas/myth-icons/${record.artwork}`, import.meta.url));
}
}
const chapter05 = catalog.events.filter(event => event.properties.stage_id === '05' && event.properties.map_visible);
for (const size of [[1014, 760], [804, 722], [370, 324], [300, 249], [1200, 800]]) {
  const view = new View({ projection, center: [600, 400], resolution: 1, minResolution: 0.25, maxResolution: Math.min(1200 / size[0], 800 / size[1]), extent: [0, 0, 1200, 800], smoothExtentConstraint: false, smoothResolutionConstraint: false });
  view.setViewportSize(size);
  view.setResolution(20);
  view.setCenter([3000, -900]);
  let extent = view.calculateExtent(size);
  assert.ok(extent[0] >= -0.001 && extent[1] >= -0.001 && extent[2] <= 1200.001 && extent[3] <= 800.001);
  view.fit([0, 0, 1200, 800], { size, padding: [50, 50, 70, 50] });
  extent = view.calculateExtent(size);
  assert.ok(extent[0] >= -0.001 && extent[1] >= -0.001 && extent[2] <= 1200.001 && extent[3] <= 800.001);
}

const clockedPages = new WeakSet();
async function installClock(page, options) { await page.clock.install(options); clockedPages.add(page); }
async function selectChapter(page, name) {
  if (!await page.locator('.timeline-steps button').count()) await page.locator('.mobile-explore-nav button').first().click();
  await page.getByRole('button', { name, exact: true }).click();
  if (clockedPages.has(page)) await page.clock.runFor(1300);
}

async function storyCount(page) {
  const mobile = !await page.locator('.timeline-steps button').count();
  if (mobile) await page.locator('.mobile-explore-nav button').nth(1).click();
  else await openChapterRail(page);
  const count = await page.locator('.story-entry').count();
  if (mobile) await page.keyboard.press('Escape');
  return count;
}
async function startMapStory(page, chapter, id) {
  await selectChapter(page, chapter);
  await page.waitForFunction(stage => document.querySelector(".world-layout")?.dataset.chapter === stage, chapter.slice(0, 2));
  await page.clock.runFor(100);
  await page.getByLabel("选择地图故事动画").selectOption("");
  await page.locator(".kuafu-journey").waitFor({ state: "detached" });
  await page.getByLabel("选择地图故事动画").selectOption(id);
  await page.locator(id === "03-05" ? ".kuafu-journey[data-status=playing]" : ".story-animation[data-story=\""+id+"\"][data-status=playing]").waitFor();
}
async function assertFullscreenLayout(page, label) {
  const layout = await page.evaluate(() => {
    const rect = element => { const r = element.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height }; };
    const collect = selector => Array.from(document.querySelectorAll(selector)).filter(e => e.checkVisibility() && e.getBoundingClientRect().width && getComputedStyle(e).visibility !== "hidden").map(rect);
    return { top:rect(document.querySelector(".fullscreen-toolbar")), map:rect(document.querySelector(".map-surface")), bottom:rect(document.querySelector(".fullscreen-dock")), width:innerWidth, height:innerHeight, controls:collect(".fullscreen-chapter-nav > button, .fullscreen-chapter-nav > span, .fullscreen-toolbar .myth-layer-switches label, .fullscreen-toolbar .map-animation-choice, .fullscreen-toolbar .map-tools summary, .fullscreen-toolbar .restore-view, .fullscreen-dock .journey-more summary, .fullscreen-toolbar .map-tools .map-fit, .fullscreen-toolbar .map-entry-list summary, .fullscreen-toolbar .map-fullscreen, .fullscreen-dock .journey-actions > button, .fullscreen-dock .pangu-player-controls > button") };
  });
  assert.ok(layout.top.y + layout.top.height <= layout.map.y + 1 && layout.map.y + layout.map.height <= layout.bottom.y + 1, label + ": control bands stay outside the canvas");
  assert.ok(layout.map.height >= 100 && layout.bottom.y + layout.bottom.height <= layout.height + 1, label + ": canvas and bands fit the viewport");
  for (let i=0;i<layout.controls.length;i++) {
    const a=layout.controls[i]; assert.ok(a.x >= -1 && a.y >= -1 && a.x+a.width <= layout.width+1 && a.y+a.height <= layout.height+1, label + ": control visible");
    for(let j=i+1;j<layout.controls.length;j++){const b=layout.controls[j]; assert.ok(a.x+a.width<=b.x+1 || b.x+b.width<=a.x+1 || a.y+a.height<=b.y+1 || b.y+b.height<=a.y+1, label + ": controls do not overlap");}
  }
}

async function assertDetailDrawer(page, label) {
  const drawer = page.getByRole('dialog');
  await drawer.waitFor();
  await page.clock.runFor(300);
  assert.equal(await drawer.locator('.drawer-fullscreen').count(), 0, label + ': no map fullscreen entry');
  const close = drawer.getByRole('button', { name: '关闭', exact: true });
  const actions = await drawer.locator('.drawer-actions').boundingBox();
  for (const selector of ['.intro-overline', 'h2']) {
    const rect = await drawer.locator(selector).boundingBox();
    assert.ok(rect.y >= actions.y + actions.height, label + ': heading clears actions');
  }
  const controls = drawer.locator('button:not(:disabled), a[href]');
  await controls.first().focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await controls.last().evaluate(element => element === document.activeElement), true, label + ': reverse focus wraps');
  await page.keyboard.press('Tab');
  assert.equal(await close.evaluate(element => element === document.activeElement), true, label + ': focus returns to close');
  await drawer.evaluate(element => { element.scrollTop = element.scrollHeight; });
  await page.clock.runFor(100);
  assert.equal(await close.evaluate(element => {
    const rect = element.getBoundingClientRect();
    return rect.top >= 0 && rect.bottom <= innerHeight && document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === element;
  }), true, label + ': close remains visible and clickable after scrolling');
}

const layoutViewports = [[1920,1080],[1366,768],[1280,720],[390,844],[844,390]]
  .filter(([width, height]) => !process.env.ATLAS_LAYOUT_VIEWPORT || process.env.ATLAS_LAYOUT_VIEWPORT === `${width}x${height}`);
assert.ok(process.env.ATLAS_SKIP_LAYOUT || layoutViewports.length, 'ATLAS_LAYOUT_VIEWPORT must select a supported viewport');
assert.ok(!(process.env.ATLAS_SKIP_LAYOUT && process.env.ATLAS_LAYOUT_ONLY), 'layout-only verification cannot skip layout checks');
const browser = await chromium.launch({ headless: true, channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL });
try {
  if (!process.env.ATLAS_SKIP_LAYOUT) {
  for (const [width,height] of layoutViewports) {
    console.log("Checking page structure and fullscreen bands at "+width+"x"+height);
    const layoutPage=await browser.newPage({viewport:{width,height},hasTouch:width<=640});
    layoutPage.on("pageerror",error=>failures.push(error.message));
    layoutPage.on("response", response => {
      const url = new URL(response.url());
      if (url.origin === new URL(atlasUrl).origin && response.status() >= 400) failures.push("HTTP " + response.status() + " " + url.pathname);
    });
    await installClock(layoutPage);
    await enterAtlas(layoutPage, atlasUrl);
    if(width<=768) assert.equal(await layoutPage.locator(".mobile-explore-nav button").count(),2);
    else {
      const rail = layoutPage.locator('.chapter-rail');
      const toggle = layoutPage.locator('.chapter-rail-toggle');
      const map = layoutPage.locator('.map-surface');
      assert.equal(await rail.isVisible(), false, 'Chapter rail starts closed');
      const closedWidth = (await map.boundingBox()).width;
      if (await layoutPage.evaluate(() => matchMedia('(hover: hover)').matches)) {
        await layoutPage.mouse.move(width - 2, 100);
        assert.equal(await toggle.evaluate(node => getComputedStyle(node).opacity), '0');
        const edge = await layoutPage.locator('.chapter-rail-edge').boundingBox();
        await layoutPage.mouse.move(edge.x + 2, edge.y + edge.height / 2);
        await layoutPage.waitForFunction(() => getComputedStyle(document.querySelector('.chapter-rail-toggle')).opacity === '1');
      }
      assert.equal(await rail.isVisible(), false, 'Pointer proximity only reveals the toggle');
      await toggle.click();
      await rail.waitFor();
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.ok((await map.boundingBox()).width < closedWidth - 200, 'Opening gives the rail its own column');
      await toggle.click();
      assert.equal(await rail.isVisible(), false);
      assert.equal((await map.boundingBox()).width, closedWidth, 'Closing restores the full map width');
    }
    const notes = layoutPage.locator('.reading-notes-details');
    const fullNotes = notes.locator('.reading-notes-copy');
    assert.equal(await fullNotes.isVisible(), false, 'Reading notes start with the short overview');
    await notes.locator('summary').press('Enter');
    await fullNotes.waitFor();
    assert.equal(await fullNotes.locator('p').count(), 5, 'Expanded reading notes keep all five explanations');
    await notes.locator('summary').press('Enter');
    await fullNotes.waitFor({ state: 'hidden' });
    await layoutPage.getByRole('button', { name: '播放盘古序章', exact: true }).click();
    await layoutPage.locator('.pangu-player-wrap').scrollIntoViewIfNeeded();
    await layoutPage.getByRole("button",{name:"暂停盘古序章",exact:true}).waitFor();
    assert.equal(await layoutPage.locator(".myth-intro, .source-note").count(),0);
    assert.equal(await layoutPage.locator("#reading-notes h2").textContent(),"读图与依据");
    assert.deepEqual(await layoutPage.locator(".myth-header nav a").allTextContents(),["地图","海外南经","异兽谱","专题巡山录","读图与依据"]);
    await layoutPage.screenshot({path:new URL("page-structure-"+width+"x"+height+".png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1")});
    await layoutPage.locator('.bestiary-toggle').click();
    assert.equal(await layoutPage.locator('.beast-group').count(), 36, 'Another batch exposes 24 more name groups');
    const lushu = layoutPage.locator('.beast-card').filter({ has: layoutPage.locator('b', { hasText: /^鹿蜀$/ }) });
    await lushu.evaluate(card => {
      card.addEventListener('click', () => { card.dataset.testScrollY = String(window.scrollY); }, { capture: true, once: true });
    });
    await lushu.click();
    const openingScroll = await lushu.getAttribute('data-test-scroll-y');
    assert.notEqual(openingScroll, null);
    await assertDetailDrawer(layoutPage, '鹿蜀 ' + width + 'x' + height);
    await layoutPage.getByRole('dialog').evaluate(element => { element.scrollTop = 0; });
    await layoutPage.clock.runFor(100);
    await layoutPage.getByRole('dialog').screenshot({path:new URL('lushu-detail-'+width+'x'+height+'.png',output).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
    await layoutPage.getByRole('button', { name: '关闭', exact: true }).click();
    await layoutPage.clock.runFor(100);
    assert.equal(await lushu.evaluate(element => element === document.activeElement), true, 'closing detail restores card focus');
    assert.ok(Math.abs(await layoutPage.evaluate(() => window.scrollY) - Number(openingScroll)) <= 1, 'closing detail restores the scroll at the moment the card opened');
    await layoutPage.locator('.myth-map-wrap').scrollIntoViewIfNeeded();
    for(const [chapter,id] of [["00 盘古开天",null],["01 造人与补天","01-02"],["02 三皇五氏","02-04"],["03 炎黄","03-05"],["03 炎黄","03-04"],["04 五帝后期","04-02"],["05 禹夏","05-01"]]){
      if(id) await startMapStory(layoutPage,chapter,id);
      await layoutPage.locator(".map-fullscreen").click();
      await layoutPage.locator(".is-map-fullscreen").waitFor();
      await layoutPage.clock.runFor(500);
      if (!id) {
        await layoutPage.getByRole('button', { name: '原文与出处 ↗', exact: true }).click();
        await assertDetailDrawer(layoutPage, 'native fullscreen ' + width + 'x' + height);
        await layoutPage.getByRole('button', { name: '关闭', exact: true }).click();
        await layoutPage.clock.runFor(100);
        assert.equal(await layoutPage.locator('.is-map-fullscreen').count(), 1, 'closing detail preserves fullscreen');
      }
      if(id){await layoutPage.locator(".map-tools summary").click(); await layoutPage.locator(".myth-layer-switches input").nth(0).check();await layoutPage.locator(".myth-layer-switches input").nth(1).check(); await layoutPage.locator(".map-tools summary").click();}
      await assertFullscreenLayout(layoutPage,chapter+" "+width+"x"+height);
      const playbackCanvas = await layoutPage.locator(".myth-map-canvas").boundingBox();
      for (let sample = 0; sample < 3; sample++) {
        await layoutPage.clock.runFor(500);
        const rect = await layoutPage.locator(".myth-map-canvas").boundingBox();
        for (const key of ["x", "y", "width", "height"]) assert.ok(Math.abs(rect[key] - playbackCanvas[key]) <= 1, chapter + ": animation phases keep canvas " + key + " stable");
      }
      if(id){ await layoutPage.locator(".map-tools summary").click(); await layoutPage.clock.runFor(100); await assertFullscreenLayout(layoutPage,"expanded tools"); await layoutPage.locator(".map-tools summary").click(); }
      if(id === "05-01" || !id) await layoutPage.locator(".myth-map-wrap").screenshot({path:new URL("control-bands-"+(id || "pangu")+"-"+width+"x"+height+".png",output).pathname.replace(/^\/([A-Za-z]:)/,"$1")});
      await layoutPage.locator(".map-fullscreen").click();
      await layoutPage.locator(".is-map-fullscreen").waitFor({state:"detached"});
    }
    await layoutPage.getByLabel("选择地图故事动画").selectOption("");
    await layoutPage.locator(".kuafu-journey").waitFor({state:"detached"});
    await layoutPage.evaluate(()=>{Element.prototype.requestFullscreen=undefined;});
    await layoutPage.locator(".map-fullscreen").click();
    await layoutPage.locator(".is-fallback-fullscreen").waitFor();
    await layoutPage.clock.runFor(500);
    await assertFullscreenLayout(layoutPage,"fallback idle");
    const scrollBeforeChapter = await layoutPage.evaluate(() => window.scrollY);
    await layoutPage.locator(".fullscreen-chapter-nav").getByRole("button", { name: "下一章 →", exact: true }).click();
    await layoutPage.clock.runFor(500);
    assert.equal(await layoutPage.evaluate(() => window.scrollY), scrollBeforeChapter, "fullscreen chapter change keeps background scroll stable");
    await layoutPage.locator(".fullscreen-chapter-nav").getByRole("button", { name: "← 上一章", exact: true }).click();
    await layoutPage.clock.runFor(500);
    await layoutPage.getByLabel("选择地图故事动画").selectOption("");
    assert.equal(await layoutPage.locator(".fullscreen-idle-info .map-layer-summary").count(),1);
    await layoutPage.locator(".map-tools summary").click();
    await layoutPage.getByRole("button",{name:"恢复视野",exact:true}).click();
    await layoutPage.clock.runFor(500);
    await layoutPage.locator(".map-tools summary").click();
    await layoutPage.clock.runFor(500);
    const canvas=await layoutPage.locator(".myth-map-canvas").boundingBox();
    const view=JSON.parse(await layoutPage.locator(".myth-map-canvas").getAttribute("data-view"));
    const point=chapter05.map(event=>event.properties.layout_hint).find(([x,y])=>{const px=canvas.x+view.size[0]/2+(x-view.center[0])/view.resolution, py=canvas.y+view.size[1]/2-(y-view.center[1])/view.resolution; return px>canvas.x+36&&px<canvas.x+canvas.width-36&&py>canvas.y+36&&py<canvas.y+canvas.height-36;});
    assert.ok(point,"chapter fit exposes a story anchor to preview");
    const px=canvas.x+view.size[0]/2+(point[0]-view.center[0])/view.resolution, py=canvas.y+view.size[1]/2-(point[1]-view.center[1])/view.resolution;
    if(width<=640) await layoutPage.touchscreen.tap(px,py); else await layoutPage.mouse.move(px,py);
    await layoutPage.locator(".fullscreen-dock .ink-hover-card").waitFor();
    await layoutPage.clock.runFor(500);
    const previewCanvas = await layoutPage.locator(".myth-map-canvas").boundingBox();
    for (const key of ["x", "y", "width", "height"]) assert.ok(Math.abs(previewCanvas[key] - canvas[key]) <= 1, "preview keeps canvas " + key + " stable");
    if (width > 640) {
      for (let sample = 0; sample < 3; sample++) {
        await layoutPage.mouse.move(canvas.x + 4, canvas.y + 4);
        await layoutPage.clock.runFor(250);
        await layoutPage.mouse.move(px, py);
        await layoutPage.clock.runFor(250);
        await layoutPage.locator(".fullscreen-dock .ink-hover-card").waitFor();
        const rect = await layoutPage.locator(".myth-map-canvas").boundingBox();
        for (const key of ["x", "y", "width", "height"]) assert.ok(Math.abs(rect[key] - canvas[key]) <= 1, "repeated hover keeps canvas " + key + " stable");
      }
    }
    assert.equal(await layoutPage.locator(".map-surface .ink-hover-card, .preview-art").count(),0);
    await assertFullscreenLayout(layoutPage,"preview dock");
    await layoutPage.getByRole("button",{name:"展开原文与出处 ↗",exact:true}).click();
    await layoutPage.getByRole("dialog").waitFor();
    await assertDetailDrawer(layoutPage, 'fallback fullscreen ' + width + 'x' + height);
    const drawerControls = layoutPage.locator('.detail-drawer').locator('button:not(:disabled), a[href]');
    await drawerControls.first().focus();
    await layoutPage.keyboard.press('Shift+Tab');
    assert.equal(await drawerControls.last().evaluate(element => element === document.activeElement), true, "Shift+Tab stays in detail drawer");
    await layoutPage.keyboard.press('Tab');
    assert.equal(await drawerControls.first().evaluate(element => element === document.activeElement), true, "Tab wraps within detail drawer");
    await layoutPage.getByRole("button",{name:"关闭",exact:true}).click();
    await layoutPage.locator(".map-fullscreen").click();
    await layoutPage.close();
  }
  assert.deepEqual(failures,[]);
  console.log(`PASS: map-first structure, reading notes, seven full-screen stories, control bands, tools, preview/details, native/fallback at ${layoutViewports.length} viewports.`);
  }
  if(process.env.ATLAS_LAYOUT_ONLY){await browser.close();process.exit(0);}
  if (!process.env.ATLAS_STORY_ONLY) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', error => failures.push(error.message));
  await enterAtlas(page, atlasUrl);
  await page.getByRole('button', { name: '00 盘古开天', exact: true }).waitFor();
  await page.getByRole('button', { name: '播放盘古序章', exact: true }).click();
    await page.locator('.pangu-player-wrap').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: '暂停盘古序章', exact: true }).waitFor();
  assert.equal(await page.locator('.timeline-steps button').count(), 8);
  assert.equal(await page.locator('.pangu-layer').first().evaluate(img => img.complete && img.naturalWidth > 0), true);
  const suirenAtlas = await page.evaluate(async () => {
    const image = new Image(); image.src = new URL('data/atlas/myth-icons/animations/suiren-after-fire-v3.webp', document.baseURI).href; await image.decode();
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true }); context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const alpha = (x, y) => data[(y * canvas.width + x) * 4 + 3];
    const cells = Array.from({ length: 6 }, (_, index) => {
      const left = index % 3 * 512, top = Math.floor(index / 3) * 512;
      let visible = 0;
      for (let y = top; y < top + 512; y += 4) for (let x = left; x < left + 512; x += 4) if (alpha(x, y) > 0) visible++;
      return { visible, corners: [[8, 8], [503, 8], [8, 503], [503, 503]].map(([x, y]) => alpha(left + x, top + y)) };
    });
    return { width: image.naturalWidth, height: image.naturalHeight, cells };
  });
  assert.deepEqual([suirenAtlas.width, suirenAtlas.height], [1536, 1024]);
  assert.ok(suirenAtlas.cells.every(cell => cell.visible > 1000 && cell.corners.every(alpha => alpha === 0)), 'six Suiren frames have visible art with transparent margins');
  assert.equal(await page.locator('.myth-map-wrap input[type="checkbox"]').count(), 0, 'The prologue omits map layer toggles');
  assert.equal(await page.getByRole('checkbox', { name: '简化动画', exact: true }).count(), 1, 'Reading notes retain the motion preference');
  await page.locator('.myth-map-wrap').screenshot({ path: new URL('00-pangu-desktop.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });

  const panguRatePage = await browser.newPage();
  await installClock(panguRatePage);
  await enterAtlas(panguRatePage, `${atlasUrl}#world`);
  const panguScene = panguRatePage.locator('.pangu-composition');
  await panguRatePage.getByRole('button', { name: '播放盘古序章', exact: true }).click();
    await panguRatePage.getByRole('button', { name: '暂停盘古序章', exact: true }).waitFor();
  await panguRatePage.clock.runFor(500);
  await clickPlaybackControl(panguRatePage, "播放速度 1倍");
  const panguBeforeFast = Number(await panguScene.getAttribute('data-frame'));
  await panguRatePage.clock.runFor(500);
  const panguAfterFast = Number(await panguScene.getAttribute('data-frame'));
  assert.ok(panguAfterFast - panguBeforeFast >= 24, 'Pangu Remotion clock advances near 2x rate');
  await panguRatePage.getByRole('button', { name: '暂停盘古序章', exact: true }).click();
  const panguFrozen = await panguScene.getAttribute('data-frame');
  await clickPlaybackControl(panguRatePage, "播放速度 2倍");
  await panguRatePage.clock.runFor(500);
  assert.equal(await panguScene.getAttribute('data-frame'), panguFrozen, 'changing rate while Pangu is paused does not resume it');
  await clickPlaybackControl(panguRatePage, "重播盘古序章");
  assert.equal(await panguRatePage.locator('.pangu-player-wrap').getAttribute('data-playback-rate'), '1', 'Pangu replay keeps its selected rate');
  await panguRatePage.close();

  await openChapterRail(page);
  for (let i = 0; i < titles.length; i++) {
    await selectChapter(page, `${String(i).padStart(2, '0')} ${titles[i]}`);
    assert.equal(await page.locator('.chapter-rail h2').textContent(), titles[i]);
    assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), String(i));
    assert.equal(await page.locator('.ol-viewport').count(), 1);
    if (i < 3) assert.equal(await page.locator('.story-entry').count(), [1, 5, 4][i]);
  }
  await selectChapter(page, '01 造人与补天');
  await page.getByRole('button', { name: /炼石补天/ }).click();
  const distinct = new Set();
  for (const name of ['炼石补天', '断鳌立极', '杀黑龙济冀州', '积芦灰止水']) {
    await page.locator('.story-siblings').getByRole('button', { name, exact: true }).click();
    await page.locator('.drawer-art').evaluate(img => img.decode());
    assert.equal(await page.getByRole('dialog').getAttribute('aria-label'), name);
    distinct.add(await page.locator('.drawer-art').getAttribute('src'));
  }
  assert.equal(distinct.size, 4);
  await page.getByRole('button', { name: '关闭', exact: true }).click();
  await selectChapter(page, '05 禹夏');
  await page.locator('.story-entry').first().click();
  assert.equal(await page.getByRole('dialog').getByRole('button', { name: /地图全屏/ }).count(), 0, 'detail drawer keeps fullscreen controls on the map');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.locator('.map-fullscreen').click();
  await page.waitForFunction(() => Boolean(document.fullscreenElement) || document.querySelector('.myth-map-wrap')?.classList.contains('is-fallback-fullscreen'));
  await page.locator('.map-fullscreen').click();
  await page.locator('.is-map-fullscreen').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.preview-art').count(), 0);
  await page.evaluate(() => { Element.prototype.requestFullscreen = undefined; });
  await page.locator('.map-fullscreen').click();
  await page.locator('.myth-map-wrap.is-fallback-fullscreen').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.myth-map-wrap.is-fallback-fullscreen').waitFor({ state: 'detached' });
  await page.locator('.story-entry').first().click();
  await page.getByRole('dialog').getByRole('button', { name: '关闭', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });

  await selectChapter(page, '00 盘古开天');
  await page.locator('.map-fullscreen').click();
  await page.locator('.myth-map-wrap.is-fallback-fullscreen').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.chapter-rail h2')?.textContent === '造人与补天');
  assert.equal(await page.locator('.ol-viewport').count(), 1);
  await page.waitForFunction(() => !document.querySelector('.chapter-transition-veil')?.classList.contains('is-visible'));
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => document.querySelector('.chapter-rail h2')?.textContent === '盘古开天');
  await page.waitForFunction(() => !document.querySelector('.chapter-transition-veil')?.classList.contains('is-visible'));
  await page.keyboard.press('Escape');
  await page.locator('.myth-map-wrap.is-fallback-fullscreen').waitFor({ state: 'detached' });

  await selectChapter(page, '05 禹夏');
  await page.locator('.map-fullscreen').click();
  await page.locator('.myth-map-wrap.is-fallback-fullscreen').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.chapter-rail h2')?.textContent === '夏商之际');
  assert.equal(await page.locator('.ol-viewport').count(), 1);
  assert.equal(await page.locator('.fullscreen-chapter-nav').count(), 1);
  await page.waitForFunction(() => !document.querySelector('.chapter-transition-veil')?.classList.contains('is-visible'));
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => document.querySelector('.chapter-rail h2')?.textContent === '禹夏');
  await page.waitForFunction(() => !document.querySelector('.chapter-transition-veil')?.classList.contains('is-visible'));
  assert.equal(await page.locator('.myth-map-wrap.is-fallback-fullscreen').count(), 1);
  await page.keyboard.press('Escape');
  await page.locator('.myth-map-wrap.is-fallback-fullscreen').waitFor({ state: 'detached' });

  for (const [chapter, expected] of [['06', 5], ['07', 4]]) {
    await selectChapter(page, `${chapter} ${titles[Number(chapter)]}`);
    assert.equal(await page.locator('.story-entry').count(), expected);
    const entries = page.locator('.story-entry');
    for (let i = 0; i < expected; i++) {
      await entries.nth(i).click();
      const title = await page.getByRole('dialog').getAttribute('aria-label');
      assert.ok(title);
      await page.locator('.drawer-art').evaluate(image => image.decode());
      assert.ok(await page.locator('.source-link').getAttribute('href'));
      await page.getByRole('button', { name: '关闭', exact: true }).click();
    }
  }
  await selectChapter(page, '01 造人与补天');
  await page.getByRole('button', { name: '恢复视野', exact: true }).click();
  await page.waitForTimeout(450);
  const mapBox = await page.locator('.map-surface').boundingBox();
  const { center, resolution } = JSON.parse(await page.locator('.myth-map-canvas').getAttribute('data-view'));
  await page.mouse.move(mapBox.x + mapBox.width / 2 + (710 - center[0]) / resolution, mapBox.y + mapBox.height / 2 - (545 - center[1]) / resolution);
  await page.locator('.preview-art').waitFor();
  await page.locator('.preview-art').evaluate(img => img.decode());
  assert.equal(await page.locator('.ink-hover-card b').textContent(), '炼石补天');
  await page.waitForTimeout(600);
  const portrait = await page.locator('.preview-art').boundingBox();
  assert.ok(portrait.x >= mapBox.x && portrait.y >= mapBox.y);
  assert.ok(portrait.x + portrait.width <= mapBox.x + mapBox.width + 1);
  assert.ok(portrait.y + portrait.height <= mapBox.y + mapBox.height + 1);
  const card = await page.locator('.ink-hover-card').boundingBox();
  assert.ok(portrait.x >= card.x && portrait.y >= card.y && portrait.x + portrait.width <= card.x + card.width && portrait.y + portrait.height <= card.y + card.height);
  await page.locator('.myth-map-wrap').screenshot({ path: new URL('01-nuwa-hover-desktop.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });

  const preview = await page.locator('.beast-card').count();
  assert.equal(preview, 12, 'Initial bestiary renders twelve main cards');
  await page.locator('.bestiary-toggle').click();
  assert.equal(await page.locator('.beast-group').count(), 36);
  await page.getByRole('searchbox', { name: '搜索异兽', exact: true }).fill('穷奇');
  assert.equal(await page.locator('.beast-card').count(), 1);
  await page.locator('.beast-variants-toggle').click();
  assert.equal(await page.locator('.detail-namesakes option').count(), 2, 'Both Qiongqi accounts remain available in details');
  await page.locator('.drawer-close').click();
  await page.locator('.detail-drawer').waitFor({ state: 'hidden' });
  await page.getByRole('searchbox', { name: '搜索异兽', exact: true }).fill('');
  assert.equal(await page.locator('.beast-card').count(), preview);

  await page.locator('.world-layout').evaluate(element => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await page.waitForTimeout(500);
  const chapterKeys = page.locator('.timeline-steps [aria-current="step"]');
  await chapterKeys.press('End');
  assert.equal(await page.locator('.chapter-rail h2').textContent(), titles[7]);
  await chapterKeys.press('Home');
  assert.equal(await page.locator('.chapter-rail h2').textContent(), titles[0]);
  assert.equal(await page.locator('[role="slider"]').count(), 0);
  await page.getByRole('button', { name: '开始游历', exact: true }).click();
  await page.locator('.timeline-current').getByRole('button', { name: '下一章 →', exact: true }).click();
  await page.locator('.timeline-current').getByRole('button', { name: '下一章 →', exact: true }).click();
  assert.equal(await page.locator('.world-layout').getAttribute('data-chapter'), '02');
  assert.equal(await page.locator('.world-layout').getAttribute('data-timeline-playing'), 'false');
  await page.waitForTimeout(1200);
  assert.equal(await page.locator('.world-layout').getAttribute('data-chapter'), '02');
  await chapterKeys.press('Home');
  await page.getByRole('button', { name: '播放盘古序章', exact: true }).waitFor();
  await page.getByRole('button', { name: '开始游历', exact: true }).click();
  await page.locator('.chapter-transition-veil.is-visible').waitFor({ state: 'detached' });
  await installClock(page, { time: new Date() });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.begin-journey').click();
  await page.locator('.begin-journey').click();
  await page.clock.runFor(4500);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '0', 'Reduced motion waits for manual prologue completion');
  await page.getByRole('button', { name: '下一幕', exact: true }).click();
  await page.getByRole('button', { name: '下一幕', exact: true }).click();
  await page.getByRole('button', { name: '完成故事', exact: true }).click();
  await page.locator('.pangu-player-wrap[data-status="completed"]').waitFor();
  await page.locator('.world-layout[data-animation-busy="false"]').waitFor();
  await page.clock.runFor(1200);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '1');
  await page.clock.runFor(1300);
  await page.locator('.story-animation[data-story="01-02"]').waitFor();
  assert.equal(await page.locator('.nuwa-scene-overlay').count(), 0, 'Nuwa plays directly on the map');
  await page.locator('.story-animation[data-status="reduced"]').waitFor();
  await page.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).click();
  await page.clock.runFor(4500);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '2');
  await page.locator('.story-animation[data-story="02-04"]').waitFor();
  await page.locator('.story-animation[data-status="reduced"]').waitFor();
  await page.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).click();
  await page.clock.runFor(4500);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '3');
  await page.locator('.story-animation[data-story="03-04"]').waitFor();
  await page.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).click();
  await page.clock.runFor(1200);
  await page.locator('.kuafu-journey:not(.story-animation)').waitFor();
  await page.clock.runFor(4500);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '3', 'Reduced motion does not bypass Kuafu');
  await page.locator('.kuafu-journey').getByRole('button', { name: '跳过', exact: true }).click();
  await page.clock.runFor(1200);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '4');
  await page.clock.runFor(1300);
  await page.locator('.story-animation[data-story="04-02"]').waitFor();
  await page.locator('.story-animation[data-status="reduced"]').waitFor();
  await page.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).click();
  await page.clock.runFor(4500);
  const timelinePause = page.getByRole('button', { name: '暂停游历', exact: true });
  if (await timelinePause.count()) await timelinePause.click();
  await selectChapter(page, '05 禹夏');
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '5');
  await page.getByLabel('选择地图故事动画').selectOption('05-01');
  const dayuAnimation = page.locator('.story-animation[data-story="05-01"]');
  await dayuAnimation.waitFor();
  try { await page.locator('.story-animation[data-status="reduced"]').waitFor({ timeout: 5000 }); }
  catch (error) {
    const state = await dayuAnimation.evaluate(element => ({ ...element.dataset, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }));
    console.log('Dayu reduced-motion state:', JSON.stringify(state), 'page errors:', JSON.stringify(failures));
    throw error;
  }
  await page.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).click();
  await page.clock.runFor(4500);
  await selectChapter(page, '06 夏商之际');
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '6');
  assert.equal(await page.getByLabel('选择地图故事动画').count(), 0);
  assert.equal(await page.locator('.story-animation').count(), 0);
  await page.clock.runFor(4500);
  await selectChapter(page, '07 周穆王西巡');
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '7');
  assert.equal(await page.getByLabel('选择地图故事动画').count(), 0);
  assert.equal(await page.locator('.story-animation').count(), 0);
  await page.clock.runFor(4500);
  assert.equal(String(Number(await page.locator('.world-layout').getAttribute('data-chapter'))), '7');
  const finalTimelinePlay = page.getByRole('button', { name: '开始游历', exact: true });
  try { await finalTimelinePlay.waitFor({ timeout: 5000 }); }
  catch (error) {
    console.log('Final timeline:', await page.locator('.timeline-current').innerHTML(), page.url());
    throw error;
  }
  await page.close();

  const assetFailure = await browser.newPage();
  let failedLayerOnce = false;
  await assetFailure.route('**/pangu-earth-layer.webp', route => {
    if (!failedLayerOnce) { failedLayerOnce = true; return route.abort(); }
    return route.continue();
  });
  await enterAtlas(assetFailure, atlasUrl);
  await assetFailure.locator('.pangu-static-poster').waitFor();
  await assetFailure.getByRole('button', { name: '播放盘古序章', exact: true }).click();
  await assetFailure.locator('.pangu-player-wrap').scrollIntoViewIfNeeded();
  await assetFailure.getByRole('button', { name: '重试盘古动态场景', exact: true }).waitFor();
  assert.equal(await assetFailure.getByRole('button', { name: '重试盘古动态场景', exact: true }).count(), 1);
  await assetFailure.getByRole('button', { name: '重试盘古动态场景', exact: true }).click();
  await assetFailure.locator('.pangu-player-wrap').scrollIntoViewIfNeeded();
  await assetFailure.locator('.pangu-composition').waitFor();
  assert.equal(await assetFailure.locator('.pangu-layer').count(), 3);
  await assetFailure.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  mobile.on('pageerror', error => failures.push(error.message));
  await enterAtlas(mobile, atlasUrl);
  await mobile.locator('.prologue-scene img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
  assert.equal(await mobile.locator('.beast-card').count(), 12);
  await mobile.locator('.myth-map-wrap').screenshot({ path: new URL('00-pangu-mobile.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await selectChapter(mobile, '01 造人与补天');
  assert.equal(await storyCount(mobile), 5);
  await mobile.locator('.map-tools summary').tap();
  await mobile.getByRole('button', { name: '恢复视野', exact: true }).tap();
  await mobile.locator('.map-tools summary').tap();
  await mobile.getByLabel('选择地图故事动画').selectOption('01-02');
  await mobile.locator('.story-animation[data-story="01-02"]').waitFor();
  assert.equal(await mobile.locator('.nuwa-scene-overlay').count(), 0, 'mobile Nuwa stays on the map');
  await mobile.locator('.myth-map-wrap').screenshot({ path: new URL('01-nuwa-map-animation-mobile.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await mobile.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).tap();
  await mobile.waitForTimeout(450);
  const mobileBox = await mobile.locator('.map-surface').boundingBox();
  const { center: mobileCenter, resolution: mobileResolution } = JSON.parse(await mobile.locator('.myth-map-canvas').getAttribute('data-view'));
  await mobile.touchscreen.tap(mobileBox.x + mobileBox.width / 2 + (490 - mobileCenter[0]) / mobileResolution, mobileBox.y + mobileBox.height / 2 - (275 - mobileCenter[1]) / mobileResolution);
  await mobile.locator('.preview-art').waitFor();
  assert.equal(await mobile.locator('.ink-hover-card b').textContent(), '积芦灰止水');
  await mobile.waitForTimeout(600);
  const mobilePortrait = await mobile.locator('.preview-art').boundingBox();
  const mobileCard = await mobile.locator('.ink-hover-card').boundingBox();
  assert.ok(mobilePortrait.y >= mobileCard.y && mobilePortrait.y + mobilePortrait.height <= mobileCard.y + mobileCard.height);
  await mobile.locator('.myth-map-wrap').screenshot({ path: new URL('01-nuwa-touch-mobile.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await mobile.setViewportSize({ width: 320, height: 740 });
  await mobile.waitForTimeout(500);
  assert.equal(await mobile.locator('.beast-card').count(), 12);
  assert.equal(await mobile.locator('.chapter-rail h2').textContent(), '造人与补天');
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [390, 844], [844, 390]]) {
    console.log(`Checking chapter 05 at ${width}x${height}`);
    const touch = width === 390 || height === 390;
    const chapterPage = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch });
    chapterPage.on('pageerror', error => failures.push(error.message));
    await enterAtlas(chapterPage, `${atlasUrl}#world`);
    await selectChapter(chapterPage, '05 禹夏');
    assert.equal(await storyCount(chapterPage), 4);
    const compactTools = width <= 768 || height <= 480;
    if (compactTools) await chapterPage.locator('.map-tools summary').click();
    await chapterPage.getByRole('button', { name: '恢复视野', exact: true }).click();
    if (compactTools) await chapterPage.locator('.map-tools summary').click();
    await chapterPage.waitForTimeout(500);
    await chapterPage.locator('.map-animation-choice select').selectOption('');
    let frame = await chapterPage.locator('.myth-map-wrap').boundingBox();
    let canvasBounds = await chapterPage.locator('.myth-map-canvas').boundingBox();
    assert.ok(canvasBounds.width > 0 && canvasBounds.height >= (width <= 768 ? height * .5 : 240));
    assert.ok(frame.x >= -1 && frame.x + frame.width <= width + 1);
    const chapterView = new View({ projection, center: [600, 400], resolution: 1, minResolution: 0.25, maxResolution: Math.min(1200 / canvasBounds.width, 800 / canvasBounds.height), extent: [0, 0, 1200, 800], smoothExtentConstraint: false, smoothResolutionConstraint: false });
    chapterView.setViewportSize([canvasBounds.width, canvasBounds.height]);
    chapterView.fit([45, 45, 1160, 765], { size: [canvasBounds.width, canvasBounds.height], padding: [50, 50, 70, 50], maxZoom: 2.4 });
    for (const event of chapter05) {
      await chapterPage.locator('.myth-map-canvas').evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
      frame = await chapterPage.locator('.myth-map-wrap').boundingBox();
      canvasBounds = await chapterPage.locator('.myth-map-canvas').boundingBox();
      const record = event.properties;
      const actualView = JSON.parse(await chapterPage.locator('.myth-map-canvas').getAttribute('data-view'));
      const center = actualView.center;
      const resolution = actualView.resolution;
      const x = canvasBounds.x + actualView.size[0] / 2 + (record.layout_hint[0] - center[0]) / resolution;
      const y = canvasBounds.y + actualView.size[1] / 2 - (record.layout_hint[1] - center[1]) / resolution;
      if (touch) await chapterPage.touchscreen.tap(x, y);
      else await chapterPage.mouse.move(x, y);
      await chapterPage.locator('.ink-hover-card b').filter({ hasText: record.name }).waitFor();
      if (!touch) await chapterPage.locator('.ink-hover-card').hover();
      await chapterPage.locator('.preview-art').evaluate(image => image.decode());
      assert.equal(await chapterPage.locator('.preview-art').getAttribute('src'), new URL(publishedArtwork(record.artwork, 'preview'), chapterPage.url()).pathname);
      await chapterPage.waitForTimeout(600);
      const art = await chapterPage.locator('.preview-art').boundingBox();
      const text = await chapterPage.locator('.ink-hover-card').boundingBox();
      assert.ok(art.x >= frame.x - 1 && art.y >= frame.y - 1 && art.x + art.width <= frame.x + frame.width + 1 && art.y + art.height <= frame.y + frame.height + 1);
      assert.ok(text.x >= frame.x - 1 && text.y >= frame.y - 1 && text.x + text.width <= frame.x + frame.width + 1 && text.y + text.height <= frame.y + frame.height + 1);
      assert.ok(art.x >= text.x && art.y >= text.y && art.x + art.width <= text.x + text.width && art.y + art.height <= text.y + text.height);
      await chapterPage.locator('.myth-map-wrap').screenshot({ path: new URL(`${event.id}-${width}x${height}.png`, output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
      const readSource = chapterPage.getByRole('button', { name: '展开原文与出处 ↗', exact: true });
      if (touch) await readSource.tap();
      else await readSource.click();
      assert.equal(await chapterPage.getByRole('dialog').getAttribute('aria-label'), record.name);
      await chapterPage.locator('.drawer-art').evaluate(image => image.decode());
      assert.equal(await chapterPage.locator('.drawer-art').getAttribute('src'), new URL(publishedArtwork(record.artwork), chapterPage.url()).pathname);
      assert.equal(await chapterPage.locator('.source-link').getAttribute('href'), record.source_url);
      assert.equal(await chapterPage.locator('.preview-art').count(), 0);
      await chapterPage.getByRole('button', { name: '关闭', exact: true }).click();
      const priorPreview = chapterPage.locator('.ink-hover-card');
      if (await priorPreview.isVisible()) {
        await priorPreview.locator('.preview-close').click();
        await priorPreview.waitFor({ state: 'hidden' });
      }
    }
    await selectChapter(chapterPage, '04 五帝后期');
    assert.equal(await chapterPage.locator('.preview-art').count(), 0);
    assert.equal(await chapterPage.locator('.ink-hover-card').count(), 0);
    await chapterPage.close();
  }
  if (process.env.ATLAS_REGRESSION_ONLY) {
    assert.deepEqual(failures, []);
  } else {
  const animationPage = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  animationPage.on('pageerror', error => failures.push(error.message));
  await enterAtlas(animationPage, `${atlasUrl}#world`);
  await selectChapter(animationPage, '03 炎黄');
  await animationPage.getByLabel('选择地图故事动画').selectOption('03-05');
  const journeyPanel = animationPage.locator('.kuafu-journey:not(.story-animation)');
  await animationPage.locator('.kuafu-journey[data-status="playing"]').waitFor();
  await animationPage.waitForTimeout(700);
  const firstPose = await journeyPanel.evaluate(element => ({ ...element.dataset }));
  await animationPage.waitForTimeout(550);
  const secondPose = await journeyPanel.evaluate(element => ({ ...element.dataset }));
  assert.ok(Number(secondPose.x) > Number(firstPose.x));
  assert.notEqual(secondPose.frame, firstPose.frame);
  await clickPlaybackControl(animationPage, "播放速度 1倍");
  const kuafuBeforeFast = Number(await journeyPanel.getAttribute('data-elapsed'));
  await animationPage.waitForTimeout(350);
  assert.ok(Number(await journeyPanel.getAttribute('data-elapsed')) - kuafuBeforeFast > 500, 'Kuafu clock advances faster at 2x');
  await animationPage.getByRole('button', { name: '暂停夸父逐日', exact: true }).click();
  await animationPage.locator('.kuafu-journey[data-status="paused"]').waitFor();
  const frozen = await journeyPanel.getAttribute('data-elapsed');
  await clickPlaybackControl(animationPage, "播放速度 2倍");
  await animationPage.waitForTimeout(500);
  assert.equal(await journeyPanel.getAttribute('data-elapsed'), frozen);
  assert.equal(await journeyPanel.getAttribute('data-status'), 'paused', 'changing Kuafu rate does not resume the animation');
  await animationPage.getByRole('button', { name: '继续夸父逐日', exact: true }).click();
  await animationPage.locator('.kuafu-journey[data-status="playing"]').waitFor();
  await journeyPanel.getByRole('button', { name: '原文 ↗', exact: true }).click();
  await animationPage.getByRole('dialog').waitFor();
  await animationPage.locator('.kuafu-journey[data-status="paused"]').waitFor();
  assert.equal(await animationPage.locator('.preview-art').count(), 0);
  await animationPage.getByRole('button', { name: '关闭', exact: true }).click();
  await animationPage.locator('.kuafu-journey[data-status="playing"]').waitFor();
  await animationPage.locator('.myth-map-canvas').scrollIntoViewIfNeeded();
  const dragBox = await animationPage.locator('.myth-map-canvas').boundingBox();
  await animationPage.mouse.move(dragBox.x + 140, dragBox.y + 180);
  await animationPage.mouse.down();
  await animationPage.mouse.move(dragBox.x + 210, dragBox.y + 185, { steps: 8 });
  await animationPage.mouse.up();
  await animationPage.locator('.kuafu-journey[data-follow="false"]').waitFor();
  assert.equal(await journeyPanel.getAttribute('data-status'), 'playing');
  await clickPlaybackControl(journeyPanel, "恢复跟随");
  await animationPage.locator('.kuafu-journey[data-follow="true"]').waitFor();
  await animationPage.locator('.map-fullscreen').click();
  await animationPage.waitForFunction(() => Boolean(document.fullscreenElement) || document.querySelector('.is-fallback-fullscreen'));
  if (await animationPage.evaluate(() => Boolean(document.fullscreenElement))) await animationPage.locator('.map-fullscreen').click();
  else await animationPage.keyboard.press('Escape');
  await animationPage.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.is-fallback-fullscreen'));
  await animationPage.getByRole('button', { name: '开始游历', exact: true }).click();
  await animationPage.locator('.story-animation[data-story="03-04"]').getByRole('button', { name: '跳过', exact: true }).click();
  await animationPage.locator('.kuafu-journey:not(.story-animation)').waitFor();
  await animationPage.waitForTimeout(4500);
  assert.equal(String(Number(await animationPage.locator('.world-layout').getAttribute('data-chapter'))), '3');
  await animationPage.locator('.kuafu-journey[data-status="completed"]').waitFor({ timeout: 32000 });
  assert.equal(await journeyPanel.getAttribute('data-phase'), 'forest');
  assert.equal(Number(await journeyPanel.getAttribute('data-y')), 580);
  await animationPage.locator('.myth-map-wrap').screenshot({ path: new URL('kuafu-03-forest.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await animationPage.waitForFunction(() => document.querySelector('.world-layout').dataset.chapter === '04', null, { timeout: 6500 });
  await animationPage.locator('.kuafu-journey:not(.story-animation)').waitFor({ state: 'detached' });
  assert.equal(await journeyPanel.count(), 0);
  assert.equal(await animationPage.locator('.ol-viewport').count(), 1);
  await animationPage.close();

  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [390, 844], [844, 390]]) {
    const motionPage = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 640 });
    motionPage.on('pageerror', error => failures.push(error.message));
    await enterAtlas(motionPage, `${atlasUrl}#world`);
    await selectChapter(motionPage, '03 炎黄');
    await motionPage.getByLabel('选择地图故事动画').selectOption('03-05');
    await motionPage.locator('.kuafu-journey[data-status="playing"]').waitFor();
    await motionPage.waitForTimeout(900);
    await motionPage.getByRole('button', { name: '暂停夸父逐日', exact: true }).click();
    const frame = await motionPage.locator('.map-surface').boundingBox();
    const exploreFrame = await motionPage.locator('.myth-map-wrap').boundingBox();
    const controls = await motionPage.locator('.kuafu-journey').boundingBox();
    const fullscreen = await motionPage.locator('.map-fullscreen').boundingBox();
    assert.ok(controls.x >= exploreFrame.x && controls.y >= frame.y + frame.height - 1 && controls.x + controls.width <= exploreFrame.x + exploreFrame.width && controls.y + controls.height <= exploreFrame.y + exploreFrame.height);
    assert.ok(controls.x + controls.width <= fullscreen.x || controls.y + controls.height <= fullscreen.y || controls.x >= fullscreen.x + fullscreen.width || controls.y >= fullscreen.y + fullscreen.height);
    const actorBounds = await motionPage.locator('.kuafu-journey').evaluate(panel => ({ x: Number(panel.dataset.screenX), y: Number(panel.dataset.screenY), size: Number(panel.dataset.size) }));
    assert.ok(actorBounds.x - actorBounds.size / 2 >= 0 && actorBounds.x + actorBounds.size / 2 <= frame.width && actorBounds.y - actorBounds.size >= 0 && actorBounds.y <= frame.height, 'Actor must stay visible in the map');
    assert.ok(frame.y + actorBounds.y <= controls.y || frame.x + actorBounds.x - actorBounds.size / 2 >= controls.x + controls.width || frame.x + actorBounds.x + actorBounds.size / 2 <= controls.x, 'Journey controls must not obscure the actor');
    await motionPage.locator('.myth-map-wrap').screenshot({ path: new URL(`kuafu-03-${width}x${height}.png`, output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
    await selectChapter(motionPage, '04 五帝后期');
    assert.equal(await motionPage.locator('.kuafu-journey:not(.story-animation)').count(), 0);
    await selectChapter(motionPage, '03 炎黄');
    await motionPage.getByLabel('选择地图故事动画').selectOption('03-05');
    await motionPage.locator('.kuafu-journey[data-status="playing"]').waitFor();
    assert.ok(Number(await motionPage.locator('.kuafu-journey').getAttribute('data-elapsed')) < 1500);
    await motionPage.close();
  }
  const reducedPage = await browser.newPage({ reducedMotion: 'reduce' });
  await enterAtlas(reducedPage, `${atlasUrl}#world`);
  await selectChapter(reducedPage, '03 炎黄');
  await reducedPage.getByLabel('选择地图故事动画').selectOption('03-05');
  await reducedPage.locator('.kuafu-journey[data-status="reduced"] button').first().waitFor({ state: 'visible' });
  await reducedPage.getByRole('button', { name: '下一幕', exact: true }).click();
  await reducedPage.locator('.kuafu-journey[data-phase="drink"]').waitFor();
  assert.equal(await reducedPage.locator('.kuafu-journey').getAttribute('data-elapsed'), '9000');
  await reducedPage.waitForTimeout(400);
  assert.equal(await reducedPage.locator('.kuafu-journey').getAttribute('data-elapsed'), '9000');
  await reducedPage.close();
  assert.deepEqual(failures, []);
  console.log('PASS: Kuafu movement/frame cycle, pause/resume, detail pause, drag/follow, fullscreen, timeline handoff, re-entry, five viewports and reduced motion.');
  const storyConfig = JSON.parse(await readFile(new URL('../public/data/atlas/story-animations.json', import.meta.url), 'utf8'));
  for (const story of storyConfig.stories) {
    assert.equal(catalog.events.find(event => event.id === (story.source_event_id || story.id)).geometry, null);
    if (story.renderer === 'remotion') continue;
    if (story.sheet) { assert.ok(story.sheet.frames.length > 0); await access(new URL(`../public${story.sheet.url}`, import.meta.url)); }
    for (const asset of Object.values(story.effect_assets || {})) await access(new URL(`../public${asset.url}`, import.meta.url));
  }
  const storyPage = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  storyPage.on('pageerror', error => failures.push(error.message));
  await installClock(storyPage);
  await enterAtlas(storyPage, `${atlasUrl}#world`);
  await selectChapter(storyPage, '03 炎黄');
  await storyPage.getByLabel('选择地图故事动画').selectOption('03-05');
  await storyPage.locator('.kuafu-journey[data-status="playing"]').waitFor();
  await storyPage.clock.runFor(Math.round((9600) / BASE_PLAYBACK_RATE));
  await storyPage.locator('.kuafu-journey[data-phase="drink"]').waitFor();
  await storyPage.getByRole('button', { name: '暂停夸父逐日', exact: true }).click();
  await storyPage.locator('.myth-map-wrap').screenshot({ path: new URL('kuafu-rivers.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await storyPage.getByLabel('选择地图故事动画').selectOption('03-04');
  const local = storyPage.locator('.story-animation');
  await storyPage.locator('.story-animation[data-status="playing"]').waitFor();
  assert.equal(await storyPage.locator('.kuafu-journey').count(), 1);
  await storyPage.clock.runFor(Math.round((2200) / BASE_PLAYBACK_RATE));
  const outboundX = Number(await local.getAttribute('data-x'));
  await storyPage.clock.runFor(Math.round((1000) / BASE_PLAYBACK_RATE));
  assert.ok(Number(await local.getAttribute('data-x')) > outboundX);
  await storyPage.getByRole('button', { name: '暂停精卫填海', exact: true }).click();
  await storyPage.locator('.story-animation[data-status="paused"]').waitFor();
  await storyPage.clock.runFor(Math.round((100) / BASE_PLAYBACK_RATE));
  const frozenStory = await local.getAttribute('data-elapsed');
  await storyPage.clock.runFor(Math.round((600) / BASE_PLAYBACK_RATE));
  assert.equal(await local.getAttribute('data-elapsed'), frozenStory);
  await storyPage.getByRole('button', { name: '继续精卫填海', exact: true }).click();
  await storyPage.locator('.myth-map-canvas').scrollIntoViewIfNeeded();
  const storyMapBounds = await storyPage.locator('.myth-map-canvas').boundingBox();
  await storyPage.mouse.move(storyMapBounds.x + 110, storyMapBounds.y + 160);
  await storyPage.mouse.down();
  await storyPage.mouse.move(storyMapBounds.x + 170, storyMapBounds.y + 165, { steps: 8 });
  await storyPage.mouse.up();
  await storyPage.locator('.story-animation[data-follow="false"]').waitFor();
  await clickPlaybackControl(local, "恢复跟随");
  await storyPage.locator('.story-animation[data-follow="true"]').waitFor();
  await local.getByRole('button', { name: '原文 ↗', exact: true }).click();
  await storyPage.locator('.story-animation[data-status="paused"]').waitFor();
  await storyPage.getByRole('button', { name: '关闭', exact: true }).click();
  await storyPage.locator('.story-animation[data-status="playing"]').waitFor();
  await storyPage.clock.runFor(Math.round((19000) / BASE_PLAYBACK_RATE));
  await storyPage.locator('.story-animation[data-status="completed"]').waitFor();
  await clickPlaybackControl(storyPage, "重播精卫填海");
  await storyPage.locator('.story-animation[data-status="playing"]').waitFor();
  assert.equal(await local.getAttribute('data-status'), 'playing');
  await selectChapter(storyPage, '04 五帝后期');
  await storyPage.getByLabel('选择地图故事动画').selectOption('04-02');
  await storyPage.locator('.story-animation[data-status="playing"]').waitFor();
  await storyPage.clock.runFor(Math.round((7000) / BASE_PLAYBACK_RATE));
  assert.equal(await local.getAttribute('data-frame'), '4');
  assert.equal(await local.getAttribute('data-shot-state'), 'flight');
  await storyPage.getByRole('button', { name: '开始游历', exact: true }).click();
  await storyPage.clock.runFor(Math.round((4100) / BASE_PLAYBACK_RATE));
  assert.equal(String(Number(await storyPage.locator('.world-layout').getAttribute('data-chapter'))), '4');
  await storyPage.clock.runFor(Math.round((11000) / BASE_PLAYBACK_RATE));
  assert.equal(String(Number(await storyPage.locator('.world-layout').getAttribute('data-chapter'))), '5');
  assert.equal(await storyPage.locator('.story-animation[data-story="05-01"]').count(), 1);
  assert.equal(await storyPage.locator('.ol-viewport').count(), 1);
  await storyPage.close();
  }
  const impactPage = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  impactPage.on('pageerror', error => failures.push(error.message));
  await installClock(impactPage);
  await enterAtlas(impactPage, `${atlasUrl}#world`);
  await selectChapter(impactPage, '04 五帝后期');
  await impactPage.getByLabel('选择地图故事动画').selectOption('04-02');
  const impactStory = impactPage.locator('.story-animation');
  await impactPage.locator('.story-animation[data-status="playing"]').waitFor();
  await impactPage.clock.pauseAt(await impactPage.evaluate(() => Date.now() + 1000));
  await clickPlaybackControl(impactStory, "重播");
  await impactPage.clock.runFor(Math.round((7100) / BASE_PLAYBACK_RATE));
  assert.equal(await impactStory.getAttribute('data-shot-state'), 'flight');
  await impactPage.locator('.myth-map-wrap').screenshot({ path: new URL('04-02-arrow-flight-1366x768.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await impactPage.clock.runFor(Math.round((800) / BASE_PLAYBACK_RATE));
  assert.equal(await impactStory.getAttribute('data-shot-state'), 'impact');
  await impactPage.clock.runFor(Math.round((200) / BASE_PLAYBACK_RATE));
  assert.ok(['1', '2'].includes(await impactStory.getAttribute('data-hit-frame')), 'impact animation reaches a cracked response frame');
  const lockedSunPosition = await impactStory.getAttribute('data-hit-sun-position');
  await impactPage.locator('.myth-map-wrap').screenshot({ path: new URL('04-02-sun-impact-1366x768.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await impactPage.clock.runFor(Math.round((1300) / BASE_PLAYBACK_RATE));
  assert.equal(await impactStory.getAttribute('data-shot-state'), 'settled');
  assert.equal(await impactStory.getAttribute('data-hit-frame'), '3', 'cracked impact frame remains visible after the response animation');
  assert.equal(await impactStory.getAttribute('data-hit-sun-position'), lockedSunPosition, 'the impacted sun stays at its impact coordinates');
  await impactPage.clock.runFor(Math.round((1000) / BASE_PLAYBACK_RATE));
  assert.equal(await impactStory.getAttribute('data-hit-frame'), '3');
  assert.equal(await impactStory.getAttribute('data-hit-sun-position'), lockedSunPosition, 'the impacted sun does not drift or recover');
  await impactPage.locator('.myth-map-wrap').screenshot({ path: new URL('04-02-sun-impact-held-1366x768.png', output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  await impactPage.getByRole('button', { name: '暂停大羿射日', exact: true }).click();
  await impactPage.locator('.story-animation[data-status="paused"]').waitFor();
  await impactPage.clock.runFor(Math.round((120) / BASE_PLAYBACK_RATE));
  const frozenDayi = await impactStory.getAttribute('data-elapsed');
  await impactPage.clock.runFor(Math.round((500) / BASE_PLAYBACK_RATE));
  assert.equal(await impactStory.getAttribute('data-elapsed'), frozenDayi, 'Dayi impact animation pauses on the shared clock');
  await impactPage.getByRole('button', { name: '继续大羿射日', exact: true }).click();
  await clickPlaybackControl(impactPage, "重播");
  await impactPage.clock.runFor(Math.round((100) / BASE_PLAYBACK_RATE));
  assert.equal(await impactStory.getAttribute('data-shot-state'), 'aim', 'Dayi replay clears the previous shot and impact state');
  await impactPage.close();
  for (const [width, height] of [[1920, 1080], [1366, 768], [1280, 720], [390, 844], [844, 390]]) {
    const checkPage = await browser.newPage({ viewport: { width, height }, hasTouch: width <= 640 });
    checkPage.on('pageerror', error => failures.push(error.message));
    await installClock(checkPage);
    await enterAtlas(checkPage, `${atlasUrl}#world`);
    for (const [chapter, id, title] of [['02 三皇五氏', '02-04', '燧人取火'], ['03 炎黄', '03-04', '精卫填海'], ['04 五帝后期', '04-02', '大羿射日'], ['05 禹夏', '05-01', '大禹治水']]) {
      console.log(`Checking ${id} at ${width}x${height}`);
      await startMapStory(checkPage, chapter, id);
      await checkPage.clock.runFor(Math.round((id === '02-04' ? 9800 : id === '04-02' ? 7000 : 1600) / BASE_PLAYBACK_RATE));
      if (id === '04-02') assert.equal(await checkPage.locator('.story-animation').getAttribute('data-shot-state'), 'flight', `${id}: arrow visible at ${width}x${height}`);
      await checkPage.getByRole('button', { name: `暂停${title}`, exact: true }).click();
      const bounds = await checkPage.locator('.map-surface').boundingBox();
      const hud = await checkPage.locator('.story-animation').boundingBox();
      const actor = await checkPage.locator('.story-animation').evaluate(element => ({ x: Number(element.dataset.screenX), y: Number(element.dataset.screenY), size: Number(element.dataset.size) }));
      assert.ok(actor.x - actor.size / 2 >= 0 && actor.x + actor.size / 2 <= bounds.width && actor.y - actor.size >= 0 && actor.y <= bounds.height, `${id}: actor visible at ${width}x${height}`);
      assert.ok(bounds.y + actor.y <= hud.y || bounds.x + actor.x - actor.size / 2 >= hud.x + hud.width || bounds.x + actor.x + actor.size / 2 <= hud.x, `${id}: HUD avoids actor at ${width}x${height}`);
      assert.ok(hud.x >= bounds.x && hud.x + hud.width <= bounds.x + bounds.width);
      await checkPage.locator('.myth-map-wrap').screenshot({ path: new URL(`${id}-${width}x${height}.png`, output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
      await checkPage.locator('.map-fullscreen').click();
      await checkPage.waitForFunction(() => Boolean(document.fullscreenElement) || document.querySelector('.is-fallback-fullscreen'));
      await checkPage.clock.runFor(Math.round((400) / BASE_PLAYBACK_RATE));
      const layerSwitches = checkPage.locator('.myth-layer-switches');
      const canvasBeforeTools = await checkPage.locator('.myth-map-canvas').boundingBox();
      await checkPage.locator('.map-tools summary').click();
      await layerSwitches.locator('input').nth(0).check();
      await layerSwitches.locator('input').nth(1).check();
      await checkPage.clock.runFor(Math.round((400) / BASE_PLAYBACK_RATE));
      const canvasWithTools = await checkPage.locator('.myth-map-canvas').boundingBox();
      assert.ok(Math.abs(canvasWithTools.height - canvasBeforeTools.height) <= 1, 'Expanding tools preserves fullscreen canvas height');
      const navRect = await checkPage.locator('.fullscreen-chapter-nav').boundingBox();
      const switchesRect = await layerSwitches.boundingBox();
      assert.ok(switchesRect.y >= navRect.y + navRect.height || switchesRect.x + switchesRect.width <= navRect.x || switchesRect.x >= navRect.x + navRect.width, `fullscreen layer switches clear chapter navigation ${width}x${height}`);
      await assertFullscreenLayout(checkPage, id + " fullscreen");
      const fullBounds = await checkPage.locator('.myth-map-canvas').boundingBox();
      const fullActor = await checkPage.locator('.story-animation').evaluate(element => ({ x: Number(element.dataset.screenX), y: Number(element.dataset.screenY), size: Number(element.dataset.size) }));
      assert.ok(fullActor.x - fullActor.size / 2 >= 0 && fullActor.x + fullActor.size / 2 <= fullBounds.width && fullActor.y - fullActor.size >= 0 && fullActor.y <= fullBounds.height, `${id}: fullscreen actor visible at ${width}x${height}`);
      if (id === '05-01') {
        const rectangles = JSON.parse(await checkPage.locator('.story-animation').getAttribute('data-scene-bounds'));
        assert.ok(rectangles.every(([left, top, right, bottom]) => left >= 0 && top >= 0 && right <= fullBounds.width && bottom <= fullBounds.height), `flood actors and waves fit fullscreen ${width}x${height}`);
      }
      await checkPage.locator('.myth-map-wrap').screenshot({ path: new URL(`${id}-${width}x${height}-fullscreen.png`, output).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
      await checkPage.locator('.map-fullscreen').click();
      await checkPage.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.is-fallback-fullscreen'));
      await checkPage.clock.runFor(Math.round((400) / BASE_PLAYBACK_RATE));
      await checkPage.getByLabel('选择地图故事动画').selectOption('');
      assert.equal(await checkPage.locator('.kuafu-journey').count(), 0);
    }
    await checkPage.close();
  }
  const fallbackPage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  fallbackPage.on('pageerror', error => failures.push(error.message));
  await installClock(fallbackPage);
  await fallbackPage.route('**/dayi-arrow-v2.webp', route => route.abort());
  await enterAtlas(fallbackPage, `${atlasUrl}#world`);
  await selectChapter(fallbackPage, '04 五帝后期');
  await fallbackPage.getByLabel('选择地图故事动画').selectOption('04-02');
  await fallbackPage.locator('.story-animation[data-status="playing"]').waitFor();
  await fallbackPage.clock.runFor(Math.round((7000) / BASE_PLAYBACK_RATE));
  assert.equal(await fallbackPage.locator('.story-animation').getAttribute('data-shot-state'), 'flight', 'optional Dayi artwork failure retains the basic arrow flight');
  await fallbackPage.close();
  const staticPage = await browser.newPage({ reducedMotion: 'reduce' });
  await enterAtlas(staticPage, `${atlasUrl}#world`);
  await selectChapter(staticPage, '03 炎黄');
  await staticPage.getByLabel('选择地图故事动画').selectOption('03-04');
  await staticPage.locator('.story-animation[data-status="reduced"]').waitFor();
  await staticPage.locator('.story-animation button').first().click();
  await staticPage.waitForFunction(() => document.querySelector('.story-animation')?.dataset.elapsed === '1500');
  assert.equal(await staticPage.locator('.story-animation').getAttribute('data-elapsed'), '1500');
  await staticPage.waitForTimeout(300);
  assert.equal(await staticPage.locator('.story-animation').getAttribute('data-elapsed'), '1500');
  await staticPage.close();
  const boundaries = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  boundaries.on('pageerror', error => failures.push(error.message));
  await installClock(boundaries);
  await enterAtlas(boundaries, `${atlasUrl}#world`);
  const scene = boundaries.locator('.story-animation');
  await selectChapter(boundaries, '02 三皇五氏');
  await boundaries.getByLabel('选择地图故事动画').selectOption('02-04');
  await boundaries.locator('.story-animation[data-status="playing"]').waitFor();
  await clickPlaybackControl(boundaries, "播放速度 1倍");
  await boundaries.clock.runFor(Math.round((500) / BASE_PLAYBACK_RATE));
  const suirenFastElapsed = Number(await scene.getAttribute('data-elapsed'));
  await boundaries.clock.runFor(Math.round((500) / BASE_PLAYBACK_RATE));
  assert.ok(Number(await scene.getAttribute('data-elapsed')) - suirenFastElapsed > 800, 'map story clock advances at 2x');
  await boundaries.getByRole('button', { name: '暂停燧人取火', exact: true }).click();
  await boundaries.clock.runFor(Math.round((100) / BASE_PLAYBACK_RATE));
  const suirenFrozen = await scene.getAttribute('data-elapsed');
  await clickPlaybackControl(boundaries, "播放速度 2倍");
  await boundaries.clock.runFor(Math.round((500) / BASE_PLAYBACK_RATE));
  assert.equal(await scene.getAttribute('data-elapsed'), suirenFrozen, 'changing map story rate while paused does not resume it');
  await clickPlaybackControl(boundaries, "播放速度 1倍");
  await boundaries.clock.runFor(Math.round((500) / BASE_PLAYBACK_RATE));
  assert.equal(await scene.getAttribute('data-elapsed'), suirenFrozen);
  await clickPlaybackControl(boundaries, "重播");
  assert.equal(await scene.getAttribute('data-playback-rate'), '2', 'replay keeps the selected map story rate');
  await clickPlaybackControl(boundaries, "播放速度 2倍");
  await boundaries.clock.runFor(Math.round((1000) / BASE_PLAYBACK_RATE));
  assert.ok(['0', '1'].includes(await scene.getAttribute('data-frame')), 'Suiren firewood/fire are shown in the actor atlas poses');
  await clickPlaybackControl(boundaries, "重播");
  await boundaries.clock.runFor(Math.round((100) / BASE_PLAYBACK_RATE));
  assert.ok(Number(await scene.getAttribute('data-elapsed')) < 300, 'replay returns to the integrated Suiren animation');
  await selectChapter(boundaries, '04 五帝后期');
  await boundaries.getByLabel('选择地图故事动画').selectOption('04-02');
  await boundaries.locator('.story-animation[data-status="playing"]').waitFor();
  assert.equal(await scene.getAttribute('data-playback-rate'), '1', 'switching stories restores 1x');
  await boundaries.clock.pauseAt(await boundaries.evaluate(() => Date.now() + 1000));
  await clickPlaybackControl(boundaries, "重播");
  await boundaries.clock.runFor(Math.round((100) / BASE_PLAYBACK_RATE));
  assert.ok(Number(await scene.getAttribute('data-elapsed')) < 150, 'Frozen replay commits before boundary checks');
  await boundaries.clock.runFor(Math.round((6300) / BASE_PLAYBACK_RATE));
  assert.equal(await scene.getAttribute('data-frame'), '3');
  assert.equal(await scene.getAttribute('data-arrow'), 'null');
  await boundaries.clock.runFor(Math.round((300) / BASE_PLAYBACK_RATE));
  assert.equal(await scene.getAttribute('data-frame'), '4');
  assert.ok(JSON.parse(await scene.getAttribute('data-arrow')).flat().every(Number.isFinite));
  await selectChapter(boundaries, '05 禹夏');
  await boundaries.getByLabel('选择地图故事动画').selectOption('05-01');
  await boundaries.locator('.story-animation[data-status="playing"]').waitFor();
  await boundaries.clock.runFor(Math.round((3000) / BASE_PLAYBACK_RATE));
  assert.equal(await scene.getAttribute('data-channel-area'), null, 'flood does not draw an area polygon');
  assert.equal(await scene.getAttribute('data-arrow'), 'null', 'flood does not draw a dashed route');
  await boundaries.clock.runFor(Math.round((1200) / BASE_PLAYBACK_RATE));
  assert.equal(await scene.getAttribute('data-channel-area'), null);
  await boundaries.close();

  const loadingPage = await browser.newPage();
  loadingPage.on('pageerror', error => failures.push(error.message));
  let releaseAsset;
  const heldAsset = new Promise(resolve => { releaseAsset = resolve; });
  await loadingPage.route('**/suiren-after-fire-v3.webp', async route => { await heldAsset; await route.continue(); });
  await enterAtlas(loadingPage, `${atlasUrl}#world`);
  await selectChapter(loadingPage, '02 三皇五氏');
  await loadingPage.getByLabel('选择地图故事动画').selectOption('02-04');
  await loadingPage.locator('.story-animation[data-status="loading"]').waitFor();
  await installClock(loadingPage);
  await loadingPage.clock.pauseAt(await loadingPage.evaluate(() => Date.now() + 1000));
  await loadingPage.clock.runFor(500);
  assert.equal(await loadingPage.locator('.story-animation').getAttribute('data-elapsed'), '0');
  releaseAsset();
  await loadingPage.locator('.story-animation[data-status="playing"]').waitFor();
  assert.equal(await loadingPage.locator('.story-animation').getAttribute('data-elapsed'), '0', 'Asset loading does not consume story time');
  await loadingPage.clock.runFor(50);
  await loadingPage.clock.runFor(Math.round(200 / BASE_PLAYBACK_RATE));
  assert.ok(Number(await loadingPage.locator('.story-animation').getAttribute('data-elapsed')) > 0);
  assert.ok(Number(await loadingPage.locator('.story-animation').getAttribute('data-elapsed')) < 500);
  await loadingPage.close();
  const retryPage = await browser.newPage();
  let failOnce = true;
  await retryPage.route('**/dayu-wave-loop.webp', route => { if (failOnce) { failOnce = false; return route.abort(); } return route.continue(); });
  await enterAtlas(retryPage, `${atlasUrl}#world`);
  await selectChapter(retryPage, '05 禹夏');
  await retryPage.getByLabel('选择地图故事动画').selectOption('05-01');
  await retryPage.locator('.story-animation[data-status="error"]').waitFor();
  assert.equal(await retryPage.locator('.story-animation').getByRole('button', { name: '跳过', exact: true }).count(), 1);
  await installClock(retryPage);
  await retryPage.clock.pauseAt(await retryPage.evaluate(() => Date.now() + 1000));
  await retryPage.getByRole('button', { name: '重新载入', exact: true }).click();
  await retryPage.locator('.story-animation[data-status="playing"]').waitFor();
  assert.equal(await retryPage.locator('.story-animation').getAttribute('data-elapsed'), '0', 'Retry restarts at zero after assets are ready');
  await retryPage.clock.runFor(50);
  await retryPage.clock.runFor(Math.round(200 / BASE_PLAYBACK_RATE));
  assert.ok(Number(await retryPage.locator('.story-animation').getAttribute('data-elapsed')) > 0);
  assert.ok(Number(await retryPage.locator('.story-animation').getAttribute('data-elapsed')) < 500);
  await retryPage.close();
  assert.deepEqual(failures, []);
  console.log('PASS: river scene, Jingwei and Dayi playback/switching, pause/detail/replay, timeline handoff, ten viewport scenes, reduced motion and cleanup.');
  }
  if (!process.env.ATLAS_STORY_ONLY) console.log('PASS: regression; timeline/source/asset/geometry checks for chapters 05–07; chapter 06/07 details; native and fallback fullscreen; chapter 05 portrait/detail fit at 5 viewport sizes.');
} finally {
  await browser.close();
}
