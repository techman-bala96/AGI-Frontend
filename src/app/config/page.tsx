"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getEventTypes, createAlbum, getAlbum, updateAlbum } from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";

const EVENT_OPTIONS = [
  "Wedding",
  "Reception",
  "Engagement",
  "Baby Shower",
  "Valaikappu",
  "Maternity",
  "Birthday",
  "Retirement",
  "Corporate Event",
  "Anniversary",
  "Housewarming",
  "Annaprasanam",
  "Upanayanam",
  "Puberty Ceremony",
  "Ear Piercing",
  "Naming Ceremony",
  "Others",
];

const ORIENTATIONS = [
  { value: "LANDSCAPE", label: "Landscape" },
  { value: "PORTRAIT", label: "Portrait" },
] as const;

const BIT_DEPTH_OPTIONS = [
  { value: 8, label: "8-bit (Standard output)" },
  { value: 16, label: "16-bit (Professional print)" },
  { value: 32, label: "32-bit (Experimental)" },
];

/** Standard album sizes (inches), grouped by orientation. */
const ALBUM_SIZE_GROUPS: { group: string; options: { value: string; label: string }[] }[] = [
  {
    group: "Portrait (Vertical)",
    options: [
      { value: "5x7", label: "5×7 in (Small/Medium)" },
      { value: "8x10", label: "8×10 in (Small/Medium)" },
      { value: "8x11", label: "8×11 in (Small/Medium)" },
      { value: "8x12", label: "8×12 in (Small/Medium)" },
      { value: "11x14", label: "11×14 in (Large)" },
      { value: "12x15", label: "12×15 in (Large)" },
    ],
  },
  {
    group: "Landscape (Horizontal)",
    options: [
      { value: "7x5", label: "7×5 in (Small/Medium)" },
      { value: "8.5x11", label: "8.5×11 in (Small/Medium)" },
      { value: "10x8", label: "10×8 in (Small/Medium)" },
      { value: "11x8", label: "11×8 in (Large)" },
      { value: "12x9", label: "12×9 in (Large)" },
      { value: "14x11", label: "14×11 in (Large)" },
      { value: "16x12", label: "16×12 in (Large)" },
    ],
  },
  {
    group: "Square",
    options: [
      { value: "8x8", label: "8×8 in" },
      { value: "10x10", label: "10×10 in" },
      { value: "12x12", label: "12×12 in" },
    ],
  },
];

const DEFAULT_ALBUM_SIZE = "8x10";

export default function ConfigPage() {
  const router = useRouter();
  const [eventTypes, setEventTypes] = useState<Array<{ id: number; name: string }>>([]);
  const [eventTypeId, setEventTypeId] = useState<number>(1);
  const [orientation, setOrientation] = useState<"LANDSCAPE" | "PORTRAIT">("LANDSCAPE");
  const [bitDepth, setBitDepth] = useState(16);
  const [sheetCount, setSheetCount] = useState(20);
  const [albumSize, setAlbumSize] = useState(DEFAULT_ALBUM_SIZE);
  const [title, setTitle] = useState("Untitled Album");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [editId, setEditId] = useState<number | null>(null);

  useEffect(() => {
    const p = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    const id = p.get("albumId");
    if (id) setEditId(parseInt(id, 10));
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const list = await getEventTypes();
        setEventTypes(list);
        if (list.length && !eventTypeId) setEventTypeId(list[0].id);
      } catch {
        setEventTypes([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!editId) return;
    (async () => {
      try {
        const album = await getAlbum(editId);
        if (album.event_type_id != null) setEventTypeId(album.event_type_id);
        if (album.orientation) setOrientation(album.orientation as "LANDSCAPE" | "PORTRAIT");
        if (album.bit_depth != null) setBitDepth(album.bit_depth);
        if (album.sheet_count != null) setSheetCount(album.sheet_count);
        setAlbumSize(album.album_size || DEFAULT_ALBUM_SIZE);
        setTitle(album.title || "Untitled Album");
      } catch {
        setError("Failed to load album");
      }
    })();
  }, [editId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (editId) {
        await updateAlbum(editId, { title, sheet_count: sheetCount, album_size: albumSize || undefined });
        router.push(`/templates?albumId=${editId}`);
      } else {
        const eventId = eventTypes.length ? eventTypeId : 1;
        const res = await createAlbum({
          title,
          event_type_id: eventId,
          orientation,
          bit_depth: bitDepth,
          sheet_count: sheetCount,
          album_size: albumSize || undefined,
        });
        router.push(`/templates?albumId=${res.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !editId) {
    return (
      <PageContainer title="Event & Album Configuration" step="config" albumId={editId}>
        <p className="text-slate-600 loading-pulse">Loading…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Event & Album Configuration"
      subtitle={editId ? "Edit existing album" : "Set event, size, and sheet count — role packs follow the event type you pick"}
      backHref="/dashboard"
      step="config"
      albumId={editId}
    >
      <Card>
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-900/30 dark:text-red-300">
              {error}
            </p>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Album title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              placeholder="My Wedding Album"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Event type
            </label>
            <select
              value={eventTypeId}
              onChange={(e) => setEventTypeId(Number(e.target.value))}
              className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              {eventTypes.length
                ? eventTypes.map((et) => (
                    <option key={et.id} value={et.id}>
                      {et.name}
                    </option>
                  ))
                : EVENT_OPTIONS.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {name}
                    </option>
                  ))}
            </select>
          </div>
          <div>
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Album orientation
            </span>
            <div className="mt-2 flex flex-wrap gap-4">
              {ORIENTATIONS.map((o) => (
                <label key={o.value} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="orientation"
                    value={o.value}
                    checked={orientation === o.value}
                    onChange={() => setOrientation(o.value)}
                    className="h-4 w-4 border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span>{o.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Album size
            </label>
            <select
              value={albumSize}
              onChange={(e) => setAlbumSize(e.target.value)}
              className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              {ALBUM_SIZE_GROUPS.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">
              Standard print size in inches (width×height)
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Bit depth
            </label>
            <select
              value={bitDepth}
              onChange={(e) => setBitDepth(Number(e.target.value))}
              className="mt-1.5 w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            >
              {BIT_DEPTH_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Sheet count
            </label>
            <input
              type="number"
              min={1}
              max={200}
              value={sheetCount}
              onChange={(e) => setSheetCount(Number(e.target.value) || 1)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
            <p className="mt-1 text-xs text-slate-500">
              Must match your template&apos;s supported range
            </p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-teal-600 px-6 py-3 font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving…" : "Next"}
            </button>
            <Link
              href="/dashboard"
              className="cursor-pointer rounded-xl border border-slate-300 px-6 py-3 font-medium text-slate-700 dark:border-slate-600 dark:text-slate-300"
            >
              Cancel
            </Link>
          </div>
        </form>
      </Card>
    </PageContainer>
  );
}
