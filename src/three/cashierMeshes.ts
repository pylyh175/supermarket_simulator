// The POS stand's meshes: cabinet, cash drawer with its note and coin slots,
// monitor, keypad, change tray, customer display, QR standee, card terminal,
// receipt printer, handheld scanner and the plastic bag stack. Geometry only —
// cashierMachine.ts animates these parts and decides what a click does.
import * as THREE from "three";
import { DENOM_LABELS } from "../data/denominations";
import { QR_BRAND, QR_COLOR, STORE_NAME } from "../data/store";
import { STAND_D_M, STAND_W_M } from "../game/storeGeometry";
import { SCREEN_PX_H, SCREEN_PX_W, VOID_KEY_PX, canvas2d, toTexture, type CashierScreens } from "./cashierScreens";

// ---------------------------------------------------------------------------
// Stand geometry (metres, local: origin at floor centre, +Z toward the player)
// ---------------------------------------------------------------------------
export const STAND_W = STAND_W_M;
export const STAND_D = STAND_D_M;
export const CABINET_H = 0.66;
const HOUSING_H = 0.16;
const TOP_H = 0.04;
/** 0.86 — the work surface. */
export const TOP_Y = CABINET_H + HOUSING_H + TOP_H;
const DRAWER_W = 0.52;
const DRAWER_D = 0.44;
const DRAWER_H = 0.1;
// Slides far enough that the note row clears the work surface above it.
export const DRAWER_OPEN_M = 0.46;
export const DRAWER_BASE_Z = -0.03;

const MONITOR_W = 0.5;
const MONITOR_H = 0.352;
const MONITOR_Y = 1.25;
const MONITOR_TILT = -0.3;

const KEY_PITCH = 0.05;
const KEY_SIZE = 0.044;
const KEY_REST_Y = TOP_Y + 0.02;
const PRINTER_SLOT_Y = TOP_Y + 0.08;

// Malaysian notes (current series) and coins (third series) colours.
const NOTE_COLORS: Record<number, string> = {
  10000: "#7b4fa0", // RM100 purple
  5000: "#2f8f8a", // RM50 teal
  2000: "#e08a2e", // RM20 orange
  1000: "#c8463d", // RM10 red
  500: "#4c9a4a", // RM5 green
  100: "#3f6fb5", // RM1 blue
};
const COIN_COLORS: Record<number, string> = {
  50: "#d9b45a", // 50 sen gold
  20: "#d1a94c", // 20 sen brass
  10: "#c9ccd1", // 10 sen silver
  5: "#bfc3c9", // 5 sen silver
};
const DRAWER_NOTES = [5000, 2000, 1000, 500, 100];
const DRAWER_COINS = [50, 20, 10, 5];

const KEY_LAYOUT: { label: string; col: number; row: number; w?: number; color: string }[] = [
  { label: "7", col: 0, row: 0, color: "#3a3328" },
  { label: "8", col: 1, row: 0, color: "#3a3328" },
  { label: "9", col: 2, row: 0, color: "#3a3328" },
  { label: "RM10", col: 3, row: 0, color: "#5b4a2a" },
  { label: "RM20", col: 4, row: 0, color: "#5b4a2a" },
  { label: "CASH", col: 5, row: 0, color: "#2e6b3a" },
  { label: "4", col: 0, row: 1, color: "#3a3328" },
  { label: "5", col: 1, row: 1, color: "#3a3328" },
  { label: "6", col: 2, row: 1, color: "#3a3328" },
  { label: "RM50", col: 3, row: 1, color: "#5b4a2a" },
  { label: "RM100", col: 4, row: 1, color: "#5b4a2a" },
  { label: "QR", col: 5, row: 1, color: "#2f7f5f" },
  { label: "1", col: 0, row: 2, color: "#3a3328" },
  { label: "2", col: 1, row: 2, color: "#3a3328" },
  { label: "3", col: 2, row: 2, color: "#3a3328" },
  { label: "EXACT", col: 3, row: 2, color: "#5b4a2a" },
  { label: "BAG+", col: 4, row: 2, color: "#3d5a80" },
  { label: "CARD", col: 5, row: 2, color: "#2a5a9a" },
  { label: "0", col: 0, row: 3, color: "#3a3328" },
  { label: "00", col: 1, row: 3, color: "#3a3328" },
  { label: "CLR", col: 2, row: 3, color: "#8a3b2a" },
  { label: "ENTER", col: 3, row: 3, w: 2, color: "#2e6b3a" },
  { label: "BAG−", col: 5, row: 3, color: "#3d5a80" },
];

