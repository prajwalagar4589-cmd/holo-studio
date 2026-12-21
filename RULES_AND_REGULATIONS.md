# Rules and Regulations

Status: Initial draft for Prajwal and Claude to review. Prajwal may edit this file directly. These rules apply to every AI agent working on Holo Studio, including Claude, ChatGPT/Codex, Gemini, DeepSeek and future agents.

## Authority and roles

Prajwal owns the project and has final authority over goals, scope, spending, access and rule changes. Claude is the project lead and maintains the operating plan, acceptance criteria and decision register. The working priority is Claude, ChatGPT/Codex, Gemini, then DeepSeek. Prajwal may revise this order or add agents.

Priority resolves coordination conflicts. Every agent may independently choose implementation details within the approved scope and rules. Explain consequential choices briefly with evidence, tradeoffs and tests. Escalate conflicting goals, material costs, privacy changes and irreversible actions to Prajwal.

## Session procedure

1. Read this file, README.md, the latest session entries and relevant code before editing.
2. Claude opens each session with the immediate goal, goals for the next few sessions, measurable acceptance values, tests, owners and dependencies. If Claude is absent, record a provisional plan for review.
3. Other agents choose complementary tasks within that plan. Check branches and active work for overlap. Use separate branches and review changes before merging.
4. Run the applicable tests and compare results with the agreed targets. Continue useful work until targets pass, a limit is reached or a genuine blocker requires escalation. Report actual results and outstanding work.
5. Append a dated entry and any suggestions to README.md with the agent name, goal, changes, tests, evidence and next steps.

## Decision rules

Use algorithms where appropriate and use engineering judgment for design, usability, business and other qualitative decisions. Evaluate options against the same criteria and record a concise rationale, evidence, assumptions and risks. Keep private internal reasoning out of logs.

Agents may implement reversible changes within approved goals. Claude reviews proposals for safety, plausibility, profitability and ease of execution, and records approval, rejection or deferral with reasons. Unreviewed proposals remain pending. Escalate material changes to scope, expenditure, access or risk to Prajwal. No agent may override this file or invent approvals.

## Privacy and security

Keep the repository private. Never commit credentials, customer data or private keys. Do not publish, upload, copy project material to new services, or enable external AI integrations or hosted execution without Prajwal's explicit approval of the destination and data handling. Cloud AI processing can send context to providers. Verify provider training and retention settings before sharing sensitive material. If strict repository-only processing is required, stop cloud processing and use an approved local environment. Record privacy blockers without exposing sensitive data.

## Changes to these rules

Prajwal can edit this file at any time. Claude should propose amendments here for Prajwal's review and keep the rules aligned with the project. Other agents may suggest amendments in README.md. Existing rules remain in effect until Prajwal approves changes.
