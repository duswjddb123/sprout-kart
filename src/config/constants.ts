export type CharacterId = "bear" | "hamster" | "bull" | "tanuki";
export type TrackId = "village" | "forest" | "ice" | "mine" | "tutorial";
export type GameState = "MENU" | "RACING" | "PIT_ENTRY_EXPRESS" | "PIT_ENTER_VIDEO" | "PIT_MENU" | "PIT_TIRE_ANIM" | "PIT_CHAR_ANIM" | "PIT_EXIT_EXPRESS" | "PIT_EXIT_VIDEO" | "FINISH";

export function isPitLocked(state: GameState): boolean {
  return state === "PIT_MENU" || state === "PIT_TIRE_ANIM" || state === "PIT_CHAR_ANIM";
}

export function isPitExpress(state: GameState): boolean {
  return state === "PIT_ENTRY_EXPRESS" || state === "PIT_EXIT_EXPRESS" || state === "PIT_ENTER_VIDEO" || state === "PIT_EXIT_VIDEO";
}

export function isPitCutscene(state: GameState): boolean {
  return state === "PIT_ENTER_VIDEO" || state === "PIT_EXIT_VIDEO";
}
export type DriveMode = "NORMAL" | "DRIFTING" | "DRIFT_BOOST";

export const TIMESTEP = {
  fixed: 1 / 60,
  maxDt: 0.05,
} as const;

export const GLOBAL_SPEED_SCALE = 0.7;
export const SPEED = {
  base: 36,
  accel: 28,
  brakeDecel: 52,
  brakeRatio: 0.3,
} as const;
/** BRAKE 0.5초 동안 진입 속도의 70%를 줄여 30%까지 내린다. 최저 35 km/h. */
export const BRAKE_RAMP_SEC = 0.5;
export const BRAKE_REMAIN_RATIO = 0.3;
export const BRAKE_MIN_KMH = 35;
export const GUARD_ULT_CHARGE = 20;
export const SHIELD_MAX_CHARGES = 2;
export const SHIELD_DURATION_SEC = 1.5;
export const SHIELD_BADGE_SEC = 1;
export const HOMING_A_MIN_M = 5;
export const HOMING_A_MAX_M = 90;
export const HOMING_A_APPROACH_SEC = 1.15;
export const HOMING_A_WARN_SEC = 1.2;
export const HOMING_A_HIT_RADIUS_M = 1.85;
export const BULL_A_WARN_SEC = 0.35;
/** 주행 속도의 유일한 기준. TRACK_LENGTH는 코스 길이 유지를 위해 SPEED.base를 그대로 쓴다. */
export const DRIVE_SPEED = SPEED.base * GLOBAL_SPEED_SCALE;

/** 1.00배(감속 없음)로 한 바퀴가 40초. 36m/s × 40s = 1440m. */
export const LAP_SECONDS = 40;
export const TRACK_LENGTH = SPEED.base * LAP_SECONDS;
/** 솔로 튜토리얼 1바퀴 훈련 코스. 레이스 맵 1440m와 분리해 드리프트 호를 넉넉히 확보한다. */
export const TUTORIAL_TRACK_LENGTH = 1440;
/** 예전 18m/s = 120km/h 눈금을 유지해서, 두 배가 된 속도는 약 240km/h로 보인다. */
export const HUD_KMH_PER_MPS = 120 / 18;

export const WRONG_WAY = {
  dot: -0.35,
  hold: 0.45,
} as const;

export const STEER = {
  rate: 2.2,
  penaltyDelay: 2,
  penaltyRatio: 0.9,
  neutralReset: 0.12,
  penaltyLerp: 8,
} as const;
/** 플레이어 일반 주행 좌우 조향 각속도 배율. AI·드리프트에는 쓰지 않는다. */
export const PLAYER_NORMAL_STEER_SCALE = 0.5;
/** 스와이프 조향 중앙 데드존(px). 미세 떨림을 직진으로 본다. */
export const SWIPE_STEER_DEADZONE_PX = 9;
/** 스와이프가 최대 조향(±1)에 도달하는 거리(px). */
export const SWIPE_STEER_MAX_PX = 62;
/** 아날로그 조향을 좌/우 홀드로 볼 최소 절댓값. */
export const SWIPE_STEER_BOOL_MIN = 0.12;
/** 플레이어 드리프트 중 조향 각속도 배율. 급커브 선회를 기존 수준으로 유지한다. */
export const PLAYER_DRIFT_STEER_SCALE = 1;

export const DRIFT_CHARGE_SEC = 0.7;
export const DRIFT_BOOST_SEC = 2.0;
/** 직전 적용 배율 0.65에 0.60을 곱한 현재 드리프트 각도 배율. */
export const DRIFT_ANGLE_SCALE = 0.65 * 0.6;

/** 드리프트 0.7초(0.80배) 유지 시 → 부스트 2.0초(1.25배). 각도 배율은 직전 적용값의 60%. */
export const DRIFT = {
  duration: DRIFT_CHARGE_SEC,
  slowBase: 0.8,
  boostDuration: DRIFT_BOOST_SEC,
  boostMul: 1.25,
  boostEnd: 1,
  retriggerCooldown: 0.25,
  steerMultiplier: 1.36 * DRIFT_ANGLE_SCALE,
  slip: 0.58 * DRIFT_ANGLE_SCALE,
} as const;

/** 드리프트 감속 강제 종료. 드리프트/조향이 풀리거나 이 시간을 넘기면 즉시 해제한다. */
export const MAX_DRIFT_HOLD_SEC = 0.75;

/** 드리프트 유지 시간 기반 3단계 차지. 해제 시 티어별 미니 터보. */
export const DRIFT_CHARGE = {
  tier1: DRIFT_CHARGE_SEC * 0.33,
  tier2: DRIFT_CHARGE_SEC * 0.66,
  tier3: DRIFT_CHARGE_SEC,
  maxHold: MAX_DRIFT_HOLD_SEC,
  turbo1Mul: 1.18,
  turbo1Sec: 0.65,
  turbo2Mul: 1.28,
  turbo2Sec: 1,
  turbo3Mul: 1.38,
  turbo3Sec: 1.35,
  color1: 0x00e5ff,
  color2: 0xff9f1c,
  color3: 0xd946ef,
} as const;

export const LAND_BOOST_MUL = 1.15;
export const LAND_BOOST_SEC = 0.55;
export const BOOST_FOV_ADD_DEG = 12;
export const BOOST_FOV_LAMBDA = 8;
export const WILLY_PITCH_DEG = 5;
export const VISUAL_ROLL_STEER_DEG = 8;
export const VISUAL_ROLL_DRIFT_DEG = 12 * DRIFT_ANGLE_SCALE;
export const VFX_LITE_SCALE = 0.38;
export const VFX_HEATSAVE_SCALE = 0.28;
export const HEAT_SAVE_STORAGE_KEY = "lucky_sprout_heat_save";
export const MOBILE_FPS_CAP = 60;
export const MOBILE_HEATSAVE_FPS_CAP = 45;
export const MOBILE_IDLE_FPS_CAP = 18;
export const MOBILE_SIM_HZ = 60;
export const DPR_HARD_CAP = 1.5;
export const DPR_ADAPTIVE_FLOOR = 1.2;
export const DPR_ADAPTIVE_FRAME_MS = 22;
export const NET_POSE_HZ = 18;
export const NET_EXTRAPOLATE_MAX_SEC = 0.12;
export const NET_INTERP_DELAY_SEC = 0.08;
export const DPR_ADAPTIVE_HOLD_SEC = 1.5;
export const MOBILE_DPR_CAP = 1;
export const MOBILE_DPR_FLOOR = 0.85;
export const PC_DPR_CAP = DPR_HARD_CAP;
export const PC_IGPU_DPR_CAP = DPR_HARD_CAP;
export const PC_IGPU_DPR_FLOOR = DPR_ADAPTIVE_FLOOR;
export const PC_FPS_CAP = 60;
export const MOBILE_CAMERA_FAR = 320;
export const PC_IGPU_CAMERA_FAR = 1400;
export const PC_CAMERA_FAR = 2800;
export const PC_SHADOW_MAP = 1024;
export const PC_IGPU_SHADOW_MAP = 512;
export const HUD_TEXT_HZ = 12;
export const MINIMAP_HZ = 12;
export const SKID_SEGMENT_MAX = 240;
export const SHOCKWAVE_SEC = 0.28;
export const TECH_BADGE_SEC = 0.9;
export const ITEM_VFX_LITE_SCALE = 0.38;
export const ITEM_ROULETTE_SEC = 0.65;
export const ITEM_LOCKON_SEC = 0.7;
export const ITEM_HITSTOP_SEC = 0.055;
export const ITEM_HIT_SHAKE_SEC = 0.18;
/** 피격 스핀 공통 기준: 0.9초 동안 2바퀴, 마지막 20%만 감속해 정면으로 복귀. */
export const ITEM_HIT_SPIN_SEC = 0.9;
export const HIT_SPIN_TURNS = 2;
export const HIT_SPIN_EASE_START = 0.8;
export const ITEM_HIT_HOP_M = 1.35;
export const ROSE_VIGNETTE_SEC = 0.35;
export const ROSE_SPLASH_SEC = 2.5;
export const CLOVER_AWAKEN_MUL = 1.25;
export const CLOVER_AWAKEN_SEC = 1.2;
export const REAR_WARN_SEC = 1.0;
/** 레이스 GO 직후 그리드 밀집으로 뜨는 후방 `!` 경고를 잠시 숨긴다. 스킬 `⚡` 경고는 그대로 둔다. */
export const REAR_WARN_START_GRACE_SEC = 2.0;
export const INTRO_CAM_SEC = 2.2;
export const FINAL_LAP_BANNER_SEC = 1.4;
export const CEREMONY_SEC = 2.8;

export const COLLISION = {
  wallRetain: 0.65,
  grazeDrag: 1.85,
  kartCooldown: 0.2,
  kartRestitution: 1.15,
  separationBias: 1.04,
  /** 카트끼리 부딪힌 뒤 1초 동안 곱하는 속도. */
  bumpSlow: 0.9,
  bumpTime: 1,
} as const;

export const JUMP = {
  airTime: 1.15,
} as const;

export const PICKUP = {
  goal: 7,
  roseLoss: 2,
  roseSlow: 0.9,
  roseSlowTime: 2,
  gust: 1.25,
  gustTime: 2.5,
  dash: 1.45,
  dashTime: 1.2,
  shieldTime: 6,
  gripTime: 4,
  bumperTime: 7,
  snare: 0.7,
  snareTime: 1,
  freezeTime: 1,
  bloom: 0.85,
  bloomTime: 1.5,
  bloomRadius: 18,
  mist: 0.82,
  mistTime: 2,
  respawn: 10,
} as const;

