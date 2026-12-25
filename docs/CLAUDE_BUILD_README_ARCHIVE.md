# Claude build import — 22 December 2026

This file preserves the detailed README supplied with Claude's build. The original document is retained verbatim below; subsequent corrections and updates must be appended rather than deleting historical material.

## Import notes

- Source archive: `holo-studio-repo.zip` supplied in this conversation.
- Companion README: `README.md` supplied separately.
- The ZIP contains a nested `.git` directory. That history is intentionally not imported as a nested Git repository.
- The archive includes 5,557 floor-plan JSON files (about 16 MB), 62 training-pair files and images (about 9.2 MB), a 1.32 MB `scan_model.joblib`, screenshots, source, examples and tests.
- Dataset licence and provenance must be verified before commercial use. ResPlan is identified in the supplied README as CC BY 4.0; preserve attribution and verify the exact files and licence.
- The supplied README says the manufacturing R&D product is the main focus and real estate is a side product (session 3 correction). Keep this as the current product priority.
- Do not claim the full app is tested merely because Python files compile. The browser end-to-end test could not run in this environment because Playwright's Chromium executable is absent.

---

## Original Claude README (verbatim)

# Holo Studio

A gesture-controlled, holographic-style 3D workspace. You look at a glowing 3D model, pull it apart with an open hand like Tony Stark, and ask an AI to add or change parts. First product direction: walking buyers through flats that are not built yet, in builders' sales offices.

---

## How to use and update this file (read first)

This is a **living document and it is append-only**.

- **Never delete old content.** If something turns out to be wrong, leave it and add a `> Correction (date):` note under it.
- New thinking, decisions, test results and ideas are **added**: new dated entries in the logs (Parts 9 to 13), or new lines at the end of a section.
- Each session ends with an entry in **Part 13 (Session log)** and a line in **Part 12 (Changelog)**.
- Every claim carries a status where it matters: **Tested (automated)**, **Tested (by hand or partly)**, **Untested**, or **Researched (verify before relying on it)**.
- Do not write that something works unless it was run. This project has an honesty rule, explained in Part 4.

Contents: 1 Vision · 2 Who and why · 3 Requirements checklist · 4 Working rules · 5 How the thinking developed · 6 Architecture and logic · 7 Data and AI pipeline · 8 Reference (files, APIs, schemas) · 9 Decisions · 10 Bugs and lessons · 11 Tests · 12 Changelog · 13 Session log · 14 Ideas and future features · 15 Open questions · 16 Licences and attributions · 17 Glossary

---

## 1. Vision

In the founder's words, summarised: software where a camera (on the chest or on the screen) tracks hand gestures and the user manipulates a holographic-style 3D model on a screen, the way Tony Stark does in the Iron Man films. The models are things that can be manufactured. Gestures are small, hands kept low near the chest, so arm fatigue ("gorilla arm") is not the problem. The point is better visualisation of 3D things than a flat screen and a mouse give.

The engine is AI:
- turn 2D blueprints into 3D models (most plans online are 2D and often not commercially usable);
- create new models from a spoken or typed idea;
- the user steers: the AI gives a 50 to 75 percent draft, the human refines it to about 99 percent by talking to it ("add a spring", "add a clicker");
- viability checking (will it fit, can it be made) is handed to **separate** tools by exporting the model, not built into this software.

Phases:
1. **Phase 1:** build and show it on a normal screen.
2. **Phase 2:** glasses. The 3D scene is projected onto the lens, and a phone connected by USB-C does the heavy computing so the glasses stay light and cheap (the same approach as Xreal and Viture). Goal: very low cost, low margins, high sales volume.

First demo: a pen. One gesture and the refill, spring, body and tip float apart, like an exploded view in an Iron Man scene.

First market: **real estate**. Scan a house, tour it standing in one place like VR. Better: **under-construction flats in builders' sales offices** (very common in India), where buyers walk through a flat that does not exist yet. Manufacturing is the second market.

> Correction (session 3, December 22, 2026): the founder clarified that **manufacturing R&D is the main product and real estate is a side product.** The sentence above and the "first market" framing in Part 5 describe how the thinking developed and are kept as written. From session 3 on, priorities follow the correction: see `docs/PRIORITIES.md`.

---

## 2. Who, where, and the timeline

- Founder: a student entrepreneur in Ahmedabad, India, who codes in Python, Kotlin and JavaScript/React.
- Original plan: think now, build after the exam period (about five months). In December 2026 the founder asked to start building now, so the build began early. The exam period is still the priority; this project should not eat that time.
- Budget reality: the founder said hardware is "not a problem" (can buy or do a jugaad) but also that a GPU is not affordable and ₹50,000 glasses are a lot. Plans below use free GPU hours and the founder's own device.
- Own device: a laptop that struggled when the first prototype ran gesture tracking and 3D rendering together (laggy hand, choppy frames). GPU model not yet known (see Part 15).

---

## 3. Requirements checklist (what the founder asked for, and where it stands)

| # | Requirement (founder's words, summarised) | Status |
|---|---|---|
| 1 | Camera hand-gesture control of a 3D model | **Tested (automated)** with synthetic hand landmarks; MediaPipe model loads and starts with a fake camera. **Untested** with a real human hand and webcam. |
| 2 | Iron Man exploded view; pen first | **Tested (automated + screenshots)** |
| 3 | Low lag on a weak laptop | Camera set to 320x240, one hand, wireframe rendering. **Untested** on the founder's laptop. Web worker for tracking not built. |
| 4 | Use parts from the internet (GrabCAD style) | Loader for STL, GLB, OBJ built and **tested** with generated files. **Untested** with real GrabCAD files. |
| 5 | AI turns 2D plans into 3D | Two routes built: trained CPU reader (**tested**, limited) and a vision-model route (`train_lora.py`, **untested on a GPU**). |
| 6 | AI creates models from words | Flats from text via Nemotron: **tested with a fake model only**. Parts from words: built-in library **tested**; AI route **tested with a fake model only**. |
| 7 | Talk to the AI to add parts ("add a spring") | Typed and voice: **tested** (voice via the command handler; real speech recognition **untested**). |
| 8 | Export for viability checking elsewhere | STL export **tested** (works locally; inert on the hosted preview page). |
| 9 | Real estate: walkthrough from one spot, flat that does not exist yet | Walk-inside tour, open walls, flooring swap, explode-by-room: **tested (automated + screenshots)**. |
| 10 | Dashboard layout: model in the middle, parts list left, hand readout corner | **Tested** |
| 11 | Glasses phase (lens projection, phone as the brain) | Side-by-side view for AR glasses built and **tested in a browser**. **Untested on real glasses.** Optics not built (decision in Part 9). |
| 12 | Train the AI on floor plans found online | Dataset pipeline and a trained CPU reader done. Vision-model fine-tune script written, **untested**. |
| 13 | Use NVIDIA Nemotron 3 Ultra or better with a free API | Integrated in `server.py`; **tested against a fake model**. Real API **untested** (no key was available). |
| 14 | Train on the founder's own CPU/GPU | `run_local.py` built and **tested** on a CPU-only sandbox. Not yet run on the founder's machine. |
| 15 | Keep this README with all thinking, never delete | This file. |


