# Development

Use Node 20 or newer and Python 3.12 or newer.

1. Run `npm ci`.
2. Run `python service/scene_service.py` in one terminal.
3. Run `npm run dev` in another terminal and open the local URL.
4. Run `npm test`, `npm run build` and `python -m unittest discover -s service` to verify.

The local service still returns a deterministic pen template for its API tests; the browser workspace no longer presents that pen as the primary prototype. The workspace embeds `public/models/tideframe-exosuit.html`, an interactive Three.js concept viewer with preset views, drag rotation, zoom and clay mode. The current suit viewer is visual-only: component selection, exploded assembly, validated dimensional editing, gesture control, AI generation and GLB export are not yet connected to its geometry. The viewer currently loads Three.js from a CDN.

Use the Vite proxy for local service requests. Do not expose the development service publicly. Keep credentials in server-side environment variables and out of commits. Before deployment replace the development server with an authenticated production service and add rate limits, tenant isolation and monitoring.


## Tideframe exosuit prototype

The current browser entry point displays the 185 cm Tideframe concept viewer. Open `/models/tideframe-exosuit.html` directly to use it outside the workspace. It supports front, three-quarter, side and back camera presets, pointer rotation, scroll zoom and a clay material toggle.

The crimson/gold/charcoal/cyan palette and chest-core bezel are visual design updates only. The model is not a manufacturing CAD asset: several forms are still generated from basic Three.js geometries, and no verified measurements, material specifications, tolerances, joint limits or collision checks are supplied. Treat the 185 cm label as a scene scale target, not a validated anthropometric fit.

Next engineering work:
1. Replace primitive-based limbs and shells with controlled parametric armour surfaces and explicit panel boundaries.
2. Create named component IDs and a suit assembly hierarchy.
3. Add part selection, isolation, exploded transforms and undo to the suit scene.
4. Add dimensional metadata, joint constraints, clearance checks and export validation.
5. Pin or locally bundle the Three.js dependency for offline/reproducible operation.
6. Run the documented test and build commands on a machine with Node 20+ and Python 3.12+.
