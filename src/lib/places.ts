import type { SavedPlace } from '../../types';
import type { ForecastPlace } from './weatherService';

/** Close enough to be the same ski area. */
const SAME_PLACE_KM = 2;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** The same name is the same place, also when two people add it. */
export const placeId = (name: string): string => name.trim().toLowerCase();

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** The user's own place at this position. */
export function placeNear(position: Coordinates, places: SavedPlace[]): SavedPlace | undefined {
  return places
    .map((place) => ({ place, km: distanceKm(position, place) }))
    .filter(({ km }) => km <= SAME_PLACE_KM)
    .sort((a, b) => a.km - b.km)[0]?.place;
}

/** Three decimals is about 100 m: enough to find the place again. */
export function toSavedPlace({ name = '', latitude, longitude }: ForecastPlace): SavedPlace {
  return {
    id: placeId(name),
    name: name.trim().slice(0, 120),
    latitude: Number(latitude.toFixed(3)),
    longitude: Number(longitude.toFixed(3)),
  };
}

/** Newest first. A place with the same name gets the new position. */
export function addPlace(places: SavedPlace[], place: SavedPlace): SavedPlace[] {
  return [place, ...places.filter((p) => p.id !== place.id)];
}

/** Leaves out rows that someone has damaged by hand in the sheet. */
export function readPlaces(json: unknown): SavedPlace[] {
  try {
    const list = JSON.parse(String(json || '[]'));
    return Array.isArray(list)
      ? list.filter((p) => p?.id && p.name && Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
      : [];
  } catch {
    return [];
  }
}

const cloudKey = (teamId: string) => `godglid_places_v1_${teamId}`;

/** Cloud teams have no shared field for places, so they are kept on this device. */
export function loadDevicePlaces(teamId: string): SavedPlace[] {
  try {
    return readPlaces(localStorage.getItem(cloudKey(teamId)));
  } catch {
    return [];
  }
}

export function saveDevicePlaces(teamId: string, places: SavedPlace[]): void {
  try {
    localStorage.setItem(cloudKey(teamId), JSON.stringify(places));
  } catch {
    // Storage is blocked; the places last until the page is closed
  }
}
