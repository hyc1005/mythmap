import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { readExploration, explorationUrl } from '../src/exploration.js';
import { validateWorld } from '../src/world-validation.js';
import { playbackState } from '../src/playback.js';
import { contentOrigin } from '../src/content-provenance.js';
import { geographicReferences, validReference } from '../src/geography.js';
import { httpsUrl } from '../src/external-url.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const world = await read('../public/data/myth-world.json');
const characterArt = await read('../../data/character-artwork-registry.json');
const artVersions = new Map(characterArt.works.map(work => [work.version_id, work]));
assert.equal(artVersions.size, characterArt.works.length, 'Unique character artwork versions');
for (const binding of characterArt.approved_bindings) {
  const entry = [...world.domains, ...world.text_entities].find(record => record.id === binding.entry_id);
  const version = artVersions.get(binding.version_id);
  assert.ok(entry && version, 'Approved binding resolves to an existing entry and version');
  for (const field of binding.fields) assert.equal(entry[field], version.logical_artwork.replace('/data/atlas/myth-icons/', ''), `${entry.id}: approved ${field}`);
}
for (const version of characterArt.works) {
  const original = await readFile(new URL('../../' + version.master_file, import.meta.url));
  assert.equal(createHash('sha256').update(original).digest('hex'), version.master_sha256, version.version_id + ': original artwork');
  for (const variant of Object.values(version.variants)) {
    const bytes = await readFile(new URL('../public' + variant.path, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), variant.sha256, version.version_id + ': derived artwork');
    assert.equal(bytes.length, variant.bytes);
  }
}
assert.equal(world.domains.find(entry => entry.id === 'domain-yushan').artwork,
  world.text_entities.find(entry => entry.id === 'deity-xishan-xiwangmu-yushan').artwork, 'Mount Yu uses one confirmed Xiwangmu baseline');
const activePortrait = artVersions.get(characterArt.approval.approved_version);
const refinedPortraits = await read('../src/refined-artwork.json');
assert.ok(activePortrait, 'Confirmed character artwork version exists');
for (const [variant, expected] of Object.entries(activePortrait.variants)) {
  assert.equal(refinedPortraits[activePortrait.logical_artwork]?.[variant]?.path, expected.path, 'Published refinement uses approved ' + variant);
}
for (const repair of characterArt.display_repairs || []) {
  for (const alias of repair.logical_artworks) {
    for (const [variant, expected] of Object.entries(repair.variants)) {
      assert.equal(refinedPortraits[alias]?.[variant]?.path, expected.path, repair.repair_id + ': shared display variant');
      const bytes = await readFile(new URL('../public' + expected.path, import.meta.url));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256, repair.repair_id + ': derived bytes');
    }
  }
  for (const source of repair.sources) {
    const bytes = await readFile(new URL('../../' + source.path, import.meta.url));
    const normalized = source.sha256_lf ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n')) : bytes;
    assert.equal(createHash('sha256').update(normalized).digest('hex'), source.sha256_lf || source.sha256, repair.repair_id + ': preserved source');
  }
}
const english = await read('../src/locale-content-en.json');
for (const [id, translation] of Object.entries(english)) {
  for (const field of ['name', 'label', 'source', 'quote', 'description', 'direction', 'place_basis', 'content_note', 'editorial_note', 'artwork_caption']) {
    assert.doesNotMatch(translation[field] || '', /[\u3400-\u9fff]/, `${id}: English ${field}`);
  }
}
const catalog = await read('../public/data/atlas/catalog.json');
const associations = await read('../src/geography-associations.json');
const overseas = await read('../src/overseas-south.json');
assert.ok(httpsUrl(overseas.revision), 'Overseas South: HTTPS revision URL');
assert.equal(contentOrigin('01-01').family, 'other_classic', 'Pangu is not attributed to the Shanhaijing');
assert.equal(contentOrigin('01-02').family, 'other_classic', 'Nuwa creating humans keeps its actual book family');
assert.equal(contentOrigin('03-04').family, 'shanhaijing');
assert.equal(contentOrigin('07-01').family, 'other_classic', 'King Mu keeps the Mutianzi Zhuan provenance');
assert.equal(contentOrigin({ id: '03-04', source: 'Untranslated placeholder' }).family, 'shanhaijing', 'Labels use stable IDs, not display-language matching');
assert.equal(contentOrigin({ id: 'unknown', source: '《山海经》' }).family, 'pending', 'Unknown records do not gain a verified source from their display text');
for (const record of [...world.beasts, ...world.places, ...world.domains, ...world.natural_features, ...world.passages, ...world.text_entities, ...catalog.events]) assert.notEqual(contentOrigin(record).family, 'pending', record.id);
const references = geographicReferences(catalog);
assert.equal(references.filter(record => contentOrigin(record).family === 'local_tradition').length, 4);
assert.equal(references.filter(record => contentOrigin(record).family === 'modern_research').length, 28);
const animations = await read('../public/data/atlas/story-animations.json');
const journey = await read('../public/data/atlas/kuafu-journey.json');
const optimized = await read('../src/optimized-assets.json');
const previews = await read('../src/preview-assets.json');
validateWorld(world);
for (const mutate of [data => data.domains[0].place_id = 'missing', data => data.places[0].x = NaN,
  data => data.stages[1].extent = [20, 0, 10, 50], data => data.beasts[0].name = '', data => delete data.revision,
  data => data.revision = 'incompatible', data => delete data.coordinate_note, data => data.stages.reverse()]) {
  const invalid = structuredClone(world); mutate(invalid);
  assert.throws(() => validateWorld(invalid, world.revision), /Invalid world/);
}
assert.equal(playbackState({ error: true, ready: true }), 'error');
assert.equal(playbackState({ ready: true, reduced: true }), 'manual');
assert.equal(playbackState({ ready: true, complete: true, reduced: true }), 'completed');
assert.equal(playbackState({ ready: true, blocked: true }), 'paused');

