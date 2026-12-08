/* Analisis export chat WhatsApp -> data wrapped */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'raw', 'chat.txt');
const OUT_DIR = path.join(__dirname, '..');

const raw = fs.readFileSync(SRC, 'utf8');
const lines = raw.split(/\r?\n/);

const LINE_RE = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[ ,]+(\d{1,2})[.:](\d{2})\s+-\s+([\s\S]*)$/;
const MEDIA_RE = /^<(Media tidak disertakan|Video note omitted|Media omitted)>$/i;
const EDITED_TAG = /<Pesan ini diedit>/g;

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const messages = [];
const systemEvents = [];

function pad(n) { return String(n).padStart(2, '0'); }

for (const line of lines) {
  const m = line.match(LINE_RE);
  if (!m) {
    if (messages.length && line.trim()) {
      messages[messages.length - 1].lines.push(line);
    }
    continue;
  }
  let [, d, mo, y, hh, mm, rest] = m;
  y = y.length === 2 ? '20' + y : y;
  const ts = new Date(+y, +mo - 1, +d, +hh, +mm);
  if (isNaN(ts)) continue;

  const clean = rest.replace(/^\u200e/, '');
  const authMatch = clean.match(/^([^:]{1,80}?):\s([\s\S]*)$/);

  if (!authMatch) {
    systemEvents.push({ ts, text: clean });
    continue;
  }
  messages.push({
    ts,
    author: authMatch[1],
    lines: [authMatch[2]],
  });
}

// gabungkan body & buang metadata
for (const msg of messages) {
  msg.body = msg.lines.join('\n').replace(EDITED_TAG, '').trim();
  msg.media = MEDIA_RE.test(msg.body);
  msg.deleted = /^(Pesan ini dihapus|Anda menghapus pesan ini)$/i.test(msg.body);
  msg.text = msg.body
    .replace(MEDIA_RE, '')
    .replace(/@\u2068[^\u2069]*\u2069/g, ' ')
    .replace(/@\S+(?:\s\(TELU[\s\S]*?\))?/g, ' ')
    .replace(/\(TELU\s*-\s*FIT\s*-\s*SIKC\s*-\s*24\)/g, ' ')
    .replace(/\u2068|\u2069/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  msg.minuteOfDay = msg.ts.getHours() * 60 + msg.ts.getMinutes();
  msg.dayKey = `${msg.ts.getFullYear()}-${pad(msg.ts.getMonth() + 1)}-${pad(msg.ts.getDate())}`;
  msg.category = msg.media ? 'media' : msg.deleted ? 'deleted' : msg.text ? 'text' : 'empty';
}

// ===== BASIC COUNTS =====
const real = messages.filter((m) => m.category !== 'empty');
const start = real[0].ts;
const end = real[real.length - 1].ts;

const authorOrder = ['Pauzi', 'Azhfar', 'Fedro', 'Ariq Nayaka'];
function shortName(name) {
  if (/^Pauzi/i.test(name)) return 'Pauzi';
  if (/^Azhfar/i.test(name)) return 'Azhfar';
  if (/^Fedro/i.test(name)) return 'Fedro';
  if (/^Ariq/i.test(name)) return 'Ariq';
  return name;
}
function displayName(name) {
  const s = shortName(name);
  return s;
}

console.log('pesan:', real.length, 'dari', start.toDateString(), 'sampai', end.toDateString());

const byAuthor = new Map();
for (const m of real) {
  const k = displayName(m.author);
  if (!byAuthor.has(k)) byAuthor.set(k, []);
  byAuthor.get(k).push(m);
}

// ===== EMOJI =====
const segmenter = new Intl.Segmenter('id', { granularity: 'grapheme' });
const EMOJI_RE = /\p{Extended_Pictographic}/u;
function extractEmojis(text) {
  const out = [];
  for (const { segment } of segmenter.segment(text)) {
    if (EMOJI_RE.test(segment)) out.push(segment);
  }
  return out;
}

// ===== TEXT NORMALISATION =====
const STOPWORDS = new Set(`yang dan di ke dari untuk pada dengan ini itu aku kamu kita kami gue gua gw lu lo ama sama aja juga tuh sih dong deh ya yah nih kan lah kah pun kok nya udah sudah belum gak ga nggak ngga gk tak tdk tidak bukan ada adalah akan bisa dapat harus mau pengen pingin lagi banget bgt sangat lebih paling kalau kalo klo kaya kayak gitu gini itu apa siapa kapan dimana gimana bagaimana kenapa mengapa berapa mana aja aj sih doang lah mah dah tuh teh euy wkwk wkwkwk haha hehe hehehe hmm hm hmmm oke ok okeh iya iy sip okey yaudah yasudah terus trus biar jadi jdi jadiin buat buatnya bikin bikinnya juga hanya saja tetapi tapi tp tpi kalau2 sehingga maka karena krn sbb sebab oleh olehnya masih udh sdh bgt bngt emang memang mmg pernah sudahnya nanti ntar besok kmrn kemarin sekarang skrg tadi nanti terus ambil nya si sama2 banget2 ajg anying anjing jir bjir anjir anjay asu asw babi tolol goblok kontol memek ngntd ngntot njir asli banget dah tu wkwk wkwkwkwk wknya doang mah cuma cuman hanya melulu doang`.split(/\s+/).filter(Boolean));

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/@\S+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w));
}

