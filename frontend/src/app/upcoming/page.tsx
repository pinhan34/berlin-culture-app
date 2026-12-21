import { EventCard } from '@/components/EventCard';
import { TrendingStrip } from '@/components/TrendingStrip';
import { fetchAllUpcomingEvents } from '@/lib/eventsServer';
import { getTrendingScores } from '@/lib/trendingServer';
import type { Event } from '@/lib/types';

export default async function UpcomingPage() {
  const events = await fetchAllUpcomingEvents();
  const trendingScores = await getTrendingScores();
  const eventById = new Map(events.map(e => [e.id, e]));
  const trendingEvents = trendingScores
      .map(s => eventById.get(s.eventId))
      .filter((e): e is Event => !!e)
      .slice(0, 8);
   return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <h2 className="font-heading text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
            Coming up: {events.length} events
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.slice(0, 30).map(event => (
                <EventCard key={event.id} event={event} />
                ))}
        </div>
        <TrendingStrip events={trendingEvents} />
      </div>
    );
}