export const ITEMS = [
  { id: "gust", name: "순풍", detail: "2.5초 동안 속도 +25%" },
  { id: "dash", name: "질주", detail: "1.2초 동안 속도 +45%" },
  { id: "shield", name: "꽃방패", detail: "6초 동안 공격과 감속을 막음" },
  { id: "bumper", name: "강철 범퍼", detail: "7초 동안 나는 안 밀리고 상대만 튕김" },
  { id: "snare", name: "앞차 걸기", detail: "바로 앞 카트 1초 속도 -30%" },
  { id: "freeze", name: "선두 정지", detail: "1위 카트 1초 정지. 내가 1위면 2위" },
  { id: "tires", name: "새 타이어", detail: "닳은 속도를 100%로 회복" },
  { id: "grip", name: "안정 핸들", detail: "4초 동안 조향 감속 없음" },
  { id: "bloom", name: "꽃바람", detail: "주변 카트를 밀치고 1.5초 -15%" },
  { id: "mist", name: "도토리 안개", detail: "다른 카트 전부 2초 -18%" },
] as const;

export type ItemId = (typeof ITEMS)[number]["id"];

export type CloverRewardId =
  | "hyper_turbo"
  | "tire_patch"
  | "gold_shield"
  | "skill_overclock"
  | "ult_pack"
  | "clover_magnet"
  | "rose_drop"
  | "drift_overdrive"
  | "tire_cool"
  | "slipstream";

export interface CloverRewardDef {
  id: CloverRewardId;
  name: string;
  icon: string;
  categoryTag: string;
  shortHudDesc: string;
  codexDesc: string;
  accentColor: string;
}

/** 7클로버 보상 10종. 화면에는 중복 없는 2장만 제시한다. */
export const CLOVER_REWARDS: readonly CloverRewardDef[] = [
  { id: "hyper_turbo", name: "하이퍼 터보", icon: "⚡", categoryTag: "⚡가속", shortHudDesc: "3초 +30%", codexDesc: "3.0초 동안 속도 +30%. 황금·청록 배기 불꽃이 강해진다. 총 속도 배율 상한 1.65배.", accentColor: "#F5C542" },
  { id: "tire_patch", name: "퀵 타이어 패치", icon: "🛞", categoryTag: "🛞타이어", shortHudDesc: "타이어 +35%", codexDesc: "즉시 타이어 체력 +35%(최대 100%). 15초 주기 마모 타이머를 0초로 리셋한다.", accentColor: "#5C626B" },
  { id: "gold_shield", name: "행운의 황금 보호막", icon: "🛡️", categoryTag: "🛡️방어", shortHudDesc: "A·장미 1회 방어", codexDesc: "최대 6.0초 황금-에메랄드 보호막. A 일반 스킬 또는 빨간 장미 1회를 막고 파괴된다. Z 필살기는 관통한다.", accentColor: "#F5C542" },
  { id: "skill_overclock", name: "스킬 오버클럭", icon: "⏱️", categoryTag: "⏱️스킬", shortHudDesc: "A 쿨 즉시 초기화", codexDesc: "A 고유 스킬 쿨타임을 즉시 0으로 만들고, 다음 1회 A 사용 시 쿨타임을 3.0초 단축한다.", accentColor: "#00E5FF" },
  { id: "ult_pack", name: "필살기 에너지팩", icon: "🔥", categoryTag: "🔥필살기", shortHudDesc: "Z 게이지 +30%", codexDesc: "Z 필살기 게이지 +30%(최대 100%). 이미 Z 발동 중이거나 게이지가 100%면 2.5초 속도 +22%로 바뀐다.", accentColor: "#E74C3C" },
  { id: "clover_magnet", name: "슈퍼 클로버 자석", icon: "🧲", categoryTag: "🧲수집", shortHudDesc: "4 KM 자동 수집", codexDesc: "5.0초 동안 반경 4 카트미터 안 클로버를 에메랄드 빛줄기로 끌어당겨 자동 수집한다.", accentColor: "#2ECC71" },
  { id: "rose_drop", name: "가시 장미 3연 투하", icon: "🌹", categoryTag: "🌹함정", shortHudDesc: "뒤 장미 3개", codexDesc: "카트 뒤 2.2 카트미터에 1×1 카트미터 장미 3송이를 좌·중·우로 설치한다. 12초 후 사라지고 시전자는 0.8초 면역.", accentColor: "#E74C3C" },
  { id: "drift_overdrive", name: "드리프트 오버드라이브", icon: "🌪️", categoryTag: "🌪️코너", shortHudDesc: "드리프트 0.4초", codexDesc: "7.0초 동안 드리프트 발동 시간이 0.7초에서 0.4초로 줄고, 드리프트 부스트에 속도 +12%가 더해진다.", accentColor: "#00E5FF" },
  { id: "tire_cool", name: "타이어 냉각 코팅", icon: "❄️", categoryTag: "❄️내구", shortHudDesc: "마모·벽 피해 정지", codexDesc: "15.0초 동안 주기 마모와 벽 충돌 타이어 손실이 멈추고 순항 속도 +10%. 바퀴에 청백 냉각 링이 돈다.", accentColor: "#8FD3F4" },
  { id: "slipstream", name: "추격 슬립스트림", icon: "💨", categoryTag: "💨역전", shortHudDesc: "추격 가속 + 벽 면역", codexDesc: "4.5초 동안 1등이 아니면 속도 +26%(전방 15m 라이벌 추격 시 최대 +34%), 1등이면 +18%. 유지 중 벽 충돌 -50% 감속을 1회 막는다.", accentColor: "#F1C40F" },
];

export const CLOVER_HYPER_SEC = 3;
export const CLOVER_HYPER_MUL = 1.3;
export const CLOVER_TIRE_PATCH = 35;
export const CLOVER_SHIELD_SEC = 6;
export const CLOVER_OVERCLOCK_CUT_SEC = 3;
export const CLOVER_ULT_PACK = 30;
export const CLOVER_ULT_FALLBACK_SEC = 2.5;
export const CLOVER_ULT_FALLBACK_MUL = 1.22;
export const CLOVER_MAGNET_SEC = 5;
export const CLOVER_MAGNET_KM = 4;
export const CLOVER_ROSE_DROP_BACK_KM = 2.2;
export const CLOVER_ROSE_DROP_LIFE_SEC = 12;
export const CLOVER_ROSE_DROP_IMMUNE_SEC = 0.8;
export const CLOVER_DRIFT_OVERDRIVE_SEC = 7;
export const CLOVER_DRIFT_OVERDRIVE_CHARGE_SEC = 0.4;
export const CLOVER_DRIFT_OVERDRIVE_BONUS = 1.12;
export const CLOVER_TIRE_COOL_SEC = 15;
export const CLOVER_TIRE_COOL_CRUISE = 1.1;
export const CLOVER_SLIPSTREAM_SEC = 4.5;
export const CLOVER_SLIPSTREAM_CHASE = 1.26;
export const CLOVER_SLIPSTREAM_CATCH = 1.34;
export const CLOVER_SLIPSTREAM_LEAD = 1.18;
export const CLOVER_SLIPSTREAM_RANGE_M = 15;

export function getCloverReward(id: string): CloverRewardDef | undefined {
  return CLOVER_REWARDS.find((item) => item.id === id);
}

export const CLOVER_RESPAWN_SEC = 0.5;
export const CLOVER_DISAPPEAR_ON_PICKUP = true;
export const CLOVER_SPAWN_MULTIPLIER = 1.5;
/** 직전 실측 클로버 수에 한 번 더 곱하는 이번 증량 배율. */
export const CLOVER_DENSITY_BOOST = 1.5;
export const ROSE_COUNT_MULTIPLIER = 1.5;
/** 트랙 장미·클로버 시각/판정 한 변. 1 카트미터. */
export const ITEM_FOOTPRINT_KM = 1;
export const ITEM_CLEAR_KM = 1.5;
export const ROSE_RESPAWN_SEC = 2.0;
export const PITS_PER_LAP = 4;
export const PIT_COUNT = 4;
export const PIT_HUB_RADIUS = 22;
/** 메인 트랙 바운딩 박스와 피트 허브 사이 최소 이격. */
export const PIT_HUB_SAFE_GAP = 600;
/** 피트 허브 격리 좌표의 최소 절대값. 예: (1200, 0, 1200). */
export const PIT_HUB_SAFE_ORIGIN = 1200;
export const PIT_ROAD_WIDTH = 12;
export const PIT_GATE_OPEN_WIDTH = PIT_ROAD_WIDTH + 1.84 * 1.2;
export const KART_TOTAL_CHAR_HEIGHT = 1.53;
export const SIDE_FENCE_HEIGHT = Math.max(2, KART_TOTAL_CHAR_HEIGHT * 1.05);
export const ROAD_SURFACE_LIFT = 0.08;
export const TERRAIN_CARVE_DEPTH = 1.5;
export const KART_BODY_WIDTH = 1.84;
export const KART_BODY_LENGTH = 2.24;
/**
 * 1 KartMeter = 클로버너구리 절차 카트의 bounding Z.
 * 앞 범퍼 z≈1.32, 꼬리 끝 z≈-1.14, scale 1. 길이 2.46.
 */
export const KART_METER = 2.46;
/**
 * 1 KartMeter. 물리 충돌 직경 `KART_BODY_WIDTH`(반경 0.92)와 동일.
 * 절차 카트 바퀴 외곽은 bear 1.24m / bull 1.54m, GLB는 max span 1.75m로 정규화된다.
 * 트랙 클리어런스·충돌과 같은 설계 폭을 필살기 규격의 기준으로 쓴다. 20 KM ≈ 36.8m.
 */
