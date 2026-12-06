# SAI UNIVERSITY
## School of Computing and Data Science
### B.Tech Computer Science · Academic Year 2026–2027

## Campus Lost and Found Portal
**Web Technology and Internet Programming · Individual Project**

**Student:** [Name and register number]  
**Faculty:** [Instructor name]  
**Submission date:** [Date]

> Draft content for transfer into the prescribed Sai University report format. The prescribed template was not present in the supplied workspace. Fill bracketed fields and capture genuine screenshots/test results; do not submit this draft in place of a required official layout.

## Abstract

The Campus Lost and Found Portal is a responsive full-stack web application for reporting lost and found belongings at Sai University. Students can search item listings, create listings, submit claims, and track listing and claim status. Listing owners can review claims, while administrators can view portal statistics and manage listing status. The application uses semantic HTML, CSS and browser JavaScript, a REST API built with Node.js and Express, and SQLite persistence. Passwords are hashed, protected operations use session authentication, and authorization limits listing and claim management to owners or administrators.

## 1. Introduction and objectives

Students may lose personal belongings around campus and people who find them may not know who owns them. The portal provides a shared board for connecting those students. Project objectives are to provide a searchable listing board; support account registration and protected access; record lost/found item details; coordinate claims; provide dashboards for users and administrators; and demonstrate database-backed REST API implementation.

## 2. Requirements

The application supports a home page with recent listings and search; account registration, login and logout; listing submission with item name, category, description, location, date and optional photo; keyword, category, location and type filters; claim submission and owner review; user listing and claim dashboards; and an administrator view with counts and listing status management. Listing images are optional, limited to PNG/JPEG/WebP/GIF and 4 MB. An additional feature is campus-location filtering with oldest/newest sorting.

## 3. System design

### Architecture

The browser renders the responsive interface and uses `fetch` to call Express REST endpoints. Express validates input, checks the authenticated session and role, then reads or writes SQLite. The app stores relational data in `data/campus.sqlite`, session records in a persistent file store, and optional uploaded images in `uploads/`.

### Database design

`users(id, name, email, password_hash, role, created_at)` stores accounts. `items(id, user_id, type, name, category, description, location, item_date, image, status, created_at)` stores listings. `claims(id, item_id, claimant_id, message, status, created_at)` stores claim requests. A user can create many items and claims; an item can receive many claims. Foreign keys enforce relationships, unique email and (item, claimant) constraints prevent duplicates, and status checks constrain valid values.

### Security and validation

Passwords are hashed with bcrypt. Session cookies are HTTP-only and same-site. Helmet sets common security headers. Protected APIs enforce sign-in and role/ownership rules. Express validates listing and claim fields; SQLite queries use bound parameters. Upload size and MIME type are restricted. Deployment must use HTTPS, a strong `SESSION_SECRET`, changed admin credentials, and persistent storage for the database.

## 4. Implementation

The browser uses semantic sections, labels, forms, responsive CSS breakpoints, DOM event handlers, and async/await with the Fetch API. Express provides authentication, listing CRUD, search, claim review, dashboard and administrator routes. SQLite schema setup and ten sample item records are initialized on first run. Details and local run instructions are in `README.md`.

### Screenshots to insert

1. Home page at desktop width: [insert screenshot]
2. Home page at mobile width: [insert screenshot]
3. Search filters and resulting listings: [insert screenshot]
4. Report listing form: [insert screenshot]
5. User dashboard and claim status: [insert screenshot]
6. Admin dashboard: [insert screenshot]
7. Postman collection run summary: [insert screenshot]

## 5. API testing

Import `postman/Campus-Lost-and-Found.postman_collection.json` into Postman and run it against the local or deployed base URL. The collection contains health, listing search, registration/login/logout, protected access, invalid listing and claim input, create/read/update listing, claim submission, dashboard, and forbidden admin access requests. Record actual pass/fail counts and any observed response details here after running it:

| Evidence | Result |
|---|---|
| Postman run date and base URL | [fill in] |
| Requests passed / total | [fill in] |
| Failed requests and fixes | [fill in] |
| Screenshot or exported run | [attach] |

## 6. Deployment

**Hosting provider:** [fill in instructor-approved provider]  
**Application URL:** [fill in after deployment]  
**Database/storage configuration:** [describe persistent disk or approved database]  
**Environment variables configured:** `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_ENV=production`.

The host must support Node.js and persistent storage for SQLite. If the approved platform does not support persistent local files, migrate the schema to an instructor-approved hosted database. Never publish `.env`, session secrets, database files, or private images.

## 7. Results and conclusion

The delivered application provides a persistent campus board, user accounts, listing management, search and filtering, claims, and role-specific dashboards. The ten sample listings make the board usable for demonstration immediately after setup. Before submission, verify the app on the target host, attach screenshots, complete the Postman run, and include the live deployment URL. Potential future improvements include email notifications, finer building taxonomy, and moderation history.

## 8. References

- Node.js documentation, https://nodejs.org/docs/
- Express documentation, https://expressjs.com/
- SQLite documentation, https://www.sqlite.org/docs.html
- MDN Web Docs, HTML/CSS/JavaScript, https://developer.mozilla.org/
- Postman Learning Center, https://learning.postman.com/

## 9. AI-use disclosure

**Draft disclosure — edit to reflect actual use and Sai University policy:** Generative AI assistance was used to scaffold and refine parts of the application source code, user interface, README, Postman collection, and this report draft. I reviewed the generated material and am responsible for understanding, testing, and explaining the submitted work. [Describe any additional AI tools or use, or remove statements that are not accurate.]
