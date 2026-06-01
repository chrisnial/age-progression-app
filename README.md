# Future Self — prototype

Upload a photo and an age; see an AI-generated glimpse of yourself in **+5, +10, +15 and +20 years**, each with a short life-stage vignette. Faces are aged with Google's Gemini "Nano Banana" image model; the captions come from a Gemini text model.

This is a working prototype meant to prove the concept on your own machine — not a production, public-facing service (see *Before going public* below).

## What's inside

```
age-progression-app/
├─ server.js        Express backend; calls the Gemini image + text APIs
├─ public/
│  └─ index.html    The whole front end (upload form + results grid)
├─ package.json     Dependencies (express, dotenv)
├─ .env.example     Template for your API key
└─ README.md
```

## Run it (about 5 minutes)

You need [Node.js](https://nodejs.org) version 18 or newer.

1. **Get a Gemini API key** — free to start — at https://aistudio.google.com/apikey

2. **Add your key.** In this folder, copy `.env.example` to `.env` and paste your key:
   ```
   GEMINI_API_KEY=AIza...your_actual_key...
   ```

3. **Install and start.** Open a terminal in this folder and run:
   ```bash
   npm install
   npm start
   ```

4. **Open the app** at http://localhost:3000, upload a clear front-facing photo, enter an age, tick the consent box and click **See my future**. Generating four images takes roughly 20–40 seconds.

## Cost

You pay Google per generated image. Each run makes 4 image calls; at current Nano Banana Pro pricing that's roughly a few cents to ~20p per run. To cut cost, switch to the cheaper model by setting `IMAGE_MODEL=gemini-2.5-flash-image` in `.env`.

## How it works

The browser reads your photo as base64 and POSTs it with your age to `/api/age`. The server fires four image requests in parallel (one per interval), each prompting the model to keep your identity while ageing you to the target age, plus four short text requests for the vignettes. Results come back as data-URL images and render in a grid. Your key stays on the server and is never exposed to the browser.

## Before going public

This prototype deliberately keeps things simple. For a real, hosted version you should add:

- **Consent & data handling** — faces are biometric data under UK GDPR. Log explicit consent, process in memory, never store the image, and state a clear deletion policy.
- **Misuse guards** — prevent uploading photos of other people without consent; consider face-detection to reject non-portrait uploads.
- **Rate limiting / sign-in** — so API costs can't run away.
- **Content safety** — handle blocked or failed generations gracefully (the code already degrades, but you'll want clearer messaging).

## Tuning

- Edit the `prompt` strings in `server.js` to change the ageing style or the tone of the vignettes.
- Change the `INTERVALS` array in `server.js` to use different time jumps.
# age-progression-app
