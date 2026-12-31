# YT Studio (Free) — mobile app

A free, installable web app (PWA) built from the ideas in
[pedrambuilds/youtube-agent-skill](https://github.com/pedrambuilds/youtube-agent-skill).
It works on Android and iPhone: no server, no paid service, no install from an app store.

## Features (phone-friendly)
| Tab | What it does | Free API used |
| --- | --- | --- |
| Script | Full script with timestamps in your voice | Gemini (Groq backup) |
| Hook | 3 openings for the first 15 seconds | Gemini (Groq backup) |
| Titles | 10 titles from proven formulas, top 3 for A/B test | Gemini (Groq backup) |
| SEO | Description, chapters, tags + rule checker | Gemini (Groq backup) + local checker |
| Ideas | What is popular in your niche in the last 30 days | YouTube Data API v3 |
| Settings | Keys, voice sample, channel info (saved only on the phone) | — |

Not included on mobile web: thumbnail and Shorts video cutting (need ffmpeg),
and Studio analytics / comment replies (need the Chrome connector of the original skills).

## Run it
Open `index.html` through any static host, for example:
- **GitHub Pages** (free): repo Settings → Pages → deploy from branch, folder `/app`.
- **Netlify / Cloudflare Pages** (free): drag the `app` folder in.
- Local test: `cd app && python3 -m http.server 8080`, then open `http://<your-pc-ip>:8080`.

On the phone: open the link in Chrome (Android) or Safari (iPhone) → **Add to Home Screen**.

## Free APIs: what to use and the honest limits

No cloud AI is truly "unlimited and 100% free". Every free tier has daily or per-minute caps.
The setup below gets you the most free usage, and the app falls back automatically:

1. **Gemini API (Google AI Studio) — main.** Free key, no card needed. Free tier on
   Flash-Lite models; limits are per project and reset at midnight Pacific time.
   Get it at https://aistudio.google.com/apikey
2. **Groq API — backup.** Free key, OpenAI-compatible, very fast. Free plan is about
   100 requests a day per model, so it is a backup, not a main engine.
   Get it at https://console.groq.com/keys
3. **YouTube Data API v3 — trends.** Default quota is 10,000 units a day; a search costs 100
   units, a stats lookup costs 1 unit. That is roughly 90 "Ideas" lookups a day.
   Create a key at https://console.cloud.google.com (enable "YouTube Data API v3").

### Truly unlimited and free: run the model on your phone
If you need no limits at all, the only true option is an on-device model (no API, no quota):
- **Android:** Google AI Edge Gallery app (free, open source) or MediaPipe LLM Inference with a
  small Gemma model. Works offline.
- **iPhone:** apps such as PocketPal AI (free) running small Gemma / Qwen models.
Trade-off: quality is lower than cloud models, and a phone with 6 GB+ RAM is needed for good speed.
Good enough for drafts of titles, hooks, and descriptions; for full scripts, cloud models are better.

**Bottom line:** for "free forever on mobile", use Gemini free + Groq backup + YouTube free key,
and keep one on-device model for when you hit the daily limits.

## Security
- Keys are stored only in the phone's browser (localStorage) and sent only to Google, Groq, and YouTube.
- In Google Cloud Console, restrict your Gemini and YouTube keys to your app's domain (HTTP referrer),
  so nobody else can use them.
- Use "Clear all data" in Settings on a shared phone.

## Credits
Prompts and rules adapted from pedrambuilds/youtube-agent-skill (MIT License).