export const KART_METER_M = KART_BODY_WIDTH;
export function kartMeters(n: number): number {
  return n * KART_METER_M;
}
export const ITEM_FOOTPRINT_M = kartMeters(ITEM_FOOTPRINT_KM);
export const ITEM_RADIUS_M = ITEM_FOOTPRINT_M * 0.5;
export const ITEM_CLEAR_M = kartMeters(ITEM_CLEAR_KM);
export function giftPickupReach(kartRadius: number, bonus = 0): number {
  return ITEM_RADIUS_M + Math.max(0, kartRadius) + Math.max(0, bonus);
}
export const ROAD_CLEAR_GAP = KART_BODY_WIDTH * 3;
export const MIN_PASS_WIDTH = KART_BODY_WIDTH * 2.6;
export const UNSTUCK_SPEED_KMH = 20;
export const UNSTUCK_HOLD_SEC = 1.2;
export const UNSTUCK_OVERLAP_SEC = 0.35;
export const UNSTUCK_RESCUE_KMH = 70;
export const UNSTUCK_IMMUNE_SEC = 1.2;
export const UNSTUCK_PROGRESS_EPS = 0.002;
export const UNSTUCK_MOVE_EPS = 2;
export const PIT_ROAD_TARGET_SEC = 2.5;
export const PIT_ROAD_MAX_SEC = 3.0;
export const PIT_EXPRESS_BOOST_MULT = 1.7;
export const PIT_POST_MERGE_BOOST_MULT = 1.4;
export const PIT_POST_MERGE_BOOST_DECAY_SEC = 1.2;
export const PIT_EXPRESS_FAILSAFE_SEC = 2.95;
export const PIT_MAX_SLOPE_DEG = 16;
export const PIT_DECK_CLEARANCE_Y = 9.0;
export const PIT_NORM_POSITIONS = [0.16, 0.3, 0.85, 0.94] as const;
export const MAX_PIT_STOPS_PER_LAP = 1;
export const PIT_ENTRY_TARGET_SEC = 1.45;
export const PIT_ENTRY_MAX_SEC = 2.0;
export const PIT_ENTRY_MIN_SPEED_RATIO = 0.85;
export const PIT_TIRE_SWAP_DURATION_SEC = 3.0;
export const PIT_CHAR_SWAP_DURATION_SEC = 2.6;
export const PIT_EXIT_BOOST_MULT = 1.4;
export const PIT_EXIT_BOOST_HOLD_SEC = 2.0;
export const PIT_EXIT_BOOST_DECAY_SEC = 1.2;
export const USE_BLACKHOLE_PIT_TUNNEL = true;
export const PIT_TUNNEL_SIDE: "right" | "left" = "right";
export const PIT_TUNNEL_LANE_WIDTH = KART_BODY_WIDTH * 1.95;
export const PIT_PORTAL_INNER_WIDTH = KART_BODY_WIDTH * 1.95;
export const PIT_PORTAL_INNER_HEIGHT = KART_TOTAL_CHAR_HEIGHT * 2.45;
export const PIT_PORTAL_FRAME = 0.16;
export const PIT_APPROACH_CLEAR_OFFSET = 0;
export const PIT_FORK_PREVIEW_M = 28;
export const PIT_FORK_LANE_M = 54;
export const PIT_APPROACH_LENGTH = PIT_FORK_LANE_M;
export const PIT_FORK_LEAD = PIT_FORK_PREVIEW_M;
export const PIT_APPROACH_WIDTH = 21;
/** 피트 입구를 메인 차선 밖, 외곽 쪽으로만 추가로 여는 폭. 울타리·충돌·포털이 같이 쓴다. */
export const PIT_MOUTH_EXTRA = 6.0;
export const PIT_APPROACH_GAP = 1.2;
export const PIT_ENTRY_FUNNEL_EXTRA = 1.8;
export const PIT_SEPARATOR_HEIGHT = 1.65;
export const PIT_DIVIDER_HALF = 0.42;
export const PIT_WALL_MARGIN = 0.35;
export const PIT_TRIGGER_DEPTH = 9.5;
export const PIT_TRIGGER_INSIDE = 7.5;
export const PIT_TRIGGER_WIDTH_PAD = 4.2;
export const PIT_PORTAL_OPEN_M = 6.5;
export const PIT_VIDEO_PATH = "videos/pit-tunnel.mp4";
export const PIT_TUNNEL_PLAYBACK_RATE = 2.0;
export const PIT_TUNNEL_WHITEOUT_REAL_SEC = 0.35;
export const PIT_TUNNEL_DURATION_FALLBACK_SEC = 3.6;
export const PIT_TUNNEL_FALLBACK_MIN_SEC = 2.5;
export const PIT_TUNNEL_FALLBACK_PAD_SEC = 1.2;
export const PIT_TUNNEL_WHITEOUT_MIN_RATIO = 0.65;
export const PIT_VIDEO_FALLBACK_SEC = 2.8;
export const PIT_VIDEO_FALLBACK_PAD_SEC = 1.0;
export const PIT_WHITEOUT_TAIL_SEC = 0.35;
export const PIT_WHITEOUT_MIN_START_SEC = 1.35;
export const PIT_ENTER_WHITEOUT_FADE_SEC = 0.3;
export const PIT_EXIT_WHITEOUT_FADE_SEC = 0.35;
export const PIT_EXIT_FLASH_SEC = 0.15;
export const PIT_EXIT_BUFF_DURATION = 3.0;
export const PIT_EXIT_SPEED_BONUS = 0.3;
export const FORK_MAIN_CLEAR_WIDTH = 18;
export const AI_WALL_CLEAR_M = 2.5;
export const PIT_SIGN_GANTRY_AHEAD = 28;
export const PIT_DIVIDER_START_AHEAD = PIT_FORK_PREVIEW_M;
export const PIT_SIGN_PREVIEW_AHEAD = 45;
export const WALL_PENALTY_COOLDOWN_SEC = 0.6;
export const WALL_PENALTY_IMMUNE_SEC = 3;
export const WALL_SAFE_INSET = 0.35;
export const WALL_PUSH_IN_MARGIN = 0.48;
export const KNOCKBACK_IMPULSE = 11.5;
export const WALL_KNOCK_SEC = 0.3;
export const WALL_BOUNCE_RETAIN = 0.8;
export const WALL_BOUNCE_MIN_KMH = 35;
export const WALL_BOUNCE_SLOW_SEC = 1;
export const WALL_BOUNCE_SLOW_MUL = 0.5;
export const BRAKE_GUARD_SPARK_SEC = 0.35;
export const BRAKE_GUARD_BADGE_SEC = 1;
export const WALL_BOUNCE_LATERAL_MAX = 4.2;
export const WALL_YAW_MAX_DEG = 14;
/** 벽에서 안쪽으로 튕겨 나오는 최대 이탈 각도. */
export const WALL_BOUNCE_MAX_ANGLE_DEG = 14;
/** 벽 파고듦 방지용 최소 안쪽 밀어냄 거리(m). */
export const WALL_BOUNCE_PUSH_OUT = 0.3;
/** 충돌 시 카트 정면을 트랙 접선으로 맞추는 보정 비율(0~1). */
export const WALL_HEADING_ALIGN_FACTOR = 0.58;
/** 얕은 스침일 때 보존하는 속도 비율. 정면 충돌은 WALL_BOUNCE_RETAIN까지 내려간다. */
export const WALL_BOUNCE_SPEED_KEEP = 0.94;
export const SUSPENSION_Y_LAMBDA = 16;
export const SUSPENSION_PITCH_LAMBDA = 11;
export const SUSPENSION_ROLL_LAMBDA = 12;
export const GROUND_FOLLOW_LAMBDA = 18;
export const GROUND_FOLLOW_DOWN_LAMBDA = 12;
export const DECAL_VISUAL_LIFT = 0.02;
export const WALL_SLIDE_RESTITUTION = 0.2;
export const CAMERA_WALL_CLEAR = 0.5;
export const CCD_SUBSTEP_DIST = 0.35;
export const CCD_MIN_SUBSTEPS = 2;
export const CCD_MAX_SUBSTEPS = 8;
export const PIT_MOUTH_WIDTH = KART_BODY_WIDTH * 2.6;
export const PIT_MOUTH_LENGTH = 9.5;
export const SHOW_PIT_KO_LABEL = true;
export const PIT_ARCH_INNER_WIDTH = KART_BODY_WIDTH * 3.5;
export const PIT_ARCH_INNER_HEIGHT = KART_TOTAL_CHAR_HEIGHT * 4.5;
export const PIT_BLACKHOLE_TOTAL_SEC = 2.8;
export const PIT_BLACKHOLE_BLACKOUT_HOLD_SEC = 0.15;
export const PIT_BLACKHOLE_FADEIN_SEC = 0.2;
export const PIT_EXIT_WARP_SEC = 1.1;
export const SHOW_ARCH_SUBTITLE = true;
export const BLACKHOLE_CAM_MAX_ROLL_DEG = 18;
export const BLACKHOLE_STAR_STREAK_COUNT = 280;
export const BLACKHOLE_SPIRAL_PARTICLE_COUNT = 360;
export const PIT_REENTRY_COOLDOWN_SEC = 3.5;
export const PIT_BOOST_CAP = 1.65;
export const SOFTLOCK_LEAVE_SEC = 1.5;
export const ANIMAL_ITEM_CAST_DURATION_SEC = 2.0;
export const WOLF_STUN_SEC = 2.5;
export const EAGLE_BOOST_MULT = 1.45;
export const EAGLE_BOOST_SEC = 3.5;
export const FROG_SHIELD_SEC = 5;
export const ELEPHANT_SLOW_MULT = 0.55;
export const ELEPHANT_SLOW_SEC = 3;
export const ELEPHANT_MAX_TARGETS = 3;
export const MONKEY_SPIN_SEC = 1.5;
export const MONKEY_TIRE_LOSS = 0.25;
export const MONKEY_TIRE_HEAL = 0.1;
export const FALLBACK_TIRE_HEAL = 0.15;
export const KART_WIDTH = 1.15;
export const CAM_HEIGHT = 2.92;
export const CAM_BACK_DIST = 6.55;
export const CAM_LOOK_AHEAD_DIST = 12;
export const CAM_LOOK_FORWARD = 8;
export const CAM_MIN_BACK_DIST = 3.2;
export const CAM_MIN_HEIGHT = 2.45;
export const CAM_MAX_HEIGHT = 3.45;
export const CAM_MIN_BACK = 5.7;
export const CAM_MAX_BACK = 7.5;
export const CAM_LOOK_LIFT = 1.1;
export const CAM_PITCH_ADD_DEG = 10;
export const CAM_PITCH_MAX_DEG = 55;
export const CAM_PREV_HEIGHT = 2.15;
export const CAM_PREV_BACK_DIST = 5.8;
export const CAM_LOOK_BLEND = 0.58;
export const CAM_BASE_FOV = 60;
export const CAM_BOOST_FOV = CAM_BASE_FOV + BOOST_FOV_ADD_DEG;