function unique(items, name) {
  const ids = items.map(item => item.id);
  assert.ok(ids.every(id => typeof id === 'string' && id.trim()), `${name}: missing ID`);
  assert.equal(new Set(ids).size, ids.length, `${name}: duplicate ID`);
}
for (const [name, items] of Object.entries(world)) if (Array.isArray(items) && name !== 'relations') unique(items, name);
for (const [name, items] of Object.entries(catalog)) if (Array.isArray(items)) unique(items, name);
unique(animations.stories, 'animations');
const stages = new Set(world.stages.map(stage => stage.id));
const events = new Set(catalog.events.map(event => event.id));
const places = new Set(world.places.map(place => place.id));
const people = new Set(catalog.people.map(person => person.id));
const sources = new Set(catalog.sources.map(source => source.id));
const eventById = new Map(catalog.events.map(event => [event.id, event]));
const candidateIds = new Set(catalog.candidates.map(item => item.id));
assert.deepEqual(catalog.stages.map(stage => stage.id), world.stages.map(stage => stage.id), 'Catalog chapter order');
assert.ok(associations.evidence_updates && Object.getPrototypeOf(associations.evidence_updates) === Object.prototype, 'Geography evidence updates must be an object');
for (const id of Object.keys(associations.evidence_updates)) assert.ok(candidateIds.has(id), `Unknown geography evidence update: ${id}`);
const rawReferences = [...catalog.candidates, ...associations.features];
unique(rawReferences, 'geographic references');
for (const item of rawReferences) {
  const props = item.properties;
  const event = eventById.get(props.entity_id);
  assert.ok(event && stages.has(props.stage_id) && props.stage_id === event.properties.stage_id, `${item.id}: invalid event or chapter`);
  assert.ok(validReference(item), `${item.id}: invalid geometry or verification status`);
  assert.ok(httpsUrl(props.coordinate_source), `${item.id}: invalid coordinate source URL`);
  for (const id of props.source_ids || []) assert.ok(sources.has(id), `${item.id}: unknown source ${id}`);
}
assert.equal(references.length, rawReferences.length, 'Every geographic reference remains valid after evidence updates');
for (const item of references) {
  const props = item.properties;
  assert.ok(Array.isArray(props.evidence), `${item.id}: invalid evidence list`);
  for (const evidence of props.evidence) assert.ok(httpsUrl(evidence.url), `${item.id}: invalid evidence URL`);
  if (props.account) {
    assert.ok(Array.isArray(props.account.source_urls) && props.account.source_urls.length > 0, `${item.id}: missing account sources`);
    assert.ok(props.account.source_urls.every(url => props.evidence.some(evidence => evidence.url === url)), `${item.id}: unresolved account source`);
  }
  assert.equal(props.stage_id, eventById.get(props.entity_id)?.properties.stage_id, `${item.id}: invalid merged event or chapter`);
  assert.ok(httpsUrl(props.coordinate_source), `${item.id}: invalid merged coordinate source URL`);
}
unique(overseas.records, 'Overseas South excerpts');
assert.ok(world.beasts.some(record => record.id === 'beast-bifang'), 'Overseas South Bifang cross-reference resolves');
for (const stage of catalog.stages) for (const id of stage.event_ids) {
  assert.ok(events.has(id), `${stage.id}: unknown event ${id}`);
  assert.equal(catalog.events.find(event => event.id === id).properties.stage_id, stage.id);
}
for (const event of catalog.events) {
  const props = event.properties;
  if (props.map_visible) assert.ok(Array.isArray(props.layout_hint) && props.layout_hint.length === 2
    && props.layout_hint.every((n, i) => Number.isFinite(n) && n >= 0 && n <= [1200, 800][i]), `${event.id}: layout coordinates`);
  assert.ok(props.stage_id === null || stages.has(props.stage_id), `${event.id}: invalid chapter`);
  assert.equal(props.id, event.id);
  for (const id of props.person_ids || []) assert.ok(people.has(id), `${event.id}: unknown person ${id}`);
  for (const id of props.source_ids || []) assert.ok(sources.has(id), `${event.id}: unknown source ${id}`);
  if (props.parent_event_id) assert.ok(events.has(props.parent_event_id), `${event.id}: invalid parent`);
}
for (const item of [...world.beasts, ...world.places, ...world.domains, ...world.natural_features, ...world.passages, ...world.text_entities]) {
  assert.ok(stages.has(item.reveal_chapter), `${item.id}: invalid reveal chapter`);
  if (item.place_id) assert.ok(places.has(item.place_id), `${item.id}: unknown place`);
}
for (const relation of world.relations) assert.ok(places.has(relation.from) && places.has(relation.to), 'Unknown relation endpoint');
for (const story of [...animations.stories, journey]) {
  assert.ok(stages.has(story.stage_id), `${story.id}: invalid chapter`);
  assert.ok(events.has(story.source_event_id || story.event_id || story.id), `${story.id}: unknown event`);
  assert.ok(Number.isFinite(story.duration_ms) && story.duration_ms > 0);
  assert.equal(story.phases[0].from_ms, 0, `${story.id}: initial phase starts at zero`);
  story.phases.forEach((phase, index) => {
    assert.ok(phase.from_ms >= 0 && phase.from_ms < story.duration_ms, `${story.id}: phase outside duration`);
    if (index) assert.ok(phase.from_ms > story.phases[index - 1].from_ms, `${story.id}: phases must be ordered`);
    if (phase.to_ms !== undefined) {
      assert.ok(phase.to_ms > phase.from_ms && phase.to_ms <= story.duration_ms);
      if (index) assert.equal(phase.from_ms, story.phases[index - 1].to_ms, 'Phase intervals must be contiguous');
    }
  });
}

