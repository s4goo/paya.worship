import "server-only";
import type { DatabaseSync } from "node:sqlite";
import { upcomingSunday } from "@/lib/format";

function id() {
  return crypto.randomUUID();
}

export function seedIfNeeded(db: DatabaseSync) {
  const seeded = db.prepare("SELECT value FROM meta WHERE key = ?").get("seeded");
  if (seeded) return;

  const now = Date.now();
  const morningVerse1 = id();
  const morningChorus = id();
  const morningVerse2 = id();
  const morningBridge = id();
  const morningSongId = id();
  const walkIntro = id();
  const walkVerse = id();
  const walkChorus = id();
  const walkSongId = id();
  const setlistId = id();
  const serviceDate = upcomingSunday();

  const insertSong = db.prepare(`
    INSERT INTO songs (
      id, title, artist, original_key, chart_key, tempo, time_signature, memo, flow, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSection = db.prepare(`
    INSERT INTO sections (id, song_id, type, label, body, sort_order) VALUES (?, ?, ?, ?, ?, ?)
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
      "예시용으로 적은 가사입니다. 코드는 [G]처럼 대괄호로 붙습니다.",
      JSON.stringify([morningVerse1, morningChorus, morningVerse2, morningChorus, morningBridge, morningChorus]),
      now,
      now,
    );
    insertSection.run(
      morningVerse1,
      morningSongId,
      "verse",
      "Verse 1",
      "[G]아침이 열리면 [C]우리 함께\n[G]은혜를 노래해요\n[Em]작은 목소리도 [C]주 앞에 [G]드리네 [D]",
      0,
    );
    insertSection.run(
      morningChorus,
      morningSongId,
      "chorus",
      "Chorus",
      "[G]주께 노래해 [D]주께 나아가\n[Em]오늘 하루도 [C]주와 함께 [G]걷네 [D]\n[G]주께 노래해 [D]주께 나아가\n[C]우리 예배를 [D]받아 주옵소서 [G]",
      1,
    );
    insertSection.run(
      morningVerse2,
      morningSongId,
      "verse",
      "Verse 2",
      "[G]하루가 기울면 [C]우리 함께\n[G]감사를 올려요\n[Em]무거운 마음도 [C]주 앞에 [G]내려놓네 [D]",
      2,
    );
    insertSection.run(
      morningBridge,
      morningSongId,
      "bridge",
      "Bridge",
      "[Em]신실하신 주 [C]변함없으신 주\n[G]우리 노래의 [D]이유이시네\n[Em]신실하신 주 [C]변함없으신 주\n[Am]우리 예배의 [D]중심이시네",
      3,
    );

    insertSong.run(
      walkSongId,
      "샘플: 함께 걷는 길",
      "샘플",
      "D",
      "D",
      86,
      "4/4",
      "예시용으로 적은 가사입니다. 인트로처럼 코드만 있는 섹션도 넣을 수 있습니다.",
      JSON.stringify([walkIntro, walkVerse, walkChorus, walkVerse, walkChorus]),
      now,
      now,
    );
    insertSection.run(walkIntro, walkSongId, "intro", "Intro", "[D] [A] [Bm] [G]", 0);
    insertSection.run(
      walkVerse,
      walkSongId,
      "verse",
      "Verse 1",
      "[D]나란히 걷는 이 [A]길이\n[Bm]멀어도 외롭지 [G]않아\n[D]같은 노래를 [A]부르며\n[Bm]주의 집을 향하네 [G]",
      1,
    );
    insertSection.run(
      walkChorus,
      walkSongId,
      "chorus",
      "Chorus",
      "[D]함께 가자 [A]빛 가운데로\n[Bm]우리 발걸음 [G]주가 지키시네\n[D]함께 가자 [A]한 마음으로\n[G]주의 이름 [A]높이리 [D]",
      2,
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
    insertItem.run(
      id(),
      setlistId,
      morningSongId,
      0,
      "A",
      JSON.stringify([morningVerse1, morningChorus, morningVerse2, morningChorus, morningBridge, morningChorus]),
      "샘플. 원곡보다 2키 위.",
    );
    insertItem.run(
      id(),
      setlistId,
      walkSongId,
      1,
      "D",
      JSON.stringify([walkIntro, walkVerse, walkChorus, walkVerse, walkChorus]),
      "",
    );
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