**Status updates (appended in session 2; the table above is kept as written)**
- Row 1 (gestures): grabbing a single part with a pinch is now built (6.11). **Tested with synthetic hand landmarks and with the mouse; untested with a real hand.**
- Row 3 (low lag): a Lite quality mode and an Auto mode now exist (6.14); tracking is still on the main thread. **Auto mode's switch is tested with simulated frame rates only; untested on the founder's laptop.**
- Row 9 (real estate): furnished rooms, room measurements and opt-in session analytics are now built (6.12, 6.13). **Tested (automated).**


**Status updates (appended in session 3; the table above is kept as written)**
- Main product focus is now manufacturing R&D (see the correction in Part 1). Rows 2, 4, 7 and 8 are strengthened: a more realistic 9-part demo pen with a click mechanism; a bill of materials with size, material, mass and cost, exportable as CSV and JSON; realistic render; section cut; step-by-step assembly; callouts on hover; a scripted client demo. **Tested (automated): 62 of 62 checks.** Real-estate tools are kept but collapsed as a side product.

---

## 4. Working rules (how we work)

1. **Honesty rule.** The founder said: "If you hallucinate again I'll cut off the internet." So: nothing is called working unless it was run; untested things are labelled; numbers come with where they came from; web facts are marked "verify". Hallucination (an AI confidently stating something false) is also a product risk: an AI that draws a wall where a door should be is hallucinating. That is why the **Plan check** exists.
2. **Test, then say.** Every build gets tested before it is reported. Bugs found by testing are logged in Part 10, not hidden.
3. **Work ahead.** When the founder says "build" or "work ahead", pick the next roadmap item and build it fully, state what was assumed, and keep going until satisfied.
4. **Don't delete, append.** (See the top of this file.)
5. **Free first.** Prefer free GPU hours, free API tiers, open data, and the founder's own device.

---

## 5. How the thinking developed (the discussion, in order)

This is the reasoning trail. It is kept in full on purpose.

### 5.1 The first pushback and the answer
- First reaction: the gesture part is the cool part, not the valuable part. Engineers doing CAD all day prefer mouse and keyboard because they are precise and not tiring. Where does gesture beat a mouse? Demos, presentations, early shaping.
- The founder clarified: the main problem is **visualisation**, and the gestures are small with the camera on the chest or screen, so tiredness is not the issue. Accepted.
- Question raised: is the gesture the product or the 3D view the product? They can be different businesses.

### 5.2 AI as the engine
- The founder: the main feature is AI, because online you mostly find 2D blueprints that are not commercially viable. AI could make 3D models from 2D plans and synthesise new ones, trained on data online. It also applies to real estate and architecture.
- Concern: a 95 percent right model can still be useless in manufacturing. The founder's answer, which became a design principle: a **50 to 75 percent draft is valuable** because a manufacturer fixes the rest by talking to the AI (the pen example: ask it to add a spring or clicker).
- Concern: adding a spring is easy to draw, but is it viable? The founder's answer: **export** the finished or partial model to separate tools for viability. Staying in the creative lane is smart because simulation and cost estimation are a separate years-long job.
- Counter-worry: if someone else owns the most valuable step, why stay in this tool? Left open. See the moat discussion (5.7).

### 5.3 The first demo
- Smallest demo: a 3D pen you can spin and pull apart. The AI turning flat plans into separate parts is a later step, because an exploded view needs a model already built in separate parts.
- Founder's plan: take images of a refill, tip, body from the internet and assemble them. Correction: a picture is flat; the exploded view needs real 3D parts. Free libraries like GrabCAD have them.

### 5.4 The earlier prototype and the lag
- The founder had already built a browser prototype with Claude: camera tracks gestures, a 3D model responds. It was laggy and choppy on the laptop.
- Likely cause: hand tracking and 3D rendering fighting for the same thread. Suggested: smaller camera size, tracking on its own thread (web worker), lighter models. The founder redirected: hardware is not the problem; the open questions are the business, the R&D, and how to integrate the AI.

### 5.5 Business setup and the real-estate pivot
- AI R&D advice: do not invent a model from scratch; pick the best existing one and wrap it in the gesture and voice experience. The gap: most text-to-3D models make pretty meshes, not clean separate parts that fit together. That gap is where the real research is.
- The founder wanted to debut in **real estate**: scan a house and tour it from one spot like VR.
- Competition: Matterport and phone scans already do 3D tours. So why would an agent pay for this? Gesture alone is not the reason.
- The better angle that emerged: **under-construction flats in builders' sales offices**. A buyer stands in the sales office and walks through a flat that does not exist, changes the flooring, opens the walls. Wow factor matters most there, and in India much is sold before it is built. The founder liked this.
- Cheap test proposed: one demo flat from a real builder floor plan, shown to a couple of sales teams in Ahmedabad.

### 5.6 The glasses phase
- Idea: glasses project the hologram onto the lens; the phone does the heavy lifting over USB-C.
- Research (Researched, verify before relying on it):
  - **Ray-Ban Meta Display**: a tiny projector in the arm shines into a geometric waveguide lens (glass by Schott, design from Lumus). Small view (about 20 degrees). Price about 799 US dollars.
  - **Birdbath optics** (Xreal, Viture): a bright micro-OLED plus a curved mirror. Bigger view (about 50 degrees). Prices start around 400 US dollars.
  - **Meta Orion** prototype: silicon carbide waveguides, about 70 degrees. Far too costly to copy.
  - Xreal's Aura glasses already use the "phone-sized puck does the computing" idea.
- Conclusion: **do not build optics**. Buy a birdbath module or start with glasses people can already buy, and put the software on top. The founder noted ₹50,000 is a lot; the answer was to skip glasses until a builder says yes, because a pilot can pay for hardware.
- Margin point: cheap hardware means thin margins; software and data are where the money is.

### 5.7 The moat
- The founder's framing: the moat is a service or hardware.
- Honest answer: today there is no moat. The gesture view is easy to copy.
- Candidate moats: (a) **data** from real sales offices (how buyers move, what they linger on, what makes them book); (b) a **library** of builders' plans converted to clean 3D (slow, boring, so defensible); (c) **relationships**: be the default in Ahmedabad sales offices first.
- The founder preferred a hardware moat (more tangible). Pushback: glasses are lost to Meta, Apple and Xreal; hardware works as a moat only when it is tiny and specific (a custom sensor or controller installed in many sales offices) and the install base is the moat.
- Current position: software and sales-office data first, a small piece of custom hardware later to lock it in. Not settled.

