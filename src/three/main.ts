import * as THREE from "three";
import "../style.css";
import { WebGLCheck } from "./WebGLCheck";
import { buildStoreShell } from "./storeShell";
import { buildStore, TILL_X, TILL_Z } from "./storeLayout";
import { STAND_OFFSET_X_M } from "../game/storeGeometry";
import { loadAssets } from "./assets";
import { FpsController } from "../player/FpsController";
import { eyeHeightM } from "../player/movement";
import type { Aabb } from "../player/colliders";
import { Customers3D, type CustomerAvatar } from "../game/customers3d";
import { LOOKS, buildRig } from "../game/customerRig";
import { TillStation } from "../game/TillStation";
import { Emitter, type GameEvents, type SaleResult } from "../game/events";
import { smoothstep } from "../game/tween";
import { CheckoutFlow } from "./checkoutFlow";
import { CashierMachine } from "./cashierMachine";
import { playDoorChime, playPlip, primeAudio, setMasterVolume, startAmbience } from "../audio/cues";
import { loadGame, saveGame } from "../state/save";
import { loadSettings, saveSettings, type Settings } from "../state/settings";
import { resolveTooltip, TOOLTIP_MAX_DISTANCE_M } from "../game/hover";
import {
  SHIFT_OPEN_MIN,
  advanceClock,
  emptyStats,
  formatClock,
  isAfterClosing,
  recordSale,
  type ShiftStats,
} from "../game/shift";
import { FLOAT_SEN } from "../register/drawer";
import { parseDevFlags } from "../dev/devFlags";
import { buildHud } from "../ui/hud";
import { createLoadingOverlay, hideLoading, showLoading, updateLoading } from "../ui/loading";
import { buildMenu } from "../ui/menu";
import { buildSummary } from "../ui/summary";

// Clamp the per-frame delta (≤ 50 ms) so a tab-switch resume can't tunnel
// the player through walls. Declared above the boot guard: boot() runs
// synchronously and animate() reads this on the first frame.
const MAX_FRAME_DELTA_S = 0.05;
/** Seconds the player's feet take to ease to the till spot when a sale starts. */
const STATION_EASE_S = 0.35;
const BASE_FOV = 70;
/** Field of view while holding right-click. */
const ZOOM_FOV = 45;
const DEG = Math.PI / 180;

// Hover tint written into the hovered instance's instanceColor slot and the
// write-back value used on unhover. Shared, never mutated.
const HOVER_TINT = new THREE.Color(1.35, 1.25, 1.12);
const INSTANCE_BASE_COLOR = new THREE.Color(1, 1, 1);

const loading = createLoadingOverlay();

if (WebGLCheck.assert()) {
  showLoading(loading);
  boot();
}

