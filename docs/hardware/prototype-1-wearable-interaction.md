# Prototype 1 — Wearable Interaction and Activation Hardware

Status: **Proposed first-build specification**. This is a low-cost prototype plan, not a purchase order. Prajwal owns final hardware and spending decisions.

## Product intent

Prototype 1 should feel like a natural, wearable Holo Studio interaction system without turning the first build into a hardware-manufacturing project. The user wears a button-front shirt. A small camera and a separate activation control clip onto the shirt/collar area. The camera faces the display and captures the hand-interaction region. The laptop remains the processor, software base and initial display.

The physical double-click is intentional: preserve the Iron Man / Infinity War nanotech activation feeling. Do not remove the tactile activation concept merely to save a small amount. Keep the physical module visually minimalist; cinematic impact should come primarily from software animation, sound and feedback.

## Prototype 1 hardware

| Part | First-build choice | Notes |
| --- | --- | --- |
| Processor and display | Existing laptop | Runs the browser workspace, hand tracking, 3D renderer and local services. No new computer purchase. |
| Gesture camera | Existing or inexpensive 1080p USB camera | Clip to shirt/collar or a small shirt-mounted bracket; point toward the display and angle only as much as needed to keep the hands visible. |
| Camera mount | Simple clip / lightweight mount | Avoid a heavy action camera or harness initially. Camera placement must be tested with the user's actual posture and display distance. |
| Activation control | Small momentary push button in a minimalist clip-on enclosure | Mount on the shirt button placket or collar, reachable for a deliberate double-click. Keep it separate from the camera initially so each can be repositioned independently. |
| Button electronics | Cheapest reliable USB-HID-capable microcontroller or a ready-made USB button | Prefer wired USB; no Bluetooth, battery or wireless radio in Prototype 1. Candidate boards include low-cost USB-capable microcontroller clones. Select only after checking local availability and compatibility. |
| Enclosure | Optional 3D-printed PLA/PETG shell | Small rounded rectangle or circular face, recessed tactile button, clip on rear. No custom PCB or decorative lighting required. |
| Audio input | Laptop's built-in microphone initially; earpiece mic can be tested later | Keep input device configurable. |
| Audio output | Laptop speakers initially; optional wired/Bluetooth earpiece later | Audio output must be selectable independently from microphone input. |

Do not buy a projector, depth camera, dedicated GPU, battery, custom PCB, or premium wearable electronics for this prototype.

## Physical layout

- Wear a button-front shirt.
- Clip the camera and activation control to the shirt/collar area, preferably as two independent pieces during testing.
- Camera must face the display and capture the intended low-hand interaction zone. Do not assume chest placement automatically gives a usable view: validate framing, occlusion, lighting and hand visibility before finalizing the mount.
- Activation control should be reachable with a natural double-tap without obstructing the camera.
- Use a short, strain-relieved USB cable routed discreetly to the laptop. Avoid a cable that pulls on the shirt or button.
- The clip must not damage fabric, create a sharp pressure point, or be heavy enough to pull the shirt.

## Activation interaction

### User-facing sequence

1. Launch Holo Studio manually for the first prototype. The app starts in **Standby**; gesture commands are not active.
2. Double-click the physical chest module.
3. Holo Studio acknowledges the input with a short activation animation and optional sound.
4. The camera stream and full hand-tracking pipeline start (or become active).
5. The system checks camera availability and hand-tracking readiness, then enters **Online**.
6. Display a clear 'HOLO STUDIO ONLINE' status. Optional audio line: 'Systems online'.
7. A deliberate second double-click enters **Standby** and stops gesture command execution. Camera capture should stop when practical.

Important: the first hardware iteration does not need to launch the operating system or browser from a fully powered-off state. It activates an already-open Holo Studio session. Automatic application launch is a later enhancement.

### Button event protocol

- Use a momentary normally-open push button.
- Prefer USB-HID keyboard emulation for the simplest browser prototype, mapping a distinctive key combination to the activation command. A serial protocol can be considered if the app's runtime and browser permissions support it cleanly.
- The app must debounce electrical bounce and detect a double-click using a configurable interval (initial target: 250–450 ms between clicks).
- A single click must not activate the system accidentally.
- Ignore activation events while a transition is already in progress.
- Provide an on-screen keyboard shortcut as a fallback and for development.
- Do not bind the button to operating-system power or shutdown functions.

### State machine

| State | Meaning | Allowed transition |
| --- | --- | --- |
| Standby | App open; gesture commands inactive; camera off where supported | Valid double-click → Initializing |
| Initializing | Camera and tracking pipeline starting | Ready → Calibrating; error → Error |
| Calibrating | Check camera frame, lighting and hand visibility | Valid tracking → Online; timeout/failure → Standby or Error |
| Online | Gesture commands enabled; visual/audio feedback available | Valid double-click → Standby |
| Error | Camera unavailable or tracking failed; no gesture commands accepted | User retry → Initializing |

The UI must always show the current state. A camera or tracking failure must never be presented as Online.

## Camera and gesture constraints

- The camera is a gesture sensor, not a screen-facing webcam for video calls.
- The view must include both hands across the intended operating zone while the user looks at the display.
- Test both seated and standing posture only if both are intended for the prototype; otherwise optimize for the first chosen posture.
- Track hand visibility and confidence. If hands are occluded or leave the frame, pause gesture commands rather than issuing guessed commands.
- Camera movement caused by breathing, turning or shifting posture may change the coordinate frame. Start with a stable clip and recalibration; add visual stabilization or reference tracking only if tests show it is needed.
- Preserve mouse and keyboard controls as fallbacks.

## Audio behavior

