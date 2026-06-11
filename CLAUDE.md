## Project Configuration

- **Language**: TypeScript
- **Package Manager**: pnpm
- **Add-ons**: prettier, eslint, tailwindcss, sveltekit-adapter, mcp

## Commands

- `pnpm dev` — dev server | `pnpm build` — static build | `pnpm preview`
- `pnpm check` — svelte-check (types/a11y) | `pnpm lint` — prettier + eslint | `pnpm format`
- **Tests**: no `test` script — run `pnpm exec vitest` (watch) or `pnpm exec vitest run` (CI). Vitest + jsdom, matches `src/**/*.test.ts`.

## Architecture

SvelteKit SPA via adapter-static (`200.html` fallback). No backend — all state lives in the browser.

- `src/lib/game/core.ts` — pure game logic + AI (`pickAIMove`: easy/medium/hard; hard = minimax). Side-effect-free, unit-tested.
- `src/lib/game/store.ts` — persistence: `localStorage['ttt:v1']` (history/stats/settings); `sessionStorage['ttt:match']` hands the active match menu→game (read-once, cleared on read).
- `src/lib/game/types.ts` — shared types (`Board` is a fixed 9-tuple).
- `src/routes/` — `/` home, `/menu` setup, `/game` play.

## Conventions & Gotchas

- **Svelte 5 runes mode is enforced** globally; use `$state`/`$derived`/`$props`, not Svelte 4 syntax.
- **Relative TS imports need the explicit `.js` extension** (e.g. `from './types.js'`) — don't drop it.
- `firebase` is installed but **unused** — no remote persistence is wired up.
- `CLAUDE.md` and `AGENTS.md` are kept byte-identical — edit both.

---

You are able to use the Svelte MCP server, where you have access to comprehensive Svelte 5 and SvelteKit documentation. Here's how to use the available tools effectively:

## Available Svelte MCP Tools:

### 1. list-sections

Use this FIRST to discover all available documentation sections. Returns a structured list with titles, use_cases, and paths.
When asked about Svelte or SvelteKit topics, ALWAYS use this tool at the start of the chat to find relevant sections.

### 2. get-documentation

Retrieves full documentation content for specific sections. Accepts single or multiple sections.
After calling the list-sections tool, you MUST analyze the returned documentation sections (especially the use_cases field) and then use the get-documentation tool to fetch ALL documentation sections that are relevant for the user's task.

### 3. svelte-autofixer

Analyzes Svelte code and returns issues and suggestions.
You MUST use this tool whenever writing Svelte code before sending it to the user. Keep calling it until no issues or suggestions are returned.

### 4. playground-link

Generates a Svelte Playground link with the provided code.
After completing the code, ask the user if they want a playground link. Only call this tool after user confirmation and NEVER if code was written to files in their project.