export const COLLISION_TEMP_SLOW_MULT = 0.85;
export const COLLISION_TEMP_SLOW_SEC = 2;
export const COLLISION_TIRE_DAMAGE = 5;
export const VEHICLE_COLLISION_TIRE_DAMAGE = 5;
export const WALL_COLLISION_TIRE_DAMAGE = 5;
export const COLLISION_TIRE_DAMAGE_COOLDOWN_SEC = 2;
export const HAMSTER_WALL_TIRE_DAMAGE = 10;
export const HAMSTER_KART_TIRE_DAMAGE = 10;
export const TANUKI_CLOVER_BOOST_SEC = 1;
export const TANUKI_CLOVER_BOOST_MUL = 1.2;
export const TANUKI_CLOVER_BOOST_COOLDOWN_SEC = 2;
export const TANUKI_ROSE_RELIEF = 0.3;
export const BULL_WALL_TIRE_DAMAGE = 6;
export const BULL_KART_TIRE_DAMAGE = 0;
export const BULL_KART_CHARGE_MUL = 1.3;
export const BULL_KART_CHARGE_SEC = 2;
export const BULL_KART_CHARGE_COOLDOWN_SEC = 2;
/** 리밸런스 전 뿔황소 기본속도. 이번 보정은 이 값의 ×1.15만 적용한다. */
export const BULL_BASE_SPEED_BEFORE = 0.88;
export const STANDARD_REF_SPEED = 0.94;
/** HUD km/h = DRIVE_SPEED × 배율 × HUD_KMH_PER_MPS = 168 × 배율. */
export const HUD_KMH_PER_SPEED_MUL = DRIVE_SPEED * HUD_KMH_PER_MPS;
/** 도토리햄을 제외한 챔피언 기본속도 상향. 비율 로직은 그대로 두고 베이스만 올린다. */
export const NON_HAMSTER_SPEED_BOOST_KMH = 9;
export const BEAR_TARGET_KMH = 175 + NON_HAMSTER_SPEED_BOOST_KMH;
export const TANUKI_TARGET_KMH = 173 + NON_HAMSTER_SPEED_BOOST_KMH;
export const BULL_TARGET_KMH = 170 + NON_HAMSTER_SPEED_BOOST_KMH;
/** 아이스 코스트 횡슬립. 0.5면 기존 미끄러짐의 절반. 그립은 이 값의 역수로 맞춘다. */
export const ICE_SLIP_KEEP = 0.5;
export const ICE_DRIFT_SLIP_MUL = 1.55;
export const ICE_MICRO_SLIDE_PLAYER = 0.24;
export const ICE_MICRO_SLIDE_AI = 0.08;
export const ICE_SLIP_ANGLE_MAX = 0.88;
export const ICE_GRIP_PLAYER_DRIFT = 1.72;
export const ICE_GRIP_PLAYER_STEER = 2.38;
export const ICE_GRIP_PLAYER_STRAIGHT = 3.45;
export const ICE_GRIP_AI = 5.4;
export function speedMulForHudKmh(kmh: number): number {
  return kmh / HUD_KMH_PER_SPEED_MUL;
}
export const MIN_TIRE_SPEED_FLOOR = 0.35;
export const WALL_COLLISION_COOLDOWN_SEC = 1.6;
export const COLLISION_SLOW_IMMUNITY_SEC = 2.5;
export const TIRE_WEAR_STEP_PERCENT = 15;
export const TIRE_WEAR_DECAY_RATE = 0.1;
/** 타이어 0%일 때 순항 속도 하한 = 카트 기본속도 × 0.57. */
export const TIRE_SPEED_FLOOR_RATIO = 0.57;
/** 타이어 100%→0%에서 속도 배율이 1.00→0.57로 내려가는 폭. */
export const TIRE_SPEED_WEAR_SPAN = 1 - TIRE_SPEED_FLOOR_RATIO;
export const TIRE_WEAR_MAX_STEPS = 6;
/** 실주행 15초마다 타이어 체력에서 빼는 주기(초). */
export const TIRE_PERIODIC_INTERVAL_SEC = 15;
/** 캐릭터별 15초 주기 타이어 차감량(%). 뺄셈만 사용한다. */
export const TIRE_WEAR_PER_15S_BY_CHAR = {
  bear: 6,
  tanuki: 8,
  hamster: 9,
  bull: 11,
} as const;
export function tireWearPer15s(id: CharacterId): number {
  return TIRE_WEAR_PER_15S_BY_CHAR[id];
}
export const KART_COLLISION_COOLDOWN_SEC = 1;
export const STACK_TEMP_COLLISION_SLOW = false;
export const CHASE_CAM_LOCK_HEADING = true;
export const CHASE_CAM_PITCH_DEG = 10;
export const CHASE_CAM_DIST = CAM_BACK_DIST;
export const CHASE_CAM_HEIGHT = CAM_HEIGHT;
export const CAM_GROUND_CLEARANCE = 2.8;
export const CAM_UPHILL_LIFT = 1.45;
export const REAR_CAM_HOLD_KEY = "c";
export const REAR_CAM_DIST = 8.2;
export const REAR_CAM_HEIGHT = 3.5;
export const REAR_LOOK_AHEAD = 6.5;
export const REAR_CAM_SNAP_SEC = 0.06;
export const KART_COLLISION_Y_GAP = 2.2;
export const TRACK_PROGRESS_SEARCH_WINDOW = 0.08;
export const TRACK_DECK_Y_TOLERANCE = 3.5;
export const DECK_B1_Y = -5.5;
export const DECK_1F_Y = 0;
export const DECK_2F_Y = 4.5;
export const DECK_3F_Y = 9.5;
export const MAX_TRACK_SLOPE_DEG = 18;
export const GRADE_CROSS_MIN_DY = 8.5;
export const TUNNEL_CLEARANCE = 9;
export const OCCLUDER_FADE_OPACITY = 0.3;
export const PHYSICS_MAX_SUBSTEP_DIST = 0.45;
export const WALL_SLIDE_MAX_ANGLE_DEG = 72;
export const WALL_HEADON_BOUNCE_SEC = 0.28;
export const WALL_BOUNCE_IMPULSE_SCALE = 0.35;
export const WALL_REBOUND_RESTITUTION = 0.42;
export const WALL_LAYER_Y_TOLERANCE = 2.5;
export const STAIR_BOOST_MULT = 1.35;
export const STAIR_BOOST_DURATION_SEC = 1.5;
export const STAIR_BOOST_COOLDOWN_SEC = 0.8;
export const START_STAIR_CLEAR_SEC = 10;
export const RAMP_LENGTH = 18;
export const RAMP_WIDTH = 8.4;
export const RAMP_HEIGHT = 1.55;
export const BLUE_RAMP_FLIGHT_SEC = 2.5;
export const BLUE_RAMP_PEAK_HEIGHT = 7.0;
export const BLUE_RAMP_BOOST_MULT = 1.35;
export const WALL_BLOCK_Y_MAX = BLUE_RAMP_PEAK_HEIGHT + 3.5;
export const COURSE_KART_WIDTH = KART_BODY_WIDTH;
export const COURSE_MIN_CLEAR = COURSE_KART_WIDTH * 3.2;
export const COURSE_SEAL_CLEAR = COURSE_KART_WIDTH * 2.0;
export const CAM_NORMAL_YAW_RATE_DEG = 160;
export const CAM_COLLISION_YAW_LOCK_SEC = 0.32;
export const CAM_COLLISION_MAX_YAW_RATE_DEG = 140;
export const CAM_KART_SOFT_SCREEN_MARGIN = 0.14;
export const CAM_IMPACT_SHAKE_AMP = 0;
export const CAM_IMPACT_SHAKE_SEC = 0;
export const CAM_FOLLOW_K = 14;
export const CAM_LOOK_K = 16;
export const CAM_Y_FOLLOW_K = 8.5;
export const CAM_LOOK_Y_K = 8.5;
export const CAM_RETRACT_K = 7.4;
export const SPEED_LINES_IMPACT_SEC = 0.32;
export const CHECKPOINT_FRACTIONS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] as const;
/** 싱글 레이스 총 인원. 캐릭터 종수(4)와 분리한다. */
export const RACE_TOTAL_RACERS = 6;
/** 온라인 방도 인간 + 방장 AI로 항상 6인 필드를 채운다. */
export const ONLINE_FIELD_RACERS = 6;
export const TOTAL_RACERS = RACE_TOTAL_RACERS;
export const LOCAL_KART_ID = "local";
export const GRID_ROW_SPACING_M = kartMeters(2.6);
export const GRID_LANE_OFFSET_M = 2.6;
export const GRID_STAGGER_M = kartMeters(0.38);
export const START_PACK_SOFT_SEC = 2;
export const HAZARD_COUNT = 8;
export const HAZARD_START_CLEAR_M = 40;
export const HAZARD_PIT_CLEAR_M = 35;
export const HAZARD_LANDING_CLEAR_M = 22;
export const HAZARD_HIT_SPIN_SEC = 0.9;
export const HAZARD_SLOW_FACTOR = 0.65;
export const HAZARD_SLOW_SEC = 1.15;
export const HAZARD_TIRE_DAMAGE = 8;
export const HAZARD_IMMUNE_SEC = 1.5;
export const HAZARD_RESPAWN_SEC = 2.4;
export const HAZARD_FADE_SEC = 0.28;
/** 선두 그리드가 출발선보다 앞에 서지 않도록 두는 간격. 후미 카트는 출발선 뒤. */
export const GRID_FRONT_GAP_M = 6.2;
export const SLOT_POINT_COLORS = [
  "#F97316",
  "#38BDF8",
  "#A3E635",
  "#F472B6",
  "#FACC15",
  "#818CF8",
  "#2DD4BF",
  "#FB7185",
] as const;
export function raceFieldSize(_online = false): number {
  return RACE_TOTAL_RACERS;
}
export function onlineAiId(index: number): string {
  return `ai-${Math.max(0, Math.min(RACE_TOTAL_RACERS - 1, Math.floor(index)))}`;
}
export function slotPointColor(slotIndex: number): string {
  return SLOT_POINT_COLORS[((slotIndex % SLOT_POINT_COLORS.length) + SLOT_POINT_COLORS.length) % SLOT_POINT_COLORS.length];
}
export function soloKartId(slotIndex: number): string {
  return slotIndex === RACE_TOTAL_RACERS - 1 ? LOCAL_KART_ID : `kart-${slotIndex}`;
}
export const START_LINE_S = 8;
export const START_GRID_REAR_MARGIN_M = 12;
export const DECOR_WALL_CLEAR_M = 2.5;
export const RACE_ROSTER = ["bear", "hamster", "bull", "tanuki"] as const;
export const CLOVER_GOAL_COUNT = 7;
export const TANUKI_CLOVER_GOAL_COUNT = 6;
export function getCloverRewardThreshold(charId: CharacterId): number {
  return charId === "tanuki" ? TANUKI_CLOVER_GOAL_COUNT : CLOVER_GOAL_COUNT;
}
export const SPEED_BADGE_DURATION_SEC = 0.7;
export const SPEED_BADGE_SLOW_COLOR = "#FF3B30";
export const SPEED_BADGE_FAST_COLOR = "#22E06A";
export const SPEED_BADGE_MAX_STACK = 1;
export const SPEED_BADGE_SCREEN_MAX = 2;
export const SPEED_BADGE_SCREEN_COOLDOWN_SEC = 0.25;
export const SPEED_BADGE_REPEAT_COOLDOWN_SEC = 1.2;
export const COUNTDOWN_DURATION_SEC = 3;
export const START_PEDAL_NORMAL_MAX_SEC = 1;
export const START_PEDAL_BOOST_MAX_SEC = 1.5;
export const START_BOOST_MULT = 1.4;
export const START_BOOST_HOLD_SEC = 2;
export const START_BOOST_DECAY_SEC = 0.8;
export const START_STUN_SEC = 2;
export const SHOW_START_PEDAL_GUIDE = true;
export const SHORTCUT_HALF_WIDTH = Math.max(6.4, COURSE_MIN_CLEAR * 0.5);
export const OVERPASS_DECK_Y = 7.2;

export const TIRE = {
  interval: TIRE_PERIODIC_INTERVAL_SEC,
  /** 표준 마모(너구리) 기준. 실제 차감은 TIRE_WEAR_PER_15S_BY_CHAR를 쓴다. */
  baseDecay: TIRE_WEAR_PER_15S_BY_CHAR.tanuki / 100,
  /** 감소 순간이 끊기지 않도록 이 시간 동안 이전 배율에서 새 배율로 잇는다. */
  blend: 0.8,
  /** 타이어 0% 순항 하한. */
  minTireSpeedMultiplier: TIRE_SPEED_FLOOR_RATIO,
} as const;

export const PIT = {
  /** 피트레인 안 속도 상한. 원래 순항 속도의 55%. 진입 도로는 2초 보장을 위해 이 상한을 쓰지 않는다. */
  laneSpeed: 0.55,
  tireService: PIT_TIRE_SWAP_DURATION_SEC,
  characterService: PIT_CHAR_SWAP_DURATION_SEC,
  reentryCooldown: PIT_REENTRY_COOLDOWN_SEC,
} as const;

export const CAMERA = {
  distance: CAM_BACK_DIST,
  height: CAM_HEIGHT,
  lookAhead: CAM_LOOK_AHEAD_DIST,
  lookHeight: CAM_LOOK_LIFT,
  fov: CAM_BASE_FOV,
  boostFov: CAM_BOOST_FOV,
  follow: 6.2,
  lookFollow: 7.4,
  steerShift: 1.05,
} as const;

