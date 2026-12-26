/**
 * Vercel Serverless Function: 4RFamily Gemini Proxy
 * -------------------------------------------------
 * Pinned to Singapore (sin1) via vercel.json so Google Gemini
 * works from Hong Kong with NO VPN needed.
 *
 * Environment Variables to set in Vercel Project Settings:
 *   - GEMINI_API_KEY : Your Google AI Studio Gemini API key
 *   - PASSCODE       : Optional passcode (defaults to "122516")
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Passcode",
};

export default async function handler(req, res) {
  // Attach CORS headers to every response
  Object.entries(corsHeaders).forEach(([key, value]) => {
    res.setHeader(key, value);
  });

  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  // Health check for browser visits & Settings "Test Connection"
  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      service: "4RFamily Vercel Gemini Proxy (Singapore)",
      hasKey: Boolean(process.env.GEMINI_API_KEY),
    });
  }

  // Only allow POST for worksheet analysis / image generation
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Verify passcode
  const expectedPasscode = process.env.PASSCODE || "122516";
  const providedPasscode = req.headers["x-passcode"] || "";
  if (providedPasscode !== expectedPasscode) {
    return res.status(401).json({ error: "Unauthorized: Invalid passcode" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Server missing GEMINI_API_KEY environment variable" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const isImageMode = body.mode === "image" || req.query.mode === "image";

    // Choose model based on mode: image generation vs. text/vision guide
    const model =
      req.query.model ||
      body.model ||
      (isImageMode ? "gemini-2.5-flash-image" : "gemini-3.5-flash-lite");

    // Build clean Gemini payload (strip custom helper fields)
    const geminiPayload = {
      contents: body.contents || [],
    };

    if (body.generationConfig) {
      geminiPayload.generationConfig = { ...body.generationConfig };
    }

    if (isImageMode) {
      geminiPayload.generationConfig = {
        ...(geminiPayload.generationConfig || {}),
        responseModalities: ["TEXT", "IMAGE"],
      };
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiPayload),
    });

    const data = await geminiRes.json().catch(() => ({}));
    return res.status(geminiRes.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: err.message || "Proxy error" });
  }
}