// YT Studio (Free): runs entirely in the phone browser. No server, no paid services.
// Prompts and rules are adapted from github.com/pedrambuilds/youtube-agent-skill (MIT).

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const FIELDS = ['key-gemini', 'model-gemini', 'key-groq', 'model-groq', 'key-yt', 'voice', 'channel'];
const DEFAULTS = { 'model-gemini': 'gemini-3.1-flash-lite', 'model-groq': 'openai/gpt-oss-20b' };

function loadSettings() {
  FIELDS.forEach(f => { $('#' + f).value = localStorage.getItem('yt.' + f) ?? DEFAULTS[f] ?? ''; });
}
function saveSettings() {
  FIELDS.forEach(f => localStorage.setItem('yt.' + f, $('#' + f).value.trim()));
  setStatus('Saved');
}
const cfg = f => localStorage.getItem('yt.' + f) || '';
function setStatus(t) { $('#status').textContent = t; }

// ---------- Tabs ----------
$$('#tabs button').forEach(b => b.onclick = () => {
  $$('#tabs button').forEach(x => x.classList.toggle('active', x === b));
  $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + b.dataset.tab));
});

// ---------- AI with free-tier fallback ----------
const SYSTEM = `You help a YouTuber write. Plain spoken words, no filler like "in today's video" or "before we start".
Be specific and true to the video; never invent numbers, results or quotes.
Write in the creator's voice when a voice sample is given. Keep answers scannable.`;

function voiceBlock() {
  const v = cfg('voice'), c = cfg('channel');
  return (v ? `\nCreator voice sample:\n"""${v}"""` : '') + (c ? `\nChannel info: ${c}` : '');
}

async function askGemini(prompt) {
  const key = cfg('key-gemini'); if (!key) throw new Error('no-gemini');
  const model = cfg('model-gemini') || DEFAULTS['model-gemini'];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.8 }
    })
  });
  if (!r.ok) throw Object.assign(new Error('gemini ' + r.status + ' ' + (await r.text()).slice(0, 200)), { status: r.status });
  const j = await r.json();
  return j.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
}

async function askGroq(prompt) {
  const key = cfg('key-groq'); if (!key) throw new Error('no-groq');
  const model = cfg('model-groq') || DEFAULTS['model-groq'];
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }],
      temperature: 0.8
    })
  });
  if (!r.ok) throw Object.assign(new Error('groq ' + r.status + ' ' + (await r.text()).slice(0, 200)), { status: r.status });
  const j = await r.json();
  return j.choices?.[0]?.message?.content || '';
}

// Try Gemini first; if it has no key or hits its free limit (429), use Groq.
async function ask(prompt) {
  try { return await askGemini(prompt); }
  catch (e) {
    if (e.message === 'no-gemini' || e.status === 429 || e.status >= 500) {
      try { return await askGroq(prompt); }
      catch (e2) { if (e2.message === 'no-groq') throw new Error('Add a Gemini or Groq key in Settings first.'); throw e2; }
    }
    throw e;
  }
}

// ---------- Prompts (from the repo's skills) ----------
const PROMPTS = {
  script: () => `Write a full YouTube video script.
Topic: ${$('#script-idea').value}
Target length: about ${$('#script-len').value} minutes (about 150 spoken words per minute).
Structure: 1) opening (under 15 seconds, confirm the promise of the title), 2) what the video will give the viewer, 3) sections in order, each with a timestamp estimate, 4) payoff, 5) one ask (subscribe or comment question).
Mark B-roll and on-screen text in [brackets]. Plain spoken words only.${voiceBlock()}`,

  hook: () => `Write three different openings for the first 15 seconds of this video (about 40 spoken words each).
Video: ${$('#hook-idea').value}
Give one "Result first", one "Problem first", one "Moment first". For each, state what is on screen in the first second. No greetings.${voiceBlock()}`,

  title: () => `Write TEN YouTube titles for this video, each from a different formula (curiosity gap, number list, how-to, mistake, comparison, outcome, question, etc.).
Each under 60 characters so it shows fully on a phone. Every title must be true to the video; no promise the video does not keep.
Video: ${$('#title-idea').value}
After the list, mark the top three to A/B test and say why in one line each.${voiceBlock()}`,

  seo: () => `Write a YouTube description for this video.
Title: ${$('#seo-title').value}
Length: ${$('#seo-len').value}
Script or transcript: ${$('#seo-script').value || '(not given, work from the title)'}
Rules: first two lines carry the main search phrase in a natural sentence. Then what the video covers. Then three hashtags at the end.
Chapters: first at 0:00, at least three, each at least 10 seconds apart, named the way a viewer would search.
Then 15 tags, total under 450 characters.
Also list the main search phrase and two or three secondary phrases.`,

  ideas: () => `From these recent, popular videos in my niche, find 5 video ideas I can make that are different enough to not copy them but match what viewers already click.
Recent popular videos (title, views, channel):
${ideasCache}
Give each idea: a working title, the angle that is different, and why it should work. No invented stats.${voiceBlock()}`
};

