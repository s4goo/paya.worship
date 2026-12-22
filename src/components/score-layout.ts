import type { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { scoreLayout, type Measure } from "@/lib/score-ink";

// OSMD replaces the page SVGs on every reflow. Mount a fresh group in each
// drawing so CSS fitting, zoom and fullscreen letterboxing also apply to ink.
export function scorePages(display: OpenSheetMusicDisplay) {
  const unit = display.Drawer.calculatePixelDistance(1);
  const pages = new Map<SVGSVGElement, Measure[]>();
  display.GraphicSheet.MeasureList.forEach((row, index) => row.forEach((measure, staff) => {
    const svg = measure?.getSVGGElement()?.ownerSVGElement;
    if (!svg) return;
    const box = measure.PositionAndShape;
    const width = box.BorderRight * unit;
    if (!(width > 0)) return;
    const id = `${index}:${staff}`;
    const targets: Measure["targets"] = [];
    measure.staffEntries.forEach((entry, beat) => {
      entry.graphicalChordContainers?.forEach((chord, i) => {
        const label = chord.GraphicalLabel.PositionAndShape;
        const x = (label.AbsolutePosition.x + label.BorderLeft) * unit;
        const y = (label.AbsolutePosition.y + (label.BorderTop + label.BorderBottom) / 2) * unit;
        const width = Math.max(unit, (label.BorderRight - label.BorderLeft) * unit);
        targets.push({ kind: "chord", id: `${id}:${beat}:c${i}`, x, y, width });
      });
      entry.graphicalVoiceEntries.forEach((voice, v) => voice.notes.forEach((note, n) => {
        if (note.sourceNote.isRest() || !note.isVisible()) return;
        const pos = note.PositionAndShape.AbsolutePosition;
        targets.push({ kind: "note", id: `${id}:${beat}:n${v}:${n}`, x: (pos.x - 0.65) * unit, y: pos.y * unit, width: 1.3 * unit });
      }));
    });
    const measures = pages.get(svg) ?? [];
    measures.push({
      id, staff, targets, width, system: measure.ParentStaffLine.ParentMusicSystem.Id,
      x: box.AbsolutePosition.x * unit,
      y: (box.AbsolutePosition.y + measure.ParentStaffLine.StaffHeight / 2) * unit,
    });
    pages.set(svg, measures);
  }));
  return Array.from(pages, ([svg, measures]) => {
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    svg.appendChild(group);
    const width = svg.viewBox.baseVal.width || svg.width.baseVal.value;
    const height = svg.viewBox.baseVal.height || svg.height.baseVal.value;
    return { group, width, height, layout: scoreLayout(unit, measures) };
  });
}
