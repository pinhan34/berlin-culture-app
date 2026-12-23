'use client';

import type { Event } from '@/lib/types';
import { useEventPool } from '@/lib/useEventPool';
import { useFilters } from '@/lib/useFilters';
import { EventCard } from './EventCard';

interface Props {
  events: Event[];
}

export function UpcomingFeed({ events }: Props) {
  const { favouriteSet, hiddenSet, qualityEvents, handleFavouriteToggle, handleHide } = useEventPool({ events });
  const { filtered } = useFilters({ events: qualityEvents, favouriteSet, hiddenSet });

  return (
    <div>
      <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
        {filtered.length} events
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.slice(0, 30).map((event) => (
          <EventCard
            key={event.id}
            event={event}
            isFavourited={favouriteSet.has(event.id)}
            onFavouriteToggle={handleFavouriteToggle}
            onHide={handleHide}
          />
        ))}
      </div>
    </div>
  );
}