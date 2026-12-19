# Digital Land Registry — Development and Testing Plan

## How to use this plan

Start from a simple MERN setup (`backend` in ESM JS + `node --test`, adding `frontend` in Phase 10). Finish and test each backend phase incrementally through Phase 9, build the React client in Phases 10–11, then verify end-to-end and publish the demo. Tick a verification item only after observing the expected result. Keep optional tooling (TypeScript workspaces, ESLint, CI) deferred unless needed later.

**Scope** — One fictional district, 100 synthetic plots and simulated document checks. This portfolio demo has no legal effect. Use no real identities, deeds or payments. Defer parcel subdivision, government integrations and boundary edits after registration.

**Demo goal** — Transfer 25 percentage points of plot P-001 from Ahmed to Ali while preserving Sara’s share. Then show what happens when a second buyer tries to buy the same plot.

## Phase overview

| Phase | Deliverable | Suggested week |
|---|---|---|
| 1 | Project setup | 1 |
| 2 | Authentication and permissions | 1 |
| 3 | Parcel model and seed data | 2 |
| 4 | Boundary validation | 2 |
| 5 | Registration and history | 3 |
| 6 | Search and document review | 3 |
| 7 | Transfer workflow | 4 |
| 8 | Atomic approval and disputes | 4 |
| 9 | Backend regression suite | 5 |
| 10 | React shell and map | 5 |
| 11 | Citizen and staff screens | 6 |
| 12 | End-to-end and performance testing | 7 |
| 13 | Deployment and portfolio handoff | 8 |

Eight weeks is a planning estimate for 3–5 hours per study day. Allow extra time for spatial queries and transaction debugging. The first interview-ready backend milestone is phase 9.

---

## Phase 1 — Project setup

**Goal** — Run the API against a transaction-capable database.

### Development tasks

- [x] Set up simple Express + Mongoose structure with central error handling, transaction helper and `npm test` (`node --test`). *(Optional later: TypeScript workspaces, lint/typecheck.)*
- [x] Run MongoDB as a single-node replica set locally (`docker-compose.yml` on port 27018). Isolate test data (`MONGO_TEST_URI`) and keep secrets out of Git.
- [x] Add `GET /health` and `GET /ready` that pings MongoDB. *(Optional later: run checks in CI.)*

### Verify output

- [x] Stop MongoDB and confirm readiness returns 503. Restart and expect 200.
- [x] Abort a test transaction and confirm no document remains.

---

## Phase 2 — Authentication and permissions

**Goal** — Enforce each role at the API boundary.

### Development tasks

- [ ] Use one expiring HTTP-only session shape (`{ demoId, userId, role }`) from day one so Phase 10 role switching and Phase 13 visitor isolation plug in without rewriting auth.
- [ ] Seed (or lazily provision per `demoId`) Ahmed, Ali and Sara as citizens plus surveyor, officer and approver accounts. Reserve admin for local setup. Include `demoId` in all records, queries and unique keys.
- [ ] Hash passwords, protect writes against CSRF and throttle login attempts. Add `GET /me`, login, logout and a dev/demo role-switch endpoint bound to the visitor's `demoId`. Check roles on every protected route and ignore client-supplied roles and actor IDs.
- [ ] Add Phase 2 integration tests (`node --test`) and Postman requests as you build.

### Verify output

- [ ] Anonymous reads return 401. A citizen calling a staff route receives 403.
- [ ] Log out and replay the old cookie. Expect 401.

---

## Phase 3 — Parcel model and seed data

**Goal** — Create a repeatable fictional neighbourhood.

### Development tasks

- [ ] Store a unique parcel code per demo, GeoJSON Polygon, owners, version, dispute flag and pending transfer ID. Index geometry with 2dsphere and owner IDs for lookup.
- [ ] Store percentages as integer basis points. Reject duplicate owners, fractions of a basis point, nonpositive shares and totals other than 10,000.
- [ ] Generate 100 plots on a grid using a fixed seed. Give Ahmed 60% and Sara 40% of P-001. Freeze P-002 and leave an empty neighbouring area for new registrations.

### Verify output

- [ ] Run the seed twice in a disposable database and confirm identical counts and ownership.
- [ ] Test 9,999 and 10,001 totals. Both must fail.

---

## Phase 4 — Boundary validation

**Goal** — Allow neighbouring plots to touch without double-registering land.

### Development tasks

