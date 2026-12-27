# AI Edit Proposal, Approval and Undo Workflow

**Date:** 22 December 2026  
**Status:** Contract proposal; not implemented in the current app.

## 1. Non-negotiable rule

AI output is a proposal, not an instruction to mutate the saved scene. The application owns validation and state transitions. No model output is executed as code.

## 2. Proposal lifecycle

```text
User request
   ↓
Resolve scene revision and selected entity context
   ↓
Ask clarification for missing critical constraints
   ↓
Generate typed proposal
   ↓
Parse + schema validation
   ↓
Domain geometry and reference validation
   ↓
Preview diff (created / changed / removed entities)
   ↓
User accepts or rejects
   ├── Reject → discard proposal; saved scene unchanged
   └── Accept → apply as new revision → undo/redo history
```

## 3. Proposal envelope

Required fields:
- `proposalId`
- `schemaVersion`
- `baseRevisionId`
- `intentSummary`
- `operations[]`
- `assumptions[]`
- `questions[]`
- `sourceRefs[]`
- `validationReport`
- `createdBy` and provider/model metadata where allowed.

Each operation must be from a strict allowlist and reference stable entity IDs. Unknown operation types are rejected.

## 4. Initial operation vocabulary

- `entity.create`: create a supported parametric entity with bounded parameters.
- `entity.updateTransform`: update translation/rotation/scale with explicit units.
- `entity.updateAttributes`: update an allowlisted attribute set.
- `relationship.create`: create an allowed assembly/property relationship.
- `material.assign`: assign a known material reference.
- `entity.delete`: only with dependency analysis and explicit confirmation.

Do not initially allow arbitrary topology rewrites, unrestricted mesh blobs or script execution. Large geometry payloads should be separate validated assets with hashes and resource limits.

## 5. Preview requirements

Show:
- What will be added, changed or removed.
- Before/after visual comparison.
- Dimension and unit changes.
- Any changed relationships.
- Warnings and assumptions.
- Which values are measured, observed, inferred or AI-suggested.
- Source evidence used by the proposal.

For manufacturing, call out unverified fit, tolerances and strength. For property reconstruction, call out uncertain dimensions, hidden areas and suggested finishes.

## 6. Acceptance and undo semantics

- Proposal generation does not mutate the active scene.
- Reject discards the proposal and preserves current revision.
- Accept checks that the base revision is still current; otherwise require rebase/regeneration.
- Apply all operations atomically or apply none.
- Save an immutable revision with author, timestamp, source proposal and validation report.
- Undo creates a new revision restoring prior semantic state; do not erase history.
- Redo reapplies the accepted operation set after conflict checks.
- If an operation cannot be safely reversed, require stronger confirmation and record the limitation.

## 7. Failure behaviour

Reject proposals for:
- malformed JSON/schema;
- unknown IDs or operation names;
- non-finite or out-of-range numeric values;
- unit/coordinate ambiguity;
- invalid geometry or hierarchy cycles;
- resource-limit violations;
- stale base revision;
- unsupported feature/geometry type;
- missing required user confirmation.

Provide actionable messages; do not silently repair dimensions or discard fields.

## 8. Acceptance tests

1. Generated proposal leaves active scene unchanged.
2. Reject leaves scene unchanged.
3. Accept applies a valid operation set as one revision.
4. Undo restores prior semantic state.
5. Redo reapplies the accepted revision.
6. Invalid operation is rejected before mutation.
7. Stale base revision cannot overwrite newer user work.
8. Provider error leaves scene and history unchanged.
9. Proposal provenance survives save/load.
10. User can manually edit without invoking AI.


## Implementation note — deterministic change report

The canonical preview helper now returns a renderer-independent `diff` alongside `previewScene` and a concise `changeSummary`. The report lists added, removed and changed entities (including the changed top-level fields and before/after values), plus relationship, material, asset and scene-level changes. It is derived from the validated base and preview scenes, sorted by stable IDs, and does not mutate either input.

The React local-AI review panel now renders the semantic summary and added/changed/removed entity entries. The browser E2E covers the review panel and stale-preview rejection using a mocked local-model response. Live Ollama/Gemma output quality, engineering validity and user usability remain separate release gates.
