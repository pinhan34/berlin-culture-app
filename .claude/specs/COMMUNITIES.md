# Communities: what counts as ND and queer

The app's two discovery lanes are **Neurodivergent** and **Queer Berlin**. This spec says, in
plain words, which events belong in each lane. Code in `frontend/src/lib/communities.ts` must
follow it.

## Neurodivergent (ND)

An event is ND if **either** of these is true:

- It is run by a trusted ND group (see "Trusted sources").
- Its title mentions ADHD, autism, neurodivergent (also "neuro-divergent"), or HSP
  (highly sensitive person, also "hochsensibel").

HSP counts as ND.

## Queer

An event is queer if **either** of these is true:

- It comes from a trusted queer source or is a queer night at a queer venue.
- It directly refers to the LGBTQ community (queer, gay, lesbian, trans, drag, FLINTA, etc.).

Direct references come first. "Queer-friendly" on its own is not enough for now.

## Trusted sources

- **ND, always:** these 5 Meetup groups:
  - berlin-neurodivergent-community
  - neurodivergent-creative-club
  - online-body-doubling-coworking
  - hsp-berlin
  - hochsensibel-hsp-gruppe-fur-anfanger-fortgeschrittene
- **Queer, always:** the queer Telegram feed (venue id 7).

An event from another Meetup group is **not** ND just because it was found on one of these
groups' pages. (The scraper keeps only events whose link belongs to the group, see
`src/scrapers/adapters/meetup.ts`.)

## Core venues: always shown

Some places matter to this community even when an event is neither ND nor queer. All their
events are shown:

- ART at Berlin
- Sinema Transtopia
- Flutgraben Berlin

## Never show

- Mainstream concerts with no queer or ND link
- Church events
- Business and networking events (e.g. Toastmasters)

## Mixed venues

Festsaal Kreuzberg and SO36 are in the app **only for their queer nights**. Their other events
should not show up.

## Queer + ND

The two lanes are picked independently: an event can be ND, queer, or both.

A goal for scraping: find sources that also bring events that are **both** queer and ND. They
are rare, so they are especially valuable.

## Ideas to add later

- More venues and events worth including: Gay Reader Club, Tipsy Bär, Tuntenhaus.
  Still being researched.

## What the code does differently today

- `ND_VENUE_IDS = {2}` tags **every** Meetup event as ND, not just the 5 groups.
- `ND_RE` is missing HSP, "hochsensibel" and "neuro-divergent". It has "sensory-friendly" and
  "neurospicy", which this spec doesn't mention (to decide).
- The keywords are matched against title, venue **and description**, not only the title.
- Festsaal and SO36 show all their events, not only queer nights.
