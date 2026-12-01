// Till station — an invisible zone on the cashier (+Z) side of the checkout
// counter and POS stand. The main loop polls isPlayerInside() every frame:
// inside it E starts a sale (or closes up at the end of the day), and an open
// sale answers clicks. Outside it the customer simply waits.
import type * as THREE from "three";
import { TILL_ZONE } from "./storeGeometry";

// The zone sits on the cashier (+Z) side of the player's counter (see
// storeGeometry.TILL_ZONE). It is generous on purpose — walking up to the
// till and pressing E should always work (cozy, no fiddly aiming).
export class TillStation {
  private readonly minX = TILL_ZONE.minX;
  private readonly maxX = TILL_ZONE.maxX;
  private readonly minZ = TILL_ZONE.minZ;
  private readonly maxZ = TILL_ZONE.maxZ;

  /**
   * True when the player is inside the till zone. Y is deliberately ignored
   * — the player's eye height is constant, so XZ containment is the question.
   */
  isPlayerInside(pos: THREE.Vector3): boolean {
    return pos.x >= this.minX && pos.x <= this.maxX && pos.z >= this.minZ && pos.z <= this.maxZ;
  }
}
