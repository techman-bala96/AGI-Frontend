/** UX copy researched for TN / India studio event flows */

export type EventCopy = {
  facesTitle: string;
  facesSubtitle: string;
  slotsTitle: string;
  slotsSubtitle: string;
  uploadTitle: string;
  uploadSubtitle: string;
  reviewTitle: string;
  reviewSubtitle: string;
  emptyFaces: string;
  briefingHint: string;
  examples: string[];
};

const DEFAULT: EventCopy = {
  facesTitle: "Register faces & roles",
  facesSubtitle:
    "Upload reference photos, show face crops, and assign roles from this event’s role pack.",
  slotsTitle: "Brief every slot before upload",
  slotsSubtitle:
    "Read each template instruction, then set who must appear or be excluded from your registered people.",
  uploadTitle: "Upload & polish photos",
  uploadSubtitle: "Edit selects before they enter the album library, then generate the fill.",
  reviewTitle: "Review filled sheets",
  reviewSubtitle: "Adjust crop, tone, and retouch inside each slot, then render for print.",
  emptyFaces: "No people registered yet. Add principals first — crops make matching visible.",
  briefingHint: "Skip nothing critical: AI fill uses these people rules when faces are ready.",
  examples: [],
};

const BY_PACK: Record<string, Partial<EventCopy>> = {
  wedding: {
    facesSubtitle:
      "Register bride, groom, and both families with face crops. Use wedding / muhurtham roles — not labels alone.",
    slotsSubtitle:
      "Brief thaali, oonjal, nalangu, and family group slots with who must appear before dumping selects.",
    examples: [
      "Muhurtham thaali — Bride + Groom, close-up",
      "Family blessing — Bride parents + Groom parents",
    ],
  },
  reception: {
    facesSubtitle:
      "Tag the couple/hosts, stage talent, and VIP guests with visible crops for entrance and stage pages.",
    slotsSubtitle:
      "Reception front entrance, stage cake-cut, and guest-line slots need scene text + include/exclude people.",
    examples: [
      "Reception front entrance — décor + Host/Hostess or Couple",
      "Cake cut — Couple must include",
    ],
  },
  engagement: {
    facesSubtitle:
      "Register fiancé/fiancée and both sides for nichayathartham ring and thamboolam groups.",
    slotsSubtitle:
      "Brief ring exchange, elder blessing, and family group slots before bulk upload.",
    examples: ["Ring exchange pair", "Thamboolam helpers — exclude photographer"],
  },
  baby_shower: {
    facesTitle: "Valaikappu / baby shower faces",
    facesSubtitle:
      "Register expectant mother, partner, maternal side, and ritual leads with face crops.",
    slotsSubtitle:
      "Brief bangle ritual, gift table, and mother-with-elders slots using the baby shower pack.",
    examples: [
      "Bangle ritual — Expectant mother + Mother of expectant",
      "Exclude Photographer from hero frames",
    ],
  },
  birthday: {
    facesTitle: "Birthday faces & family",
    facesSubtitle:
      "Register the birthday person, parents, siblings, and cake helpers — birthday pack roles, not bride/groom.",
    slotsSubtitle:
      "Stage with birthday person + parents, cake moment, and friend group slots before upload.",
    examples: [
      "Stage hero — Birthday child + Mother + Father",
      "Cake helpers — min 2 faces",
    ],
  },
  retirement: {
    facesSubtitle:
      "Register the retiree, spouse, children, and workplace leads (CEO, manager, colleagues).",
    slotsSubtitle:
      "Brief felicitation stage, award presenters, and family group pages before the dump.",
    examples: ["Felicitation — Retiree + Award presenter", "Team photo — Close colleagues"],
  },
  corporate: {
    facesSubtitle:
      "Register leadership, keynote, award recipients, and org roles for conference/award night fills.",
    slotsSubtitle:
      "Brief keynote stage, award handoff, and VIP group slots with corporate pack roles.",
    examples: [
      "Award handoff — Award presenter + Award recipient",
      "Keynote — Keynote speaker alone or with Emcee",
    ],
  },
  anniversary: {
    facesSubtitle: "Register the anniversary couple, children, and elders with face crops.",
    slotsSubtitle: "Brief couple portraits, cake, and multi-gen family slots before upload.",
  },
  housewarming: {
    facesSubtitle: "Register homeowners, parents, priest, and first guests for grihapravesam pages.",
    slotsSubtitle: "Brief entrance, pooja, and blessing slots with include/exclude people.",
  },
  annaprasanam: {
    facesSubtitle: "Register infant, parents, grandparents, and ritual elders with crops.",
    slotsSubtitle: "Brief rice-feeding and family blessing slots before selecting dumps.",
  },
  upanayanam: {
    facesSubtitle: "Register vatu, parents, paternal elders, and guru/priest with face crops.",
    slotsSubtitle: "Brief ritual hero and family group slots for life-cycle albums.",
  },
  maternity: {
    facesSubtitle: "Register expectant mother, partner, and optional toddler/grandmother.",
    slotsSubtitle: "Brief portrait and detail slots; keep photographer excluded from hero frames.",
  },
  school: {
    facesSubtitle: "Register graduates, principal, teachers, and chief guest for annual/convocation books.",
    slotsSubtitle: "Brief stage, class groups, and family-with-graduate slots.",
  },
};

export function getEventCopy(packId: string): EventCopy {
  const base = BY_PACK[packId.split("+")[0]!] || {};
  return { ...DEFAULT, ...base };
}