/** userData.pick tags on clickable stand parts. */
export type PickTag = "scanner" | "bagStack" | "bag" | "tray" | "void";

/** The stand and the parts the machine moves, hides or tests clicks against. */
export interface CashierStand {
  group: THREE.Group;
  drawerGroup: THREE.Group;
  /** Invisible click boxes, one per denomination slot (userData.slotDenom). */
  slotHits: Map<number, THREE.Mesh>;
  /** The visible pile in each slot; children are shown to match the count. */
  slotStacks: Map<number, THREE.Group>;
  /** Where change pieces pile up (stand-local). */
  trayAnchor: THREE.Vector3;
  trayHit: THREE.Mesh;
  /** Invisible box over the VOID key drawn on the POS screen. */
  voidHit: THREE.Mesh;
  receiptPaper: THREE.Mesh;
  gun: THREE.Group;
  scannerTip: THREE.Object3D;
  holster: THREE.Mesh;
  gunRestPos: THREE.Vector3;
  gunRestQuat: THREE.Quaternion;
  bagStack: THREE.Group;
  /** Parts of one opened plastic bag; every placed bag shares the material. */
  placedBagGeo: THREE.BufferGeometry[];
  placedBagMat: THREE.MeshLambertMaterial;
}

export function buildCashierStand(screens: CashierScreens): CashierStand {
  const group = new THREE.Group();
  group.name = "pos-stand";
  // Just above the tray's top face (TOP_Y + 0.012), so the first piece rests
  // on the tray instead of sinking into it.
  const trayAnchor = new THREE.Vector3(-0.235, TOP_Y + 0.014, 0.16);

  buildCabinet(group);
  const drawer = buildDrawer(group);
  const voidHit = buildMonitor(group, screens.pos);
  buildKeys(group);
  const trayHit = buildTray(group, trayAnchor);
  buildVfd(group, screens.vfd);
  buildQrStand(group);
  buildCardTerminal(group, screens.terminal);
  const receiptPaper = buildPrinter(group);
  const scanner = buildScanner(group);
  const bagStack = buildBagStack(group);

  return {
    group,
    ...drawer,
    trayAnchor,
    trayHit,
    voidHit,
    receiptPaper,
    ...scanner,
    bagStack,
    placedBagGeo: [
      new THREE.BoxGeometry(0.06, 0.08, 0.045).translate(0, 0.04, 0),
      new THREE.TorusGeometry(0.016, 0.003, 4, 8, Math.PI).translate(0, 0.08, 0),
    ],
    placedBagMat: lambert("#f4f4f2"),
  };
}

// ---------------------------------------------------------------------------
// Piece meshes (notes / coins) — geometry + material cached per denomination
// ---------------------------------------------------------------------------
const pieceGeo = {
  note: new THREE.BoxGeometry(0.12, 0.0025, 0.062),
  // Turned so the printed value on the face reads upright from the cashier side.
  coin: new THREE.CylinderGeometry(0.0115, 0.0115, 0.0035, 18).rotateY(Math.PI / 2),
};
const pieceMats = new Map<number, THREE.Material[]>();

function labelTexture(text: string, bg: string, fg: string, w = 128, h = 64, font = 26): THREE.CanvasTexture {
  const [canvas, ctx] = canvas2d(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.font = `800 ${font}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, h / 2 + 1);
  return toTexture(canvas);
}

/** Banknote face: colour field, pale border and a large value. */
function noteFaceTexture(text: string, color: string): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const [canvas, ctx] = canvas2d(w, h);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,253,245,0.55)";
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = "#fffdf5";
  ctx.font = `900 64px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, h / 2 + 3);
  return toTexture(canvas);
}

const slotTagGeo = new THREE.PlaneGeometry(1, 1);

