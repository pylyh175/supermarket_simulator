/**
 * Dev-only URL flags, so a dev build can be opened straight into a state:
 *
 *   ?dev                   skip the start menu
 *   &day=3                 start on day 3
 *   &clock=13:30           set the in-game clock
 *   &pose=-7,3.4,180,-10   player x, z (metres), then yaw, pitch (degrees)
 *   &ff=45                 fast-forward the sim 45 s once loaded
 *
 * Parsing is pure. main.ts applies the flags only under import.meta.env.DEV,
 * so a production build ignores them.
 */
export interface DevFlags {
  day: number | null;
  clockMinutes: number | null;
  pose: { x: number; z: number; yawDeg: number; pitchDeg: number } | null;
  fastForwardS: number;
}

const MAX_FAST_FORWARD_S = 3600;

/** null unless the query string carries `dev`. Bad values are ignored, never thrown. */
export function parseDevFlags(search: string): DevFlags | null {
  const q = new URLSearchParams(search);
  if (!q.has("dev")) return null;

  const day = Number(q.get("day"));
  const ff = Number(q.get("ff"));
  return {
    day: Number.isInteger(day) && day >= 1 ? day : null,
    clockMinutes: parseClock(q.get("clock")),
    pose: parsePose(q.get("pose")),
    fastForwardS: Number.isFinite(ff) && ff > 0 ? Math.min(ff, MAX_FAST_FORWARD_S) : 0,
  };
}

function parseClock(text: string | null): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text ?? "");
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

function parsePose(text: string | null): DevFlags["pose"] {
  if (!text) return null;
  const [x, z, yawDeg = 0, pitchDeg = 0] = text.split(",").map(Number);
  if (![x, z, yawDeg, pitchDeg].every(Number.isFinite)) return null;
  return { x, z, yawDeg, pitchDeg };
}