- [ ] Keep geometry validation to 2–3 small pure helpers (`normalizePolygon`, `validateSimplePolygon`, `hasPositiveOverlap`): accept one simple closed polygon per plot, limit vertices and reject self-intersections, holes, zero area and coordinates outside the demo district.
- [ ] Use longitude then latitude in GeoJSON. Query candidate parcels with `$geoIntersects` and check positive-area intersections with Turf.
- [ ] Test the pure geometry helpers independently from the database using `node --test`, including fixtures for identical shapes and containment.

### Verify output

- [ ] Two rectangles sharing only a corner or edge pass. A narrow overlap fails.
- [ ] Reverse latitude and longitude, draw a bow tie and submit an unclosed ring. Expect clear validation errors.

---

## Phase 5 — Registration and history

**Goal** — Register an initial owner and prevent conflicting approvals.

### Development tasks

- [ ] Surveyor creates a draft. Officer checks initial ownership and approves or rejects with a reason. Keep drafts separate from registered parcels.
- [ ] Inside one transaction update a shared district revision first, recheck overlaps, insert the parcel and append its initial history event. Retry transient write conflicts with a fresh snapshot.
- [ ] Store actor, UTC time, request ID, reason and before/after values for each change. Expose no history update or delete endpoint.

### Verify output

- [ ] Approve two overlapping drafts concurrently. Exactly one parcel is registered.
- [ ] Force history insertion to fail. Confirm registration rolls back and the draft remains pending.

---

## Phase 6 — Search and document review

**Goal** — Give users enough information to review a plot safely.

### Development tasks

- [ ] Add GET /parcels with bounding box, code, pagination and a result cap. Return only geometry and code on the general map.
- [ ] Add owner and staff detail views. Limit buyer access to the relevant transfer summary. Scope every query to the demo session.
- [ ] Generate mock deed and consent documents from templates as lightweight JSON/text snapshots with SHA-256 checksums in MongoDB (no PDF libs or disk files). Record which version the officer reviewed.
- [ ] Add Phase 6 integration tests (`node --test`) and update Postman requests.

### Verify output

- [ ] Ali can see P-001 on the map but cannot fetch its private deed before authorization.
- [ ] Change an ID in a document request. Confirm that another demo’s records remain inaccessible.

---

## Phase 7 — Transfer workflow

**Goal** — Move a proposed sale through explicit decisions.

### Development tasks

- [ ] Implement the transition table in the reference section. Create a transfer and reserve the parcel atomically using a conditional update on pendingTransferId, version and dispute status.
- [ ] Validate current seller, intended buyer and available share. Record the reserved version and document versions. Never accept owner balances from the browser.
- [ ] For each decision check actor and previous state, append an event and release the reservation on cancellation or rejection. Require a rejection reason.

### Verify output

- [ ] Ahmed offers 25% of P-001 to Ali. Ali accepts and the officer verifies. Ownership stays 60/40 until approval.
- [ ] Reject offers of 61%, self-sales, skipped steps and acceptance by Sara. Confirm cancellation permits a fresh offer.

---

## Phase 8 — Atomic approval and disputes

**Goal** — Guarantee one ownership change per approved sale.

### Development tasks

- [ ] In a transaction recheck status, parcel version, reservation, seller balance, document versions and freeze flag. Debit and credit shares, clear the reservation, advance the version and write the transfer and history together.
- [ ] Use unique request keys scoped to actor and action. Replay the stored result for identical retries and reject changed payloads under the same key.
- [ ] Let an officer freeze a parcel with a reason. Cancel any pending transfer and release its reservation in that transaction. Require an approver to resolve the dispute. A new transfer starts from scratch.

### Verify output

- [ ] After approval Ahmed owns 35%, Sara 40% and Ali 25%. Retrying never credits Ali twice.
- [ ] Freeze before approval and confirm no sale. Inject failure after updating balances and verify every write rolls back.

---

## Phase 9 — Backend regression suite

**Goal** — Prove the API works without React.

### Development tasks

- [ ] Expand the per-phase `node --test` integration suites against the test replica set to cover every transition with allowed and forbidden roles.
- [ ] Race 20 different purchase requests for one parcel. Race distinct approvals and dispute creation against approval. Assert valid serialized outcomes.
- [ ] Save the API/Postman collection and a script that starts with fresh fixtures and completes a sale.

### Verify output

- [ ] Exactly one reservation wins. Every completed sale has one ownership event and shares total 10,000.
- [ ] Run the full suite from a clean test database (`MONGO_TEST_URI`). Confirm tests cannot connect to the production/dev database.

---

## Phase 10 — React shell and map

**Goal** — Make the registry explorable.

### Development tasks

