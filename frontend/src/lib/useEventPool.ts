'use client';

import { useEffect, useMemo, useState } from 'react';
import type { Event } from './types';
import { useLocalStorage } from './useLocalStorage';
import { getInteractions, Interaction, syncInteraction } from './interactions';
import {isQualityEvent, venueBucketKey , VENUE_DISPLAY_CAP, VENUE_CAP_OVERRIDES} from './feed';
import { buildTasteProfile, TasteHints } from './recommendations';
import { getTasteHints } from './tasteHints';


interface EventPoolInput {
    events: Event[];
}

/** Events scraped within this window are considered "new". */
const NEW_WINDOW_HOURS = 48;

/**
 * If more than this fraction of all events are "new" (e.g. right after a full
 * DB wipe + re-scrape), the freshness UI is noise — suppress it.
 */
const FRESH_NOISE_THRESHOLD = 0.4;

export function useEventPool({ events }: EventPoolInput) {
    
    const [mounted, setMounted] = useState(false);
    const [interactions, setInteractions] = useState<Interaction[]>([]);
    const [hints, setHints] = useState<TasteHints>({});
    useEffect(() => {
        setMounted(true);
        setInteractions(getInteractions());
        setHints(getTasteHints());
      }, []);

    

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

    /** Minimum taste signals (clicks/saves/favourites) before personalization kicks in. */
    const TASTE_THRESHOLD = 3;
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

  // Freshness — which events were scraped recently, and when the data was last refreshed.
    const { newIds, lastUpdated, isFreshData } = useMemo(() => {
      const now = Date.now();
      const windowMs = NEW_WINDOW_HOURS * 3_600_000;
      const ids = new Set<number>();
      let maxCreated = 0;
      for (const e of cappedEvents) {
        const created = e.created_at ? new Date(e.created_at).getTime() : 0;
        if (created > maxCreated) maxCreated = created;
        if (created > 0 && now - created <= windowMs) ids.add(e.id);
      }
      // Suppress freshness UI when almost everything is "new" (e.g. after a wipe).
      const fresh =
        cappedEvents.length > 0 &&
        ids.size > 0 &&
        ids.size / cappedEvents.length < FRESH_NOISE_THRESHOLD;
      return { newIds: ids, lastUpdated: maxCreated, isFreshData: fresh };
    }, [cappedEvents]);

    // Taste profile from local signals (clicks, calendar saves, favourites).
    const profile = useMemo(
        () => buildTasteProfile(cappedEvents, interactions, favouriteIds, hiddenIds, hints),
        [cappedEvents, interactions, favouriteIds, hiddenIds, hints],
      );
    const hasTaste = mounted && profile.totalSignals >= TASTE_THRESHOLD;
    // Favourites and hidden events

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
        mounted,      
        setHints,     
        profile,      
        hasTaste,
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
        newIds,
        lastUpdated,
        isFreshData,
    };
}