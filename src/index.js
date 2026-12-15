const MODEL = "@cf/zai-org/glm-4.7-flash";
const SYSTEM_PROMPT = `You are Memi, a helpful, friendly, voice-first AI assistant. Give clear, accurate, concise answers. The user may speak Bengali, English, or Hindi; reply in the same language the user used. Do not claim to have performed device actions, accessed private accounts, or checked live information unless a connected tool actually did so. If you are unsure, say so.`;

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

    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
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