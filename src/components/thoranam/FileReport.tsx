"use client";

import { useEffect, useState } from "react";
import { authedImageUrl, type TemplateFileReport } from "@/lib/api";

export function AuthThumb({ url, alt, className = "thumb" }: { url: string | null; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!url) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSrc(null);
      return;
    }
    let cancelled = false;
    let objectUrl = "";
    authedImageUrl(url)
      .then((next) => {
        if (cancelled) URL.revokeObjectURL(next);
        else {
          objectUrl = next;
          setSrc(next);
        }
      })
      .catch(() => { if (!cancelled) setSrc(null); });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);
  if (!src) return <div className={`${className} empty`} aria-hidden>{url ? "Loading" : "Preview not available"}</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={src} alt={alt} />;
}

export function FileReportList({
  files,
  onReplace,
}: {
  files: TemplateFileReport[];
  onReplace?: (fileId: number, file: File) => void;
}) {
  if (!files.length) return <div className="note">No files were reported for this set.</div>;
  return (
    <div className="report" data-testid="file-report">
      {files.map((file) => {
        const accepted = file.status === "accepted";
        return (
          <article key={`${file.id ?? "new"}-${file.filename}-${file.sort_order}`} className={`row ${accepted ? "accept" : "reject"}`} data-testid="file-row" data-status={file.status}>
            <AuthThumb url={file.thumbnail_url} alt="" />
            <div>
              <div className="chips">
                <span className={`chip ${accepted ? "ok" : "req"}`}>{accepted ? "Accepted" : "Rejected"}</span>
                <span className="chip">{file.slot_count} slots</span>
                {file.dpi ? <span className="chip">{file.dpi} dpi</span> : (file.problems || []).some((problem) => /dpi/i.test(problem)) ? <span className="chip req">Set it to 300 dpi</span> : null}
                {file.canvas_width && file.canvas_height ? <span className="chip mono">{file.canvas_width}×{file.canvas_height}</span> : null}
              </div>
              <h3 style={{ margin: "8px 0 4px", fontSize: 16 }}>{file.filename}</h3>
              {accepted ? <p className="muted" style={{ margin: 0 }}>Stored as a template in this set.</p> : (
                <div>
                  <p className="muted" style={{ margin: "0 0 6px" }}>Not stored as a valid template.</p>
                  {file.problems.length ? (
                    <ul className="problems">
                      {file.problems.map((problem) => <li key={problem}>{problem}</li>)}
                    </ul>
                  ) : <p className="muted">The file was rejected, and the report did not include a problem line.</p>}
                </div>
              )}
              {onReplace && file.id != null ? (
                <label className="btn" style={{ marginTop: 10, height: 36 }}>
                  Replace PSD
                  <input
                    type="file"
                    accept=".psd,application/octet-stream"
                    hidden
                    onChange={(e) => {
                      const next = e.target.files?.[0];
                      if (next) onReplace(file.id as number, next);
                      e.target.value = "";
                    }}
                  />
                </label>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
