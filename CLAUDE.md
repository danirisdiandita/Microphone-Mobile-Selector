# CLAUDE.md

@AGENTS.md

Product spec: @PRD.md

## Claude Code notes
- `AGENTS.md` holds the canonical repo rules and is shared with other agents. Change rules there, not here; keep this file for Claude-specific notes only.
- Before finishing any change to screens, grep `app/` for `useQuery`, `useMutation`, and imports from `modules/microphone` or `src/services`. Screens must import only from `src/hooks`, `src/components`, and `src/theme`.
- Native audio behavior can't be checked in this environment. Say so explicitly instead of implying it was tested.