export const AI_BASE_SPEED_MULT_MIN = 1.0;
export const AI_BASE_SPEED_MULT_MAX = 1.05;
export const AI_SLOT_SPEED_MULTS = [1.0, 1.012, 1.025, 1.033, 1.04, 1.046, 1.05] as const;
export const AI_LOOKAHEAD_MIN_M = 18;
export const AI_LOOKAHEAD_MAX_M = 30;
export const AI_CORNER_CURVE_RAD = 0.2;
/** 드리프트 각도 60% 완화 뒤 AI만 코너를 놓치지 않게 선회를 보정한다. */
export const AI_DRIFT_YAW_COMP = 1.22;
export const AI_PIT_TIRE_PCT = 55;
/** 마모가 빠른 캐릭터일수록 더 일찍 피트에 들어가 순항이 57%까지 처지지 않게 한다. */
export const AI_PIT_TIRE_PCT_BY_CHAR = {
  bear: 46,
  tanuki: 52,
  hamster: 58,
  bull: 64,
} as const;
export function aiPitTirePct(id: CharacterId): number {
  return AI_PIT_TIRE_PCT_BY_CHAR[id];
}
export const AI_SKILL_FIRE_CHANCE = 0.8;
export const AI_GUARD_CHANCE_MIN = 0.25;
export const AI_GUARD_CHANCE_MAX = 0.35;
export type AiDifficultyId = "easy" | "normal" | "hard";
export const AI_DIFFICULTY_STORAGE_KEY = "lucky_sprout_ai_difficulty";
export const AI_DIFFICULTY_DEFAULT: AiDifficultyId = "normal";
export interface AiDifficultyPreset {
  id: AiDifficultyId;
  label: string;
  speedMul: number;
  speedMin: number;
  speedMax: number;
  slotSpread: number;
  skillChance: number;
  ultChance: number;
  guardChanceMin: number;
  guardChanceMax: number;
  lookaheadMul: number;
  cornerCurveRad: number;
  driftYawComp: number;
  catchupMul: number;
  pitTireBias: number;
}
export const AI_DIFFICULTY_PRESETS: Record<AiDifficultyId, AiDifficultyPreset> = {
  easy: {
    id: "easy",
    label: "쉬움",
    speedMul: 0.9,
    speedMin: 0.86,
    speedMax: 0.94,
    slotSpread: 0.35,
    skillChance: 0.32,
    ultChance: 0.28,
    guardChanceMin: 0.12,
    guardChanceMax: 0.2,
    lookaheadMul: 0.88,
    cornerCurveRad: 0.26,
    driftYawComp: 1.12,
    catchupMul: 0.5,
    pitTireBias: -8,
  },
  normal: {
    id: "normal",
    label: "보통",
    speedMul: 1,
    speedMin: 0.98,
    speedMax: 1.03,
    slotSpread: 0.6,
    skillChance: 0.58,
    ultChance: 0.55,
    guardChanceMin: 0.22,
    guardChanceMax: 0.32,
    lookaheadMul: 1,
    cornerCurveRad: 0.2,
    driftYawComp: 1.22,
    catchupMul: 0.72,
    pitTireBias: 0,
  },
  hard: {
    id: "hard",
    label: "어려움",
    speedMul: 1.035,
    speedMin: 1.02,
    speedMax: 1.05,
    slotSpread: 1,
    skillChance: 0.86,
    ultChance: 0.88,
    guardChanceMin: 0.34,
    guardChanceMax: 0.46,
    lookaheadMul: 1.12,
    cornerCurveRad: 0.16,
    driftYawComp: 1.28,
    catchupMul: 1,
    pitTireBias: 6,
  },
};
export function parseAiDifficulty(value: unknown): AiDifficultyId {
  return value === "easy" || value === "hard" || value === "normal" ? value : AI_DIFFICULTY_DEFAULT;
}
export const AI_GUARD_RANGE_MIN_M = 10;
export const AI_GUARD_RANGE_MAX_M = 14;
export const AI_GUARD_HOLD_MIN_SEC = 0.5;
export const AI_GUARD_HOLD_MAX_SEC = 0.7;
export const AI_ROSE_LOOK_M = 22;
export const AI_CLOVER_LOOK_M = 20;
export const AI_TANUKI_CLOVER_LOOK_M = 26;
export const AI_TANUKI_CLOVER_BLEND = 0.82;
export const AI_CLOVER_BLEND = 0.65;
export const AI_PRACTICE_SPEED_MULT = 0.72;

export const RACE = {
  aiSkill: AI_BASE_SPEED_MULT_MIN,
  countdown: COUNTDOWN_DURATION_SEC,
  goBanner: 0.7,
} as const;

export interface CharacterDef {
  id: CharacterId;
  name: string;
  number: string;
  concept: string;
  scale: number;
  speed: number;
  /** 로비·도감용 속도 등급. */
  speedGrade: "최고속" | "민첩" | "밸런스" | "돌파형";
  accel: number;
  corner: number;
  mass: number;
  collisionResist: number;
  /** 다른 카트와 부딪혀도 속도 감속을 받지 않으면 true. 뿔황소만 해당. */
  kartCollisionSlowImmune: boolean;
  /** 벽 충돌 1회 타이어 손실(%). 벽 타이어 쿨다운 1.6초는 공통. */
  wallTireDamage: number;
  /** 카트 충돌 1회 타이어 손실(%). */
  kartTireDamage: number;
  /** 카트 충돌 타이어 손실 쿨다운(초). */
  kartTireCooldownSec: number;
  /** 카트 충돌 시 속도 배율. 1이면 가속 패시브 없음. */
  kartChargeMul: number;
  /** 카트 충돌 가속 지속(초). 재충돌 시 중첩 없이 이 값으로 갱신. */
  kartChargeSec: number;
  /** 카트 충돌 가속 재판정 쿨다운(초). */
  kartChargeCooldownSec: number;
  /** 15초마다 빠지는 타이어 체력 비율. TIRE_WEAR_PER_15S_BY_CHAR / 100. */
  tireDecay: number;
  /** DRIFT.slowBase(0.80)에 곱하는 패시브. 1이면 20% 감속. */
  driftSlowRatio: number;
  /** 부스트 시작 배율. 3초 동안 1.00까지 선형 감쇠. */
  boostMax: number;
  accent: string;
}

export const CHARACTERS: readonly CharacterDef[] = [
  {
    id: "bear",
    name: "새싹곰",
    number: "01",
    concept: `${BEAR_TARGET_KMH} km/h · 15초 타이어 -6% 최고 지구력 · A 얼음 창 14초 · Z 4×20 빙하 장판`,
    scale: 1,
    speed: speedMulForHudKmh(BEAR_TARGET_KMH),
    speedGrade: "밸런스",
    accel: 0.96,
    corner: 0.96,
    mass: 1.2,
    collisionResist: 1.25,
    kartCollisionSlowImmune: false,
    wallTireDamage: WALL_COLLISION_TIRE_DAMAGE,
    kartTireDamage: VEHICLE_COLLISION_TIRE_DAMAGE,
    kartTireCooldownSec: COLLISION_TIRE_DAMAGE_COOLDOWN_SEC,
    kartChargeMul: 1,
    kartChargeSec: 0,
    kartChargeCooldownSec: 0,
    tireDecay: TIRE_WEAR_PER_15S_BY_CHAR.bear / 100,
    driftSlowRatio: 1,
    boostMax: 1.22,
    accent: "#5eb7ef",
  },
  {
    id: "hamster",
    name: "도토리햄",
    number: "02",
    concept: "198 km/h · 15초 타이어 -9% · 벽·카트 충돌 타이어 -10% · A 도토리 3연사 13초 · Z 5초 유성 폭격",
    scale: 0.86,
    speed: 1.18,
    speedGrade: "최고속",
    accel: 1.24,
    corner: 1.05,
    mass: 0.64,
    collisionResist: 0.7,
    kartCollisionSlowImmune: false,
    wallTireDamage: HAMSTER_WALL_TIRE_DAMAGE,
    kartTireDamage: HAMSTER_KART_TIRE_DAMAGE,
    kartTireCooldownSec: COLLISION_TIRE_DAMAGE_COOLDOWN_SEC,
    kartChargeMul: 1,
    kartChargeSec: 0,
    kartChargeCooldownSec: 0,
    tireDecay: TIRE_WEAR_PER_15S_BY_CHAR.hamster / 100,
    driftSlowRatio: 1,
    boostMax: 1.4,
    accent: "#2eb8c9",
  },
  {
    id: "bull",
    name: "뿔황소",
    number: "03",
    concept: `${BULL_TARGET_KMH} km/h · 15초 타이어 -11% · 카트 충돌 감속 없음·타이어 무손실·2초 +30% · 벽 -6% · A 용암 돔 15초 · Z 용암 폭주 3.5초 +28%`,
    scale: 1.05,
    speed: speedMulForHudKmh(BULL_TARGET_KMH),
    speedGrade: "돌파형",
    accel: 0.82,
    corner: 0.84,
    mass: 1.9,
    collisionResist: 1.85,
    kartCollisionSlowImmune: true,
    wallTireDamage: BULL_WALL_TIRE_DAMAGE,
    kartTireDamage: BULL_KART_TIRE_DAMAGE,
    kartTireCooldownSec: KART_COLLISION_COOLDOWN_SEC,
    kartChargeMul: BULL_KART_CHARGE_MUL,
    kartChargeSec: BULL_KART_CHARGE_SEC,
    kartChargeCooldownSec: BULL_KART_CHARGE_COOLDOWN_SEC,
    tireDecay: TIRE_WEAR_PER_15S_BY_CHAR.bull / 100,
    driftSlowRatio: 1,
    boostMax: 1.18,
    accent: "#e8832a",
  },
  {
    id: "tanuki",
    name: "클로버너구리",
    number: "04",
    concept: `${TANUKI_TARGET_KMH} km/h · 15초 타이어 -8% · 클로버 6개 보상 · 밟기 1초 +20%(쿨 2초) · 장미 -30% · A 토네이도 17초 · Z 에메랄드 태풍`,
    scale: 1,
    speed: speedMulForHudKmh(TANUKI_TARGET_KMH),
    speedGrade: "민첩",
    accel: 1.06,
    corner: 1.22,
    mass: 0.9,
    collisionResist: 0.95,
    kartCollisionSlowImmune: false,
    wallTireDamage: WALL_COLLISION_TIRE_DAMAGE,
    kartTireDamage: VEHICLE_COLLISION_TIRE_DAMAGE,
    kartTireCooldownSec: COLLISION_TIRE_DAMAGE_COOLDOWN_SEC,
    kartChargeMul: 1,
    kartChargeSec: 0,
    kartChargeCooldownSec: 0,
    tireDecay: TIRE_WEAR_PER_15S_BY_CHAR.tanuki / 100,
    driftSlowRatio: 1,
    boostMax: 1.25,
    accent: "#c4894f",
  },
];

export type TrackDifficulty = "쉬움" | "보통" | "어려움";

export interface TrackDef {
  id: TrackId;
  name: string;
  blurb: string;
  laps: number;
  /** 완주 성공으로 볼 목표 기록(초). */
  targetTime: number;
  roadHalfWidth: number;
  speedMul: number;
  steerMul: number;
  difficulty?: TrackDifficulty;
}

