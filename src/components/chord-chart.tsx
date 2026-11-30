import { parseChart } from "@/lib/chart";

export function ChordChart({ body, size = "md" }: { body: string; size?: "md" | "lg" }) {
  const lines = parseChart(body);
  const empty = lines.length === 0 || lines.every((line) => line.length === 0);
  if (empty) {
    return <p className="text-sm text-muted">가사가 없습니다.</p>;
  }

  const lyricSize = size === "lg" ? "text-[clamp(1.45rem,3.2vw,2.3rem)] leading-snug" : "text-base leading-relaxed";
  const chordSize = size === "lg" ? "mb-1 text-sm" : "mb-1 text-[0.72rem]";

  return (
    <div className="space-y-4 overflow-x-auto">
      {lines.map((line, lineIndex) => (
        <p key={lineIndex} className="min-h-8">
          {line.length === 0
            ? "\u00a0"
            : line.map((chunk, chunkIndex) => (
                <span
                  key={chunkIndex}
                  className="inline-flex flex-col align-top"
                  style={chunk.chord ? { minWidth: `${chunk.chord.length + 1}ch` } : undefined}
                >
                  <span className={`${chordSize} font-semibold leading-none text-chord`}>{chunk.chord || "\u00a0"}</span>
                  <span className={`${lyricSize} whitespace-pre`}>{chunk.text || "\u00a0"}</span>
                </span>
              ))}
        </p>
      ))}
    </div>
  );
}