function countWords(text) {
  const t = text.trim();
  if (!t) return 0;
  return t.split(/\s+/).length;
}

// ===== AGGREGATES =====
const hourHist = new Array(24).fill(0);
const hourByAuthor = {};
const weekdayHist = [0, 0, 0, 0, 0, 0, 0];
const dayCount = new Map();
const monthCount = new Map();
const monthByAuthor = new Map();
const globalWordCount = new Map();
const globalEmojiCount = new Map();
const pairCount = new Map();
const dayEmoji = new Map();

const totals = { messages: 0, words: 0, chars: 0, media: 0, deleted: 0, emoji: 0, links: 0, questions: 0, exclaim: 0 };

let prevMsg = null;
const gaps = [];
let sessionCount = 1;

for (const m of real) {
  totals.messages++;
  totals.chars += m.body.length;
  if (m.media) totals.media++;
  if (m.deleted) totals.deleted++;
  const emojis = extractEmojis(m.body);
  totals.emoji += emojis.length;
  if (/https?:\/\//.test(m.text)) totals.links++;
  totals.questions += (m.text.match(/\?/g) || []).length;
  totals.exclaim += (m.text.match(/!/g) || []).length;
  const wc = countWords(m.text);
  totals.words += wc;

  hourHist[m.ts.getHours()]++;
  weekdayHist[m.ts.getDay()]++;
  const dk = m.dayKey;
  dayCount.set(dk, (dayCount.get(dk) || 0) + 1);
  if (emojis.length) dayEmoji.set(dk, (dayEmoji.get(dk) || 0) + emojis.length);
  const mk = `${m.ts.getFullYear()}-${pad(m.ts.getMonth() + 1)}`;
  monthCount.set(mk, (monthCount.get(mk) || 0) + 1);

  const a = displayName(m.author);
  if (!hourByAuthor[a]) hourByAuthor[a] = new Array(24).fill(0);
  hourByAuthor[a][m.ts.getHours()]++;
  if (!monthByAuthor.has(mk)) monthByAuthor.set(mk, new Map());
  const mb = monthByAuthor.get(mk);
  mb.set(a, (mb.get(a) || 0) + 1);

  const words = tokenize(m.text).filter((w) => !STOPWORDS.has(w));
  for (const w of words) globalWordCount.set(w, (globalWordCount.get(w) || 0) + 1);
  for (const e of emojis) globalEmojiCount.set(e, (globalEmojiCount.get(e) || 0) + 1);

  if (prevMsg) {
    const gapMin = (m.ts - prevMsg.ts) / 60000;
    const p = displayName(prevMsg.author);
    if (gapMin > 45) sessionCount++;
    if (gapMin > 0) {
      gaps.push({ gapMin, from: p, to: a, ts: m.ts });
      if (p !== a) {
        if (!pairCount.has(p)) pairCount.set(p, new Map());
        pairCount.get(p).set(a, (pairCount.get(p).get(a) || 0) + 1);
      }
    }
  }
  prevMsg = m;
}

// ===== PER PERSON =====
const people = [...byAuthor.entries()]
  .map(([name, msgs]) => {
    const wordCount = new Map();
    const emojiCount = new Map();
    const hours = new Array(24).fill(0);
    let words = 0, media = 0, emoji = 0, night = 0, early = 0, questions = 0, longest = 0, longestMsg = null, chars = 0;
    let wkwk = 0, profanity = 0, links = 0, deleted = 0;
    const replyGaps = [];
    let lastOther = null;

    for (const m of msgs) {
      const wc = countWords(m.text);
      words += wc;
      chars += m.body.length;
      if (m.media) media++;
      if (m.deleted) deleted++;
      if (/https?:\/\//.test(m.text)) links++;
      questions += (m.text.match(/\?/g) || []).length;
      hours[m.ts.getHours()]++;
      const h = m.ts.getHours();
      if (h >= 0 && h < 5) night++;
      if (h >= 5 && h < 8) early++;
      const em = extractEmojis(m.body);
      emoji += em.length;
      for (const e of em) emojiCount.set(e, (emojiCount.get(e) || 0) + 1);
      for (const w of tokenize(m.text).filter((x) => !STOPWORDS.has(x))) {
        wordCount.set(w, (wordCount.get(w) || 0) + 1);
      }
      if (/wkw+/i.test(m.text)) wkwk++;
      if (/\b(anjing|anying|anjir|anjay|asu|asw|babi|tolol|goblok|kontol|memek|jir|bjir|njir|ngentot|ngntd|bangke)\b/i.test(m.text)) profanity++;
      if (wc > longest) { longest = wc; longestMsg = m; }
    }

    return {
      name,
      messages: msgs.length,
      words,
      chars,
      media,
      emoji,
      night,
      early,
      questions,
      links,
      deleted,
      wkwk,
      profanity,
      avgWords: +(words / msgs.length).toFixed(2),
      topWords: [...wordCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w, c]) => ({ w, c })),
      topEmoji: [...emojiCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([e, c]) => ({ e, c })),
      peakHour: hours.indexOf(Math.max(...hours)),
      hourHist: hours,
      longest,
      longestText: longestMsg ? longestMsg.text.slice(0, 220) : '',
      longestDate: longestMsg ? longestMsg.ts : null,
      firstAt: msgs[0].ts,
      lastAt: msgs[msgs.length - 1].ts,
      totalEmojiKinds: emojiCount.size,
    };
  })
  .sort((a, b) => b.messages - a.messages);