export function trackDifficultyLabel(track: TrackDef): string {
  return track.difficulty ? `(${track.difficulty})` : "";
}

export const TUTORIAL_TRACK: TrackDef = {
  id: "tutorial",
  name: "새싹 훈련장",
  blurb: "SPROUT ACADEMY",
  laps: 1,
  targetTime: 90,
  roadHalfWidth: 8.4,
  speedMul: 1,
  steerMul: 1,
};

export const TRACKS: readonly TrackDef[] = [
  {
    id: "village",
    name: "인더스트리얼 시티",
    blurb: "INDUSTRIAL CITY",
    laps: 3,
    targetTime: 405,
    roadHalfWidth: 7.8,
    speedMul: 1,
    steerMul: 1,
    difficulty: "쉬움",
  },
  {
    id: "forest",
    name: "사막 오아시스",
    blurb: "MIRAGE DESERT",
    laps: 3,
    targetTime: 405,
    roadHalfWidth: 8.5,
    speedMul: 1,
    steerMul: 1,
    difficulty: "보통",
  },
  {
    id: "ice",
    name: "아이스 코스트",
    blurb: "AURORA ICE COAST",
    laps: 3,
    targetTime: 405,
    roadHalfWidth: 12,
    speedMul: 1.02,
    steerMul: 1.06,
    difficulty: "어려움",
  },
  {
    id: "mine",
    name: "광산 릿지",
    blurb: "CRYSTAL MINE",
    laps: 3,
    targetTime: 405,
    roadHalfWidth: 7,
    speedMul: 1,
    steerMul: 1,
    difficulty: "쉬움",
  },
];

export function getCharacter(id: CharacterId): CharacterDef {
  const found = CHARACTERS.find((c) => c.id === id);
  if (!found) throw new Error(`unknown character: ${id}`);
  return found;
}

export function characterBaseKmh(id: CharacterId, trackSpeedMul = 1): number {
  return DRIVE_SPEED * getCharacter(id).speed * trackSpeedMul * HUD_KMH_PER_MPS;
}

export function characterTireFloorKmh(id: CharacterId, trackSpeedMul = 1): number {
  return characterBaseKmh(id, trackSpeedMul) * TIRE_SPEED_FLOOR_RATIO;
}

export function championSelectBlurb(id: CharacterId): string {
  const kmh = Math.round(characterBaseKmh(id));
  const wear = tireWearPer15s(id);
  if (id === "bear") return `${kmh} km/h · 15초 타이어 -${wear}% 최고 지구력 · A 얼음 창 ${UNIQUE_SKILLS.bear.cooldown}초 · Z 4×20 빙하 장판`;
  if (id === "tanuki") return `${kmh} km/h · 15초 타이어 -${wear}% · 클로버 ${TANUKI_CLOVER_GOAL_COUNT}개 보상 · 밟기 ${TANUKI_CLOVER_BOOST_SEC}초 +${Math.round((TANUKI_CLOVER_BOOST_MUL - 1) * 100)}%(쿨 ${TANUKI_CLOVER_BOOST_COOLDOWN_SEC}초) · 장미 -${Math.round(TANUKI_ROSE_RELIEF * 100)}%`;
  if (id === "hamster") return `${kmh} km/h · 15초 타이어 -${wear}% · 벽·카트 충돌 타이어 -${HAMSTER_WALL_TIRE_DAMAGE}% · A 도토리 3연사 ${UNIQUE_SKILLS.hamster.cooldown}초 · Z 5초 유성 폭격`;
  return `${kmh} km/h · 15초 타이어 -${wear}% · 카트 충돌 감속 없음·타이어 무손실·${BULL_KART_CHARGE_SEC}초 +${Math.round((BULL_KART_CHARGE_MUL - 1) * 100)}% (쿨타임 ${BULL_KART_CHARGE_COOLDOWN_SEC}초) · 벽 -${BULL_WALL_TIRE_DAMAGE}%`;
}

export const CLOVER_REWARD_RULE = `클로버 ${CLOVER_GOAL_COUNT}개(클로버너구리는 ${TANUKI_CLOVER_GOAL_COUNT}개)를 모으면 A·Z와 별개로 10종 중 서로 다른 2개가 뜨고, 그중 1개를 고른다`;
export const STEP6_PIT_RULE = "15초마다 캐릭터별로 타이어 체력이 닳고, 타이어가 닳을수록 속도가 떨어져(최저 57%)! 타이어가 낮을 땐 피트스톱으로 100% 회복해 역전해!";

export function getTrack(id: TrackId): TrackDef {
  if (id === "tutorial") return TUTORIAL_TRACK;
  const found = TRACKS.find((t) => t.id === id);
  if (!found) throw new Error(`unknown track: ${id}`);
  return found;
}

/** STYLE_GUIDE 도로·맵 팔레트. 주행면은 공통 아스팔트, 연석·하늘만 맵별로 갈린다. */
export const ROAD_PALETTE = {
  base: "#4A4F57",
  wear: "#5C626B",
  edge: "#32363C",
  dash: "#F2F4F7",
} as const;

export const MAP_PALETTE = {
  village: {
    grass: "#68B838",
    hill: "#5CAE32",
    ridge: "#8AD142",
    stone: "#EDE3D2",
    curb: "#D94A38",
    skyZenith: "#1A75D1",
    skyHorizon: "#8FD3F4",
  },
  desert: {
    sand: "#E8C170",
    mesa: "#CC6E38",
    mesaDark: "#8C4120",
    curb: "#E57A44",
    cream: "#F7E3A8",
    skyZenith: "#2EA1D4",
    skyHorizon: "#FCE3B6",
  },
  mine: {
    slate: "#2B303A",
    rock: "#3A404D",
    cyan: "#00E5FF",
    amber: "#FFB300",
    skyZenith: "#0B0F1A",
    skyHorizon: "#1F2A3E",
  },
} as const;

/** 캐릭터 고유 공격 스킬. 클로버 아이템과 완전히 독립된 시간 쿨타임. */
export const UNIQUE_SKILL_START_DELAY_SEC = 5;
export const SKILL_CAST_WINDUP_SEC = 0.5;
export const SKILL_SIDE_OUTSET = 0.75;
export const SKILL_SIDE_Y = 0.65;
export const SKILL_SIDE_FORWARD = 0.55;
export const SKILL_TWIN_FLARE_SEC = 0.2;
export const SKILL_MUZZLE_SEC = 0.22;
export const SKILL_A_RANGE_KM = 9;
export const SKILL_A_RANGE_M = HOMING_A_MAX_M;
export const BULL_A_HALF_KM = 5;
export const BULL_A_HALF_M = BULL_A_HALF_KM * KART_METER;
export const BEAR_A_SPLASH_KM = 3.5;
export const BEAR_A_SPLASH_M = kartMeters(BEAR_A_SPLASH_KM);
export const HAMSTER_A_SPLASH_KM = 2.5;
export const HAMSTER_A_SPLASH_M = kartMeters(HAMSTER_A_SPLASH_KM);
export const TANUKI_A_WIDTH_KM = 3.5;
export const TANUKI_A_WIDTH_M = kartMeters(TANUKI_A_WIDTH_KM);
export const BULL_A_BOOST_SEC = 1.2;
export const BULL_A_BOOST_MUL = 1.15;
export const TANUKI_A_BOOST_SEC = 2;
export const TANUKI_A_BOOST_MUL = 1.2;
export const TANUKI_A_DRIFT_CHARGE_BONUS = 0.28;
export const BEAR_A_TIRE_COOL_RATIO = 0.08;
export const HAMSTER_A_REPEAT_SLOW = 0.64;
export const UNIQUE_SKILL_AI_CHECK_MIN_SEC = 0.35;
export const UNIQUE_SKILL_AI_CHECK_MAX_SEC = 0.7;
export const UNIQUE_SKILL_AI_CHANCE = AI_SKILL_FIRE_CHANCE;
export const UNIQUE_SKILL_BURST_SEC = 0.45;
export const UNIQUE_SKILL_ULT_TOAST_SEC = 1.2;

export interface UniqueSkillSpec {
  id: CharacterId;
  name: string;
  cooldown: number;
  theme: string;
  video: "bear.mp4" | "hamster.mp4" | "bull.mp4" | "raccoon.mp4";
  range: number;
  slowFactor: number;
  slowSec: number;
  extraSlowFactor?: number;
  extraSlowSec?: number;
  shoveMul?: number;
  radius?: number;
  shots?: number;
  shotGap?: number;
  flySec?: number;
  leafSec?: number;
}

export const UNIQUE_SKILLS: Record<CharacterId, UniqueSkillSpec> = {
  bear: {
    id: "bear",
    name: "서리 결정 유도탄",
    cooldown: 13,
    theme: "#38D9FF",
    video: "bear.mp4",
    range: HOMING_A_MAX_M,
    slowFactor: 0.7,
    slowSec: 2.5,
    radius: BEAR_A_SPLASH_M,
    flySec: HOMING_A_APPROACH_SEC,
  },
  hamster: {
    id: "hamster",
    name: "황금 화염 도토리탄",
    cooldown: 12,
    theme: "#FFD84D",
    video: "hamster.mp4",
    range: HOMING_A_MAX_M,
    slowFactor: 0.7,
    slowSec: 1.8,
    extraSlowFactor: HAMSTER_A_REPEAT_SLOW,
    extraSlowSec: 1.8,
    shots: 1,
    shotGap: 0.12,
    radius: HAMSTER_A_SPLASH_M,
    flySec: HOMING_A_APPROACH_SEC,
  },
  bull: {
    id: "bull",
    name: "대지 강타 충격파",
    cooldown: 14,
    theme: "#FF4D2E",
    video: "bull.mp4",
    range: BULL_A_HALF_M,
    radius: BULL_A_HALF_M,
    slowFactor: 0.75,
    slowSec: 1.5,
    shoveMul: 1.65,
  },
  tanuki: {
    id: "tanuki",
    name: "에메랄드 회오리탄",
    cooldown: 11,
    theme: "#22E58B",
    video: "raccoon.mp4",
    range: HOMING_A_MAX_M,
    slowFactor: 0.78,
    slowSec: 1.8,
    flySec: HOMING_A_APPROACH_SEC,
    leafSec: 2,
    radius: TANUKI_A_WIDTH_M,
  },
};

export function getUniqueSkill(id: CharacterId): UniqueSkillSpec {
  return UNIQUE_SKILLS[id];
}

export const SKILL_VFX = {
  total: 1.45,
  lightningEnd: 0.28,
  lightningHeight: 22,
  lightningRefresh: 0.05,
  spikeEnd: 0.35,
  guardianStart: 0,
  guardianPopEnd: 0.15,
  whirlStart: 0.12,
  holdEnd: 1.1,
  skyDimIn: 0.15,
  skyHold: 1.5,
  skyRestore: 0.4,
  guardianY: 4.3,
  guardianWidth: 3.8,
  guardianMaxOpacity: 0.82,
  remoteFlash: 0.35,
  acornSpeed: 42,
} as const;

export const MAX_TOTAL_SPEED_MULT = 1.65;

