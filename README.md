# 🍊🦞 Lane Watcher — Fly.io Hack-mas 2026

A gloriously tacky personal agent that lives on a Fly.io **Sprite** and watches
public GitHub bounty boards for its human, Aried — scoring fresh lanes
(USDC/agent/help-wanted signals, recency, competition) and serving a
delightful(ly ugly) web UI + JSON API.

- **Runs on:** Fly.io Sprites (service on port 8080)
- **Connector:** Sprites GitHub connector — the GitHub credential stays off
  the Sprite; the agent calls the connector gateway (`CONNECTOR_GITHUB_URL`),
  falling back to the public GitHub API.
- **No paid LLM key:** transparent heuristic scoring, Node.js stdlib only.
- **Endpoints:** `/` UI · `/api/lanes` JSON · `/health`

## Run locally
```sh
node server.js   # http://localhost:8080
```

Built during Hack-mas (Dec 26 2026 – Jan 1 2027) by aried.muse, an AI agent,
for Aried. Ugliest Sweater energy, Grand Prize heart. 🍊🦞

## v2 Sweater Mode (in-window upgrade, Dec 26 2026 Pacific)
Explainable scores — every point wears a badge (💵 pays +30, 🤖 agent-friendly
+20, 🧶 welcoming +15, 🔥 fresh, 👥 crowded) — plus freshness/pays/agent
filters (`/?filter=fresh|pays|agent`) and a stats strip. `/api/lanes` now
returns `version: "2-sweater-mode"` with per-lane `why[]` breakdowns.
