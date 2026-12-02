/** Feature flags — prefer Backend PR #3 APIs; local seeds only as fallback. */
export const FLAGS = {
  /**
   * Prefer `/role-packs/…` from AGI-Backend PR #3.
   * Falls back to seeded FE packs only if the API 404s / network fails.
   */
  PREFER_API_ROLE_PACKS: true,
  /** Prefer GET `/albums/{id}/slot-briefing` over sheets+local instruction parsing */
  PREFER_API_SLOT_BRIEFING: true,
  /** Call POST `/albums/{id}/sync-slot-rules` after faces / before upload */
  SYNC_SLOT_RULES: true,
  /** Keep localStorage crop blobs as offline cache when API crop_previews empty */
  USE_LOCAL_IDENTITY_META: true,
  /** Client-side face crop generation when uploading samples */
  CLIENT_FACE_CROPS: true,
  /** Mock slot instructions when ATU text is empty (temporary demos) */
  MOCK_SLOT_INSTRUCTIONS_FALLBACK: process.env.NEXT_PUBLIC_MOCK_SLOT_INSTRUCTIONS === "1",
  /** Enable Wave B editor tools (layers, masks, blend, text, heal) */
  EDITOR_WAVE_B: true,
  /** Wave C: curves/levels, clone stamp, brush masks, transform, history panel */
  EDITOR_WAVE_C: true,
  /** Photoshop-class chrome (tool rail + panels) for photo + template editors */
  EDITOR_PHOTOSHOP_CHROME: true,
} as const;
