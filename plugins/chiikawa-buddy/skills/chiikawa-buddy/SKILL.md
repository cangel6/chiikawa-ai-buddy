---
name: chiikawa-buddy
description: Open the local Buddy Card panel when the user asks to see their buddy, collection, card draws, or token progress.
---

Use the absolute path to `web/server.mjs` two directories above this skill folder. Check whether the Buddy Card server already responds at http://127.0.0.1:4177/api/state. If needed, start it as a persistent local process with `node --disable-warning=ExperimentalWarning /absolute/path/to/web/server.mjs`. It requires Node.js 24 or later. Open http://127.0.0.1:4177/ in the desktop in-app browser when available and keep the tab visible. If a different service occupies the port, set `BUDDY_CARD_PORT` and open the corresponding URL.

Use the visible panel to show progress and the catalog. Leave card selection and draws to the user unless they explicitly ask for one. If token progress is missing after plugin installation, point them to Settings > Hooks to review the Buddy Card hooks.