- First build: laptop microphone and speakers; zero additional audio hardware required.
- Later: test an earpiece with integrated microphone. Input and output device selection must be independent.
- Do not make voice activation a dependency for starting the system.
- Voice responses should not block visual interaction. Provide mute/volume controls and a visible microphone status.

## Minimal activation-module industrial design

- Form: compact rounded rectangle or circular face; choose whichever is easiest to print and clip.
- Finish: plain matte black or neutral PLA; no premium finish required.
- Front: one recessed tactile button, large enough to find by touch.
- Optional: one small status LED only if the chosen controller supports it without complicating the build.
- Rear: simple spring clip or clip geometry that grips shirt fabric without sharp edges.
- Internals: button and controller should remain replaceable; avoid glue-sealing the electronics.
- Branding and decorative nanotech effects are deferred. The activation animation and sound deliver the cinematic feeling at near-zero hardware cost.

## Build order

1. Test the camera by clipping it temporarily to the shirt and recording the user's normal hand interaction in front of the display.
2. Confirm the hands remain visible through the complete interaction zone. Adjust camera angle and placement before designing a permanent mount.
3. Implement the Holo Studio activation state machine with keyboard shortcut first; test Standby, Initializing, Calibrating, Online and Error states.
4. Prototype the physical button with a USB-HID controller or inexpensive ready-made USB button.
5. Connect the button event to the same activation command used by the keyboard shortcut.
6. Add a short visual activation sequence and optional audio acknowledgement.
7. Only after the interaction works, design and 3D-print the small clip-on enclosure.

## Acceptance tests

- A double-click activates the app reliably in at least 19 of 20 deliberate trials.
- A single click does not activate the system in 20 trials.
- Button bounce or a held button does not create repeated activation.
- A second double-click returns the app to Standby.
- Camera failure or missing tracking permission produces a visible error and never a false Online state.
- Hands remain visible in the chosen interaction zone for at least 19 of 20 representative movements.
- When hands are not confidently tracked, no 3D command is issued.
- Keyboard fallback performs the same state transition as the physical button.
- The button and camera can be repositioned independently without code changes.
- The complete first-build setup works without a battery, Bluetooth link, projector or additional computer.

## Explicitly deferred

- Wireless button and battery-powered module.
- ESP32/Bluetooth implementation unless USB proves impractical.
- Decorative LED ring, vibration motor, custom PCB or premium enclosure.
- Automatic OS/browser launch from a cold start.
- Depth camera, multi-camera tracking or optical holographic display.
- Simulated physical armour deployment. A software animation/sound effect is in scope; mechanical wearable armour is not.

## Next implementation tasks

1. **Completed scaffold:** Added a reusable double-press detector with timing/debounce tests and a browser activation demo. The demo supports double-clicking its test control or pressing Ctrl + Alt + Shift + H twice.
2. Add a visible initializing/calibrating/online/error indicator only when real camera and tracking integration exists; the current demo deliberately does not claim live tracking is online.
3. Add the USB-HID input adapter and verify the selected controller emits the expected shortcut.
4. Add a brief, skippable activation animation and optional sound cue; respect mute settings.
5. Add a camera-framing test screen showing hand visibility and confidence before enabling Online.
6. Document exact wiring and enclosure dimensions only after a specific USB controller and physical button are selected.

## Decision log

- **Approved direction from Prajwal, 2026-12-24:** Minimalist clip-on physical activation control; double-click should evoke Iron Man / Infinity War nanotech activation. Keep it low-cost.
- **Approved direction from Prajwal, 2026-12-24:** Use a button-front shirt; clip the camera and activation control to the shirt/collar area.
- **Approved direction from Prajwal, 2026-12-24:** Laptop remains processor and initial display. Laptop microphone/speakers are acceptable initially; earpiece microphone and output may be tested later.
- **Engineering recommendation:** Wired USB button, no battery or Bluetooth for Prototype 1. Keep camera and activation button separate and independently adjustable.


## Software integration update — 2026-12-24

- The app must be launched manually and starts in Standby. The activation panel accepts a screen double-click test or a USB-HID keyboard chord: **Ctrl + Alt + Shift + H twice**, with a 80–450 ms inter-press window. A single press is ignored.
- A wired USB button controller should emit the same key chord twice. Exact controller wiring and enclosure dimensions remain pending selection of a physical USB-HID board/button.
- The camera source can be selected in the app after browser camera permission is granted. The camera is no longer forced to selfie-facing mode, which is important for an external shirt-mounted camera. The tracker supports one-hand commands and optional two-hand scaling; disable two-hand mode if the laptop cannot sustain the extra load.
- The app can test microphone input level locally and speak a short status through the operating system's default output device. The meter does not record or transcribe audio. Local speech-to-text is not yet implemented.
- The app's current local AI prompt panel calls the loopback Ollama service and previews a concept before user acceptance. It is limited to the current frustum-based parametric part schema.
- The R&D viewport can import a local GLB/glTF/OBJ/STL file and export a draft mesh BOM CSV. Imported source files remain session-only in this integration and are not included in canonical scene JSON export.

 
## Live camera framing preview

The integrated R&D activation panel now shows a compact live preview using the same stream opened by MediaPipe. It is visible only while tracking is active and is removed on standby. Use it to check whether the shirt/collar camera sees the full intended hand zone. This does not replace physical framing/comfort tests.

 
## Two-hand gesture mode

The software can optionally track two hands. The user selects a part, pinches with both hands and moves them apart/together to scale the part; releasing both hands commits the scale. The setting can be disabled before activation if the target laptop cannot sustain the extra tracking load. Both hands must remain in the camera frame.
