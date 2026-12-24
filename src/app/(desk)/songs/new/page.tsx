import { createSong } from "@/actions/songs";
import { Button } from "@/components/button";
import { Dropdown } from "@/components/dropdown";
import { KeyField } from "@/components/key-field";
import { PageHeader } from "@/components/page-header";
import { SONG_CATEGORIES } from "@/lib/song-categories";
import { Suspense } from "react";
import { connection } from "next/server";
import { DirectoryField } from "@/components/directory-field";
import { PageFallback } from "@/components/page-fallback";
import { listNames } from "@/lib/directory";

export const metadata = { title: "새 곡" };

export default function NewSongPage() {
  return <Suspense fallback={<PageFallback label="새 곡을 준비하는 중" />}><NewSongForm /></Suspense>;
}

async function NewSongForm() {
  await connection();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="라이브러리" title="새 곡" description="제목만 만들어 두고, 다음 화면에서 섹션과 악보를 채웁니다." />
      <form action={createSong} className="max-w-xl space-y-4 border-t border-line pt-6">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">제목</span>
          <input name="title" required className="field" placeholder="곡 제목" />
        </label>
        <DirectoryField label="아티스트" name="artist" names={listNames("artist").map((entry) => entry.name)} />
        <KeyField label="원곡 키" name="originalKey" defaultValue="G" />
        {SONG_CATEGORIES.map((category) => (
          <Dropdown
            key={category.id}
            label={category.label}
            name={`category.${category.id}`}
            options={[{ value: "", label: "없음" }, ...category.options.map((option) => ({ value: option, label: option }))]}
          />
        ))}
        <Button type="submit">곡 만들기</Button>
      </form>
    </div>
  );
}
