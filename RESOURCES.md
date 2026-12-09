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
