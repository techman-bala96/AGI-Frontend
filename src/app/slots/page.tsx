"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { listAlbumSheets, listIdentities, createSlotRule, getSlotRule, updateSlotRule } from "@/lib/api";
import { StudioShell } from "@/components/browse/StudioShell";

const LOGIC_OPS = ["AND", "OR", "NOT", "NAND", "NOR"] as const;
const POSE_TYPES = ["full_body", "half_body", "close_up"];

function SlotRulesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const isDemo = searchParams.get("demo") === "1";
  const [sheets, setSheets] = useState<
    Array<{
      id: number;
      order: number;
      slots: Array<{
        id: number;
        slot_id_in_layout: string;
        status: string;
        preview_url?: string;
      }>;
    }>
  >([]);
  const [identities, setIdentities] = useState<Array<{ id: number; label: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingSlotId, setEditingSlotId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState<{
    must_include: number[];
    must_not_include: number[];
    min_faces: number;
    max_faces: number | "";
    min_quality_score: number;
    pose_type: string;
    required_objects: string;
  }>({
    must_include: [],
    must_not_include: [],
    min_faces: 0,
    max_faces: "",
    min_quality_score: 0,
    pose_type: "",
    required_objects: "",
  });
  const [ruleId, setRuleId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    load();
  }, [albumId, router]);

  async function load() {
    if (!albumId) return;
    try {
      const [s, i] = await Promise.all([
        listAlbumSheets(Number(albumId)),
        listIdentities(Number(albumId)),
      ]);
      setSheets(s);
      setIdentities(i);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }

  async function openEditor(slotId: number) {
    setEditingSlotId(slotId);
    try {
      const rule = await getSlotRule(slotId);
      if (rule) {
        setRuleId(rule.id);
        setRuleForm({
          must_include: rule.must_include || [],
          must_not_include: rule.must_not_include || [],
          min_faces: rule.min_faces ?? 0,
          max_faces: rule.max_faces ?? "",
          min_quality_score: rule.min_quality_score ?? 0,
          pose_type: rule.pose_type || "",
          required_objects: (rule.required_objects || []).join(", "),
        });
      } else {
        setRuleId(null);
        setRuleForm({
          must_include: [],
          must_not_include: [],
          min_faces: 0,
          max_faces: "",
          min_quality_score: 0,
          pose_type: "",
          required_objects: "",
        });
      }
    } catch {
      setRuleId(null);
      setRuleForm({
        must_include: [],
        must_not_include: [],
        min_faces: 0,
        max_faces: "",
        min_quality_score: 0,
        pose_type: "",
        required_objects: "",
      });
    }
  }

  function toggleIdentity(list: "must_include" | "must_not_include", id: number) {
    setRuleForm((prev) => {
      const arr = prev[list].includes(id)
        ? prev[list].filter((x) => x !== id)
        : [...prev[list], id];
      return { ...prev, [list]: arr };
    });
  }

  async function saveRule() {
    if (editingSlotId == null) return;
    setError("");
    setSaving(true);
    try {
      const payload = {
        must_include: ruleForm.must_include,
        must_not_include: ruleForm.must_not_include,
        min_faces: ruleForm.min_faces,
        max_faces: ruleForm.max_faces === "" ? undefined : Number(ruleForm.max_faces),
        min_quality_score: ruleForm.min_quality_score,
        pose_type: ruleForm.pose_type || undefined,
        required_objects: ruleForm.required_objects
          ? ruleForm.required_objects.split(",").map((s) => s.trim()).filter(Boolean)
          : undefined,
      };
      if (ruleId) {
        await updateSlotRule(ruleId, payload);
      } else {
        await createSlotRule({ slot_id: editingSlotId, ...payload });
      }
      setEditingSlotId(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  if (!albumId) return null;
  if (loading) {
    return (
      <StudioShell>
        <p className="px-4 pt-10 text-white/50 sm:px-8">Loading…</p>
      </StudioShell>
    );
  }

  return (
    <StudioShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--studio-foil)]">Slots</p>
      <h1 className="font-display mt-2 text-4xl text-[var(--studio-paper)]">Slot rules &amp; logic</h1>
      <p className="mt-2 text-white/50">Define who should appear in each slot (optional)</p>
      <div className="mt-8">
      {error && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-950/40 px-4 py-3 text-red-200">
          {error}
        </div>
      )}

      <div className="space-y-6">
        {sheets.map((sheet) => (
          <div key={sheet.id} className="rounded-sm border border-white/10 bg-white/[0.03] p-4">
            <h3 className="text-lg font-semibold text-[var(--studio-paper)]">Sheet {sheet.order + 1}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {sheet.slots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => openEditor(slot.id)}
                  className={`rounded-sm border-2 px-4 py-2 text-sm font-medium transition ${
                    editingSlotId === slot.id
                      ? "border-[var(--studio-foil)] bg-[var(--studio-foil)]/15 text-[var(--studio-foil)]"
                      : "border-white/15 text-white/70 hover:border-[var(--studio-foil)]/60"
                  }`}
                >
                  Slot {slot.slot_id_in_layout}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {editingSlotId != null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-sm border border-white/10 bg-[#161310] p-5">
            <h3 className="text-lg font-semibold text-[var(--studio-paper)]">Rule for slot</h3>
            <div className="mt-4 space-y-4">
              <div>
                <span className="block text-sm font-medium text-white/70">
                  Must include (identities)
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {identities.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => toggleIdentity("must_include", i.id)}
                      className={`rounded-lg px-3 py-1 text-sm ${
                        ruleForm.must_include.includes(i.id)
                          ? "bg-[var(--studio-foil)] text-white"
                          : "bg-white/10 text-white/70"
                      }`}
                    >
                      {i.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="block text-sm font-medium text-white/70">
                  Must NOT include
                </span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {identities.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => toggleIdentity("must_not_include", i.id)}
                      className={`rounded-lg px-3 py-1 text-sm ${
                        ruleForm.must_not_include.includes(i.id)
                          ? "bg-amber-600 text-white"
                          : "bg-white/10 text-white/70"
                      }`}
                    >
                      {i.label}
                    </button>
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
                    className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 bg-white/5 text-white"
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
                    className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 bg-white/5 text-white"
                    placeholder="Any"
                  />
                </label>
              </div>
              <label>
                <span className="block text-sm font-medium">Min quality score</span>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={ruleForm.min_quality_score}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, min_quality_score: Number(e.target.value) || 0 }))
                  }
                  className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 bg-white/5 text-white"
                />
              </label>
              <label>
                <span className="block text-sm font-medium">Pose type</span>
                <select
                  value={ruleForm.pose_type}
                  onChange={(e) => setRuleForm((p) => ({ ...p, pose_type: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 bg-white/5 text-white"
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
                <span className="block text-sm font-medium">Required objects (comma-separated)</span>
                <input
                  type="text"
                  value={ruleForm.required_objects}
                  onChange={(e) =>
                    setRuleForm((p) => ({ ...p, required_objects: e.target.value }))
                  }
                  placeholder="cake, flowers, stage"
                  className="mt-1 w-full rounded-lg border border-white/15 px-3 py-2 bg-white/5 text-white"
                />
              </label>
            </div>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={saveRule}
                disabled={saving}
                className="rounded-xl bg-[var(--studio-foil)] px-4 py-2 font-medium text-white hover:brightness-110 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                onClick={() => setEditingSlotId(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-white/70"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 flex gap-3">
        <Link
          href={`/upload?albumId=${albumId}${isDemo ? "&demo=1" : ""}`}
          className="rounded-xl bg-[var(--studio-foil)] px-6 py-3 font-semibold text-[#100e0c] transition hover:brightness-110"
        >
          Continue to slot requirements &amp; upload
        </Link>
      </div>
    </div></div>
    </StudioShell>
  );
}

export default function SlotRulesPage() {
  return (
    <Suspense fallback={null}>
      <SlotRulesPageContent />
    </Suspense>
  );
}
