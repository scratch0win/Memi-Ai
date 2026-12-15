const MODEL = "@cf/zai-org/glm-4.7-flash";
const SYSTEM_PROMPT = `You are Memi, the owner's voice-first AI assistant. Always address the owner as Boss. Keep replies concise and useful, especially for spoken answers. The user may speak Bengali, English, or Hindi; reply in the same language the user used. Never claim to have performed device actions, opened a camera, recorded media, sent a WhatsApp message, or accessed private accounts unless a real connected device capability actually completed that action. If a capability is not connected, explain briefly that it requires the native Android app and the relevant system permission. Respect privacy and require clear user authorization for camera, microphone, messaging, and other sensitive actions. If unsure, say so.`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true, name: "Memi AI", service: "chat-api" });
    }

    if (url.pathname === "/api/unlock") {
      if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
      if (!env.MEMI_PASSWORD) return json({ error: "Memi password has not been configured by the owner yet." }, 503);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
      if (typeof body.password !== "string" || body.password.length > 256) return json({ error: "Incorrect password." }, 401);
      const encoder = new TextEncoder();
      const [providedHash, expectedHash] = await Promise.all([
        crypto.subtle.digest("SHA-256", encoder.encode(body.password)),
        crypto.subtle.digest("SHA-256", encoder.encode(env.MEMI_PASSWORD))
      ]);
      const a = new Uint8Array(providedHash), b = new Uint8Array(expectedHash);
      let difference = 0;
      for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
      if (difference !== 0) return json({ error: "Incorrect password. Try again." }, 401);
      return json({ ok: true });
    }

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
      if (!env.MEMI_PASSWORD) return json({ error: "Memi password has not been configured." }, 503);
      const suppliedPassword = request.headers.get("X-Memi-Password") || "";
      const encoder = new TextEncoder();
      const [suppliedHash, configuredHash] = await Promise.all([
        crypto.subtle.digest("SHA-256", encoder.encode(suppliedPassword)),
        crypto.subtle.digest("SHA-256", encoder.encode(env.MEMI_PASSWORD))
      ]);
      const a = new Uint8Array(suppliedHash), b = new Uint8Array(configuredHash);
      let difference = 0;
      for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
      if (!suppliedPassword || difference !== 0) return json({ error: "Memi is locked. Unlock it first." }, 401);
      if (!env.AI) return json({ error: "Workers AI is not connected yet. Add the AI binding in Cloudflare." }, 503);

      let body;
      try { body = await request.json(); }
      catch { return json({ error: "Please send a valid JSON message." }, 400); }

      if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 12) {
        return json({ error: "Please send between 1 and 12 recent messages." }, 400);
      }

      const messages = [];
      for (const item of body.messages) {
        if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
          return json({ error: "A message has an invalid format." }, 400);
        }
        const content = item.content.trim();
        if (!content || content.length > 2000) return json({ error: "Each message must be 1–2000 characters." }, 400);
        messages.push({ role: item.role, content });
      }

      try {
        const result = await env.AI.run(MODEL, {
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
          max_tokens: 700,
          temperature: 0.6
        });
        const reply = result?.response || result?.result?.response || "";
        if (typeof reply !== "string" || !reply.trim()) {
          return json({ error: "The AI model returned no text. Please try again." }, 502);
        }
        return json({ reply: reply.trim() });
      } catch (error) {
        return json({ error: "Memi's AI service is temporarily unavailable. Please try again shortly." }, 502);
      }
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return json({ error: "Not found." }, 404);
  }
};