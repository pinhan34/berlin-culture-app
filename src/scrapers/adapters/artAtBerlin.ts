import { chromium, type Page } from 'playwright';
import type { WebsiteAdapter, NormalizedEvent } from '../interfaces.js';
import { normalizeVenueKey } from '../venueKey.js';

const SOURCE = 'art-at-berlin';

// The vernissage calendar writes dates like "2026-12-5T18:00+1:00" (no zero padding),
// which new Date() can't read. Pad the parts, then let Date convert to UTC.
function parseLooseIso(value: string): string | null {
    const m = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})T(\d{1,2}):(\d{2})(?::\d{2})?([+-])(\d{1,2}):?(\d{2})$/);
    if (!m) return null;
    const [, y, mo, d, h, mi, sign, oh, om] = m;
    const pad = (s: string | undefined) => (s ?? '').padStart(2, '0');
    const date = new Date(`${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${mi}:00${sign}${pad(oh)}:${om}`);
    return isNaN(date.getTime()) ? null : date.toISOString();
}

export class ArtAtBerlinAdapter implements WebsiteAdapter {
    sourceName = 'ART at Berlin';
    venueId = 8;
    targetUrl = 'https://www.artatberlin.com/ausstellungen-berlin-contemporary-art-berlin-galerien-museen/';
    targetUrlVernissages = 'https://www.artatberlin.com/kalender-fuer-vernissagen-ausstellungen-berlin-events/';

