// Tenu, the store's Malayan tapir mascot, as inline SVG. Drawn for this game.

/** Markup for Tenu; size it with the .mascot rule in style.css. */
export function mascotSvg(): string {
  return `<svg class="mascot" viewBox="0 0 120 100" role="img" aria-label="Tenu the tapir">
  <defs><clipPath id="tenu-body"><ellipse cx="70" cy="56" rx="38" ry="26"/></clipPath></defs>
  <ellipse cx="62" cy="94" rx="40" ry="4" fill="#4a3222" opacity="0.14"/>
  <g fill="#3a3340">
    <rect x="42" y="68" width="12" height="24" rx="6"/>
    <rect x="56" y="70" width="12" height="22" rx="6"/>
    <ellipse cx="70" cy="56" rx="38" ry="26"/>
  </g>
  <g fill="#3a3340">
    <rect x="82" y="72" width="12" height="20" rx="6"/>
    <rect x="94" y="70" width="12" height="22" rx="6"/>
  </g>
  <rect x="60" y="24" width="56" height="64" fill="#fff8ea" clip-path="url(#tenu-body)"/>
  <g fill="#3a3340">
    <ellipse cx="38" cy="44" rx="23" ry="20"/>
    <ellipse cx="17" cy="56" rx="8" ry="14" transform="rotate(24 17 56)"/>
    <ellipse cx="50" cy="25" rx="6" ry="9" transform="rotate(18 50 25)"/>
  </g>
  <ellipse cx="50.5" cy="24" rx="2.6" ry="5" fill="#fff8ea" transform="rotate(18 50 25)"/>
  <circle cx="33" cy="42" r="4.4" fill="#ffffff"/>
  <circle cx="32" cy="42.6" r="2.4" fill="#2a2430"/>
  <circle cx="31.2" cy="41.6" r="0.9" fill="#ffffff"/>
  <ellipse cx="42" cy="52" rx="5" ry="3" fill="#e8799a" opacity="0.85"/>
  <path d="M24 55 q5 5 11 1" fill="none" stroke="#fff8ea" stroke-width="1.8" stroke-linecap="round"/>
</svg>`;
}
