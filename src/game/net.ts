import type { CharacterId, TrackId } from "../config/constants";

export interface NetPose {
  id: string;
  character: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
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
  bullUlt?: boolean;
  ceremony?: number;
  squashStun?: number;
  squashAge?: number;
  squashRecover?: number;
  goldShield?: boolean;
  cloverMagnet?: boolean;
  tireCool?: boolean;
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
  character: CharacterId;
  ai: boolean;
  travel: number;
  lat: number;
  slotIndex: number;
}

export interface NetPeerInfo {
  id: string;
  character: CharacterId;
  host: boolean;
  ready?: boolean;
  slotIndex?: number;
}

interface Handlers {
  onStatus: (text: string) => void;
  onRoom: (code: string, host: boolean, self: string) => void;
  onTrack: (id: TrackId) => void;
  onStart: (id: TrackId, roster: NetRosterSlot[]) => void;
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
  sendTrack: (id: TrackId) => void;
  sendStart: (id: TrackId, roster: NetRosterSlot[]) => void;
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

export function connectRaceNet(handlers: Handlers): RaceNet {
  let socket: WebSocket | null = null;
  let open = false;
  let pending: string | null = null;
  const send = (payload: object): void => {
    if (socket && open) socket.send(JSON.stringify(payload));
  };
  const fail = (): void => {
    open = false;
    handlers.onStatus("초대 서버에 연결되지 않았어요");
  };
  try {
    socket = new WebSocket(raceSocketUrl());
  } catch {
    fail();
  }
  socket?.addEventListener("open", () => {
    open = true;
    handlers.onStatus("연결됨");
    if (pending) {
      send(JSON.parse(pending));
      pending = null;
    }
  });
  socket?.addEventListener("close", fail);
  socket?.addEventListener("error", fail);
  socket?.addEventListener("message", (event) => {
    let msg: { t?: string; code?: string; host?: boolean; id?: string; self?: string; message?: string; track?: TrackId; character?: CharacterId; x?: number; y?: number; z?: number; yaw?: number; s?: number; d?: number; index?: number; spawnAge?: number; fallSec?: number; targetId?: string; castS?: number; startS?: number; endS?: number; startTime?: number; duration?: number; stolen?: string; casterClover?: number; ownerId?: string; s0?: number; d0?: number; s1?: number; d1?: number; s2?: number; d2?: number; roster?: NetRosterSlot[]; peers?: NetPeerInfo[]; karts?: NetPose[] };
    try {
      msg = JSON.parse(String(event.data)) as typeof msg;
    } catch {
      return;
    }
    if (msg.t === "room" && msg.code) {
      handlers.onRoom(msg.code, Boolean(msg.host), typeof msg.self === "string" ? msg.self : "");
      return;
    }
    if (msg.t === "error") {
      handlers.onStatus(msg.message ?? "참가에 실패했어요");
      return;
    }
    if (msg.t === "peer") {
      handlers.onStatus("친구가 들어왔어요");
      if (typeof msg.id === "string") {
        handlers.onPeer({
          id: msg.id,
          character: msg.character === "hamster" || msg.character === "bull" || msg.character === "tanuki" ? msg.character : "bear",
          host: Boolean(msg.host),
        });
      }
      return;
    }
    if (msg.t === "peers" && Array.isArray(msg.peers)) {
      handlers.onPeers(msg.peers.flatMap((peer) => {
        if (!peer || typeof peer.id !== "string") return [];
        const character = peer.character === "hamster" || peer.character === "bull" || peer.character === "tanuki" ? peer.character : "bear";
        return [{
          id: peer.id,
          character,
          host: Boolean(peer.host),
          ready: Boolean(peer.ready),
          slotIndex: Number.isInteger(peer.slotIndex) ? peer.slotIndex : 0,
        }];
      }));
      return;
    }
    if (msg.t === "char" && typeof msg.id === "string" && msg.character) {
      handlers.onPeer({ id: msg.id, character: msg.character, host: Boolean(msg.host) });
      return;
    }
    if (msg.t === "track" && msg.track) handlers.onTrack(msg.track);
    if (msg.t === "start" && msg.track) handlers.onStart(msg.track, Array.isArray(msg.roster) ? msg.roster : []);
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

  const queue = (payload: object): void => {
    if (open) send(payload);
    else pending = JSON.stringify(payload);
  };

  return {
    createRoom: () => queue({ t: "create" }),
    joinRoom: (code) => queue({ t: "join", code: code.trim().toUpperCase() }),
    sendTrack: (id) => send({ t: "track", track: id }),
    sendStart: (id, roster) => send({ t: "start", track: id, roster }),
    sendChar: (character) => send({ t: "char", character }),
    sendReady: (ready) => send({ t: "ready", ready }),
    sendPose: (pose) => send({ t: "pose", ...pose }),
    sendSnap: (karts) => send({ t: "snap", karts }),
    sendSkillCast: (cast) => send({ t: "skillCast", ...cast }),
    sendUltimateCast: (cast) => send({ t: "ultimateCast", ...cast }),
    sendUltMeteor: (shot) => send({ t: "ultMeteor", ...shot }),
    sendUltTanuki: (cast) => send({ t: "ultTanuki", ...cast }),
    sendRewardDrop: (drop) => send({ t: "rewardDrop", ...drop }),
    leaveRoom: () => send({ t: "leave" }),
    close: () => socket?.close(),
  };
}
