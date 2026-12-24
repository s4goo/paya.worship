<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 지금 앱이 곡을 다루는 방식

`6e451b8` 이후의 변경이다. 화면 이름과 기기별 레이아웃은 그 전에 정해진 그대로다.

곡은 두 종류다.

- 화면에서 만든 곡. SQLite `data/paya.db`와 업로드 악보 `data/sheets`. 이 폴더는 Git에 올리지 않는다.
- 고정 곡. 저장소의 `sheets/곡-슬러그/`가 원본이다. 앱을 열 때 `syncSheetCatalog()`가 DB로 맞춘다. `songs.catalog_slug`가 있으면 고정 곡이고, 화면에서는 고치거나 지울 수 없다. 메시지는 `FIXED_SONG_MESSAGE`.

고정 곡 폴더:

```text
sheets/곡-슬러그/song.json
sheets/곡-슬러그/score.musicxml          인터랙티브 악보 파일
sheets/곡-슬러그/Ab/1.jpg                이미지 악보 파일
```

`song.json`의 `sheets`는 `{ "type": "image" | "interactive", "name": "악보 이름", "key": "Ab", "file": "파일 경로" }` 항목의 배열이다. 네 필드는 필수이고 key는 곡 원키가 아닌 파일의 기준 키다. 이미지 경로는 곡 폴더 기준이며 MusicXML은 곡 폴더 바로 아래에 둔다. 예전 키별 이미지 객체와 문자열 `score`도 읽는다. `score`는 `{ "name": "악보 이름", "key": "Ab", "file": "score.musicxml" }`도 된다. 자세한 예시는 README.md에 있다.

이미지와 인터랙티브 악보 모두 `sheets` 테이블에 저장한다. 인터랙티브 MIME은 `application/vnd.recordare.musicxml+xml`이다. 업로드 시 종류·이름·키를 반드시 지정한다. `setlist_items.selected_sheet_id`에 콘티의 각 곡이 사용할 악보를 저장하며, 편집·연습·합주가 같은 선택을 사용한다. 이미지 선택 시 연주 키를 이미지 키에 맞추고 키 변경을 비활성화한다. 선택한 고정 악보가 제거되면 다른 악보로 자동 대체하지 않고 재선택을 안내한다.

인터랙티브 악보는 `ScoreView`가 `/api/sheets/[sheetId]`의 XML을 OpenSheetMusicDisplay로 그리고, 악보 기준 키에서 연주 키까지의 반음 수를 `Sheet.Transpose`에 넣는다. `new-system`이 있으면 그 줄바꿈만 쓰고 화면 너비로 줄을 더 나누지 않는다. 그린 뒤 악보 전체를 화면 너비에 맞춰 축소한다. 그 표시가 없는 악보는 화면 너비로 줄을 나눈다. 패키지는 `opensheetmusicdisplay`(BSD-3-Clause)다.

제목은 앱 전체에서 하나다. `categories.tempo`는 `느린곡`, `중간`, `빠른곡`만 허용한다. 항목을 늘릴 곳은 `src/lib/song-categories.ts`다.

새 고정 곡은 `npm run sheets:new -- "곡 제목"`, 폴더 검사는 `npm run sheets:check`다. 맞추는 코드는 `src/lib/sheet-catalog.ts`이고, `getDb()`가 폴더 수정 시각이 바뀌면 다시 동기화한다.

곡 목록 필터는 검색, 원키 배지, 빠르기 배지다. 드롭다운이 아니다. Safari로 개발 서버를 열 수 있게 `next.config.ts`의 `allowedDevOrigins`에 이 기기의 LAN 주소가 들어간다. 앱 표시 이름은 PAYA WORSHIP이다.

화면 왼쪽 아래 버전은 `v0.4.9a42`처럼 적는다. 앞자리는 정식 출시 전이라 0이고, 둘째 자리는 큰 개선, 셋째 자리는 작은 수정이다. `a` 뒤는 `git rev-list --count HEAD`다. 앞 세 자리의 버전은 `src/lib/version.ts`의 `VERSION`에서 관리한다.

## 업데이트 로드맵

앱을 업데이트할 때마다 `src/lib/roadmap.ts`의 `updateHistory`도 함께 갱신한다. 최신 항목을 맨 앞에 추가하거나 같은 버전의 항목을 수정하고 실제 작업 날짜, `src/lib/version.ts`의 `VERSION`과 일치하는 버전, 사용자에게 이해하기 쉬운 한국어 제목과 변경 내용을 기록한다. 버전 변경과 로드맵 변경은 같은 작업에 포함한다.

예정된 기능을 구현하면 `plannedUpdates`에서 완료된 항목을 제거하고 `updateHistory`에 반영한다. 새로운 예정 항목은 사용자가 알려 준 계획이나 GitHub Issues의 내용을 바탕으로 추가하며, 확정되지 않은 일정은 미정으로 둔다.

운영 서버에 배포하기 전에 [GitHub Issues](https://github.com/s4goo/paya.worship/issues)의 열린 이슈와 기존 로드맵 항목의 상태를 확인한다. 새로 제안된 기능, 구현 완료, 취소 등 달라진 내용을 로드맵에 반영한 커밋을 배포한다. 이슈를 조회할 수 없으면 기존 기록을 유지하고 배포 결과에 알린다.

작업을 마치면 그 변경을 커밋하고 `main`에 푸시한다. 화면은 인쇄 악보의 큰 방향만 유지하고, 버튼이나 접기처럼 쓰기 편한 쪽은 그 틀에 억지로 맞추지 않는다.
