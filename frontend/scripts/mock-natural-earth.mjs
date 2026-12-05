import { watchRuntimeServices } from './static-requests.mjs';

export async function mockNaturalEarth(context) {
  const network = { requests: 0, versions: new Set(), fail: false, malformed: false, hold: null,
    externalRequests: watchRuntimeServices(context) };
  await context.route('**/data/geography/natural-earth-50m-v5.1.2.geojson*', async route => {
    network.requests++;
    network.versions.add(new URL(route.request().url()).searchParams.get('v'));
    if (network.hold) await network.hold;
    if (network.fail) return route.abort();
    if (network.malformed) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"type":"FeatureCollection","features":[]}' });
    try { await route.continue(); } catch (error) { if (!/closed|cancel|abort/i.test(error.message)) throw error; }
  });
  return network;
}
