# Scope and operating rules

- This repository is the My Workspace application-reply tool, not Creating Room.
- The user prioritizes information security, recoverable changes, and less administrative work.
- Do not access, analyze, change, or import the user's tension-structure chart data. Do not include it in AI context or shared task records.
- Keep Creating Room's development environment separate. Do not replace this application with code from that repository.
- Use saved event facts for dates, fees, venue, and connection instructions. Do not infer missing business facts or tax treatment from old emails or application text.
- This app is the authoritative guide-information manager. Follow REPLY_WORKFLOW.md when drafting replies. AI prepares unsent drafts; the user reviews and sends. Draft creation must never mark an application as replied or trigger follow-up work that requires a sent reply.
- Do not add questions, tasks, promises, or workflow steps that the user did not request. Suggestions do not automatically become tasks.
- Preserve records and the current deployed source before changing production. The GitHub default branch may differ from the deployed version; verify before publishing.
- Use fictitious applicants in tests and previews. Never commit customer data, private meeting links, credentials, database exports, or backup contents.
- Do not send messages or change live event records while testing. Authentication/production-data behavior must not be inferred from the isolated preview.
- Run `node --test tests/*.test.cjs` and check changed UI paths before delivery. No third-party packages are required for the tests.
