# Resources area (`/resources`)

- **Public** – `/resources/`: anyone can browse topics and open uploaded documents.
- **Owner only** – `/resources/admin/`: upload and delete. Login needs the password **and**
  a 6-digit code from an authenticator app (two-factor).

Uploaded HTML files are stored in Cloudflare KV, not in this public repository.
The server code is `functions/resources/_middleware.js`.

## Security

- Password + TOTP two-factor login; each code works only once.
- 5 failed logins from one IP lock it for 15 min, doubling each further failure (max 16 h).
  More than 50 failures per hour across all IPs pauses owner login for the rest of that hour.
- Session cookie: `HttpOnly`, `Secure`, `SameSite=Strict`, HMAC-SHA256 signed, 7-day expiry.
  Changing any secret signs out every device.
- Owner pages can't be framed (clickjacking); POSTs must come from this site (CSRF).
- Uploaded documents run in a sandbox, so a document's scripts can't reach the owner session.
- If any secret is missing or too weak, owner login stays disabled (fails closed).

## Setup (Cloudflare dashboard → Workers & Pages → bibekweb → Settings)

1. **Bindings** → KV namespace `RESOURCES_KV` → `portfolio-resources`.
2. On your own computer run `node tools/setup-2fa.mjs`, add the key to your authenticator app,
   then add these as **Secrets** under **Variables and Secrets** (Production):
   - `RESOURCES_PASSWORD` – at least 12 characters (the script suggests a strong one)
   - `OWNER_TOTP_SECRET` – from the script
   - `SESSION_SECRET` – from the script
3. Redeploy. Sign in at `/resources/admin/`.

Lost your phone? Run the script again and replace `OWNER_TOTP_SECRET`.
