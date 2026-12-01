/**
 * Typed event emitter — how the jobs tell the HUD, audio and feedback what
 * happened without importing them. Pure: no three.js, no DOM.
 */
import type { Customer } from "../customers/generate";
import type { Session } from "../register/session";

type Listener<T> = (payload: T) => void;

export class Emitter<Events extends object> {
  private readonly listeners = new Map<keyof Events, Set<Listener<never>>>();

  /** Subscribe; returns the function that unsubscribes. */
  on<K extends keyof Events>(type: K, fn: Listener<Events[K]>): () => void {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
    return () => void set.delete(fn);
  }

  emit<K extends keyof Events>(type: K, ...payload: Events[K] extends void ? [] : [Events[K]]): void {
    const set = this.listeners.get(type);
    if (!set) return;
    // Copy: a listener may unsubscribe while the event is going round.
    for (const fn of [...set]) (fn as Listener<unknown>)(payload[0]);
  }
}

/** How one sale ended at the till. */
export interface SaleResult {
  paid: boolean;
  customer: Customer;
  session: Session;
}

export interface GameEvents {
  /** A shopper walked in through the door. */
  customerArrived: void;
  /** The till customer reaches into their basket for the next pack. */
  packLaunched: void;
  /** A tossed pack landed on the belt. */
  packPlaced: void;
  /** A sale finished: paid, or voided. */
  saleEnded: SaleResult;
  /** The void confirm dialog opened (true) or closed (false). */
  voidPrompt: boolean;
  /** A short notice for the player. */
  toast: string;
}

export type GameBus = Emitter<GameEvents>;
