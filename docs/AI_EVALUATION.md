# AI Geometry and Reconstruction Evaluation Plan

**Date:** 22 December 2026  
**Status:** Benchmark design; no model quality results are claimed.

## 1. Purpose

Measure whether AI-assisted geometry is useful, accurate enough for its stated purpose and economical to operate. A visually impressive output is not sufficient.

## 2. Separate benchmark tracks

### Track A — Manufacturing concept/assembly
Use a small set of permitted reference objects with:
- reference drawings or dimensions;
- labelled part breakdown;
- expected hierarchy and relationships;
- known geometry for measurable parts;
- documented assumptions for hidden/internal features.

Cases should progress from simple primitives to multi-part assemblies and edits.

### Track B — Real-estate reconstruction
Use properties with:
- dimensioned floor plans or independent verified measurements;
- room and opening annotations;
- photographs from identified rooms/views;
- scan data where available;
- source rights and consent;
- held-out properties not used in prompt examples or training.

Do not mix the two tracks into one average score; they have different accuracy and risk requirements.

## 3. Metrics

Manufacturing:
- schema-valid output rate;
- part count and hierarchy correctness;
- dimensional error by axis/feature;
- bounding-box and volume deviation where ground truth exists;
- relationship/placement correctness;
- edit request completion and regression rate;
- human correction time;
- export compatibility.

Real estate:
- room boundary error;
- wall position, thickness and height error;
- door/window position and size error;
- scale/orientation error;
- room connectivity and reachability;
- visible-surface material/colour agreement;
- texture coverage/alignment;
- collision and wall-penetration failures;
- percentage of attributes with traceable evidence.

System:
- latency and P50/P95;
- cost per generated and per accepted result;
- failure/retry rate;
- user correction time;
- cancellation success;
- resource usage.

## 4. Data splits and leakage control

- Split by source project/property, not by individual image crop, to prevent near-duplicate leakage.
- Keep a held-out evaluation set inaccessible to training and prompt examples.
- Record asset licences, consent, source URLs/owners and permitted use.
- Exclude data whose rights are unclear from training and commercial evaluation.
- Preserve a versioned benchmark manifest and file hashes.
- Never use customer uploads for training by default.

## 5. Human evaluation

At least two reviewers should assess representative outputs when feasible. Review:
- whether the model follows the request;
- whether dimensions are supported by evidence;
- whether geometry is editable;
- whether uncertainty is clearly communicated;
- whether the result saves time compared with the baseline workflow.

Disagreements should be recorded rather than hidden in a single score.

## 6. Baselines

Compare:
- manual modelling from source;
- deterministic geometry from explicit user dimensions;
- AI-assisted proposal with user corrections;
- alternative providers/local models using identical cases.

Measure total time to accepted output, not just model response latency.

## 7. Proposed pilot gates

Thresholds must be agreed after baseline data exists. Initial gates:
- no unsupported dimension labelled measured;
- no malformed output accepted into saved scene;
- all accepted changes undoable;
- every benchmark output includes provenance and warnings;
- correction time and cost reported;
- target-specific geometry tolerances approved by domain reviewers before manufacturing claims.

The previously discussed 50–75% first-draft accuracy is a hypothesis, not an acceptance result. Define per-task metrics before attempting to validate it.