- [ ] Scaffold a lean React client (Vite) with role-aware navigation, session expiry handling and a fictional-data banner. Wire the role switcher directly to Phase 2's `demoId`-scoped session endpoint.
- [ ] Use React Leaflet with an included fictional street layer and parcel GeoJSON. Add search, parcel selection, loading, empty and error states.
- [ ] Build the surveyor drawing form with area preview, owner allocation and server validation feedback. Add the officer draft queue.

### Verify output

- [ ] Find P-001 by code and select the same plot on the map. Confirm the view works without external tiles.
- [ ] Submit an overlapping draft and preserve the drawing for correction.

---

## Phase 11 — Citizen and staff screens

**Goal** — Complete a sale entirely in the browser.

### Development tasks

- [ ] Create My Properties, offer form, buyer inbox and a timeline showing the next authorized action.
- [ ] Build review screens for document versions, rejection reasons, share changes and final approval. Show a separate dispute queue.
- [ ] Disable duplicate submissions, reuse retry keys and refresh stale data on 409. Provide a printable fictional receipt.

### Verify output

- [ ] Complete the sample sale across roles. Check new balances and the ownership timeline after refresh.
- [ ] Open two tabs. Freeze in one and attempt approval in the other. Show the conflict without changing balances.

---

## Phase 12 — End-to-end and performance testing

**Goal** — Collect reproducible evidence for interviews.

### Development tasks

- [ ] Use Playwright for registration, sale, rejection, dispute and unauthorized access. Test keyboard navigation and a phone viewport.
- [ ] Locally generate 10,000 plots. Run k6 against map and lookup endpoints with 10 users for 60 seconds. Record hardware, p95 latency, errors and query plans.
- [ ] Compare indexed and unindexed reads on disposable data. Fix slow queries and capture actual results in the README.

### Verify output

- [ ] Repeat the suite from a fresh seed. All critical paths pass and no private fields appear in public responses.
- [ ] Confirm the map requests only the current viewport and caps oversized queries. Keep load tests off public hosting.

---

## Phase 13 — Deployment and portfolio handoff

**Goal** — Provide a safe public demo that recruiters can reset.

### Development tasks

- [ ] Serve the built React app and Express API from one free web service with a free MongoDB replica set. Verify current quotas and transaction support before choosing hosts.
- [ ] Issue a random session per visitor. Bind role selection to that visitor’s fictional accounts. Scope indexes, files, history and writes to that session. Never expose global reset or admin credentials.
- [ ] Limit active sessions, request sizes and writes. Expire demo records using TTL indexes and deny expired sessions immediately. Keep no user data on local disk.

### Verify output

- [ ] Open two private browser sessions. Complete a sale in one, verify isolation, reset only that session and repeat after a cold start.
- [ ] Publish the demo URL, setup instructions, API collection, architecture diagram, measured results and a two-minute walkthrough. Confirm no paid API is required.

---

## Reference — Transfer rules

| Current state | Who acts | Action | Next state |
|---|---|---|---|
| No open transfer | Current owner | Offer a share | Awaiting buyer |
| Awaiting buyer | Named buyer | Accept | Awaiting review |
| Awaiting review | Officer | Verify documents | Awaiting approval |
| Awaiting approval | Approver | Commit transfer | Completed |
| Awaiting buyer | Seller | Cancel | Cancelled |
| Any pending stage | Assigned decision maker at that stage | Decline with reason | Rejected |
| Any pending stage | Officer | Freeze parcel | Cancelled |

Only one pending transfer per plot, even for fractional shares. The seller, buyer, reviewer and approver must be distinct accounts. Completed, rejected and cancelled transfers are final. If documents change, cancel the request and start a fresh review. Freeze and approval both write to the same parcel. If approval commits first, freezing afterwards preserves that completed sale.

## Reference — Sample acceptance test

| Owner | Before | Change | After |
|---|---:|---:|---:|
| Ahmed | 6,000 | −2,500 | 3,500 |
| Sara | 4,000 | 0 | 4,000 |
| Ali | 0 | +2,500 | 2,500 |
| Total basis points | 10,000 | 0 | 10,000 |

Use 400 for malformed input, 401 for missing authentication, 403 for forbidden actions, 404 for records outside the visitor’s scope, 409 for state conflicts and 422 for invalid geometry or share amounts. Return a stable error code and a readable message.

## Free demo constraints

Use a bundled fictional map so the demo works without a tile provider. Keep document snapshots small and generate printable pages in the browser. Evaluate Render Free and MongoDB Atlas Free at deployment time. Free quotas can change and sleeping services can delay the first request. Keep a local Docker setup and a short recording available.

