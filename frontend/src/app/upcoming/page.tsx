import { EventCard } from '@/components/EventCard';
import { UpcomingFeed } from '@/components/UpcomingFeed';
import { fetchAllUpcomingEvents } from '@/lib/eventsServer';

export default async function UpcomingPage() {
  const events = await fetchAllUpcomingEvents();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h2 className="font-heading text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
        Coming up: {events.length} events
      </h2>
      <UpcomingFeed events={events} />
    </div>
  );
}