### 5.8 Hallucination
- Defined: an AI stating something false with confidence, because it predicts likely-sounding words rather than looking facts up.
- Applied here: an AI floor plan with overlapping rooms or a door to nowhere. Response: the Plan check (Part 6.6), and the honesty rule (Part 4).

### 5.9 Other threads
- A programming language called "Rattle" from Anthropic was mentioned; nothing could confirm it exists, so no code was written in it. Recorded so it can be revisited if its source turns up.
- The screenshot of a different project (a Jarvis-style assistant) was set aside; it belongs to another project.

---

## 6. Architecture and logic

```
 Browser (holo-studio-dashboard.html, one file)
 ├─ Three.js r128: scene, wireframe "hologram" look, raycast hover
 ├─ MediaPipe Hands (CDN): 21 hand points from the webcam at 320x240
 ├─ Loaders: STL, GLB, OBJ; STL exporter; BufferGeometryUtils
 ├─ Gesture mapping, voice commands, parts list, Plan check, tour camera, glasses view
 └─ talks to ─────────────────┐
                               ▼
 server.py (local, standard library only; serves the page + API)
 ├─ /api/plan       text -> flat plan JSON      (Nemotron 3 Ultra, free tier)
 ├─ /api/part       text -> one part spec JSON  (Nemotron)
 ├─ /api/blueprint  image -> flat plan JSON     (trained reader, or a vision model)
 ├─ /api/save       keep a good plan for training later (data/liked.jsonl)
 └─ examples/       plans shown to the model, picked by bedroom count
```

### 6.1 The parts model
Everything on screen is a **part**: `{ m (mesh), p (assembled position), dir (explode offset), n (name), floor?, dim? }`. Parts sit in a `pivot` group inside a `rig` group. The rig rotates (yaw, pitch). The pivot is moved so the model's centre stays at the origin, so it spins about its own middle.

### 6.2 Explode logic
Position of a part = `p + dir * ex`, where `ex` goes from 0 (assembled) to 1 (exploded) and is smoothed. For loaded models, `dir` pushes parts along the long axis away from the centre, and parts near the centre sideways so inner parts (refill, spring) become visible. For flats, rooms move outward in the plan.

### 6.3 Auto-fit camera
The camera distance is computed from the model's bounding sphere, blended between assembled and exploded size by `ex`, using the narrower of the vertical and horizontal fields of view (so phones and half-width glasses views also fit). The floor grid sits under the model using its tilted height. **Found by testing:** a fixed camera cut off the exploded pen and cropped the glasses view (Part 10).

### 6.4 Gesture mapping (MediaPipe landmarks)
- Openness = distance(thumb tip 4, index tip 8) / distance(wrist 0, middle knuckle 9). Mapped to `ex` in 0..1 as `(openness - 0.25) / 0.9`. Open hand explodes, pinch assembles.
- Yaw from the palm's horizontal position (mirrored), pitch from its vertical position.
- Index fingertip is the pointer: a ray from it highlights the part under it.
- Hand is "live" for 400 ms after the last frame; otherwise mouse drag and the slider take over.
- Status messages only change when tracking state changes (found by testing: updating every frame hid all other messages).

> Correction (session 2): "pinch assembles" is no longer the whole story. If the model is fully exploded and the fingertip is **on a part**, a pinch held for a quarter of a second **grabs that part** instead (see 6.11). To assemble the model, pinch with the fingertip **away from every part**.

### 6.5 Flat mode
- A flat is a **plan JSON** (Part 8.3): rooms as axis-aligned rectangles with openings.
- Each room becomes one part: walls (with door and window gaps built from box segments, merged into one geometry) plus a separate coloured floor slab. Opening types: `door` (gap with a lintel), `window` (sill and head remain), `open` (full-height archway, for open-plan areas).
- **Open walls**: wall height scales to 12 percent so you can see in. **Flooring**: wood, marble, concrete, tile recolour the slabs. **Walk inside**: camera at 1.6 m eye height in the chosen room, facing the room's long axis; arrow keys or "next room" move on. **Explode**: rooms slide apart like a dollhouse.

### 6.6 Plan check (the anti-hallucination layer)
Rules, identical in `checkPlan` (JavaScript) and `problems` (Python):
1. no two rooms overlap;
2. every opening fits inside its wall;
3. every room is reachable from the others by doors or archways;
4. at least one door leads outside;
5. bedrooms and the living room have a window (a split room counts as one room);
6. room sizes are plausible (bedroom 6 to 25 sq m, bathroom 1.5 to 10, kitchen 3 to 20, living 10 to 60).
Rooms split into several rectangles are named `X`, `X (part)`, and are joined by `open` archways.
**Tested (automated):** the two implementations gave the same verdict on 300 of 300 real plans.
Note: the rules are strict. Only about a third of real plans pass all of them, so a failure means "look closer", not "wrong".

### 6.7 Add a part
Type or say "add a spring". Order of attempts:
1. **Built-in library** (whole-word match): spring, click button, clip, grip ring, cap, tip, ball, pin, block. Sizes and positions come from the model's bounding box.
2. If nothing matches, ask **`/api/part`** (Nemotron). The reply is a spec (`shape`, `size`, `pos`, `explode`) that is validated before use.
3. If neither works, say so plainly. Never invent a part.
Why library first: it is instant, free, and never wrong about common parts, and it saves the free tier's 40 requests a minute. **Found by testing:** keyword matching inside words ("flux capacitor" matched "cap"); fixed with whole-word matching.

### 6.8 Glasses view
Renders the scene twice, side by side, with a small camera offset, and goes fullscreen. This is the mode AR glasses in 3D display use. Leaving fullscreen (Esc) also leaves glasses mode. The on-screen readout hides in this mode. **Untested on real glasses.**

### 6.9 Voice
Browser speech recognition (Chrome, language `en-IN`). Commands: "add a ...", "explode", "assemble", "open walls", "walk inside", "next room", "marble floor" (and other floors), "glasses". **Untested with a real microphone**; the command handler is tested.
Added in session 2: "furnish" and "reset parts".

### 6.10 The hosted preview vs running locally
The page also runs as a hosted artifact, but that sandbox blocks outside network calls, downloads and some other features. So: hosted = good for looking and clicking the pen and flats; **local = the real thing** (AI calls, STL export, the MediaPipe model files, blueprint reading). Whether the MediaPipe model downloads inside the hosted preview is **untested**.


### 6.11 Grab and move one part (session 2)
- **Mouse:** with the model exploded, press on a highlighted part and drag; only that part moves. Dragging empty space still rotates the model.
- **Hand:** with the model fully exploded (at least 85 percent) and the fingertip on a part, pinch and hold for 250 ms. The explosion is frozen while you hold (otherwise the pinch would assemble the model before the grab starts). Moving your hand moves the part in the screen plane; opening your hand drops it.
- The movement is converted from screen space to the model's own space using the part's distance from the camera, so the part follows the hand at the right speed at any zoom or turn.
- Moves are stored as an offset per part, scaled by the explosion amount, so closing the model brings every part home and re-opening restores your arrangement. "Reset parts" (voice) clears the offsets.
- Not available in walk-inside mode.
- **Tested (automated):** mouse drag moved only the chosen part by the expected distance; a synthetic pinch grabbed, moved (about 90 px) and dropped a part. **Untested with a real hand.**

