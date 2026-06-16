# Scheduler

개인 일정 관리 웹 앱. 서버·빌드 도구 없이 `index.html`을 브라우저에서 바로 실행하며, 모든 데이터는 `localStorage`에 저장됩니다.

---

## 실행 방법

```
index.html 파일을 브라우저에서 열기
```

Node.js, 패키지 매니저, 빌드 과정 불필요.

---

## 페이지 구성

네비게이션 바 순서: **Main → Calendar → Memo → D-day → Setting**

### Main

- **To-Do List** — 당일 유효한 일정 표시. 완료 버튼으로 캘린더에만 남기고 목록에서 제거 가능
- **Someday List** — 날짜 미정 항목 관리. 완료 처리 후 설정한 기간(기본 7일)이 지나면 자동 삭제. 드래그로 순서 변경
- **이번 주 달력** — 이번 주 일정을 바(bar) 형태로 표시. 날짜 칸에 커서를 올리면 음력 날짜 표시

### Calendar

- 월간 달력. 다중일 일정은 바 형태, 단일일 일정은 점+제목으로 표시
- 날짜 클릭 시 해당 날짜의 일정 목록 모달 표시 (추가·수정·삭제 가능)
- 다른 달 날짜에 속한 일정도 반투명하게 표시
- 날짜 칸에 커서를 올리면 우측 상단에 음력 날짜 표시
- 공휴일(양력 고정·음력 연동)은 날짜 숫자와 이름이 빨간색으로 표시

### D-day

- 기간 필터: 1·2·3개월(빠른 선택) 또는 직접 날짜 입력
- 시작 전 일정 → 시작일 기준 D-day 표시
- 진행 중인 기간 일정(시작됐지만 미종료) → 종료일 기준 D-day 및 `~ YYYY:MM:DD` 표시
- 완료 버튼으로 D-day 목록에서 제거 (캘린더에는 유지)

### Memo

- 메모 카드 생성·편집·삭제
- 색상 태그, 드래그 순서 변경 지원

### Setting

| 항목 | 설명 |
|------|------|
| **Thema** | White / Dark / Pink 선택. Pink 등 확장 테마는 + 버튼으로 패널 열어 토글 선택 |
| **기본 중요도 색상** | 일정 기본 색상 및 UI accent 색상 연동. 파스텔 모드 토글 |
| **Someday List 삭제 기간** | 완료 후 자동 삭제까지의 일수 (3일 / 7일) |
| **키워드 – 색상 연동** | 특정 키워드 포함 일정에 색상 자동 지정. 키워드 삭제 시 색상 초기화 옵션 제공 |

---

## 일정 종류 및 표시 규칙

| 종류 | To-Do | D-day | Calendar |
|------|:-----:|:-----:|:--------:|
| 일반 (단일·기간) | ✅ | ✅ | ✅ |
| 반복 중요 | ✅ 설정 색상 | ❌ | ✅ 바 또는 점 |
| 반복 일반 | ✅ 회색 점·반투명 글자 | ❌ | ✅ 흰 바 또는 회색 점 |
| Someday | ❌ | ❌ | ❌ |

**반복 일정 바**: 연속된 요일의 반복 일정은 개별 점 대신 하나의 바로 묶어 표시.  
**반복 중요** — 흰 바 + 설정 색상 글자 / **반복 일반** — 흰 바 + 반투명 글자.

---

## 공휴일

양력 고정 공휴일과 음력 연동 공휴일을 자동 계산하여 캘린더에 표시합니다.

| 구분 | 항목 |
|------|------|
| 양력 고정 | 신정(1/1), 삼일절(3/1), 근로자의 날(5/1), 어린이날(5/5), 현충일(6/6), 광복절(8/15), 개천절(10/3), 한글날(10/9), 성탄절(12/25) |
| 음력 연동 | 설날 연휴 3일, 부처님오신날(음력 4/8), 추석 연휴 3일 |

---

## 프로젝트 구조

```
index.html
css/
  main.css
js/
  app.js                  # 라우팅, 초기화, accent 색상 적용
  store.js                # 상태 관리 (localStorage 연동)
  components/
    navBar.js
    scheduleInput.js      # 일정 입력 / 수정 폼
    scheduleModal.js      # 일정 수정 모달 래퍼
    dailyList.js          # To-Do / Someday 리스트
    weeklyCalendar.js     # 이번 주 달력 (Main 페이지)
    monthlyCalendar.js    # 월간 달력 (Calendar 페이지)
    dayModal.js           # 날짜 클릭 시 일정 목록 모달
    datePicker.js         # 날짜 선택 팝업
    notificationToast.js
  pages/
    main.js
    calendar.js
    dday.js
    memo.js
    settings.js
  utils/
    colorUtils.js         # 색상 팔레트 (일반 / 파스텔)
    dateUtils.js          # 날짜 포맷, 범위 계산
    lunarUtils.js         # 양력 → 음력 변환 (2018–2040, Meeus 공식)
    holidayUtils.js       # 한국 공휴일 계산 (양력 고정 + 음력 연동)
    notificationUtils.js
    storage.js            # localStorage 래퍼
```

---

## 기술 스택

- **Vanilla JS** (ES5, IIFE + `window.App` 네임스페이스, 외부 라이브러리 없음)
- **CSS Custom Properties** — White / Dark / Pink 테마 변수 전환
- **Hash 라우팅** — `#/` `#/calendar` `#/dday` `#/memo` `#/settings`
- **localStorage** — 일정, 메모, 설정 전체 클라이언트 저장
