// Cashier POS station — the till the player works.
//
// A small POS stand beside the checkout counter (player's right) carries a
// monitor, a customer display, a decorative keypad, a cash drawer with
// clickable denomination slots and a change tray, a stack of plastic bags, a
// QR standee, a card terminal, a receipt printer and a handheld scanner. The
// meshes are built in cashierMeshes.ts and the screens drawn in
// cashierScreens.ts; this module is the interaction: what a click does, and
// the animation that follows.
//
// The till is worked with the mouse. Payment is taken by clicking what the
// customer holds out: cash, a card, or a phone pay code. The only key is Esc,
// which closes the void prompt.
//
// Every money decision runs through the pure, tested session state machine
// (src/register/session.ts). This module only animates and renders it.
import * as THREE from "three";
import type { Aabb } from "../player/colliders";
import type { CheckoutFlow } from "./checkoutFlow";
import type { CustomerAvatar } from "../game/customers3d";
import type { GameBus } from "../game/events";
import { Tweens, smoothstep } from "../game/tween";
import type { Customer } from "../customers/generate";
import { describeTender } from "../customers/dialogue";
import { DENOM_LABELS } from "../data/denominations";
import { productById } from "../data/products";
import { QR_BRAND, STORE_NAME } from "../data/store";
import { formatRinggit } from "../register/money";
import { makeChange } from "../register/change";
import { receiptText } from "../register/receipt";
import {
  addBag,
  confirmElectronic,
  createSession,
  dispense,
  handOverChange,
  receivePayment,
  removeBag,
  scanNext,
  selectPayment,
  undoDispense,
  type Session,
} from "../register/session";
import {
  FLOAT_SEN,
  deposit,
  drawerTotalSen,
  lowDenominations,
  refundVoidedCash,
  startingFloat,
  topUp,
  withdraw,
  type Drawer,
} from "../register/drawer";
import {
  playBeep,
  playCardApproved,
  playCoin,
  playDrawerClose,
  playDrawerOpen,
  playError,
  playNote,
  playPrinter,
  playQrSuccess,
  playSuccess,
} from "../audio/cues";
import { buildVoidPrompt, createReceiptCard, type ReceiptCard } from "../ui/tillDialogs";
import {
  CABINET_H,
  DRAWER_BASE_Z,
  DRAWER_OPEN_M,
  STAND_D,
  STAND_W,
  TOP_Y,
  buildCashierStand,
  makePiece,
  type CashierStand,
  type PickTag,
} from "./cashierMeshes";
import { CashierScreens, changeHintText, fitVfd } from "./cashierScreens";

// Handheld scanner: held at this world height under the cursor; a scan dips
// it over the target for SCAN_SWEEP_S (the scan registers halfway through).
const SCANNER_HOLD_Y = 1.15;
const SCAN_SWEEP_S = 0.3;
const SCAN_AIM_OFFSET = new THREE.Vector3(0, 0.1, 0.06);
/** How close (m) the cursor ray must pass to the customer's hand to take payment. */
const HAND_PICK_RADIUS_M = 0.11;

interface TrayPiece {
  denom: number;
  mesh: THREE.Object3D;
}

type PickHit =
  | { kind: "slot"; denom: number }
  | { kind: "tray" }
  | { kind: "trayPiece"; index: number }
  | { kind: "scanner" }
  | { kind: "bagStack" }
  | { kind: "bag" }
  | { kind: "payment" }
  | { kind: "void" }
  | { kind: "item"; mesh: THREE.Object3D; ready: boolean };

/** What a click on the aimed-at thing would do, for the pill under the crosshair. */
export interface ClickHint {
  title: string;
  detail: string;
}

export interface CashierMachineOptions {
  /** World position of the stand's floor centre. */
  position: THREE.Vector3;
  checkout: CheckoutFlow | null;
  changeHint: () => boolean;
  /** Receives saleEnded, voidPrompt and toast. */
  events: GameBus;
}

export class CashierMachine {
  readonly group: THREE.Group;

  private readonly opts: CashierMachineOptions;
  private readonly screens = new CashierScreens();
  private screenDirty = true;

