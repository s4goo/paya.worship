import type { Part } from "@/lib/parts";
import type { SetlistAssignments } from "@/lib/setlist-assignments";

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; message: string };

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
  youtubeUrl: string;
  memo: string;
  flow: Part[];
  createdAt: number;
  updatedAt: number;
  fixed: boolean;
  categories: Record<string, string>;
  hasScore: boolean;
  sheets: Sheet[];
};

export type SongDraft = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  youtubeUrl: string;
  memo: string;
  categories: Record<string, string>;
};

export type SongSummary = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  partCount: number;
  updatedAt: number;
  fixed: boolean;
  categories: Record<string, string>;
};

export type SongOption = {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
};

export type SetlistItem = {
  id: string;
  songId: string;
  sortOrder: number;
  performanceKey: string;
  selectedSheetId: string | null;
  flow: Part[];
  notes: string;
  songTitle: string;
  artist: string;
  originalKey: string;
  youtubeUrl: string;
  songFlow: Part[];
  hasScore: boolean;
  sheets: Sheet[];
};

export type SetlistDetail = {
  id: string;
  title: string;
  serviceDate: string;
  serviceLabel: string;
  assignments: SetlistAssignments;
  notes: string;
  createdAt: number;
  updatedAt: number;
  items: SetlistItem[];
};

export type SetlistSnapshot = {
  setlist: SetlistDetail | null;
  songs?: SongOption[];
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

export type SetlistMetaField = "title" | "serviceDate" | "notes";

export type HomeBoard = {
  today: string;
  songCount: number;
  setlistCount: number;
  todaySetlists: SetlistSummary[];
  nextSetlists: SetlistSummary[];
  recentSetlists: SetlistSummary[];
};
