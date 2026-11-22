'use client';

import { useMemo } from 'react';
import type { Event } from './types';
import { useLocalStorage } from './useLocalStorage';
import { syncInteraction } from './interactions';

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
        setHiddenIds, // for "Show all again", which calls setHiddenIds([])
        eventById,
        handleFavouriteToggle,
        handleHide,
    };
}