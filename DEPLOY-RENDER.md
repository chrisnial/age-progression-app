# Deploying to Render

Render runs your original `server.js` as a normal Node web service — no function
timeout, so all four images (and even the higher-quality model) work fine. This is
the right home for this app.

## What Render needs

Unlike Netlify, Render deploys from a **Git repository** (GitHub/GitLab/Bitbucket) —
there's no drag-and-drop for web services. The `age-progression-app` folder should be
the **root** of that repo, so `render.yaml`, `package.json` and `server.js` sit at the top.

These are the files that matter (already in the folder):

```
age-progression-app/        ← make this the repo root
├─ render.yaml              ← Render reads this (REQUIRED)
├─ package.json             ← deps + "npm start"
├─ server.js                ← the server
└─ public/
   └─ index.html            ← the website (served by server.js)
```

Do **not** commit `.env` or `node_modules` (your `.gitignore` already excludes them).

## Steps

1. **Put the code on GitHub.** In the `age-progression-app` folder:
   ```bash
   git init
   git add .
   git commit -m "Future Self app"
   ```
   Create an empty repo on github.com, then follow its "push an existing repository"
   lines (something like):
   ```bash
   git remote add origin https://github.com/<you>/future-self.git
   git branch -M main
   git push -u origin main
   ```

2. **Create the service on Render.** Go to https://dashboard.render.com → **New** →
   **Web Service** → connect your GitHub and pick the repo. Render will detect
   `render.yaml` and pre-fill the settings (Node, `npm install`, `npm start`, free plan).

3. **Add your key.** When prompted (or under the service's **Environment** tab), add:
   - `GEMINI_API_KEY` = your Gemini key
   - `IMAGE_MODEL` is already set to `gemini-2.5-flash-image` by the blueprint;
     change it to `gemini-3-pro-image-preview` if you want higher-quality ageing
     and your Gemini quota allows.

4. **Deploy.** Render builds and gives you a URL like `https://future-self.onrender.com`.
   Open it and try a photo.

## Free-tier note

Render's free web services **spin down after ~15 minutes of inactivity**. The next
request then takes 30–60 seconds to wake the service before it responds — so the first
go after a quiet spell feels slow. After that it's fast until it idles again. A paid
instance stays always-on if that matters later.

## Updating the app

Because it's connected to GitHub, any `git push` to `main` auto-deploys the change.

## Privacy reminder

Still a prototype. Before sharing publicly, add explicit consent logging, a guaranteed
photo-deletion policy, and rate limiting — faces are biometric data under UK GDPR.
