"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FlowShell } from "@/components/thoranam/FlowShell";
import { updateAlbum, type StyleFamilyFilter } from "@/lib/api";
import { hrefFor } from "@/lib/flow";

const LOOKS: Array<{ id: StyleFamilyFilter; title: string; copy: string }> = [
  { id: "traditional", title: "Traditional", copy: "Posed family frames, ritual moments, symmetrical spreads." },
  { id: "candid", title: "Candid", copy: "Unposed emotion, hands, details, laughter between rituals." },
  { id: "both", title: "Traditional + Candid", copy: "Both in one album. Gambits shows every catalog pack tagged for either look." },
];

function LookInner() {
  const router = useRouter();
  const params = useSearchParams();
  const albumId = params.get("albumId");
  const [look, setLook] = useState<StyleFamilyFilter>("both");
  const [error, setError] = useState("");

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
      lede="Three looks only. They decide which catalog packs show up in Gambits."
      onNext={next}
      nextDisabled={!albumId}
      meta={LOOKS.find((l) => l.id === look)?.title}
    >
      {!albumId ? <div className="note">Open an event before choosing a look.</div> : null}
      {error ? <p className="note">{error}</p> : null}
      <div className="looks">
        {LOOKS.map((l) => (
          <button key={l.id} type="button" className={`card look tilt rv ${look === l.id ? "sel" : ""}`} onClick={() => { setLook(l.id); setError(""); }}>
            {look === l.id ? <span className="tag" style={{ zIndex: 2, background: "var(--turmeric)", color: "#1a0f08", border: 0 }}>Selected</span> : null}
            <div className="body">
              <h3>{l.title}</h3>
              <p className="muted" style={{ margin: 0 }}>{l.copy}</p>
            </div>
          </button>
        ))}
      </div>
    </FlowShell>
  );
}

export default function LookPage() {
  return <Suspense fallback={<div className="page">Loading…</div>}><LookInner /></Suspense>;
}
