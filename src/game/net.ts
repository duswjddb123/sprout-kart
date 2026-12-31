import type { CharacterId, TrackId } from "../config/constants";
import { readStoredNickname, resolveNickname, sanitizeNickname } from "./nickname";

export interface NetPose {
  id: string;
  character: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  s?: number;
  speed: number;
  lap: number;
  finished: boolean;
  finishTime: number;
  clover?: number;
  tireHealth?: number;
  tireWearTimer?: number;
  cloverGrace?: number;
  cloverGraceCd?: number;
  kartCharge?: number;
  kartChargeCd?: number;
  badge?: number;
  badgeKind?: "fast" | "slow";
  badgeSeq?: number;
  inPit?: boolean;
  pitExitBuff?: boolean;
  brakeGuard?: boolean;
  shieldActive?: boolean;
  homingTargetId?: string;
  bullUlt?: boolean;
  ceremony?: number;
  squashStun?: number;
  squashAge?: number;
  squashRecover?: number;
  goldShield?: boolean;
  cloverMagnet?: boolean;
  tireCool?: boolean;
  meteorSlow?: number;
  meteorSlowFactor?: number;
  meteorSpin?: number;
  meteorSpinSec?: number;
  reverseControl?: number;
  airborne?: number;
  airborneH?: number;
  meteorAir?: boolean;
  bullAir?: boolean;
  stormStun?: number;
}

export interface NetRewardDrop {
  id: string;
  ownerId: string;
  s0: number;
  d0: number;
  s1: number;
  d1: number;
  s2: number;
  d2: number;
}

export interface NetSkillCast {
  id: string;
  character: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  targetId: string;
  dx?: number;
  dz?: number;
}

export interface NetUltimateCast {
  id: string;
  character: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  s?: number;
  d?: number;
}

export interface NetUltMeteor {
  id: string;
  index: number;
  s: number;
  d: number;
  spawnAge: number;
  fallSec: number;
  kind?: "small" | "giant";
}

export interface NetUltTanuki {
  id: string;
  castS: number;
  startS: number;
  endS: number;
  startTime: number;
  duration: number;
  stolen: string;
  casterClover: number;
}

export interface NetRosterSlot {
  id: string;
  kartId?: string;
  character: CharacterId;
  charId?: CharacterId;
  ai: boolean;
  isAi?: boolean;
  travel: number;
  lat: number;
  slotIndex: number;
  gridIndex?: number;
}

export interface NetStartPayload {
  roomId: string;
  trackId: TrackId;
  roster: NetRosterSlot[];
  seed: number;
  startedAt: number;
  aiDifficulty: string;
}

export interface NetRoomState {
  roomId: string;
  status: "lobby" | "racing";
  track: TrackId | null;
  startPayload: NetStartPayload | null;
  peers: NetPeerInfo[];
}

export interface NetPeerInfo {
  id: string;
  character: CharacterId;
  host: boolean;
  ready?: boolean;
  slotIndex?: number;
  phase?: "lobby" | "racing" | "finished";
  rematch?: boolean;
  nickname?: string;
}

interface Handlers {
  onStatus: (text: string) => void;
  onRoom: (code: string, host: boolean, self: string) => void;
  onTrack: (id: TrackId) => void;
  onStart: (id: TrackId, roster: NetRosterSlot[], aiDifficulty?: string, startedAt?: number) => void;
  onRoomState?: (state: NetRoomState) => void;
  onPose: (pose: NetPose) => void;
  onSnap: (karts: NetPose[]) => void;
  onSkillCast: (cast: NetSkillCast) => void;
  onUltimateCast: (cast: NetUltimateCast) => void;
  onUltMeteor: (shot: NetUltMeteor) => void;
  onUltTanuki: (cast: NetUltTanuki) => void;
  onRewardDrop: (drop: NetRewardDrop) => void;
  onBye: (id: string) => void;
  onPeer: (peer: NetPeerInfo) => void;
  onPeers: (peers: NetPeerInfo[]) => void;
}

