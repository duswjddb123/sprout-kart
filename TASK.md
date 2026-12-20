# TASK: QA 1회차 결과 수정 (아이템 선택 바 겹침 버그 + 오토파일럿 텔레메트리 보강)

## 주의 사항 (보안 및 범위)
- 현재 `todo-app` 프로젝트 폴더 안에서만 작업할 것.
- `.env` 등 민감한 파일은 절대 읽거나 수정하지 말 것.
- 파일 삭제(`rm`/`del`), 신규 패키지 설치, 터미널 명령 실행은 하지 말 것 (빌드 검증은 호출자가 직접 진행).

## QA 1회차 발견 사항 (`village` 트랙, 770×722 뷰포트, `LAP 1/3` → `LAP 2/3` / `01:36.5`)

### 버그 1: 7-클로버 아이템 선택 바(`.item-sheet`)와 하단 조작 버튼(`.controls`) 겹침
- **증상**: `LAP 1/3` ~ `00:52.7`에 클로버 7개 수집 후 하단에 뜬 `.item-sheet`("클로버 7개 · 달리면서 하나를 고르세요" / "원숭이 장난" / "늑대 떼몰이")가 하단 조작 버튼(`◀ A`, `▶ D`, `↺ 후방 R`, `BRAKE S`) 뒤로 가려짐. 특히 `↺ 후방 R` 버튼이 `"늑대 떼몰이"` 설명(`2초 추격 후 대상 2.5초 정지`)을 덮고 있으며, `"원숭이 장난"` 텍스트가 어절 중간에서 줄바꿈(`원숭이 장` / `난`)됨.
- **원인**:
  - `src/style.css` L296~L309에서 `.item-sheet`의 `bottom`이 `calc(96px + env(safe-area-inset-bottom))`로 고정되어 있음.
  - 반면 `.controls`(L638~L703)는 `padding-bottom: 12px` 위에 `.brake-stack`(`.brake-btn` `clamp(82px, 14vw, 120px)` + `gap: 8px` + `.rear-btn` `clamp(32px, 5vw, 40px)`)이 쌓여 총 높이가 약 140~184px이고, `.steer-pad`는 `.ctrl-btn` 높이 + 패딩으로 약 102~130px임.
- **수정 지침 (`src/style.css`)**:
  - `.item-sheet`를 `.controls`의 최대 높이 위로 충분히 올릴 것: 예) `bottom: calc(clamp(150px, 21vw, 192px) + env(safe-area-inset-bottom));` (뷰포트 770px에서 `21vw ≈ 162px`, `brake-stack` 상단 약 164px이므로 약 `clamp(160px, 22vw, 196px)` 등 확실히 겹치지 않도록 계산).
  - `.item-sheet`에 `z-index: 9;`를 추가하고, 좁은 화면(예: `@media (max-width: 820px)`)에서도 카드 텍스트가 깨지지 않도록 `.item-card strong`에 `white-space: nowrap;` 또는 카드 내부 `flex-direction: column; align-items: flex-start; text-align: left;`를 적용할 것.
  - `.item-sheet`의 `flex-wrap` 또는 상단 라벨 정렬을 깔끔하게 정리해 `"원숭이 장난"`, `"늑대 떼몰이"` 이름과 설명이 가려지지 않고 한눈에 보이게 할 것.

### 보강 2: 오토파일럿 QA 텔레메트리 DOM 패널 추가 (브라우저 자동 감시용)
- **원인**: 현재 브라우저 자동 감시 도구(`webview_browser`)는 `console.log`/`console.warn` 직접 수집을 지원하지 않아 `[AUTOPILOT][STATUS]`, `[STALL]`, `[OFF_TRACK]`, `[LAP_ANOMALY]`, `[UNSTUCK]` 로그의 상세 좌표값을 직접 확인할 수 없음.
- **수정 지침 (`src/game/autopilot.ts`)**:
  - 기존 `console.log` / `console.error` 출력은 그대로 유지한다.
  - 오토파일럿이 `ON`일 때만 화면 상단 중앙(`top: 8px; left: 50%; transform: translateX(-50%); z-index: 12; pointer-events: none;`)에 **작고 반투명한 QA 텔레메트리 배지**(`[data-testid="autopilot-hud"]`)를 표시한다. (`OFF`일 때는 숨김/제거.)
  - 배지에는 최소한 아래 정보를 실시간(약 0.25~0.5초마다 갱신, 매 프레임 DOM 리플로우 방지) 표시한다:
    - 현재 좌표(`x, y, z`), 진행거리(`s/length`, `progressPct%`), 횡편차(`lat`), 속도(`speed`), 랩(`lap/ready`), 구간(`seg`), 역주행 여부(`wrongWay`)
    - 누적 이상 카운트: `STALL`, `OFF_TRACK`, `UNSTUCK`, `LAP_ANOMALY`, `ERROR`
    - 최근 발생 이벤트/이상 메시지 1~2줄(있을 경우)
  - 추가로 `document.body.dataset`에 아래 속성을 동기화해 자동 QA가 쉽게 판독할 수 있게 한다:
    - `autopilot`: `"on" | "off"`
    - `autopilotStalls`, `autopilotOffTracks`, `autopilotUnstucks`, `autopilotLapAnomalies`, `autopilotErrors`, `autopilotLap`, `autopilotProgress`, `autopilotLastEvent`
  - `dispose()` 시 DOM 요소도 깔끔히 제거한다.

## 완료 기준
- 기존 오토파일럿 주행 로직은 그대로 유지.
- `src/style.css`에서 `.item-sheet`가 어떤 버튼(`◀ A`, `▶ D`, `↺ 후방 R`, `BRAKE S`)과도 겹치지 않음.
- `src/game/autopilot.ts`에서 오토파일럿 ON 시 `[data-testid="autopilot-hud"]` 배지와 `body.dataset` 카운터가 실시간 갱신됨.
- TypeScript 타입 에러 없음.