/** A flat price-tag strip on the drawer floor naming a slot's denomination. */
function slotTag(text: string, color: string, x: number, z: number, width: number, fg = "#fffdf5"): THREE.Mesh {
  const tag = new THREE.Mesh(
    slotTagGeo,
    new THREE.MeshBasicMaterial({ map: labelTexture(text, color, fg, 256, 80, 52), toneMapped: false }),
  );
  tag.scale.set(width, 0.024, 1);
  tag.rotation.x = -Math.PI / 2 + 0.35; // lies on the floor, tipped toward the cashier
  tag.position.set(x, 0.02, z);
  return tag;
}

function pieceMaterial(denom: number): THREE.Material[] {
  let m = pieceMats.get(denom);
  if (m) return m;
  if (denom >= 100) {
    const color = NOTE_COLORS[denom] ?? "#6fae7c";
    const face = new THREE.MeshLambertMaterial({ map: noteFaceTexture(DENOM_LABELS[denom] ?? "", color) });
    const edge = new THREE.MeshLambertMaterial({ color });
    m = [edge, edge, face, face, edge, edge];
  } else {
    const color = COIN_COLORS[denom] ?? "#cccccc";
    const face = new THREE.MeshLambertMaterial({ map: labelTexture(String(denom), color, "#3a2e1f", 128, 128, 72) });
    const edge = new THREE.MeshLambertMaterial({ color });
    m = [edge, face, face];
  }
  pieceMats.set(denom, m);
  return m;
}

/** One note or coin of `denom` sen. */
export function makePiece(denom: number): THREE.Mesh {
  const m = new THREE.Mesh(denom >= 100 ? pieceGeo.note : pieceGeo.coin, pieceMaterial(denom));
  m.userData.denomSen = denom;
  return m;
}

function lambert(color: string): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color, flatShading: true });
}

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------

function buildCabinet(group: THREE.Group): void {
  const wood = lambert("#6b4a2c");
  const dark = lambert("#2d2418");
  const top = lambert("#3a3128");
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(STAND_W, CABINET_H, STAND_D), wood);
  cabinet.position.y = CABINET_H / 2;
  group.add(cabinet);
  // Drawer housing (open front so the drawer can slide out).
  const housingSide = new THREE.BoxGeometry(0.04, HOUSING_H, STAND_D);
  for (const x of [-STAND_W / 2 + 0.02, STAND_W / 2 - 0.02]) {
    const side = new THREE.Mesh(housingSide, dark);
    side.position.set(x, CABINET_H + HOUSING_H / 2, 0);
    group.add(side);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(STAND_W, HOUSING_H, 0.04), dark);
  back.position.set(0, CABINET_H + HOUSING_H / 2, -STAND_D / 2 + 0.02);
  group.add(back);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(STAND_W + 0.04, TOP_H, STAND_D + 0.04), top);
  slab.position.y = CABINET_H + HOUSING_H + TOP_H / 2;
  group.add(slab);
}