export const ULTIMATE_CHARGE = {
  driftBoost: 6,
  clover: 2.5,
  skillHit: 5,
  skillHitCap: 8,
  cruisePerSec: 0.55,
  catchupPerSec: 0.85,
  aiMul: 0.75,
  aiStaggerSec: 3,
} as const;

export interface UltimateSpec {
  id: CharacterId;
  name: string;
  duration: number;
  maxDuration?: number;
  speedMul: number;
  theme: string;
}

export const ULTIMATE_GUARDIAN_SEC = SKILL_VFX.total;
export const BEAR_SLAB_WIDTH_KM = 4;
export const BEAR_SLAB_LENGTH_KM = 20;
export const BEAR_SLAB_DEPLOY_SEC = 0.55;
export const BEAR_SLAB_ACTIVE_SEC = 5;
export const BEAR_SLAB_OUTRO_SEC = 0.4;
export const BEAR_SLAB_WARN_SEC = 0.7;
export const BEAR_SLAB_SEGMENTS = 24;
export const BEAR_SLAB_OWNER_MUL = 1.2;
export const BEAR_SLAB_RIVAL_MUL = 0.5;
export const BEAR_SLAB_BLEND_SEC = 0.15;
export const BEAR_SLAB_MIN_KMH = 35;
export const ULT_AURA_FADE_SEC = 0.35;
export const HAMSTER_ULT_SEC = 5;
export const HAMSTER_METEOR_COUNT = 7;
export const HAMSTER_METEOR_GIANT_INDEX = HAMSTER_METEOR_COUNT;
export const HAMSTER_METEOR_SPAN_KM = 17;
export const HAMSTER_METEOR_WIDTH_KM = 5;
export const HAMSTER_METEOR_SIZE_KM = 2;
export const HAMSTER_METEOR_HIT_KM = 1.05;
export const HAMSTER_METEOR_GIANT_HIT_KM = 2.4;
export const HAMSTER_METEOR_WALL_KM = 1;
export const HAMSTER_METEOR_GAP_KM = 3;
export const HAMSTER_METEOR_FALL_MIN = 0.48;
export const HAMSTER_METEOR_FALL_MAX = 0.54;
export const HAMSTER_METEOR_SMALL_START = 0.6;
export const HAMSTER_METEOR_SMALL_GAP = 0.18;
export const HAMSTER_METEOR_WARN_LEAD = 0.3;
export const HAMSTER_METEOR_SMALL_HEIGHT = 65;
export const HAMSTER_METEOR_AHEAD_MIN = 18;
export const HAMSTER_METEOR_AHEAD_MAX = 65;
export const HAMSTER_METEOR_GIANT_SPAWN = 1.9;
export const HAMSTER_METEOR_GIANT_FALL_MIN = 0.95;
export const HAMSTER_METEOR_GIANT_FALL_MAX = 1.1;
export const HAMSTER_METEOR_GIANT_HEIGHT_MIN = 120;
export const HAMSTER_METEOR_GIANT_HEIGHT_MAX = 140;
export const HAMSTER_METEOR_GIANT_AHEAD_MIN = 45;
export const HAMSTER_METEOR_GIANT_AHEAD_MAX = 60;
export const HAMSTER_METEOR_GIANT_SCALE = 3.75;
export const HAMSTER_METEOR_SKY_HOLD = 3;
export const HAMSTER_METEOR_AFTERIMAGE_SEC = 0.45;
export const HAMSTER_METEOR_SLOW = 0.5;
export const HAMSTER_METEOR_SLOW_SEC = 1.5;
export const HAMSTER_METEOR_SMALL_SPIN_SEC = 0.7;
export const HAMSTER_METEOR_SMALL_IMMUNE_SEC = 0.7;
export const HAMSTER_METEOR_GIANT_SLOW = 0.7;
export const HAMSTER_METEOR_GIANT_SLOW_SEC = 2;
export const HAMSTER_METEOR_GIANT_SPIN_SEC = 0.8;
export const HAMSTER_METEOR_REVERSE_SEC = 2;
export const HAMSTER_METEOR_MIN_KMH = 35;
export const HAMSTER_METEOR_CRATER_SEC = 0.9;
export const HAMSTER_METEOR_GIANT_CRATER_SEC = 2.5;
export const HAMSTER_METEOR_GIANT_FLASH_SEC = 0.14;
export const HAMSTER_METEOR_GIANT_SHAKE_SEC = 0.75;
export const HAMSTER_METEOR_GIANT_FIREBALL_SEC = 0.55;
/** 마지막 유성 폭발 영역 반폭. `KART_METER` 기준 ±4 → 8×8 카트미터. */
export const HAMSTER_FINAL_BLAST_LATERAL_KM = 4;
export const HAMSTER_FINAL_BLAST_LONG_KM = 4;
export const HAMSTER_FINAL_AIRBORNE_SEC = 1.5;
export const HAMSTER_FINAL_AIRBORNE_HEIGHT = 4.2;
export const HAMSTER_FINAL_SEARCH_AHEAD = 120;
export const HAMSTER_FINAL_SEARCH_BEHIND = 70;
export const HAMSTER_FINAL_BLAST_MARK_SEC = 0.9;
export const BULL_ULT_SEC = 3.5;
export const BULL_ULT_SPEED_MUL = 1.28;
export const BULL_FINISH_SEC = 0.3;
export const BULL_FINISH_SLAM_AT = 0;
export const BULL_FINISH_RADIUS_KM = 3;
export const BULL_FINISH_RADIUS_M = kartMeters(BULL_FINISH_RADIUS_KM);
export const BULL_FINISH_AIRBORNE_SEC = 0.8;
export const BULL_FINISH_AIRBORNE_HEIGHT = 1.8;
export const BULL_STAMPEDE_KNOCK_MUL = 1.55;
export const BULL_FINISH_KNOCK_MUL = 1.35;
export const BULL_FINISH_WALL_PUSH_M = kartMeters(2.6);
export const BULL_SQUASH_HEIGHT_KM = 0.3;
export const BULL_SQUASH_LIFT_M = kartMeters(BULL_SQUASH_HEIGHT_KM);
export const BULL_SQUASH_IN_SEC = 0.1;
export const BULL_SQUASH_STUN_SEC = 1.5;
export const BULL_SQUASH_OUT_SEC = 0.22;
export const BULL_CEREMONY_SEC = 0.85;
export const BULL_MANTLE_RISE_SEC = 0.18;
export const BULL_MANTLE_WARN_SEC = 0.45;
export const BULL_CRUSH_SHAKE_SEC = 0.32;
export const BULL_CAST_SHAKE_SEC = 0.28;
export const BULL_FINISH_SHAKE_SEC = 0.42;
export const BULL_AI_HUNT_MIN_M = 5;
export const BULL_AI_HUNT_MAX_M = 22;
export const TANUKI_ULT_SEC = 5;
export const TANUKI_TORNADO_WIDTH_KM = 3;
export const TANUKI_TORNADO_LENGTH_KM = 4;
export const TANUKI_TORNADO_SPAN_KM = 13;
export const TANUKI_TORNADO_RISE_SEC = 0.55;
export const TANUKI_TORNADO_OUTRO_SEC = 0.4;
export const TANUKI_TWIN_SPAWN_AHEAD = 39;
export const TANUKI_TWIN_SPLIT_SEC = 1.3;
export const TANUKI_HOLD_SEC = 1;
export const TANUKI_TWIN_MERGE_TRAVEL = 20;
export const TANUKI_GIANT_SWEEP_SEC = 2;
export const TANUKI_GIANT_SWEEP_TRAVEL = 26;
export const TANUKI_CHARGE_SEC = 1;
export const TANUKI_EXPLODE_AT = TANUKI_TWIN_SPLIT_SEC + TANUKI_HOLD_SEC;
export const TANUKI_EXPLODE_FX_SEC = 0.4;
export const TANUKI_STORM_TOTAL_SEC = TANUKI_EXPLODE_AT + TANUKI_EXPLODE_FX_SEC;
export const TANUKI_SPAWN_FORWARD_KM = 1;
export const TANUKI_LOCK_FORWARD_KM = 4;
export const TANUKI_SPAWN_LATERAL_KM = 3;
export const TANUKI_SPLIT_RADIUS = 1.8 * KART_METER;
export const TANUKI_GIANT_RADIUS_MIN = 2.8 * KART_METER;
export const TANUKI_GIANT_RADIUS_MAX = 3.4 * KART_METER;
export const TANUKI_EXPLODE_RADIUS = 4.8 * KART_METER;
/** 토네이도 깔때기 기본 메시(상단 반경 2.4m · 높이 7.2m)에 곱하는 시각 배율. */
export const TANUKI_SPLIT_SCALE = 2;
export const TANUKI_GIANT_SCALE_MIN = 3.1;
export const TANUKI_GIANT_SCALE_MAX = 3.5;
export const TANUKI_GIANT_HEIGHT_SCALE_MIN = 2.6;
export const TANUKI_GIANT_HEIGHT_SCALE_MAX = 2.9;
export const TANUKI_MERGE_SWELL_SEC = 0.24;
export const TANUKI_MERGE_RING_SEC = 0.5;
export const TANUKI_PULL_RATE_SPLIT = 5.5;
export const TANUKI_PULL_RATE_MERGED = 9;
export const TANUKI_PULL_STEER_PLAYER = 0.2;
export const TANUKI_PULL_STEER_AI = 0.08;
export const TANUKI_KNOCK_SEC = 0.7;
export const TANUKI_KNOCK_REACH_SEC = 0.3;
export const TANUKI_KNOCK_SPEED_MIN = 22;
export const TANUKI_KNOCK_SPEED_MAX = 44;
export const TANUKI_EXPLODE_SHAKE_SEC = 0.45;
export const TANUKI_AIRBORNE_SEC = 1.5;
export const TANUKI_AIRBORNE_HEIGHT = 4;
export const TANUKI_TORNADO_HIT_CD = 2;
export const TANUKI_STORM_STUN_SEC = 1;
export const TANUKI_PULL_MIN_KMH = 35;
export const TANUKI_STEAL_FLY_SEC = 0.3;

export const ULTIMATES: Record<CharacterId, UltimateSpec> = {
  bear: { id: "bear", name: "대지 강타 빙하 장판", duration: BEAR_SLAB_DEPLOY_SEC + BEAR_SLAB_ACTIVE_SEC, speedMul: 1, theme: "#38D9FF" },
  hamster: { id: "hamster", name: "황금 도토리 유성 폭격", duration: HAMSTER_ULT_SEC, speedMul: 1, theme: "#FFD84D" },
  bull: { id: "bull", name: "용암 폭주 스탬피드", duration: BULL_ULT_SEC, speedMul: BULL_ULT_SPEED_MUL, theme: "#FF2A2A" },
  tanuki: { id: "tanuki", name: "에메랄드 자석 태풍", duration: TANUKI_ULT_SEC, speedMul: 1, theme: "#22E58B" },
};

export function getUltimate(id: CharacterId): UltimateSpec {
  return ULTIMATES[id];
}

export interface ChampionGuide {
  id: CharacterId;
  role: string;
  skillTitle: string;
  skillDetail: string;
  skillPractice: string;
  ultTitle: string;
  ultDetail: string;
  ultPractice: string;
  traitTitle: string;
  traitDetail: string;
}

