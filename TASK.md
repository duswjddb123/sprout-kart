# TASK: 테스트용 오토파일럿(T키) 모드 및 이상 감지 로깅 추가

## 주의 사항 (보안 및 범위)
- 현재 `todo-app` 프로젝트 폴더 안에서만 작업할 것.
- `.env` 등 민감한 파일은 절대 읽거나 수정하지 말 것.
- 파일 삭제(`rm`/`del`), 신규 패키지 설치, 기존 레이싱 물리/트랙 로직의 불필요한 변경은 하지 말 것.
- 수정 후 `npm run build` (`tsc --noEmit && vite build`)가 에러 없이 통과해야 함.

## 목표
개발/테스트 중 수동 조작 없이도 카트가 트랙을 자동 주행하면서 정체/벽 끼임, 트랙 이탈, 랩 카운터 오류, 런타임 에러를 정확히 감지할 수 있는 **오토파일럿 모드(T키 토글)**를 추가한다.

## 상세 요구사항

### 1. T키 오토파일럿 토글
- `KeyT` 입력으로 플레이어 카트의 오토파일럿 모드를 ON/OFF 토글한다 (`event.repeat` 무시, `input`/`textarea`/`select` 포커스 시 무시).
- `src/game/engine.ts` (필요 시 별도 경량 헬퍼 모듈 `src/game/autopilot.ts` 생성 가능)에서 관리한다.
- 토글 시 콘솔에 명확히 출력한다:
  - `[AUTOPILOT] ON` / `[AUTOPILOT] OFF` (현재 `x, y, z, s, lap, segment` 포함)
- 자동 QA 확인 편의를 위해 `document.body.dataset.autopilot = "on" | "off"`를 동기화한다.

### 2. 트랙 중앙선(웨이포인트) 추종 주행
- 오토파일럿이 ON이고 `state === "RACING"` 및 카운트다운 종료(`this.countdown <= 0`) 상태이며 피트 진입/애니메이션/완주 상태가 아닐 때, 플레이어 카트의 입력(`DriveInput`)을 오토파일럿 조향 로직으로 대체한다.
- 트랙 중앙선(`runtime.samples` / `frameAt` / `projectNear`)의 전방 웨이포인트를 바라보도록 조향한다.
  - 기존 `aiDriveInput`을 그대로 써도 되나, 가급적 트랙 중앙(`lateral ≈ 0`)을 안정적으로 추종하도록 전방 룩어헤드 기반 조향(필요시 `brake: false`)을 구성한다.
- 사용자가 직접 방향키나 조작 버튼을 누르지 않아도 출발~완주까지 자동 주행되어야 한다.

### 3. 이상 감지 및 콘솔 로그 출력
오토파일럿 주행 중 아래 항목을 감시하고, 조건이 충족되면 **현재 좌표(`x, y, z`), 트랙 진행거리(`s`/`length`), 횡방향 편차(`lateral`), 속도(`speed`), 랩 수(`lapsCompleted`), 구간 정보(`segmentIndex`, `segmentCount`, `progressPct`)**를 콘솔 로그로 명확하게 출력한다.

1. **정체 / 벽 끼임 (3초 이상 전진 불가)**
   - 마지막 정상 전진 시점 대비 **3.0초 이상** 실질적인 전방 이동(유클리드 거리 및 `s` 증가 모두 정체 기준 이하)이 없으면 `console.error("[AUTOPILOT][STALL]", ...)`로 출력한다. (도배 방지를 위해 동일 정체 상태에서는 약 1~2초 간격으로 재출력)
   - 기존 `tickUnstuck` 자동 탈출 로직이 정체를 숨겨버리지 않도록, `tickUnstuck`이 발동하거나 발동 직전에 반드시 `[AUTOPILOT][UNSTUCK]` 또는 `[AUTOPILOT][STALL]` 로그를 남긴다.

2. **트랙 밖 이탈**
   - `boundaryAt(runtime, body.s)`(또는 트랙 반폭 기준)를 기준으로 카트의 `lateral`이 허용 경계(`leftOffset`/`rightOffset`) 밖으로 벗어나면 `console.error("[AUTOPILOT][OFF_TRACK]", ...)`로 출력한다. (1초 이상 쿨다운 또는 상태 진입 시 1회 출력)
   - 트랙 표면 높이(`frame.y`) 대비 비정상적인 낙하/이탈(`body.y < frame.y - 5` 등)도 함께 감지하여 로그에 `dy`를 표시한다.

3. **랩 카운터 이상**
   - 직전 프레임과 비교해 `s`가 결승선을 통과(예: `prevS > length * 0.8 && currS < length * 0.2`)했는데 `lapsCompleted`가 증가하지 않으면 `console.error("[AUTOPILOT][LAP_ANOMALY]", ...)`로 원인(`lapReady`, `prevS`, `currS`, `prevLap`, `currLap`, 좌표, 구간 정보)을 출력한다.
   - `lapsCompleted`가 2 이상 한 번에 뛰거나 감소하는 경우에도 `console.error("[AUTOPILOT][LAP_ANOMALY]", ...)`를 출력한다.
   - 정상적으로 랩이 오르면 `console.log("[AUTOPILOT][LAP]", ...)`, 완주하면 `console.log("[AUTOPILOT][FINISH]", ...)`를 출력한다.

4. **콘솔 / 런타임 에러**
   - 오토파일럿 활성 중 발생한 처리되지 않은 에러를 식별할 수 있도록 `window`의 `error` / `unhandledrejection` 발생 시 현재 카트 좌표·랩·구간 정보를 함께 `console.error("[AUTOPILOT][ERROR]", ...)`로 출력한다. (리스너 중복 등록 방지 및 dispose 시 정리)

5. **주기적 상태 로그**
   - 오토파일럿 주행 중 3초마다 1회 `console.log("[AUTOPILOT][STATUS]", ...)`로 `x, y, z, s, length, lap, lapReady, segment, lateral, speed, wrongWay, progressPct`를 출력해 정상 주행 여부를 추적할 수 있게 한다.

### 4. 완료 기준
- `T`키를 누르면 오토파일럿이 토글되고 `document.body.dataset.autopilot`과 콘솔 로그가 갱신됨.
- 기존 수동 조작 및 AI 차량 동작은 오토파일럿 OFF 시 기존과 동일함.
- `npm run build` 성공.
