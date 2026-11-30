import "server-only";
import type { DatabaseSync } from "node:sqlite";
import { upcomingSunday } from "@/lib/format";
import type { Part } from "@/lib/parts";
import type { SectionType } from "@/lib/sections";

function part(type: SectionType, number: number | null = null): Part {
  return { id: crypto.randomUUID(), type, number };
}

export function seedIfNeeded(db: DatabaseSync) {
  const seeded = db.prepare("SELECT value FROM meta WHERE key = ?").get("seeded");
  if (seeded) return;

  const now = Date.now();
  const morningSongId = crypto.randomUUID();
  const walkSongId = crypto.randomUUID();
  const setlistId = crypto.randomUUID();
  const serviceDate = upcomingSunday();
  const morningFlow = [
    part("verse", 1),
    part("chorus", 1),
    part("verse", 2),
    part("chorus", 1),
    part("bridge"),
    part("chorus", 1),
  ];
  const walkFlow = [part("intro"), part("verse", 1), part("chorus", 1), part("verse", 1), part("chorus", 1)];

  const insertSong = db.prepare(`
    INSERT INTO songs (
      id, title, artist, original_key, chart_key, tempo, time_signature, memo, flow, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSetlist = db.prepare(`
    INSERT INTO setlists (id, title, service_date, service_label, notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertItem = db.prepare(`
    INSERT INTO setlist_items (id, setlist_id, song_id, sort_order, performance_key, flow, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec("BEGIN");
  try {
    insertSong.run(
      morningSongId,
      "샘플: 아침을 열며",
      "샘플",
      "G",
      "G",
      72,
      "4/4",
      "예시 곡입니다. 악보 파일을 올리면 크게 보기에서 그 악보를 봅니다.",
      JSON.stringify(morningFlow),
      now,
      now,
    );
    insertSong.run(
      walkSongId,
      "샘플: 함께 걷는 길",
      "샘플",
      "D",
      "D",
      86,
      "4/4",
      "예시 곡입니다. 순서는 드래그로 바꿉니다.",
      JSON.stringify(walkFlow),
      now,
      now,
    );
    insertSetlist.run(
      setlistId,
      `${serviceDate} 주일 1부`,
      serviceDate,
      "주일 1부",
      "샘플 콘티입니다. 첫 곡은 원곡 G를 A로 올려 두었습니다.",
      now,
      now,
    );
    insertItem.run(crypto.randomUUID(), setlistId, morningSongId, 0, "A", JSON.stringify(morningFlow), "샘플. 원곡보다 2키 위.");
    insertItem.run(crypto.randomUUID(), setlistId, walkSongId, 1, "D", JSON.stringify(walkFlow), "");
    db.prepare("INSERT INTO meta (key, value) VALUES (?, ?)").run("seeded", "1");
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Keep the original failure.
    }
    throw error;
  }
}
