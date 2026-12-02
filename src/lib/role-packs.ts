/** Event-type role packs — seeded from core-mechanism-prd §4.3; API packs preferred when available. */

import type { RolePackApi } from "@/lib/api";

export type RoleDef = {
  id: string;
  label: string;
  group: string;
  /** Exclude from hero matching by default (photographer etc.) */
  excludeByDefault?: boolean;
  /** Backend RolePackRole.id when loaded from API */
  apiRoleId?: number;
};

export type RolePack = {
  id: string;
  label: string;
  /** Event type slugs / names that bind to this pack */
  eventSlugs: string[];
  roles: RoleDef[];
  /** Pack supports bride/groom-style sides */
  hasSides?: boolean;
  /** Pack supports family/friends/org groups */
  groupKinds: string[];
};

export const SHARED_ROLES: RoleDef[] = [
  { id: "photographer", label: "Photographer", group: "Shared", excludeByDefault: true },
  { id: "second_shooter", label: "Second shooter", group: "Shared", excludeByDefault: true },
  { id: "assistant", label: "Assistant", group: "Shared", excludeByDefault: true },
  { id: "vip", label: "VIP / Guest of honour", group: "Shared" },
  { id: "friend", label: "Friend", group: "Shared" },
  { id: "relative", label: "Relative (generic)", group: "Shared" },
  { id: "unassigned", label: "Unassigned / Other", group: "Shared" },
];

function withShared(roles: RoleDef[]): RoleDef[] {
  return [...roles, ...SHARED_ROLES];
}

