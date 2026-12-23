import React, { useState } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import type { SavedPlace } from '../types';
import { useI18n } from '../src/lib/i18n';
import { distanceKm, placeId, toSavedPlace, type Coordinates } from '../src/lib/places';
import { fetchPlaceName, getPosition, searchPlaces, type FoundPlace } from '../src/lib/weatherService';

interface PlaceAdderProps {
  places: SavedPlace[];
  /** The place is saved. Also called when a place that is already saved is chosen. */
  onAdd: (place: SavedPlace) => void;
  onRemove: (place: SavedPlace) => void;
}

const border = 'border border-[#E2E8F0] dark:border-[#1E293B]';
const field = `flex-1 min-w-0 h-11 px-3 rounded-lg bg-[#F7F9FC] dark:bg-[#161F30] ${border}`;
const primary = 'h-11 px-4 rounded-lg bg-[#0066FF] text-white text-sm font-bold cursor-pointer disabled:opacity-60';

/** Adds a place by searching for it, or by standing there. */
export const PlaceAdder: React.FC<PlaceAdderProps> = ({ places, onAdd, onRemove }) => {
  const { lang, tx } = useI18n();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<FoundPlace[]>([]);
  const [here, setHere] = useState<(Coordinates & { name: string }) | null>(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setNote('');
    setHere(null);
    try {
      const results = await searchPlaces(query.trim(), lang);
      setFound(results);
      if (results.length === 0) {
        setNote(tx('Fant ikke stedet. Prøv nærmeste by, eller legg det til når du er der.', 'Place not found. Try the nearest town, or add it when you are there.'));
      }
    } catch {
      setNote(tx('Fikk ikke søkt etter steder nå.', 'Could not search for places right now.'));
    } finally {
      setLoading(false);
    }
  };

  const useHere = async () => {
    setLoading(true);
    setNote('');
    setFound([]);
    const position = await getPosition();
    if (position) {
      const { latitude, longitude } = position;
      setHere({ latitude, longitude, name: await fetchPlaceName(position, lang).catch(() => '') });
    } else {
      setNote(tx('Fikk ikke posisjonen din. Søk etter stedet i stedet.', 'Could not get your position. Search for the place instead.'));
    }
    setLoading(false);
  };

  const choose = (place: FoundPlace) => {
    // Two places can share a name, such as Vang
    const taken = places.find((p) => p.id === placeId(place.name));
    const isOther = taken && distanceKm(taken, place) > 10 && place.region;
    onAdd(toSavedPlace(isOther ? { ...place, name: `${place.name} (${place.region.split(',')[0]})` } : place));
  };

  return (
    <div className="space-y-3">
      <form onSubmit={search} className="flex gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={tx('Søk etter sted', 'Search for a place')}
          placeholder={tx('Skianlegg, bygd eller by', 'Ski area, village or town')}
          className={field}
        />
        <button type="submit" disabled={loading} className={primary}>
          {tx('Søk', 'Search')}
        </button>
      </form>
      {found.map((p) => (
        <button
          key={`${p.name}_${p.latitude}_${p.longitude}`}
          type="button"
          onClick={() => choose(p)}
          className={`w-full min-h-11 px-3 py-2 rounded-lg ${border} text-left text-sm cursor-pointer`}
        >
          <strong>{p.name}</strong> {p.region}
        </button>
      ))}

      {here ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (here.name.trim()) onAdd(toSavedPlace(here));
          }}
          className="space-y-1.5"
        >
          <label htmlFor="new-place-name" className="block text-sm font-semibold">
            {tx('Hva heter stedet du er på?', 'What is the place you are at called?')}
          </label>
          <div className="flex gap-2">
            <input
              id="new-place-name"
              value={here.name}
              maxLength={120}
              onChange={(e) => setHere({ ...here, name: e.target.value })}
              className={field}
            />
            <button type="submit" disabled={!here.name.trim()} className={primary}>
              {tx('Legg til', 'Add')}
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={useHere}
          disabled={loading}
          className={`h-11 px-4 rounded-lg ${border} text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60`}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
          {tx('Legg til der jeg er nå', 'Add where I am now')}
        </button>
      )}
      {note && <p role="status" className="text-sm text-[#B45309] dark:text-[#F59E0B]">{note}</p>}

      {places.length > 0 && (
        <div>
          <p className="text-sm font-semibold">{tx('Stedene dine', 'Your places')}</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {places.map((place) => (
              <li key={place.id} className={`h-11 pl-3 rounded-lg ${border} text-sm inline-flex items-center`}>
                {place.name}
                <button
                  type="button"
                  onClick={() => onRemove(place)}
                  aria-label={tx(`Fjern ${place.name}`, `Remove ${place.name}`)}
                  className="h-11 w-10 inline-flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
        {tx('Kartdata: ', 'Map data: ')}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">
          © OpenStreetMap
        </a>
      </p>
    </div>
  );
};
