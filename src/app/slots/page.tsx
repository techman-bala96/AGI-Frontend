"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { AuthThumb } from "@/components/thoranam/FileReport";
import { SlotLayerInfoPanel } from "@/components/thoranam/SlotLayerInfoPanel";
import { SlotSheet } from "@/components/thoranam/SlotSheet";
import {
  albumViewToPanel,
  getAlbum,
  getAlbumSlotLayerInfo,
  getSetSlotLayout,
  listAlbumSheets,
  listIdentities,
  saveAlbumSlotLayerInfo,
  type AlbumSheet,
  type LayerInfoView,
  type SlotRulesDocument,
} from "@/lib/api";
import { isPlace, relationToRule } from "@/lib/eventCategories";

function SlotsInner() {
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [doc, setDoc] = useState<SlotRulesDocument | null>(null);
  const [sheets, setSheets] = useState<AlbumSheet[]>([]);
  const [fileIndex, setFileIndex] = useState(0);
  const [slotName, setSlotName] = useState<string | null>(null);
  const [view, setView] = useState<LayerInfoView | undefined>(undefined);
  const [registered, setRegistered] = useState<Array<{ label: string; role?: string; relation?: string; object?: string }>>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) return;
    (async () => {
      try {
        const album = await getAlbum(Number(albumId));
        if (!album.template_set_id) {
          setError("Choose a template set in step 3 first.");
          return;
        }
        const [layout, albumSheets, idents] = await Promise.all([
          getSetSlotLayout(album.template_set_id),
          listAlbumSheets(Number(albumId)),
          listIdentities(Number(albumId)).catch(() => []),
        ]);
        setDoc(layout);
        setSheets([...albumSheets].sort((a, b) => a.order - b.order));
        setRegistered(idents.map((i) => (isPlace(i) ? { label: i.label, object: i.label.toLowerCase() } : { label: i.label, ...relationToRule(i.role_key) })));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load the slots");
      }
    })();
  }, [albumId]);

  const files = useMemo(() => (doc?.files || []).filter((f) => f.slots.length), [doc]);
  const file = files[fileIndex] || null;
  const albumSlot = useMemo(() => {
    if (!slotName) return null;
    const sheet = sheets[fileIndex];
    return sheet?.slots.find((s) => s.slot_id_in_layout === slotName) || null;
  }, [sheets, fileIndex, slotName]);

  useEffect(() => {
    setView(undefined);
    if (!albumId || !albumSlot) {
      const s = file?.slots.find((x) => x.slot_name === slotName);
      setView(s?.layer_info);
      return;
    }
    getAlbumSlotLayerInfo(Number(albumId), albumSlot.id)
      .then((v) => setView(albumViewToPanel(v)))
      .catch(() => setView(file?.slots.find((x) => x.slot_name === slotName)?.layer_info));
  }, [albumId, albumSlot, file, slotName]);

  const total = files.reduce((n, f) => n + f.slots.filter((s) => !s.visible?.hidden).length, 0);

  return (
    <FlowShell
      step="slots"
      albumId={albumId}
      headline="Configure slots"
      lede="Click a slot to set who goes in it and how many people. Leave it as is to keep the template value."
      meta={doc ? `${doc.name} · ${files.length} sheets · ${total} slots` : ""}
    >
      {error ? <div className="c-note warn" style={{ marginBottom: 16 }}>{error}</div> : null}
      {!doc ? (error ? null : <p className="c-muted">Loading…</p>) : (
        <>
          <div className="file-tabs" role="tablist">
            {files.map((f, i) => (
              <button key={f.file_id} type="button" className={i === fileIndex ? "on" : ""} onClick={() => { setFileIndex(i); setSlotName(null); }}>
                Sheet {i + 1}
              </button>
            ))}
          </div>
          {file ? (
            <div className="rules">
              <div>
                <SlotSheet
                  file={file}
                  image={<AuthThumb url={file.thumbnail_url} alt="" className="cover" />}
                  selected={slotName}
                  onSelect={(s) => setSlotName(s.slot_name)}
                />
              </div>
              <div className="rule-side">
                {slotName ? (
                  <SlotLayerInfoPanel
                    setId={doc.set_id}
                    fileId={file.file_id}
                    slotName={slotName}
                    view={view}
                    vocabulary={doc.layer_info_vocabulary}
                    registered={registered}
                    onSaved={(next) => setView(next)}
                    saver={async (body) => {
                      if (!albumSlot || !albumId) throw new Error("Choose the template set in step 3 first.");
                      return albumViewToPanel(await saveAlbumSlotLayerInfo(Number(albumId), albumSlot.id, body));
                    }}
                  />
                ) : (
                  <div className="c-card" data-testid="slot-pick-hint">
                    <p className="c-muted" style={{ margin: 0 }}>Select a slot on the sheet.</p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </>
      )}
    </FlowShell>
  );
}

export default function SlotsPage() {
  return (
    <Suspense fallback={null}>
      <SlotsInner />
    </Suspense>
  );
}
