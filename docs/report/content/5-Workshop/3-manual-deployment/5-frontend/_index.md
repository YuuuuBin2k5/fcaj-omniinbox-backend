---
title: "Frontend UI"
date: 2026-12-08
weight: 5
chapter: false
pre: " <b> 5.3.5 </b> "
draft: true
params:
  owner: "Nhật Anh"
  contributors: ["Duy"]
  report_section: "5.3.5"
---

<!-- STATUS OF SECTION 5.3.5: Frontend codebase, Local Mock Mode, Cognito SRP flow, and scripts/check-env.mjs prebuild guard are complete locally; live AWS Sydney (ap-southeast-2) integration and dist/ handover have NOT been executed yet.
Owner: Nhật Anh. Contributors: Duy.
Store sanitized real screenshots in static/images/5-Workshop/5-3-5/ (relative to docs/report). Keep draft: true until real CloudFront/Cognito evidence is attached. -->

## Objective

Deliver the **OmniInbox Agent Portal** and **Omnichannel Customer Simulator** web interfaces built with React 19, Vite 6, and Tailwind CSS v4 across two cleanly separated modes:

- **Local Mock Mode (`VITE_USE_MOCK=true`):** simulates all 7 REST routes and 3 WebSocket events in the browser via `localStorage` and `BroadcastChannel` for offline development and two-tab testing without AWS resources.
- **AWS Production Mode (`VITE_USE_MOCK=false`):** connects to the **Sydney (`ap-southeast-2`)** environment — authenticating agents with **Amazon Cognito**, sending REST and simulator webhook traffic through **Amazon CloudFront + AWS WAF (`/prod`)**, and opening **API Gateway WebSocket** directly using a one-time ticket (`POST /ws-ticket`). Produces a secret-free `dist/` bundle for Duy to upload to Amazon S3 (private via OAC) in Section 5.3.6.

## Frontend Architecture and Implemented Contract

1. **Clear separation between real and simulated channels (`ChannelBadge.jsx`, `InboxView.jsx`, `SimulatorView.jsx`):**
   - **Telegram (`telegram`)** is the only live channel and carries no simulation badge.
   - **Shopee (`shopee`)**, **Zalo (`zalo`)**, and **WebChat (`webchat`)** always display a **"Mô phỏng" (Simulated)** badge in the conversation list, thread inspector, and Customer Simulator view.
2. **Amazon Cognito SRP authentication (`src/services/auth.js`, `src/features/auth/LoginForm.jsx`):**
   - Uses `amazon-cognito-identity-js` with a public app client (no client secret) and refreshes sessions transparently via `getSession()`.
   - Handles the first-login `NEW_PASSWORD_REQUIRED` challenge on the **"Xác thực qua Amazon Cognito"** screen (**"Đổi mật khẩu"** action), matching the fallback flow referenced in Section 5.3.1 when demo accounts are still in `Force change password`.
   - Resolves agent identity through `resolveAgentId(claims)` (non-UUID `cognito:username` or `email`), aligned with the two demo accounts `agent.minh@omniinbox.local` and `agent.lan@omniinbox.local`.
3. **CloudFront REST & Direct WebSocket Client (`src/services/apiClient.js`, `src/hooks/useInbox.js`):**
   - `convPath()` always encodes `conversationId` with `encodeURIComponent` because IDs include `#` (e.g. `CONV#telegram#678901234`).
   - Channel and status filters execute client-side; assignment sends `expectedAssignedAgent` to surface `409 ASSIGNMENT_CONFLICT`; retry flows target failed outbound messages via `retryOfMessageId`.
   - WebSocket connects to `VITE_WS_URL?ticket=<one_time_ticket>`, sends `{"action":"ping"}` every 5 minutes, reconnects with exponential backoff and `onResync()`, and stops retrying on `401`.
   - All `fetch()` calls enforce `cache: "no-store"`, and logout/`401` handlers clear in-memory conversation state so switching Cognito accounts never leaks stale session data or cached responses.
   - The browser client **never** injects `X-Omni-Origin-Verify`; CloudFront attaches that header before forwarding to the REST origin.
   - Optional AI suggestions (`VITE_ENABLE_AI`) default to `false`; the UI labels results as **Bedrock AI** only when the backend returns `source: "bedrock"`, otherwise labeling them **Fallback**.
4. **CloudFront Dual-Origin Safe Routing (`src/App.jsx`):**
   - Navigation relies on React state and URL hash (`#inbox`, `#simulator`) rather than multi-segment paths, avoiding any global `403/404 -> /index.html` error rewrite that would mask API JSON error responses.
5. **Prebuild Production Guard (`scripts/check-env.mjs`):**
   - Runs automatically on `npm run build`: rejects `VITE_USE_MOCK !== "false"`, placeholder values (`xxxxxx`/`yyyyyy`), direct `execute-api` REST URLs (requiring `https://<distribution>.cloudfront.net/prod`), non-`wss://` WebSocket URLs, and any secret/token accidentally placed in `VITE_*` variables.

## Public Environment Configuration (`ap-southeast-2`)