export const ROLE_PACKS: RolePack[] = [
  {
    id: "wedding",
    label: "Wedding / Muhurtham",
    eventSlugs: ["wedding", "muhurtham", "full_wedding"],
    hasSides: true,
    groupKinds: ["bride_side", "groom_side", "ceremony", "friends"],
    roles: withShared([
      { id: "groom", label: "Groom", group: "Couple" },
      { id: "bride", label: "Bride", group: "Couple" },
      { id: "bride_father", label: "Bride father", group: "Bride’s family" },
      { id: "bride_mother", label: "Bride mother", group: "Bride’s family" },
      { id: "bride_sister", label: "Bride sister", group: "Bride’s family" },
      { id: "bride_brother", label: "Bride brother", group: "Bride’s family" },
      { id: "bride_grandmother", label: "Bride grandmother", group: "Bride’s family" },
      { id: "bride_grandfather", label: "Bride grandfather", group: "Bride’s family" },
      { id: "bride_uncle", label: "Bride uncle", group: "Bride’s family" },
      { id: "bride_aunt", label: "Bride aunt", group: "Bride’s family" },
      { id: "groom_father", label: "Groom father", group: "Groom’s family" },
      { id: "groom_mother", label: "Groom mother", group: "Groom’s family" },
      { id: "groom_sister", label: "Groom sister", group: "Groom’s family" },
      { id: "groom_brother", label: "Groom brother", group: "Groom’s family" },
      { id: "groom_grandmother", label: "Groom grandmother", group: "Groom’s family" },
      { id: "groom_grandfather", label: "Groom grandfather", group: "Groom’s family" },
      { id: "best_man", label: "Best man", group: "Ceremony" },
      { id: "maid_of_honour", label: "Maid of honour / bridesmaid lead", group: "Ceremony" },
      { id: "priest", label: "Priest / Gurukkal", group: "Ceremony" },
      { id: "flower_kids", label: "Flower kids", group: "Ceremony" },
    ]),
  },
  {
    id: "reception",
    label: "Reception",
    eventSlugs: ["reception"],
    hasSides: true,
    groupKinds: ["hosts", "stage", "family", "guests"],
    roles: withShared([
      { id: "groom", label: "Groom", group: "Couple / hosts" },
      { id: "bride", label: "Bride", group: "Couple / hosts" },
      { id: "host", label: "Host", group: "Couple / hosts" },
      { id: "hostess", label: "Hostess", group: "Couple / hosts" },
      { id: "emcee", label: "Emcee / anchor", group: "Stage / program" },
      { id: "singer", label: "Singer / performer", group: "Stage / program" },
      { id: "cake_cut", label: "Cake-cut participants", group: "Stage / program" },
      { id: "first_dance", label: "First dance pair", group: "Stage / program" },
      { id: "bride_father", label: "Bride father", group: "Family" },
      { id: "bride_mother", label: "Bride mother", group: "Family" },
      { id: "groom_father", label: "Groom father", group: "Family" },
      { id: "groom_mother", label: "Groom mother", group: "Family" },
      { id: "vip_guest", label: "VIP guest", group: "Guests" },
      { id: "guest_line_lead", label: "Guest line lead", group: "Guests" },
      { id: "colleague_guest", label: "Colleague guest", group: "Guests" },
    ]),
  },
  {
    id: "engagement",
    label: "Engagement / Nichayathartham",
    eventSlugs: ["engagement", "nichayathartham"],
    hasSides: true,
    groupKinds: ["bride_side", "groom_side", "ritual", "guests"],
    roles: withShared([
      { id: "fiance", label: "Fiancé / Groom-to-be", group: "Couple" },
      { id: "fiancee", label: "Fiancée / Bride-to-be", group: "Couple" },
      { id: "bride_father", label: "Bride-side father", group: "Families" },
      { id: "bride_mother", label: "Bride-side mother", group: "Families" },
      { id: "groom_father", label: "Groom-side father", group: "Families" },
      { id: "groom_mother", label: "Groom-side mother", group: "Families" },
      { id: "ring_pair", label: "Ring exchange pair", group: "Ritual" },
      { id: "priest", label: "Priest / elder blessing", group: "Ritual" },
      { id: "thamboolam", label: "Thamboolam helpers", group: "Ritual" },
    ]),
  },
  {
    id: "baby_shower",
    label: "Baby shower / Valaikappu",
    eventSlugs: ["baby_shower", "baby shower", "valaikappu", "seemantham"],
    groupKinds: ["maternal", "paternal", "ritual", "kids"],
    roles: withShared([
      { id: "expectant_mother", label: "Expectant mother", group: "Principals" },
      { id: "partner", label: "Partner / father-to-be", group: "Principals" },
      { id: "mother_of_expectant", label: "Mother of expectant", group: "Maternal side" },
      { id: "father_of_expectant", label: "Father of expectant", group: "Maternal side" },
      { id: "sister_of_expectant", label: "Sister of expectant", group: "Maternal side" },
      { id: "grandmother", label: "Grandmother", group: "Maternal side" },
      { id: "aunt", label: "Aunt", group: "Maternal side" },
      { id: "mother_in_law", label: "Mother-in-law", group: "Paternal / in-laws" },
      { id: "father_in_law", label: "Father-in-law", group: "Paternal / in-laws" },
      { id: "bangle_lead", label: "Bangle / ritual lead", group: "Ritual / party" },
      { id: "hostess_shower", label: "Hostess of shower", group: "Ritual / party" },
      { id: "gift_table", label: "Gift table lead", group: "Ritual / party" },
      { id: "flower_child", label: "Flower child", group: "Kids" },
    ]),
  },
  {
    id: "maternity",
    label: "Maternity",
    eventSlugs: ["maternity"],
    groupKinds: ["family"],
    roles: withShared([
      { id: "expectant_mother", label: "Expectant mother", group: "Principals" },
      { id: "partner", label: "Partner", group: "Principals" },
      { id: "toddler_sibling", label: "Toddler sibling", group: "Optional" },
      { id: "grandmother", label: "Grandmother", group: "Optional" },
    ]),
  },
  {
    id: "birthday",
    label: "Birthday",
    eventSlugs: ["birthday", "kids_birthday", "milestone_birthday", "kids birthday"],
    groupKinds: ["family", "party", "friends"],
    roles: withShared([
      { id: "birthday_person", label: "Birthday person / Birthday child", group: "Principals" },
      { id: "mother", label: "Mother", group: "Parents / guardians" },
      { id: "father", label: "Father", group: "Parents / guardians" },
      { id: "guardian", label: "Guardian", group: "Parents / guardians" },
      { id: "sibling", label: "Sibling", group: "Family" },
      { id: "grandmother", label: "Grandmother", group: "Family" },
      { id: "grandfather", label: "Grandfather", group: "Family" },
      { id: "uncle", label: "Uncle", group: "Family" },
      { id: "aunt", label: "Aunt", group: "Family" },
      { id: "cousin", label: "Cousin", group: "Family" },
      { id: "best_friend", label: "Best friend", group: "Party" },
      { id: "classmate_lead", label: "Classmate group lead", group: "Party" },
      { id: "host", label: "Host", group: "Party" },
      { id: "cake_helpers", label: "Cake helpers", group: "Party" },
      { id: "spouse", label: "Spouse / partner", group: "Adult milestone" },
      { id: "children", label: "Children of birthday person", group: "Adult milestone" },
      { id: "honoree", label: "Honoree (Sashtiabdapoorthi)", group: "Elder birthday" },
      { id: "priest", label: "Priest", group: "Elder birthday" },
    ]),
  },
  {
    id: "annaprasanam",
    label: "Annaprasanam / naming / newborn",
    eventSlugs: ["annaprasanam", "naming", "newborn", "naming ceremony"],
    groupKinds: ["family", "ritual"],
    roles: withShared([
      { id: "infant", label: "Infant / baby", group: "Principals" },
      { id: "mother", label: "Mother", group: "Principals" },
      { id: "father", label: "Father", group: "Principals" },
      { id: "maternal_grandparents", label: "Maternal grandparents", group: "Family" },
      { id: "paternal_grandparents", label: "Paternal grandparents", group: "Family" },
      { id: "sibling", label: "Sibling", group: "Family" },
      { id: "priest", label: "Priest / elder feeding rice", group: "Ritual" },
      { id: "godparent", label: "Godparent / naming elder", group: "Ritual" },
    ]),
  },
  {
    id: "retirement",
    label: "Retirement",
    eventSlugs: ["retirement"],
    groupKinds: ["family", "workplace", "event"],
    roles: withShared([
      { id: "retiree", label: "Retiree", group: "Principals" },
      { id: "spouse", label: "Spouse / partner of retiree", group: "Principals" },
      { id: "children", label: "Children", group: "Family" },
      { id: "grandchildren", label: "Grandchildren", group: "Family" },
      { id: "ceo", label: "CEO / head of org", group: "Workplace" },
      { id: "manager", label: "Manager / reporting manager", group: "Workplace" },
      { id: "team_lead", label: "Team lead", group: "Workplace" },
      { id: "colleagues", label: "Close colleagues", group: "Workplace" },
      { id: "emcee", label: "Emcee", group: "Event" },
      { id: "felicitation", label: "Felicitation speaker", group: "Event" },
      { id: "award_presenter", label: "Award presenter", group: "Event" },
    ]),
  },
  {
    id: "corporate",
    label: "Corporate / conference / award",
    eventSlugs: ["corporate", "corporate event", "conference", "award_night", "award night"],
    groupKinds: ["leadership", "program", "org", "ops"],
    roles: withShared([
      { id: "ceo", label: "CEO / MD", group: "Leadership" },
      { id: "cxo", label: "CXO", group: "Leadership" },
      { id: "board", label: "Board member", group: "Leadership" },
      { id: "guest_of_honour", label: "Guest of honour", group: "Leadership" },
      { id: "keynote", label: "Keynote speaker", group: "Program" },
      { id: "emcee", label: "Emcee / host", group: "Program" },
      { id: "panelist", label: "Panelist", group: "Program" },
      { id: "award_recipient", label: "Award recipient", group: "Program" },
      { id: "award_presenter", label: "Award presenter", group: "Program" },
      { id: "dept_head", label: "Department head", group: "Org" },
      { id: "team_lead", label: "Team lead", group: "Org" },
      { id: "employee", label: "Employee / attendee", group: "Org" },
      { id: "client_vip", label: "Client VIP", group: "Org" },
      { id: "sponsor", label: "Partner / sponsor rep", group: "Org" },
      { id: "organizer", label: "Event organizer", group: "Ops" },
    ]),
  },
  {
    id: "school",
    label: "School / college / convocation",
    eventSlugs: ["school_annual", "farewell", "convocation", "school"],
    groupKinds: ["students", "staff", "family"],
    roles: withShared([
      { id: "student", label: "Student / graduate", group: "Students" },
      { id: "topper", label: "Class topper", group: "Students" },
      { id: "performer", label: "Cultural performer", group: "Students" },
      { id: "principal", label: "Principal / dean", group: "Staff" },
      { id: "teacher", label: "Teacher / professor", group: "Staff" },
      { id: "chief_guest", label: "Chief guest", group: "Staff" },
      { id: "parent", label: "Parent of graduate", group: "Family" },
    ]),
  },
  {
    id: "anniversary",
    label: "Anniversary",
    eventSlugs: ["anniversary"],
    groupKinds: ["family", "guests"],
    roles: withShared([
      { id: "spouse_a", label: "Spouse A / Husband", group: "Couple" },
      { id: "spouse_b", label: "Spouse B / Wife", group: "Couple" },
      { id: "children", label: "Children", group: "Family" },
      { id: "grandchildren", label: "Grandchildren", group: "Family" },
      { id: "parents", label: "Parents of couple", group: "Family" },
    ]),
  },
  {
    id: "housewarming",
    label: "Housewarming / Grihapravesam",
    eventSlugs: ["housewarming", "grihapravesam"],
    groupKinds: ["family", "ritual", "guests"],
    roles: withShared([
      { id: "homeowner_a", label: "Homeowner A", group: "Principals" },
      { id: "homeowner_b", label: "Homeowner B / spouse", group: "Principals" },
      { id: "parents", label: "Parents", group: "Family" },
      { id: "children", label: "Children", group: "Family" },
      { id: "priest", label: "Priest", group: "Ritual" },
      { id: "first_guest", label: "First guest / VIP relative", group: "Guests" },
    ]),
  },
  {
    id: "upanayanam",
    label: "Upanayanam / life-cycle",
    eventSlugs: ["upanayanam", "puberty ceremony", "ear piercing"],
    groupKinds: ["family", "ritual"],
    roles: withShared([
      { id: "vatu", label: "Vatu / boy / principal", group: "Principals" },
      { id: "father", label: "Father", group: "Principals" },
      { id: "mother", label: "Mother", group: "Principals" },
      { id: "paternal_grandfather", label: "Paternal grandfather", group: "Family" },
      { id: "sibling", label: "Sibling", group: "Family" },
      { id: "uncle", label: "Uncle", group: "Family" },
      { id: "guru", label: "Guru / priest", group: "Ritual" },
    ]),
  },
];

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[\s-]+/g, "_");
}

