// Loading overlay (#loading): Tenu, the store name, a status line and a progress bar.
// Hidden until showLoading() runs; fades out when the store is built.
import { STORE_NAME } from "../data/store";
import { mascotSvg } from "./mascot";

export interface LoadingOverlay {
  root: HTMLDivElement;
  status: HTMLDivElement;
  fill: HTMLDivElement;
}

export function createLoadingOverlay(): LoadingOverlay {
  const root = document.createElement("div");
  root.id = "loading";
  root.hidden = true;
  root.setAttribute("role", "status");
  root.setAttribute("aria-live", "polite");
  root.innerHTML = `
    <div class="loading-card">
      ${mascotSvg()}
      <div class="loading-store">Selamat datang ke</div>
      <div class="loading-title">${STORE_NAME}</div>
      <div class="loading-status">Menyediakan kedai…</div>
      <div class="loading-track"><div class="loading-fill"></div></div>
    </div>
  `;
  const status = root.querySelector<HTMLDivElement>(".loading-status");
  const fill = root.querySelector<HTMLDivElement>(".loading-fill");
  if (!status || !fill) throw new Error("loading overlay markup incomplete");
  document.body.appendChild(root);
  return { root, status, fill };
}

export function showLoading(loading: LoadingOverlay): void {
  loading.root.hidden = false;
}

export function updateLoading(loading: LoadingOverlay, label: string, progress: number): void {
  loading.status.textContent = label;
  loading.fill.style.width = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
}

export function hideLoading(loading: LoadingOverlay): void {
  loading.root.classList.add("loading-fade");
  const root = loading.root;
  window.setTimeout(() => {
    root.hidden = true;
    root.classList.remove("loading-fade");
  }, 500);
}
