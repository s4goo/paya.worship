"use client";

import { useState } from "react";
import Link from "next/link";
import type { SongSummary } from "@/lib/types";

export function SongList({ songs }: { songs: SongSummary[] }) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const filtered = songs.filter((song) => {
    if (!needle) return true;
    return `${song.title} ${song.artist} ${song.originalKey}`.toLowerCase().includes(needle);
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
