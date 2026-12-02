"use client";

import { useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  listAlbumSheets,
  updateSlotAssignment,
  triggerRender,
  getAlbum,
  type Sheet,
  type SlotAssignment,
} from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { PrimaryButton, SecondaryButton, PrimaryLink } from "@/components/ui/PrimaryButton";
import {
  PhotoEditorModal,
  type PhotoEditorSavePayload,
} from "@/components/editor/PhotoEditorModal";
import {
  TemplateEditorWorkspace,
  type TemplateSlotLayer,
} from "@/components/editor/TemplateEditorWorkspace";
import { getEventCopy } from "@/lib/event-copy";
import { loadIdentityStore } from "@/lib/identity-store";
import { resolveRolePack } from "@/lib/role-packs";
import type { BlendMode, CropData, EditParams } from "@/lib/edit-params";

function ReviewPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveMsg, setSaveMsg] = useState("");
  const [editing, setEditing] = useState<SlotAssignment | null>(null);
  const [templateSheetId, setTemplateSheetId] = useState<number | null>(null);
  const [rendering, setRendering] = useState(false);
  const [albumStatus, setAlbumStatus] = useState("");
  const [packId, setPackId] = useState("wedding");
  const [isNarrow, setIsNarrow] = useState(false);

  const copy = getEventCopy(packId);

  const filledCount = useMemo(
    () => sheets.reduce((n, s) => n + s.slots.filter((sl) => sl.image_id || sl.preview_url).length, 0),
    [sheets]
  );

  const load = useCallback(async () => {
    if (!albumId) return;
    setError("");
    try {
      const store = loadIdentityStore(albumId);
      setPackId(resolveRolePack(store.eventSlug, store.activePackIds).id);
      const [s, album] = await Promise.all([
        listAlbumSheets(Number(albumId)),
        getAlbum(Number(albumId)).catch(() => null),
      ]);
      setSheets(s);
      if (album) setAlbumStatus(album.status);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load sheets");
    } finally {
      setLoading(false);
    }
  }, [albumId]);

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    void load();
  }, [albumId, router, load]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = () => setIsNarrow(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  async function handleSave(payload: PhotoEditorSavePayload) {
    if (!editing) return;
    setSaveMsg("");
    await updateSlotAssignment(editing.id, {
      edit_params: payload.edit_params as Record<string, unknown>,
      crop_data: payload.crop_data,
      rotation: payload.rotation,
      filter_data: payload.filter_data as Record<string, unknown>,
    });
    setSaveMsg(`Saved edits for ${editing.slot_id_in_layout}`);
    await load();
  }

  async function handleRender() {
    if (!albumId) return;
    setRendering(true);
    setError("");
    try {
      await triggerRender(Number(albumId));
      router.push("/dashboard");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Render failed");
    } finally {
      setRendering(false);
    }
  }

  if (!albumId) return null;
  if (loading) {
    return (
      <PageContainer title="Review" albumId={albumId} step="review">
        <p className="text-slate-600">Loading filled sheets…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title={copy.reviewTitle}
      subtitle={copy.reviewSubtitle}
      backHref={`/upload?albumId=${albumId}`}
      albumId={albumId}
      step="review"
      wide
      actions={
        <PrimaryLink href="/dashboard" className="!w-auto">
          Dashboard
        </PrimaryLink>
      }
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}
      {saveMsg && (
        <div className="mb-6 rounded-xl bg-teal-50 px-4 py-3 text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">
          {saveMsg}
        </div>
      )}

      <Card className="mb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">
              {filledCount} filled slots
              {albumStatus ? ` · ${albumStatus}` : ""}
            </p>
            <p className="text-sm text-slate-500">
              Post-fill polish: Photoshop-class photo editor + gambit template editor (layers,
              masks, transform, heal, history).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {sheets[0] && (
              <SecondaryButton onClick={() => setTemplateSheetId(sheets[0]!.id)}>
                Open template editor
              </SecondaryButton>
            )}
            <PrimaryButton onClick={handleRender} disabled={rendering || filledCount === 0}>
              {rendering ? "Rendering…" : "Render for print"}
            </PrimaryButton>
          </div>
        </div>
      </Card>

      {sheets.length === 0 ? (
        <Card>
          <p className="text-slate-600">
            No sheets to review yet. Finish upload and generate the album first.
          </p>
          <PrimaryLink href={`/upload?albumId=${albumId}`} className="mt-4">
            Go to upload
          </PrimaryLink>
        </Card>
      ) : (
        <div className="space-y-8">
          {sheets.map((sheet) => (
            <section key={sheet.id}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-heading text-lg font-semibold">Sheet {sheet.order + 1}</h3>
                <SecondaryButton
                  className="!min-h-9 !px-3 !text-xs"
                  onClick={() => setTemplateSheetId(sheet.id)}
                >
                  Edit sheet template
                </SecondaryButton>
              </div>
              <div
                className="relative aspect-[2/1] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[linear-gradient(135deg,#f8fafc,#e2e8f0)] dark:border-slate-700 dark:bg-[linear-gradient(135deg,#0f172a,#1e293b)]"
              >
                {sheet.slots.map((slot) => {
                  const left = slot.x_pct ?? 5;
                  const top = slot.y_pct ?? 5;
                  const width = slot.width_pct ?? 30;
                  const height = slot.height_pct ?? 40;
                  const filled = !!(slot.preview_url || slot.image_id);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => filled && setEditing(slot)}
                      disabled={!filled}
                      className={`absolute overflow-hidden rounded-md border-2 transition ${
                        filled
                          ? "border-teal-400/80 hover:border-teal-300 hover:shadow-lg"
                          : "border-dashed border-slate-400/50"
                      }`}
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        width: `${width}%`,
                        height: `${height}%`,
                        zIndex: slot.z_index ?? 1,
                      }}
                      title={filled ? `Edit ${slot.slot_id_in_layout}` : "Empty slot"}
                    >
                      {slot.preview_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={slot.preview_url}
                          alt={slot.slot_id_in_layout}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center bg-white/40 p-1 text-[10px] text-slate-600 dark:bg-black/30 dark:text-slate-300">
                          {slot.slot_id_in_layout}
                          <br />
                          {slot.status}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {sheet.slots.map((slot) => (
                  <SecondaryButton
                    key={slot.id}
                    className="!min-h-9 !px-3 !text-xs"
                    disabled={!slot.preview_url && !slot.image_id}
                    onClick={() => setEditing(slot)}
                  >
                    Edit {slot.slot_id_in_layout}
                  </SecondaryButton>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <PhotoEditorModal
          open
          title={`Slot editor · ${editing.slot_id_in_layout}`}
          imageUrl={
            editing.preview_url ||
            "data:image/svg+xml," +
              encodeURIComponent(
                `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect fill="#1e293b" width="100%" height="100%"/><text fill="#94a3b8" x="50%" y="50%" text-anchor="middle" font-size="24">No preview URL — tone/crop still saved to slot</text></svg>`
              )
          }
          initialEdit={(editing.edit_params as EditParams) || null}
          initialCrop={(editing.crop_data as CropData) || null}
          initialRotation={editing.rotation || 0}
          slotFrame={{
            widthPct: editing.width_pct || 30,
            heightPct: editing.height_pct || 40,
          }}
          mobileLite={isNarrow}
          onClose={() => setEditing(null)}
          onSave={handleSave}
        />
      )}

      {templateSheetId != null && (() => {
        const sheet = sheets.find((s) => s.id === templateSheetId);
        if (!sheet) return null;
        const initialSlots: TemplateSlotLayer[] = sheet.slots.map((slot) => ({
          id: String(slot.id),
          name: slot.slot_id_in_layout,
          x: slot.x_pct ?? 5,
          y: slot.y_pct ?? 5,
          width: slot.width_pct ?? 30,
          height: slot.height_pct ?? 40,
          zIndex: slot.z_index ?? 1,
          opacity: 1,
          visible: true,
          blendMode: "normal" as BlendMode,
          previewUrl: slot.preview_url,
        }));
        return (
          <TemplateEditorWorkspace
            open
            title={`Template editor · Sheet ${sheet.order + 1}`}
            aspect={2}
            initialSlots={initialSlots}
            onClose={() => setTemplateSheetId(null)}
            onSave={async () => {
              setSaveMsg(`Template layout noted for sheet ${sheet.order + 1}`);
            }}
            onEditPhoto={(slotId) => {
              const slot = sheet.slots.find((s) => String(s.id) === slotId);
              if (slot) {
                setTemplateSheetId(null);
                setEditing(slot);
              }
            }}
          />
        );
      })()}
    </PageContainer>
  );
}

export default function ReviewPage() {
  return (
    <Suspense
      fallback={
        <PageContainer title="Review">
          <p className="text-slate-600">Loading…</p>
        </PageContainer>
      }
    >
      <ReviewPageContent />
    </Suspense>
  );
}
