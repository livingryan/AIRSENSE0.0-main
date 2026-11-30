# Copilot Instructions

- App root is `AirSense-3.0-main/` (the folder containing `package.json`). Run all `npm` commands from there.
- Never edit existing files in `supabase/migrations`. Add new migrations only.
- Keep changes small and touch only the files the task needs.
- After every change run `npm run typecheck`, `npm run lint` and `npm run build`, and fix anything you broke.
- Ask before adding any dependency.
- Never print or commit secrets or `.env` values.
- If a task needs a manual step from the user (SQL, secrets, dashboard settings), list it clearly at the end.
