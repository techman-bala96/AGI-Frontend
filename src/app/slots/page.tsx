"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  listAlbumSheets,
  listIdentities,
  createSlotRule,
  getSlotRule,
  updateSlotRule,
  getAlbum,
  getEventTypes,
  getSlotBriefing,
  syncSlotRules,
  type Sheet,
  type Identity,
  type SlotBriefingItem,
} from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { IdentityChip } from "@/components/faces/IdentityChip";
import { PrimaryButton, PrimaryLink, SecondaryButton } from "@/components/ui/PrimaryButton";
import { loadIdentityStore, type IdentityMeta } from "@/lib/identity-store";
import { instructionText } from "@/lib/slot-instructions";
import { FLAGS } from "@/lib/flags";
import { getEventCopy } from "@/lib/event-copy";
import { resolveRolePack } from "@/lib/role-packs";

const POSE_TYPES = ["full_body", "half_body", "close_up"];

function SlotBriefingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");

  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [briefing, setBriefing] = useState<SlotBriefingItem[]>([]);
  const [briefingSource, setBriefingSource] = useState<"api" | "sheets" | "none">("none");
  const [identities, setIdentities] = useState<Identity[]>([]);
  const [metaById, setMetaById] = useState<Record<number, IdentityMeta>>({});
  const [packId, setPackId] = useState("wedding");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [editingSlotId, setEditingSlotId] = useState<number | null>(null);
  const [ruleId, setRuleId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [reviewed, setReviewed] = useState<Record<number, boolean>>({});

  const [ruleForm, setRuleForm] = useState({
    must_include: [] as number[],
    must_not_include: [] as number[],
    must_include_roles: [] as string[],
    must_exclude_roles: [] as string[],
    min_faces: 0,
    max_faces: "" as number | "",
    min_quality_score: 0,
    pose_type: "",
    required_objects: "",
    scene_type: "",
    chapter: "",
  });

  const copy = getEventCopy(packId);

  const briefBySlotId = useMemo(() => {
    const m = new Map<number, SlotBriefingItem>();
    for (const b of briefing) m.set(b.slot_id, b);
    return m;
  }, [briefing]);

  const roleOptions = useMemo(() => {
    const keys = new Set<string>();
    for (const b of briefing) {
      (b.must_include_roles || []).forEach((r) => keys.add(r));
      (b.must_exclude_roles || []).forEach((r) => keys.add(r));
    }
    for (const i of identities) if (i.role_key) keys.add(i.role_key);
    return Array.from(keys).sort();
  }, [briefing, identities]);

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function load() {
    if (!albumId) return;
    setLoading(true);
    setError("");
    try {
      const store = loadIdentityStore(albumId);
      setMetaById(store.byId);
      try {
        const album = await getAlbum(Number(albumId));
        const types = await getEventTypes().catch(() => []);
        const et = album.event_type || types.find((t) => t.id === album.event_type_id);
        const slug =
          et?.default_role_pack_slug ||
          et?.slug ||
          et?.name ||
          store.eventSlug ||
          "wedding";
        setPackId(resolveRolePack(slug, store.activePackIds).id);
      } catch {
        setPackId(resolveRolePack(store.eventSlug, store.activePackIds).id);
      }

      const [s, i] = await Promise.all([
        listAlbumSheets(Number(albumId)).catch(() => [] as Sheet[]),
        listIdentities(Number(albumId)),
      ]);
      setSheets(s);
      setIdentities(i);

      // Prefer Backend PR #3 slot-briefing endpoint
      if (FLAGS.PREFER_API_SLOT_BRIEFING) {
        try {
          const items = await getSlotBriefing(Number(albumId));
          setBriefing(items);
          setBriefingSource("api");
          // Seed reviewed for items that already have role constraints
          const rev: Record<number, boolean> = {};
          for (const item of items) {
            if (
              (item.must_include_roles || []).length ||
              (item.resolved_must_include_identity_ids || []).length
            ) {
              rev[item.slot_id] = true;
            }
          }
          setReviewed(rev);
        } catch {
          setBriefingSource("sheets");
          setBriefing(
            s.flatMap((sheet) =>
              sheet.slots.map((slot) => ({
                sheet_id: sheet.id,
                sheet_order: sheet.order,
                slot_id: slot.id,
                slot_name: slot.slot_id_in_layout,
                instruction_text: slot.instructions?.text,
                scene_type: slot.instructions?.scene_type,
                chapter: slot.instructions?.chapter,
                must_include_roles: slot.instructions?.must_include_roles || [],
                must_exclude_roles: slot.instructions?.must_exclude_roles || [],
                min_faces: slot.instructions?.min_faces,
                max_faces: slot.instructions?.max_faces,
                pose_type: slot.instructions?.pose_type,
                required_objects: slot.instructions?.required_objects || [],
                status: slot.status,
                image_id: slot.image_id,
              }))
            )
          );
        }
      } else {
        setBriefingSource("sheets");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load slots");
    } finally {
      setLoading(false);
    }
  }

  async function openEditor(slotId: number) {
    setEditingSlotId(slotId);
    setError("");
    const brief = briefBySlotId.get(slotId);
    try {
      const rule = await getSlotRule(slotId);
      if (rule) {
        setRuleId(rule.id);
        setRuleForm({
          must_include: rule.must_include || brief?.resolved_must_include_identity_ids || [],
          must_not_include:
            rule.must_not_include || brief?.resolved_must_exclude_identity_ids || [],
          must_include_roles: rule.must_include_roles || brief?.must_include_roles || [],
          must_exclude_roles: rule.must_exclude_roles || brief?.must_exclude_roles || [],
          min_faces: rule.min_faces ?? brief?.min_faces ?? 0,
          max_faces: rule.max_faces ?? brief?.max_faces ?? "",
          min_quality_score: rule.min_quality_score ?? 0,
          pose_type: rule.pose_type || brief?.pose_type || "",
          required_objects: (rule.required_objects || brief?.required_objects || []).join(", "),
          scene_type: rule.scene_type || brief?.scene_type || "",
          chapter: rule.chapter || brief?.chapter || "",
        });
      } else {
        setRuleId(null);
        setRuleForm({
          must_include: brief?.resolved_must_include_identity_ids || [],
          must_not_include: brief?.resolved_must_exclude_identity_ids || [],
          must_include_roles: brief?.must_include_roles || [],
          must_exclude_roles: brief?.must_exclude_roles || [],
          min_faces: brief?.min_faces ?? 0,
          max_faces: brief?.max_faces ?? "",
          min_quality_score: 0,
          pose_type: brief?.pose_type || "",
          required_objects: (brief?.required_objects || []).join(", "),
          scene_type: brief?.scene_type || "",
          chapter: brief?.chapter || "",
        });
      }
    } catch {
      setRuleId(null);
    }
  }

  function toggleIdentity(list: "must_include" | "must_not_include", id: number) {
    setRuleForm((prev) => {
      const arr = prev[list].includes(id)
        ? prev[list].filter((x) => x !== id)
        : [...prev[list], id];
      const other = list === "must_include" ? "must_not_include" : "must_include";
      return {
        ...prev,
        [list]: arr,
        [other]: prev[other].filter((x) => x !== id),
      };
    });
  }

  function toggleRole(list: "must_include_roles" | "must_exclude_roles", key: string) {
    setRuleForm((prev) => {
      const arr = prev[list].includes(key)
        ? prev[list].filter((x) => x !== key)
        : [...prev[list], key];
      const other =
        list === "must_include_roles" ? "must_exclude_roles" : "must_include_roles";
      return {
        ...prev,
        [list]: arr,
        [other]: prev[other].filter((x) => x !== key),
      };
    });
  }

  async function saveRule() {
    if (editingSlotId == null) return;
    setSaving(true);
    setError("");
    try {
      const payload = {
        must_include: ruleForm.must_include,
        must_not_include: ruleForm.must_not_include,
        must_include_roles: ruleForm.must_include_roles,
        must_exclude_roles: ruleForm.must_exclude_roles,
        scene_type: ruleForm.scene_type || undefined,
        chapter: ruleForm.chapter || undefined,
        min_faces: ruleForm.min_faces,
        max_faces: ruleForm.max_faces === "" ? undefined : Number(ruleForm.max_faces),
        min_quality_score: ruleForm.min_quality_score,
        pose_type: ruleForm.pose_type || undefined,
        required_objects: ruleForm.required_objects
          ? ruleForm.required_objects.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined,
      };
      if (ruleId) await updateSlotRule(ruleId, payload);
      else await createSlotRule({ slot_id: editingSlotId, ...payload });
      setReviewed((r) => ({ ...r, [editingSlotId]: true }));
      setEditingSlotId(null);
      if (FLAGS.SYNC_SLOT_RULES && albumId) {
        await syncSlotRules(Number(albumId)).catch(() => undefined);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleSyncAndContinue() {
    if (!albumId) return;
    setSyncing(true);
    setError("");
    setInfo("");
    try {
      if (FLAGS.SYNC_SLOT_RULES) {
        const res = await syncSlotRules(Number(albumId));
        setInfo(
          typeof res.updated === "number"
            ? `Synced role keys → identity IDs on ${res.updated} slot rule(s).`
            : "Slot rules synced from registered role_keys."
        );
      }
      router.push(`/upload?albumId=${albumId}`);
    } catch (e) {
      // Still allow continue if API not ready
      setInfo("Sync API unavailable — continuing with current rules.");
      router.push(`/upload?albumId=${albumId}`);
    } finally {
      setSyncing(false);
    }
  }

  const apiSheetGroups = useMemo(() => {
    const bySheet = new Map<number, { id: number; order: number; items: SlotBriefingItem[] }>();
    for (const b of briefing) {
      const cur = bySheet.get(b.sheet_id) || {
        id: b.sheet_id,
        order: b.sheet_order,
        items: [] as SlotBriefingItem[],
      };
      cur.items.push(b);
      bySheet.set(b.sheet_id, cur);
    }
    return Array.from(bySheet.values()).sort((a, b) => a.order - b.order);
  }, [briefing]);

  if (!albumId) return null;
  if (loading) {
    return (
      <PageContainer
        title="Slot briefing"
        backHref={`/faces?albumId=${albumId}`}
        albumId={albumId}
        step="slots"
      >
        <p className="text-slate-600 loading-pulse">Loading template slot briefing…</p>
      </PageContainer>
    );
  }

  const editingBrief = editingSlotId != null ? briefBySlotId.get(editingSlotId) : undefined;

  return (
    <PageContainer
      title={copy.slotsTitle}
      subtitle={copy.slotsSubtitle}
      backHref={`/faces?albumId=${albumId}`}
      albumId={albumId}
      step="slots"
      wide
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}
      {info && (
        <div className="mb-6 rounded-xl bg-teal-50 px-4 py-3 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
          {info}
        </div>
      )}

      <Card className="mb-6 border-teal-200/80 bg-gradient-to-br from-teal-50/80 to-transparent dark:from-teal-950/30">
        <p className="text-sm text-slate-700 dark:text-slate-200">{copy.briefingHint}</p>
        <p className="mt-2 text-xs text-slate-500">
          Source:{" "}
          {briefingSource === "api"
            ? "GET /albums/{id}/slot-briefing (Backend PR #3)"
            : briefingSource === "sheets"
              ? "Sheets fallback (slot-briefing API unavailable)"
              : "—"}
        </p>
        {identities.length === 0 && (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
            No registered people yet — role keys still show; resolve to identity IDs after Faces.
          </p>
        )}
      </Card>

      {apiSheetGroups.length === 0 && sheets.length === 0 ? (
        <Card>
          <p className="text-slate-600">
            No slots yet. Select an ATU template so slot_brief seeds instructions and SlotRules.
          </p>
          <PrimaryLink href={`/templates?albumId=${albumId}`} className="mt-4">
            Choose template
          </PrimaryLink>
        </Card>
      ) : briefingSource === "api" && apiSheetGroups.length > 0 ? (
        <div className="space-y-6">
          {apiSheetGroups.map((sheet) => (
            <section key={sheet.id}>
              <h3 className="mb-3 font-heading text-lg font-semibold">
                Sheet {sheet.order + 1}
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {sheet.items.map((item) => (
                  <BriefCard
                    key={item.slot_id}
                    item={item}
                    reviewed={!!reviewed[item.slot_id]}
                    identities={identities}
                    metaById={metaById}
                    onConfigure={() => openEditor(item.slot_id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {sheets.map((sheet) => (
            <section key={sheet.id}>
              <h3 className="mb-3 font-heading text-lg font-semibold">
                Sheet {sheet.order + 1}
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                {sheet.slots.map((slot) => {
                  const brief = instructionText(
                    slot.slot_id_in_layout,
                    slot.instructions,
                    FLAGS.MOCK_SLOT_INSTRUCTIONS_FALLBACK
                  );
                  return (
                    <Card key={slot.id} className="!p-4">
                      <p className="font-semibold">{slot.slot_id_in_layout}</p>
                      <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-900/50">
                        {brief.text}
                      </div>
                      <SecondaryButton
                        className="mt-4 !w-full"
                        onClick={() => openEditor(slot.id)}
                      >
                        Configure people & counts
                      </SecondaryButton>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {editingSlotId != null && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[var(--card-border)] bg-[var(--card)] shadow-sm sm:rounded-2xl">
            <div className="shrink-0 border-b border-[var(--card-border)] px-5 py-4">
              <h3 className="font-heading text-lg font-semibold">
                Brief {editingBrief?.slot_name || `slot #${editingSlotId}`}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {editingBrief?.instruction_text ||
                  "Set who must appear via pack role keys and/or registered people."}
              </p>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div>
                <span className="block text-sm font-medium">Must include roles</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(roleOptions.length ? roleOptions : ruleForm.must_include_roles).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleRole("must_include_roles", key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        ruleForm.must_include_roles.includes(key)
                          ? "bg-teal-600 text-white"
                          : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                  {!roleOptions.length && (
                    <p className="text-sm text-slate-500">No role keys yet — register faces first.</p>
                  )}
                </div>
              </div>
              <div>
                <span className="block text-sm font-medium">Must exclude roles</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {roleOptions.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleRole("must_exclude_roles", key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                        ruleForm.must_exclude_roles.includes(key)
                          ? "bg-amber-600 text-white"
                          : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-sm font-medium">Must include people</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {identities.map((i) => (
                    <IdentityChip
                      key={i.id}
                      meta={metaById[i.id]}
                      labelFallback={i.label}
                      selected={ruleForm.must_include.includes(i.id)}
                      onClick={() => toggleIdentity("must_include", i.id)}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-sm font-medium">Must exclude people</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {identities.map((i) => (
                    <IdentityChip
                      key={i.id}
                      meta={metaById[i.id]}
                      labelFallback={i.label}
                      selected={ruleForm.must_not_include.includes(i.id)}
                      tone="amber"
                      onClick={() => toggleIdentity("must_not_include", i.id)}
                    />
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className="block text-sm font-medium">Min faces</span>
                  <input
                    type="number"
                    min={0}
                    value={ruleForm.min_faces}
                    onChange={(e) =>
                      setRuleForm((p) => ({ ...p, min_faces: Number(e.target.value) || 0 }))
                    }
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  />
                </label>
                <label>
                  <span className="block text-sm font-medium">Max faces</span>
                  <input
                    type="number"
                    min={0}
                    value={ruleForm.max_faces}
                    onChange={(e) =>
                      setRuleForm((p) => ({
                        ...p,
                        max_faces: e.target.value === "" ? "" : Number(e.target.value),
                      }))
                    }
                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                    placeholder="Any"
                  />
                </label>
              </div>
              <label>
                <span className="block text-sm font-medium">Scene type</span>
                <input
                  value={ruleForm.scene_type}
                  onChange={(e) => setRuleForm((p) => ({ ...p, scene_type: e.target.value }))}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                  placeholder="stage, entrance, cake…"
                />
              </label>
              <label>
                <span className="block text-sm font-medium">Pose</span>
                <select
                  value={ruleForm.pose_type}
                  onChange={(e) => setRuleForm((p) => ({ ...p, pose_type: e.target.value }))}
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                >
                  <option value="">Any</option>
                  {POSE_TYPES.map((p) => (
                    <option key={p} value={p}>
                      {p.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="block text-sm font-medium">Required objects</span>
                <input
                  type="text"
                  value={ruleForm.required_objects}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, required_objects: e.target.value }))
                  }
                  placeholder="cake, flowers, stage"
                  className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
                />
              </label>
            </div>

            <div className="flex shrink-0 flex-col gap-2 border-t border-[var(--card-border)] bg-[var(--card)] px-5 py-4 sm:flex-row">
              <PrimaryButton onClick={saveRule} disabled={saving}>
                {saving ? "Saving…" : "Save briefing"}
              </PrimaryButton>
              <SecondaryButton onClick={() => setEditingSlotId(null)}>Cancel</SecondaryButton>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 border-t border-slate-200 pt-6 dark:border-slate-700 sm:flex-row">
        <PrimaryButton onClick={handleSyncAndContinue} disabled={syncing}>
          {syncing ? "Syncing slot rules…" : "Sync roles → continue to upload"}
        </PrimaryButton>
        <SecondaryButton onClick={() => router.push(`/faces?albumId=${albumId}`)}>
          Back to faces
        </SecondaryButton>
      </div>
    </PageContainer>
  );
}

function BriefCard({
  item,
  reviewed,
  identities,
  metaById,
  onConfigure,
}: {
  item: SlotBriefingItem;
  reviewed: boolean;
  identities: Identity[];
  metaById: Record<number, IdentityMeta>;
  onConfigure: () => void;
}) {
  return (
    <Card className="!p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{item.slot_name}</p>
          {(item.chapter || item.scene_type) && (
            <p className="mt-1 text-xs text-slate-500">
              {[item.chapter, item.scene_type].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        {reviewed && (
          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">
            Briefed
          </span>
        )}
      </div>

      <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-700 dark:bg-slate-900/50 dark:text-slate-200">
        {item.instruction_text?.trim() ||
          "No PSD instruction text yet — set role/people rules so fill is not blind."}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {(item.must_include_roles || []).map((r) => (
          <span
            key={`in-${r}`}
            className="rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-medium text-teal-800 dark:bg-teal-900/40 dark:text-teal-200"
          >
            include:{r}
          </span>
        ))}
        {(item.must_exclude_roles || []).map((r) => (
          <span
            key={`ex-${r}`}
            className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
          >
            exclude:{r}
          </span>
        ))}
        {(item.min_faces != null || item.max_faces != null) && (
          <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            faces {item.min_faces ?? 0}
            {item.max_faces != null ? `–${item.max_faces}` : "+"}
          </span>
        )}
      </div>

      {(item.resolved_must_include_identity_ids || []).length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.resolved_must_include_identity_ids!.map((id) => {
            const ident = identities.find((x) => x.id === id);
            return (
              <IdentityChip
                key={id}
                meta={metaById[id]}
                labelFallback={ident?.label || String(id)}
                selected
              />
            );
          })}
        </div>
      )}

      <SecondaryButton className="mt-4 !w-full" onClick={onConfigure}>
        Configure people & counts
      </SecondaryButton>
    </Card>
  );
}

export default function SlotBriefingPage() {
  return (
    <Suspense
      fallback={
        <PageContainer title="Slot briefing">
          <p className="text-slate-600">Loading…</p>
        </PageContainer>
      }
    >
      <SlotBriefingPageContent />
    </Suspense>
  );
}
