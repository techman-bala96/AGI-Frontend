/**
 * Pan-India + TN-first event packs for cinematic browse rails.
 * Not wedding-only — covers life-cycle, home, corporate, and cultural events.
 */

export type EventTone = "ember" | "rose" | "slate" | "gold" | "ink";

export type CatalogEvent = {
  /** Stable id for UI selection (maps to API event_type_id when backend lacks match) */
  id: number;
  name: string;
  /** Short rail meta */
  region?: string;
  tone: EventTone;
};

export type EventRail = {
  title: string;
  subtitle: string;
  events: CatalogEvent[];
};

let _id = 1;
function e(name: string, tone: EventTone, region?: string): CatalogEvent {
  return { id: _id++, name, tone, region };
}

/** Full fallback catalog when API event types are empty / sparse. */
export const EVENT_RAILS: EventRail[] = [
  {
    title: "Wedding & muhurtham",
    subtitle: "TN / South / pan-India wedding books",
    events: [
      e("Wedding", "gold", "Pan-India"),
      e("Muhurtham", "gold", "TN / South"),
      e("Reception", "ember", "Pan-India"),
      e("Traditional Wedding", "gold", "South"),
      e("Christian Wedding", "slate", "Pan-India"),
      e("Nikah / Walima", "ink", "Pan-India"),
      e("Destination Wedding", "rose", "Pan-India"),
      e("Mehendi", "rose", "Pan-India"),
      e("Haldi", "ember", "Pan-India"),
      e("Sangeet", "rose", "North / Metro"),
      e("Nichayathartham", "gold", "TN"),
      e("Engagement", "rose", "Pan-India"),
      e("Ring Ceremony", "gold", "North / Metro"),
      e("Pre-Wedding", "slate", "Pan-India"),
      e("Post-Wedding", "ink", "Metro"),
    ],
  },
  {
    title: "Maternity & early childhood",
    subtitle: "Valaikappu · Seemantham · Annaprasanam · naming",
    events: [
      e("Maternity", "rose", "Pan-India"),
      e("Baby Shower", "rose", "Pan-India"),
      e("Valaikappu", "ember", "TN / Tamil"),
      e("Seemantham", "gold", "South"),
      e("Newborn", "slate", "Pan-India"),
      e("Naming Ceremony", "gold", "Pan-India"),
      e("Namakaranam", "gold", "Hindu"),
      e("Annaprasanam", "ember", "South / East"),
      e("Baptism / Christening", "slate", "Pan-India"),
      e("First Birthday", "rose", "Pan-India"),
    ],
  },
  {
    title: "Birthdays & milestones",
    subtitle: "Kids themes · adult · Sashtiabdapoorthi · Sathabhishekam",
    events: [
      e("Birthday", "rose", "Pan-India"),
      e("Kids Birthday", "ember", "Pan-India"),
      e("Milestone Birthday", "gold", "Pan-India"),
      e("Sashtiabdapoorthi", "gold", "TN / South"),
      e("Sathabhishekam", "ink", "South"),
      e("Anniversary", "rose", "Pan-India"),
      e("Silver Anniversary", "slate", "Pan-India"),
      e("Gold Anniversary", "gold", "Pan-India"),
    ],
  },
  {
    title: "Life-cycle & home",
    subtitle: "Upanayanam · housewarming · puberty · ear piercing",
    events: [
      e("Upanayanam", "gold", "TN / South"),
      e("Housewarming", "ember", "Pan-India"),
      e("Grihapravesam", "gold", "Hindu"),
      e("Puberty Ceremony", "rose", "TN / South"),
      e("Ear Piercing", "slate", "South"),
      e("Retirement", "ink", "Pan-India"),
      e("Funeral / Memorial", "slate", "Pan-India"),
    ],
  },
  {
    title: "Corporate & community",
    subtitle: "Office · school · faith · festivals",
    events: [
      e("Corporate Event", "ink", "Pan-India"),
      e("Conference", "slate", "Pan-India"),
      e("School / College Event", "ember", "Pan-India"),
      e("Festival Celebration", "gold", "Pan-India"),
      e("Temple Festival", "gold", "TN / South"),
      e("Community Gathering", "slate", "Pan-India"),
      e("Others", "ink", "Custom"),
    ],
  },
];

/** Flat list for id lookup / API fallback options. */
export const ALL_CATALOG_EVENTS: CatalogEvent[] = EVENT_RAILS.flatMap((r) => r.events);

export function findCatalogEvent(id: number): CatalogEvent | undefined {
  return ALL_CATALOG_EVENTS.find((ev) => ev.id === id);
}

/**
 * Merge API event types into rails. Unknown API names land in an "From your studio" rail.
 * Catalog fills gaps so browse is never wedding-only.
 */
export function buildEventRails(
  apiEvents: Array<{ id: number; name: string }>
): EventRail[] {
  if (!apiEvents.length) return EVENT_RAILS;

  const byLower = new Map(apiEvents.map((a) => [a.name.toLowerCase(), a]));
  const usedApi = new Set<number>();

  const mapped: EventRail[] = EVENT_RAILS.map((rail) => ({
    ...rail,
    events: rail.events.map((ev) => {
      const hit = byLower.get(ev.name.toLowerCase());
      if (hit) {
        usedApi.add(hit.id);
        return { ...ev, id: hit.id, name: hit.name };
      }
      return ev;
    }),
  }));

  const extras = apiEvents.filter((a) => !usedApi.has(a.id));
  if (extras.length) {
    mapped.unshift({
      title: "From your studio",
      subtitle: "Live event types from the catalog",
      events: extras.map((a, i) => ({
        id: a.id,
        name: a.name,
        tone: (["ember", "rose", "gold", "slate", "ink"] as EventTone[])[i % 5],
        region: "Live",
      })),
    });
  }

  return mapped;
}
