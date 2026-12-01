// Soft "blob" shadows: a blurred dark patch laid on the floor under things.
// Real shadow maps stay off (cost); these ground the fixtures and shoppers.
import * as THREE from "three";

let material: THREE.MeshBasicMaterial | null = null;
const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function shadowMaterial(): THREE.MeshBasicMaterial {
  if (material) return material;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // A blurred square: its soft edge is the canvas shadow of an opaque core.
    ctx.shadowColor = "rgba(60, 38, 20, 1)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(60, 38, 20, 1)";
    ctx.fillRect(16, 16, 32, 32);
  }
  material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas),
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  return material;
}

/** A soft shadow `widthM` × `depthM` (x × z), to sit just above the floor. */
export function blobShadow(widthM: number, depthM: number): THREE.Mesh {
  const mesh = new THREE.Mesh(plane, shadowMaterial());
  // The texture's dark core covers its middle half; scale so the core matches the footprint.
  mesh.scale.set(widthM * 2, 1, depthM * 2);
  mesh.position.y = 0.004;
  mesh.name = "blob-shadow";
  mesh.raycast = () => {}; // never a hover or click target
  return mesh;
}