### 6.12 Furnished rooms and measurements (session 2)
- Each room shows its size in the parts list, for example `Living 5.0 × 4.0 m`.
- "Furnish rooms" places simple wireframe furniture by room type (bedroom: bed and wardrobe; living: sofa and TV unit; kitchen: counter; bathroom: tub and basin). Items move with their room and follow the open-walls setting.
- Placement logic: for each item, try the walls with the fewest openings first; find free stretches of wall (every opening plus 0.35 m clearance is blocked); put the item in the longest free stretch that fits; reject any spot that would block a door, window or archway zone (0.9 m deep) or overlap an earlier item. If nothing fits, the item is skipped rather than forced.
- `furnishProblems()` re-checks a furnished flat: inside the room, not blocking an opening, no overlaps.
- **Tested (automated):** the sample flat gets 8 pieces with no problems; 25 real converted plans got furnished with no problems.
- Limits: sizes are generic; no rotation or dragging of furniture yet; split rooms ("(part)") get none; windows are treated as clearance zones, which is cautious.

### 6.13 Opt-in session analytics (session 2)
- Off by default. A tick box ("Record this session, stays on this device") turns it on. Nothing is sent anywhere; it is kept in the page's memory.
- It records: seconds each room was hovered, seconds spent standing in each room during a tour, and counts of actions (walls, tour, glasses, flooring, furnish, add part, export, grab). "Show summary" lists the top items; "Download summary" saves a JSON file (works locally; inert on the hosted preview).
- Purpose: the first small step toward the data moat (5.7). Before using it with real buyers, decide what is collected, tell buyers, and get consent.
- **Tested (automated):** says "Nothing recorded" until opted in; then records looking time and actions.

### 6.14 Performance mode (session 2)
- A Quality menu: **High** (default), **Lite** (pixel ratio 0.75, edge lines hidden, hand tracking runs on every second frame), **Auto** (starts as High; if the frame rate stays under 22 for three seconds it switches to Lite and says so; it never switches back by itself).
- **Tested (automated):** Lite and High change the pixel ratio and the edge lines as described; Auto switches after simulated slow frame rates. **Untested:** real frame rates on the founder's laptop; whether Lite is enough; the every-second-frame tracking.
- Still not built: moving hand tracking into a web worker.


### 6.15 Product focus and the screen (session 3)
- The screen now leads with manufacturing: a "Manufacturing R&D" tag, floating buttons over the 3D view (Run demo, Assembly steps, Section, Realistic/Hologram, BOM), and the real-estate tools folded into a collapsed "Real estate tools (side product)" section. Session and quality settings are in their own collapsed section.
- Look: scanline glow and vignette over the view, and glowing emitter rings under the model that grow with it and pulse slowly (the "Tony Stark table" feel). Hover shows a floating callout with the part's name, material, size and mass.
- HUD controls sit inside the 3D stage, which captures the pointer for rotating; presses that start on the HUD or panels are ignored by the stage (found by testing, bug 26).

### 6.16 Demo pen, version 2 (session 3)
Nine parts with a believable click mechanism (details in `docs/RND_AND_3D_NOTES.md`). Hollow barrels, hooked clip, helical spring. Explode spacing is computed so gaps are even. Replaced the earlier seven solid placeholder shapes; the old definition is left in the code unused.

### 6.17 Bill of materials, units and callouts (session 3)
Type the real length of the longest side in millimetres and every size, volume, mass and cost follows. Per-part material menu (ten materials). Totals shown. CSV and JSON export. **Densities are handbook values; prices are assumptions and are labelled as such everywhere.** Details and assumptions in `docs/RND_AND_3D_NOTES.md`. **Tested (automated):** volume within 1 percent of a perfect cylinder; barrel size about 57 mm and a few grams of ABS; swapping spring steel for brass changes mass by exactly the density ratio; doubling the length multiplies mass by 8; CSV and JSON exports; callout text.

### 6.18 Realistic render and section cut (session 3)
Lit materials by material type; a clipping plane that follows the model's rotation (X, Y or Z, slider, flip); cut faces are not capped. **Tested (automated):** materials swap and edge lines hide; the cut changes thousands of pixels. **Not visually reviewed:** the section-cut screenshot was not examined (the viewing step was interrupted).

### 6.19 Assembly steps (session 3)
Plays the model going together part by part with a caption per step ("Step 3 of 9: drop in the spring"), with Back, Play/Pause, Next and Close. The order is a heuristic (inner parts first, then bottom to top), **not an engineering plan.** **Tested (automated):** one caption per step, ends fully assembled, Back and Close work.

### 6.20 Run demo (session 3)
One button runs a scripted tour with captions: the pen assembled, open-hand explode, point at a part, bill of materials, realistic render, section cut, assembly steps, add a part by words, hand-off, closing line. Any click on the button or Esc stops it; it always restores a clean state. Voice: "demo". **Tested (automated)** at 40 times speed.

---

## 7. Data and AI pipeline

### 7.1 Data source: ResPlan
- 17,000 residential floor plans as vector geometry (walls, doors, windows, rooms), with the data under CC BY 4.0 and the code under MIT. Repo: `m-agour/ResPlan` on GitHub (`ResPlan.zip` holds `ResPlan.pkl`).
- Also considered: CubiCasa5K (5,000 plans with annotations, about 5.5 GB on Zenodo; its licence was not confirmed, check before use) and others mentioned in the ResPlan paper (RPLAN about 80,000, MSD 5,372, LIFULL about 5 million). **Only unpickle `ResPlan.pkl` from the official repo.**

### 7.2 Conversion: `floorplan_pipeline.py convert`
Real plans -> the plan JSON of Part 8.3.
- **Scale.** Coordinates are in drawing units, not metres. Metres per unit comes from the stated net area, cross-checked against typical door width (0.85 m); if the two disagree by more than 25 percent the door-width scale wins. (About a third of plans had no stated area: 655 of the first 2,000, plus 211 more with an implausible value.)
- **Rooms.** Each room polygon becomes rectangles (a grid cover, up to 10 pieces; nearly-rectangular rooms use their bounding box). Rooms are expanded by half a wall and their edges snapped together (within 0.3 m) so neighbours share walls.
- **Doors and windows.** Each opening is matched to the room walls it sits on.
- **Open-plan links.** Where no wall is drawn between two touching rooms, an `open` archway is added; parts of one room are always linked.
- **Halls.** Floor space not labelled as any room (corridors) is recovered as `Hall` rooms.
- **Checks.** The Plan check rules decide which plans are "clean".

