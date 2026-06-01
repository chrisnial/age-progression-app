// Future Self — age-progression prototype
// Express backend that calls Google's Gemini "Nano Banana" image API to age a
// photo by +5 / +10 / +15 / +20 years, plus a text model for life-stage vignettes.

require("dotenv").config();
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

// Nano Banana Pro = best face consistency. Swap to gemini-2.5-flash-image for a
// cheaper/faster run. Override with IMAGE_MODEL in .env if you like.
const IMAGE_MODEL = process.env.IMAGE_MODEL || "gemini-3-pro-image-preview";
const TEXT_MODEL = process.env.TEXT_MODEL || "gemini-2.5-flash";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// The four points in the future we generate.
const INTERVALS = [5, 10, 15, 20];

// Accept generous JSON bodies (photos arrive as base64 data URLs).
app.use(express.json({ limit: "30mb" }));
app.use(express.static(path.join(__dirname, "public")));

// --- helpers ---------------------------------------------------------------

// Strip the "data:image/...;base64," prefix and return { mimeType, data }.
function parseDataUrl(dataUrl) {
  const match = /^data:(image\/[a-zA-Z+]+);base64,(.+)$/.exec(dataUrl || "");
  if (!match) throw new Error("Photo must be a base64 image data URL.");
  return { mimeType: match[1], data: match[2] };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// POST to a Gemini model with automatic back-off + retry on rate limits (429)
// and transient server errors (503). Returns the parsed JSON response.
async function callGemini(model, body, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      body: JSON.stringify(body),
    });

    if (res.ok) return res.json();

    const detail = await res.text();
    const retryable = res.status === 429 || res.status === 503;
    if (retryable && attempt < retries) {
      // Exponential back-off: 4s, 8s, 16s.
      await sleep(4000 * Math.pow(2, attempt));
      continue;
    }
    const hint =
      res.status === 429
        ? " — you've hit your Gemini quota. Try the cheaper model (set IMAGE_MODEL=gemini-2.5-flash-image in .env) or enable billing."
        : "";
    throw new Error(`Gemini ${res.status}${hint}: ${detail.slice(0, 200)}`);
  }
}

// Call Gemini to produce one aged image. Returns a base64 PNG data URL.
async function generateAgedImage({ mimeType, data }, futureAge, years) {
  const prompt =
    `Photorealistic portrait of the SAME person shown in the provided photo, ` +
    `but realistically aged to ${futureAge} years old (${years} years older than now). ` +
    `Keep their facial bone structure, eye shape, smile and identity clearly recognisable. ` +
    `Apply natural ageing only: skin texture, fine lines, facial volume changes, and ` +
    `age-appropriate hair colour and style. Natural lighting, neutral background, head-and-shoulders framing.`;

  const body = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data } },
        ],
      },
    ],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
  };

  const json = await callGemini(IMAGE_MODEL, body);
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((p) => p.inlineData || p.inline_data);
  const inline = imagePart?.inlineData || imagePart?.inline_data;
  if (!inline?.data) {
    throw new Error("No image returned (the prompt may have been blocked).");
  }
  const outMime = inline.mimeType || inline.mime_type || "image/png";
  return `data:${outMime};base64,${inline.data}`;
}

// Call Gemini text model for a short, warm life-stage vignette.
async function generateVignette(currentAge, futureAge) {
  const prompt =
    `Write a short, warm, plausible vignette (2-3 sentences, second person "you") ` +
    `describing what someone might be doing in life at age ${futureAge}, ` +
    `given they are ${currentAge} now. Keep it grounded, optimistic and universal — ` +
    `no names, no specific places. Just the prose, no preamble.`;

  const body = { contents: [{ parts: [{ text: prompt }] }] };
  let json;
  try {
    json = await callGemini(TEXT_MODEL, body, { retries: 1 });
  } catch {
    return "A new chapter, full of its own quiet milestones.";
  }
  const text = json?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text)
    .filter(Boolean)
    .join(" ")
    .trim();
  return text || "A new chapter, full of its own quiet milestones.";
}

// --- routes ----------------------------------------------------------------

app.post("/api/age", async (req, res) => {
  if (!API_KEY) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not set. Copy .env.example to .env and add your key.",
    });
  }

  try {
    const { photo, age } = req.body;
    const currentAge = parseInt(age, 10);
    if (!photo) return res.status(400).json({ error: "No photo provided." });
    if (!currentAge || currentAge < 1 || currentAge > 110) {
      return res.status(400).json({ error: "Please provide a valid age (1-110)." });
    }

    const image = parseDataUrl(photo);

    // Run intervals one at a time to stay under per-minute rate limits.
    const results = [];
    for (const years of INTERVALS) {
      const futureAge = currentAge + years;
      const imageUrl = await generateAgedImage(image, futureAge, years);
      const vignette = await generateVignette(currentAge, futureAge);
      results.push({ years, futureAge, imageUrl, vignette });
    }

    res.json({ currentAge, results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Something went wrong." });
  }
});

app.listen(PORT, () => {
  console.log(`\n  Future Self running →  http://localhost:${PORT}\n`);
  if (!API_KEY) console.log("  ⚠  No GEMINI_API_KEY found — set it in .env before using.\n");
});