  // Parts
  private readonly stand: CashierStand;
  /** Where cash lands if no customer hand is available (fallback only). */
  private readonly tenderAnchor = new THREE.Vector3(-0.15, TOP_Y + 0.004, -0.19);
  private readonly laser: THREE.Line;
  private readonly laserPositions = new Float32Array(6);
  // Lens down-forward, turned toward the belt on the cashier's left.
  private readonly gunHeldQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.8, 0.5, 0, "YXZ"));
  private readonly holdPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SCANNER_HOLD_Y);
  private readonly voidPrompt: HTMLDivElement;
  private readonly receiptCard: ReceiptCard;

  // State
  private drawer: Drawer = startingFloat();
  private floatAddedSen = 0;
  private drawerOpen = false;
  private drawerZ = 0;
  private session: Session | null = null;
  private avatar: CustomerAvatar | null = null;
  private message = "";
  private messageIsError = false;
  private tray: TrayPiece[] = [];
  private placedBags: THREE.Group[] = [];
  private readonly timers = new Tweens();
  private readonly flights = new Tweens();
  /** Pieces in the air right now. */
  private readonly flying = new Set<THREE.Object3D>();
  private laserS = 0;
  private receiptS = 0;
  private hovered: THREE.MeshLambertMaterial | null = null;
  private hoveredSlot: THREE.Mesh | null = null;
  private hint: ClickHint | null = null;
  private voidOpen = false;
  private finishing = false;
  private scannerHeld = false;
  /** Stand-local point the held scanner follows (under the cursor). */
  private readonly gunTarget = new THREE.Vector3();
  /** > 0 while the scanner dips over a target. */
  private scanS = 0;
  private readonly scanAim = new THREE.Vector3();
  /** The customer is holding out cash / card / phone, waiting for a click. */
  private paymentOffered = false;
  private clockLabel = "";
  private daySalesSen = 0;
  private readonly scratch = new THREE.Vector3();

  constructor(scene: THREE.Scene, opts: CashierMachineOptions) {
    this.opts = opts;
    this.stand = buildCashierStand(this.screens);
    this.group = this.stand.group;
    this.group.position.copy(opts.position);

    const laserGeo = new THREE.BufferGeometry();
    laserGeo.setAttribute("position", new THREE.BufferAttribute(this.laserPositions, 3));
    this.laser = new THREE.Line(laserGeo, new THREE.LineBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.85 }));
    this.laser.visible = false;
    this.laser.frustumCulled = false;

    scene.add(this.group, this.laser);
    this.group.updateMatrixWorld(true);

    this.voidPrompt = buildVoidPrompt((yes) => this.answerVoid(yes));
    this.receiptCard = createReceiptCard();
    this.refreshDrawerStacks();
    this.drawScreen();
    this.screens.drawVfd("SELAMAT DATANG", STORE_NAME);
    this.screens.drawTerminal("READY", "#9fd8a8");
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /** Solid footprint of the stand for the player controller. */
  colliders(): Aabb[] {
    const p = this.group.position;
    return [{ minX: p.x - STAND_W / 2, maxX: p.x + STAND_W / 2, minZ: p.z - STAND_D / 2, maxZ: p.z + STAND_D / 2 }];
  }

  /**
   * Where the cashier stands to work the till: between the belt and the
   * stand, far enough back that the open drawer is a comfortable look down.
   */
  standSpot(): { x: number; z: number } {
    const p = this.group.position;
    return { x: p.x - 0.32, z: p.z + 0.8 };
  }

  /** The cashier walked off mid-sale: scanner back in its cradle, highlights cleared. */
  stepAway(): void {
    this.setScannerHeld(false);
    this.hover(null);
  }

  /** Change owed / on the tray while counting change (null otherwise) — for the HUD panel. */
  changeStatus(): { dueSen: number; onTraySen: number; hint: string | null } | null {
    const s = this.session;
    if (!s || s.phase !== "change") return null;
    const remaining = s.changeDueSen - s.givenSen;
    return {
      dueSen: s.changeDueSen,
      onTraySen: s.givenSen,
      hint: this.opts.changeHint() && remaining > 0 ? changeHintText(remaining) : null,
    };
  }

  isVoidPromptOpen(): boolean {
    return this.voidOpen;
  }

  /** Drawer cash right now, and the float + top-ups that went in today. */
  drawerCount(): { actualSen: number; floatAndTopUpsSen: number } {
    return { actualSen: drawerTotalSen(this.drawer), floatAndTopUpsSen: FLOAT_SEN + this.floatAddedSen };
  }

  /** New day: fresh float. */
  resetDay(): void {
    this.drawer = startingFloat();
    this.floatAddedSen = 0;
    this.refreshDrawerStacks();
  }

  /** Today's sales so far, shown on the idle screen. */
  setDaySales(sen: number): void {
    this.daySalesSen = sen;
    this.screenDirty = true;
  }

  setClockLabel(label: string): void {
    if (label !== this.clockLabel) {
      this.clockLabel = label;
      if (!this.session) this.screenDirty = true;
    }
  }

  begin(avatar: CustomerAvatar): void {
    this.clearSaleVisuals();
    this.avatar = avatar;
    this.session = createSession(avatar.customer.basket);
    this.finishing = false;
    this.paymentOffered = false;
    this.scanS = 0;
    this.setScannerHeld(false);
    this.syncBags();
    this.setMessage("Pick up the scanner, then click each item as it reaches the scan line.");
    avatar.setCarry(null);
    this.opts.checkout?.begin(avatar.customer);
    this.screens.drawVfd("SELAMAT DATANG", STORE_NAME);
    this.screens.drawTerminal("READY", "#9fd8a8");
    const c = avatar.customer;
    this.timers.after(0.9, () => {
      if (this.avatar !== avatar) return;
      if (c.bagsWanted > 0) avatar.sayMoment("wantsBag", { bags: c.bagsWanted });
      else avatar.sayMoment("bringsBag");
    });
  }

  /** VOID key on the screen: ask before voiding. */
  requestVoid(): void {
    if (!this.session || this.finishing) return;
    this.voidOpen = true;
    this.voidPrompt.hidden = false;
    this.opts.events.emit("voidPrompt", true);
  }

  answerVoid(yes: boolean): void {
    if (!this.voidOpen) return;
    this.voidOpen = false;
    this.voidPrompt.hidden = true;
    if (yes) this.voidSale();
    this.opts.events.emit("voidPrompt", false);
  }

  /** Keyboard input while the till is open: Esc closes the void prompt (keep serving). */
  handleKey(code: string): boolean {
    if (code !== "Escape" || !this.voidOpen) return false;
    this.answerVoid(false);
    return true;
  }

  /** Mouse click, aimed from the crosshair — scanner, belt pack, bags, customer's payment, drawer, tray. */
  click(raycaster: THREE.Raycaster): void {
    if (!this.session || this.voidOpen || this.finishing) return;
    const hit = this.pick(raycaster);
    if (!hit) return;
    switch (hit.kind) {
      case "scanner":
        this.setScannerHeld(!this.scannerHeld);
        if (this.scannerHeld) this.followCursor(raycaster);
        this.setMessage(
          !this.scannerHeld
            ? "Scanner back in its cradle."
            : this.session.phase === "scanning"
              ? "Scanner in hand — click the item at the scan line."
              : "Scanner in hand.",
        );
        return;
      case "item":
        this.scanItem(hit.mesh, hit.ready);
        return;
      case "bagStack":
        this.changeBags(1);
        return;
      case "bag":
        this.changeBags(-1);
        return;
      case "payment":
        this.takePayment();
        return;
      case "slot":
        this.pickFromDrawer(hit.denom);
        return;
      case "trayPiece":
        this.returnTrayPiece(hit.index);
        return;
      case "tray":
        this.handOverTray();
        return;
      case "void":
        this.requestVoid();
    }
  }

  /**
   * Every frame at the till — the held scanner follows the crosshair; highlight what a click
   * would do. Returns "pointer" when a click would act, else "not-allowed" or "".
   */
  hover(raycaster: THREE.Raycaster | null): string {
    if (this.hovered) this.hovered.emissive.setHex(0x000000);
    this.hovered = null;
    if (this.hoveredSlot) (this.hoveredSlot.material as THREE.MeshBasicMaterial).opacity = 0;
    this.hoveredSlot = null;
    this.hint = null;
    if (!raycaster || !this.session || this.voidOpen) return "";
    if (this.scannerHeld) this.followCursor(raycaster);
    const hit = this.finishing ? null : this.pick(raycaster);
    if (!hit) return "";
    this.hint = this.describe(hit);
    if (hit.kind === "item") return hit.ready ? "pointer" : "not-allowed";
    if (hit.kind === "slot") {
      const mesh = this.stand.slotHits.get(hit.denom);
      if (mesh) {
        (mesh.material as THREE.MeshBasicMaterial).opacity = 0.3;
        this.hoveredSlot = mesh;
      }
    }
    const mat =
      hit.kind === "scanner"
        ? this.stand.holster.material
        : hit.kind === "bagStack"
          ? (this.stand.bagStack.children[0] as THREE.Mesh).material
          : hit.kind === "bag"
            ? this.stand.placedBagMat
            : hit.kind === "tray"
              ? this.stand.trayHit.material
              : null;
    if (mat instanceof THREE.MeshLambertMaterial) {
      mat.emissive.setHex(0x4a3600);
      this.hovered = mat;
    }
    return "pointer";
  }

  /** What a click would do right now (set by the last hover call), or null. */
  hoverHint(): ClickHint | null {
    return this.hint;
  }

  private describe(hit: PickHit): ClickHint {
    const s = this.session!;
    const c = this.avatar!.customer;
    switch (hit.kind) {
      case "slot":
        return { title: "Take from drawer", detail: DENOM_LABELS[hit.denom] ?? "" };
      case "trayPiece":
        return { title: "Put back in drawer", detail: DENOM_LABELS[this.tray[hit.index].denom] ?? "" };
      case "tray":
        return { title: "Hand over change", detail: formatRinggit(s.givenSen) };
      case "scanner":
        return { title: this.scannerHeld ? "Put scanner back" : "Pick up scanner", detail: "" };
      case "bagStack":
        return { title: "Add plastic bag", detail: "20 sen" };
      case "bag":
        return { title: "Take a bag back", detail: "" };
      case "payment":
        return c.payment === "cash"
          ? { title: "Take cash", detail: describeTender(c.tender) }
          : { title: c.payment === "card" ? "Charge card" : "Scan phone", detail: formatRinggit(c.amountDueSen) };
      case "void":
        return { title: "Void sale", detail: "" };
      case "item": {
        const id: unknown = hit.mesh.userData.productId;
        const name = typeof id === "string" ? (productById(id)?.name ?? "") : "";
        return { title: hit.ready ? "Scan" : "Not at the scan line yet", detail: name };
      }
    }
  }

  update(dt: number): void {
    this.timers.update(dt);
    const target = this.drawerOpen ? DRAWER_OPEN_M : 0;
    this.drawerZ += (target - this.drawerZ) * Math.min(1, dt * 10);
    this.stand.drawerGroup.position.z = DRAWER_BASE_Z + this.drawerZ;
    this.updateScanner(dt);
    this.flights.update(dt);
    if (this.laserS > 0) {
      this.laserS -= dt;
      if (this.laserS <= 0) this.laser.visible = false;
    }
    if (this.receiptS > 0) {
      this.receiptS = Math.max(0, this.receiptS - dt);
      this.stand.receiptPaper.visible = true;
      this.stand.receiptPaper.scale.y = Math.max(0.02, 1 - this.receiptS);
    }
    if (this.screenDirty) {
      this.screenDirty = false;
      this.drawScreen();
    }
  }

  // -------------------------------------------------------------------------
  // Scanner
  // -------------------------------------------------------------------------

  private setScannerHeld(held: boolean): void {
    if (held === this.scannerHeld) return;
    this.scannerHeld = held;
    this.gunTarget.copy(this.stand.gun.position);
  }

  /** Put the held scanner under the cursor, on a plane just above the belt packs. */
  private followCursor(raycaster: THREE.Raycaster): void {
    const p = raycaster.ray.intersectPlane(this.holdPlane, this.scratch);
    if (!p) return;
    this.group.worldToLocal(p);
    // Stay within arm's reach of the stand (the belt is to the west, −x).
    this.gunTarget.set(THREE.MathUtils.clamp(p.x, -1.6, 0.35), p.y, THREE.MathUtils.clamp(p.z, -0.7, 0.45));
  }

  private updateScanner(dt: number): void {
    const { gun, gunRestPos, gunRestQuat } = this.stand;
    if (this.scanS > 0) this.scanS -= dt;
    const k = Math.min(1, dt * (this.scanS > 0 ? 28 : 16));
    if (this.scannerHeld) {
      gun.position.lerp(this.scanS > 0 ? this.scanAim : this.gunTarget, k);
      gun.quaternion.slerp(this.gunHeldQuat, k);
    } else {
      gun.position.lerp(gunRestPos, k);
      gun.quaternion.slerp(gunRestQuat, k);
    }
  }

  /** Dip the held scanner over `point` (world); `onHit` runs as the laser fires. */
  private sweepScanner(point: THREE.Vector3, onHit: () => void): void {
    this.scanS = SCAN_SWEEP_S;
    this.scanAim.copy(point).add(SCAN_AIM_OFFSET);
    this.group.worldToLocal(this.scanAim);
    const target = point.clone();
    const avatar = this.avatar;
    this.timers.after(SCAN_SWEEP_S / 2, () => {
      if (this.avatar !== avatar) return;
      this.flashLaser(target);
      onHit();
    });
  }

  private scanItem(mesh: THREE.Object3D, ready: boolean): void {
    const s = this.session!;
    if (s.phase !== "scanning") return;
    if (!this.scannerHeld) {
      this.setMessage("Pick up the scanner first — click it beside the belt.", true);
      playError();
      return;
    }
    if (!ready) {
      this.setMessage("That item isn't at the scan line yet…", true);
      playError();
      return;
    }
    if (this.scanS > 0) return;
    const box = new THREE.Box3().setFromObject(mesh);
    const top = box.getCenter(new THREE.Vector3()).setY(box.max.y);
    this.sweepScanner(top, () => this.scan());
  }

  private scan(): void {
    const s = this.session;
    if (!s || s.phase !== "scanning") return;
    const flow = this.opts.checkout;
    if (flow && flow.isActive() && !flow.canScan()) return;
    const item = s.items[s.scanned];
    this.session = scanNext(s);
    flow?.onItemScanned();
    playBeep();
    this.screens.drawVfd(fitVfd(item.name), vfdAmount(item.priceSen));
    if (this.session.phase === "payment") this.onAllScanned();
    else this.setMessage(`${this.session.scanned}/${s.items.length} scanned — click the next item at the scan line.`);
  }

  private onAllScanned(): void {
    const s = this.session!;
    const avatar = this.avatar!;
    const c = avatar.customer;
    this.screens.drawVfd("JUMLAH / TOTAL", vfdAmount(s.subtotalSen));
    this.setMessage("All scanned. Bags right? Then take the customer's payment.");
    // A QR customer's phone is scanned with the same scanner — keep it in hand.
    if (c.payment !== "qr") this.timers.after(0.4, () => this.setScannerHeld(false));
    this.timers.after(0.7, () => {
      if (this.avatar !== avatar || !this.session) return;
      if (c.payment === "qr") avatar.sayMoment("payQr");
      else if (c.payment === "card") avatar.sayMoment("payCard");
      else avatar.sayMoment("payCash", { amount: describeTender(c.tender) });
      avatar.gesture("give", c.payment === "cash" ? "note" : c.payment === "card" ? "card" : "phone", 1.0, true);
      this.paymentOffered = true;
      this.setMessage(
        c.payment === "cash"
          ? "Click the cash in the customer's hand."
          : c.payment === "card"
            ? "Click the customer's card to charge it."
            : "Scan the QR on the customer's phone with the scanner.",
      );
    });
  }

  // -------------------------------------------------------------------------
  // Bags
  // -------------------------------------------------------------------------

  private changeBags(delta: 1 | -1): void {
    const s = this.session!;
    const next = delta > 0 ? addBag(s) : removeBag(s);
    if (next === s) {
      this.setMessage(delta > 0 ? "Bags are locked once payment starts." : "No bags to remove.", true);
      playError();
      return;
    }
    this.session = next;
    this.syncBags();
    if (delta > 0 && next.bags > this.avatar!.customer.bagsWanted) this.sayTooManyBags();
    this.setMessage(`Plastic bags: ${next.bags} × 20 sen.`);
  }

  /** Open bags on the customer side of the stand, one per bag on the bill. */
  private syncBags(): void {
    const want = this.session?.bags ?? 0;
    while (this.placedBags.length < want) {
      const i = this.placedBags.length;
      const bag = new THREE.Group();
      for (const g of this.stand.placedBagGeo) bag.add(new THREE.Mesh(g, this.stand.placedBagMat));
      bag.position.set(-0.215 + (i % 3) * 0.06, TOP_Y, -0.2 + Math.floor(i / 3) * 0.075);
      bag.rotation.y = 0.15 * ((i % 3) - 1);
      bag.userData.pick = "bag" satisfies PickTag;
      this.group.add(bag);
      this.placedBags.push(bag);
    }
    while (this.placedBags.length > want) this.group.remove(this.placedBags.pop()!);
  }

  /** "No plastic" from someone with their own bag; "just N" from someone who asked for some. */
  private sayTooManyBags(): void {
    const want = this.avatar!.customer.bagsWanted;
    if (want === 0) this.avatar!.sayMoment("noBagThanks");
    else this.avatar!.sayMoment("tooManyBags", { bags: want });
  }

  /** Bags must match what the customer asked for before payment. */
  private bagsOk(): boolean {
    const s = this.session!;
    const want = this.avatar!.customer.bagsWanted;
    if (s.bags === want) return true;
    playError();
    if (s.bags < want) {
      this.avatar!.sayMoment("bagForgotten", { bags: want });
      this.setMessage(`Customer asked for ${want} plastic bag(s) — click the bag stack.`, true);
    } else {
      this.sayTooManyBags();
      this.setMessage("Too many bags charged — click a bag to take it back.", true);
    }
    return false;
  }

  // -------------------------------------------------------------------------
  // Payment
  // -------------------------------------------------------------------------

  /** Click on what the customer holds out. The method is the customer's own. */
  private takePayment(): void {
    const s = this.session!;
    const c = this.avatar!.customer;
    if (s.phase !== "payment" || !this.paymentOffered) return;
    if (c.payment === "qr" && !this.scannerHeld) {
      this.setMessage("Pick up the scanner to scan the customer's phone.", true);
      return;
    }
    if (!this.bagsOk()) return;
    this.paymentOffered = false;
    // Choosing the method locks the bags.
    this.session = selectPayment(s, c.payment);
    if (c.payment === "cash") this.takeCash();
    else this.startElectronic(c.payment);
  }

  /** One click: the cash flies into the drawer, which springs open for the change. */
  private takeCash(): void {
    const avatar = this.avatar!;
    const c = avatar.customer;
    const next = receivePayment(this.session!, c.tenderSen);
    if (next.phase === "tender") {
      // Defensive: generated tenders always cover the rounded total.
      console.error("[till] Customer tender below the total.", c.tenderSen, next.totalDueSen);
      this.voidSale();
      return;
    }
    this.session = next;
    avatar.releaseGesture();
    this.openDrawer();
    const from = this.group.worldToLocal(this.handPosition());
    const into = new THREE.Vector3(0, CABINET_H + 0.06, DRAWER_BASE_Z + DRAWER_OPEN_M - 0.08);
    c.tender.forEach((denom, i) => {
      const piece = makePiece(denom);
      piece.position.copy(from);
      this.group.add(piece);
      this.fly(piece, from, into, 0.45, 0.1, i * 0.08, () => {
        this.group.remove(piece);
        if (denom >= 100) playNote();
        else playCoin();
      });
    });
    this.drawer = deposit(this.drawer, c.tender);
    this.refreshDrawerStacks();
    if (next.phase === "done") {
      this.setMessage("Exact money — no change needed.");
      avatar.sayMoment("exact");
      this.finishSale(true);
      return;
    }
    this.screens.drawVfd("BAKI / CHANGE", vfdAmount(next.changeDueSen));
    this.setMessage(
      `Received ${describeTender(c.tender)}. Give ${formatRinggit(next.changeDueSen)} change: click notes/coins in the drawer, then click the tray.`,
    );
  }

  /** Card: charged on click. QR: the scanner dips over the customer's phone. */
  private startElectronic(method: "qr" | "card"): void {
    const avatar = this.avatar!;
    const s = this.session!;
    this.screens.drawVfd(method === "qr" ? `IMBAS ${QR_BRAND.toUpperCase()}` : "TAP KAD / CARD", vfdAmount(s.totalDueSen));
    this.screens.drawTerminal(method === "qr" ? "SCANNING" : "TAP CARD", "#ffe082");
    const approve = (): void => {
      if (this.avatar !== avatar || !this.session) return;
      this.session = confirmElectronic(this.session);
      if (method === "qr") playQrSuccess();
      else playCardApproved();
      this.screens.drawTerminal("APPROVED", "#9fd8a8");
      this.setMessage(method === "qr" ? "QR payment received." : "Card approved.");
      avatar.sayMoment("thanks");
      this.finishSale(false);
    };
    if (method === "card") {
      this.setMessage("Charging the card…");
      this.timers.after(1.2, () => {
        avatar.releaseGesture();
        approve();
      });
      return;
    }
    this.setMessage("Scanning the customer's QR…");
    this.sweepScanner(this.handPosition(), () => {
      playBeep();
      avatar.releaseGesture();
      this.timers.after(0.5, approve);
    });
  }

  // -------------------------------------------------------------------------
  // Change
  // -------------------------------------------------------------------------

  private handOverTray(): void {
    if (this.session!.phase !== "change") return;
    if (this.tray.length === 0) {
      this.setMessage("Pick the change from the drawer first.", true);
      playError();
      return;
    }
    this.handOver();
  }

  private returnTrayPiece(index: number): void {
    const s = this.session!;
    const piece = this.tray[index];
    if (s.phase !== "change" || !piece) return;
    this.session = undoDispense(s, piece.denom);
    this.tray.splice(index, 1);
    this.drawer = deposit(this.drawer, [piece.denom]);
    this.group.remove(piece.mesh);
    this.refreshDrawerStacks();
    this.setMessage(`Put back ${DENOM_LABELS[piece.denom]}. On tray ${formatRinggit(this.session.givenSen)}.`);
  }

  private pickFromDrawer(denom: number): void {
    const s = this.session!;
    if (s.phase !== "change") {
      this.setMessage("No change needed right now.", true);
      return;
    }
    const next = withdraw(this.drawer, denom);
    if (!next) {
      playError();
      this.setMessage(`No ${DENOM_LABELS[denom]} left.`, true);
      this.topUpLow();
      return;
    }
    this.drawer = next;
    this.session = dispense(s, denom);
    const piece = makePiece(denom);
    const slot = this.stand.slotHits.get(denom)!;
    const from = this.group.worldToLocal(slot.getWorldPosition(this.scratch).clone());
    const i = this.tray.length;
    const to = this.stand.trayAnchor.clone().add(new THREE.Vector3(((i % 4) - 1.5) * 0.012, i * 0.0032, ((i % 3) - 1) * 0.01));
    piece.position.copy(from);
    piece.rotation.y = denom >= 100 ? Math.PI / 2 + 0.15 * ((i % 3) - 1) : 0;
    this.group.add(piece);
    this.tray.push({ denom, mesh: piece });
    this.fly(piece, from, to, 0.28, 0.06, 0, () => (denom >= 100 ? playNote() : playCoin()));
    this.refreshDrawerStacks();
    this.topUpLow();
    const remaining = this.session.changeDueSen - this.session.givenSen;
    this.setMessage(
      remaining > 0
        ? `On tray ${formatRinggit(this.session.givenSen)} of ${formatRinggit(this.session.changeDueSen)}.`
        : remaining === 0
          ? "That's the change — click the tray to hand it over."
          : `Tray is ${formatRinggit(-remaining)} over — click a piece on the tray to put it back.`,
    );
  }

  private handOver(): void {
    const avatar = this.avatar!;
    const { session, result } = handOverChange(this.session!);
    this.session = session;
    avatar.gesture("receive", null, 1.0);
    if (result.kind === "short") {
      playError();
      avatar.sayMoment("short", { amount: formatRinggit(result.diffSen) });
      this.setMessage(`Short by ${formatRinggit(result.diffSen)} — add more, then click the tray again.`, true);
      return;
    }
    // The tray goes to the customer's hand.
    const hand = this.group.worldToLocal(this.handPosition());
    this.tray.forEach((p, i) => {
      this.fly(p.mesh, p.mesh.position.clone(), hand, 0.4, 0.1, i * 0.05, () => this.group.remove(p.mesh));
    });
    this.tray = [];
    if (result.kind === "over") {
      // The customer hands the extra back — straight into the drawer.
      this.drawer = deposit(this.drawer, makeChange(result.diffSen));
      avatar.sayMoment("over", { amount: formatRinggit(result.diffSen) });
      this.setMessage(`Customer handed back ${formatRinggit(result.diffSen)} extra.`);
    } else {
      avatar.sayMoment(session.changeAttempts === 1 ? "exact" : "thanks");
      if (session.changeAttempts === 1) playSuccess();
      this.setMessage("Change correct.");
    }
    this.refreshDrawerStacks();
    this.finishSale(true);
  }

  private finishSale(cash: boolean): void {
    if (this.finishing) return;
    this.finishing = true;
    const avatar = this.avatar!;
    const s = this.session!;
    this.screens.drawVfd("TERIMA KASIH", "SILA DATANG LAGI");
    if (cash) this.timers.after(0.8, () => this.closeDrawer());
    this.timers.after(cash ? 1.0 : 0.6, () => {
      playPrinter();
      this.receiptS = 1.0;
      this.showReceipt(s, avatar.customer);
    });
    this.timers.after(cash ? 2.3 : 1.9, () => {
      this.opts.checkout?.clearBag();
      this.stand.receiptPaper.visible = false;
      this.screens.drawTerminal("READY", "#9fd8a8");
      this.endSale(true);
    });
  }

  private voidSale(): void {
    const avatar = this.avatar;
    const s = this.session;
    if (!avatar || !s) return;
    avatar.releaseGesture();
    // Any tender already in the drawer goes back to the customer.
    this.drawer = refundVoidedCash(
      this.drawer,
      s.tenderedSen !== null ? avatar.customer.tender : [],
      this.tray.map((p) => p.denom),
    );
    for (const p of this.tray) this.group.remove(p.mesh);
    this.tray = [];
    this.refreshDrawerStacks();
    this.closeDrawer();
    this.opts.checkout?.abandon();
    this.screens.drawVfd("TRANSAKSI BATAL", "");
    this.endSale(false);
  }

  private endSale(paid: boolean): void {
    const avatar = this.avatar;
    const session = this.session;
    this.timers.clear();
    this.session = null;
    this.avatar = null;
    this.finishing = false;
    this.paymentOffered = false;
    this.scanS = 0;
    this.setScannerHeld(false);
    this.syncBags();
    this.setMessage(paid ? "Next customer, please." : "Transaction voided.");
    this.timers.after(2.5, () => {
      if (!this.session) this.screens.drawVfd("SELAMAT DATANG", STORE_NAME);
    });
    if (avatar && session) this.opts.events.emit("saleEnded", { paid, customer: avatar.customer, session });
  }

  // -------------------------------------------------------------------------
  // Drawer
  // -------------------------------------------------------------------------

  private openDrawer(): void {
    if (this.drawerOpen) return;
    this.drawerOpen = true;
    playDrawerOpen();
  }

  private closeDrawer(): void {
    if (!this.drawerOpen) return;
    this.drawerOpen = false;
    playDrawerClose();
  }

  private topUpLow(): void {
    for (const denom of lowDenominations(this.drawer)) {
      const { drawer, addedSen } = topUp(this.drawer, denom);
      this.drawer = drawer;
      this.floatAddedSen += addedSen;
      this.opts.events.emit("toast", `Kak Rosnah (supervisor) brings more ${DENOM_LABELS[denom]} — +${formatRinggit(addedSen)} to the float.`);
    }
    this.refreshDrawerStacks();
  }

  private refreshDrawerStacks(): void {
    for (const [denom, stack] of this.stand.slotStacks) {
      const count = this.drawer[denom] ?? 0;
      const shown = count === 0 ? 0 : Math.max(1, Math.min(stack.children.length, Math.ceil(count / (denom >= 100 ? 3 : 8))));
      stack.children.forEach((child, i) => {
        child.visible = i < shown;
      });
    }
  }

  // -------------------------------------------------------------------------
  // Picking
  // -------------------------------------------------------------------------

  /** Nearest clickable thing under the cursor ray: stand parts, the belt pack, or the customer's hand. */
  private pick(raycaster: THREE.Raycaster): PickHit | null {
    const { trayHit, holster, bagStack, gun, slotHits, voidHit } = this.stand;
    const targets: THREE.Object3D[] = [trayHit, holster, bagStack, ...this.placedBags];
    // A piece still flying out of its slot would swallow a quick second click on that slot.
    for (const p of this.tray) if (!this.flying.has(p.mesh)) targets.push(p.mesh);
    // The held scanner sits under the cursor — never let it block its own aim.
    if (!this.scannerHeld) targets.push(gun);
    if (this.drawerZ > DRAWER_OPEN_M * 0.6) targets.push(...slotHits.values());
    if (this.session && !this.finishing) targets.push(voidHit);
    let best: PickHit | null = null;
    let bestD = Infinity;
    const hit = raycaster.intersectObjects(targets, true)[0];
    if (hit) {
      best = this.classify(hit.object);
      bestD = hit.distance;
    }
    const belt = this.opts.checkout?.pickBelt(raycaster);
    if (belt && belt.distance < bestD) {
      best = { kind: "item", mesh: belt.mesh, ready: belt.ready };
      bestD = belt.distance;
    }
    if (this.paymentOffered) {
      const hand = this.handPosition();
      const d = raycaster.ray.origin.distanceTo(hand);
      if (raycaster.ray.distanceToPoint(hand) < HAND_PICK_RADIUS_M && d < bestD) best = { kind: "payment" };
    }
    return best;
  }

  private classify(obj: THREE.Object3D): PickHit | null {
    const trayIndex = this.tray.findIndex((p) => p.mesh === obj);
    if (trayIndex >= 0) return { kind: "trayPiece", index: trayIndex };
    for (let cur: THREE.Object3D | null = obj; cur && cur !== this.group; cur = cur.parent) {
      const data = cur.userData as { slotDenom?: number; pick?: PickTag };
      if (data.slotDenom) return { kind: "slot", denom: data.slotDenom };
      if (data.pick) return { kind: data.pick };
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // Helpers: flights, messages
  // -------------------------------------------------------------------------

  /** Send `obj` from `from` to `to` (stand-local) on a low arc. */
  private fly(obj: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, duration: number, arc: number, delay: number, onDone?: () => void): void {
    const a = from.clone();
    const b = to.clone();
    this.flying.add(obj);
    this.flights.run(
      duration,
      (u) => {
        obj.position.lerpVectors(a, b, smoothstep(u));
        obj.position.y += Math.sin(Math.PI * u) * arc;
      },
      () => {
        this.flying.delete(obj);
        onDone?.();
      },
      delay,
    );
  }

  private handPosition(): THREE.Vector3 {
    if (!this.avatar) return this.group.localToWorld(this.tenderAnchor.clone());
    return this.avatar.handWorldPosition(new THREE.Vector3());
  }

  private setMessage(text: string, error = false): void {
    this.message = text;
    this.messageIsError = error;
    this.screenDirty = true;
  }

  private flashLaser(end: THREE.Vector3): void {
    this.group.updateMatrixWorld(true);
    const tip = this.stand.scannerTip.getWorldPosition(this.scratch);
    this.laserPositions.set([tip.x, tip.y, tip.z, end.x, end.y, end.z]);
    (this.laser.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.laser.visible = true;
    this.laserS = 0.15;
  }

  private clearSaleVisuals(): void {
    for (const p of this.tray) this.group.remove(p.mesh);
    this.tray = [];
    this.flights.clear();
    this.flying.clear();
    this.stand.receiptPaper.visible = false;
  }

  private drawScreen(): void {
    this.screens.drawPos({
      session: this.session,
      customerName: this.avatar?.customer.name ?? "",
      clockLabel: this.clockLabel,
      message: this.message,
      messageIsError: this.messageIsError,
      showChangeHint: this.opts.changeHint(),
      daySalesSen: this.daySalesSen,
    });
  }

  private showReceipt(s: Session, customer: Customer): void {
    const now = new Date();
    const date = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
    this.receiptCard.show(receiptText(s, { date, clock: this.clockLabel, customerId: customer.id }));
  }
}

/** Right-aligned ringgit amount for the customer display's second line. */
function vfdAmount(sen: number): string {
  return `RM${(sen / 100).toFixed(2).padStart(10)}`;
}
