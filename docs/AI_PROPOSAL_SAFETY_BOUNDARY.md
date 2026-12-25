# AI Scene Proposal Safety Boundary

**Status:** Implemented for one allowlisted operation (`entity.translate`); provider integration and UI review are not implemented.

## Contract

The model/provider returns structured JSON using schema identifier `holo-scene-proposal/0.1`, a stable proposal ID, a short summary and 1–50 operations. The current allowlist supports only `entity.translate` with a target entity ID and a finite three-number delta.

`createSceneProposalPreview` validates the base scene, rejects unknown top-level/operation fields and unsupported operation types, then applies operations to a cloned draft. It returns the preview scene and an explicit `requiresUserApproval: true` marker. It never mutates the live scene, executes scripts, calls a provider or applies the result to the workspace.

`acceptSceneProposal` accepts only a preview with an exact unchanged base snapshot. If the live scene has changed since preview generation, it rejects the stale proposal so the user can regenerate/review it against the current state.

## Security posture and limits

- Treat all model output as untrusted input.
- No eval, scripting, file access, network calls or arbitrary geometry payloads.
- Unknown fields and commands fail closed.
- The operation limit bounds the size of one proposal.
- Only translation is currently supported; rotations, dimensions, add/remove geometry and property reconstruction are future allowlisted commands.
- The calling UI must display the summary and visual diff and obtain explicit user action before calling the accept function.
- This module is a local domain boundary, not a complete AI provider integration or a security certification.

## Verification

Unit tests cover preview immutability, multi-operation application, acceptance, stale-preview rejection, unsupported commands, injected fields, invalid metadata, missing targets and the operation limit.