const assets = new Set();
function collect(value, key = '') {
  if (typeof value === 'string') {
    if (value.startsWith('/data/')) assets.add(value);
    else if (['artwork', 'artworks', 'actor_art'].includes(key) && /\.(webp|png|svg|jpg)$/.test(value)) assets.add(`/data/atlas/myth-icons/${value}`);
  } else if (Array.isArray(value)) value.forEach(item => collect(item, key));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([name, item]) => collect(item, name));
}
[world, catalog, animations, journey].forEach(data => collect(data));
for (const path of assets) await access(new URL(`../public${path}`, import.meta.url));
for (const [original, item] of Object.entries(optimized)) {
  await access(new URL(`../public${item.path}`, import.meta.url));
  if (original !== 'bookplate') await access(new URL(`../public${original}`, import.meta.url));
  assert.ok(item.optimized_bytes < item.original_bytes, `${original}: optimized asset must be smaller`);
}
for (const [original, variants] of Object.entries(previews)) {
  await access(new URL(`../public${original}`, import.meta.url));
  for (const [variant, item] of Object.entries(variants)) {
    await access(new URL(`../public${item.path}`, import.meta.url));
    assert.ok(Math.max(...item.dimensions) <= (variant === 'card' ? 320 : 480));
  }
}
const before = Object.values(optimized).reduce((sum, item) => sum + item.original_bytes, 0);
const after = Object.values(optimized).reduce((sum, item) => sum + item.optimized_bytes, 0);
assert.ok(after <= before * .7, 'Publishing images reduce total bytes by at least 30%');
assert.deepEqual(readExploration('?chapter=invalid&item=03-05', world, catalog), { stageIndex: 0, item: null, shared: true });
assert.equal(readExploration('?chapter=03&item=invalid', world, catalog).item, null);
assert.equal(readExploration('?item=03-05', world, catalog).stageIndex, 3);
assert.equal(readExploration('?chapter=01&item=03-05', world, catalog).item, null);
assert.equal(readExploration('?chapter=03&item=03-05', world, catalog).item, '03-05');
assert.equal(readExploration('?item=08-01', world, catalog).item, null, 'Unassigned archive records do not become public links');
const url = explorationUrl('https://example.com/mythmap/?lang=en', '03', '03-05', 'zh');
assert.equal(url.pathname, '/mythmap/');
assert.equal(url.searchParams.get('item'), '03-05');
assert.equal(explorationUrl(url, '04', null, 'en').searchParams.has('item'), false);
console.log(`PASS: IDs, chapter/source/place references, ${assets.size} assets, phase ordering and share parameters; publishing images ${(100 * (1 - after / before)).toFixed(1)}% smaller.`);
