# Gesture Interaction Specification

**Date:** 22 December 2026  
**Status:** Proposed interaction contract; live tracking is not verified as integrated into the React app.  
**Design intent:** Small, low-hand gestures near chest level. Camera-free mouse/keyboard control must always remain available.

## 1. Principles

- Gesture control is an optional input adapter, not the foundation of the app.
- Avoid prolonged raised arms, large sweeping motions and repeated forceful movements.
- No gesture should trigger a destructive or hard-to-reverse operation without clear feedback and, where appropriate, confirmation.
- Camera access is opt-in, visibly active and easy to stop.
- Process frames locally by default; do not record or transmit camera frames by default.
- Tracking loss must never cause the app to continue executing stale commands.

## 2. Proposed initial gesture vocabulary

Keep the first vocabulary deliberately small:

| Intent | Proposed gesture | Action |
|---|---|---|
| Point / hover | Index finger extended; other fingers relaxed | Move a reticle; highlight candidate object |
| Select | Brief pinch or explicit dwell while pointing | Select highlighted object |
| Grab / manipulate | Pinch held after selection | Enter manipulation mode; translate only on a stable axis initially |
| Release | Open pinch | Commit a previewed transform as an undoable command |
| Explode / assemble | Dedicated two-hand spread/close only if reliable, otherwise a gesture plus on-screen confirmation | Toggle exploded inspection view |
| Cancel | Open hand / escape key | Cancel current uncommitted manipulation |
| Stop tracking | UI button or keyboard shortcut | Disable camera processing immediately |

Exact gesture definitions must be calibrated against MediaPipe landmarks and tested for false positives before implementation. A gesture name is not evidence that it is reliable.

## 3. State machine

States:
- `DISABLED`: camera not active.
- `REQUESTING_PERMISSION`: browser permission requested.
- `CALIBRATING`: camera active; establish hand position and neutral pose.
- `IDLE`: tracking active, no action candidate.
- `HOVER`: candidate object under reticle.
- `SELECT_CANDIDATE`: select gesture detected but debounce interval not complete.
- `SELECTED`: object selected.
- `MANIPULATING_PREVIEW`: preview-only transform in progress.
- `TRACKING_LOST`: no sufficiently reliable hand landmarks.
- `PAUSED`: tab hidden or user paused.
- `ERROR`: camera or model error; user can retry or use non-camera controls.

Transitions must be explicit and logged for debugging without storing raw video.

## 4. Signal processing and thresholds

- Smooth landmark coordinates with a low-latency filter; test the trade-off between jitter and delay.
- Use normalized hand-relative coordinates where possible so small changes in camera distance do not radically change gesture scale.
- Require confidence above a configurable threshold for a short stable interval.
- Add debounce and cooldown to prevent repeated toggles.
- Use hysteresis: activation and deactivation thresholds should differ to avoid flicker.
- Clamp movement speed and ignore sudden implausible landmark jumps.
- Do not turn raw hand coordinates directly into unrestricted world-space motion.
- Tune thresholds from a recorded synthetic/test dataset or consenting volunteer sessions; do not collect/store camera footage by default.

Do not hard-code numerical confidence thresholds as validated until measured against false-positive and false-negative rates.

## 5. Safety and privacy behaviour

- Ask browser permission only after the user activates the camera feature.
- Display a persistent camera-active indicator and a clear stop button.
- If permission is denied, show mouse/keyboard instructions and continue the app normally.
- Camera stream should stop when the user disables it and when the workspace is closed.
- Pause processing when the tab is hidden.
- No camera frames, landmarks or recordings leave the device unless a future feature explains the exact data transfer and obtains consent.
- Never use gesture tracking as a safety interlock for physical machinery.
- Avoid compulsory gestures for navigation or essential actions.

## 6. Ergonomics

- Default interaction area should be compact and low, not above shoulder height.
- Support seated and standing calibration.
- Allow one-hand mode.
- Provide sensitivity and smoothing settings.
- Avoid requiring continuous pinch force; use brief activation and toggle/hold modes carefully.
- Provide immediate pause/cancel.
- Test sessions at increasing durations and ask users about fatigue, discomfort and accuracy.
- Stop and revise if the gesture design encourages pain or awkward repetitive movement.

## 7. Testing

Unit tests:
- State transition validity.
- Debounce/cooldown.
- Tracking-loss cancellation.
- Hysteresis.
- Clamped motion.
- No action on low-confidence landmarks.
- Camera disable stops command emission.

Integration/manual tests:
- Permission granted/denied.
- Camera missing or already in use.
- Lighting variation and hand partially occluded.
- Different hand sizes and left/right hand.
- Background movement false positives.
- Accidental select/explode rates.
- Mouse/keyboard fallback while camera disabled.
- Long-session comfort and latency on target laptop.

## 8. Acceptance criteria

- Camera is off until user explicitly enables it.
- Clear active indicator and one-step stop control exist.
- Tracking loss cancels preview manipulation and cannot trigger a delayed action.
- Essential tasks remain possible without camera.
- No gesture executes a destructive scene change without a reversible preview/undo path.
- Measured false-positive/false-negative and latency results are documented before claiming gestures reliable.


## 9. Existing pinch mapper hardening

The current pinch mapper in [src/gestures.mjs](../src/gestures.mjs) now rejects non-finite thresholds and resets its internal pinch state on tracking loss or invalid landmark coordinates. Tests cover these cases in [tests/gestures.test.mjs](../tests/gestures.test.mjs). This remains a landmark-to-event mapper only; it does not acquire the camera or run MediaPipe inference, and it is not yet connected to the React workspace. CI for the latest gesture changes is pending.


## 10. Two-hand scale configuration validation

The two-hand scale session rejects invalid configuration at creation time:
- Pinch ratio threshold must be finite and in (0, 1].
- Minimum hand separation must be positive and finite.
- Minimum and maximum scale factors must be positive, finite and ordered.

This prevents invalid settings from silently producing unusable or inverted scale behaviour. Runtime tracking loss still ends an active scale preview and preserves the existing both-hands-release guard. These deterministic checks do not establish real-camera gesture accuracy; that remains a physical validation task.
