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
      <div className="mt-4 space-y-3">
        {SONG_CATEGORIES.map((category) => (
          <FilterBadges
            key={category.id}
            label={category.label}
            options={category.options}
            selected={categoryFilters[category.id] ?? ""}
            onSelect={(value) => setCategoryFilters({ ...categoryFilters, [category.id]: value })}
          />
        ))}
        <FilterBadges label="원키" options={keys} selected={keyFilter} onSelect={setKeyFilter} />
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

function FilterBadges({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: readonly string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((option) => {
          const active = selected === option;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              className={`inline-flex min-h-9 items-center rounded-sm border px-3 text-sm font-semibold ${
                active ? "border-ink bg-ink text-white" : "border-line bg-sheet text-ink hover:bg-wash"
              }`}
              onClick={() => onSelect(active ? "" : option)}
            >
              {option}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function categoryLabels(song: SongSummary) {
  return SONG_CATEGORIES.flatMap((category) => {
    const value = song.categories?.[category.id];
    return value ? [value] : [];
  });
}
