# Production Order Dashboard

A single-screen board where a manufacturing manager can see production orders, open a new one, and move work from **Pending** to **In Progress** to **Completed**. Each order gets a priority score from its quantity and due date, so the largest and most urgent jobs surface first.

This is a local prototype for SuDu AI’s ERP / MES platform. The Vue app talks to a small Express API, and the API stores orders in SQLite.

Personal notes for discussing the design are in [INTERVIEW_PREP.md](INTERVIEW_PREP.md). That file is not required to run the app.

## Setup

You need **Node.js 22.5 or newer** (this project was built and tested on Node.js 23.5) and npm. The API uses Node’s built-in `node:sqlite` module, so there is no native database driver to compile.

From the project root:

```powershell
npm install
npm run install:all
npm test
npm run dev
```

`npm install` installs the root helper that runs both processes. `npm run install:all` installs the API and the Vue app. `npm test` runs the backend and frontend suites. `npm run dev` starts both.

Open [http://localhost:5173](http://localhost:5173).

The sign-in form is filled with the review account. Choose **Sign in**.

| | |
| --- | --- |
| Username | `manager` |
| Password | `sudu-demo` |
| API | [http://localhost:4000](http://localhost:4000) |
| Health check | [http://localhost:4000/api/health](http://localhost:4000/api/health) |

The dashboard dev server proxies `/api` to port 4000, so the browser only talks to port 5173.

To run the processes separately:

```powershell
npm run dev --prefix backend
npm run dev --prefix frontend
```

### Reseed the database

The API creates `backend/data/orders.db` on first launch and inserts eight sample orders if the table is empty. Stop the API, delete that file, and start again to restore the sample board. The file is gitignored.

### Call the API directly

PowerShell:

```powershell
$login = Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/auth/login -ContentType 'application/json' -Body '{"username":"manager","password":"sudu-demo"}'
Invoke-RestMethod -Uri http://localhost:4000/api/orders -Headers @{ Authorization = "Bearer $($login.token)" }
```

Create, then start an order:

```powershell
$body = @{ productName = 'Test bracket'; quantity = 25; dueDate = '2026-12-20' } | ConvertTo-Json
$created = Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/orders -Headers @{ Authorization = "Bearer $($login.token)" } -ContentType 'application/json' -Body $body
$patch = @{ status = 'In Progress'; version = $created.version } | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "http://localhost:4000/api/orders/$($created.id)" -Headers @{ Authorization = "Bearer $($login.token)" } -ContentType 'application/json' -Body $patch
```

## What the screen does

- Lists orders with **Order ID**, **Product name**, **Quantity**, **Status**, **Due date**, plus a **Priority** score and an update action.
- Creates an order from product name, quantity, and a date picker. New orders start as Pending.
- **Start** moves Pending to In Progress. **Complete** moves In Progress to Completed. Completed orders have no further action.
- Filters by status or overdue, searches by product name, sorts by priority, due date, or newest, and pages the list.
- Summary cards show all, pending, in progress, completed, and overdue counts for the whole plant, not just the current page.
- Works with keyboard, visible focus, labels, and screen-reader names on the status buttons. The layout stacks on a narrow screen.

## Technical choices

**Vue 3, Vite, and Pinia.** Vue 3 is the current Vue line and the brief’s preference. Pinia holds the session and the order list in two stores. Components that only render data, such as the table, take props so they can be tested without the network.

**Express.** The API is a small modular monolith: routes, a service, validators, and the database. That split is the seam you would later lift into its own service. Express 4 is used because its behaviour is familiar and the handlers are synchronous.

**SQLite through `node:sqlite`.** SQLite is the right weight for a single-user prototype: one file, no server to install, and the schema is checked into `backend/src/db/schema.sql`. Node’s built-in driver avoids a native compile step (`better-sqlite3` / `node-gyp`), which often fails on a fresh Windows machine. The cost is a Node 22.5+ requirement, and Node still prints an experimental warning. For a production ERP I would move this module to PostgreSQL and keep the service interface the same.

**JWT for the optional auth requirement.** `POST /api/auth/login` checks one review user and returns a signed token. Order routes require `Authorization: Bearer`. The password comparison hashes both sides and uses `timingSafeEqual`, and repeated failures from the same address are throttled in memory. This is a prototype identity check, not a user directory. Production should use a real identity provider, a hashed password store (argon2 or bcrypt), and a shared limiter such as Redis.

**Priority score.** There is no external model call. A deterministic function scores 0–100 from due-date urgency (65%) and quantity (35%), caps quantity at 1,000 units, and stores the score on write. The board can sort thousands of rows without recomputing the score each time. Bands on screen are Critical (80+), High (60–79), Medium (40–59), and Low (below 40).

**Optimistic concurrency.** Every order has a `version`. A status update must send the version the manager last saw. If two people update the same order, the second write gets `409` and the screen reloads. That matters as soon as more than one planner shares the board.

## Architecture

```text
Browser (Vue 3 + Pinia)
        |  /api  via Vite proxy in development
        v
Express API
  auth route  -> JWT
  order routes -> order service -> validation + priority
                              -> SQLite (orders table)
```

```mermaid
flowchart LR
  manager[Manufacturing manager]
  ui[Vue dashboard]
  pinia[Pinia stores]
  api[Express API]
  rules[Validation and priority]
  db[(SQLite orders)]
  manager --> ui --> pinia --> api
  api --> rules --> db
```

The browser is stateless apart from the token in `sessionStorage`. Any API instance can serve a request once it can see the same database. Today that database is a local file, so you run one API process. The HTTP contract does not have to change when the file becomes PostgreSQL.

### API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Process is up |
| POST | `/api/auth/login` | No | Exchange the review account for a JWT |
| GET | `/api/orders` | Yes | Page of orders, plus plant-wide summary |
| POST | `/api/orders` | Yes | Create a Pending order |
| PATCH | `/api/orders/:id` | Yes | Move status one step forward |

`GET /api/orders` accepts `status`, `overdue`, `q`, `sort` (`priority`, `dueDate`, `newest`), `page`, and `limit` (max 100). The default sort shows open work first, then highest priority, then earliest due date.

Errors use the HTTP status and a JSON body:

```json
{ "error": "The order could not be saved. Check the highlighted fields.", "details": [{ "field": "quantity", "message": "Quantity must be a whole number between 1 and 1,000,000." }] }
```

| Status | When |
| --- | --- |
| 400 | Invalid body, query, or id |
| 401 | Missing or bad token |
| 404 | Unknown order |
| 409 | Stale version, or a status jump the workflow does not allow |
| 429 | Too many failed logins |
| 500 | Unexpected failure, message kept generic |

### Data

```text
orders
  id, product_name, quantity, status, due_date,
  priority_score, version, created_at, updated_at
```

Status is constrained to Pending, In Progress, and Completed. Quantity must be positive. Indexes cover `(status, due_date)` and `priority_score`.

Allowed moves:

```text
Pending -> In Progress -> Completed
```

The brief’s example was a toggle between Pending and In Progress. This board uses a forward workflow instead: a shop-floor order should not silently jump backwards, and Completed has to exist because the list is required to show it. Reopening an order would be a separate, audited action.

Dates are calendar dates (`YYYY-MM-DD`) in the plant timezone, `Asia/Kolkata` by default (`PLANT_TZ`). “Today” is calculated on the server and sent to the UI, so the overdue hint and the overdue count use the same day even if the browser is in another timezone.

Settings live in the environment. See `backend/.env.example`. Defaults are enough for local review; set `JWT_SECRET` before any shared deployment.

## Scalability

The prototype is a modular monolith sized for a pilot line, with the expensive choices already pointed at a larger plant.

- **Read path.** Lists are paged. Sort columns are a whitelist, never string-concatenated from the query. Priority is stored at insert time, so sorting does not recompute a score per row. Summary counts are one aggregate query. Offset pagination is acceptable for the first thousands of rows; past that I would switch to keyset pagination (`WHERE priority_score < ? OR (priority_score = ? AND id > ?)`), because large offsets get slower as the table grows.
- **Write path.** SQLite allows one writer. That is fine for a pilot and the wrong ceiling for a busy factory. PostgreSQL with a connection pool is the next database, not a second copy of SQLite. Status changes are a single conditional update (`WHERE id = ? AND version = ?`), so two managers cannot both “win”.
- **Horizontal API scale.** The process holds no order state. JWT validation is local. Once the database is shared, more API processes can sit behind a load balancer. The in-memory login throttle would move to Redis at the same time, otherwise each process has its own counter.
- **Caching.** The hot board query (open orders, first page, priority sort) can be cached for a few seconds and dropped on any write. I would not cache before measuring; the query is cheap at pilot volume.
- **Module boundary, then a service.** Order rules already sit behind `orderService`. I would keep that module inside the monolith until a second team or a different scaling profile needs it. The extraction is then: an order service with its own database, an API gateway in front, and an outbox table so “order started” is published reliably to scheduling, inventory, and machine execution. Those consumers must not share this table. Inventory decrement and machine dispatch are other bounded contexts, not extra columns on this one.
- **What this schema is not.** It is not a full manufacturing order. A later model would reference a product id, a bill of materials, a routing, and a plant, and status changes would be an append-only history rather than only a current column.

## Testing strategy

Tests protect the rules that are easy to break and expensive to notice on a click-through: score math, input rules, HTTP status codes, the status workflow, and the version conflict. The UI test checks that the required columns render and that the status button behaves. The stores and the live click-path are covered by running the app.

| Suite | What it locks |
| --- | --- |
| `backend/tests/priority.test.js` | Overdue outranks a far date, quantity is capped, an impossible date throws |
| `backend/tests/orderValidator.test.js` | Positive quantity, real calendar dates, status and version shape |
| `backend/tests/orders.api.test.js` | Create, list, auth, forward status move, stale version, illegal jump, missing order |
| `frontend/src/lib/format.spec.js` | Order codes, priority bands, overdue wording |
| `frontend/src/components/OrderTable.spec.js` | Required columns, advance event, completed action disabled |

The API tests use an in-memory database and Supertest, so they do not touch `orders.db`. Run everything with `npm test`.

A later addition would be one browser test for sign-in, create, and start. I would add that before the first shared deployment, not before the rules themselves were tested.

## How this helps automate routine work

A manufacturing manager’s morning still often starts by rebuilding the same picture: which jobs are waiting, which are late, and which large batch should start before a smaller one that is not due yet. This board keeps that picture current. Opening an order, starting it, and closing it are single actions with the record updated for everyone, instead of a spreadsheet edit or a radio call back to planning. The priority score is the first recommendation: the system, not a planner with a highlighter, proposes what deserves attention. SuDu AI’s goal of automating most routine operations is this pattern repeated across the plant. Status chasing, list rebuilding, and “which job is late?” are the repetitive part. People stay on the exceptions: a missing material, a broken fixture, a date the customer moved. Digitizing the form is the start. Scoring the queue, and later starting the next job when the line is free, is how the same feature stops being data entry and becomes the automation.

## Assumptions

- One plant, one review role: manufacturing manager. There is no separate planner or operator permission yet.
- An order is product name, quantity, status, and due date. It is not yet tied to a product master, BOM, routing, or machine.
- Quantity is a positive whole number up to 1,000,000.
- Past due dates are valid. They are how overdue work is recorded.
- Status only moves forward. The button label is Start or Complete, not a back-and-forth toggle.
- The plant day is `Asia/Kolkata` unless `PLANT_TZ` is set. The server’s own timezone is not the plant’s day.
- The priority function is a stand-in for a later model. It does not know customer tier, changeover time, or material shortages.
- The review password is public by design. The form is prefilled so a reviewer can enter the board immediately.
- The token is kept in `sessionStorage` so the single-page app can send it on port 5173 during local development. A production app should use a secure, HTTP-only cookie through a same-site backend and treat cross-site scripting as the threat that session storage does not stop.

## Deployment

There is no live URL. SQLite on a free web dyno loses the file whenever the disk is wiped, so a public deploy of this prototype would look deployed and then forget the orders. The production path is PostgreSQL, then a static host for `npm run build --prefix frontend` with `VITE_API_URL` pointed at the API. I would do that deploy after the database move, not before.

## Project layout

```text
backend/src/index.js                 process entry, seed on empty database
backend/src/app.js                   Express app used by the server and the tests
backend/src/routes                   login and order HTTP
backend/src/services/orderService.js list, create, status change
backend/src/services/priority.js     score from quantity and due date
backend/src/validators               request rules
backend/src/db/schema.sql            table and indexes
frontend/src/stores                  Pinia auth and orders
frontend/src/components              sign-in, board, form, table
```

## AI usage log

Grok, inside Cursor, was the only AI tool used. It was used on 5 December 2026 to draft this prototype from the pre-task brief. The generated code was then installed, run, and tested locally. Two follow-up edits were made while checking the result: summary-card clicks use Vue’s `$emit`, and a newer list request cancels an older in-flight one so a fast filter click cannot paint stale rows. `npm test` after that passed 8 backend tests and 4 frontend tests.

No AI wrote into a running production system. The priority “model” is the deterministic function in `backend/src/services/priority.js`, not a live model API.

### 1. Build the pre-task

**Prompt**

<details>
<summary>Full brief pasted as the prompt</summary>

Full Stack Developer Pre-Task. Build a Production Order Dashboard for SuDu AI’s ERP platform so manufacturing managers can view, create, and update production orders.

Frontend: Vue.js (Vue 3 preferred). One page. Columns: Order ID, Product Name, Quantity, Status (Pending, In Progress, Completed), Due Date. Form: Product Name, Quantity (numeric), Due Date (date picker). A button to update status (the brief’s example was toggling Pending and In Progress). Responsive UI, keyboard access, ARIA labels. Vuex or Pinia.

Backend: Node.js, Express recommended. `GET /api/orders`, `POST /api/orders`, `PATCH /api/orders/:id`. Validate quantity and due date. Lightweight database, SQLite preferred. Proper HTTP errors.

Testing: at least two backend unit tests (create and validation), Jest or Mocha. Optional frontend test. Explain the strategy.

Documentation: setup, technical choices, architecture, scalability (including how the order module could become its own service), assumptions, and one paragraph for non-technical stakeholders on automating 80% of routine operations.

Optional: JWT auth, a mock priority score from quantity and due date, deployment.

Also: a separate markdown file for interview preparation, explaining what the project is and what interviewers are likely to ask, including questions drawn from this project.

</details>

**Relevant output**

The model proposed, and this repo contains, a Vue 3 + Pinia + Vite client and an Express API using `node:sqlite`, with this shape:

- Schema: `orders(id, product_name, quantity, status, due_date, priority_score, version, created_at, updated_at)`, plus indexes on status/due date and priority.
- Priority, stored on write: overdue urgency 100, due today 92, falling to 8 by day 45; quantity contributes up to 35% and is capped at 1,000 units.
- Status workflow Pending → In Progress → Completed, with `version` on `PATCH` so a stale board gets 409.
- JWT login for `manager` / `sudu-demo`, pagination, and plant timezone `Asia/Kolkata`.
- Jest tests for the score, the validator, and the HTTP API; Vitest tests for the table and the date wording.

The score function below is the part of that output that encodes the product rule. It is in `backend/src/services/priority.js` unchanged aside from living next to the date helper.

```js
function computePriorityScore({ quantity, dueDate }, now = new Date(), timeZone = 'Asia/Kolkata') {
  const days = daysUntil(dueDate, now, timeZone);
  let urgency;
  if (days < 0) urgency = 100;
  else if (days === 0) urgency = 92;
  else if (days >= 45) urgency = 8;
  else urgency = Math.round(92 - (days / 45) * 84);

  const quantityFactor = Math.round((Math.min(quantity, 1000) / 1000) * 100);
  const score = Math.round(urgency * 0.65 + quantityFactor * 0.35);
  return Math.max(0, Math.min(100, score));
}
```

**How it was used**

The structure was kept: modular API, forward-only status, write-time priority, and tests around those rules. It was not treated as finished until `npm test` passed. The interview notes in `INTERVIEW_PREP.md` were written so every one of those choices can be explained without opening the chat again.

### 2. Install the stack instead of assuming it

**Prompt**

```text
you have to buld this project from scrath like donwloading vue etc everything
```

**Relevant output**

Install Vue, Pinia, Vite, Vitest, and Vue Test Utils in `frontend`, and Express, JWT, Jest, and Supertest in `backend`, with npm. Do not vendor `node_modules`. Use Node’s built-in SQLite rather than a native module so the install does not need a C++ build chain.

**How it was used**

`npm install` was run in the project root, `backend`, and `frontend`. Vue 3.5, Pinia, Vite 6, Vitest, Express 4, Jest, and Supertest were resolved by npm into those folders. The app is started with `npm run dev`, which runs the API and the Vite server together.