Results on all 17,000 plans (**Tested (automated)**):
| Outcome | Count |
|---|---|
| Pass every check ("clean") | 5,556 (32.7 percent) |
| Structurally valid (ignoring window and size rules) | 10,418 (61.3 percent) |
| Rejection reasons (a plan can have several) | no window 7,611; unreachable room 5,775; odd size 1,833; overlap 1,459; no entrance 241 |

Many "failures" are in the source data itself (for example a kitchen with no door drawn), which is why even directly converted real plans fail the strict rules about two times in three.

### 7.3 Two ways to read a plan image
**A. The trained CPU reader (`scan_model.py`)** - built, trained, tested.
1. A gradient-boosted classifier labels every pixel: background, living, kitchen, bedroom, bathroom, other room, wall, window, door.
2. A fixed vectoriser removes stray pixels, finds the footprint, scales to metres from the area **you type in**, builds rectangles, snaps walls, attaches doors and windows, and adds archways and halls.
- Trained here on 900 images in about 30 seconds on one CPU core; model file about 1.3 MB.
- **Test on 150 plans it never saw:** pixel accuracy about 93 percent (door 0.998, wall 0.995, window 0.914 intersection-over-union); right bedroom count **150 of 150**; room layout overlap with the truth about 0.67 (living, bedroom), 0.58 (kitchen), 0.48 (bathroom); passes every Plan check on **34 of 150** (23 percent, against about a third for plans converted directly from the data).
- **Limits:** it only understands the **ResPlan colour style**. It does not read photos, scans or other drawing styles, and it cannot deskew. The scale correction (1.085) was tuned on validation plans.
- Tuning history is in Part 10 (stray pixels, door smoothing, naming bug, scale bias).

**B. A vision-language model fine-tune (`train_lora.py`)** - written, **untested on a GPU**.
- Trains a small vision model (default Qwen2-VL-2B, 4-bit LoRA) on image-to-plan pairs, then reports valid-JSON rate and Plan-check pass rate before and after.
- Run it on a free Kaggle GPU or the founder's own CUDA GPU. Check the default model is still a good small choice before using.
- Real photos need more than clean renders: add phone-photo-style augmentation and real examples.

### 7.4 Training data: `floorplan_pipeline.py pairs`
Renders each clean plan as an image (with optional blur, noise, slight rotation) and writes `train.jsonl` / `val.jsonl` (image plus plan JSON). The prompt includes the flat's area. 60 sample pairs ship; the script makes thousands. Uses the official train/val/test split (no leakage).

### 7.5 AI model: NVIDIA Nemotron
- Researched (verify): **Nemotron 3 Ultra** (`nvidia/nemotron-3-ultra-550b-a55b`), released June 4, 2026; hosted free endpoint at `integrate.api.nvidia.com/v1` (OpenAI-compatible); about 40 requests a minute and about 1,000 credits on signup; the trial terms are for development, **not production**; weights under OpenMDW-1.1. Nemotron 3 Nano Omni is the multimodal (image in) sibling; its exact model id was not confirmed, so it is set by the `NEMOTRON_VISION_MODEL` variable.
- Fine-tuning a 550B model is not realistic here; the plan is **few-shot first**: show the model three real plans (matched by bedroom count), check its output with the Plan check, and log good results to `data/liked.jsonl` as future training data.

### 7.6 Free compute (Researched, verify)
Kaggle: about 30 GPU hours a week, sessions up to 12 hours, one P100 or two T4s, no card (phone verification); the quota can shrink in busy weeks. Colab free: a T4, but limits are unpublished. SageMaker Studio Lab is closed to new users. Hugging Face ZeroGPU gives only minutes a day (demos). NVIDIA's free credits are for calling models, not training.

---

## 8. Reference

### 8.1 Files
| File | What it is |
|---|---|
| `holo-studio-dashboard.html` | The whole front end |
| `server.py` | Local server and API (standard library only) |
| `floorplan_pipeline.py` | Converts ResPlan, checks plans, builds training pairs |
| `scan_model.py` | Trains and runs the CPU plan-image reader |
| `scan_model.joblib` | The trained reader (about 1.3 MB) |
| `train_lora.py` | Vision-model fine-tune (needs a CUDA GPU; untested) |
| `run_local.py` | One command to build everything on the founder's own device |
| `examples/` | 15 real plans shown to the model (`b<bedrooms>_<id>.json`) |
| `plans/clean/` | The 5,556 plans that pass every check; `plans/report.json` has the statistics |
| `pairs/` | 60 sample image-to-plan training pairs |
| `tests/run_e2e.py`, `tests/launch_test.py` | The end-to-end test suite and its fake-model server |
| `docs/screenshots/` | Pictures from the test runs |
| `README.md` | This file |

### 8.2 Run it
```
python run_local.py --install     # first time: downloads data, trains the reader, reports your GPU
python server.py                  # then open http://localhost:8000
# optional, for text -> flat and AI parts:
set NVIDIA_API_KEY=nvapi-...      # Windows;  export NVIDIA_API_KEY=... on Mac/Linux
```
Blueprint photo to flat: type the flat's area in sq m, then choose the image. With no `NEMOTRON_VISION_MODEL` set it uses the trained reader.
Tests: `pip install playwright trimesh`, `playwright install chromium`, `python tests/run_e2e.py`.

### 8.3 Plan JSON
```json
{ "name": "Sample 2BHK flat",
  "rooms": [
    { "name": "Living", "x": 0, "z": 0, "w": 5, "d": 4,
      "openings": [ {"side": "N", "at": 1.5, "w": 2, "type": "window"},
                    {"side": "W", "at": 1.5, "w": 1, "type": "door"} ] } ] }
```
Metres. `x,z` is the top-left corner, `w` runs along x, `d` along z. Sides: N smallest z, S largest z, W smallest x, E largest x. `at` is the distance in metres from the wall's start (N/S walls from the left, W/E walls from the top). `type` is `door`, `window` or `open`.

### 8.4 Part spec JSON (add a part)
`{ "name", "shape": cylinder|box|sphere|cone|torus|helix, "size": [...], "pos": [x,y,z], "explode": [dx,dy,dz] }`. Sizes: cylinder `[rTop, rBottom, height]`; box `[w, h, d]`; sphere `[r]`; cone `[baseR, height]`; torus `[ringR, tubeR]`; helix `[radius, height, turns, wireR]`.

### 8.5 Server API
All POST with JSON. `/api/plan {prompt}`; `/api/part {prompt, box, parts}`; `/api/blueprint {image (data URL), area}`; `/api/save {prompt, plan}`. Errors return `{error}` with status 500 and a plain message (for example a missing key).

---

## 9. Decisions (and why)

