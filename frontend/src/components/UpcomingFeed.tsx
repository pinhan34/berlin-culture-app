'use client';

import type { Event } from '@/lib/types';
import { useEventPool } from '@/lib/useEventPool';
import { EventCard } from './EventCard';

interface Props {
  events: Event[];
}

export function UpcomingFeed({ events }: Props) {
  const { favouriteSet, hiddenSet, handleFavouriteToggle, handleHide } = useEventPool({ events });
  const visibleEvents = events.filter((event) => !hiddenSet.has(event.id));

  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visibleEvents.slice(0, 30).map((event) => (
        <EventCard
          key={event.id}
          event={event}
          isFavourited={favouriteSet.has(event.id)}
          onFavouriteToggle={handleFavouriteToggle}
          onHide={handleHide}
        />
      ))}
    </div>
  );
}