const totalMessages = totals.messages;
const humanMessages = people.filter((p) => p.name !== 'Meta AI').reduce((s, p) => s + p.messages, 0);
for (const p of people) {
  p.pct = +(p.messages / humanMessages * 100).toFixed(1);
  p.avgPerDay = +(p.messages / dayCount.size).toFixed(2);
}

// ===== REPLY SPEED (median) =====
const replyStats = new Map();
let lastByAuthor = new Map();
for (const m of real) {
  const a = displayName(m.author);
  for (const [other, t] of lastByAuthor.entries()) {
    if (other === a) continue;
    const gap = (m.ts - t) / 60000;
    if (gap > 0 && gap <= 360) {
      if (!replyStats.has(a)) replyStats.set(a, []);
      replyStats.get(a).push(gap);
    }
  }
  lastByAuthor.set(a, m.ts);
}
people.forEach((p) => {
  const arr = (replyStats.get(p.name) || []).sort((x, y) => x - y);
  p.medianReply = arr.length ? arr[Math.floor(arr.length / 2)] : null;
  p.replySamples = arr.length;
});

// ===== GLOBAL TOP LISTS =====
const topWords = [...globalWordCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([w, c]) => ({ w, c }));
const topEmojis = [...globalEmojiCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([e, c]) => ({ e, c }));

// ===== DAYS =====
const sortedDays = [...dayCount.entries()].map(([d, c]) => ({ d, c })).sort((a, b) => b.c - a.c);
const busiestDay = sortedDays[0];
const quietest = [...sortedDays].sort((a, b) => a.c - b.c)[0];