| Decision | Reason |
|---|---|
| Wireframe hologram rendering | Looks like the film, and is light on a weak laptop |
| One HTML file for the front end | Simple to share, host and edit |
| Rooms as rectangles in the plan format | Easy for an AI to produce and for people to check; real rooms are approximated (known loss) |
| Don't build glasses optics | Hard hardware; big companies win on cost; buy modules instead |
| Software and data before hardware | The founder's margins and moat both depend on it |
| Few-shot Nemotron before any fine-tune | Free, immediate, measurable |
| Built-in part library goes before the AI | Instant, free, reliable for common parts |
| Strict Plan check, shown on screen | Catches AI mistakes; a flag means "look", not "wrong" |
| CPU-trained reader plus a separate GPU route | The founder cannot buy a GPU; the CPU reader gives something real now |
| Area typed by the user for blueprints | A picture has no scale; the area fixes it |
| Keep tests as a runnable suite | So every future change can be checked in minutes |
| README append-only | The founder wants all the thinking preserved |
| Manufacturing R&D is the main product (session 3) | The founder said so; real estate becomes a side product |
| Bill of materials uses assumed prices, shown as assumptions | A wrong-looking precise cost would hurt credibility; mass is physics, cost is not |
| HUD controls ignored by the stage's pointer capture | Otherwise buttons inside the view cannot be clicked |
| Repository folder prepared locally with a commit | No GitHub login or repository identity was available here |

---

## 10. Bugs found and lessons (kept as a record)

1. **Said tools were unavailable when they were not.** Corrected the same turn by building. Lesson: check before claiming.
2. **A vacuous test line** ("examples present ... or True") was written once; it was spotted, not counted, and dropped. Lesson: a test that cannot fail is not a test.
3. **Wrong floor area in plan metadata** for plans whose stated area was missing or bad (it even gave 0). Training prompts would have said "6 sq m" for a big flat. Fixed by using the derived scale. Found when the reader's evaluation crashed.
4. **Plans with missing or implausible area** (about a third; 655 of the first 2,000 had none and 211 more were implausible) needed the door-width fallback scale.
5. **L-shaped rooms** split into parts that nothing connected; fixed with `open` archways and part linking.
6. **Unlabelled corridors** left doors leading nowhere; fixed by recovering them as `Hall` rooms.
7. **Size checks looked at only the first piece of a split room**; fixed by summing the room's pieces.
8. **Naming bug in the reader:** a tiny sliver took the room's real name and was then discarded, leaving only "(part)" pieces and making the bedroom count look 0 of 120. Fixed by filtering small pieces before naming.
9. **Stray misclassified pixels** stretched the footprint and shifted the whole layout by up to a metre; fixed by cleaning specks and keeping the largest region. Overlap with the truth jumped from about 0.47 to 0.67.
10. **Smoothing erased doors** (2 to 3 pixels wide); removing it and sampling more door pixels took door overlap from 0.57 to 0.998.
11. **Scale bias:** the reader's footprint included the outer walls, so scale came out about 9 percent low; corrected with a measured factor. Tuning on the validation set means the headline numbers come from the separate test set.
12. **3D crash** on rooms whose walls were all open archways (nothing to merge); fixed. Found by running the geometry code on 3,500 real rooms with the real three.js library.
13. **Keyword matching inside words** ("flux capacitor" -> "cap"); fixed with whole-word matching.
14. **Camera did not fit the model:** exploded pen cut off at the top, glasses view cropped each eye, big flats touched the edges, the grid cut through tilted flats. Fixed with auto-fit and a grid that follows the model's tilted height. Found only by looking at real screenshots.
15. **Glasses mode had no exit:** fullscreen hid the buttons, and Esc left glasses mode on. Fixed: leaving fullscreen leaves glasses mode.
16. **Status line overwritten every frame** once the camera was on, hiding every other message. Fixed: only update on a tracking state change. Found by the end-to-end suite.
17. **Walk-inside started facing a wall;** now faces the room's long axis.
18. **Phone layout** crammed all tools into a tiny scrolling strip; now a Tools drawer.
19. **"0k triangles"** label for small models; now shows the real count.
20. **Part library tried the AI first**, wasting free requests; now library first.
21. **Shell quirks in the build sandbox** (brace expansion not available in one shell; background servers are killed when a command returns). Tests now start their own server inside the same command.

22. **(Session 2) A new function named `stat` clashed with the existing `stat` variable (the status line element), which broke the whole page.** Caught immediately by a JavaScript syntax check before any test ran. Renamed to `addStat`. Lesson: run the syntax check after every large edit.
23. **(Session 2) The pinch gesture had two meanings.** Pinch already meant "assemble", and a pinch on a part now means "grab". Without care, the assemble motion would have fired before the grab could start. Fixed by freezing the explosion while a pinch is held on a part, and documented in the 6.4 correction.
24. **(Session 2) A test failed because it read the page too soon**, not because of a bug (loading a plan then furnishing it took longer than the fixed 200 ms wait). Fixed by waiting for the page state instead of a fixed time. Lesson: confirm whether a failure is the product or the test before changing the product.
25. **(Session 2) Tests were affected by the model's slow idle spin**, which moved parts between two screen measurements. The tests now ask the browser for reduced motion, which also switches the spin off for real users who prefer that.
26. **(Session 3) HUD buttons did not respond to clicks.** The buttons live inside the 3D view, which captures the pointer on press to rotate the model, so the click never completed (and typing in the bill-of-materials panel would have rotated the model). Fixed: the view ignores presses that start on the HUD or panels. Found by the suite, not by looking.
27. **(Session 3) Tests clicked controls inside collapsed sections** (real estate, session and quality), so they timed out. A test problem, not a product bug; the tests now open the sections first. Lesson: a timeout can mean "hidden", not "broken".
28. **(Session 3) The assembly test ran the animation 40 times too fast and skipped step captions.** Test problem; now 4 times speed. At normal speed each step lasts 1.3 seconds.
29. **(Session 3) Load-order hazard avoided:** the first animation frame runs before the new tools are defined, which would have crashed on constants not yet created. A "ready" flag guards the early calls. Recorded so future edits keep the order.
30. **(Session 3) Known cosmetic issue, not fixed:** the hover callout can draw over the bill-of-materials panel when both are open (seen in a screenshot).

---

## 11. Tests

**Automated end-to-end suite (`tests/run_e2e.py`): 31 of 31 checks pass** (headless Chromium with software WebGL, a fake camera, the real server with a fake NVIDIA model). It covers: clean page load; pen draws; slider explode and camera fit; hover highlight; open-hand and pinch gestures (synthetic landmarks); hand-sideways turns the model; add-part from library, from AI and by voice command; whole-word matching; sample flat and its Plan check; open walls; flooring; walk-inside and moving rooms; glasses on and exit; loading 3 STL files, a GLB and an OBJ; loading 25 real converted plans; STL export validity; camera plus MediaPipe model start; Generate with AI and Save as good example; blueprint image through the trained reader; no page errors; phone layout and Tools drawer.

