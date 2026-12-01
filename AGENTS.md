<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 지금 앱이 곡을 다루는 방식

`6e451b8` 이후의 변경이다. 화면 이름과 기기별 레이아웃은 그 전에 정해진 그대로다.

곡은 두 종류다.

- 화면에서 만든 곡. SQLite `data/paya.db`와 업로드 이미지 `data/sheets`. 이 폴더는 Git에 올리지 않는다.
- 고정 곡. 저장소의 `sheets/곡-슬러그/`가 원본이다. 앱을 열 때 `syncSheetCatalog()`가 DB로 맞춘다. `songs.catalog_slug`가 있으면 고정 곡이고, 화면에서는 고치거나 지울 수 없다. 메시지는 `FIXED_SONG_MESSAGE`.

고정 곡 폴더:

```text
sheets/곡-슬러그/song.json
sheets/곡-슬러그/score.musicxml          있으면 키 변경은 이 파일로 그린다
sheets/곡-슬러그/Ab/1.jpg                MusicXML이 없을 때 쓰는 키별 이미지
```

`song.json`의 `sheets`는 `{ "Ab": ["1.jpg"] }`처럼 키마다 파일 이름이다. `score`는 MusicXML 파일 이름이다. 둘 중 하나만 있어도 된다. 제목은 앱 전체에서 하나다. `categories.tempo`는 `느린곡`, `중간`, `빠른곡`만 허용한다. 항목을 늘릴 곳은 `src/lib/song-categories.ts`다.

지금 저장소에 있는 고정 곡은 `주를-바라보며`(원키 Ab, MusicXML과 Ab 이미지)와 `우리가-주를-더욱-사랑하고`(원키 E, MusicXML만)다.

키를 바꾸면 `ScoreView`가 `/api/scores/[songId]`의 XML을 OpenSheetMusicDisplay로 그리고 `Sheet.Transpose`에 반음 수를 넣는다. `new-system`이 있으면 그 줄바꿈만 쓰고, 화면 너비로 줄을 더 나누지 않는다. 그린 뒤에는 그 악보 전체를 화면 너비에 맞춰 축소한다. 화면에서 한 줄의 마디 수를 고르지 않는다. 그 표시가 없는 악보는 화면 너비로 줄을 나눈다. XML이 없으면 예전처럼 그 키 폴더의 이미지를 보여 준다. 패키지는 `opensheetmusicdisplay`(BSD-3-Clause).

새 고정 곡은 `npm run sheets:new -- "곡 제목"`, 폴더 검사는 `npm run sheets:check`다. 맞추는 코드는 `src/lib/sheet-catalog.ts`이고, `getDb()`가 폴더 수정 시각이 바뀌면 다시 동기화한다.

곡 목록 필터는 검색, 원키 배지, 빠르기 배지다. 드롭다운이 아니다. Safari로 개발 서버를 열 수 있게 `next.config.ts`의 `allowedDevOrigins`에 이 기기의 LAN 주소가 들어간다. 앱 표시 이름은 PAYA WORSHIP이다.

화면 왼쪽 아래 버전은 `v0.4.9a42`처럼 적는다. 앞자리는 정식 출시 전이라 0이고, 둘째 자리는 큰 개선, 셋째 자리는 작은 수정이다. `a` 뒤는 `git rev-list --count HEAD`다. `0.4.9`를 올릴 때는 `src/lib/version.ts`의 `VERSION`만 고친다.

작업을 마치면 그 변경을 커밋하고 `main`에 푸시한다. 화면은 인쇄 악보의 큰 방향만 유지하고, 버튼이나 접기처럼 쓰기 편한 쪽은 그 틀에 억지로 맞추지 않는다.
