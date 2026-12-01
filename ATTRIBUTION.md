# Asset Attribution

_Last updated: 2026-12-01 (M1 Look)_

Every third-party file in this project is free to use and ships in the repo. No paid packs are used, and nothing is downloaded at runtime.

## Third-party assets shipped

| What | Where | Author | Licence |
| --- | --- | --- | --- |
| Checkout counter model `kitchenBar.glb` (Furniture Kit 2.0) | `public/assets/furniture-kit/` | Kenney, www.kenney.nl | CC0 1.0. `License.txt` is shipped beside it. |
| Nunito variable font, Latin subset | `public/assets/fonts/nunito/nunito-latin-wght.woff2` | The Nunito Project Authors | SIL Open Font License 1.1. `OFL.txt` is shipped beside it. |
| Seven icons from Phosphor Icons, "fill" weight (path data only) | `src/ui/icons.ts` | Phosphor Icons | MIT. The licence text is shipped at `public/assets/licenses/phosphor-icons-LICENSE.txt`. |

Sources and dates:

- Kenney Furniture Kit: https://kenney.nl/assets/furniture-kit, downloaded 2026-11-18. Shipped unmodified.
- Nunito: the Fontsource build of the Google Fonts release (https://github.com/googlefonts/nunito), downloaded 2026-12-01. Shipped unmodified. The font is used for the DOM interface and for text painted on in-world labels and signs.
- Phosphor Icons: https://github.com/phosphor-icons/core, downloaded 2026-12-01. Icons used: clock, users-three, mouse-simple, speaker-high, hourglass-medium, coins, eye.

## Made for this game (no third-party source)

Everything else is generated at runtime from code in this repo:

- **Store, shelves, till, props and customers**: box, cylinder, sphere and lathe primitives with flat-shaded materials.
- **Pack labels, shelf tags, signs and till screens**: painted on 2D canvases (`src/three/packLabels.ts`, `src/game/railTags.ts`, `src/three/assets.ts`, `src/three/cashierScreens.ts`).
- **Tenu the tapir**, the store mascot: inline SVG in `src/ui/mascot.ts`.
- **Sounds**: synthesised with WebAudio (`src/audio/cues.ts`). No audio files ship.

## Brands and marks

Every brand in the game is invented for it:

- The thirteen product brands follow the Malaysian "Cap ___" convention (Cap Tapir, Cap Beca, Cap Wau and so on; the full list is in `src/data/brands.ts`).
- The rider service is "KancilGo" and the scan-to-pay scheme is "QR Bayar" (`src/data/store.ts`).
- The green "HALAL" disc on packs is a generic drawing. It does not imitate the official JAKIM logo.

No real trademark is used by name. The invented names have not been checked against a trademark register; a test (`tests/brands.test.ts`) guards against the real marks the game used earlier coming back.

## Assets evaluated but not shipped

- **Kenney — City Kit Commercial** (CC0): an exterior building kit, not needed for the interior.
- **Quaternius furniture packs** (CC0) and **KayKit** packs: need a manual download, so they are not used. Fixtures stay procedural.

## How to add an asset

- Allowed licences: CC0, CC-BY, SIL OFL (fonts), MIT or ISC (icons). Anything else, or an unclear licence, does not ship.
- Commit the file under `public/assets/` with its licence text, and add a row to the table above in the same change.
- No runtime downloads from external hosts.
