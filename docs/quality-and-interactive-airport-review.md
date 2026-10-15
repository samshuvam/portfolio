# Quality pass: appearance, airport and interaction reliability

## Implemented

- Appearance panel with Auto / Day / Night, saved Sky / Forest / Copper palettes, stronger contrast, and neutral frosted surfaces. Sky is the default accent. Keyboard focus reveals the otherwise auto-hidden navigation.
- Interactive airport: opt-in orbit / pan / wheel or pinch zoom; keyboard panning and + / - zoom; Overview, Runway, Terminal and Tower viewpoints; Escape returns to page scrolling. Traffic can pause independently of the camera. Active aircraft can be selected for illustrative route, speed and altitude details.
- Shared deterministic motion and painted taxi routes. Arrivals hold a 3-degree glidepath, flare, lower the nose, brake progressively, turn tangentially, slow into remote stands, and dwell. Departures accelerate and rotate on the separate distant runway. Two staggered slots avoid conflicts. SUV-1478 stays outside the airport schedule.
- Airport rendering starts near the section, pauses offscreen or in a hidden tab, and supports reduced motion. Added a retry state, softened aircraft ground shadows, matching pavement levels and clearer flight-board text in Day mode.
- Fixed stacked dialog Escape/focus handling and cleanup, mobile glossary taps, flight-map dismissal, camera stream/file-reader lifecycle, stale keepsake previews, photo wheel loading fallback and offscreen work, contact copy feedback, and immediate scrolling without Lenis.
- Deep-link navigation waits for the takeoff fog handoff to unlock scrolling; malformed URL fragments are harmless. The window-seat fallback now supports Fit / Fill correctly.
- Small localized humor in appearance, camera, contact, and the airport. Original me.jpg portrait, licensed A350 and cabin assets, twenty keepsake frames, and download-only visitor photos retained.

## Verification

- Source compile check and 13 automated tests, including flight continuity, glide angle, braking limits, gear contact, taxi alignment, traffic separation and departure behavior.
- Asset and waypoint audit: all 16 waypoint targets, literal public files, and generated imagery references resolve.
- Browser checks at desktop and phone breakpoints: airport loading, presets, zoom, keyboard pan, pause, flight details, Escape restoring pan-y/page scrolling, theme switching, high contrast, and nested dialog focus restoration. No horizontal overflow in tested layouts.
- Production build and GitHub Pages deployment verified by root after integration.

## Scope of the simulation

This is an illustrative miniature airport, not a certified A350 flight-dynamics simulation. Ground speeds and altitude are scaled from scene units. Parking turnarounds use a short dissolve after a long stand dwell so a bounded fleet can be reused. The steady approach follows the FAA's general [stabilized approach principle](https://www.faa.gov/newsroom/safety-briefing/stabilized-approach-and-landing); this does not represent real routes, ATC clearances, wind or a particular airport.

Camera hardware and microphone permission flows were reviewed in code; no real visitor media was uploaded. Browser smoke checks and tests do not guarantee the absence of every device-specific issue.