function buildDrawer(group: THREE.Group): Pick<CashierStand, "drawerGroup" | "slotHits" | "slotStacks"> {
  const g = new THREE.Group();
  const slotHits = new Map<number, THREE.Mesh>();
  const slotStacks = new Map<number, THREE.Group>();
  g.name = "cash-drawer";
  const body = lambert("#1f1a14");
  const tray = new THREE.Mesh(new THREE.BoxGeometry(DRAWER_W, 0.012, DRAWER_D), body);
  tray.position.y = 0.006;
  g.add(tray);
  for (const x of [-DRAWER_W / 2, DRAWER_W / 2]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.012, DRAWER_H, DRAWER_D), body);
    wall.position.set(x, DRAWER_H / 2, 0);
    g.add(wall);
  }
  const front = new THREE.Mesh(new THREE.BoxGeometry(DRAWER_W + 0.04, DRAWER_H + 0.03, 0.02), lambert("#2d2418"));
  front.position.set(0, DRAWER_H / 2, DRAWER_D / 2 + 0.01);
  g.add(front);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.02), lambert("#b89a72"));
  handle.position.set(0, DRAWER_H / 2, DRAWER_D / 2 + 0.03);
  g.add(handle);

  const divider = lambert("#2b241c");
  const hitMat = (): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false });
  // Notes in the back row, coin cups in front (nearest the cashier).
  // Notes lie flat, face up, so the printed value reads from the cashier's
  // side; each stack is neat so the top note's label stays unobscured.
  const noteW = DRAWER_W / DRAWER_NOTES.length;
  const noteZ = -DRAWER_D / 2 + 0.15;
  const noteSlotD = 0.17;
  DRAWER_NOTES.forEach((denom, i) => {
    const x = -DRAWER_W / 2 + noteW * (i + 0.5);
    const stack = new THREE.Group();
    stack.position.set(x, 0.014, noteZ);
    for (let k = 0; k < 6; k += 1) {
      const note = makePiece(denom);
      note.scale.set(0.82, 1, 1.25);
      note.position.set(((k % 2) - 0.5) * 0.002, k * 0.003, ((k % 3) - 1) * 0.002);
      stack.add(note);
    }
    g.add(stack);
    slotStacks.set(denom, stack);
    g.add(slotTag(DENOM_LABELS[denom] ?? "", NOTE_COLORS[denom] ?? "#6fae7c", x, noteZ + 0.058, noteW * 0.8));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(noteW * 0.94, 0.06, noteSlotD), hitMat());
    hit.position.set(x, 0.03, noteZ);
    hit.userData.slotDenom = denom;
    g.add(hit);
    slotHits.set(denom, hit);
    if (i > 0) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.06, noteSlotD), divider);
      wall.position.set(-DRAWER_W / 2 + noteW * i, 0.03, noteZ);
      g.add(wall);
    }
  });
  // Coins: one tidy pile per cup, the top coin showing its value.
  const coinW = DRAWER_W / DRAWER_COINS.length;
  DRAWER_COINS.forEach((denom, i) => {
    const x = -DRAWER_W / 2 + coinW * (i + 0.5);
    const z = DRAWER_D / 2 - 0.09;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.024, 16, 1, true), divider);
    cup.position.set(x, 0.024, z);
    g.add(cup);
    const stack = new THREE.Group();
    stack.position.set(x, 0.014, z);
    for (let k = 0; k < 6; k += 1) {
      const coin = makePiece(denom);
      coin.scale.set(2.4, 1, 2.4);
      coin.position.set(((k % 2) - 0.5) * 0.003, 0.002 + k * 0.0036, ((k % 3) - 1) * 0.002);
      stack.add(coin);
    }
    g.add(stack);
    slotStacks.set(denom, stack);
    g.add(slotTag(DENOM_LABELS[denom] ?? "", COIN_COLORS[denom] ?? "#cccccc", x, z - 0.066, coinW * 0.7, "#3a2e1f"));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(coinW * 0.94, 0.06, 0.13), hitMat());
    hit.position.set(x, 0.03, z);
    hit.userData.slotDenom = denom;
    g.add(hit);
    slotHits.set(denom, hit);
  });
  g.position.set(0, CABINET_H + 0.012, DRAWER_BASE_Z);
  group.add(g);
  return { drawerGroup: g, slotHits, slotStacks };
}

/** Monitor on its pole; returns the invisible hit box over the on-screen VOID key. */
function buildMonitor(group: THREE.Group, screenTexture: THREE.Texture): THREE.Mesh {
  const dark = lambert("#1d1a17");
  const poleH = MONITOR_Y - TOP_Y - 0.1;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, poleH, 10), dark);
  pole.position.set(0.02, TOP_Y + poleH / 2, -0.17);
  group.add(pole);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.015, 14), dark);
  foot.position.set(0.02, TOP_Y + 0.008, -0.17);
  group.add(foot);
  const monitor = new THREE.Group();
  monitor.position.set(0.02, MONITOR_Y, -0.15);
  monitor.rotation.x = MONITOR_TILT;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(MONITOR_W + 0.03, MONITOR_H + 0.03, 0.03), dark);
  monitor.add(bezel);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(MONITOR_W, MONITOR_H),
    new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }),
  );
  screen.position.z = 0.0155;
  monitor.add(screen);
  const k = VOID_KEY_PX;
  const voidHit = new THREE.Mesh(
    new THREE.PlaneGeometry((k.w / SCREEN_PX_W) * MONITOR_W, (k.h / SCREEN_PX_H) * MONITOR_H),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  voidHit.position.set(
    ((k.x + k.w / 2) / SCREEN_PX_W - 0.5) * MONITOR_W,
    (0.5 - (k.y + k.h / 2) / SCREEN_PX_H) * MONITOR_H,
    0.017,
  );
  voidHit.userData.pick = "void" satisfies PickTag;
  monitor.add(voidHit);
  group.add(monitor);
  return voidHit;
}