export function resolveRolePack(
  eventSlugOrName?: string | null,
  packIds?: string[]
): RolePack {
  if (packIds?.length) {
    const packs = ROLE_PACKS.filter((p) => packIds.includes(p.id));
    if (packs.length === 1) return packs[0];
    if (packs.length > 1) {
      const mergedRoles = new Map<string, RoleDef>();
      for (const p of packs) for (const r of p.roles) mergedRoles.set(r.id, r);
      return {
        id: packs.map((p) => p.id).join("+"),
        label: packs.map((p) => p.label).join(" + "),
        eventSlugs: packs.flatMap((p) => p.eventSlugs),
        roles: Array.from(mergedRoles.values()),
        hasSides: packs.some((p) => p.hasSides),
        groupKinds: Array.from(new Set(packs.flatMap((p) => p.groupKinds))),
      };
    }
  }
  const key = normalize(eventSlugOrName || "wedding");
  const found = ROLE_PACKS.find(
    (p) =>
      p.eventSlugs.some((s) => normalize(s) === key) ||
      normalize(p.label).includes(key) ||
      key.includes(p.id)
  );
  return found || ROLE_PACKS[0]!;
}

export function rolesByGroup(pack: RolePack): Record<string, RoleDef[]> {
  const out: Record<string, RoleDef[]> = {};
  for (const r of pack.roles) {
    (out[r.group] ||= []).push(r);
  }
  return out;
}