function dayLabel(key) {
  const [y, mo, d] = key.split('-').map(Number);
  const dt = new Date(y, mo - 1, d);
  return `${DAYS_ID[dt.getDay()]}, ${d} ${MONTHS_ID[mo - 1]} ${y}`;
}
busiestDay.label = dayLabel(busiestDay.d);
quietest.label = dayLabel(quietest.d);

// streak
const allDays = [...dayCount.keys()].sort();
let bestStreak = { len: 0, end: null, start: null };
let curLen = 0, prevDt = null, runStart = null;
for (const d of allDays) {
  const [y, mo, da] = d.split('-').map(Number);
  const dt = new Date(y, mo - 1, da);
  if (prevDt && (dt - prevDt) / 86400000 === 1) curLen++;
  else { curLen = 1; runStart = d; }
  if (curLen > bestStreak.len) bestStreak = { len: curLen, end: d, start: runStart };
  prevDt = dt;
}

// longest silence
gaps.sort((a, b) => b.gapMin - a.gapMin);
const longestGap = gaps[0];

// ===== MONTHLY SERIES =====
const monthKeys = [...monthCount.keys()].sort();
const monthly = monthKeys.map((k) => {
  const [y, mo] = k.split('-').map(Number);
  const mb = monthByAuthor.get(k) || new Map();
  const by = {};
  for (const p of people) by[p.name] = mb.get(p.name) || 0;
  const top = [...mb.entries()].sort((a, b) => b[1] - a[1])[0];
  return { k, y, m: mo, label: MONTHS_SHORT[mo - 1], count: monthCount.get(k), by, top: top ? top[0] : null };
});

// ===== PAIRS =====
const pairs = [];
for (const [from, map] of pairCount) {
  for (const [to, c] of map) pairs.push({ from, to, count: c });
}
pairs.sort((a, b) => b.count - a.count);
const duoPairs = pairs.filter((p) => p.from < p.to).map((p) => ({
  a: p.from, b: p.to, total: p.count + ((pairCount.get(p.to)?.get(p.from)) || 0),
})).sort((a, b) => b.total - a.total);

// ===== FUN COUNTERS =====
const textAll = real.map((m) => m.text).join('\n');
const funCount = {
  wkwk: (textAll.match(/wkw+/gi) || []).length,
  haha: (textAll.match(/\b(haha|hehe|hihi)+\b/gi) || []).length,
  profanity: (textAll.match(/\b(anjing|anying|anjir|anjay|asu|asw|babi|tolol|goblok|kontol|memek|jir|bjir|njir|ngentot|ngntd|bangke)\b/gi) || []).length,
  greeting: (textAll.match(/\b(pagi|siang|sore|malam|assalamualaikum|halo|hai|woy|woi)\b/gi) || []).length,
  question: (textAll.match(/\?/g) || []).length,
  tugas: (textAll.match(/\b(tugas|tubes|deadline|dline|asesmen|assessment|uts|uas|kuis|quiz|praktikum|laprak|presentasi|kelompok)\b/gi) || []).length,
  makan: (textAll.match(/\b(makan|makanan|lapar|nasi|ayam|geprek|mie|indomie|bakso|kopi|jajan|nongkrong|nongki|gacoan|warteg|kantin)\b/gi) || []).length,
};
// kata paling "toxic" per orang -> handled in people

// ===== GROUP NAME HISTORY =====
const nameHistory = [];
for (const ev of systemEvents) {
  const t = ev.text;
  let mm;
  if ((mm = t.match(/membuat grup "(.+?)"/))) {
    const name = mm[1];
    if (!nameHistory.length || nameHistory[nameHistory.length - 1].name !== name) {
      nameHistory.push({ ts: ev.ts, name, kind: 'create' });
    }
  } else if ((mm = t.match(/mengubah nama grup dari "(.+?)" menjadi "(.+?)"/))) {
    const name = mm[2];
    if (!nameHistory.length || nameHistory[nameHistory.length - 1].name !== name) {
      nameHistory.push({ ts: ev.ts, name, from: mm[1], kind: 'rename' });
    }
  }
}

