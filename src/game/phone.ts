import type { Game } from "./engine";
import type { Action } from "./input";
import type { GameMode } from "./voyage";

export const seat = { playerLabel: "P1 TELEFONO", playerColor: "#67e8dc" };
type Key = [label: string, action: Action | "guide" | null];

// Positions follow the SDK's standard button order. Changing a caption
// without changing the parts lets the other thumb keep steering.
function controls(g: Game): Key[] {
  const a = g.adventure, ex = g.exploration;
  if (g.phase === "walking") return [
    ex.fishing.phase === 1 ? ["ATTENDI", null] : [ex.fishing.phase === 2 ? "TIRA" : "PESCA", "bait"],
    ["CORRI", "boost"],
    ex.nearest ? ["AZIONE", "confirm"] : ["MAPPA", "atlas"],
    ex.launch ? ["SALPA", "dock"] : ["BUSSOLA", "guide"],
  ];
  return [
    ["RETE", "net"], ["BOOST", "boost"], ["FIOCINA", "harpoon"], ["SONAR", "sonar"],
    a.profile.bait && a.baitT <= 0 ? ["PASTURA", "bait"] : ["MAPPA", "atlas"],
    a.canDock ? ["SBARCA", "dock"] : a.profile.upgrades.defense && g.threats.defenseCd <= 0
      ? ["DIFESA", "repel"] : [g.cruising ? "STOP" : "CROCIERA", "cruise"],
  ];
}

function gamepad(keys: Key[]) {
  const [south, east, west, north, left, right] = keys;
  return {
    ...seat, kind: "gamepad", title: "Saltwake", modes: ["gamepad"],
    parts: { left: "stick", right: "buttons-4", shoulders: left ? "lr" : "none" },
    faceLabels: { "face.south": south[0], "face.east": east[0], "face.west": west[0], "face.north": north[0] },
    captions: { "stick.left": left ? "TIMONE" : "CAMMINA", "menu.select": "DIARIO", "menu.start": "PAUSA",
      "shoulder.left": left?.[0], "shoulder.right": right?.[0] },
  };
}

type Choice = [id: string, label: string, run: () => void];
type Menu = [title: string, choices: Choice[]];

function menu(g: Game, saved: boolean, setMode: (mode: GameMode) => void): Menu {
  const exit: Choice = ["exit", "Menu e disconnetti", () => g.toMenu()];
  const replay: Choice = ["restart", "Salpa ancora", () => g.restart()];
  const journal: Choice = ["journal", "Diario", () => g.input.phone.pressed.add("journal")];
  const back: Choice = ["back", "Indietro", () => g.input.phone.pressed.add("pause")];
  switch (g.phase) {
    case "menu": {
      const play = (mode: GameMode) => { setMode(mode); g.start(mode); };
      const choices: Choice[] = [
        ["free", "Viaggio libero", () => play("free")],
        ["challenge", "Sfida a tempo", () => play("challenge")],
      ];
      if (saved) choices.push(["continue", "Riprendi il viaggio", () => { setMode("free"); g.continueVoyage(); }]);
      choices.push(journal);
      return ["Scegli il viaggio", choices];
    }
    case "paused": return ["In pausa", [
      ["resume", "Continua", () => g.resume()],
      ["switch", g.mode === "free" ? "Sfida da zero" : "Passa al viaggio libero", () => {
        g.switchMode(g.mode === "free" ? "challenge" : "free");
        setMode(g.mode);
      }],
      replay, exit,
    ]];
    case "over": return ["Fine del viaggio", [replay, exit]];
    case "docked": return ["In porto", [
      ["leave", g.exploration.onFoot ? "Torna a piedi" : "Torna in mare", () => g.input.phone.pressed.add("dock")], journal,
    ]];
    case "journal": return ["Diario delle specie", [back]];
    case "atlas": return ["Mappa del mondo", [back]];
    default: return ["Fine del viaggio", []];
  }
}

function surface([text, choices]: Menu, event: string) {
  const keys = choices.map(([id, label], i) => ({
    id, label, event, payload: { id }, color: ["#238f82", "#347abb", "#b37627", "#cb5840"][i],
  }));
  return {
    ...seat, kind: "surface", surface: { v: 1, id: event, root: { type: "column", children: [
      { type: "lcd", title: "SALTWAKE · " + seat.playerLabel, text, size: 126 },
      ...(keys.length ? [{ type: "keys", keys, columns: Math.min(keys.length, 2), shape: "tile" }] : []),
    ] } },
  };
}

// The optional browser module is loaded from the same build, only on consent.
interface State { axes: number[]; buttons: number[] }
interface Room {
  joinCode?: string;
  qrSVG?: string;
  expires: string;
  players: Map<string, { connected: boolean }>;
  session: { on(type: "state" | "disconnected", fn: () => void): () => void };
  on(type: "input", fn: (f: { playerId: string; input: State; recovered?: boolean }) => void): () => void;
  on(type: "event", fn: (f: { playerId: string; event: string; payload: { id?: unknown } }) => void): () => void;
  on(type: "connection", fn: (f: { state: string }) => void): () => void;
  on(type: "error", fn: (f: { code?: string }) => void): () => void;
  on(type: "leave" | "reconnect", fn: (f: { playerId: string }) => void): () => void;
  view(id: string, view: object): void;
  close(): void;
}

export type Status = "idle" | "connecting" | "waiting" | "paired" | "lost" | "error";
export interface Invite { code?: string; qr?: string }

