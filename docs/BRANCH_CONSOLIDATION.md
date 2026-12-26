# Branch Consolidation — 2026-12-26

## Canonical line

- **`main` and `freecode/cloud-build-2026-12-23` are now identical at `ebeacec`** ("feat: stairs, multi-floor walkthrough + approval-gated AI reconstruction").
- `main` was a strict ancestor (15 commits behind, 0 ahead of the finished branch), so consolidation was a **fast-forward push** — no history rewritten, no force-push, nothing lost on either branch.
- The finished branch remains the working line; `main` is the release line pointing at the same tested tree (253/253 app tests, 19/19 service tests, clean build at `ebeacec`).
- Still do **not** force-push `claude/kestrel-exosuit` (local) over the remote one — see below.

## What exists on the remote (audit 2026-12-26)

~75 remote branches. Only these are ancestors of / identical to the canonical tree:

| Branch | Tip | Relation to canonical | Disposition |
|---|---|---|---|
| `main` | `ebeacec` | identical (fast-forwarded) | **Canonical release line** |
| `freecode/cloud-build-2026-12-23` | `ebeacec` | identical | **Canonical working line** |
| `freecode/imported-build-2026-12-23` | `b1c48b9` | ancestor of canonical | Safe to delete when convenient (tip reachable from `main`) |

Every other branch forks from an old base (`b1c48b9` or `fa8d3e8`) and carries
hundreds to ~1,250 commits not reachable from canonical. Notable groups:

- `claude/kestrel-exosuit` / `freecode/integrated-workspace` (`490404d`, +566) —
  the integrated R&D line. Its tree differs from canonical mainly in docs and
  service code; canonical additionally has the Kestrel suit, luxury UI,
  furniture collision, stairs/multi-floor and AI reconstruction. Merging 566
  commits blind would risk clobbering the tested tree, so it is **kept as-is**
  pending a per-file review.
- `codex/*` (~65 branches, tips ahead by 1–1,252 commits) — feature tracks
  (assembly/BOM, property tracing, calibration, gestures…). Several are
  single-commit tips (`codex/kestrel-exosuit`, `publish-product-roadmap`,
  `freecode/live-gesture-tracking`, `integration/dec-26-local-snapshot`) and
  are safe deletion candidates after a diff skim.
- `chore/revert-unreviewed-main-docs`, `claude-import/initial-codebase`,
  `codex/dashboard-setup-and-progress`, `codex/property-plan-tracing`,
  `codex/real-estate-walkthrough-spec` — fork from the older `fa8d3e8` base.

## Rules going forward

1. New work lands on `freecode/cloud-build-2026-12-23`, then fast-forwards
   `main`. Never force-push either.
2. Archive branches are **not deleted automatically**. A branch may be deleted
   only after confirming its tip is reachable from `main` or its unique diff
   has been reviewed/merged.
3. The remaining real consolidation work is a **reviewed merge or cherry-pick**
   of genuinely unique changes from `claude/kestrel-exosuit` and the `codex/*`
   property/assembly tracks — tracked here rather than merged blind.

## Archive review — 2026-12-26 (founder: "finish all pending non-future tasks")

Reviewed 2026-12-26 against the canonical tree:

- **`claude/kestrel-exosuit` / `freecode/integrated-workspace` (`490404d`):**
  file-set comparison shows **zero files on the remote tip that canonical
  lacks** (141 vs 185 files). All differences are content edits to shared
  files, where canonical is strictly newer (Kestrel suit + systems, luxury UI,
  furniture collision, stairs/multi-floor, AI reconstruction). **No cherry-pick
  needed — superseded.** Safe to delete when the founder confirms.
- **Single-commit tips** (`codex/kestrel-exosuit`, `codex/publish-product-roadmap`,
  `freecode/live-gesture-tracking`, `integration/dec-26-local-snapshot`,
  `codex/freecode-archive-review`, `codex/part-inspector-measurement`): their
  content (Kestrel demo, live-gesture integration, inspector measurement) is
  already present in canonical via later commits. **Superseded.**
- Remaining `codex/*` tracks: superseded feature branches whose work was
  integrated into canonical (assembly/BOM, property tracing, calibration,
  evidence intake, section analysis, portable projects — all present and
  tested on canonical). Individual branch deletion awaits founder confirmation
  per rule 2; nothing unique needs merging.
