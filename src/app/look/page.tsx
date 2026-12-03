"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { getAlbum, updateAlbum, type StyleFamilyFilter } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

const LOOKS: Array<{ id: StyleFamilyFilter; title: string; copy: string; pictures: string[]; notes: string[] }> = [
  {
    id: "traditional",
    title: "Traditional",
    copy: "Posed family frames, ritual moments and symmetrical spreads.",
    pictures: ["/looks/traditional.jpg"],
    notes: ["Full-length portraits", "Ritual sequence in order", "Centred, formal layouts"],
  },
  {
    id: "candid",
    title: "Candid",
    copy: "Unposed emotion, hands, details and laughter between the rituals.",
    pictures: ["/looks/candid.jpg"],
    notes: ["Moments over poses", "Close details and hands", "Asymmetric, airy layouts"],
  },
  {
    id: "both",
    title: "Traditional + Candid",
    copy: "Both in one album. Gambits shows every catalog spread tagged for either look.",
    pictures: ["/looks/traditional.jpg", "/looks/candid.jpg"],
    notes: ["Formal frames for the families", "Candid pages between rituals", "The widest catalog"],
  },
];

function LookInner() {
  const router = useRouter();
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [look, setLook] = useState<StyleFamilyFilter>("both");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!albumId) return;
    getAlbum(Number(albumId))
      .then((album) => {
        const saved = String(album.style_family || "");
        if (saved === "traditional" || saved === "candid" || saved === "both") setLook(saved);
      })
      .catch(() => setError("The saved look could not be read. Choose one to continue."));
  }, [albumId]);

  async function next() {
    if (!albumId) throw new Error("Start an event first");
    await updateAlbum(Number(albumId), { style_family: look });
    router.push(hrefFor("gambits", albumId));
  }

  return (
    <FlowShell
      step="look"
      albumId={albumId}
      kicker="Step 03 · Look"
      headline="Choose the *look* of the album."
      lede="Three looks. The one you choose decides which catalog spreads Gambits shows you."
      onNext={next}
      nextDisabled={!albumId}
      meta={LOOKS.find((l) => l.id === look)?.title}
    >
      {!albumId ? <div className="state empty-state" style={{ marginBottom: 16 }}><b>No album is open</b><span>Choose an event first, then come back to pick its look.</span></div> : null}
      {error ? <p className="note state-error">{error}</p> : null}
      <div className="looks2" role="radiogroup" aria-label="Album look">
        {LOOKS.map((l, index) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={look === l.id}
            className={`look2 ${look === l.id ? "sel" : ""}`}
            onClick={() => { setLook(l.id); setError(""); }}
          >
            <div className={`look2-pic n${l.pictures.length}`}>
              {l.pictures.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" loading="lazy" decoding="async" />
              ))}
              <span className="look2-no">{String(index + 1).padStart(2, "0")}</span>
              {look === l.id ? <span className="look2-sel">Selected</span> : null}
            </div>
            <div className="look2-body">
              <h3>{l.title}</h3>
              <p>{l.copy}</p>
              <ul>{l.notes.map((note) => <li key={note}>{note}</li>)}</ul>
            </div>
          </button>
        ))}
      </div>
    </FlowShell>
  );
}

export default function LookPage() {
  return <Suspense fallback={<div className="page" />}><LookInner /></Suspense>;
}
