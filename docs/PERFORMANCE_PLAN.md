# Performance Measurement Plan

**Date:** 22 December 2026  
**Status:** Test plan; no target-laptop measurements have been recorded.

## 1. Why measure

The earlier browser prototype showed lag/choppy frame rate on the founder's laptop. Optimizing by intuition risks trading away visual quality without addressing the actual bottleneck. Measure the rendering, camera inference, scene complexity and input pipeline separately.

## 2. Metrics

Record:
- Frame time: median, 95th and 99th percentile, not just average FPS.
- Time spent in rendering, gesture inference and application update loops where instrumentation permits.
- Input-to-visible-response latency for selection and manipulation.
- Camera inference time and dropped/late frames.
- Model load time and time to first interactive frame.
- Draw calls, triangles, active objects and texture memory estimates.
- CPU/GPU memory where the browser exposes reliable measurements.
- Backend request latency, queue time and model-provider latency separately.
- Property reconstruction wall-clock time and cost per job.

## 3. Repeatable scenarios

1. Idle pen scene, camera disabled.
2. Pen scene with selection/highlighting.
3. Pen scene with exploded view.
4. One-hand tracking at low resolution.
5. One-hand tracking plus scene interaction.
6. Medium assembly with representative imported geometry.
7. Reference flat at Lite/Medium/High material quality.
8. First-person movement with collision.
9. Property scene with high-resolution textures.
10. AI proposal request and validation, measured separately from rendering.

Run each scenario after a cold start and after warm-up. Repeat enough times to identify variance. Record browser version, OS, CPU, GPU, RAM, camera model, power mode, resolution and thermal state.

## 4. Provisional targets

Targets below are engineering hypotheses for the first usable experience, not measured capabilities or product promises:
- Lite preset: aim for a stable 30 FPS on the founder's current laptop.
- Stretch: 60 FPS where hardware permits.
- UI interaction should feel immediate; record actual latency before choosing an acceptance threshold.
- Gesture tracking should degrade gracefully rather than freeze the renderer.
- AI/scan processing should run asynchronously with progress and cancellation, not block the UI.

Review these targets after the hardware baseline is recorded.

## 5. Optimization order

1. Profile before optimizing.
2. Keep gesture inference off the main render-critical path where feasible.
3. Process the newest camera frame rather than building an unbounded queue.
4. Reduce camera resolution/model complexity before reducing essential scene accuracy.
5. Use geometry instancing and LOD for repeated parts.
6. Use simplified collision proxies.
7. Compress and progressively load textures.
8. Pause unused camera/render work when the tab is hidden.
9. Provide Lite/Medium/High presets and a clear reduced-quality fallback.

## 6. Acceptance and reporting

Each benchmark report must include:
- Commit SHA and build configuration.
- Machine/browser details.
- Scenario and duration.
- Raw samples or a reproducible measurement summary.
- Median/P95/P99.
- Whether the test was cold or warm.
- Known background tasks/thermal issues.
- Pass/fail against the current agreed target.

Do not report a benchmark from a different machine as the founder's laptop result.


## 7. Initial metrics utility

A rolling frame-time sampler is available at [src/performance/frameMetrics.mjs](../src/performance/frameMetrics.mjs), with tests at [tests/performance-metrics.test.mjs](../tests/performance-metrics.test.mjs). It accepts monotonic timestamps and reports sample count, mean frame time, estimated FPS and P50/P95/P99 frame-time values. It does not schedule frames and is not yet wired into the React renderer or gesture pipeline. GitHub Actions run #115 was queued for the metrics test at the time of the initial note; check its final result before claiming the new test passed.


## 8. Initial UI integration

The current React pen viewport now includes a compact live FPS/P95 frame-time readout. The renderer's frame clock feeds [src/performance/frameMetrics.mjs](../src/performance/frameMetrics.mjs) through a small React Three Fiber component in src/main.tsx. This is a development diagnostic only; it does not upload telemetry or record user data. The readout is based on the browser render loop and is not a complete CPU/GPU profiler. Confirm the UI build in CI and measure on the founder's actual laptop before setting a baseline.
