/**
 * Time-driven jobs — delays and 0→1 tweens — shared by everything that
 * animates. Pure: no three.js, no DOM. One Tweens per owner; the owner calls
 * update(dt) once a frame and clear() to drop whatever is still pending.
 */

export function clamp01(u: number): number {
  return Math.max(0, Math.min(1, u));
}

/** Ease in and out (clamped to 0..1). */
export function smoothstep(u: number): number {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
}

export function easeIn(u: number): number {
  return u * u;
}

export function easeOut(u: number): number {
  return 1 - (1 - u) * (1 - u);
}

interface Job {
  delay: number;
  t: number;
  duration: number;
  /** Absent for a plain delay. */
  step?: (u: number) => void;
  done?: () => void;
}

export class Tweens {
  private readonly jobs: Job[] = [];

  /** Jobs still waiting or running. */
  get pending(): number {
    return this.jobs.length;
  }

  /** Run `fn` once, `seconds` from now. */
  after(seconds: number, fn: () => void): void {
    this.jobs.push({ delay: seconds, t: 0, duration: 0, done: fn });
  }

  /**
   * Call `step(u)` on each update while u climbs 0→1 over `duration` seconds,
   * then `done`. With a `delay`, the tween starts on the update after the
   * delay runs out.
   */
  run(duration: number, step: (u: number) => void, done?: () => void, delay = 0): void {
    this.jobs.push({ delay, t: 0, duration, step, done });
  }

  update(dt: number): void {
    // Index loop over the live list: a job added by a callback is advanced in
    // this same pass, and clear() from a callback just empties the list.
    for (let i = 0; i < this.jobs.length; i += 1) {
      const job = this.jobs[i];
      if (job.delay > 0) {
        job.delay -= dt;
        if (job.step || job.delay > 0) continue;
      }
      if (job.step) {
        job.t += dt;
        const u = job.duration > 0 ? Math.min(1, job.t / job.duration) : 1;
        job.step(u);
        if (this.jobs[i] !== job) continue; // step() cleared the list
        if (u < 1) continue;
      }
      this.jobs.splice(i, 1);
      i -= 1;
      job.done?.();
    }
  }

  clear(): void {
    this.jobs.length = 0;
  }
}