// ===== RECORD MESSAGES =====
const longestMessage = real
  .filter((m) => m.category === 'text')
  .reduce((best, m) => (m.body.length > best.body.length ? m : best), real[0]);

// ===== SERIALISE =====
const data = {
  generatedAt: new Date().toISOString(),
  group: {
    current: 'penyepong asli tedi ❤️ wowok',
    names: nameHistory.map((h) => ({ name: h.name, date: h.ts.toISOString(), kind: h.kind })),
    createdLabel: `${start.getDate()} ${MONTHS_ID[start.getMonth()]} ${start.getFullYear()}`,
  },
  range: {
    start: start.toISOString(),
    end: end.toISOString(),
    startLabel: `${start.getDate()} ${MONTHS_ID[start.getMonth()]} ${start.getFullYear()}`,
    endLabel: `${end.getDate()} ${MONTHS_ID[end.getMonth()]} ${end.getFullYear()}`,
    days: Math.round((end - start) / 86400000) + 1,
    activeDays: dayCount.size,
  },
  totals: {
    ...totals,
    perDay: +(totals.messages / dayCount.size).toFixed(1),
    perActiveDay: +(totals.messages / dayCount.size).toFixed(1),
    perPerson: +(totals.messages / people.length).toFixed(0),
    avgWordsPerMsg: +(totals.words / totals.messages).toFixed(1),
    sessions: sessionCount,
    charsPerDay: Math.round(totals.chars / dayCount.size),
    booksPages: Math.round(totals.words / 300),
  },
  people: people.filter((p) => p.name !== 'Meta AI'),
  bot: people.find((p) => p.name === 'Meta AI') || null,
  hours: hourHist,
  weekdays: weekdayHist,
  peakHourOverall: hourHist.indexOf(Math.max(...hourHist)),
  peakWeekday: DAYS_ID[weekdayHist.indexOf(Math.max(...weekdayHist))],
  monthly,
  topWords,
  topEmojis,
  fun: funCount,
  busiestDay: { ...busiestDay, byHour: null },
  quietestDay: quietest,
  streak: {
    len: bestStreak.len,
    endLabel: bestStreak.end ? dayLabel(bestStreak.end) : null,
    startLabel: bestStreak.start ? dayLabel(bestStreak.start) : null,
  },
  longestGap: {
    minutes: Math.round(longestGap.gapMin),
    days: +(longestGap.gapMin / 1440).toFixed(1),
    at: longestGap.ts.toISOString(),
    label: `${longestGap.ts.getDate()} ${MONTHS_ID[longestGap.ts.getMonth()]} ${longestGap.ts.getFullYear()}`,
  },
  duo: duoPairs[0],
  duos: duoPairs.slice(0, 4),
  longestMessage: {
    author: displayName(longestMessage.author),
    chars: longestMessage.body.length,
    text: longestMessage.body.slice(0, 600),
    date: longestMessage.ts.toISOString(),
  },
  busiestDayAuthors: (() => {
    const map = new Map();
    for (const m of real) if (m.dayKey === busiestDay.d) {
      const a = displayName(m.author);
      map.set(a, (map.get(a) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([name, c]) => ({ name, c }));
  })(),
};

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'data.json'), JSON.stringify(data, null, 2));
fs.writeFileSync(
  path.join(OUT_DIR, 'data.js'),
  'window.WRAPPED = ' + JSON.stringify(data) + ';\n'
);
console.log('OK ->', path.join(OUT_DIR, 'data.json'));
console.log(JSON.stringify({
  messages: data.totals.messages, words: data.totals.words, chars: data.totals.chars,
  activeDays: data.range.activeDays, days: data.range.days,
  people: data.people.map((p) => [p.name, p.messages, p.pct]),
  topWords: data.topWords.slice(0, 12), topEmojis: data.topEmojis.slice(0, 8),
  busiestDay: data.busiestDay, streak: data.streak, longestGap: data.longestGap,
  duo: data.duo, fun: data.fun, monthly: data.monthly.length,
}, null, 2));
