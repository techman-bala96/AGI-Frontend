"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  listIdentities,
  createIdentity,
  updateIdentity,
  getIdentitySampleUploadUrl,
  finalizeIdentityFromSamples,
  getAlbum,
  getEventTypes,
  listRolePacks,
  getRolePackByEvent,
  getAlbumRolePacks,
  setAlbumRolePacks as apiSetAlbumRolePacks,
  addCustomRoleToPack,
  syncSlotRules,
  type Identity,
  type RolePackApi,
} from "@/lib/api";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { IdentityChip } from "@/components/faces/IdentityChip";
import { PrimaryButton, PrimaryLink, SecondaryButton } from "@/components/ui/PrimaryButton";
import {
  ROLE_PACKS,
  formatIdentityLabel,
  mergeApiPacks,
  resolveRolePack,
  rolesByGroup,
  type RolePack,
} from "@/lib/role-packs";
import { getEventCopy } from "@/lib/event-copy";
import {
  createCenterCropDataUrl,
  loadIdentityStore,
  upsertIdentityMeta,
  type IdentityMeta,
} from "@/lib/identity-store";
import { FLAGS } from "@/lib/flags";

function identityToMeta(ident: Identity): IdentityMeta {
  const crops = (ident.crop_previews || [])
    .map((c, i) => ({
      id: c.key || `api-${ident.id}-${i}`,
      src: c.preview_url || c.src || "",
      sourceKey: c.key,
      isPrimary: c.is_primary ?? i === 0,
    }))
    .filter((c) => !!c.src);
  return {
    identityId: ident.id,
    displayName: ident.label.split("·")[0]?.trim() || ident.label,
    roleId: ident.role_key || "unassigned",
    roleLabel: ident.role_key?.replace(/_/g, " ") || "Unassigned",
    group: ident.group_key || undefined,
    side: ident.side || undefined,
    relatedToId: ident.related_to_id ?? null,
    crops,
    sampleKeys: [],
  };
}

function FaceRegistrationPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const albumId = searchParams.get("albumId");

  const [identities, setIdentities] = useState<Identity[]>([]);
  const [metaById, setMetaById] = useState<Record<number, IdentityMeta>>({});
  const [pack, setPack] = useState<RolePack>(ROLE_PACKS[0]!);
  const [allApiPacks, setAllApiPacks] = useState<RolePackApi[]>([]);
  const [activePackIds, setActivePackIds] = useState<string[]>(["wedding"]);
  const [eventSlug, setEventSlug] = useState("wedding");
  const [usingApiPacks, setUsingApiPacks] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [roleId, setRoleId] = useState("");
  const [customRoleLabel, setCustomRoleLabel] = useState("");
  const [group, setGroup] = useState("");
  const [side, setSide] = useState("");
  const [relatedToId, setRelatedToId] = useState<number | "">("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [emptyHint, setEmptyHint] = useState(false);
  const [apiNote, setApiNote] = useState("");

  const copy = getEventCopy(pack.id.split("+")[0] || pack.id);
  const grouped = useMemo(() => rolesByGroup(pack), [pack]);
  const packCatalog = usingApiPacks
    ? allApiPacks.map((p) => ({ id: p.slug, label: p.name }))
    : ROLE_PACKS.map((p) => ({ id: p.id, label: p.label }));

  useEffect(() => {
    if (!albumId) {
      router.replace("/config");
      return;
    }
    void bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [albumId]);

  async function bootstrap() {
    if (!albumId) return;
    setLoading(true);
    setError("");
    setApiNote("");
    try {
      const store = loadIdentityStore(albumId);
      let slug = store.eventSlug || "wedding";
      try {
        const album = await getAlbum(Number(albumId));
        const types = await getEventTypes().catch(() => []);
        const et =
          album.event_type ||
          types.find((t) => t.id === album.event_type_id);
        if (et) {
          slug =
            et.default_role_pack_slug ||
            et.slug ||
            et.name ||
            slug;
        }
      } catch {
        /* keep */
      }
      setEventSlug(slug);

      let resolved: RolePack = resolveRolePack(slug);
      let packIds = [resolved.id];
      let apiOk = false;

      if (FLAGS.PREFER_API_ROLE_PACKS) {
        try {
          const listed = await listRolePacks();
          setAllApiPacks(listed);
          let albumPacks = await getAlbumRolePacks(Number(albumId)).catch(() => [] as RolePackApi[]);
          if (!albumPacks.length) {
            const byEvent = await getRolePackByEvent(slug);
            if (byEvent) {
              albumPacks = await apiSetAlbumRolePacks(Number(albumId), [byEvent.slug], byEvent.slug);
            } else if (listed.length) {
              const guess =
                listed.find((p) => p.slug === slug) ||
                listed.find((p) => slug.toLowerCase().includes(p.slug)) ||
                listed[0]!;
              albumPacks = await apiSetAlbumRolePacks(Number(albumId), [guess.slug], guess.slug);
            }
          }
          if (albumPacks.length) {
            resolved = mergeApiPacks(albumPacks);
            packIds = albumPacks.map((p) => p.slug);
            apiOk = true;
            setUsingApiPacks(true);
          }
        } catch {
          setApiNote("Role-pack API unavailable — using seeded packs until Backend PR #3 is deployed.");
          setUsingApiPacks(false);
        }
      }

      setActivePackIds(packIds);
      setPack(resolved);
      if (!roleId && resolved.roles[0]) setRoleId(resolved.roles[0].id);

      const list = await listIdentities(Number(albumId));
      setIdentities(list);
      setEmptyHint(list.length === 0);

      const nextMeta: Record<number, IdentityMeta> = { ...store.byId };
      for (const ident of list) {
        const fromApi = identityToMeta(ident);
        const local = store.byId[ident.id];
        // Prefer API crop_previews; keep local crops if API empty
        nextMeta[ident.id] = {
          ...fromApi,
          roleLabel:
            resolved.roles.find((r) => r.id === (ident.role_key || fromApi.roleId))?.label ||
            fromApi.roleLabel,
          crops: fromApi.crops.length ? fromApi.crops : local?.crops || [],
          sampleKeys: local?.sampleKeys || [],
        };
        if (FLAGS.USE_LOCAL_IDENTITY_META) {
          upsertIdentityMeta(albumId, nextMeta[ident.id]!, {
            eventSlug: slug,
            activePackIds: packIds,
          });
        }
      }
      setMetaById(nextMeta);
      if (!apiOk && !FLAGS.PREFER_API_ROLE_PACKS) {
        /* local only */
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load identities");
    } finally {
      setLoading(false);
    }
  }

  async function applyPackSelection(ids: string[]) {
    if (!albumId || !ids.length) return;
    setActivePackIds(ids);
    if (usingApiPacks) {
      try {
        const packs = await apiSetAlbumRolePacks(Number(albumId), ids, ids[0]);
        setPack(mergeApiPacks(packs));
        setRoleId(packs[0]?.roles[0]?.key || "");
        return;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to attach role packs");
      }
    }
    const resolved = resolveRolePack(eventSlug, ids);
    setPack(resolved);
    if (!resolved.roles.some((r) => r.id === roleId)) {
      setRoleId(resolved.roles[0]?.id || "");
    }
  }

  async function handleAddIdentity(e: React.FormEvent) {
    e.preventDefault();
    if (!albumId) return;
    let role = pack.roles.find((r) => r.id === roleId);
    if (customRoleLabel.trim()) {
      const key = customRoleLabel
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "");
      role = { id: key || `custom_${Date.now()}`, label: customRoleLabel.trim(), group: "Custom" };
      if (usingApiPacks) {
        try {
          const primary = activePackIds[0] || pack.id.split("+")[0]!;
          const created = await addCustomRoleToPack(primary, {
            key: role.id,
            label: role.label,
            group_key: "Custom",
            album_id: Number(albumId),
          });
          role = {
            id: created.key,
            label: created.label,
            group: created.group_key || "Custom",
            apiRoleId: created.id,
          };
          setPack((p) => ({ ...p, roles: [...p.roles, role!] }));
        } catch (err) {
          setError(err instanceof Error ? err.message : "Custom role API failed");
          return;
        }
      }
    }
    if (!role) {
      setError("Pick a role from this event pack or enter a custom role.");
      return;
    }
    const name = displayName.trim() || role.label;
    setError("");
    setSaving(true);
    try {
      const label = formatIdentityLabel(name, role.label);
      const created = await createIdentity(Number(albumId), label, {
        role_key: role.id,
        role_pack_role_id: role.apiRoleId,
        group_key: group || role.group,
        side: side || undefined,
        related_to_id: relatedToId === "" ? undefined : Number(relatedToId),
      });
      const meta: IdentityMeta = {
        identityId: created.id,
        displayName: name,
        roleId: role.id,
        roleLabel: role.label,
        group: group || role.group,
        side: side || undefined,
        relatedToId: relatedToId === "" ? null : Number(relatedToId),
        relatedToLabel: relatedToId !== "" ? metaById[Number(relatedToId)]?.displayName : undefined,
        customRole: !!customRoleLabel.trim(),
        crops: [],
        sampleKeys: [],
      };
      if (FLAGS.USE_LOCAL_IDENTITY_META) {
        upsertIdentityMeta(albumId, meta, { eventSlug, activePackIds });
      }
      setMetaById((m) => ({ ...m, [created.id]: meta }));
      setIdentities((prev) => [...prev, created]);
      setDisplayName("");
      setCustomRoleLabel("");
      setGroup("");
      setSide("");
      setRelatedToId("");
      setEmptyHint(false);
      if (FLAGS.SYNC_SLOT_RULES) {
        await syncSlotRules(Number(albumId)).catch(() => undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileSelect(identityId: number, files: FileList | null) {
    if (!albumId || !files?.length) return;
    setError("");
    setUploadingId(identityId);
    const keys: string[] = [];
    const newCrops: IdentityMeta["crops"] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        const { upload_url, key } = await getIdentitySampleUploadUrl(
          Number(albumId),
          identityId,
          file.name
        );
        await fetch(upload_url, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type || "image/jpeg" },
        });
        keys.push(key);
        if (FLAGS.CLIENT_FACE_CROPS) {
          const cropSrc = await createCenterCropDataUrl(file);
          newCrops.push({
            id: `${identityId}-${key}-${i}`,
            src: cropSrc,
            sourceKey: key,
            isPrimary: i === 0 && !(metaById[identityId]?.crops.length),
          });
        }
      }
      const prev = metaById[identityId];
      const base: IdentityMeta = prev || identityToMeta(identities.find((x) => x.id === identityId)!);
      const merged: IdentityMeta = {
        ...base,
        sampleKeys: [...base.sampleKeys, ...keys],
        crops: [...base.crops, ...newCrops].map((c, idx) => ({
          ...c,
          isPrimary: idx === 0,
        })),
      };
      if (FLAGS.USE_LOCAL_IDENTITY_META) upsertIdentityMeta(albumId, merged);

      // Persist crop_previews to Backend PR #3 identity schema
      try {
        const updated = await updateIdentity(Number(albumId), identityId, {
          crop_previews: merged.crops.map((c) => ({
            key: c.sourceKey,
            preview_url: c.src.startsWith("http") ? c.src : undefined,
            src: c.src,
            is_primary: !!c.isPrimary,
          })),
        });
        setIdentities((list) => list.map((x) => (x.id === identityId ? updated : x)));
      } catch {
        /* API may not be on PR #3 yet — local crops still show */
      }

      setMetaById((m) => ({ ...m, [identityId]: merged }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingId(null);
    }
  }

  async function handleFinalize(identityId: number) {
    if (!albumId) return;
    const keys = metaById[identityId]?.sampleKeys;
    if (!keys?.length) {
      setError("Upload at least one sample photo first.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await finalizeIdentityFromSamples(Number(albumId), identityId, keys);
      const list = await listIdentities(Number(albumId));
      setIdentities(list);
      if (FLAGS.SYNC_SLOT_RULES) {
        await syncSlotRules(Number(albumId)).catch(() => undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Finalize failed");
    } finally {
      setSaving(false);
    }
  }

  function setPrimaryCrop(identityId: number, cropId: string) {
    if (!albumId) return;
    const prev = metaById[identityId];
    if (!prev) return;
    const next = {
      ...prev,
      crops: prev.crops.map((c) => ({ ...c, isPrimary: c.id === cropId })),
    };
    if (FLAGS.USE_LOCAL_IDENTITY_META) upsertIdentityMeta(albumId, next);
    setMetaById((m) => ({ ...m, [identityId]: next }));
    void updateIdentity(Number(albumId), identityId, {
      crop_previews: next.crops.map((c) => ({
        key: c.sourceKey,
        preview_url: c.src.startsWith("http") ? c.src : undefined,
        src: c.src,
        is_primary: !!c.isPrimary,
      })),
    }).catch(() => undefined);
  }

  async function goNext() {
    if (!albumId) return;
    if (FLAGS.SYNC_SLOT_RULES) {
      try {
        await syncSlotRules(Number(albumId));
      } catch {
        /* non-blocking if API not ready */
      }
    }
    router.push(`/slots?albumId=${albumId}`);
  }

  if (!albumId) return null;
  if (loading) {
    return (
      <PageContainer
        title="Face registry"
        backHref={`/background?albumId=${albumId}`}
        albumId={albumId}
        step="faces"
      >
        <p className="text-slate-600 loading-pulse">Loading face registry…</p>
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title={copy.facesTitle}
      subtitle={copy.facesSubtitle}
      backHref={`/background?albumId=${albumId}`}
      albumId={albumId}
      step="faces"
      wide
    >
      {error && (
        <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-red-700 dark:bg-red-900/30 dark:text-red-300">
          {error}
        </div>
      )}
      {apiNote && (
        <div className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          {apiNote}
        </div>
      )}

      <Card className="mb-6">
        <h2 className="font-heading text-lg font-semibold">Event role packs</h2>
        <p className="mt-1 text-sm text-slate-500">
          {usingApiPacks
            ? `Loaded from Backend /role-packs (event: ${eventSlug}). Attach multiple packs for multi-day albums.`
            : `Seeded packs for ${eventSlug}. Wire Backend PR #3 for live packs.`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {packCatalog.map((p) => {
            const on = activePackIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const next = on
                    ? activePackIds.filter((id) => id !== p.id)
                    : [...activePackIds, p.id];
                  void applyPackSelection(next.length ? next : [p.id]);
                }}
                className={`min-h-10 rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                  on
                    ? "border-teal-500 bg-teal-600 text-white"
                    : "border-slate-200 bg-white dark:border-slate-600 dark:bg-slate-800"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="mb-6">
        <h2 className="font-heading text-lg font-semibold">Add person</h2>
        <p className="mt-1 text-sm text-slate-500">
          Saves <code className="text-xs">role_key</code> on the identity for slot-brief matching.
        </p>
        <form onSubmit={handleAddIdentity} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Display name</span>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Priya"
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Role from pack</span>
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
            >
              {Object.entries(grouped).map(([g, roles]) => (
                <optgroup key={g} label={g}>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">Custom role</span>
            <input
              value={customRoleLabel}
              onChange={(e) => setCustomRoleLabel(e.target.value)}
              placeholder="Studio-specific role"
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-500">
              {pack.hasSides ? "Side / group" : "Group"}
            </span>
            <select
              value={pack.hasSides ? side : group}
              onChange={(e) =>
                pack.hasSides ? setSide(e.target.value) : setGroup(e.target.value)
              }
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
            >
              <option value="">Default from role</option>
              {pack.groupKinds.map((k) => (
                <option key={k} value={k}>
                  {k.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-slate-500">Related to</span>
            <select
              value={relatedToId}
              onChange={(e) =>
                setRelatedToId(e.target.value ? Number(e.target.value) : "")
              }
              className="min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-600 dark:bg-slate-800"
            >
              <option value="">No relationship edge</option>
              {identities.map((i) => (
                <option key={i.id} value={i.id}>
                  {metaById[i.id]?.displayName || i.label}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? "Adding…" : "Add to registry"}
            </PrimaryButton>
          </div>
        </form>
      </Card>

      {emptyHint && (
        <Card className="mb-6 border-dashed border-teal-300 bg-teal-50/50 dark:bg-teal-950/20">
          <p className="text-slate-700 dark:text-slate-200">{copy.emptyFaces}</p>
        </Card>
      )}

      <div className="space-y-4">
        {identities.map((ident) => {
          const meta = metaById[ident.id] || identityToMeta(ident);
          const crops = meta.crops || [];
          return (
            <Card key={ident.id}>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <IdentityChip meta={meta} labelFallback={ident.label} />
                    {ident.role_key && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        role_key: {ident.role_key}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        ident.has_centroid
                          ? "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
                      }`}
                    >
                      {ident.has_centroid
                        ? "Ready for matching"
                        : crops.length
                          ? "Samples uploaded — finalize"
                          : "Needs face samples"}
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Face crops
                    </p>
                    {crops.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500 dark:border-slate-600 dark:bg-slate-900/40">
                        No crops yet. Upload reference photos — crops persist to{" "}
                        <code className="text-xs">crop_previews</code>.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        {crops.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setPrimaryCrop(ident.id, c.id)}
                            className={`relative h-20 w-20 overflow-hidden rounded-xl ring-2 transition hover:scale-[1.03] ${
                              c.isPrimary ? "ring-teal-500" : "ring-transparent"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={c.src} alt="" className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 lg:w-56 lg:flex-col">
                  <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-medium transition hover:border-teal-400 dark:border-slate-600">
                    {uploadingId === ident.id ? "Uploading…" : "Upload samples"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handleFileSelect(ident.id, e.target.files)}
                    />
                  </label>
                  {(meta.sampleKeys.length ?? 0) > 0 && !ident.has_centroid && (
                    <PrimaryButton
                      onClick={() => handleFinalize(ident.id)}
                      disabled={saving}
                      className="!w-full"
                    >
                      Finalize (detect faces)
                    </PrimaryButton>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-8 flex flex-col gap-3 border-t border-slate-200 pt-6 dark:border-slate-700 sm:flex-row">
        <PrimaryButton onClick={goNext}>Next: slot briefing</PrimaryButton>
        <SecondaryButton onClick={() => router.push(`/background?albumId=${albumId}`)}>
          Back
        </SecondaryButton>
        <PrimaryLink href={`/slots?albumId=${albumId}`} className="sm:hidden">
          Skip sync → slots
        </PrimaryLink>
      </div>
    </PageContainer>
  );
}

export default function FaceRegistrationPage() {
  return (
    <Suspense
      fallback={
        <PageContainer title="Face registry">
          <p className="text-slate-600">Loading…</p>
        </PageContainer>
      }
    >
      <FaceRegistrationPageContent />
    </Suspense>
  );
}
