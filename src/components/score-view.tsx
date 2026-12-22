"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { InkSurface, type Markup } from "@/components/image-sheet-ink";
import { scorePages } from "@/components/score-layout";
import { loadScoreXml, peekScoreXml } from "@/components/sheet-cache";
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

export function ScoreView({ songId, sheetId, fromKey, toKey, markup, fitToScreen = false }: {
  markup?: Markup;
  songId: string;
  sheetId?: string;
  fromKey: string;
  toKey: string;
  fitToScreen?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const xmlRef = useRef<{ songId: string; xml: string } | null>(null);
  const [pending, setPending] = useState(true);
  const [pages, setPages] = useState<ReturnType<typeof scorePages>>([]);
  const showInk = Boolean(markup);
  const [error, setError] = useState<string | null>(null);
  const delta = signedSemitoneDelta(fromKey, toKey);
  const sourceId = sheetId ?? songId;
  const sourceUrl = sheetId ? `/api/sheets/${sheetId}` : `/api/scores/${songId}`;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let display: { destroy: () => void } | null = null;
    setPages([]);
    setPending(true);
    setError(null);

    (async () => {
      let xml = xmlRef.current?.songId === sourceId ? xmlRef.current.xml : peekScoreXml(sourceUrl) ?? "";
      if (!xml) {
        const loaded = await loadScoreXml(sourceUrl, "visible");
        if (!loaded) throw new Error("missing");
        xml = loaded;
        if (cancelled) return;
        xmlRef.current = { songId: sourceId, xml };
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
        autoResize: !followXmlBreaks && !fitToScreen,
        newSystemFromXML: followXmlBreaks,
        newSystemFromNewPageInXML: fitToScreen && followXmlBreaks,
      });
      if (followXmlBreaks) osmd.EngravingRules.StretchLastSystemLine = true;
      display = osmd;
      osmd.TransposeCalculator = new TransposeCalculator();
      await osmd.load(xml);
      if (cancelled) return;
      osmd.Sheet.Transpose = delta;
      if (showInk) osmd.OnRender = () => {
        if (!cancelled) setPages(scorePages(osmd));
      };
      osmd.render();
      if (fitToScreen || followXmlBreaks) {
        const svg = host.querySelector("svg");
        if (svg) fitScore(svg, fitToScreen);
        if (fitToScreen) {
          const page = osmd.Drawer.Backends[0]?.getInnerElement();
          if (page) {
            page.style.width = "100%";
            page.style.height = "100%";
          }
        }
        host.style.minWidth = "";
      }
      if (!cancelled) setPending(false);
    })().catch((cause: unknown) => {
      if (cancelled) return;
      console.error("Score preview failed", cause);
      setPending(false);
      setError("악보를 그리지 못했습니다.");
    });

    return () => {
      cancelled = true;
      display?.destroy();
      host.replaceChildren();
    };
  }, [sourceId, sourceUrl, delta, fitToScreen, showInk]);

  return (
    <div className={fitToScreen ? "relative h-full overflow-hidden bg-white" : "min-h-[50vh] overflow-x-hidden border border-line bg-white"}>
      {pending ? <p className="p-4 text-sm text-muted">악보를 그리는 중</p> : null}
      {error ? <p className="p-4 text-sm text-danger">{error}</p> : null}
      <div ref={hostRef} className={`${fitToScreen ? "absolute inset-0" : "w-full"} ${markup && markup.mode !== "view" ? "touch-none select-none" : ""}`}
        onPointerEnter={(event) => { if (event.pointerType === "pen") markup?.detectPen(); }} />
      {markup && pages.map(({ group, ...page }, index) => createPortal(
        <InkSurface {...page} fitToScreen={fitToScreen} {...markup} />, group, String(index),
      ))}
    </div>
  );
}
