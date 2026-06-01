# Deploying to Netlify

The app has been adapted to run on Netlify: the front end is served as static files and the backend now runs as a Netlify Function (`netlify/functions/age.js`).

## What gets uploaded

Upload the **whole `age-progression-app` folder** (Netlify reads `netlify.toml` to find everything). The files that matter are:

```
age-progression-app/
├─ netlify.toml              ← tells Netlify where things are (REQUIRED)
├─ public/
│  └─ index.html            ← the website
└─ netlify/
   └─ functions/
      └─ age.js             ← the backend (serverless function)
```

**Do NOT upload:**
- `.env` — your key goes in Netlify's dashboard instead (see step 3). Never put the key in any uploaded file.
- `node_modules/` — not needed; the function uses only built-in Node features.
- `server.js` — that's the local-only version; it's ignored by Netlify and harmless to leave in the folder.

## Deploy steps

**Option A — drag & drop (quickest)**

1. Go to https://app.netlify.com → **Add new site** → **Deploy manually**.
2. Drag the entire `age-progression-app` folder onto the upload area.
3. Once the site is created, open **Site settings → Environment variables** and add:
   - Key: `GEMINI_API_KEY`  Value: *your Gemini key*
   - (optional) `IMAGE_MODEL` = `gemini-2.5-flash-image`
4. Trigger a redeploy (**Deploys → Trigger deploy → Deploy site**) so the function picks up the variable.
5. Open your site URL and try it.

**Option B — Netlify CLI**

```bash
npm install -g netlify-cli
cd "age-progression-app"
netlify deploy --prod
# then set the key:
netlify env:set GEMINI_API_KEY your_key_here
netlify deploy --prod
```

## Important: the timeout caveat

Generating four AI images takes time, and Netlify Functions have a hard limit (**10 seconds on the free tier**, up to 26s on paid). The images now run in parallel and use the faster model to fit, but on the free tier a request can still exceed the limit and return a timeout/502.

If you hit timeouts, your options are:

1. **Reduce the workload** — in `netlify/functions/age.js`, change `INTERVALS = [5, 10, 15, 20]` to e.g. `[10, 20]`. Two images comfortably fit.
2. **Upgrade** to a Netlify paid plan for the 26s limit.
3. **Use a long-running host** (Render / Railway) instead, where the original `server.js` runs with no timeout — better suited to this kind of workload.

## Privacy reminder

This is still a prototype. Before sharing it publicly, add explicit consent logging, a guaranteed photo-deletion policy, and rate limiting (faces are biometric data under UK GDPR).