export interface RaceNet {
  createRoom: () => void;
  joinRoom: (code: string) => void;
  sendNick: (nickname: string) => void;
  sendTrack: (id: TrackId) => void;
  sendStart: (id: TrackId, roster: NetRosterSlot[], aiDifficulty?: string) => void;
  requestRaceSync: () => void;
  sendRaceFinished: () => void;
  returnToRoom: () => void;
  sendChar: (character: CharacterId) => void;
  sendReady: (ready: boolean) => void;
  sendPose: (pose: Omit<NetPose, "id"> & { id?: string }) => void;
  sendSnap: (karts: Array<Omit<NetPose, "id"> & { id: string }>) => void;
  sendSkillCast: (cast: Omit<NetSkillCast, "id"> & { id?: string }) => void;
  sendUltimateCast: (cast: Omit<NetUltimateCast, "id"> & { id?: string }) => void;
  sendUltMeteor: (shot: Omit<NetUltMeteor, "id"> & { id?: string }) => void;
  sendUltTanuki: (cast: Omit<NetUltTanuki, "id"> & { id?: string }) => void;
  sendRewardDrop: (drop: Omit<NetRewardDrop, "id"> & { id?: string }) => void;
  leaveRoom: () => void;
  close: () => void;
}

function raceSocketUrl(): string {
  const configured = (import.meta.env.VITE_MULTIPLAYER_SERVER_URL ?? "").trim();
  if (configured) {
    const url = new URL(configured);
    if (url.protocol === "http:") url.protocol = "ws:";
    if (url.protocol === "https:") url.protocol = "wss:";
    if (url.protocol !== "ws:" && url.protocol !== "wss:") {
      throw new Error("multiplayer server url must be ws or http");
    }
    if (!url.pathname || url.pathname === "/") url.pathname = "/race";
    return url.toString();
  }
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  return `${protocol}://${location.host}/race`;
}

function normalizeRoster(value: unknown): NetRosterSlot[] {
  if (!Array.isArray(value)) return [];
  const roster: NetRosterSlot[] = [];
  for (const slot of value) {
    if (!slot || typeof slot !== "object") continue;
    const item = slot as Partial<NetRosterSlot> & { kartId?: string; charId?: CharacterId; isAi?: boolean; gridIndex?: number };
    const id = typeof item.id === "string" ? item.id : typeof item.kartId === "string" ? item.kartId : "";
    const character = item.character ?? item.charId;
    if (!id || (character !== "bear" && character !== "hamster" && character !== "bull" && character !== "tanuki")) continue;
    roster.push({
      id,
      kartId: id,
      character,
      charId: character,
      ai: Boolean(item.ai ?? item.isAi),
      isAi: Boolean(item.ai ?? item.isAi),
      travel: Number(item.travel) || 0,
      lat: Number(item.lat) || 0,
      slotIndex: Number.isInteger(item.slotIndex) ? Number(item.slotIndex) : Number(item.gridIndex) || roster.length,
      gridIndex: Number.isInteger(item.gridIndex) ? Number(item.gridIndex) : Number(item.slotIndex) || roster.length,
    });
  }
  return roster;
}

function readPeerCharacter(value: unknown): CharacterId {
  return value === "hamster" || value === "bull" || value === "tanuki" ? value : "bear";
}

function normalizePeer(peer: Partial<NetPeerInfo> | null | undefined): NetPeerInfo | null {
  if (!peer || typeof peer.id !== "string" || !peer.id) return null;
  const slotIndex = Number.isInteger(peer.slotIndex) ? Number(peer.slotIndex) : 0;
  return {
    id: peer.id,
    character: readPeerCharacter(peer.character),
    host: Boolean(peer.host),
    ready: Boolean(peer.ready),
    slotIndex,
    phase: peer.phase === "racing" || peer.phase === "finished" ? peer.phase : "lobby",
    rematch: Boolean(peer.rematch),
    nickname: resolveNickname(typeof peer.nickname === "string" ? peer.nickname : "", slotIndex),
  };
}

function normalizePeers(value: unknown): NetPeerInfo[] {
  if (!Array.isArray(value)) return [];
  const list: NetPeerInfo[] = [];
  for (const peer of value) {
    const next = normalizePeer(peer as Partial<NetPeerInfo>);
    if (next) list.push(next);
  }
  return list;
}

