import type { SectionType } from "@/lib/sections";

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; message: string };

export type Section = {
  id: string;
  songId: string;
  type: SectionType;
  label: string;
  body: string;
  sortOrder: number;
};

export type SectionDraft = {
  id: string;
  type: SectionType;
  label: string;
  body: string;
};

export type Sheet = {
  id: string;
  songId: string;
  originalName: string;
  mime: string;
  label: string;
  sheetKey: string;
  createdAt: number;
};

export type SongDetail = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  chartKey: string;
  tempo: number | null;
  timeSignature: string;
  memo: string;
  flow: string[];
  createdAt: number;
  updatedAt: number;
  sections: Section[];
  sheets: Sheet[];
};

export type SongDraft = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  chartKey: string;
  tempo: number | null;
  timeSignature: string;
  memo: string;
  sections: SectionDraft[];
  flow: string[];
};

export type SongSummary = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  chartKey: string;
  sectionCount: number;
  sheetCount: number;
  updatedAt: number;
};

export type SongOption = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  chartKey: string;
};

export type SetlistItem = {
  id: string;
  songId: string;
  sortOrder: number;
  performanceKey: string;
  flow: string[];
  notes: string;
  songTitle: string;
  artist: string;
  originalKey: string;
  chartKey: string;
  songFlow: string[];
  sections: Section[];
  sheets: Sheet[];
};

export type SetlistDetail = {
  id: string;
  title: string;
  serviceDate: string;
  serviceLabel: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
  items: SetlistItem[];
};

export type SetlistItemPreview = {
  title: string;
  performanceKey: string;
};

export type SetlistSummary = {
  id: string;
  title: string;
  serviceDate: string;
  serviceLabel: string;
  notes: string;
  updatedAt: number;
  items: SetlistItemPreview[];
};

export type SetlistMeta = {
  id: string;
  title: string;
  serviceDate: string;
  serviceLabel: string;
  notes: string;
};

export type HomeBoard = {
  today: string;
  songCount: number;
  setlistCount: number;
  todaySetlists: SetlistSummary[];
  nextSetlists: SetlistSummary[];
  recentSetlists: SetlistSummary[];
};
