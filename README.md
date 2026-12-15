# Memi AI — Voice-first assistant

Memi is a voice-first web assistant with a responsive interface, browser speech recognition, spoken replies, and a Cloudflare Workers AI chat API.

## Features

- No signup or login screen
- Voice input (browser support required)
- Spoken answers with the browser's speech synthesis
- Bengali, English (India), and Hindi voice-language choices
- Text input fallback
- Recent conversation context held in the current browser tab
- Cloudflare Worker API; the AI model is called server-side, so no model API key is exposed in the page

## Project structure

- `public/index.html` — app interface
- `public/style.css` — responsive styling
- `public/app.js` — voice controls and chat client
- `src/index.js` — Cloudflare Worker API
- `wrangler.toml` — Worker, static assets, and Workers AI binding

## Deploy to Cloudflare

1. Open the Cloudflare dashboard and create a Worker named `memi-ai`, or deploy this repository using the Cloudflare Workers Git integration.
2. Ensure the Worker has a Workers AI binding named **AI**. The Wrangler configuration in this repository declares that binding.
3. Deploy the Worker with the static assets in the `public` directory.
4. Open the deployed Worker URL and test `/api/health`; it should return JSON with `"ok": true`.
5. Open the homepage, allow microphone permission when prompted, and tap the microphone to speak.

You can also deploy from a computer with Wrangler installed:

```bash
npx wrangler deploy
```

## Important notes

- The repository contains the application source; it is **not deployed automatically** just because files were pushed to GitHub.
- Voice recognition depends on browser/device support and may require an internet connection. Use a current browser and HTTPS.
- This first version does not control phone settings or open/send things in other apps. Those capabilities require separate, explicit Android permissions and native app development.
- Chat history is kept in page memory only and is cleared when the page is refreshed or the Clear button is used. It is not stored in Supabase.
- Configure usage limits and monitor Workers AI usage in Cloudflare before sharing the app publicly.