    async scrape(): Promise<NormalizedEvent[]> {

        console.log(`[${this.sourceName}] Starting scrape...`);

        const headless = process.env['DEBUG_HEADED'] !== '1';
        const browser = await chromium.launch({ headless });
        const context = await browser.newContext();
        const page = await context.newPage();

        try {
            await page.goto(this.targetUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
            await page.waitForSelector('.item-title h3', {
                state: 'attached',
                timeout: 15000,
            });

            const exhibitions = await page.evaluate((venueId: number) => {
                const batch: any[] = [];
                const seen = new Set<string>();
                const now = new Date();
                now.setHours(0, 0, 0, 0);

                const dateRangeRe = /(\d{1,2})\.(\d{2})\.(\d{4})?\s*[-–]\s*(\d{1,2})\.(\d{2})\.(\d{4})/;
                const headings = document.querySelectorAll('h3');

                headings.forEach(h3 => {
                    const text = h3.textContent?.trim() ?? '';
                    if (text.length < 10) return;

                    const dateMatch = text.match(dateRangeRe);
                    if (!dateMatch) return;

                    const startDay = (dateMatch[1] ?? '').padStart(2, '0');
                    const startMonth = (dateMatch[2] ?? '').padStart(2, '0');
                    const endDay = (dateMatch[4] ?? '').padStart(2, '0');
                    const endMonth = (dateMatch[5] ?? '').padStart(2, '0');
                    const year = dateMatch[6] ?? '';
                    if (!year) return;
                    // "15.12.2026–17.01.2027" has its own start year; the old "12.12.-10.01.2027" doesn't
                    const startYear = dateMatch[3] ?? year;

                    const endDate = new Date(`${year}-${endMonth}-${endDay}`);
                    if (isNaN(endDate.getTime()) || endDate.getTime() < now.getTime()) return;

                    // Parse pipe-separated segments: "Artist | Title | Gallery | DD.MM.-DD.MM.YYYY"
                    const rawSegments = text.split('|').map(s => s.trim());
                    // Last segment is the date range — strip it
                    const segments = rawSegments.slice(0, -1).map(s =>
                        s.replace(dateRangeRe, '').trim()
                    ).filter(s => s.length > 0);

                    // Strip leading "NEWS ++" prefix if present
                    if (segments[0]?.startsWith('NEWS')) {
                        segments[0] = (segments[0].replace(/^NEWS\s*\+*\s*/, '') ?? '').trim();
                        if (segments[0] === '') segments.shift();
                    }

                    let title: string;
                    let gallery: string | null = null;
                    if (segments.length >= 3) {
                        title = segments.slice(0, -1).join(': ');
                        gallery = segments[segments.length - 1] ?? null;
                    } else if (segments.length === 2) {
                        title = segments.join(': ');
                    } else if (segments.length === 1) {
                        title = segments[0] ?? text;
                    } else {
                        return;
                    }

                    title = title.trim();
                    if (!title || title.length < 3) return;

                    // Duration from date range
                    const startDate = new Date(`${startYear}-${startMonth}-${startDay}`);
                    let duration: string | null = null;
                    if (!isNaN(startDate.getTime()) && !isNaN(endDate.getTime())) {
                        const diffDays = Math.round(
                            (endDate.getTime() - startDate.getTime()) / 86_400_000
                        );
                        if (diffDays > 0) {
                            duration = diffDays === 1 ? '1 day' : `${diffDays} days`;
                        }
                    }

                    // Find link — check h3 itself or its parent for an <a>
                    let eventUrl = 'https://www.artatberlin.com/';
                    const linkInside = h3.querySelector('a[href]') as HTMLAnchorElement | null;
                    const parentLink = h3.closest('a') as HTMLAnchorElement | null;
                    if (linkInside?.href) {
                        eventUrl = linkInside.href;
                    } else if (parentLink?.href) {
                        eventUrl = parentLink.href;
                    }

                    const startTime = `${startYear}-${startMonth}-${startDay}T12:00:00Z`;
                    const key = `${title}|${startYear}-${startMonth}-${startDay}`;
                    if (seen.has(key)) return;
                    seen.add(key);

                    try {
                        const iso = new Date(startTime).toISOString();
                        batch.push({
                            venue_id: venueId,
                            title,
                            start_time: iso,
                            duration,
                            event_url: eventUrl,
                            galleryName: gallery,
                        });
                    } catch {
                        // skip invalid dates
                    }
                });

                return batch;
            }, this.venueId);

            const filtered = exhibitions
                .filter((e: any): e is NormalizedEvent & { galleryName: string | null } =>
                    !!e.title && !!e.start_time && !!e.venue_id)
                .map((e: NormalizedEvent & { galleryName: string | null }): NormalizedEvent => {
                    const { galleryName, ...rest } = e;
                    return {
                        ...rest,
                        source: SOURCE,
                        venue_name: galleryName,
                        venue_key: galleryName ? normalizeVenueKey(galleryName) : null,
                    };
                });

            console.log(`[${this.sourceName}] Found ${filtered.length} current exhibitions.`);

            // Own try/catch: if the calendar breaks, the exhibitions are still returned
            let openings: NormalizedEvent[] = [];
            try {
                openings = await this.scrapeVernissages(page);
            } catch (error) {
                console.error(`[${this.sourceName}] Vernissages failed:`, error);
            }

            return [...filtered, ...openings];
        } catch (error) {
            console.error(`[${this.sourceName}] Scrape failed:`, error);
            return [];
        } finally {
            await browser.close();
        }
    }

    // Openings from the vernissage calendar. Each opening has its own ld+json
    // <script> with "@type": "Event"; the page-level Yoast one has no such type and is skipped.
    async scrapeVernissages(page: Page): Promise<NormalizedEvent[]> {
        await page.goto(this.targetUrlVernissages, { waitUntil: 'domcontentloaded', timeout: 60000 });

        const raw = await page.evaluate(() => {
            const items: {
                name: string;
                url: string;
                startDate: string;
                endDate: string | null;
                description: string | null;
                place: string | null;
            }[] = [];

            document.querySelectorAll('script[type="application/ld+json"]').forEach(script => {
                try {
                    const data = JSON.parse(script.textContent || '');
                    if (data['@type'] !== 'Event' || !data.name || !data.url || !data.startDate) return;
                    // The description is HTML; DOMParser turns it into plain text without running it
                    const text = data.description
                        ? new DOMParser().parseFromString(data.description, 'text/html').body.textContent?.trim() || null
                        : null;
                    items.push({
                        name: data.name,
                        url: data.url,
                        startDate: data.startDate,
                        endDate: data.endDate ?? null,
                        description: text,
                        place: data.location?.name ?? null,
                    });
                } catch {
                    // not JSON we understand: skip this one
                }
            });
            return items;
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const openings: NormalizedEvent[] = [];
        for (const item of raw) {
            const start = parseLooseIso(item.startDate);
            if (!start || new Date(start).getTime() < today.getTime()) continue;

            const end = item.endDate ? parseLooseIso(item.endDate) : null;
            let duration: string | null = null;
            if (end) {
                const hours = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 3_600_000);
                if (hours > 0) duration = hours === 1 ? '1 hour' : `${hours} hours`;
            }

            // "Artist | Title | Gallery" → "Opening: Artist: Title"
            const parts = item.name.split('|').map(s => s.trim()).filter(s => s.length > 0);
            if (parts.length >= 3) parts.pop();

            openings.push({
                venue_id: this.venueId,
                title: `Opening: ${parts.join(': ')}`,
                start_time: start,
                duration,
                event_url: item.url,
                description: item.description,
                source: SOURCE,
                venue_name: item.place,
                venue_key: item.place ? normalizeVenueKey(item.place) : null,
            });
        }

        console.log(`[${this.sourceName}] Found ${openings.length} upcoming openings.`);
        return openings;
    }
}