export const TIRE_PERIODIC_RULE = `실주행 ${TIRE_PERIODIC_INTERVAL_SEC}초마다 타이어 차감: 새싹곰 -${TIRE_WEAR_PER_15S_BY_CHAR.bear}% · 클로버너구리 -${TIRE_WEAR_PER_15S_BY_CHAR.tanuki}% · 도토리햄 -${TIRE_WEAR_PER_15S_BY_CHAR.hamster}% · 뿔황소 -${TIRE_WEAR_PER_15S_BY_CHAR.bull}%`;
export const BRAKE_GUARD_RULE = "방어막(S)은 레이스당 2회, 1.5초 동안 상대 A 스킬을 막고, 막아내면 필살기 게이지가 +20% 차올라! 랩·피트에서도 횟수는 유지되고, Z 필살기는 방어막을 관통한다!";

export const CHAMPION_GUIDE: readonly ChampionGuide[] = [
  {
    id: "bear",
    role: "밸런스 · 올라운더 · 지형 장악",
    skillTitle: UNIQUE_SKILLS.bear.name,
    skillDetail: `쿨 ${UNIQUE_SKILLS.bear.cooldown}초 · 전방 ${HOMING_A_MIN_M}~${HOMING_A_MAX_M}m 유도 얼음 결정구 · ${UNIQUE_SKILLS.bear.slowSec}초 속도 -${Math.round((1 - UNIQUE_SKILLS.bear.slowFactor) * 100)}% · 시전자 타이어 냉각 · 방어막으로 방어 가능 · 타이어 피해 0%`,
    skillPractice: `A는 ${UNIQUE_SKILLS.bear.name}! 앞쪽 상대를 락온해 얼음 결정구가 곡선을 그리며 쫓아가. 방어막을 안 켜면 맞고, 켜면 방어돼.`,
    ultTitle: ULTIMATES.bear.name,
    ultDetail: `전방 ${BEAR_SLAB_WIDTH_KM}×${BEAR_SLAB_LENGTH_KM} 카트미터 빙하 장판 · 활성 ${BEAR_SLAB_ACTIVE_SEC}초 · 시전자 +${Math.round((BEAR_SLAB_OWNER_MUL - 1) * 100)}% · 다른 카트 -${Math.round((1 - BEAR_SLAB_RIVAL_MUL) * 100)}% · 방어막 관통`,
    ultPractice: `Z는 ${ULTIMATES.bear.name}! 전방 ${BEAR_SLAB_WIDTH_KM}×${BEAR_SLAB_LENGTH_KM} 카트미터 빙하 장판이 깔리고, 장판 위 너는 +${Math.round((BEAR_SLAB_OWNER_MUL - 1) * 100)}%, 다른 카트는 -${Math.round((1 - BEAR_SLAB_RIVAL_MUL) * 100)}%야. 방어막으로 막을 수 없어!`,
    traitTitle: "충돌 버팀 · 최고 지구력",
    traitDetail: `기본 ${BEAR_TARGET_KMH} km/h · 15초 타이어 -${TIRE_WEAR_PER_15S_BY_CHAR.bear}% · 벽·카트 충돌 타이어 -${WALL_COLLISION_TIRE_DAMAGE}% · 카트 쿨다운 ${COLLISION_TIRE_DAMAGE_COOLDOWN_SEC}초`,
  },
  {
    id: "hamster",
    role: "최고속 · 최단 쿨 화력",
    skillTitle: UNIQUE_SKILLS.hamster.name,
    skillDetail: `쿨 ${UNIQUE_SKILLS.hamster.cooldown}초 · 전방 ${HOMING_A_MIN_M}~${HOMING_A_MAX_M}m 유도 황금 화염 도토리탄 · ${UNIQUE_SKILLS.hamster.slowSec}초 -${Math.round((1 - UNIQUE_SKILLS.hamster.slowFactor) * 100)}% · 방어막으로 방어 가능 · 타이어 피해 0%`,
    skillPractice: `A는 ${UNIQUE_SKILLS.hamster.name}! 앞쪽 상대를 락온해 황금 화염 도토리탄이 곡선을 그리며 쫓아가. 방어막을 안 켜면 맞고, 켜면 방어돼.`,
    ultTitle: ULTIMATES.hamster.name,
    ultDetail: `${HAMSTER_ULT_SEC}초 · 유성 ${HAMSTER_METEOR_COUNT}발 · 폭 ${HAMSTER_METEOR_WIDTH_KM}×전후 ${HAMSTER_METEOR_SPAN_KM} 카트미터 · 적중 ${HAMSTER_METEOR_SLOW_SEC}초 -${Math.round((1 - HAMSTER_METEOR_SLOW) * 100)}% · 방어막 관통`,
    ultPractice: `Z는 ${ULTIMATES.hamster.name}! ${HAMSTER_ULT_SEC}초 동안 유성 ${HAMSTER_METEOR_COUNT}발이 떨어져. 맞으면 ${HAMSTER_METEOR_SLOW_SEC}초 -${Math.round((1 - HAMSTER_METEOR_SLOW) * 100)}%이고 방어막으로 막을 수 없어!`,
    traitTitle: "유리 대포 충돌",
    traitDetail: `15초 타이어 -${TIRE_WEAR_PER_15S_BY_CHAR.hamster}% · 벽·카트 충돌 타이어 -${HAMSTER_WALL_TIRE_DAMAGE}% · 벽 쿨다운 ${WALL_COLLISION_COOLDOWN_SEC}초 · 카트 쿨다운 ${COLLISION_TIRE_DAMAGE_COOLDOWN_SEC}초`,
  },
  {
    id: "bull",
    role: "돌파형 · 근접 몸싸움",
    skillTitle: UNIQUE_SKILLS.bull.name,
    skillDetail: `쿨 ${UNIQUE_SKILLS.bull.cooldown}초 · 트랙 로컬 앞뒤·좌우 ±${BULL_A_HALF_KM} 카트미터 · 선딜 ${BULL_A_WARN_SEC}초 · ${UNIQUE_SKILLS.bull.slowSec}초 -${Math.round((1 - UNIQUE_SKILLS.bull.slowFactor) * 100)}% · 강력 넉백·스핀 · 시전자 ${BULL_A_BOOST_SEC}초 +${Math.round((BULL_A_BOOST_MUL - 1) * 100)}% · 방어막으로 방어 가능 · 타이어 피해 0%`,
    skillPractice: `A는 ${UNIQUE_SKILLS.bull.name}! 앞뒤·양옆 ${BULL_A_HALF_KM} 카트미터 안의 상대를 밀어내고, 너는 잠깐 돌진해. 경고가 뜨면 방어막을 켜고, 안 켜면 맞아.`,
    ultTitle: ULTIMATES.bull.name,
    ultDetail: `${BULL_ULT_SEC}초 화염 돌진 · 속도 +${Math.round((BULL_ULT_SPEED_MUL - 1) * 100)}% · 타이어·충돌 손실 면역 · 충돌 시 ${BULL_SQUASH_STUN_SEC}초 부양·정지 · 종료 시 반경 ${BULL_FINISH_RADIUS_KM} 카트미터 폭발로 외벽 넉백·스핀 · 방어막 관통`,
    ultPractice: `Z는 ${ULTIMATES.bull.name}! ${BULL_ULT_SEC}초 동안 +${Math.round((BULL_ULT_SPEED_MUL - 1) * 100)}%로 돌진하고, 부딪히면 상대를 ${BULL_SQUASH_STUN_SEC}초 띄워 멈춰. 끝나면 폭발로 주변 카트를 바깥 벽 쪽으로 날려. 방어막으로 막을 수 없어!`,
    traitTitle: "뿔 돌진",
    traitDetail: `15초 타이어 -${TIRE_WEAR_PER_15S_BY_CHAR.bull}% · 벽 충돌 타이어 -${BULL_WALL_TIRE_DAMAGE}% · 카트 충돌 감속 없음 · 카트 충돌 타이어 ${BULL_KART_TIRE_DAMAGE}% · 카트 충돌 시 ${BULL_KART_CHARGE_SEC}초간 +${Math.round((BULL_KART_CHARGE_MUL - 1) * 100)}% 가속 (쿨타임 ${BULL_KART_CHARGE_COOLDOWN_SEC}초)`,
  },
  {
    id: "tanuki",
    role: "민첩 · 수집 · 기교",
    skillTitle: UNIQUE_SKILLS.tanuki.name,
    skillDetail: `쿨 ${UNIQUE_SKILLS.tanuki.cooldown}초 · 전방 ${HOMING_A_MIN_M}~${HOMING_A_MAX_M}m 유도 에메랄드 회오리탄 · ${UNIQUE_SKILLS.tanuki.slowSec}초 -${Math.round((1 - UNIQUE_SKILLS.tanuki.slowFactor) * 100)}% · 시전자 ${TANUKI_A_BOOST_SEC}초 +${Math.round((TANUKI_A_BOOST_MUL - 1) * 100)}% · 방어막으로 방어 가능 · 타이어 피해 0%`,
    skillPractice: `A는 ${UNIQUE_SKILLS.tanuki.name}! 앞쪽 상대를 락온해 에메랄드 회오리탄이 곡선을 그리며 쫓아가. 방어막을 안 켜면 맞고, 켜면 방어돼.`,
    ultTitle: ULTIMATES.tanuki.name,
    ultDetail: `${TANUKI_ULT_SEC}초 · 자석 태풍 ${TANUKI_TORNADO_WIDTH_KM}×${TANUKI_TORNADO_LENGTH_KM} 카트미터 · ±${TANUKI_TORNADO_SPAN_KM} KM 후진 스윕 · 방어막 관통`,
    ultPractice: `Z는 ${ULTIMATES.tanuki.name}! ${TANUKI_TORNADO_WIDTH_KM}×${TANUKI_TORNADO_LENGTH_KM} 카트미터 태풍이 트랙 중앙을 쓸어. 방어막으로 막을 수 없어!`,
    traitTitle: "행운의 잎사귀 질주",
    traitDetail: `기본 ${TANUKI_TARGET_KMH} km/h · 15초 타이어 -${TIRE_WEAR_PER_15S_BY_CHAR.tanuki}% · 클로버 ${TANUKI_CLOVER_GOAL_COUNT}개로 보상 선택 · 트랙 클로버를 직접 주우면 ${TANUKI_CLOVER_BOOST_SEC}초 속도 +${Math.round((TANUKI_CLOVER_BOOST_MUL - 1) * 100)}% (쿨 ${TANUKI_CLOVER_BOOST_COOLDOWN_SEC}초) · 장미 감속 강도·시간 ${Math.round(TANUKI_ROSE_RELIEF * 100)}% 경감 · 충돌 타이어는 기본 -${WALL_COLLISION_TIRE_DAMAGE}%`,
  },
];

export function getChampionGuide(id: CharacterId): ChampionGuide {
  return CHAMPION_GUIDE.find((item) => item.id === id) ?? CHAMPION_GUIDE[0];
}

export const ULTIMATE_VFX = {
  guardianScale: 1.45,
  guardianY: 4.7,
  guardianWidth: 5.51,
  fovAdd: 9,
  fadeSec: 0.45,
  shakeSec: 0.2,
} as const;