Only public IDs and endpoints belong in `.env.production.local` (never place `origin_verify_secret`, `webhook_secret`, or `telegram_bot_token` in source files or `VITE_*` variables).

| Variable | Target Value (AWS Sydney) | Handoff Owner | Status |
| --- | --- | --- | --- |
| `VITE_USE_MOCK` | `false` (for AWS builds) | Nhật Anh | Pending AWS build |
| `VITE_COGNITO_USER_POOL_ID` | `ap-southeast-2_<POOL_ID>` (`omniinbox-agent-pool`) | Vi (Section 5.3.1) | Pending handoff from Vi |
| `VITE_COGNITO_CLIENT_ID` | `<WEB_CLIENT_ID>` (`omniinbox-web-client`) | Vi (Section 5.3.1) | Pending handoff from Vi |
| `VITE_WS_URL` | `wss://<WS_API_ID>.execute-api.ap-southeast-2.amazonaws.com/prod` | Duy (Section 5.3.4) | Pending handoff from Duy |
| `VITE_REST_API_URL` | `https://<DISTRIBUTION>.cloudfront.net/prod` (`PUBLIC_API_BASE_URL`) | Duy / Hoài Nam (Sections 5.3.3, 5.3.6) | Pending after E01–E05 |
| `VITE_AUTH_HEADER_PREFIX` | Empty (raw ID token) or `Bearer` per Authorizer setup | Hoài Nam (Section 5.3.3) | Pending confirmation |
| `VITE_SIMULATOR_WEBHOOK_AUTH` | `false` (default public `/webhook/{channel}` via CloudFront) | Hoài Nam / Nhật Anh | Default `false` |
| `VITE_ENABLE_AI` | `false` (enable `true` only if Phase 2 Bedrock is deployed) | Duy | Default `false` |
| `VITE_ENABLE_FAULT_UI` | `false` (enable temporarily only for DLQ fault tests) | Trung Nam | Default `false` |
| `VITE_AGENT_LIST` | `agent.minh@omniinbox.local,agent.lan@omniinbox.local` | Vi | Synced to 2 accounts |

## Procedure

| Step | Actual action and configuration | Expected result | Status & Screenshot/evidence |
| --- | --- | --- | --- |
| 1 | Implement Agent Portal, Simulator, Cognito SRP flow, `apiClient.js`, `mockBackend.js`, and automated checks (`npm test`, `npm run build` prebuild guard). | 34/34 unit tests pass; `check-env.mjs` blocks `execute-api` / mock builds and builds cleanly with a sample `ap-southeast-2` CloudFront `/prod` config. | **Verified locally** (no live AWS endpoints yet). |
| 2 | Populate `.env.local` with `VITE_USE_MOCK=false`, `VITE_COGNITO_USER_POOL_ID`, and `VITE_COGNITO_CLIENT_ID` from Vi; test login with `agent.minh` and `agent.lan` (including password change if `Force change password`). | Cognito SRP login succeeds, ID token is issued, and both users show `Confirmed` in Cognito. | **Not executed** — waiting on Cognito IDs and demo passwords from Vi. |
| 3 | Receive `VITE_WS_URL` and CloudFront `VITE_REST_API_URL` after E01–E05; fill `.env.production.local`, run `npm run build` (`check-env OK`), and package `dist/`. | Production bundle builds without `Local Mock Mode` or secrets; hand `dist/` and commit hash to Duy for S3 upload in Section 5.3.6. | **Not executed** — waiting on CloudFront REST & WS URLs. |
| 4 | Open the live CloudFront HTTPS URL, sign in as `agent.minh`, and inspect DevTools Network, `Real-time Connected` status, and CORS headers against Lambda `ALLOWED_ORIGIN`. | REST calls target `https://<distribution>.cloudfront.net/prod/...` (never `execute-api` directly) and WebSocket connects to `wss://...ap-southeast-2.../prod?ticket=...` (sanitized screenshots). | **Not executed** — save sanitized PNGs to `static/images/5-Workshop/5-3-5/`. |

## Evidence and conclusion

- **Current status:** Frontend application code, Local Mock mode, and `check-env.mjs` have been verified locally (`34/34` unit tests pass); live AWS Sydney (`ap-southeast-2`) integration has **not been executed yet** pending Cognito, CloudFront REST, and WebSocket handoffs from teammates. In Step 5 (CDK), the same source version will be built with a separate `.env` configuration and `dist/` bundle pointing strictly to CDK outputs.
- **Planned evidence in `static/images/5-Workshop/5-3-5/` once live AWS is connected:**
  - `01-cognito-login-success.png`: Cognito login (or first-time `NEW_PASSWORD_REQUIRED` change) succeeding against `omniinbox-agent-pool`.
  - `02-production-build-check-env.png`: `npm run build` terminal output showing `check-env OK` with sensitive IDs masked if needed.
  - `03-cloudfront-portal-network.png`: Agent Portal loaded from the live CloudFront URL showing `Real-time Connected` and DevTools Network requests hitting `*.cloudfront.net/prod` (with `Authorization` and WS `ticket` redacted).

## Actual issues and resolutions

No issues observed on live AWS yet (online deployment testing has not been executed).
