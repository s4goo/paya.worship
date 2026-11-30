---
version: alpha
name: Paya
description: 찬양팀이 예배 콘티와 코드 악보를 다루는 작업 화면. 인쇄된 코드차트처럼 읽히고, 키는 여백에 박스친 표기처럼 보여야 한다.
colors:
  ground: "#ffffff"
  ink: "#1b1e23"
  muted: "#3f4752"
  signal: "#163f9a"
  table: "#d5dae0"
  wash: "#e7eaee"
  line: "#c5ccd4"
  danger: "#8f1d2c"
typography:
  display:
    fontFamily: IBM Plex Sans KR
    fontSize: 1.875rem
    fontWeight: 600
    letterSpacing: 0
  body:
    fontFamily: IBM Plex Sans KR
    fontSize: 1rem
    lineHeight: 1.6
rounded:
  sm: 2px
  md: 2px
spacing:
  sm: 0.5rem
  md: 1rem
  lg: 2rem
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.sm}"
    padding: 0.5rem 0.75rem
  key-stamp:
    textColor: "{colors.signal}"
    borderColor: "{colors.ink}"
    rounded: 0px
---

## Overview

Paya는 찬양팀이 주간 콘티를 짜고, 리허설에서 악보와 키를 보는 앱이다. 곡의 내용은 PDF나 이미지 악보고, 절과 코러스는 그 곡의 순서를 드래그할 때 쓴다. 화면은 연습실 접이식 테이블 위에 올린 악보다. 흰 악보가 본문이고, 회색 테이블은 그 바깥 여백이다. 코드와 연주 키만 파란 볼펜색이다. 저장이나 이동 버튼은 검은색이다.

## Colors

- **Ground (#ffffff):** 복사한 악보 용지. 본문이 놓이는 면.
- **Ink (#1b1e23):** 인쇄된 가사. 흰 용지에서 16.7:1.
- **Muted (#3f4752):** 날짜, 안내, 원키 표시. 흰 용지에서 9.4:1.
- **Signal (#163f9a):** 코드 기호와 키 스탬프만. 흰 용지에서 9.5:1. 버튼이나 링크 장식에는 쓰지 않는다.
- **Table (#d5dae0):** 악보 바깥. 목록 글자(#3f4752)와 6.7:1.
- **Danger (#8f1d2c):** 삭제. 흰 용지에서 8.8:1.

## Typography

IBM Plex Sans KR 한 가족. 제목 600, 본문 400, 키 스탬프만 700에 크게. 코드 글자는 같은 가족의 600이다. 한글이 글꼴에 없으면 Malgun Gothic으로 이어진다.

## Layout

휴대폰과 아이패드 세로(너비 1024px 미만)에서는 색인이 악보 위에 붙어서 따라온다. 칸은 한 줄로 쌓이고, 키 조절과 저장 버튼은 화면 너비 안에 남는다. 아이패드 가로와 데스크톱에서는 왼쪽 색인, 오른쪽 악보다. 곡 편집의 두 칸은 1280px부터 나란히 놓인다. 크게 보기는 아이패드부터 왼쪽에 곡 목록이 선다. 누르는 칸은 최소 44px이다.

## Elevation & Depth

면은 테이블과 악보 둘뿐이다. 그림자와 흐림은 쓰지 않는다.

## Shapes

입력과 버튼 모서리는 2px. 키 스탬프는 직각이다.

## Components

- 색인: 활성 항목만 검은 선. 알약 형태 없음.
- 주요 버튼: 검은 바탕, 흰 글자.
- 보조 버튼: 흰 바탕, 가는 선.
- 키: 양옆 − / +, 가운데 파란 키 이름과 반음 수.
- 코드: 가사 위, 파란 글자.
- 순서: 사각 칸에 섹션 이름. 앞, 뒤, 빼기.

## Do's and Don'ts

- Do reuse the nav, sheet, buttons, and key stamp on every page, unchanged.
- Do add a token here before a page uses it.
- Don't change: 코드와 키에만 쓰는 파란 색, IBM Plex Sans KR.
- Don't use: cream and terracotta (SD1), near-black with acid green (SD2), navy or slate page grounds (SD9), beige or sand grounds (SD9), decorative 01/02/03 (SD6), pill navigation, glass headers, Geist, rounded cards on every section.
