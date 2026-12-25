import { EventCard } from '@/components/EventCard';
import { UpcomingFeed } from '@/components/UpcomingFeed';
import { fetchAllUpcomingEvents, fetchVenues } from '@/lib/eventsServer';
import type {Metadata} from 'next';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Coming up — Berlin Culture',
};

export default async function UpcomingPage() {
  const events = await fetchAllUpcomingEvents();
  const venues = await fetchVenues();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h2 className="font-heading text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
        Coming up
      </h2>
      <UpcomingFeed events={events} venues={venues} />
    </div>
  );
}
