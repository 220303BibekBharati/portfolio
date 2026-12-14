# Resources area (`/resources`)

One page, two views:

- **Visitors** see the library: topics, search, and every document you uploaded.
- **Owner** (you, after logging in) sees the same page plus the upload panel, delete buttons
  and a **Lock** button. For visitors the server removes these parts before sending the page,
  and upload/delete requests are refused without the owner session.

Log in from the 🔒 icon on the Resources page (or go to `/resources/admin`).
Uploaded HTML files are stored in Cloudflare KV, not in this public repository.
Server code: `functions/resources/_middleware.js`.

## Security

- Password login; 5 wrong attempts from one IP lock it for 15 min, doubling each further failure
  (max 16 h). More than 50 failures per hour from anywhere pauses owner login for that hour.
- Session cookie: `HttpOnly`, `Secure`, `SameSite=Strict`, HMAC-SHA256 signed, 7-day expiry.
  Changing the password signs out every device.
- POSTs must come from this site (CSRF); login screen can't be framed.
- Uploaded documents run in a sandbox, so their scripts can't touch the owner session.

## Setup (Cloudflare → Workers & Pages → bibekweb → Settings)

1. **Bindings** → KV namespace `RESOURCES_KV` → `portfolio-resources`.
2. **Variables and Secrets** → Secret `RESOURCES_PASSWORD` (use a long one).
   Optional Secret `SESSION_SECRET` = any long random string.
3. Redeploy.

## Studio (blog + resources in one place)

The login screen is hidden. It only exists at a private link:

    https://bibekbharati.com.np/resources/login/<ADMIN_PATH>

where `ADMIN_PATH` is a secret you set in Cloudflare (16–128 letters, numbers, `-` or `_`). `/admin`,
`/resources/admin` and every other URL show "page not found", and the login API also requires the key.
If `ADMIN_PATH` is missing or shorter than 16 characters, no login page exists at all.
Changing `ADMIN_PATH` (then redeploying) instantly retires the old link.

- **Blog tab** — write or paste a post in Markdown (or import a `.md`, `.txt` or `.html` file). It is
  turned into the blog design automatically: `# Title`, an `*date | tags*` line, `##` numbered sections
  with a contents sidebar, `> [!KEY]` takeaway boxes, `- **Label:** text` card grids, tables, images and
  a `## References` list. Save as a draft (private) or publish to `/blog/<address>/`.
- **Resources tab** — upload `.html` research files by topic; they appear on `/resources/` in the reader.

Posts are stored in the same `RESOURCES_KV` namespace (`post:<slug>`), so no extra setup is needed.
`functions/blog/_middleware.js` serves published posts and adds them to `/blog/`; drafts are never public.

## Studio security

- 12-hour signed sessions (HMAC-SHA256, HttpOnly, Secure, SameSite=Strict) plus a 30-minute idle auto-lock.
- "Sign out all devices" (Security tab) rotates a session epoch in KV, invalidating every login cookie.
- Sign-ins and failed attempts (time, IP, location, device) are listed in the Security tab.
- Owner pages send a strict nonce-based Content-Security-Policy, HSTS, COOP/CORP and no-framing headers;
  Font Awesome is loaded with Subresource Integrity.
- API POSTs must be same-origin JSON; tampered, forged or over-long cookies are rejected.
- Use a 16+ character passphrase for `RESOURCES_PASSWORD` and set a random `SESSION_SECRET`.

## Studio: Overview and Website tabs (homepage editor)

- **Overview** — everything at a glance: project, post and resource counts, a website check-up
  (missing links, short descriptions, LinkedIn link, Google description length…), your profile,
  projects, latest posts, recent sign-ins and one-click shortcuts.
- **Website** — edit the homepage with a live preview (computer / phone): profile & intro, photo,
  projects (add, edit, reorder, hide, pictures, live + code links), announcement banner, about me,
  skills/labs, education, certifications, contact & social links, main colour, which sections show,
  Google/share text, ticker and terminal. Nothing is public until **Save & publish**.
  Every publish keeps the previous version under **History & undo** (last 15); you can also reset
  to the original built-in homepage.

How it works: the content is saved in `RESOURCES_KV` under `site:content` (history in `site:history`),
so no new setup is needed. `functions/index.js` renders `/` from it with `lib/site-content.js`; if
nothing is saved (or anything fails) the static `index.html` is served. All text is escaped and links,
images, icons and colours are checked on the server, so the editor can't inject code into the site.
