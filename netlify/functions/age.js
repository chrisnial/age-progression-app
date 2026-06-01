// Netlify Function version of the /api/age endpoint.
// Uses Node's built-in fetch (Netlify runs Node 18+), so no dependencies.
//
// Set GEMINI_API_KEY in the Netlify dashboard (Site settings → Environment
// variables) — do NOT commit your .env file.

const IMAGE_MODEL = process.env.IMAGE_MODEL || "gemini-2.5-flash-image"; // fast/cheap for serverless
const TEXT_MODEL = process.env.TEXT_MODEL || "gemini-2.5-flash";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const INTERVALS = [5, 10, 15, 20];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseDataUrl(dataUrl) {
  const match = /^data:(image\/[a-zA-Z+]+);base64,(.+)$/.exec(dataUrl || "");
  if (!match) throw new Error("Photo must be a base64 image data URL.");
  return { mimeType: match[1], data: match[2] };
}

// Short back-off on rate limits. Kept tight so we stay under the function timeout.
async function callGemini(apiKey, model, body, { retries = 1 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    });
    if (res.ok) return res.json();

    const detail = await res.text();
    if ((res.status === 429 || res.status === 503) && attempt < retries) {
      await sleep(2500);
      continue;
    }
    const hint =
      res.status === 429
        ? " — Gemini quota exceeded. Try IMAGE_MODEL=gemini-2.5-flash-image or enable billing."
        : "";
    throw new Error(`Gemini ${res.status}${hint}: ${detail.slice(0, 200)}`);
  }
}

async function generateAgedImage(apiKey, { mimeType, data }, futureAge, years) {
  const prompt =
    `Photorealistic portrait of the SAME person shown in the provided photo, ` +
    `but realistically aged to ${futureAge} years old (${years} years older than now). ` +
    `Keep their facial bone structure, eye shape, smile and identity clearly recognisable. ` +
    `Apply natural ageing only: skin texture, fine lines, facial volume changes, and ` +
    `age-appropriate hair colour and style. Natural lighting, neutral background, head-and-shoulders framing.`;

  const body = {
    contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data } }] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
  };

  const json = await callGemini(apiKey, IMAGE_MODEL, body);
  const parts = json?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find((p) => p.inlineData || p.inline_data);
  const inline = imagePart?.inlineData || imagePart?.inline_data;
  if (!inline?.data) throw new Error("No image returned (the prompt may have been blocked).");
  const outMime = inline.mimeType || inline.mime_type || "image/png";
  return `data:${outMime};base64,${inline.data}`;
}

async function generateVignette(apiKey, currentAge, futureAge) {
  const prompt =
    `Write a short, warm, plausible vignette (2-3 sentences, second person "you") ` +
    `describing what someone might be doing in life at age ${futureAge}, ` +
    `given they are ${currentAge} now. Keep it grounded, optimistic and universal — ` +
    `no names, no specific places. Just the prose, no preamble.`;
  try {
    const json = await callGemini(apiKey, TEXT_MODEL, { contents: [{ parts: [{ text: prompt }] }] }, { retries: 0 });
    const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join(" ").trim();
    return text || "A new chapter, full of its own quiet milestones.";
  } catch {
    return "A new chapter, full of its own quiet milestones.";
  }
}

exports.handler = async (event) => {
  const json = (status, obj) => ({
    statusCode: status,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(obj),
  });

  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed." });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return json(500, { error: "GEMINI_API_KEY is not set in Netlify environment variables." });

  try {
    const { photo, age } = JSON.parse(event.body || "{}");
    const currentAge = parseInt(age, 10);
    if (!photo) return json(400, { error: "No photo provided." });
    if (!currentAge || currentAge < 1 || currentAge > 110) {
      return json(400, { error: "Please provide a valid age (1-110)." });
    }

    const image = parseDataUrl(photo);

    // Run all four intervals in parallel to stay within the function time limit.
    const results = await Promise.all(
      INTERVALS.map(async (years) => {
        const futureAge = currentAge + years;
        const [imageUrl, vignette] = await Promise.all([
          generateAgedImage(apiKey, image, futureAge, years),
          generateVignette(apiKey, currentAge, futureAge),
        ]);
        return { years, futureAge, imageUrl, vignette };
      })
    );

    return json(200, { currentAge, results });
  } catch (err) {
    return json(500, { error: err.message || "Something went wrong." });
  }
};
