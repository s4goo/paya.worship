"use client";

import { useEffect, useRef, useState } from "react";
import { signedSemitoneDelta } from "@/lib/transpose";

function fitScoreToWidth(host: HTMLDivElement) {
  const svg = host.querySelector("svg");
  if (!svg) return;
  const width = svg.viewBox.baseVal.width || svg.width.baseVal.value;
  const height = svg.viewBox.baseVal.height || svg.height.baseVal.value;
  if (width > 0 && height > 0) svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.style.display = "block";
  svg.style.width = "100%";
  svg.style.height = "auto";
  host.style.minWidth = "";
}

export function ScoreView({ songId, fromKey, toKey }: { songId: string; fromKey: string; toKey: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const xmlRef = useRef<{ songId: string; xml: string } | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const delta = signedSemitoneDelta(fromKey, toKey);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let display: { clear: () => void } | null = null;
    setPending(true);
    setError(null);

    (async () => {
      let xml = xmlRef.current?.songId === songId ? xmlRef.current.xml : "";
      if (!xml) {
        const response = await fetch(`/api/scores/${songId}`);
        if (!response.ok) throw new Error("missing");
        xml = await response.text();
        xmlRef.current = { songId, xml };
      }
      if (cancelled) return;
      const { OpenSheetMusicDisplay, TransposeCalculator } = await import("opensheetmusicdisplay");
      if (cancelled) return;
      host.replaceChildren();
      const followXmlBreaks = xml.includes('new-system="yes"');
      host.style.minWidth = followXmlBreaks ? "1400px" : "";
      const osmd = new OpenSheetMusicDisplay(host, {
        backend: "svg",
        drawTitle: true,
        drawPartNames: false,
        autoResize: !followXmlBreaks,
        newSystemFromXML: followXmlBreaks,
      });
      if (followXmlBreaks) osmd.EngravingRules.StretchLastSystemLine = false;
      display = osmd;
      osmd.TransposeCalculator = new TransposeCalculator();
      await osmd.load(xml);
      if (cancelled) return;
      osmd.Sheet.Transpose = delta;
      osmd.render();
      if (followXmlBreaks) fitScoreToWidth(host);
      if (!cancelled) setPending(false);
    })().catch(() => {
      if (cancelled) return;
      setPending(false);
      setError("악보를 그리지 못했습니다.");
    });

    return () => {
      cancelled = true;
      display?.clear();
      host.replaceChildren();
    };
  }, [songId, delta]);

  return (
    <div className="min-h-[50vh] overflow-x-hidden border border-line bg-white">
      {pending ? <p className="p-4 text-sm text-muted">악보를 그리는 중</p> : null}
      {error ? <p className="p-4 text-sm text-danger">{error}</p> : null}
      <div ref={hostRef} className="w-full" />
    </div>
  );
}