Other checks run during the build:
- Server endpoints against a fake NVIDIA model: plan retry after invalid output, key sent, examples chosen by bedroom count, save and reject-invalid, blueprint routes, clear errors when a key or model is missing, part retry and validation.
- Dashboard JavaScript syntax; the room-geometry code with the real three.js library on 3,500 real rooms (0 failures after the fix).
- JavaScript versus Python Plan check: identical verdicts on 300 of 300 plans.
- Converter on all 17,000 plans; the reader on 150 unseen plans (Part 7.3).
- `run_local.py` end to end at small sizes on a CPU-only machine.

**Not tested (be careful):** a real human hand and webcam; the founder's laptop and any Windows run; real speech recognition; real Nemotron answers; real GrabCAD files; real phone photos of plans; real AR glasses; `train_lora.py` on a GPU; the hosted preview's handling of the MediaPipe model download; how added parts sit on a real loaded model (placement was tested on the pen).


**Session 2 update:** the end-to-end suite grew to **45 checks, all passing**. New checks cover: pointing at and dragging one exploded part with the mouse (only that part moves, about the right distance); "reset parts"; pinching on a part to grab, move and drop it (synthetic hand); pinch away from parts still assembles; room measurements in the list; Furnish on the sample flat (8 pieces, no problems); Remove furniture; furnishing 25 real converted plans with no blocked doors, leaving rooms, or overlaps; session summary empty until opt-in, then recording looking time and actions; Lite, High and Auto quality. The JavaScript syntax check is run before the suite.
Still **not tested**: everything listed under "Not tested" above, plus real-hand grabbing, real frame rates, and whether the furniture sizes feel right to buyers.


**Session 3 update:** the end-to-end suite is now **62 checks, all passing.** New checks cover the 9-part pen, bill of materials (rows, sizes, mass, material swap, size scaling, CSV, JSON), callout, realistic mode, section cut, assembly steps, and the scripted demo. Plus the earlier checks updated for the new pen. **Not tested:** a real hand and webcam, the founder's laptop, real CAD from a client, real speech, real Nemotron answers, and visual review of the section cut.

---

## 12. Changelog (append only)

- **2026-12 (session 1):** Concept discussion; browser pen demo; dashboard (parts list, readout, loaders, export); flat mode, Plan check, walk-inside, flooring, open walls; glasses view; voice; text-to-flat via Nemotron; add-a-part; ResPlan pipeline; CPU-trained plan reader; vision fine-tune script; one-command local build; end-to-end test suite; camera auto-fit, mobile drawer and other fixes found by testing; this README.
- **2026-12 (session 2):** Grab and move a single part (mouse and pinch); furnished rooms and room measurements; opt-in session analytics with summary and download; Lite/High/Auto quality; voice "furnish" and "reset parts"; test suite grown to 45 checks; README updated (this entry, 6.11 to 6.14, bugs 22 to 25, correction under 6.4).
- **2026-12-22 (session 3):** Product focus corrected (manufacturing R&D main, real estate side). Pen v2 with mechanism; bill of materials with real units; realistic render; section cut; assembly steps; hover callouts; scripted client demo; holographic emitter and scanline look; real-estate tools collapsed; stage no longer swallows HUD clicks; suite at 62 checks; repo folder prepared with docs (conversation log, priorities, R&D and 3D notes).

---

## 13. Session log (append a new entry each session)

### Session 1 (December 2026)
**Goal:** go from idea to a tested working base.
**Done:** everything in Part 12, plus the bug record in Part 10 and the tests in Part 11.
**Key results:** 31 of 31 end-to-end checks; 5,556 clean plans from 17,000; a CPU-trained reader that gets bedroom counts right on all 150 unseen plans.
**Left open:** see Parts 14 and 15.
**Next best step:** run `run_local.py` and `tests/run_e2e.py` on the founder's laptop, try a real hand, and try one real GrabCAD pen.


