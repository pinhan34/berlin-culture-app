import { useState, useMemo, useCallback } from 'react';
import { useLocalStorage } from '@/lib/useLocalStorage';
import { getEventVibes, Vibe } from './vibes';
import { Community, getEventCommunities } from './communities';
import type { Event } from './types';
import { getDateWindow } from './feed';
 
    export function useFilters({ events, favouriteSet, hiddenSet }: { events: Event[]; favouriteSet: Set<number>; hiddenSet: Set<number> }) {
 // Persisted filters (venue, vibe, community, date) — survive page reloads
  const [venueArray, setVenueArray] = useLocalStorage<number[]>('bca_venues', []);
  const [venueKeyArray, setVenueKeyArray] = useLocalStorage<string[]>('bca_venue_keys', []);
  const [dateRange, setDateRange] = useLocalStorage<string>('bca_date', 'all');
  const [selectedVibe, setSelectedVibe] = useLocalStorage<Vibe | null>('bca_vibe', null);
  const [selectedCommunity, setSelectedCommunity] = useLocalStorage<Community | null>('bca_community', null);
  // Session-only UI state
  const [showFavourites, setShowFavourites] = useState(false);
  
  const selectedVenues = useMemo(() => new Set(venueArray), [venueArray]);
  const selectedVenueKeys = useMemo(() => new Set(venueKeyArray), [venueKeyArray]);

    const vibesByEvent = useMemo(
    () => new Map(events.map((e) => [e.id, getEventVibes(e)])),
    [events],
  );
  const communitiesByEvent = useMemo(
    () => new Map(events.map((e) => [e.id, getEventCommunities(e)])),
    [events],
  );
  const dateWindow = useMemo(() => getDateWindow(dateRange), [dateRange]);

  // Single source of truth for filtering. `skip` lets us compute each filter
  // dimension's badge count as if that one dimension were not yet applied, so
  // the counts always reflect the *combined* active filters (no misleading
  // standalone numbers that resolve to zero results).
  const passes = useCallback(
    (
      e: Event,
      skip?: { vibe?: boolean; community?: boolean; venue?: boolean },
    ): boolean => {
      if (hiddenSet.has(e.id)) return false;
      if (showFavourites) {
        if (!favouriteSet.has(e.id)) return false;
      } else if (
        !skip?.venue &&
        (selectedVenues.size > 0 || selectedVenueKeys.size > 0) &&
        !selectedVenues.has(e.venue_id) &&
        !(e.venue_key && selectedVenueKeys.has(e.venue_key))
      ) {
        return false;
      }
      if (!skip?.vibe && selectedVibe && !(vibesByEvent.get(e.id) ?? []).includes(selectedVibe)) return false;
      if (!skip?.community && selectedCommunity && !(communitiesByEvent.get(e.id) ?? []).includes(selectedCommunity)) return false;
      const t = new Date(e.start_time).getTime();
      if (t < dateWindow.start || t > dateWindow.end) return false;
      return true;
    },
    [hiddenSet, showFavourites, favouriteSet, selectedVenues, selectedVenueKeys, selectedVibe, vibesByEvent, selectedCommunity, communitiesByEvent, dateWindow],
  )
  const filtered = useMemo(() => events.filter((e) => passes(e)), [events, passes]);

  return {
    filtered,
    passes,
    venueArray, setVenueArray,
    venueKeyArray, setVenueKeyArray,
    selectedVenues,
    selectedVenueKeys,
    dateRange, setDateRange,
    selectedVibe, setSelectedVibe,
    selectedCommunity, setSelectedCommunity,
    showFavourites, setShowFavourites,
  };
};