export function formatIdentityLabel(displayName: string, roleLabel: string): string {
  const name = displayName.trim() || "Unnamed";
  const role = roleLabel.trim();
  return role ? `${name} · ${role}` : name;
}

export function parseIdentityLabel(label: string): { displayName: string; roleHint?: string } {
  const parts = label.split("·").map((s) => s.trim());
  if (parts.length >= 2) {
    return { displayName: parts[0] || label, roleHint: parts.slice(1).join(" · ") };
  }
  return { displayName: label };
}

/** Map Backend PR #3 RolePackApi → local RolePack UI shape */
export function fromApiRolePack(api: RolePackApi): RolePack {
  return {
    id: api.slug,
    label: api.name,
    eventSlugs: [api.slug],
    hasSides: api.roles.some((r) => !!r.side),
    groupKinds: Array.from(
      new Set(
        api.roles
          .map((r) => r.group_key || r.side || "Roles")
          .filter(Boolean) as string[]
      )
    ),
    roles: api.roles.map((r) => ({
      id: r.key,
      label: r.label,
      group: r.group_key || "Roles",
      excludeByDefault: !!r.is_exclude_default,
      apiRoleId: r.id,
    })),
  };
}

export function mergeApiPacks(packs: RolePackApi[]): RolePack {
  if (packs.length === 1) return fromApiRolePack(packs[0]!);
  const merged = new Map<string, RoleDef>();
  const groupKinds = new Set<string>();
  let hasSides = false;
  for (const p of packs) {
    const local = fromApiRolePack(p);
    hasSides = hasSides || !!local.hasSides;
    local.groupKinds.forEach((g) => groupKinds.add(g));
    for (const r of local.roles) merged.set(r.id, r);
  }
  return {
    id: packs.map((p) => p.slug).join("+"),
    label: packs.map((p) => p.name).join(" + "),
    eventSlugs: packs.map((p) => p.slug),
    hasSides,
    groupKinds: Array.from(groupKinds),
    roles: Array.from(merged.values()),
  };
}
