# PAYA WORSHIP

찬양팀이 주간 예배 콘티를 만들고, 곡과 악보를 관리하는 앱의 기본 골격입니다. 지금은 로그인 없이 이 컴퓨터에서 돌아갑니다.

## 흐름

1. **곡**에서 곡을 추가하고 악보 이미지와 유튜브 링크를 올립니다.
2. **콘티**에서 예배 날짜를 만들고 곡을 올립니다. 절과 코러스 순서, 곡 순서, 키는 여기서 정합니다.
3. **크게 보기**에서 악보를 보며 파트를 넘깁니다. 키는 − / + 로 바꿉니다.

## 데이터

```text
브라우저
  편집 화면 ── server action ──▶ data/paya.db
  악보 업로드 ─────────────────▶ data/sheets
  리허설 화면 ◀── 악보 파일 + 파트 순서
```

- SQLite: `data/paya.db`
- 악보 파일: `data/sheets`
- 고정 곡: `sheets/`
- 곡의 내용은 악보 파일이고, 절과 코러스는 순서에만 쓰입니다.

자주 하는 곡은 `sheets/곡-이름/`에 둡니다. `song.json`에 곡 정보를 적고, 악보 이미지는 키 폴더에 넣습니다. 한 곡에 여러 키를 둘 수 있습니다. 앱은 원곡 키 악보를 먼저 열고, 다른 키는 그 자리에서 고릅니다. 로컬과 서버는 이 폴더를 Git으로 같이 받고, 앱을 켜면 곡 목록에 맞춥니다. 앱 화면에서는 고정 곡을 고치거나 지우지 못합니다.

```text
sheets/아침을-열며/song.json
sheets/아침을-열며/G/1.png
sheets/아침을-열며/Ab/1.png
```

```json
"sheets": {
  "G": ["1.png", "2.png"],
  "Ab": ["1.png"]
}
```

키 이름은 앱과 같이 적습니다. 예: `G`, `Ab`, `F#`, `Am`.

키를 바꾸면 음표와 코드가 같이 바뀌는 악보는 MusicXML 하나로 둡니다. MuseScore에서 원곡 키로 내보낸 파일을 `sheets/곡-이름/score.musicxml`에 넣고 `song.json`에 적습니다. 그 다음 키 변경은 앱이 합니다. MusicXML이 없는 곡은 키 폴더의 이미지를 보여 줍니다. 악보를 그리는 OpenSheetMusicDisplay는 BSD-3-Clause이며 © PhonicScore입니다.

```json
"score": "score.musicxml"
```

```bash
npm run sheets:new -- "아침을 열며"
npm run sheets:check
```

곡 제목은 하나만 허용합니다. 같은 제목이 있으면 추가와 동기화가 거절됩니다.

`song.json`의 `categories`에 빠르기를 적을 수 있습니다. 값은 `느린곡`, `중간`, `빠른곡`입니다. 항목을 늘릴 때는 `src/lib/song-categories.ts`에 같은 형식으로 추가합니다.

```json
"categories": { "tempo": "느린곡" }
```

## 실행

```bash
npm install
npm test
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

처음 실행하면 흐름을 볼 수 있도록 샘플 곡 두 곡과 이번 주일 콘티가 들어 있습니다. 샘플은 지워도 다시 생기지 않습니다.

## 코드 지도

| 파일 | 역할 |
| --- | --- |
| `src/lib/db.ts` | 테이블 생성과 저장 |
| `src/lib/queries.ts` | 화면이 읽는 데이터 |
| `src/actions` | 곡, 콘티, 악보 저장 |
| `src/lib/transpose.ts` | 키 변경 |
| `src/lib/sections.ts` | 섹션 종류, 예배 이름 목록 |
| `src/app/(desk)` | 편집 화면 |
| `src/app/(stage)` | 리허설 화면 |

## 아직 없는 것

팀이 다음에 정하면 되는 부분입니다.

- 로그인과 권한. 이 앱을 팀 밖으로 열기 전에 필요합니다.
- 여러 사람이 동시에 같은 곡을 수정하는 것. 지금은 나중에 저장한 내용이 남습니다.
- 캡오, 메트로놈, 송출 화면, 인도자별 계정.
- C장조에서 Bb처럼 조표 밖의 임시표를 더 음악적으로 적는 규칙. 지금은 조표에 맞춰 # 또는 b로 통일합니다.
