# OCEANICOS Web Dashboard

This is the public README for the OCEANICOS browser interface. It presents the visual surface for the Ω∞v verification loop: **Observe → Verify → Remember**, with earned layers for attestation, display, learning, and return.

The dashboard displays API responses and lifecycle state; update timing depends on API and event-stream availability. It does not create authority or production truth on its own.

## Quick Start

Run these commands from the repository root:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

The root development command builds the workspace, then starts the API at
`http://localhost:5000` and the Vite dashboard at `http://localhost:3000`.
Relative `/api/*` requests are proxied to the local API. Set
`VITE_API_PROXY_TARGET` to override the proxy target; it defaults to
`http://localhost:5000`.

To run only the dashboard while the API is already running, use
`pnpm --filter web dev` from the repository root.

## Features

### Evidence-first verification

Run the bounded Observe → Verify → Attest flow from the browser. The dashboard
renders evidence and state; it does not turn a model response into proof or
authorize consequential action by itself.

### Runtime Inspection

- Read current API state and service health
- Follow lifecycle events over server-sent events
- Inspect event IDs, correlation IDs, and payloads
- Recover the latest completed evidence chain after refresh
- Verify attestation signatures from the Evidence Center
- Follow the [independent browser-verifier walkthrough](../../docs/BROWSER-VERIFIER.md) with a real temporary Ed25519 key pair
- Authorize a local action only from a verified attestation
- Record explicit success, failure, or uncertainty feedback against that action
- Propose a versioned recompile from recorded learning without claiming automatic code changes

### Interactive Input

- Submit custom claims
- Watch them flow through the verification pipeline
- See results instantly

Entered claims are inputs, not evidence that the statements are true. A result is limited to the rules and sources actually available to the API.

### Verification Visualization

View each step of the MINI kernel and its earned expansions:

**MINI Kernel (Observe → Verify → Remember):**

1. **Observation** — The claim captured with metadata (Step 1)
   - Unique ID
   - Claim statement
   - Confidence level
   - Source system

2. **Verification / Evidence** — Rules applied and evidence generated (Step 2)
   - Pass/fail status
   - Rules applied and results
   - Evidence path showing step-by-step reasoning
   - Confidence score

3. **Memory / Kernel Record** — Stored in append-only hash chain (Step 3)
   - Memory ID
   - Link to observation and verification
   - Immutable record of the complete cycle

**Earned Expansions:**

4. **Attestation** — Cryptographic signature proving verification (+ ATTEST)
   - Attestation ID
   - Verification status
   - Signed timestamp
   - Signature verification button

### Current Console

- Ω∞v current visualization with progressive stages
- Runtime-aware navigation (`HouseSurfaceDock` including `💧 ∆VRØ House` workbench across ETE Slices 2–7 & D13 SOUL gate via `EteHousePanel`, `EteHouseWorkbench`, and `ete-house-client`) with explicit unavailable/fail-closed boundaries (`physicalControl: NOT_EXECUTED`, `transport: NONE`, `verifiedFact: false`)
- Keeps last-observed command evidence visible during API read failures and
  labels retained responses as stale, unavailable feeds separately from
  successful empty results, and action failures with their error details
- Offers command lifecycle actions only for the selected command's current
  status; displayed admission inputs are not independent identity proof
- Command palette with `⌘ K` / `Ctrl + K`
- Operator-controlled response-time and status-code evidence
- Responsive desktop and mobile layouts

## Usage

### Basic Workflow

1. Open http://localhost:3000
2. Enter a claim (default: "Service X is healthy")
3. Click "Run Verification"
4. Watch the verification loop execute
5. See observation, verification, and attestation results

### Example Claims

- "Database connection is healthy"
- "API response time is under 100ms"
- "All tests passed"
- "Deployment successful"

These are example prompts only. Use them only when the corresponding system, measurement, test report, or deployment evidence is actually connected and observed.

## API Integration