### Session 2 (December 2026)
**Goal:** "build the next parts": take the high-priority items from the backlog.
**Done:** the four items in the changelog. Chosen because they were high priority, buildable without new hardware, and testable here.
**Key results:** 45 of 45 end-to-end checks; a serious page-breaking name clash caught by the syntax check within a minute of being introduced.
**Not done (and why):** moving hand tracking into a web worker (the current MediaPipe Hands library needs the page's elements, and the worker-friendly newer library needs a model file that could not be downloaded here to test); non-rectangular rooms (large change, next candidate); the Nemotron baseline and vision fine-tune (need an API key and a GPU).
**Next best step:** unchanged from session 1 (run on the founder's laptop with a real hand), then non-rectangular rooms and a real builder demo.


### Session 3 (December 22, 2026)
**Goal:** make the build impressive for manufacturing R&D clients; prepare everything for GitHub.
**Done:** see Parts 6.15 to 6.20 and the changelog.
**Key results:** 62 of 62 checks; one important bug (HUD clicks) caught by the suite; the pen now shows a real mechanism.
**GitHub:** the founder asked to upload everything to a repository named holo-studio and follow its README. The assistant had no GitHub login here and could not tell which repository was meant (many public repositories share the name), so it prepared `holo-studio-repo/` with a commit and `push_to_github.sh`, and asked for the repository URL. **Instructions inside that repository's README were not read or followed yet.**
**Next best step:** unchanged (laptop and a real hand), then the measure tool, part inspector with what-if scaling and variant comparison.

---

## 14. Ideas and future features (append; mark what gets built)

Priority is a rough guess: **H**igh, **M**edium, **L**ow.

**Gestures and display**
- H: Move hand tracking into a web worker (the original lag problem); measure frames per second on the founder's laptop.
- H: Pinch-and-drag a single part (not just explode everything); two-hand scale and rotate.
- M: Calibrate openness per user; a gesture to switch tools; dwell-to-select with the fingertip pointer.
- M: Real hologram feel: soft glow, depth cues, optional passthrough on AR glasses.
- L: Gaze or head-tracking control for hands-free use.

**Manufacturing track**
- H: Test with several real GrabCAD pens and mechanisms; clean multi-part loading; label parts from file names.
- H: Better placement for added parts (use the nearest surfaces and parts, not only the bounding box); more shapes; let the AI return several parts.
- M: Engineering-drawing to 3D (extrude orthographic views); STEP import; tolerances and units (millimetres, not scene units).
- M: Viability handoff: export STEP and STL with units, bill of parts, and a ready-made prompt for external simulation or costing tools.
- L: Assembly checks (do parts collide or fit) inside the tool.

**Real-estate track**
- H: A real builder demo: one flat from one real brochure plan, shown to two or three Ahmedabad sales teams; record what they react to.
- H: Non-rectangular rooms (polygon rooms, curved walls, angled walls) so converted real plans look right.
- H: Furniture library; materials and colour swaps; wall paint; lighting and time of day; measurements on screen.
- M: Multi-floor flats and towers; balconies; view from the window; sun direction for the flat's real orientation.
- M: Buyer analytics for the moat: what they open, where they stand, how long they stay (privacy and consent first).
- M: Gujarati and Hindi voice commands.
- M: Share a link or a short video of a buyer's customised flat.
- L: Real scans (phone LiDAR or photogrammetry) as input; BIM/IFC import.

**AI and data**
- H: Measure the Nemotron few-shot baseline on the validation plans (valid-JSON rate and Plan-check pass rate) before deciding whether any fine-tuning is needed.
- H: Run `train_lora.py` on a free Kaggle GPU; compare before and after; try a better small vision model if one exists.
- H: Teach the reader other drawing styles: recolour and restyle the training renders (different palettes, line weights, hand-drawn look), then add real phone photos.
- M: Deskew and perspective correction for photographed plans; read printed room labels and dimensions (text recognition) to set scale automatically.
- M: Pull more datasets (CubiCasa5K and others) after checking licences; merge styles.
- M: Learn size priors from the data instead of hand-set limits in the Plan check.
- M: Text-to-3D for single objects with clean separate parts (the gap noted in 5.5).
- L: A learned part-placement model trained on real assemblies.

**Business**
- H: Pilot plan: ten builders, simple pricing, a three-minute demo script.
- M: Decide the moat bet (sales-office data and the plan library) and write what is collected and why.
- M: Production path for the AI (the free tier's terms are for development): paid endpoint or self-hosting.
- M: Cheap hardware add-on that locks in installs (a small sensor or controller), after software traction.
- L: Glasses edition using bought display modules; phone as the compute puck.

**Engineering**
- M: Installer or Electron wrapper; offline mode; a PWA for tablets in sales offices.
- M: Run the end-to-end suite in GitHub Actions on every change (the founder already uses GitHub Actions).
- M: Accessibility (keyboard-only control, captions for voice), and motion-sensitivity options.
- L: Telemetry-free by default; an explicit opt-in for analytics.


**Status updates (session 2; items above are kept as written)**
- Built: pinch-and-drag a single part; furniture and measurements; opt-in sales-office analytics (first step of the data moat); performance modes for a weak laptop.
- Not built yet: web-worker hand tracking; two-hand scale and rotate; polygon (non-rectangular) rooms.

**New ideas from session 2**
- H: Drag, rotate and swap individual furniture pieces; a catalogue with real sizes and styles; furniture that suits Indian flats (for example a pooja corner, a dining set sized for a family, a wardrobe along the passage).
- M: A QR code in the sales office so a buyer can continue the same flat on their phone at home.
- M: Builder branding on the screen (logo, colours, project name).
- M: Heat summary across many sessions (which rooms buyers linger in) once consent and storage are decided.
- M: "Compare two layouts" side by side using the glasses split view.
- L: Auto-suggest furniture layouts that keep a clear walking path from the entrance.


**Status updates (session 3; items above are kept as written)**
- Built: realistic render; section cut; assembly animation; demo mode; bill of materials; callouts.
- Still not built: measure tool; part inspector (notes and what-if scale); A/B variants; prototype (printer) checks; STEP import.

**New ideas from session 3 (manufacturing first)**
- H: Measure tool (two clicks, distance in mm) and a dimension overlay for the selected part.
- H: Part inspector: click to pin, add notes (saved in the JSON export), scale a part to see mass and cost change live, hide or isolate parts.
- H: Variants: save the current design as A, change it, compare mass and cost with B.
- M: Prototype checks using real millimetres: fits a 220 x 220 x 250 mm printer; features thinner than about 1 mm flagged.
- M: Tolerance and fit hints once STEP gives true wall thickness and holes.
- M: Part families and supplier catalogue (screws, springs) with real part numbers.
- M: Client-branded demo mode and a recorded video export of the demo.
- L: Collaborative review: two people look at the same model; comments pinned to parts.

---

## 15. Open questions (append answers under each, do not delete the question)

1. What GPU (if any) does the founder's laptop have, and how much memory? (Decides whether `train_lora.py` can run locally.)
2. Which builder in Ahmedabad could take a first demo, and which brochure plan should be the demo flat?
3. Is the moat bet (sales-office data and plan library) accepted, or does the founder still want a hardware moat?
4. Where did "Rattle" (a language said to be from Anthropic) come from? Not verified.
5. Is the CubiCasa5K licence suitable for the intended use? Not yet checked.
6. Which vision-capable Nemotron model id should be used for `NEMOTRON_VISION_MODEL`? Not confirmed.
7. What is the target price for a pilot, and who pays for hardware?

8. (Session 2) What should the session analytics record, who sees it, and how are buyers told? Needs an answer before any real pilot.
9. (Session 2) Which furniture and room conventions matter most to Ahmedabad buyers, so the furnishing feels right in a demo?
10. (Session 3) Which GitHub repository is "holo-studio" (owner and URL)? Is it private? It must not be public if it will hold personal details from the conversation.
11. (Session 3) What does that repository's README ask for? Not yet read, because the repository could not be identified.
12. (Session 3) Which product will the first manufacturing client bring, and in what file format (STL per part, GLB, STEP)?

---

## 16. Licences and attributions

- **ResPlan** (Abouagour and Garyfallidis): data under CC BY 4.0 (attribution required), code under MIT. https://github.com/m-agour/ResPlan
- **GrabCAD "Retractable pen (click pen)" by C. Yamahata** (Pentel EnerGel replica): CC BY-NC (non-commercial). Fine for private testing, not for selling or pitching commercially. Use your own or properly licensed parts for the product.
- **NVIDIA API trial terms:** the free tier is for development and prototyping, not production. Check the current terms.
- **Libraries:** three.js (MIT), MediaPipe (Apache 2.0), scikit-learn (BSD), shapely, matplotlib, Pillow. Loaded from CDNs by the page.

---

## 17. Glossary

- **Exploded view:** all parts of an object moved apart along their axes so you can see each one.
- **Hallucination:** an AI stating something false with confidence.
- **Plan check:** the rule set that tests a flat plan for mistakes.
- **Birdbath optics:** a small bright display plus a curved half-mirror that reflects the picture into your eye; used by Xreal and Viture glasses.
- **Waveguide:** a thin glass lens that carries a projected picture to your eye; used by Ray-Ban Meta Display and Meta Orion.
- **LoRA / QLoRA:** a cheap way to fine-tune a large model by training small add-on weights (on a 4-bit compressed model for QLoRA).
- **Few-shot:** showing an AI a few examples in the prompt instead of training it.
- **RPM:** requests per minute.
- **Open-plan archway (`open`):** an opening with no door and no wall, used where rooms flow into each other.
- **Moat:** what protects a business from being copied.
- **Jugaad:** a quick, low-cost improvised solution (the founder's word for getting hardware cheaply).