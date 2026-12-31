import { createHash } from "node:crypto";

const MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const ROOM_CODE = /^[A-Z0-9]{4}$/;
const TRACKS = new Set(["village", "forest", "ice", "mine"]);
const CHARACTERS = new Set(["bear", "hamster", "bull", "tanuki"]);
const MAX_ROOM_MEMBERS = 6;
const SNAP_BACKPRESSURE_BYTES = 64 * 1024;
const MAX_CONNECTIONS = 80;
const MAX_CONNECTIONS_PER_IP = 32;
const RATE_PER_SEC = 180;
const RATE_BURST = 240;
const RATE_STRIKES = 8;
const rooms = new Map();
const peers = new Map();
const connections = new Map();
const ipCounts = new Map();

function tunnelHost() {
  const raw = (process.env.TUNNEL_HOST ?? process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS ?? "").trim().toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(raw)) return "";
  return raw;
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://duswjddb123.github.io",
  "capacitor://localhost",
  "ionic://localhost",
  "https://localhost",
  "http://localhost",
];

function allowedOrigins() {
  const extra = String(process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((item) => item.trim().replace(/\/$/, ""))
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function normalizeOrigin(originHeader) {
  try {
    const url = new URL(originHeader);
    return url.origin === "null" ? originHeader.replace(/\/$/, "") : url.origin;
  } catch {
    return "";
  }
}

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return rooms.has(code) ? makeCode() : code;
}

function sendText(socket, text, droppable = false) {
  if (droppable && (socket.writableLength ?? 0) >= SNAP_BACKPRESSURE_BYTES) return false;
  const payload = Buffer.from(text);
  const len = payload.length;
  let header;
  if (len < 126) header = Buffer.from([0x81, len]);
  else {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  }
  socket.write(Buffer.concat([header, payload]));
  return true;
}

function sendJson(socket, payload) {
  sendText(socket, JSON.stringify(payload));
}

function closePolitely(socket, message) {
  try {
    if (message) sendJson(socket, { t: "error", message });
    socket.end();
  } catch {
    socket.destroy();
  }
}

function broadcast(room, text, except, droppable = false) {
  for (const member of room.members) {
    if (member !== except) sendText(member, text, droppable);
  }
}

function broadcastAll(room, text, droppable = false) {
  for (const member of room.members) sendText(member, text, droppable);
}

function inRace(peer) {
  return peer?.phase === "racing" || peer?.phase === "finished";
}

function broadcastRace(room, text, except, droppable = false) {
  for (const member of room.members) {
    if (member !== except && inRace(peers.get(member))) sendText(member, text, droppable);
  }
}

function settleRoom(room) {
  if (!room.racing) return;
  for (const member of room.members) {
    if (inRace(peers.get(member))) return;
  }
  room.racing = false;
  room.status = "lobby";
  room.startPayload = null;
  room.ghosts.clear();
}

const RACE_TRAFFIC = new Set(["pose", "snap", "skillCast", "ultimateCast", "ultMeteor", "ultTanuki", "rewardDrop"]);

function roomStatePayload(room, code) {
  return {
    t: "room_state",
    roomId: code,
    status: room.racing ? "racing" : "lobby",
    track: room.track ?? null,
    startPayload: room.startPayload ?? null,
    peers: peerList(room),
  };
}

function allMembersReady(room) {
  for (const member of room.members) {
    const peer = peers.get(member);
    if (!peer || !peer.ready) return false;
  }
  return room.members.size > 0;
}

function isPrivateHostname(host) {
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") return true;
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return false;
  const nums = parts.map((part) => Number(part));
  if (nums.some((num) => num > 255)) return false;
  const [a, b] = nums;
  if (a === 10 || a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export function originAllowed(originHeader) {
  if (typeof originHeader !== "string" || originHeader.length === 0 || originHeader.length > 200) return false;
  let url;
  try {
    url = new URL(originHeader);
  } catch {
    return false;
  }
  const origin = normalizeOrigin(originHeader);
  if (origin && allowedOrigins().has(origin)) return true;
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (isPrivateHostname(host)) return true;
  const allowed = tunnelHost();
  return Boolean(allowed) && host === allowed;
}

function trustProxy() {
  const flag = String(process.env.TRUST_PROXY ?? "").trim().toLowerCase();
  return flag === "1" || flag === "true" || process.env.RENDER === "true";
}

function clientIp(req) {
  const remote = String(req.socket.remoteAddress ?? "");
  const loopback = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  const cloudflare = req.headers["cf-connecting-ip"];
  if (loopback && typeof cloudflare === "string" && cloudflare.length > 0 && cloudflare.length < 64) return cloudflare;
  if (trustProxy()) {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.length > 0 && forwarded.length < 200) {
      const first = forwarded.split(",")[0]?.trim() ?? "";
      if (first) return first;
    }
  }
  return remote || "unknown";
}

function releaseConnection(socket) {
  const ip = connections.get(socket);
  if (!ip) return;
  connections.delete(socket);
  const next = (ipCounts.get(ip) ?? 1) - 1;
  if (next <= 0) ipCounts.delete(ip);
  else ipCounts.set(ip, next);
}

function drop(socket) {
  const peer = peers.get(socket);
  releaseConnection(socket);
  if (!peer) return;
  peers.delete(socket);
  const room = rooms.get(peer.code);
  if (!room) return;
  room.members.delete(socket);
  broadcast(room, JSON.stringify({ t: "bye", id: peer.id }), socket);
  if (room.members.size === 0) {
    rooms.delete(peer.code);
    return;
  }
  if (room.racing && inRace(peer)) room.ghosts.set(peer.id, peer.character ?? "bear");
  const wasRacing = room.racing;
  settleRoom(room);
  if (room.hostId === peer.id) {
    let nextPeer = null;
    let nextSocket = null;
    for (const member of room.members) {
      const candidate = peers.get(member);
      if (!candidate) continue;
      if (!nextPeer || (candidate.slotIndex ?? 99) < (nextPeer.slotIndex ?? 99)) {
        nextPeer = candidate;
        nextSocket = member;
      }
    }
    if (nextPeer && nextSocket) {
      room.hostId = nextPeer.id;
      sendJson(nextSocket, { t: "room", code: peer.code, host: true, self: nextPeer.id });
    }
  }
  broadcast(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
  if (wasRacing && !room.racing) broadcastAll(room, JSON.stringify(roomStatePayload(room, peer.code)));
}

function finiteIn(value, min, max) {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function clampFinite(value, min, max) {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

function readTrack(msg) {
  return typeof msg.track === "string" && TRACKS.has(msg.track) ? msg.track : null;
}

function readChar(value) {
  return typeof value === "string" && CHARACTERS.has(value) ? value : null;
}

const NICKNAME_MAX_LEN = 8;

function isNicknameChar(ch) {
  const code = ch.codePointAt(0) ?? 0;
  if (code === 0x20) return true;
  if (code >= 0x30 && code <= 0x39) return true;
  if (code >= 0x41 && code <= 0x5a) return true;
  if (code >= 0x61 && code <= 0x7a) return true;
  if (code >= 0xac00 && code <= 0xd7a3) return true;
  if (code >= 0x1100 && code <= 0x11ff) return true;
  if (code >= 0x3130 && code <= 0x318f) return true;
  if (code >= 0xa960 && code <= 0xa97f) return true;
  if (code >= 0xd7b0 && code <= 0xd7ff) return true;
  return false;
}

function defaultNickname(slotIndex) {
  const slot = Number.isInteger(slotIndex) ? Math.max(0, Math.min(5, slotIndex)) : 0;
  return `플레이어 ${slot + 1}`;
}

function readNickname(raw, slotIndex) {
  if (typeof raw !== "string") return defaultNickname(slotIndex);
  const trimmed = raw.trim();
  let out = "";
  let count = 0;
  for (const ch of trimmed) {
    if (!isNicknameChar(ch)) continue;
    out += ch;
    count += 1;
    if (count >= NICKNAME_MAX_LEN) break;
  }
  const nick = out.trim();
  return nick || defaultNickname(slotIndex);
}

function readAiId(value) {
  return typeof value === "string" && /^ai-[0-5]$/.test(value) ? value : null;
}

function readKartId(value) {
  if (typeof value !== "string") return "";
  const id = value.slice(0, 24);
  return /^[a-zA-Z0-9_-]+$/.test(id) ? id : "";
}

function roomMemberIds(room) {
  const ids = new Set();
  for (const member of room.members) {
    const peer = peers.get(member);
    if (peer) ids.add(peer.id);
  }
  return ids;
}

function readRoster(value, room) {
  if (!Array.isArray(value) || value.length !== MAX_ROOM_MEMBERS) return null;
  const roster = [];
  const ids = new Set();
  const slots = new Set();
  const members = roomMemberIds(room);
  const humans = new Set();
  for (const slot of value) {
    if (!slot || typeof slot !== "object") return null;
    const id = readKartId(slot.id);
    const character = readChar(slot.character);
    const travel = clampFinite(slot.travel, -40, 80);
    const lat = clampFinite(slot.lat, -12, 12);
    const slotIndex = Number.isInteger(slot.slotIndex) ? slot.slotIndex : roster.length;
    const ai = Boolean(slot.ai);
    if (!id || !character || travel === null || lat === null || ids.has(id)) return null;
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex > 5 || slots.has(slotIndex)) return null;
    if (ai) {
      if (!readAiId(id)) return null;
    } else if (!members.has(id) || humans.has(id)) {
      return null;
    } else {
      humans.add(id);
    }
    ids.add(id);
    slots.add(slotIndex);
    roster.push({
      id,
      kartId: id,
      character,
      charId: character,
      ai,
      isAi: ai,
      travel: round2(travel),
      lat: round2(lat),
      slotIndex,
      gridIndex: slotIndex,
    });
  }
  if (humans.size !== members.size) return null;
  for (const id of members) {
    if (!humans.has(id)) return null;
  }
  return roster;
}

function nextSlot(room) {
  const used = new Set();
  for (const member of room.members) {
    const peer = peers.get(member);
    if (peer && Number.isInteger(peer.slotIndex)) used.add(peer.slotIndex);
  }
  for (let i = 0; i < MAX_ROOM_MEMBERS; i += 1) {
    if (!used.has(i)) return i;
  }
  return 0;
}

function peerList(room) {
  const list = [];
  for (const member of room.members) {
    const peer = peers.get(member);
    if (!peer) continue;
    list.push({
      id: peer.id,
      character: peer.character ?? "bear",
      host: room.hostId === peer.id,
      ready: Boolean(peer.ready),
      slotIndex: Number.isInteger(peer.slotIndex) ? peer.slotIndex : 0,
      phase: peer.phase ?? "lobby",
      rematch: Boolean(peer.rematch),
      nickname: readNickname(peer.nickname, Number.isInteger(peer.slotIndex) ? peer.slotIndex : 0),
    });
  }
  list.sort((a, b) => a.slotIndex - b.slotIndex);
  return list;
}

function poseOwnerId(peer, room, msg) {
  if (room.hostId === peer.id) {
    const aiId = readAiId(msg.id);
    if (aiId) return aiId;
    const ghostId = readKartId(msg.id);
    if (ghostId && room.ghosts.has(ghostId)) return ghostId;
  }
  return peer.id;
}

function hostSnapId(peer, room, msg) {
  if (room.hostId !== peer.id) return "";
  const aiId = readAiId(msg.id);
  if (aiId) return aiId;
  const ghostId = readKartId(msg.id);
  if (ghostId && room.ghosts.has(ghostId)) return ghostId;
  return "";
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function readPose(msg, id) {
  if (typeof msg.character !== "string" || !CHARACTERS.has(msg.character)) return null;
  const x = clampFinite(msg.x, -20000, 20000);
  const y = clampFinite(msg.y, -500, 500);
  const z = clampFinite(msg.z, -20000, 20000);
  const yaw = clampFinite(msg.yaw, -1000, 1000);
  const speed = clampFinite(msg.speed, -50, 400);
  if (x === null || y === null || z === null || yaw === null || speed === null) return null;
  if (!finiteIn(msg.lap, 0, 20) || !finiteIn(msg.finishTime, 0, 36000)) return null;
  if (typeof msg.finished !== "boolean") return null;
  const pose = {
    t: "pose",
    id,
    character: msg.character,
    x: round2(x),
    y: round2(y),
    z: round2(z),
    yaw: round3(yaw),
    speed: round2(speed),
    lap: msg.lap,
    finished: msg.finished,
    finishTime: round2(msg.finishTime),
  };
  if (finiteIn(msg.s, -20, 20000)) pose.s = round2(msg.s);
  if (finiteIn(msg.clover, 0, 28) && Number.isInteger(msg.clover)) pose.clover = msg.clover;
  if (finiteIn(msg.tireHealth, 0, 100)) pose.tireHealth = round2(msg.tireHealth);
  if (finiteIn(msg.tireWearTimer, 0, 20)) pose.tireWearTimer = round2(msg.tireWearTimer);
  if (finiteIn(msg.cloverGrace, 0.01, 4)) pose.cloverGrace = round2(msg.cloverGrace);
  if (finiteIn(msg.cloverGraceCd, 0.01, 4)) pose.cloverGraceCd = round2(msg.cloverGraceCd);
  if (finiteIn(msg.kartCharge, 0.01, 2.5)) pose.kartCharge = round2(msg.kartCharge);
  if (finiteIn(msg.kartChargeCd, 0.01, 2.5)) pose.kartChargeCd = round2(msg.kartChargeCd);
  if (finiteIn(msg.badge, 1, 500) && (msg.badgeKind === "fast" || msg.badgeKind === "slow") && finiteIn(msg.badgeSeq, 0, 100000) && Number.isInteger(msg.badgeSeq)) {
    pose.badge = msg.badge;
    pose.badgeKind = msg.badgeKind;
    pose.badgeSeq = msg.badgeSeq;
  }
  if (msg.inPit === true) pose.inPit = true;
  if (msg.pitExitBuff === true) pose.pitExitBuff = true;
  if (msg.brakeGuard === true) pose.brakeGuard = true;
  if (msg.shieldActive === true) pose.shieldActive = true;
  if (typeof msg.homingTargetId === "string" && msg.homingTargetId.length > 0 && msg.homingTargetId.length <= 32) {
    pose.homingTargetId = msg.homingTargetId;
  }
  if (msg.bullUlt === true) pose.bullUlt = true;
  if (msg.goldShield === true) pose.goldShield = true;
  if (msg.cloverMagnet === true) pose.cloverMagnet = true;
  if (msg.tireCool === true) pose.tireCool = true;
  if (finiteIn(msg.ceremony, 0.01, 2)) pose.ceremony = round2(msg.ceremony);
  if (finiteIn(msg.squashStun, 0.01, 3)) pose.squashStun = round2(msg.squashStun);
  if (finiteIn(msg.squashAge, 0.01, 4)) pose.squashAge = round2(msg.squashAge);
  if (finiteIn(msg.squashRecover, 0.01, 1)) pose.squashRecover = round2(msg.squashRecover);
  if (finiteIn(msg.meteorSlow, 0.01, 2)) pose.meteorSlow = round2(msg.meteorSlow);
  if (finiteIn(msg.meteorSlowFactor, 0.5, 0.7)) pose.meteorSlowFactor = round2(msg.meteorSlowFactor);
  if (finiteIn(msg.meteorSpin, 0.01, 0.8)) pose.meteorSpin = round2(msg.meteorSpin);
  if (finiteIn(msg.meteorSpinSec, 0.7, 0.8)) pose.meteorSpinSec = round2(msg.meteorSpinSec);
  if (finiteIn(msg.reverseControl, 0.01, 2)) pose.reverseControl = round2(msg.reverseControl);
  if (finiteIn(msg.airborne, 0.01, 1.6)) pose.airborne = round2(msg.airborne);
  if (finiteIn(msg.airborneH, 0.01, 5)) pose.airborneH = round2(msg.airborneH);
  if (msg.meteorAir === true) pose.meteorAir = true;
  if (msg.bullAir === true) pose.bullAir = true;
  if (finiteIn(msg.stormStun, 0.01, 1.1)) pose.stormStun = round2(msg.stormStun);
  return pose;
}

function allowRate(peer) {
  const now = Date.now();
  if (now - peer.windowStart >= 1000) {
    peer.windowStart = now;
    peer.count = 0;
  }
  peer.count += 1;
  if (peer.count <= RATE_PER_SEC || peer.count <= RATE_BURST) return true;
  peer.strikes += 1;
  return false;
}

function onMessage(socket, raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  try {
    if (!msg || typeof msg !== "object" || Array.isArray(msg) || typeof msg.t !== "string" || msg.t.length > 32) return;
    const existing = peers.get(socket);
    if (existing && !allowRate(existing)) {
      if (existing.strikes >= RATE_STRIKES) closePolitely(socket, "메시지가 너무 많아 연결을 종료했어요");
      return;
    }
    if (msg.t === "create") {
      if (existing) return;
      const code = makeCode();
      const id = `p${Math.random().toString(36).slice(2, 8)}`;
      const room = { members: new Set([socket]), hostId: id, racing: false, status: "lobby", track: "village", startPayload: null, ghosts: new Map() };
      rooms.set(code, room);
      peers.set(socket, { id, code, character: "bear", ready: false, slotIndex: 0, nickname: readNickname(msg.nickname, 0), windowStart: Date.now(), count: 1, strikes: 0 });
      sendJson(socket, { t: "room", code, host: true, self: id });
      sendJson(socket, { t: "peers", peers: peerList(room) });
      sendJson(socket, roomStatePayload(room, code));
      return;
    }
    if (msg.t === "join") {
      if (existing) return;
      const code = typeof msg.code === "string" ? msg.code.trim().toUpperCase() : "";
      if (!ROOM_CODE.test(code)) {
        sendJson(socket, { t: "error", message: "방 코드가 올바르지 않아요" });
        return;
      }
      const room = rooms.get(code);
      if (!room) {
        sendJson(socket, { t: "error", message: "없는 방이에요" });
        return;
      }
      if (room.members.size >= MAX_ROOM_MEMBERS) {
        sendJson(socket, { t: "error", message: "방이 가득 찼어요" });
        return;
      }
      if (room.racing) {
        sendJson(socket, { t: "error", message: "이미 레이스가 시작된 방이에요" });
        return;
      }
      const id = `p${Math.random().toString(36).slice(2, 8)}`;
      const slotIndex = nextSlot(room);
      room.members.add(socket);
      peers.set(socket, { id, code, character: "bear", ready: false, slotIndex, nickname: readNickname(msg.nickname, slotIndex), windowStart: Date.now(), count: 1, strikes: 0 });
      sendJson(socket, { t: "room", code, host: false, self: id });
      sendJson(socket, { t: "peers", peers: peerList(room) });
      sendJson(socket, roomStatePayload(room, code));
      broadcast(room, JSON.stringify({ t: "peers", peers: peerList(room) }), socket);
      broadcast(room, JSON.stringify(roomStatePayload(room, code)), socket);
      return;
    }
    const peer = peers.get(socket);
    if (!peer) return;
    const room = rooms.get(peer.code);
    if (!room) return;
    if (msg.t === "leave") {
      drop(socket);
      try {
        socket.end();
      } catch {
        socket.destroy();
      }
      return;
    }
    if (msg.t === "char") {
      const character = readChar(msg.character);
      if (!character) return;
      peer.character = character;
      broadcast(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
      return;
    }
    if (msg.t === "nick") {
      peer.nickname = readNickname(msg.nickname, Number.isInteger(peer.slotIndex) ? peer.slotIndex : 0);
      broadcastAll(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
      broadcastAll(room, JSON.stringify(roomStatePayload(room, peer.code)));
      return;
    }
    if (msg.t === "ready") {
      peer.ready = Boolean(msg.ready);
      broadcastAll(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
      broadcastAll(room, JSON.stringify(roomStatePayload(room, peer.code)));
      return;
    }
    if (msg.t === "ping") {
      sendJson(socket, { t: "pong", at: Date.now() });
      return;
    }
    if (msg.t === "race_finished") {
      if (!room.racing || peer.phase !== "racing") return;
      peer.phase = "finished";
      broadcastAll(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
      return;
    }
    if (msg.t === "return_room") {
      if (inRace(peer)) {
        peer.phase = "lobby";
        peer.rematch = true;
        peer.ready = true;
        settleRoom(room);
      }
      broadcastAll(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
      broadcastAll(room, JSON.stringify(roomStatePayload(room, peer.code)));
      return;
    }
    if (msg.t === "request_race_sync") {
      if (room.racing && room.startPayload && inRace(peer)) {
        sendJson(socket, { t: "race_started", ...room.startPayload, track: room.startPayload.trackId });
        sendJson(socket, roomStatePayload(room, peer.code));
      } else {
        sendJson(socket, roomStatePayload(room, peer.code));
      }
      return;
    }
    if (msg.t === "track" || msg.t === "start" || msg.t === "start_race") {
      if (room.hostId !== peer.id) {
        sendJson(socket, { t: "error", message: "방장만 출발할 수 있어요" });
        return;
      }
      const track = readTrack(msg) ?? (typeof msg.trackId === "string" && TRACKS.has(msg.trackId) ? msg.trackId : null);
      if (!track) {
        sendJson(socket, { t: "error", message: "트랙이 올바르지 않아요" });
        return;
      }
      if (msg.t === "start" || msg.t === "start_race") {
        if (room.racing && room.startPayload) {
          if (inRace(peer)) sendJson(socket, { t: "race_started", ...room.startPayload, track: room.startPayload.trackId });
          else sendJson(socket, { t: "error", message: "친구가 방으로 돌아오면 출발할 수 있어요" });
          return;
        }
        peer.ready = true;
        if (!allMembersReady(room)) {
          broadcastAll(room, JSON.stringify({ t: "peers", peers: peerList(room) }));
          sendJson(socket, { t: "error", message: "모든 참가자가 Ready를 눌러야 합니다" });
          return;
        }
        const roster = readRoster(msg.roster, room);
        if (!roster) {
          sendJson(socket, { t: "error", message: "출발 명단이 올바르지 않아요" });
          return;
        }
        const seed = Math.floor(Math.random() * 1_000_000_000);
        const startPayload = {
          roomId: peer.code,
          trackId: track,
          roster,
          seed,
          startedAt: Date.now(),
          aiDifficulty: msg.aiDifficulty === "easy" || msg.aiDifficulty === "hard" ? msg.aiDifficulty : "normal",
        };
        room.racing = true;
        room.status = "racing";
        room.track = track;
        room.startPayload = startPayload;
        room.ghosts.clear();
        for (const member of room.members) {
          const racer = peers.get(member);
          if (!racer) continue;
          racer.phase = "racing";
          racer.rematch = false;
          racer.ready = false;
        }
        broadcastAll(room, JSON.stringify({ t: "race_started", ...startPayload, track, id: peer.id }));
        broadcastAll(room, JSON.stringify({ t: "start", track, id: peer.id, roster, startedAt: startPayload.startedAt }));
        broadcastAll(room, JSON.stringify(roomStatePayload(room, peer.code)));
        return;
      }
      room.track = track;
      broadcast(room, JSON.stringify({ t: "track", track, id: peer.id }), socket);
      broadcastAll(room, JSON.stringify(roomStatePayload(room, peer.code)));
      return;
    }
    if (RACE_TRAFFIC.has(msg.t) && !inRace(peer)) return;
    if (msg.t === "pose") {
      const pose = readPose(msg, poseOwnerId(peer, room, msg));
      if (!pose) return;
      broadcastRace(room, JSON.stringify(pose), socket, true);
      return;
    }
    if (msg.t === "snap") {
      if (room.hostId !== peer.id || !Array.isArray(msg.karts) || msg.karts.length > 6) return;
      const karts = [];
      for (const item of msg.karts) {
        if (!item || typeof item !== "object") continue;
        const snapId = hostSnapId(peer, room, item);
        if (!snapId) continue;
        const pose = readPose(item, snapId);
        if (!pose) continue;
        const { t: _ignored, ...kart } = pose;
        karts.push(kart);
      }
      if (karts.length === 0) return;
      broadcastRace(room, JSON.stringify({ t: "snap", karts }), socket, true);
      return;
    }
    if (msg.t === "skillCast") {
      if (typeof msg.character !== "string" || !CHARACTERS.has(msg.character)) return;
      const x = clampFinite(msg.x, -20000, 20000);
      const y = clampFinite(msg.y, -500, 500);
      const z = clampFinite(msg.z, -20000, 20000);
      const yaw = clampFinite(msg.yaw, -1000, 1000);
      if (x === null || y === null || z === null || yaw === null) return;
      const targetId = typeof msg.targetId === "string" ? msg.targetId.slice(0, 24) : "";
      const dx = clampFinite(msg.dx, -1.5, 1.5);
      const dz = clampFinite(msg.dz, -1.5, 1.5);
      broadcastRace(room, JSON.stringify({
        t: "skillCast",
        id: poseOwnerId(peer, room, msg),
        character: msg.character,
        x,
        y,
        z,
        yaw,
        targetId,
        ...(dx === null || dz === null ? {} : { dx, dz }),
      }), socket);
      return;
    }
    if (msg.t === "ultimateCast") {
      if (typeof msg.character !== "string" || !CHARACTERS.has(msg.character)) return;
      const x = clampFinite(msg.x, -20000, 20000);
      const y = clampFinite(msg.y, -500, 500);
      const z = clampFinite(msg.z, -20000, 20000);
      const yaw = clampFinite(msg.yaw, -1000, 1000);
      if (x === null || y === null || z === null || yaw === null) return;
      const s = clampFinite(msg.s, -80, 4000);
      const d = clampFinite(msg.d, -40, 40);
      broadcastRace(room, JSON.stringify({
        t: "ultimateCast",
        id: poseOwnerId(peer, room, msg),
        character: msg.character,
        x,
        y,
        z,
        yaw,
        ...(s === null ? {} : { s }),
        ...(d === null ? {} : { d }),
      }), socket);
      return;
    }
    if (msg.t === "ultMeteor") {
      const index = clampFinite(msg.index, 0, 7);
      const s = clampFinite(msg.s, -80, 4000);
      const d = clampFinite(msg.d, -40, 40);
      const spawnAge = clampFinite(msg.spawnAge, 0, 8);
      const fallSec = clampFinite(msg.fallSec, 0.4, 1.2);
      if (index === null || s === null || d === null || spawnAge === null || fallSec === null) return;
      broadcastRace(room, JSON.stringify({
        t: "ultMeteor",
        id: poseOwnerId(peer, room, msg),
        index,
        s,
        d,
        spawnAge,
        fallSec,
        kind: msg.kind === "giant" || index === 7 ? "giant" : "small",
      }), socket);
      return;
    }
    if (msg.t === "ultTanuki") {
      const castS = clampFinite(msg.castS, -80, 4000);
      const startS = clampFinite(msg.startS, -80, 4000);
      const endS = clampFinite(msg.endS, -80, 4000);
      const startTime = clampFinite(msg.startTime, 0, 36000);
      const duration = clampFinite(msg.duration, 4.5, 5.5);
      const casterClover = clampFinite(msg.casterClover, 0, 28);
      if (castS === null || startS === null || endS === null || startTime === null || duration === null || casterClover === null) return;
      const stolen = typeof msg.stolen === "string" ? msg.stolen.slice(0, 80) : "";
      broadcastRace(room, JSON.stringify({
        t: "ultTanuki",
        id: poseOwnerId(peer, room, msg),
        castS,
        startS,
        endS,
        startTime,
        duration,
        stolen,
        casterClover,
      }), socket);
      return;
    }
    if (msg.t === "rewardDrop") {
      const s0 = clampFinite(msg.s0, -80, 4000);
      const d0 = clampFinite(msg.d0, -20, 20);
      const s1 = clampFinite(msg.s1, -80, 4000);
      const d1 = clampFinite(msg.d1, -20, 20);
      const s2 = clampFinite(msg.s2, -80, 4000);
      const d2 = clampFinite(msg.d2, -20, 20);
      if (s0 === null || d0 === null || s1 === null || d1 === null || s2 === null || d2 === null) return;
      const id = poseOwnerId(peer, room, msg);
      broadcastRace(room, JSON.stringify({
        t: "rewardDrop",
        id,
        ownerId: id,
        s0, d0, s1, d1, s2, d2,
      }), socket);
      return;
    }
  } catch {
    closePolitely(socket, "연결을 처리하지 못했어요");
  }
}

function adopt(socket) {
  let buf = Buffer.alloc(0);
  socket.on("data", (chunk) => {
    try {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > 65535 + 16) {
        socket.destroy();
        return;
      }
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        const masked = (buf[1] & 0x80) !== 0;
        let len = buf[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          socket.destroy();
          return;
        }
        const maskLen = masked ? 4 : 0;
        if (buf.length < offset + maskLen + len) return;
        const payload = Buffer.from(buf.subarray(offset + maskLen, offset + maskLen + len));
        if (masked) {
          const mask = buf.subarray(offset, offset + 4);
          for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i % 4];
        }
        buf = buf.subarray(offset + maskLen + len);
        if (opcode === 8) {
          drop(socket);
          socket.end();
          return;
        }
        if (opcode === 9) {
          const pong = Buffer.alloc(2 + payload.length);
          pong[0] = 0x8a;
          pong[1] = payload.length;
          payload.copy(pong, 2);
          socket.write(pong);
          continue;
        }
        if (opcode === 1) onMessage(socket, payload.toString("utf8"));
      }
    } catch {
      socket.destroy();
    }
  });
  socket.on("close", () => drop(socket));
  socket.on("error", () => drop(socket));
}

export function attachRaceRelay(httpServer) {
  if (!httpServer || httpServer.__sproutRelay) return;
  httpServer.__sproutRelay = true;
  if (!httpServer.__sproutRelayPing) {
    httpServer.__sproutRelayPing = true;
    setInterval(() => {
      for (const socket of connections.keys()) {
        try {
          socket.write(Buffer.from([0x89, 0]));
        } catch {
          /* ignore broken sockets; close handler drops them */
        }
      }
    }, 15000).unref?.();
  }
  httpServer.on("upgrade", (req, socket) => {
    const path = (req.url ?? "").split("?")[0];
    if (path !== "/race") return;
    try {
      if (!originAllowed(req.headers.origin)) {
        socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }
      const ip = clientIp(req);
      if (connections.size >= MAX_CONNECTIONS || (ipCounts.get(ip) ?? 0) >= MAX_CONNECTIONS_PER_IP) {
        socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }
      const key = req.headers["sec-websocket-key"];
      if (!key) {
        socket.destroy();
        return;
      }
      connections.set(socket, ip);
      ipCounts.set(ip, (ipCounts.get(ip) ?? 0) + 1);
      const accept = createHash("sha1").update(String(key) + MAGIC).digest("base64");
      socket.write(
        `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
      );
      adopt(socket);
    } catch {
      socket.destroy();
    }
  });
}
