"use client";

import { useState } from "react";
import Link from "next/link";
import { SONG_CATEGORIES } from "@/lib/song-categories";
import { compareKeys } from "@/lib/transpose";
import type { SongSummary } from "@/lib/types";

export function SongList({ songs }: { songs: SongSummary[] }) {
  const [query, setQuery] = useState("");
  const [categoryFilters, setCategoryFilters] = useState<Record<string, string>>({});
  const [keyFilter, setKeyFilter] = useState("");
  const needle = query.trim().toLowerCase();
  const keys = [...new Set(songs.map((song) => song.originalKey).filter(Boolean))].sort(compareKeys);
  const filtered = songs.filter((song) => {
    if (needle && !`${song.title} ${song.artist} ${song.originalKey}`.toLowerCase().includes(needle)) return false;
    if (keyFilter && song.originalKey !== keyFilter) return false;
    return SONG_CATEGORIES.every((category) => {
      const selected = categoryFilters[category.id] ?? "";
      if (!selected) return true;
      return song.categories?.[category.id] === selected;
    });
  });

  return (
    <div>
      <input
        className="field"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="제목, 아티스트, 키"
        aria-label="곡 검색"
      />
      <div className="mt-3 grid gap-3 desktop:grid-cols-2">
        {SONG_CATEGORIES.map((category) => (
          <label key={category.id} className="block">
            <span className="mb-1 block text-sm text-muted">{category.label}</span>
            <select
              className="field"
              aria-label={category.label}
              value={categoryFilters[category.id] ?? ""}
              onChange={(event) => setCategoryFilters({ ...categoryFilters, [category.id]: event.target.value })}
            >
              <option value="">전체</option>
              {category.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="block">
          <span className="mb-1 block text-sm text-muted">키</span>
          <select className="field" aria-label="키" value={keyFilter} onChange={(event) => setKeyFilter(event.target.value)}>
            <option value="">전체</option>
            {keys.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
        </label>
      </div>
      {songs.length === 0 ? (
        <p className="mt-4 text-sm text-muted">아직 곡이 없습니다. 첫 곡을 추가하면 섹션과 악보를 붙일 수 있습니다.</p>
      ) : null}
      {songs.length > 0 && filtered.length === 0 ? <p className="mt-4 text-sm text-muted">찾는 곡이 없습니다.</p> : null}
      <ul className="mt-4">
        {filtered.map((song) => (
          <li key={song.id} className="border-t border-line">
            <Link href={`/songs/${song.id}`} className="flex min-h-14 items-center justify-between gap-4 py-3 hover:bg-wash">
              <span className="min-w-0">
                <span className="block text-lg font-semibold">{song.title}</span>
                <span className="mt-1 block text-sm text-muted">
                  {song.fixed ? "고정 · " : ""}
                  {categoryLabels(song).length > 0 ? `${categoryLabels(song).join(" · ")} · ` : ""}
                  {song.artist || "아티스트 없음"}, 악보 {song.sheetCount}
                </span>
              </span>
              <span className="shrink-0 font-bold text-chord">{song.originalKey}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function categoryLabels(song: SongSummary) {
  return SONG_CATEGORIES.flatMap((category) => {
    const value = song.categories?.[category.id];
    return value ? [value] : [];
  });
}
