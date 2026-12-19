---
name: tiny-town
description: Build or revise an interactive, animated Three.js miniature town, from an imagined district, a neighborhood sketch or local GeoJSON. Use for เมืองจิ๋ว, โมเดลย่านริมน้ำ, miniature city dioramas, toy traffic and cinematic district flyovers. Outputs a standalone HTML scene with a reusable JSON plan.
license: MIT
---

# Tiny Town

Deliver a district the user can explore. Use the language of the request for the title and handoff. The included town is a stylized Chanthaburi example. Treat it as a working design reference.

## Compose a place

1. Choose one visual spine (a bend, boulevard or canal), two or three recognizable stops and a small action visible on approach. Keep the view legible from high above. For a specific place, retain the order of crossings, key turns, bank sides and the approach to each landmark. Check available map or reference data if fidelity matters. If only a name or photo is available, label inferred geometry as illustrative. Never present generated traffic as live data.
2. Work in the user's output folder. Resolve `ROOT` below to the directory containing this SKILL.md. Quote absolute paths. With Node 20+, run `node "ROOT/scripts/build.mjs" demo plan.json` for an editable sample. For a different place, replace the plan, palettes, title, landmarks and credit. For existing data run `node "ROOT/scripts/build.mjs" district.geojson plan.json`. Read [layout](references/layout.md) for the schema, scale, attribution and import limits. A dry district can omit rivers entirely.
3. Block out landmarks before houses. Reserve the courtyard plus a walking approach. Check the footprints from above. Keep road centerlines at least 4.5 units from parallel river centerlines. Intersect water only where a bridge makes sense. List landmarks in the order the camera should visit them. Put the most interesting street first.
4. Build with `node "ROOT/scripts/build.mjs" plan.json town.html`. Choose a fresh filename for each revision. The builder reads the installed assets relative to itself. HTML builds fetch the hash-checked Three.js module from jsDelivr, or accept a local `three@0.160.1/build/three.module.min.js` as a third argument. The finished page works offline. No map coordinates are sent to the CDN.
5. When new architecture, traffic rules or camera paths are needed, copy `scripts/`, `assets/` and `LICENSE` to the project and run that copy. See [scene craft](references/scene.md) for the rendering and simulation hooks. Avoid changing a shared installation for one user's scene.

## Inspect and deliver

- Open the generated page in a WebGL browser when available. Check the full board, a close approach, and dusk. Watch for clipping, buildings on roads, boat crossings and people walking through walls. Check landscape and portrait for a reel. Refine the plan or renderer and rebuild if something is wrong.
- Test Tour, Home and manual interaction. For capture, use `?tour&clean` or the deterministic time hook described in [scene craft](references/scene.md). Provide an actual encoded clip if requested and supported.
- Return the HTML, editable plan and any customized source. Tell the user how to open it, what was inspected, which details are illustrative and which data sources were used. If rendering was unavailable, distinguish build success from visual inspection.
