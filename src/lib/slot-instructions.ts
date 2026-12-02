/** Helpers for PSD/template slot briefing copy */

const FALLBACK_BY_HINT: Array<{ match: RegExp; text: string; scene: string[] }> = [
  {
    match: /reception.*entrance|front.?entrance/i,
    text: "Wide shot of reception venue front entrance with décor. Optional Host/Hostess or Couple.",
    scene: ["entrance", "décor", "wide"],
  },
  {
    match: /thaali|muhurtham|mangalyam/i,
    text: "Close ceremony moment — Bride and Groom during thaali / muhurtham. Prefer close-up or half-body.",
    scene: ["ceremony", "thaali", "close_up"],
  },
  {
    match: /cake/i,
    text: "Cake-cut or cake moment on stage. Include principals for this event (couple or birthday person).",
    scene: ["stage", "cake"],
  },
  {
    match: /birthday|stage/i,
    text: "Stage with birthday person; include parents when this is a kids birthday hero frame.",
    scene: ["stage", "birthday"],
  },
  {
    match: /award|felicitation/i,
    text: "Award or felicitation handoff — presenter and recipient clearly visible.",
    scene: ["stage", "award"],
  },
  {
    match: /valaikappu|bangle|seemantham/i,
    text: "Ritual bangle / valaikappu moment — expectant mother with maternal elders when possible.",
    scene: ["ritual", "bangle"],
  },
  {
    match: /family|group/i,
    text: "Formal family or group frame. Set min faces and must-include roles from the registered set.",
    scene: ["group", "family"],
  },
  {
    match: /nalangu|oonjal/i,
    text: "Playful Tamil ritual chapter — couple with family energy; full or half body preferred.",
    scene: ["ritual", "playful"],
  },
];

export function instructionText(
  slotIdInLayout: string,
  instructions?: { text?: string } | null,
  allowMockFallback = false
): { text: string; sceneTags: string[]; isFallback: boolean } {
  const raw = instructions?.text?.trim();
  if (raw) {
    return { text: raw, sceneTags: inferSceneTags(raw), isFallback: false };
  }
  if (!allowMockFallback) {
    return {
      text: "No PSD instruction text yet for this slot. Add who should appear and pose hints so fill is not blind.",
      sceneTags: [],
      isFallback: true,
    };
  }
  for (const f of FALLBACK_BY_HINT) {
    if (f.match.test(slotIdInLayout)) {
      return { text: f.text, sceneTags: f.scene, isFallback: true };
    }
  }
  return {
    text: `Slot “${slotIdInLayout}” — configure people count and include/exclude before bulk upload.`,
    sceneTags: [],
    isFallback: true,
  };
}

function inferSceneTags(text: string): string[] {
  const tags: string[] = [];
  const checks: Array<[RegExp, string]> = [
    [/entrance/i, "entrance"],
    [/stage/i, "stage"],
    [/cake/i, "cake"],
    [/thaali|muhurtham/i, "thaali"],
    [/nalangu/i, "nalangu"],
    [/family|group/i, "group"],
    [/close.?up|portrait/i, "close_up"],
    [/full.?body/i, "full_body"],
    [/award/i, "award"],
    [/bangle|valaikappu/i, "ritual"],
  ];
  for (const [re, tag] of checks) if (re.test(text)) tags.push(tag);
  return tags;
}