function boot(): void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    // WebGL context creation can still fail even if the check passed.
    WebGLCheck.showFallback();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById("game")?.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f7efe0");

  // Warm-white shop lighting (~4000 K; the strip lights themselves are
  // emissive meshes in storeShell) — shadows intentionally OFF.
  const hemisphere = new THREE.HemisphereLight(0xfff8ec, 0xf0e3cd, 1.9);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.0);
  sun.position.set(4, 12, 6);
  scene.add(sun);
  // Even fill so walls facing away from the key light don't read grey.
  scene.add(new THREE.AmbientLight(0xfff6e6, 0.5));

  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 100);
  camera.rotation.order = "YXZ"; // yaw (Y) then pitch (X)

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // -------------------------------------------------------------------------
  // Settings, save, HUD
  // -------------------------------------------------------------------------
  let settings: Settings = loadSettings();
  setMasterVolume(settings.volume);

  // Dev-only URL flags (see dev/devFlags.ts); always null in a production build.
  const dev = import.meta.env.DEV ? parseDevFlags(window.location.search) : null;

  const saved = loadSavedGame();
  let moneySen = saved?.moneySen ?? 0;
  let day = dev?.day ?? saved?.day ?? 1;
  let clockMinutes = dev?.clockMinutes ?? SHIFT_OPEN_MIN;
  let stats: ShiftStats = emptyStats();
  let dayOver = false;

  const events = new Emitter<GameEvents>();
  const hud = buildHud();
  const renderClock = (): void => hud.setClock(day, formatClock(clockMinutes));
  renderClock();
  const persist = (): void => {
    if (dev) return; // a dev session never overwrites the real save
    try {
      saveGame({ version: 2, moneySen, day });
    } catch {
      // Storage full/blocked — progress still counts in memory.
    }
  };

  // Shell builds floor + walls + fog and returns the shared wall colliders.
  const shellColliders = buildStoreShell(scene);
  const player = new FpsController(shellColliders, renderer.domElement);
  player.setSensitivity(settings.sensitivity);
  if (dev?.pose) {
    player.teleport(dev.pose.x, dev.pose.z);
    player.setOrientation(dev.pose.yawDeg * DEG, dev.pose.pitchDeg * DEG);
  }
  camera.position.set(player.position().x, eyeHeightM(), player.position().z);

  const tillStation = new TillStation();
  // Soft till station: while a sale is open the player still looks and walks
  // freely. The till answers clicks only while they stand in the till zone;
  // walk off and the customer simply waits.
  let serving = false;
  let atTill = false;
  // Feet easing to the till spot as a sale starts (1 = done). Only the
  // position moves; the view direction is never taken over.
  let easeT = 1;
  let easeFromX = 0;
  let easeFromZ = 0;
  let easeToX = 0;
  let easeToZ = 0;
  let paused = true; // start screen
  let awaitingResume = false;
  let summaryOpen = false;
  let customers: Customers3D | null = null;
  let checkoutFlow: CheckoutFlow | null = null;
  let machine: CashierMachine | null = null;
  let tillAvatar: CustomerAvatar | null = null;
  let zoomed = false;
  const clickRaycaster = new THREE.Raycaster();

  // -------------------------------------------------------------------------
  // Hover tooltip + crosshair. A center-screen raycast shows a name + price
  // pill within 2.2 m of a shelf product and brightens the hovered instance
  // via instanceColor. Shared materials are never mutated.
  // -------------------------------------------------------------------------
  const crosshairEl = document.getElementById("crosshair");
  const tooltipEl = document.getElementById("item-tooltip");
  const tooltipTitleEl = tooltipEl?.querySelector<HTMLDivElement>(".tip-title") ?? null;
  const tooltipPriceEl = tooltipEl?.querySelector<HTMLDivElement>(".tip-price") ?? null;

  const hoverRaycaster = new THREE.Raycaster();
  hoverRaycaster.far = TOOLTIP_MAX_DISTANCE_M;
  const raycastCenter = new THREE.Vector2(0, 0);
  let hoverCandidates: THREE.Mesh[] = [];
  let lastTooltipId: string | undefined;

  const setCrosshairHidden = (hidden: boolean): void => {
    if (crosshairEl) crosshairEl.hidden = hidden;
  };
  /** Ring the crosshair when a click would act on what it points at. */
  const setCrosshairActive = (active: boolean): void => {
    crosshairEl?.classList.toggle("active", active);
  };
  const updateCrosshairVisibility = (): void => {
    setCrosshairHidden(document.pointerLockElement == null);
  };
  updateCrosshairVisibility();

  let tooltipVisible = false;
  const setTooltipVisible = (visible: boolean): void => {
    if (!tooltipEl || tooltipVisible === visible) return;
    tooltipVisible = visible;
    tooltipEl.hidden = !visible;
    tooltipEl.setAttribute("aria-hidden", visible ? "false" : "true");
  };

  const showTooltip = (productId: string): void => {
    if (productId !== lastTooltipId) {
      const resolved = resolveTooltip(productId);
      if (!resolved) {
        lastTooltipId = undefined;
        setTooltipVisible(false);
        return;
      }
      if (tooltipTitleEl) tooltipTitleEl.textContent = resolved.title;
      if (tooltipPriceEl) tooltipPriceEl.textContent = resolved.price;
      lastTooltipId = productId;
    }
    setTooltipVisible(true);
  };

  /** At the till: what a click would do, in the same pill. */
  const showHint = (hint: { title: string; detail: string } | null): void => {
    if (!hint) {
      hideTooltip();
      return;
    }
    const key = `hint:${hint.title}|${hint.detail}`;
    if (key !== lastTooltipId) {
      if (tooltipTitleEl) tooltipTitleEl.textContent = hint.title;
      if (tooltipPriceEl) tooltipPriceEl.textContent = hint.detail;
      lastTooltipId = key;
    }
    setTooltipVisible(true);
  };

  const hideTooltip = (): void => {
    lastTooltipId = undefined;
    setTooltipVisible(false);
  };

  const HOVER_EMISSIVE = "#3a2a00";
  interface HoverLift {
    mesh: THREE.Mesh;
    instanceId: number | null;
    original: THREE.Material | THREE.Material[] | null;
    clones: THREE.Material[];
  }
  let hoverLift: HoverLift | null = null;

  const liftOne = (material: THREE.Material): THREE.Material => {
    const clone = material.clone();
    const emissive = (clone as THREE.MeshStandardMaterial).emissive;
    if (emissive) emissive.set(HOVER_EMISSIVE);
    return clone;
  };

  const unliftHovered = (): void => {
    if (!hoverLift) return;
    const { mesh, instanceId, original, clones } = hoverLift;
    if (instanceId !== null && (mesh as THREE.InstancedMesh).isInstancedMesh) {
      const instanced = mesh as THREE.InstancedMesh;
      if (instanced.instanceColor) {
        instanced.setColorAt(instanceId, INSTANCE_BASE_COLOR);
        instanced.instanceColor.needsUpdate = true;
      }
    } else if (original !== null) {
      mesh.material = original;
      for (const clone of clones) clone.dispose();
    }
    hoverLift = null;
  };

  const liftHovered = (mesh: THREE.Mesh, instanceId?: number): void => {
    const instanced = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
    const slot =
      instanced && typeof instanceId === "number" && Number.isInteger(instanceId) && instanceId >= 0 && instanceId < instanced.count
        ? instanceId
        : null;
    if (instanced) {
      if (slot === null) {
        unliftHovered();
        return;
      }
      if (hoverLift?.mesh === mesh && hoverLift.instanceId === slot) return;
      unliftHovered();
      instanced.setColorAt(slot, HOVER_TINT);
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
      hoverLift = { mesh, instanceId: slot, original: null, clones: [] };
      return;
    }
    if (hoverLift?.mesh === mesh && hoverLift.instanceId === null) return;
    unliftHovered();
    const original = mesh.material;
    if (Array.isArray(original)) {
      const clones = original.map(liftOne);
      mesh.material = clones;
      hoverLift = { mesh, instanceId: null, original, clones };
      return;
    }
    const clone = liftOne(original);
    mesh.material = clone;
    hoverLift = { mesh, instanceId: null, original, clones: [clone] };
  };

  const hideHover = (): void => {
    hideTooltip();
    unliftHovered();
  };

  const productIdOf = (obj: THREE.Object3D): string | null => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const id: unknown = cur.userData?.productId;
      if (typeof id === "string" && id.length > 0) return id;
      cur = cur.parent;
    }
    return null;
  };

  // Hidden groups must not ghost as invisible occluders — three's raycaster
  // ignores Object3D.visible.
  const isVisibleInScene = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  };
  const collectHoverCandidates = (): void => {
    const candidates: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!isVisibleInScene(mesh)) return;
      if (mesh.userData?.isRailTag === true) return;
      candidates.push(mesh);
    });
    hoverCandidates = candidates;
  };

  // Shoppers spawn/despawn dynamically — rebuild the occluder snapshot when
  // the crowd changes (cheap version compare per frame).
  let lastCrowdVersion = -1;
  const syncHoverCandidates = (): void => {
    const version = customers?.version ?? 0;
    if (version === lastCrowdVersion) return;
    lastCrowdVersion = version;
    collectHoverCandidates();
  };

  const updateHover = (): void => {
    if ((serving && atTill) || paused) {
      unliftHovered();
      // At the till, aim the scanner and highlight from the crosshair every frame.
      if (serving && atTill && !paused && machine && document.pointerLockElement === renderer.domElement) {
        clickRaycaster.setFromCamera(raycastCenter, camera);
        setCrosshairActive(machine.hover(clickRaycaster) === "pointer");
        showHint(machine.hoverHint());
      } else {
        setCrosshairActive(false);
        hideTooltip();
      }
      return;
    }
    hoverRaycaster.setFromCamera(raycastCenter, camera);
    const hits = hoverRaycaster.intersectObjects(hoverCandidates, false);
    const hit = hits.length > 0 && hits[0].distance <= TOOLTIP_MAX_DISTANCE_M ? hits[0] : undefined;
    const mesh = hit?.object as THREE.Mesh | undefined;
    const productId = hit ? productIdOf(hit.object) : null;
    if (hit && mesh?.isMesh && productId) {
      showTooltip(productId);
      liftHovered(mesh, hit.instanceId);
      setCrosshairActive(true);
    } else {
      hideHover();
      setCrosshairActive(false);
    }
  };

  // -------------------------------------------------------------------------
  // Camera: always the player's own eyes. Hold right-click to zoom.
  // -------------------------------------------------------------------------
  const updateCamera = (dt: number): void => {
    const fovTarget = zoomed ? ZOOM_FOV : BASE_FOV;
    if (Math.abs(camera.fov - fovTarget) > 0.01) {
      camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    // Slower look while zoomed, so aiming stays steady.
    player.setSensitivity(settings.sensitivity * (camera.fov / BASE_FOV));
    camera.position.set(player.position().x, eyeHeightM(), player.position().z);
    camera.rotation.set(player.pitch(), player.yaw(), 0);
  };

  // -------------------------------------------------------------------------
  // Till open / close
  // -------------------------------------------------------------------------
  const openTill = (): void => {
    if (!machine || !customers || serving) return;
    const avatar = customers.getTillCustomer();
    if (!avatar || !customers.beginService()) return;
    primeAudio();
    tillAvatar = avatar;
    try {
      machine.begin(avatar);
    } catch (error) {
      console.error("[main] Could not open the till — sale rolled back.", error);
      checkoutFlow?.abandon();
      customers.completeService(false);
      tillAvatar = null;
      return;
    }
    serving = true;
    awaitingResume = false;
    hideHover();
    // Ease the feet to a spot with a comfortable view of the belt and drawer.
    const spot = machine.standSpot();
    easeFromX = player.position().x;
    easeFromZ = player.position().z;
    easeToX = spot.x;
    easeToZ = spot.z;
    easeT = 0;
  };

  const onSaleComplete = (result: SaleResult): void => {
    const s = result.session;
    if (result.paid && s.method) {
      moneySen += s.totalDueSen;
      stats = recordSale(stats, {
        method: s.method,
        totalSen: s.totalDueSen,
        bags: s.bags,
        roundingSen: s.roundingSen,
        changeFirstTry: s.changeDueSen > 0 ? s.changeAttempts === 1 && s.returnedSen === 0 : null,
      });
      machine?.setDaySales(stats.salesSen);
      persist();
    }
    customers?.completeService(result.paid);
    tillAvatar = null;
    serving = false;
    machine?.hover(null);
    // A voided sale leaves the mouse free, and browsers usually refuse a
    // pointer-lock request outside a user gesture, so ask for one click.
    awaitingResume = document.pointerLockElement !== renderer.domElement;
  };

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------
  window.addEventListener("keydown", (event) => {
    if (summaryOpen) return;
    // Esc closes the void prompt.
    if (machine?.handleKey(event.code)) {
      event.preventDefault();
      return;
    }
    if (paused || serving) return;
    // E at the till: serve, or close up once everyone's gone.
    if (event.code === "KeyE" && atTill) {
      if (customers?.getTillCustomer()) openTill();
      else if (dayOver && customers?.storeEmpty()) openSummary();
      event.preventDefault();
    }
  });

  const requestLock = (): void => {
    try {
      // Chrome rejects on denial / post-Esc cooldown; the next click retries.
      (renderer.domElement.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => {});
    } catch {
      // Pointer lock unavailable.
    }
  };
  // Capture phase on the canvas: while serving at the till this listener takes
  // the click (scanner, belt, bags, payment, drawer, tray) and stops it reaching the
  // FpsController, whose click handler would re-lock the pointer. Stopping
  // propagation here used to swallow the till's own handler too.
  renderer.domElement.addEventListener(
    "click",
    (event) => {
      if (!serving || !atTill) return;
      event.stopImmediatePropagation();
      // Mouse free at the till: this click only locks it again, it never acts.
      if (document.pointerLockElement !== renderer.domElement) {
        if (!paused && !machine?.isVoidPromptOpen()) requestLock();
        return;
      }
      if (!machine) return;
      clickRaycaster.setFromCamera(raycastCenter, camera);
      machine.click(clickRaycaster);
    },
    true,
  );
  // Hold right-click to zoom in.
  renderer.domElement.addEventListener("contextmenu", (event) => event.preventDefault());
  renderer.domElement.addEventListener("mousedown", (event) => {
    if (event.button === 2 && !paused) zoomed = true;
  });
  window.addEventListener("mouseup", (event) => {
    if (event.button === 2) zoomed = false;
  });

  // -------------------------------------------------------------------------
  // Start / pause menu with settings
  // -------------------------------------------------------------------------
  const menu = buildMenu(settings, (next) => {
    settings = next;
    saveSettings(settings);
    setMasterVolume(settings.volume);
    player.setSensitivity(settings.sensitivity);
  });
  const resumePlay = (): void => {
    paused = false;
    menu.root.hidden = true;
  };
  menu.onPlay = () => {
    primeAudio();
    startAmbience();
    try {
      const result = renderer.domElement.requestPointerLock() as Promise<void> | undefined;
      // Pointer lock refused (e.g. cooldown right after Esc) — play anyway;
      // the next canvas click locks the mouse.
      result?.catch?.(() => resumePlay());
    } catch {
      resumePlay();
    }
  };
  menu.setDay(day, moneySen);
  if (dev) resumePlay();
  else menu.show(day === 1 && moneySen === 0 ? "Selamat datang!" : `Hari ${day}`);

  document.addEventListener("pointerlockchange", () => {
    updateCrosshairVisibility();
    if (document.pointerLockElement === renderer.domElement) {
      resumePlay();
      awaitingResume = false;
      return;
    }
    zoomed = false;
    // Esc while walking or serving → pause menu (the void dialog and summary own their own UI).
    if (!awaitingResume && !summaryOpen && !machine?.isVoidPromptOpen()) {
      paused = true;
      menu.show("Paused");
    }
  });

  // -------------------------------------------------------------------------
  // Closing time + end-of-shift summary
  // -------------------------------------------------------------------------
  const summary = buildSummary();
  const openSummary = (): void => {
    if (!machine) return;
    summaryOpen = true;
    paused = true;
    if (document.pointerLockElement) document.exitPointerLock();
    hud.setBannerVisible(false);
    const drawer = machine.drawerCount();
    summary.render(day, stats, {
      floatSen: FLOAT_SEN,
      topUpsSen: drawer.floatAndTopUpsSen - FLOAT_SEN,
      cashSalesSen: stats.byMethod.cash.sen,
      expectedSen: drawer.floatAndTopUpsSen + stats.byMethod.cash.sen,
      countedSen: drawer.actualSen,
    });
    summary.root.hidden = false;
  };
  summary.onNextDay = () => {
    day += 1;
    clockMinutes = SHIFT_OPEN_MIN;
    stats = emptyStats();
    dayOver = false;
    machine?.resetDay();
    machine?.setDaySales(0);
    customers?.reset();
    persist();
    renderClock();
    summary.root.hidden = true;
    summaryOpen = false;
    menu.setDay(day, moneySen);
    menu.show(`Hari ${day}`);
  };

  // -------------------------------------------------------------------------
  // Game events → audio, HUD and the till flow
  // -------------------------------------------------------------------------
  events.on("customerArrived", playDoorChime);
  events.on("packPlaced", playPlip);
  events.on("packLaunched", () => tillAvatar?.gesture("reach", null, 0.55));
  events.on("toast", (text) => hud.toast(text));
  events.on("saleEnded", onSaleComplete);
  // The dialog's buttons need a free cursor; either answer locks it again
  // (the button click is the user gesture pointer lock needs).
  events.on("voidPrompt", (open) => {
    if (open) document.exitPointerLock();
    else requestLock();
  });

  // -------------------------------------------------------------------------
  // Assets → store, belt, POS, customers
  // -------------------------------------------------------------------------
  loadAssets((label, progress) => updateLoading(loading, label, progress))
    .then((bundle) => {
      let colliders: Aabb[] = shellColliders;
      try {
        colliders = buildStore(scene, bundle);
      } catch (error) {
        console.error("[main] buildStore failed — props not shown.", error);
      }
      try {
        checkoutFlow = new CheckoutFlow(scene, bundle, events);
      } catch (error) {
        checkoutFlow = null;
        console.error("[main] Checkout flow setup failed — belt disabled.", error);
      }
      try {
        // POS stand beside the counter's east end, on the cashier's right.
        const standX = TILL_X + STAND_OFFSET_X_M;
        const standZ = TILL_Z + 0.12;
        machine = new CashierMachine(scene, {
          position: new THREE.Vector3(standX, 0, standZ),
          checkout: checkoutFlow,
          changeHint: () => settings.changeHint,
          events,
        });
        colliders = [...colliders, ...machine.colliders()];
      } catch (error) {
        machine = null;
        console.error("[main] Cashier machine setup failed.", error);
      }
      player.setColliders(colliders);
      try {
        customers = new Customers3D(scene, camera, events);
      } catch (error) {
        console.error("[main] Customer setup failed — no customers will come.", error);
      }
      collectHoverCandidates();
      hideLoading(loading);
      if (dev) advance(dev.fastForwardS);
    })
    .catch(() => hideLoading(loading));

  // -------------------------------------------------------------------------
  // Frame loop
  // -------------------------------------------------------------------------
  let lastClockLabel = "";
  /** One frame of everything except drawing: sim, HUD, camera, hover. */
  const step = (dt: number): void => {
    // The pause menu and summary stop the world, at the till too.
    const simRunning = !paused;

    if (simRunning) {
      if (easeT < 1) {
        easeT = Math.min(1, easeT + dt / STATION_EASE_S);
        const e = smoothstep(easeT);
        player.teleport(easeFromX + (easeToX - easeFromX) * e, easeFromZ + (easeToZ - easeFromZ) * e);
      } else if (!machine?.isVoidPromptOpen()) {
        player.update(dt);
      }
      clockMinutes = advanceClock(clockMinutes, dt, settings.shiftMinutes * 60);
      if (!dayOver && isAfterClosing(clockMinutes)) {
        dayOver = true;
        hud.toast("10:00 PM — doors closed. Serve the customers still inside.");
      }
      customers?.update(dt, player.position(), clockMinutes, !dayOver);
      checkoutFlow?.update(dt);
      machine?.update(dt);
    }

    const label = formatClock(clockMinutes);
    if (label !== lastClockLabel) {
      lastClockLabel = label;
      renderClock();
      machine?.setClockLabel(label);
    }

    // Walking out of the till zone mid-sale puts the scanner back; the customer waits.
    const inZone = tillStation.isPlayerInside(player.position());
    if (serving && atTill && !inZone) machine?.stepAway();
    atTill = inZone;

    // Context prompt: what E does at the till. (Away from it, the task chip
    // says who is waiting.)
    const ready = !paused && !serving && atTill ? customers?.getTillCustomer() : null;
    if (ready) hud.setPrompt(`Serve ${ready.customer.name}`, "E");
    else if (!paused && !serving && atTill && dayOver && customers?.storeEmpty()) hud.setPrompt("Close up and count the drawer", "E");
    else hud.setPrompt(null);
    const servingHere = serving && atTill && !paused;
    hud.setQueue(atTill || paused ? 0 : (customers?.waitingCount() ?? 0));
    hud.setBannerVisible(Boolean(dayOver && customers?.storeEmpty() && !summaryOpen && !serving));
    hud.setLegendVisible(servingHere);
    const relock = servingHere && document.pointerLockElement !== renderer.domElement && !machine?.isVoidPromptOpen();
    hud.setResume(relock ? "Click to resume serving" : awaitingResume ? "Click to resume walking" : null);
    hud.setChange(serving && atTill ? (machine?.changeStatus() ?? null) : null);

    syncHoverCandidates();
    updateCamera(dt);
    updateHover();
  };

  const SIM_STEP_S = 1 / 60;
  /** Run the game forward `seconds` in fixed steps without drawing (dev tools). */
  const advance = (seconds: number): void => {
    for (let t = 0; t < seconds; t += SIM_STEP_S) step(SIM_STEP_S);
  };

  // Dev-only handle for automated play-testing (stripped from production).
  if (import.meta.env.DEV) {
    (window as unknown as { __sim: unknown }).__sim = {
      player,
      renderer,
      scene,
      camera,
      customers: () => customers,
      machine: () => machine,
      setClock: (minutes: number) => {
        clockMinutes = minutes;
      },
      advance,
      /** Stand one shopper of every look in a row at (x, z), facing +Z, to review them. */
      lineup: (x = -9, z = 5) => {
        LOOKS.forEach((_, i) => {
          const rig = buildRig(i);
          rig.root.position.set(x + i * 0.62, 0, z);
          scene.add(rig.root);
        });
      },
      state: () => ({ day, clockMinutes, moneySen, paused, serving, atTill, easing: easeT < 1, dayOver }),
    };
  }

  const timer = new THREE.Timer();
  const animate = (timestamp?: number): void => {
    requestAnimationFrame(animate);
    timer.update(timestamp);
    step(Math.min(timer.getDelta(), MAX_FRAME_DELTA_S));
    renderer.render(scene, camera);
  };
  animate();
}

function loadSavedGame(): { moneySen: number; day: number } | null {
  try {
    return loadGame();
  } catch {
    return null;
  }
}
