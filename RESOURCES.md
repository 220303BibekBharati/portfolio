# Private Resources area (`/resources`)

The resources page is locked by a Cloudflare Pages Function (`functions/resources/_middleware.js`).
Uploaded HTML files are stored in Cloudflare KV, **not** in this repository, so they stay private
even though the repo is public.

## One-time setup (Cloudflare dashboard)

1. **Workers & Pages → KV → Create namespace**, e.g. `portfolio-resources`.
2. **Workers & Pages → (this Pages project) → Settings → Bindings → Add → KV namespace**
   - Variable name: `RESOURCES_KV`
   - Namespace: `portfolio-resources`
3. **Settings → Variables and Secrets → Add** (type: *Secret*)
   - `RESOURCES_PASSWORD` = a long password only you know
   - optional `SESSION_SECRET` = any long random string
4. Redeploy (Deployments → latest → Retry deployment) so the bindings take effect.

Add the binding and secrets to the **Production** environment (and Preview if you use preview URLs).

## Using it

- Go to `/resources/`, enter the password (stays unlocked on that device for 14 days; **Lock** logs out).
- Pick or type a topic, choose one or more `.html` files, upload.
- Each file is hosted at `/resources/view/<topic>/<file-name>` and only opens while unlocked.
- Uploading a file with the same name into the same topic replaces it.
- Changing `RESOURCES_PASSWORD` signs out every device.

Uploaded pages run in a sandbox (scripts work, but `localStorage`/cookies are unavailable to them).
