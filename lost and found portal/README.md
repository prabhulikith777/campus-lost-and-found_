# Found on Campus — Sai University Lost and Found Portal

A responsive full-stack individual project for **Web Technology and Internet Programming, B.Tech CSE, AY 2026–27**. It uses HTML, CSS and JavaScript in the browser, Node.js + Express for REST APIs, and SQLite for persistent relational data.

## Run locally

Requirements: Node.js 22.5 or newer and npm (the server uses Node's built-in SQLite module).

1. Copy `.env.example` to `.env`. Set a unique `SESSION_SECRET` and change the admin password.
2. Install packages: `npm install`
3. Start the app: `npm start` (or `npm run dev` for Node's watch mode).
4. Open `http://localhost:3000`.

On first start the app creates `data/campus.sqlite`, a persistent session store at `data/sessions.json`, and 10 sample listings. Demo account: `aarav@sai.edu` / `DemoPass123!`. Admin account defaults to `admin@saiuniversity.edu.in` / `ChangeMe123!`, or uses the values in `.env`. Seed users are created only when the database has no users. Delete `data/campus.sqlite*` to reset local demo data.

## Features

- Responsive community board with keyword, category, location, listing type, and date-order filters.
- Registration, login, logout, persistent HTTP-only same-site session cookies, and protected routes.
- Lost/found listing CRUD with server-side validation and optional image upload (PNG, JPEG, WebP, GIF; 4 MB maximum).
- Claim submission, duplicate-claim protection, listing-owner claim review, and status transitions.
- User dashboard for personal listings and claims; administrator dashboard with user/listing/claim counts.
- SQLite schema uses foreign keys, unique constraints, status checks, and indexes. Passwords use bcrypt hashes.
- Helmet security headers, parameterized SQL, file-size and MIME checks, and consistent API errors.
- Extra feature: filter by campus location and sort listings oldest/newest.

## API quick reference

All endpoints use JSON except `POST /api/items`, which accepts JSON or `multipart/form-data` with optional `image`. Authentication uses a session cookie; Postman keeps it automatically.

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Service health |
| POST | `/api/auth/register` | Public | Create account (`name`, `email`, `password`) |
| POST | `/api/auth/login` | Public | Start session (`email`, `password`) |
| POST | `/api/auth/logout` | Public | End session |
| GET | `/api/auth/me` | Public | Current user (`user: null` when signed out) |
| GET | `/api/items?q=&category=&location=&type=&status=&sort=` | Public | Search/filter listings |
| GET | `/api/items/:id` | Public | Read listing |
| POST | `/api/items` | User | Create listing |
| PATCH | `/api/items/:id` | Owner/admin | Update listing fields or status |
| DELETE | `/api/items/:id` | Owner/admin | Delete listing |
| POST | `/api/items/:id/claims` | User | Submit claim (`message`, 10–1000 chars) |
| PATCH | `/api/claims/:id` | Listing owner/admin | Review claim (`status: approved|rejected`) |
| GET | `/api/dashboard` | User | Own listings and claims |
| GET | `/api/admin/stats` | Admin | Basic statistics |
| GET | `/api/admin/claims` | Admin | All claims |

Use `postman/Campus-Lost-and-Found.postman_collection.json` in Postman. Set `baseUrl` if needed and run the collection in order. It contains 17 requests and checks successful responses, invalid input, listing retrieval/update, claim submission and owner review, logout, and unauthorized/forbidden access. Claim test item ID 3 is a seeded found listing; if demo data was edited, choose an open listing owned by another account. Save the Postman Collection Runner results or screenshots for submission evidence.

## Suggested deployment

Deploy on an instructor-approved Node host that supports a persistent disk. Set `NODE_ENV=production`, `SESSION_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. Keep `data/` on persistent storage because it contains the database and sessions; keep `uploads/` persistent if image uploads are enabled. Use HTTPS. Do not commit `.env`, database files, or uploaded student images. Check that your chosen host permits SQLite and persistent local storage before deploying; otherwise migrate the same schema to the instructor-approved hosted database.

## Project report and submission

The prescribed Sai University report template was not included with the project files. Transfer the following project-specific content into the current School of Computing and Data Science report format: objective/problem statement; user and administrator requirements; architecture (browser → REST API → SQLite); ER model (users 1—many items, users 1—many claims, items 1—many claims); schema/security; UI/API implementation; screenshots; the Postman collection run and results; deployment URL; conclusion; references; and the required AI-use disclosure. Take screenshots of the home page, filtered listings, report form, login, dashboard, admin dashboard, and Postman results. Record your actual deployment URL and individual contributions before submission.

## GitHub

Initialize a Git repository, commit source and the Postman collection, then push it to your individual GitHub repository. Check `.gitignore` before committing. Use your instructor-approved host to deploy and add the live URL to your final report/README.