function currentNickname(): string {
  return sanitizeNickname(readStoredNickname());
}

function readStartPayload(msg: { track?: TrackId; trackId?: TrackId; roomId?: string; roster?: unknown; seed?: number; startedAt?: number; aiDifficulty?: string }): { track: TrackId; roster: NetRosterSlot[]; aiDifficulty: string } | null {
  const track = msg.trackId ?? msg.track;
  if (track !== "village" && track !== "forest" && track !== "ice" && track !== "mine") return null;
  return { track, roster: normalizeRoster(msg.roster), aiDifficulty: typeof msg.aiDifficulty === "string" ? msg.aiDifficulty : "normal" };
}

export function connectRaceNet(handlers: Handlers): RaceNet {
  let socket: WebSocket | null = null;
  let open = false;
  let pending: string | null = null;
  let intentionalClose = false;
  let roomIntent: { kind: "create" } | { kind: "join"; code: string } | null = null;
  let lastRoomCode = "";
  let reconnectTimer = 0;
  let pingTimer = 0;
  const send = (payload: object): void => {
    if (socket && open) socket.send(JSON.stringify(payload));
  };
  const stopPing = (): void => {
    if (pingTimer) window.clearInterval(pingTimer);
    pingTimer = 0;
  };
  const startPing = (): void => {
    stopPing();
    pingTimer = window.setInterval(() => send({ t: "ping" }), 15000);
  };
  const scheduleReconnect = (): void => {
    if (intentionalClose || reconnectTimer) return;
    handlers.onStatus("연결이 끊겨 다시 연결하는 중");
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = 0;
      openSocket();
    }, 700);
  };
  const fail = (active?: WebSocket): void => {
    if (active && socket !== active) return;
    open = false;
    stopPing();
    if (intentionalClose) {
      handlers.onStatus("초대 서버에 연결되지 않았어요");
      return;
    }
    scheduleReconnect();
  };
  const openSocket = (): void => {
    try {
      socket = new WebSocket(raceSocketUrl());
    } catch {
      fail();
      return;
    }
    const active = socket;
    active.addEventListener("open", () => {
      if (socket !== active) return;
      open = true;
      handlers.onStatus("연결됨");
      startPing();
      if (pending) {
        send(JSON.parse(pending));
        pending = null;
      } else if (roomIntent?.kind === "join") {
        send({ t: "join", code: roomIntent.code, nickname: currentNickname() });
      } else if (lastRoomCode) {
        send({ t: "join", code: lastRoomCode, nickname: currentNickname() });
      } else if (roomIntent?.kind === "create") {
        send({ t: "create", nickname: currentNickname() });
      }
    });
    active.addEventListener("close", () => fail(active));
    active.addEventListener("error", () => fail(active));
    bindMessages(active);
  };
  const bindMessages = (active: WebSocket): void => {
  active.addEventListener("message", (event) => {
    let msg: { t?: string; code?: string; host?: boolean; id?: string; self?: string; message?: string; track?: TrackId; trackId?: TrackId; roomId?: string; status?: string; startPayload?: NetStartPayload | null; seed?: number; startedAt?: number; aiDifficulty?: string; character?: CharacterId; x?: number; y?: number; z?: number; yaw?: number; s?: number; d?: number; index?: number; spawnAge?: number; fallSec?: number; kind?: string; targetId?: string; dx?: number; dz?: number; castS?: number; startS?: number; endS?: number; startTime?: number; duration?: number; stolen?: string; casterClover?: number; ownerId?: string; s0?: number; d0?: number; s1?: number; d1?: number; s2?: number; d2?: number; roster?: NetRosterSlot[]; peers?: NetPeerInfo[]; karts?: NetPose[] };
    try {
      msg = JSON.parse(String(event.data)) as typeof msg;
    } catch {
      return;
    }
    if (msg.t === "pong" || msg.t === "ping") {
      if (msg.t === "ping") send({ t: "pong" });
      return;
    }
    if (msg.t === "room" && msg.code) {
      lastRoomCode = msg.code;
      roomIntent = { kind: "join", code: msg.code };
      handlers.onRoom(msg.code, Boolean(msg.host), typeof msg.self === "string" ? msg.self : "");
      return;
    }
    if (msg.t === "room_state") {
      const peers = normalizePeers(msg.peers);
      const start = msg.startPayload && typeof msg.startPayload === "object" ? msg.startPayload : null;
      const track = msg.track === "village" || msg.track === "forest" || msg.track === "ice" || msg.track === "mine" ? msg.track : null;
      handlers.onRoomState?.({
        roomId: typeof msg.roomId === "string" ? msg.roomId : lastRoomCode,
        status: msg.status === "racing" ? "racing" : "lobby",
        track,
        startPayload: start
          ? {
              roomId: typeof start.roomId === "string" ? start.roomId : lastRoomCode,
              trackId: start.trackId === "forest" || start.trackId === "ice" || start.trackId === "mine" ? start.trackId : "village",
              roster: normalizeRoster(start.roster),
              seed: typeof start.seed === "number" ? start.seed : 0,
              startedAt: typeof start.startedAt === "number" ? start.startedAt : 0,
              aiDifficulty: typeof start.aiDifficulty === "string" ? start.aiDifficulty : "normal",
            }
          : null,
        peers,
      });
      if (msg.status === "racing" && start) {
        const parsed = readStartPayload({ track: start.trackId, trackId: start.trackId, roster: start.roster });
        if (parsed) handlers.onStart(parsed.track, parsed.roster, start.aiDifficulty, typeof start.startedAt === "number" ? start.startedAt : undefined);
      }
      return;
    }
    if (msg.t === "error") {
      handlers.onStatus(msg.message ?? "참가에 실패했어요");
      return;
    }
    if (msg.t === "peer") {
      handlers.onStatus("친구가 들어왔어요");
      if (typeof msg.id === "string") {
        const peer = normalizePeer({
          id: msg.id,
          character: readPeerCharacter(msg.character),
          host: Boolean(msg.host),
          nickname: typeof (msg as { nickname?: string }).nickname === "string" ? (msg as { nickname?: string }).nickname : "",
        });
        if (peer) handlers.onPeer(peer);
      }
      return;
    }
    if (msg.t === "peers" && Array.isArray(msg.peers)) {
      handlers.onPeers(normalizePeers(msg.peers));
      return;
    }
    if (msg.t === "char" && typeof msg.id === "string" && msg.character) {
      handlers.onPeer({
        id: msg.id,
        character: readPeerCharacter(msg.character),
        host: Boolean(msg.host),
      });
      return;
    }
    if (msg.t === "track" && msg.track) handlers.onTrack(msg.track);
    if ((msg.t === "start" || msg.t === "race_started") && (msg.track || msg.trackId)) {
      const parsed = readStartPayload(msg);
      if (parsed) handlers.onStart(parsed.track, parsed.roster, parsed.aiDifficulty, typeof msg.startedAt === "number" ? msg.startedAt : undefined);
    }
    if (msg.t === "pose" && msg.id) handlers.onPose(msg as unknown as NetPose);
    if (msg.t === "snap" && Array.isArray(msg.karts)) handlers.onSnap(msg.karts.filter((kart) => kart && typeof kart.id === "string"));
    if (msg.t === "skillCast" && msg.id && msg.character) {
      handlers.onSkillCast({
        id: msg.id,
        character: msg.character,
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        z: Number(msg.z) || 0,
        yaw: Number(msg.yaw) || 0,
        targetId: typeof msg.targetId === "string" ? msg.targetId : "",
        dx: typeof msg.dx === "number" ? msg.dx : undefined,
        dz: typeof msg.dz === "number" ? msg.dz : undefined,
      });
    }
    if (msg.t === "ultimateCast" && msg.id && msg.character) {
      handlers.onUltimateCast({
        id: msg.id,
        character: msg.character,
        x: Number(msg.x) || 0,
        y: Number(msg.y) || 0,
        z: Number(msg.z) || 0,
        yaw: Number(msg.yaw) || 0,
        s: typeof msg.s === "number" ? msg.s : undefined,
        d: typeof msg.d === "number" ? msg.d : undefined,
      });
    }
    if (msg.t === "ultMeteor" && msg.id && typeof msg.index === "number" && typeof msg.s === "number" && typeof msg.d === "number") {
      handlers.onUltMeteor({
        id: msg.id,
        index: msg.index,
        s: msg.s,
        d: msg.d,
        spawnAge: typeof msg.spawnAge === "number" ? msg.spawnAge : 0,
        fallSec: typeof msg.fallSec === "number" ? msg.fallSec : 0.6,
        kind: msg.kind === "giant" || msg.index === 7 ? "giant" : "small",
      });
    }
    if (msg.t === "ultTanuki" && msg.id && typeof msg.castS === "number") {
      handlers.onUltTanuki({
        id: msg.id,
        castS: msg.castS,
        startS: typeof msg.startS === "number" ? msg.startS : msg.castS,
        endS: typeof msg.endS === "number" ? msg.endS : msg.castS,
        startTime: typeof msg.startTime === "number" ? msg.startTime : 0,
        duration: typeof msg.duration === "number" ? msg.duration : 5,
        stolen: typeof msg.stolen === "string" ? msg.stolen : "",
        casterClover: typeof msg.casterClover === "number" ? msg.casterClover : 0,
      });
    }
    if (msg.t === "rewardDrop" && msg.id && typeof msg.s0 === "number") {
      handlers.onRewardDrop({
        id: msg.id,
        ownerId: typeof msg.ownerId === "string" ? msg.ownerId : msg.id,
        s0: msg.s0,
        d0: typeof msg.d0 === "number" ? msg.d0 : 0,
        s1: typeof msg.s1 === "number" ? msg.s1 : msg.s0,
        d1: typeof msg.d1 === "number" ? msg.d1 : 0,
        s2: typeof msg.s2 === "number" ? msg.s2 : msg.s0,
        d2: typeof msg.d2 === "number" ? msg.d2 : 0,
      });
    }
    if (msg.t === "bye" && msg.id) handlers.onBye(msg.id);
  });
  };

  openSocket();

  const queue = (payload: object): void => {
    if (open) send(payload);
    else pending = JSON.stringify(payload);
  };

  return {
    createRoom: () => {
      roomIntent = { kind: "create" };
      queue({ t: "create", nickname: currentNickname() });
    },
    joinRoom: (code) => {
      const next = code.trim().toUpperCase();
      roomIntent = { kind: "join", code: next };
      lastRoomCode = next;
      queue({ t: "join", code: next, nickname: currentNickname() });
    },
    sendNick: (nickname) => send({ t: "nick", nickname: sanitizeNickname(nickname) }),
    sendTrack: (id) => send({ t: "track", track: id }),
    sendStart: (id, roster, aiDifficulty) => {
      const difficulty = aiDifficulty === "easy" || aiDifficulty === "hard" ? aiDifficulty : "normal";
      send({ t: "start_race", track: id, trackId: id, roster, aiDifficulty: difficulty });
      send({ t: "start", track: id, roster, aiDifficulty: difficulty });
    },
    requestRaceSync: () => send({ t: "request_race_sync" }),
    sendRaceFinished: () => send({ t: "race_finished" }),
    returnToRoom: () => send({ t: "return_room" }),
    sendChar: (character) => send({ t: "char", character }),
    sendReady: (ready) => send({ t: "ready", ready }),
    sendPose: (pose) => send({ t: "pose", ...pose }),
    sendSnap: (karts) => send({ t: "snap", karts }),
    sendSkillCast: (cast) => send({ t: "skillCast", ...cast }),
    sendUltimateCast: (cast) => send({ t: "ultimateCast", ...cast }),
    sendUltMeteor: (shot) => send({ t: "ultMeteor", ...shot }),
    sendUltTanuki: (cast) => send({ t: "ultTanuki", ...cast }),
    sendRewardDrop: (drop) => send({ t: "rewardDrop", ...drop }),
    leaveRoom: () => {
      roomIntent = null;
      lastRoomCode = "";
      send({ t: "leave" });
    },
    close: () => {
      intentionalClose = true;
      roomIntent = null;
      lastRoomCode = "";
      stopPing();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      socket?.close();
    },
  };
}
