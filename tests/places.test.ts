import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { SavedPlace } from '../types';
import { addPlace, placeNear, readPlaces, toSavedPlace } from '../src/lib/places';
import { fetchPlaceName, searchPlaces } from '../src/lib/weatherService';
import { mergeWorkspace, type WorkspaceData } from '../src/lib/workspaceMerge';

const sjusjoen = toSavedPlace({ name: ' Sjusjøen ', latitude: 61.15312, longitude: 10.69049 });
const natrudstilen = toSavedPlace({ name: 'Natrudstilen', latitude: 61.1137, longitude: 10.7447 });

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});
const answer = (reply: (url: string) => unknown) => {
  globalThis.fetch = (async (url: string) => {
    const body = reply(String(url));
    return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 503 });
  }) as typeof fetch;
};

test('a test near a saved place gets that place, and the nearest one wins', () => {
  assert.deepEqual(sjusjoen, { id: 'sjusjøen', name: 'Sjusjøen', latitude: 61.153, longitude: 10.69 });
  const stadium = { ...sjusjoen, id: 'stadion', latitude: 61.158 };
  assert.equal(placeNear({ latitude: 61.1585, longitude: 10.691 }, [sjusjoen, stadium, natrudstilen])?.id, 'stadion');
  assert.equal(placeNear({ latitude: 61.115, longitude: 10.745 }, [sjusjoen, natrudstilen])?.name, 'Natrudstilen');
  assert.equal(placeNear({ latitude: 59.96, longitude: 10.66 }, [sjusjoen, natrudstilen]), undefined);
});

test('adding a place again moves it instead of listing it twice', () => {
  const moved = toSavedPlace({ name: 'SJUSJØEN', latitude: 61.16, longitude: 10.7 });
  assert.deepEqual(addPlace([natrudstilen, sjusjoen], moved), [moved, natrudstilen]);
});

test('damaged places in the sheet are left out', () => {
  assert.deepEqual(readPlaces(JSON.stringify([sjusjoen, null, { id: 'x', name: 'X' }])), [sjusjoen]);
  assert.deepEqual([readPlaces('[{'), readPlaces(undefined), readPlaces('{}')], [[], [], []]);
});

test('places added by two people at the same time are both kept', () => {
  const team = (places: SavedPlace[]): WorkspaceData => ({
    teamProfile: { id: 'sheet', name: 'Team', created_at: '', places },
    athletes: [],
    testers: [],
    skis: [],
    sessions: [],
  });
  const both = mergeWorkspace(team([]), team([natrudstilen]), team([sjusjoen])).merged.teamProfile.places;
  assert.deepEqual(both?.map((p) => p.name).sort(), ['Natrudstilen', 'Sjusjøen']);
  assert.deepEqual(mergeWorkspace(team([sjusjoen]), team([]), team([sjusjoen])).merged.teamProfile.places, []);
});

test('the name of the area is used, not the nearest farm', async () => {
  answer(() => ({ name: 'Søre Storhagen', address: { farm: 'Søre Storhagen', hamlet: 'Rustad', town: 'Lillehammer' } }));
  assert.equal(await fetchPlaceName({ latitude: 61.139, longitude: 10.506 }, 'no'), 'Rustad');
});

test('ski areas are found on the map, once each, and towns still work when the map is down', async () => {
  const track = { name: 'Sjusjøen skisenter Natrudstilen', lat: '61.1112740', lon: '10.7419230', address: { municipality: 'Ringsaker', county: 'Innlandet', country: 'Norge' } };
  answer((url) => url.includes('nominatim') && [track, { ...track, lon: '10.75' }]);
  assert.deepEqual(await searchPlaces('Natrudstilen', 'no'), [
    { name: track.name, latitude: 61.111, longitude: 10.742, region: 'Ringsaker, Innlandet, Norge' },
  ]);
  answer((url) => url.includes('geocoding-api') && { results: [{ name: 'Lillehammer', latitude: 61.115, longitude: 10.466, country: 'Norge' }] });
  assert.equal((await searchPlaces('Lillehammer', 'no'))[0].name, 'Lillehammer');
});