let ideasCache = '';

async function runTask(name) {
  const out = $(name === 'ideas' ? '#out-ideas-ai' : '#out-' + name);
  const btn = document.querySelector(`[data-run="${name}"]`);
  if (name === 'ideas' && !ideasCache) { out.textContent = 'First run "Find what\'s working" to load videos.'; return; }
  out.textContent = 'Writing…';
  if (btn) btn.disabled = true;
  try {
    const text = await ask(PROMPTS[name]());
    out.textContent = text || 'No answer. Try again.';
    if (name === 'seo') out.textContent += '\n\n(Tip: paste the description in the check box below to verify it.)';
  } catch (e) {
    out.textContent = 'Error: ' + e.message;
  } finally { if (btn) btn.disabled = false; }
}
$$('[data-run]').forEach(b => b.onclick = () => runTask(b.dataset.run));

// ---------- Description rules (from seocheck.py) ----------
function toSec(t) { const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; }
function checkDescription(text, lengthStr) {
  const res = [];
  const lines = text.split('\n');
  const first2 = lines.slice(0, 2).join(' ');
  res.push(first2.length <= 150 ? ok(`First two lines are ${first2.length} characters (shown before "...more")`) : bad(`First two lines are ${first2.length} characters; keep the key phrase in the first ~150`));
  const tsRe = /(?:^|\s)((?:\d{1,2}:)?\d{1,2}:\d{2})\b/g;
  const stamps = [...text.matchAll(tsRe)].map(m => m[1]);
  if (!stamps.length) res.push(bad('No chapter timestamps found'));
  else {
    res.push(stamps[0] === '0:00' || stamps[0] === '00:00' ? ok('First chapter at 0:00') : bad(`First chapter is ${stamps[0]}, must be 0:00`));
    res.push(stamps.length >= 3 ? ok(`${stamps.length} chapters`) : bad(`Only ${stamps.length} chapters; need at least 3`));
    const secs = stamps.map(toSec);
    const short = secs.slice(1).some((s, i) => s - secs[i] < 10);
    res.push(short ? bad('A chapter is shorter than 10 seconds') : ok('Chapters are at least 10 seconds apart'));
    const max = lengthStr ? toSec(lengthStr) : null;
    if (max && secs.some(s => s > max)) res.push(bad(`A chapter starts after the video ends (${lengthStr})`));
  }
  const tags = (text.match(/#[\p{L}\p{N}_]+/gu) || []);
  res.push(tags.length === 3 ? ok('Exactly three hashtags') : bad(`${tags.length} hashtags found; use three`));
  res.push(text.length <= 5000 ? ok(`${text.length} characters (limit 5000)`) : bad('Over 5000 characters'));
  return res.join('\n');
}
const ok = t => `✔ ${t}`, bad = t => `✘ ${t}`;
$('[data-check="description"]').onclick = () => {
  $('#chk-seo').textContent = checkDescription($('#seo-check').value, $('#seo-len').value);
};

// ---------- Ideas: what is working on YouTube (YouTube Data API, free quota) ----------
$('#btn-ideas').onclick = async () => {
  const key = cfg('key-yt'), q = $('#ideas-q').value.trim(), out = $('#out-ideas');
  if (!key) { out.textContent = 'Add a YouTube Data API key in Settings.'; return; }
  if (!q) { out.textContent = 'Type a niche keyword first.'; return; }
  out.textContent = 'Searching…';
  try {
    const after = new Date(Date.now() - 30 * 864e5).toISOString();
    const s = await (await fetch('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({
      part: 'snippet', q, type: 'video', order: 'viewCount', publishedAfter: after, maxResults: '10', key
    }))).json();
    if (s.error) throw new Error(s.error.message);
    const ids = (s.items || []).map(i => i.id.videoId).join(',');
    if (!ids) { out.textContent = 'No videos found.'; return; }
    const v = await (await fetch('https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({
      part: 'statistics,snippet', id: ids, key
    }))).json();
    if (v.error) throw new Error(v.error.message);
    const rows = v.items.map(i => ({ t: i.snippet.title, c: i.snippet.channelTitle, n: +i.statistics.viewCount || 0 }))
      .sort((a, b) => b.n - a.n);
    ideasCache = rows.map(r => `- "${r.t}" by ${r.c}: ${r.n.toLocaleString('en-IN')} views`).join('\n');
    out.textContent = ideasCache;
  } catch (e) { out.textContent = 'Error: ' + e.message; }
};

// ---------- Settings ----------
$('#btn-save').onclick = saveSettings;
$('#btn-clear').onclick = () => { if (confirm('Delete all saved keys and text?')) { localStorage.clear(); loadSettings(); setStatus('Cleared'); } };

loadSettings();
setStatus(cfg('key-gemini') || cfg('key-groq') ? 'AI ready' : 'Add a key in Settings');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
