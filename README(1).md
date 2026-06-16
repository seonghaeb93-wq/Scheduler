# Scheduler

서버·빌드 도구 없이 브라우저 하나로 바로 쓰는 개인 일정 관리 웹 앱.

| 역할 | 기여 |
|---|---|
| 1인 프로젝트 | 기획 · 설계 · 구현 전담 |

**실행**: `index.html`을 브라우저에서 열면 바로 시작됩니다. Node.js·패키지 설치 불필요.

---

## 핵심 기능

- **To-Do / Someday** — 당일 일정과 날짜 미정 항목을 분리 관리. 드래그로 순서 변경
- **이번 주 달력** — Main 페이지에서 한 주 일정을 바(bar) 형태로 확인
- **월간 캘린더** — 음력·공휴일(양력 고정 + 음력 연동) 자동 계산, 다중일 일정 바 표시
- **D-day 트래커** — 시작 전·진행 중 일정을 D-day 기준으로 구분 표시
- **메모 & 설정** — 색상 태그 메모 카드, White / Dark / Pink 테마, 키워드-색상 자동 연동

---

## 아키텍처

```mermaid
flowchart LR
    A[브라우저] --> B[index.html]
    B --> C{Hash 라우터}
    C --> D["#/ Main"]
    C --> E["#/calendar"]
    C --> F["#/dday"]
    C --> G["#/memo"]
    C --> H["#/settings"]
    D & E & F & G & H --> I[(localStorage)]
```

각 페이지는 독립 컴포넌트로 구성되며, 모든 상태는 `store.js`를 통해 `localStorage`에 저장됩니다.

---

## 기술 스택 & 의사결정

### Vanilla JS

| | 내용 |
|---|---|
| **상황** | 빌드 도구 없이 `index.html` 하나로 실행되는 앱 필요 |
| **대안** | React, Vue — 번들러·패키지 매니저 필수 |
| **선택 기준** | 외부 의존성 없이 파일 하나만으로 완결 |
| **결정** | Vanilla JS + IIFE / `window.App` 네임스페이스 패턴 |
| **결과** | 설치·빌드 과정 없음. 파일 복사만으로 실행 가능 |

### localStorage

| | 내용 |
|---|---|
| **상황** | 일정·메모·설정을 영구 저장해야 함 |
| **대안** | 백엔드 서버 + DB — 배포·인증 비용 발생 |
| **선택 기준** | 서버 없이 클라이언트 단독으로 완결 |
| **결정** | localStorage (일정, 메모, 설정 전부 클라이언트 저장) |
| **결과** | 오프라인에서도 동작, 회원 가입·로그인 불필요 |

### Hash 라우팅

| | 내용 |
|---|---|
| **상황** | Main · Calendar · D-day · Memo · Settings 멀티 페이지 구조 필요 |
| **대안** | History API(`pushState`) — 서버 라우팅 설정 필요 |
| **선택 기준** | 서버 없이 SPA처럼 페이지 이동 |
| **결정** | `hashchange` 이벤트 기반 Hash 라우터 (`#/`, `#/calendar` …) |
| **결과** | 서버 설정 없이 브라우저만으로 페이지 전환 구현 |

---

## 실행 가이드 (RUNBOOK)

처음 보는 사람도 그대로 따라 할 수 있도록 6단계로 정리합니다.

### Prerequisites
- 모던 브라우저: Chrome 90+ / Firefox 88+ / Edge 90+ / Safari 14+
- ES6+, CSS Custom Properties 지원 환경 (별도 런타임·SDK 불필요)

### Installation
- 없음. 외부 라이브러리·패키지 매니저를 사용하지 않습니다.

### Environment Variables
- 없음. 테마·키워드·삭제 기간 등 모든 설정은 앱 내 **Setting** 페이지에서 직접 지정하며 `localStorage`에 저장됩니다.

### Run
```bash
# 방법 1 — 파일 직접 열기
open index.html        # macOS
start index.html        # Windows
# 또는 파일 탐색기에서 index.html 더블클릭

# 방법 2 — 로컬 서버 (file:// 환경에서 일부 브라우저 제약이 있을 때)
npx serve .             # http://localhost:3000
python -m http.server   # http://localhost:8000
```

### Test
- 별도 테스트 프레임워크는 사용하지 않습니다 (빌드 도구 없는 순수 클라이언트 앱).
- 수동 점검 체크리스트:
  - [ ] 일정 추가 · 수정 · 삭제가 정상 반영되는가
  - [ ] 새로고침 후에도 데이터가 유지되는가
  - [ ] `localStorage`를 비운 뒤 빈 상태로 정상 표시되는가

### Troubleshooting
| 증상 | 원인 | 해결 |
|---|---|---|
| 화면이 깨지거나 빈 페이지로 보임 | 브라우저 버전이 낮음 | Chrome / Edge 최신 버전으로 업데이트 |
| `file://`에서 스크립트가 동작하지 않음 | 브라우저의 로컬 파일 보안 정책 | 로컬 서버(`npx serve .` 등)로 실행 |
| 데이터가 갑자기 사라짐 | `localStorage` 용량 초과 또는 시크릿 모드 사용 | 일반 모드로 접속하고 불필요한 데이터 정리 |
| 음력 날짜가 비정상적으로 표시됨 | 지원 범위(2018–2040년) 밖의 날짜 | 지원 범위 내 날짜로 확인 |

---

## 직무별 강점 (Frontend)

- 외부 라이브러리 없이 컴포넌트 패턴을 직접 설계 (IIFE + `window.App` 네임스페이스)
- 음력 변환 알고리즘(Meeus 공식)을 라이브러리 없이 직접 구현 — `lunarUtils.js`
- Hash 기반 라우터를 직접 구현해 서버 없이 SPA 형태의 페이지 전환 구현 — `app.js`
- 드래그 앤 드롭으로 Someday 리스트 순서 변경 기능 직접 구현
- CSS Custom Properties로 White / Dark / Pink 테마 전환 구조 설계

---

## 면접 답변 (STAR)

> **Q. 가장 기억에 남는 기술적 의사결정은?**

- **Situation** — 서버 없이 브라우저 하나로 동작하는 개인 일정 관리 앱이 필요했습니다.
- **Task** — 음력·공휴일 계산, 멀티 테마, 드래그 순서 변경 같은 복잡한 기능을 외부 라이브러리 없이 구현해야 했습니다.
- **Action** — Vanilla JS + IIFE 패턴으로 컴포넌트를 구성하고, Meeus 공식으로 음력 변환을 직접 구현했으며, `hashchange` 이벤트 기반 라우터를 직접 작성했습니다.
- **Result** — `index.html` 파일 하나만으로 설치·빌드 과정 없이 실행되는 완결된 일정 관리 앱을 완성했습니다.

---

## 폴더 구조

```
index.html
css/
  main.css
js/
  app.js              # 라우팅, 초기화, accent 색상 적용
  store.js            # 상태 관리 (localStorage 연동)
  components/
    navBar.js
    scheduleInput.js  # 일정 입력 / 수정 폼
    scheduleModal.js
    dailyList.js      # To-Do / Someday 리스트
    weeklyCalendar.js # 이번 주 달력 (Main 페이지)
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
    lunarUtils.js     # 양력 → 음력 변환 (Meeus 공식)
    holidayUtils.js   # 한국 공휴일 계산
    notificationUtils.js
    storage.js        # localStorage 래퍼
```
