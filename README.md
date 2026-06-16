<img src="https://img.shields.io/badge/javascript-#F7DF1E?style=flat-square&logo=기술스택아이콘&logoColor=white"/>

# Scheduler

개인 일정 관리 웹 앱. 별도 서버 없이 `index.html`을 브라우저에서 바로 실행하며, 모든 데이터는 `localStorage`에 저장됩니다.

---

## 실행 방법

```
index.html 파일을 브라우저에서 열기
```

Node.js, 빌드 도구, 서버 불필요.

---

## 주요 기능

### Main
- **To-Do List** — 당일 유효한 일정만 표시. 시간이 지난 일정은 자동 제거
- **Someday List** — 언제 할지 미정인 항목 관리. 완료 처리 후 N일 뒤 자동 삭제
- **이번 주 달력** — 이번 주 일정을 바 형태로 표시. 날짜 위에 커서를 올리면 음력 표시

### Calendar
- **월간 캘린더** — 전체 월 일정 조회. 다중일 일정은 바(bar) 형태로 렌더링
- 날짜 클릭 시 해당 날짜 일정 목록 모달 표시
- 날짜 위에 커서를 올리면 음력 날짜 표시

### 일정 등록
- **단일 날짜 / 연속 기간** 설정
- **반복 일정** — 요일 지정, 기간 설정, 중요/일반 우선순위 선택
- **To-Do / Someday** 목록 구분
- 시작·종료 시간, 메모 입력 지원
- 색상 6종 선택 (일반 / 파스텔 모드)

### D-day
- 기간 필터 (1·2·3개월 / 직접 설정)
- 진행 중인 기간 일정은 종료일 기준 D-day 표시 (`~ YYYY:MM:DD`)
- 시작 전 일정은 시작일 기준 D-day 표시

### Memo
- 메모 카드 생성·편집·삭제
- 색상 태그, 드래그 정렬 지원

### Setting
- 기본 색상 선택 (UI 전체 accent 색상에 연동)
- 파스텔 모드 토글
- Someday 자동 삭제 기간 설정
- 키워드 → 색상 자동 매핑 규칙 설정
- 다크 모드 지원

---

## 일정 종류 및 표시 규칙

| 종류 | To-Do | Calendar | D-day |
|------|-------|----------|-------|
| 일반 일정 | ✅ | ✅ | ✅ |
| 반복 중요 | ✅ (설정 색상) | ✅ (바 또는 점) | ❌ |
| 반복 일반 | ✅ (회색 점·반투명 글자) | ✅ (흰 바 또는 회색 점) | ❌ |
| Someday | ❌ | ❌ | ❌ |

**반복 일정 바 표시**: 연속된 요일의 반복 일정은 개별 점 대신 하나의 바로 묶어서 표시.

---

## 프로젝트 구조

```
index.html
css/
  main.css
js/
  app.js              # 라우팅, 초기화, accent 색상 적용
  store.js            # 상태 관리 (localStorage 연동)
  components/
    navBar.js
    scheduleInput.js  # 일정 입력 폼
    scheduleModal.js  # 일정 수정 모달
    dailyList.js      # To-Do / Someday 리스트
    weeklyCalendar.js # 이번 주 달력
    monthlyCalendar.js
    dayModal.js       # 날짜 클릭 시 일정 목록 모달
    datePicker.js
    notificationToast.js
  pages/
    main.js
    calendar.js
    dday.js
    memo.js
    settings.js
  utils/
    colorUtils.js     # 색상 팔레트 (일반 / 파스텔)
    dateUtils.js      # 날짜 포맷, 범위 계산
    lunarUtils.js     # 양력 → 음력 변환 (2018~2040)
    notificationUtils.js
    storage.js        # localStorage 래퍼
```

---

## 기술 스택

- **Vanilla JS** (ES5, IIFE + `window.App` 네임스페이스)
- **CSS Custom Properties** (라이트 / 다크 테마)
- **Hash 라우팅** (`#/`, `#/calendar`, `#/dday`, `#/memo`, `#/settings`)
- **localStorage** — 외부 의존성 없음