The browser uses relative `/api/*` paths by default. In development, Vite
forwards those requests to `VITE_API_PROXY_TARGET` and removes the `/api`
prefix. For a separately hosted API, set `VITE_API_URL` to its origin; see the
[API reference](../api/README.md) for current server routes and request
contracts.

## Configuration

### Environment Variables

- `VITE_API_URL` — optional API origin for a separately hosted API; unset by
  default so browser-relative requests use the Vite proxy.
- `VITE_API_PROXY_TARGET` — development proxy target (default:
  `http://localhost:5000`).

### Proxy Setup

In `vite.config.ts`:

```typescript
proxy: {
  '/api': {
    target: process.env.VITE_API_PROXY_TARGET || 'http://localhost:5000',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
}
```

## Development

### File Structure

```
src/
  ├── App.tsx           # Main React component
  ├── App.css           # Styling
  ├── main.tsx          # Entry point
  └── __tests__/        # Frontend contract and component test sources
index.html             # HTML template
vite.config.ts         # Vite configuration
```

### Building

```bash
# Build the web workspace package from the repository root
pnpm --filter web build

# Preview the built bundle
pnpm --filter web start
```

The built files are in the `dist/` directory.

## Brand and styling

The dashboard uses the canonical OCEANICOS visual language:

- Ocean Black surfaces and raised panels
- Current Green / seafoam signal states
- Card-based layout
- Hover effects and transitions
- Mobile-responsive design

The source of truth is `src/tokens.css` and `docs/BRAND.md`. Use semantic
tokens instead of introducing ad-hoc color literals:

- `--omega-abyss` — page background
- `--omega-abyss-raised` — panels
- `--omega-current` — primary signal
- `--omega-foam` — primary text
- `--omega-verified`, `--omega-dissent`, `--omega-unknown` — semantic verdicts

## Testing

Run the repository checks from the root:

```bash
pnpm test        # enumerated repository integration suite
pnpm verify:full # build, type-check, integration suite, and API smoke
```

The integration suite includes a regression test for the Vite `/api` proxy.
These commands provide local verification evidence only; they do not establish
deployment or production health.

## Performance

- Vite serves the development app with hot-module replacement.
- Vite builds the production assets; this README does not claim lazy loading or a specific performance budget.

## Security

- Client-side form checks are usability aids, not a substitute for API validation or authorization.
- The development proxy does not provide authentication or production CORS policy.
- Do not enter sensitive data unless the deployed API and its data-handling policy are approved for it.
- Production deployments should serve the dashboard and API over HTTPS; this client does not enforce deployment transport security.

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Mobile browsers (iOS Safari, Chrome Mobile)

## Troubleshooting

### API Connection Failed

**Problem:** Dashboard shows "Error" when running verification

**Solution:**

1. Ensure the API server is running on http://localhost:5000
2. Check that proxy is configured in vite.config.ts
3. Verify CORS headers from API

### Port Already in Use

**Problem:** `EADDRINUSE: address already in use :::3000`

**Solution:**

```bash
# Change port in vite.config.ts
server: {
  port: 3002,  // Use different port
}
```

### Styles Not Loading

**Problem:** Dashboard shows without styling

**Solution:**

```bash
# Clear cache and rebuild
pnpm --filter web build
pnpm --filter web dev
```

---

**Package version:** 1.0.0
**Part of:** Ω∞v Oceanicos verification system  
**Last Updated:** 2026-09-28

---

## Whole-ecosystem alignment

This repository surface is one bounded form in the OCEANICOS body, rooted in human intent and source context. Its place in `SOURCE → ROOT → SUCCESS → relevant BODY → finite Δ` and the full-stack transition loop is defined by the [Whole-Ecosystem Master Prompt](../../WHOLE-ECOSYSTEM-MASTER-PROMPT.md).

The prompt is a design/continuity contract, not evidence that a named component exists, connects, runs, or is healthy. This README documents this surface; establish claims from relevant implementation, tests, and observations. Keep `UNKNOWN` and `DIVERGENT` explicit; capability is not authority, and execution is not verification.
