"use client";

import { useEffect, useRef, useState } from "react";
import { signedSemitoneDelta } from "@/lib/transpose";

function fitScore(svg: SVGSVGElement, fitHeight = false) {
  const width = svg.viewBox.baseVal.width || svg.width.baseVal.value;
  const height = svg.viewBox.baseVal.height || svg.height.baseVal.value;
  if (width > 0 && height > 0) svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.style.display = "block";
  svg.style.width = "100%";
  svg.style.height = fitHeight ? "100%" : "auto";
}

export function ScoreView({ songId, sheetId, fromKey, toKey, pageIndex, onPageCountChange }: {
  songId: string;
  sheetId?: string;
  fromKey: string;
  toKey: string;
  pageIndex?: number;
  onPageCountChange?: (count: number) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const xmlRef = useRef<{ songId: string; xml: string } | null>(null);
  const [pending, setPending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const delta = signedSemitoneDelta(fromKey, toKey);
  const sourceId = sheetId ?? songId;
  const sourceUrl = sheetId ? `/api/sheets/${sheetId}` : `/api/scores/${songId}`;
  const paginated = pageIndex !== undefined;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let display: { clear: () => void } | null = null;
    setPending(true);
    setError(null);

    (async () => {
      let xml = xmlRef.current?.songId === sourceId ? xmlRef.current.xml : "";
      if (!xml) {
        const response = await fetch(sourceUrl);
        if (!response.ok) throw new Error("missing");
        xml = await response.text();
        if (cancelled) return;
        xmlRef.current = { songId: sourceId, xml };
      }
      if (cancelled) return;
      const { OpenSheetMusicDisplay, TransposeCalculator } = await import("opensheetmusicdisplay");
      if (cancelled) return;
      host.replaceChildren();
      const followXmlBreaks = xml.includes('new-system="yes"');
      const pageRatio = paginated ? Math.max(0.45, host.clientHeight / Math.max(1, host.clientWidth)) : 0;
      host.style.minWidth = followXmlBreaks ? "1400px" : "";
      const osmd = new OpenSheetMusicDisplay(host, {
        backend: "svg",
        drawTitle: true,
        drawPartNames: false,
        autoResize: !followXmlBreaks && !paginated,
        newSystemFromXML: followXmlBreaks,
        newPageFromXML: paginated,
      });
      if (followXmlBreaks) osmd.EngravingRules.StretchLastSystemLine = true;
      if (paginated) osmd.setCustomPageFormat(210, 210 * pageRatio);
      display = osmd;
      osmd.TransposeCalculator = new TransposeCalculator();
      await osmd.load(xml);
      if (cancelled) return;
      osmd.Sheet.Transpose = delta;
      osmd.render();
      if (paginated) {
        const pages = osmd.Drawer.Backends;
        for (const [index, backend] of pages.entries()) {
          const page = backend.getInnerElement();
          const svg = page.querySelector("svg");
          page.dataset.scorePage = String(index);
          page.style.width = "100%";
          page.style.height = "100%";
          page.hidden = index !== 0;
          if (svg) fitScore(svg, true);
        }
        host.style.minWidth = "";
        onPageCountChange?.(pages.length);
      } else if (followXmlBreaks) {
        const svg = host.querySelector("svg");
        if (svg) fitScore(svg);
        host.style.minWidth = "";
      }
      if (!cancelled) setPending(false);
    })().catch((cause: unknown) => {
      if (cancelled) return;
      console.error("Score preview failed", cause);
      setPending(false);
      setError("악보를 그리지 못했습니다.");
      onPageCountChange?.(0);
    });

    return () => {
      cancelled = true;
      display?.clear();
      host.replaceChildren();
    };
  }, [sourceId, sourceUrl, delta, paginated, onPageCountChange]);

  useEffect(() => {
    for (const page of hostRef.current?.querySelectorAll<HTMLElement>("[data-score-page]") ?? []) {
      page.hidden = Number(page.dataset.scorePage) !== pageIndex;
    }
  }, [pageIndex, pending]);

  return (
    <div className={paginated ? "relative h-full overflow-hidden bg-white" : "min-h-[50vh] overflow-x-hidden border border-line bg-white"}>
      {pending ? <p className="p-4 text-sm text-muted">악보를 그리는 중</p> : null}
      {error ? <p className="p-4 text-sm text-danger">{error}</p> : null}
      <div ref={hostRef} className={paginated ? "absolute inset-0" : "w-full"} />
    </div>
  );
}
