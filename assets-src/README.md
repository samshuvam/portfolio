# Source assets (not deployed)

Build inputs that should not ship with the site live here instead of in
`public/`, so GitHub Pages does not publish them.

| Path | Used by | Output in `public/` |
| --- | --- | --- |
| `a350-original.glb` | `scripts/build-aircraft.py` (amvlab A350, CC BY 4.0) | `models/a350.glb` |
| `suvmith-side-paint.png` | `scripts/build-aircraft.py` (fuselage livery panel) | baked into `models/a350.glb` |
| `nepal-mural.png` | reference artwork for the livery (provenance in `public/models/livery-artwork.json`) | none |
| `cabin-source/` | `scripts/build-cabin.py` (FlightGear first-class seating, GPL-2.0) | `models/cabin-first-class.glb` |

The derived cabin model stays under the GPL. Its licence ships as
`public/models/LICENSE-cabin-GPL.txt` and the corresponding source is this
folder in the public repository.

## Retired imagery

`imagery/window.webp` and `imagery/seat-cabin.webp` are earlier generated
illustrations that no page references any more (the window seat now uses
`public/imagery/window-v2.webp` and the licensed 3D cabin). They are kept
here for provenance; their prompts remain in `public/imagery/prompts.json`
and `docs/autonomous-flight-and-window-review.md`.