/** Decorative keypad — the till is worked with the mouse, not the keys. */
function buildKeys(group: THREE.Group): void {
  const originX = -0.1;
  const originZ = 0.04;
  const base = new THREE.Mesh(new THREE.BoxGeometry(6 * KEY_PITCH + 0.016, 0.012, 4 * KEY_PITCH + 0.016), lambert("#1a1612"));
  base.position.set(originX + 2.5 * KEY_PITCH, TOP_Y + 0.006, originZ + 1.5 * KEY_PITCH);
  group.add(base);
  for (const k of KEY_LAYOUT) {
    const span = k.w ?? 1;
    const w = span * KEY_PITCH - (KEY_PITCH - KEY_SIZE);
    const sideMat = new THREE.MeshLambertMaterial({ color: k.color });
    const topMat = new THREE.MeshLambertMaterial({
      map: labelTexture(k.label, k.color, "#f5ecd8", 128 * span, 128, k.label.length > 3 ? 32 : 60),
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.016, KEY_SIZE), [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    mesh.position.set(originX + (k.col + (span - 1) / 2) * KEY_PITCH, KEY_REST_Y, originZ + k.row * KEY_PITCH);
    group.add(mesh);
  }
}

function buildTray(group: THREE.Group, trayAnchor: THREE.Vector3): THREE.Mesh {
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.13), lambert("#4a3b28"));
  tray.position.set(trayAnchor.x, TOP_Y + 0.006, trayAnchor.z);
  tray.userData.pick = "tray" satisfies PickTag;
  group.add(tray);
  // Invisible margin round the tray: a note covers most of it, and a click
  // on a piece puts that piece back, so the edges must still hand over.
  const margin = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.01, 0.15),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  margin.position.y = -0.001;
  tray.add(margin);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.02, 0.006), lambert("#5a4832"));
  lip.position.set(trayAnchor.x, TOP_Y + 0.012, trayAnchor.z + 0.066);
  group.add(lip);
  return tray;
}

function buildVfd(group: THREE.Group, vfdTexture: THREE.Texture): void {
  const dark = lambert("#1d1a17");
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), dark);
  pole.position.set(-0.27, TOP_Y + 0.16, -0.22);
  group.add(pole);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.04), dark);
  box.position.set(-0.27, TOP_Y + 0.36, -0.22);
  group.add(box);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.055), new THREE.MeshBasicMaterial({ map: vfdTexture, toneMapped: false }));
  face.position.set(-0.27, TOP_Y + 0.36, -0.2405);
  face.rotation.y = Math.PI; // faces the customer (−z)
  group.add(face);
}

function buildQrStand(group: THREE.Group): void {
  const g = new THREE.Group();
  const [canvas, ctx] = canvas2d(256, 340);
  ctx.fillStyle = QR_COLOR;
  ctx.fillRect(0, 0, 256, 340);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(QR_BRAND, 128, 46);
  ctx.fillRect(38, 70, 180, 180);
  // Deterministic faux QR modules (decorative — encodes nothing).
  ctx.fillStyle = "#111111";
  let seed = 1234567;
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 21; x += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const fx = x < 7 ? x : x > 13 ? x - 14 : -1;
      const fy = y < 7 ? y : y > 13 ? y - 14 : -1;
      const finder = fx >= 0 && fy >= 0 && !(x > 13 && y > 13);
      const on = finder
        ? fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4)
        : seed % 3 === 0;
      if (on) ctx.fillRect(44 + x * 8, 76 + y * 8, 8, 8);
    }
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 24px system-ui, sans-serif";
  ctx.fillText(STORE_NAME, 128, 290);
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillText("Imbas untuk bayar", 128, 318);
  // Printed face toward the customer; plain back toward the cashier.
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.133), new THREE.MeshBasicMaterial({ map: toTexture(canvas) }));
  board.rotation.y = Math.PI;
  board.position.set(0, 0.078, -0.002);
  g.add(board);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.133), new THREE.MeshBasicMaterial({ color: QR_COLOR }));
  back.position.set(0, 0.078, 0.002);
  g.add(back);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.05), lambert("#d0d0d0"));
  foot.position.y = 0.006;
  g.add(foot);
  g.position.set(0.2, TOP_Y, -0.215);
  group.add(g);
}

