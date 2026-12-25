# Local snapshot import record

Date: 2026-12-26

A local repository archive was supplied as `holo-studio-repo.zip`. Its embedded Git repository has:

- Snapshot commit: `63c6cea` (`Holo Studio: manufacturing R&D workspace (dashboard, server, data pipeline, tests, docs)`)
- Snapshot timestamp: 2026-12-21
- Tracked files: 5,665
- Tracked content includes the dashboard, Python services, documentation, screenshots, paired image data, and 5,557 plan JSON files.

This branch was created from the current `main` branch to keep the snapshot integration isolated.

## Import status

The archive's embedded commit is not present in the remote repository's reachable commit history, and the archive has no configured remote. The archive has therefore **not** been represented as fully imported by this commit. No existing main-branch files were overwritten.

A complete import still requires transferring the snapshot's tracked tree onto this branch, reconciling overlapping paths against current main, and reviewing generated/data assets before merge. In particular, the large `plans/clean/` dataset should be checked for intentional source data versus generated artifacts.

## Snapshot inventory

Top-level tracked areas:
- `README.md`, `.gitignore`
- `docs/`
- `examples/`
- `pairs/`
- `plans/`
- `floorplan_pipeline.py`
- `holo-studio-dashboard.html`
- `run_local.py`
- `scan_model.py`, `scan_model.joblib`
- `server.py`
- `train_lora.py`
- `push_to_github.sh`

Do not merge this branch as a completed product integration until the full tree import and tests are complete.
