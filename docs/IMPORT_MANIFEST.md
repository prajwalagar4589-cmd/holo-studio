# Claude archive import manifest — 22 December 2026

Target: `prajwalagar4589-cmd/holo-studio` (private)
Import branch: `claude-import/initial-codebase`
Source: uploaded `holo-studio-repo.zip` plus companion `README.md`.

## Imported

- `claude-build/holo-studio-dashboard.html` — 62,697-byte browser dashboard.
- `claude-build/server.py` — local standard-library HTTP server and NVIDIA API adapter.
- `docs/CLAUDE_BUILD_README_ARCHIVE.md` — full supplied 58,279-character README preserved verbatim with import notes.
- Root `README.md` — append-only import record and review findings.

## Present in source archive but not yet committed

- `scan_model.py`, `floorplan_pipeline.py`, `train_lora.py`, `run_local.py`.
- `scan_model.joblib` (1.32 MB).
- `plans/`: 5,557 JSON files, approximately 16.0 MB.
- `pairs/`: 62 files, approximately 9.2 MB including images.
- `examples/`: 15 JSON examples.
- `tests/`: two Python tests.
- `docs/`: priorities, R&D notes, conversation log, early notes and screenshots.
- `push_to_github.sh`, `.gitignore`.

These are not silently discarded: they remain in the original uploaded ZIP in this conversation. The nested `.git` directory was deliberately excluded because its history should not be nested inside the destination repository. The dataset bulk should be committed deliberately after checking file provenance, repository size, licences and whether Git LFS or a separate dataset release is appropriate.

## Initial checks

- Python syntax compilation: PASS for the five core Python scripts and two Python test scripts.
- Browser end-to-end test: BLOCKED before test execution because Playwright's Chromium executable is not installed in this environment.
- Live webcam, actual NVIDIA endpoint, local GPU training and founder laptop: NOT TESTED.
- Dataset accuracy: NOT independently evaluated in this import session.

## Known technical risk to address

The local server's plan validation currently checks only the presence/type of room coordinates and positive width/depth. It does not prove that rooms do not overlap, openings are valid, rooms connect, dimensions match a real plan, or the result is buildable. Treat generated output as a draft and add geometry validation plus human confirmation before using it for any real-world decision.

## Product priority

The founder's latest decision in the supplied README is manufacturing R&D as the main product and real estate as a side product. Preserve earlier real-estate-first notes as history, but use manufacturing-first for new roadmap decisions.
