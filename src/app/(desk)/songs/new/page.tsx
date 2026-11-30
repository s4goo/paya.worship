import { createSong } from "@/actions/songs";
import { Button } from "@/components/button";
import { KeyField } from "@/components/key-field";
import { PageHeader } from "@/components/page-header";
import { SONG_CATEGORIES } from "@/lib/song-categories";

export const metadata = { title: "새 곡" };

export default function NewSongPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="라이브러리" title="새 곡" description="제목만 만들어 두고, 다음 화면에서 섹션과 악보를 채웁니다." />
      <form action={createSong} className="max-w-xl space-y-4 border-t border-line pt-6">
        <label className="block">
          <span className="mb-1 block text-sm text-muted">제목</span>
          <input name="title" required className="field" placeholder="곡 제목" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">아티스트</span>
          <input name="artist" className="field" placeholder="선택" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">원곡 키</span>
          <KeyField id="original-key" name="originalKey" defaultValue="G" />
        </label>
        {SONG_CATEGORIES.map((category) => (
          <label key={category.id} className="block">
            <span className="mb-1 block text-sm text-muted">{category.label}</span>
            <select name={`category.${category.id}`} className="field" defaultValue="">
              <option value="">없음</option>
              {category.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
        <Button type="submit">곡 만들기</Button>
      </form>
    </div>
  );
}
