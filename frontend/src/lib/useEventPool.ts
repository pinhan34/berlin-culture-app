'use client';

import { useMemo } from 'react';
import type { Event } from './types';
import { useLocalStorage } from './useLocalStorage';
import { syncInteraction } from './interactions';
import {isQualityEvent, venueBucketKey , VENUE_DISPLAY_CAP, VENUE_CAP_OVERRIDES} from './feed';


interface EventPoolInput {
    events: Event[];
}

export function useEventPool({ events }: EventPoolInput) {
    // Favourites and hidden events

    const [favouriteIds, setFavouriteIds] = useLocalStorage<number[]>('bca_favourites', []);
    const [hiddenIds, setHiddenIds] = useLocalStorage<number[]>('bca_hidden', []);

    const favouriteSet = useMemo(() => new Set(favouriteIds), [favouriteIds]);
    const hiddenSet = useMemo(() => new Set(hiddenIds), [hiddenIds]);
    const eventById = useMemo(() => {
        const map = new Map<number, Event>();
        for (const event of events) {
            map.set(event.id, event);
        }
        return map;
    }, [events]);

    const qualityEvents = useMemo(() => {
    const seenUrls = new Set<string>();
    return events.filter(e => {
      if (!isQualityEvent(e)) return false;
      // Deduplicate by event_url: same URL from multiple scraper runs = same event
      if (e.event_url) {
        if (seenUrls.has(e.event_url)) return false;
        seenUrls.add(e.event_url);
      }
      return true;
    });
  }, [events]);

  const cappedEvents = useMemo(() => {
    const countSources = new Map<string, number>();
    const keptEvents: Event[] = [];
    for (const e of qualityEvents) {  
        const bucketKey = venueBucketKey(e);
        const currentCount = countSources.get(bucketKey) || 0;
        const venueCap = VENUE_CAP_OVERRIDES[e.venue_id] ?? VENUE_DISPLAY_CAP;
        if (currentCount >= venueCap) 
            continue;
        countSources.set(bucketKey, currentCount + 1);
        keptEvents.push(e);
    }
    return keptEvents;
  }, [qualityEvents]);

    const handleFavouriteToggle = (eventId: number) => {
        const adding = !favouriteSet.has(eventId);
        if (adding) {
            // If a fast double click already added it, keep the list as it is (no duplicate).
            setFavouriteIds((previousFavouriteIds) =>
                previousFavouriteIds.includes(eventId) ? previousFavouriteIds : [...previousFavouriteIds, eventId],
            );
            syncInteraction(eventId, 'favourite', { venueId: eventById.get(eventId)?.venue_id });
        } else {
            setFavouriteIds((previousFavouriteIds) => previousFavouriteIds.filter((id) => id !== eventId));
        }
    };

    const handleHide = (eventId: number) => {
        if (!hiddenSet.has(eventId)) {
            // If a fast double click already added it, keep the list as it is (no duplicate).
            setHiddenIds((previousHiddenIds) =>
                previousHiddenIds.includes(eventId) ? previousHiddenIds : [...previousHiddenIds, eventId],
            );
            syncInteraction(eventId, 'hide', { venueId: eventById.get(eventId)?.venue_id });
        }
    };

    return {
        favouriteIds,
        favouriteSet,
        hiddenIds,
        hiddenSet,
        qualityEvents,
        cappedEvents,
        setHiddenIds, // for "Show all again", which calls setHiddenIds([])
        eventById,
        handleFavouriteToggle,
        handleHide,
    };
}