export function connectPhone(g: Game, relay: string, setMode: (m: GameMode) => void,
                             report: (state: Status, invite?: Invite) => void) {
  let room: Room | undefined, player: string | undefined;
  let active = false, closed = false;
  let phase = g.phase, saved = false, blocked = false, previous: number[] = [];
  let shown = "", event = "", revision = 0, choices: Choice[] = [], keys: Key[] = [];
  const stop = new AbortController();
  const cleanup: (() => void)[] = [];

  function release() {
    g.input.releasePhone();
    previous = [];
    shown = "";
  }
  function close(status: "idle" | "error" = "idle") {
    if (closed) return;
    closed = true;
    if (active && status === "error") g.pause();
    release();
    stop.abort();
    cleanup.forEach(off => off());
    try { room?.close(); } finally { report(status); }
  }
  function lost() {
    if (closed) return;
    if (active) g.pause();
    active = false;
    release();
    report(player ? "lost" : "connecting");
  }
  // Called from the existing React phase and adventure updates.
  function refresh(hasSave = saved, disabled = blocked) {
    if (closed) return;
    if (g.phase === "menu" && (phase === "paused" || phase === "over")) return close();
    if (phase !== g.phase || disabled !== blocked) release();
    phase = g.phase;
    saved = hasSave;
    blocked = disabled;
    if (!room || !player || !active) return;
    const moving = !blocked && (phase === "playing" || phase === "walking");
    keys = moving ? controls(g) : [];
    const panel: Menu = blocked ? ["Attendi sullo schermo", []] : moving ? ["", []] : menu(g, saved, setMode);
    // A new event name invalidates taps from a previous menu or connection.
    const signature = JSON.stringify([phase, keys, panel[0], panel[1].map(([id, label]) => [id, label])]);
    if (shown === signature) return;
    shown = signature;
    event = "saltwake." + ++revision;
    choices = panel[1];
    room.view(player, moving ? gamepad(keys) : surface(panel, event));
  }

  function roster() {
    if (closed || !room) return;
    // Never switch the captain to a second ID, even across a host reconnect.
    player ??= room.players.keys().next().value;
    if (!player) {
      if (!room.qrSVG && !room.joinCode) return close("error");
      return report("waiting", { qr: room.qrSVG, code: room.joinCode });
    }
    const p = room.players.get(player);
    if (!p) return close("error");
    if (!p.connected) return lost();
    if (active) return;
    active = true;
    report("paired");
    refresh();
  }

  async function open() {
    const url = new URL("./controller-plus/src/relay-host.mjs", location.href);
    const sdk = await import(/* @vite-ignore */ url.href);
    if (closed) return;
    if (relay === "loopback" && location.hostname !== "127.0.0.1") return close("error");
    const r: Room = await sdk.createRoom({
      game: { id: "saltwake", name: "Saltwake" }, maxPlayers: 1, peer: false, localControllers: false,
      relay: relay === "loopback" ? location.origin : relay,
      inputFilter: ({ input }: { input: State }) => Array.isArray(input?.axes) && input.axes.length === 4 &&
        input.axes.every(Number.isFinite) && Array.isArray(input.buttons) && input.buttons.length === 16 &&
        input.buttons.every(Number.isFinite),
      fetchImpl: (url: string, options: RequestInit) => fetch(url, {
        ...options, redirect: "error", referrerPolicy: "no-referrer", credentials: "omit",
        signal: options.signal ? AbortSignal.any([stop.signal, options.signal]) : stop.signal,
      }),
    });
    if (closed) return r.close();
    room = r;
    const expiry = Date.parse(r.expires);
    if (Number.isFinite(expiry)) {
      const timer = window.setTimeout(() => close("error"), expiry - Date.now());
      cleanup.push(() => clearTimeout(timer));
    }
    cleanup.push(
      r.session.on("state", roster),
      r.session.on("disconnected", lost),
      r.on("connection", ({ state }) => { if (state === "disconnected" || state === "moved") close("error"); }),
      r.on("error", ({ code }) => { if (code === "room_expired" || code === "invalid_view") close("error"); }),
      r.on("leave", f => { if (f.playerId === player) lost(); }),
      r.on("reconnect", f => { if (f.playerId === player) lost(); }),
      r.on("event", f => {
        if (!active || closed || f.playerId !== player) return;
        if (f.event === "controller-leave") return close();
        if (phase !== g.phase || f.event !== event || blocked) return;
        choices.find(([id]) => id === f.payload?.id)?.[2]();
        refresh();
      }),
      r.on("input", f => {
        if (!active || closed || f.playerId !== player || !keys.length || g.phase !== phase) return;
        const [x, y] = sdk.movement(f.input);
        const length = Math.max(1, Math.hypot(x, y));
        const phone = g.input.phone, buttons = f.input.buttons;
        phone.x = x / length;
        phone.y = y / length;
        phone.boost = buttons[1] > 0.5;
        const down = (i: number) => !f.recovered && buttons[i] > 0.5 && !(previous[i] > 0.5);
        if (down(9)) phone.pressed.add("pause");
        if (down(8)) phone.pressed.add("journal");
        keys.forEach(([, action], i) => {
          if (!action || action === "boost" || !down(i) || controls(g)[i][1] !== action) return;
          if (action === "guide") g.exploration.guideToBoat();
          else phone.pressed.add(action);
        });
        previous = buttons;
      }),
    );
    roster();
  }
  report("connecting");
  open().catch(() => close("error"));
  return { close, refresh };
}