function buildCardTerminal(group: THREE.Group, terminalTexture: THREE.Texture): void {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.15), lambert("#22262b"));
  body.position.y = 0.015;
  g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.045), new THREE.MeshBasicMaterial({ map: terminalTexture, toneMapped: false }));
  screen.rotation.x = -Math.PI / 2;
  screen.rotation.z = Math.PI;
  screen.position.set(0, 0.0305, -0.035);
  g.add(screen);
  g.position.set(0.26, TOP_Y, -0.04);
  g.rotation.y = 0.3;
  group.add(g);
}

/** Receipt printer; returns the paper strip that grows out of its slot. */
function buildPrinter(group: THREE.Group): THREE.Mesh {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.12), lambert("#2b2724"));
  body.position.set(0.25, TOP_Y + 0.04, 0.17);
  group.add(body);
  const geo = new THREE.BoxGeometry(0.075, 0.14, 0.002);
  geo.translate(0, 0.07, 0); // grow upward out of the slot
  const paper = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xfbfaf5 }));
  paper.position.set(0.25, PRINTER_SLOT_Y, 0.2);
  paper.rotation.x = -0.35;
  paper.visible = false;
  group.add(paper);
  return paper;
}

/** Handheld scanner in its cradle. Gun and cradle both pick as "scanner". */
function buildScanner(group: THREE.Group): Pick<CashierStand, "gun" | "scannerTip" | "holster" | "gunRestPos" | "gunRestQuat"> {
  const dark = lambert("#1a1a1a");
  const holster = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), dark);
  holster.position.set(-STAND_W / 2 + 0.03, TOP_Y + 0.025, -0.06);
  holster.userData.pick = "scanner" satisfies PickTag;
  group.add(holster);
  const gun = new THREE.Group();
  gun.userData.pick = "scanner" satisfies PickTag;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.035), dark);
  handle.position.y = 0.05;
  gun.add(handle);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), dark);
  head.position.set(0, 0.11, -0.03);
  gun.add(head);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.03), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
  lens.position.set(0, 0.11, -0.091);
  lens.rotation.y = Math.PI;
  gun.add(lens);
  const scannerTip = new THREE.Object3D();
  scannerTip.position.set(0, 0.11, -0.095);
  gun.add(scannerTip);
  gun.position.set(-STAND_W / 2 + 0.03, TOP_Y + 0.03, -0.06);
  gun.rotation.set(-0.35, Math.PI / 2 - 0.3, 0);
  group.add(gun);
  return { gun, scannerTip, holster, gunRestPos: gun.position.clone(), gunRestQuat: gun.quaternion.clone() };
}

/** Folded plastic bags between the cradle and the change tray: click to add one. */
function buildBagStack(group: THREE.Group): THREE.Group {
  const g = new THREE.Group();
  const white = lambert("#f4f4f2");
  for (let k = 0; k < 5; k += 1) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.005, 0.065), white);
    sheet.position.set(((k % 2) - 0.5) * 0.003, 0.0025 + k * 0.005, 0);
    g.add(sheet);
  }
  const tag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.028),
    new THREE.MeshBasicMaterial({ map: labelTexture("BAG 20sen", "#f4f4f2", "#b45309", 256, 90, 44), toneMapped: false }),
  );
  tag.rotation.x = -Math.PI / 2;
  tag.position.y = 0.0255;
  g.add(tag);
  g.position.set(-0.24, TOP_Y, 0.04);
  g.userData.pick = "bagStack" satisfies PickTag;
  group.add(g);
  return g;
}
