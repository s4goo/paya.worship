export type ChordChunk = {
  chord: string;
  text: string;
};

export function parseChartLine(line: string): ChordChunk[] {
  const pattern = /\[([^\]]*)\]/g;
  const chunks: ChordChunk[] = [];
  let lastIndex = 0;
  let active: ChordChunk | null = null;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line))) {
    const between = line.slice(lastIndex, match.index);
    if (active) {
      active.text += between;
      chunks.push(active);
    } else if (between) {
      chunks.push({ chord: "", text: between });
    }
    active = { chord: match[1] ?? "", text: "" };
    lastIndex = match.index + match[0].length;
  }

  const rest = line.slice(lastIndex);
  if (active) {
    active.text += rest;
    chunks.push(active);
  } else if (rest) {
    chunks.push({ chord: "", text: rest });
  }

  return chunks;
}

export function parseChart(body: string) {
  if (!body) return [];
  return body.split(/\r?\n/).map(parseChartLine);
}
