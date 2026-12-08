/* WhatsApp Wrapped — render + navigasi */
(() => {
  const D = window.WRAPPED;
  if (!D) return;

  const nf = new Intl.NumberFormat('id-ID');
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  const color = { Pauzi: 'var(--pauzi)', Azhfar: 'var(--azhfar)', Fedro: 'var(--fedro)', Ariq: 'var(--ariq)' };
  const mono = { Pauzi: 'Pa', Azhfar: 'Az', Fedro: 'Fe', Ariq: 'Ar' };
  const initial = (n) => mono[n] || n.slice(0, 2);
  const MONTH_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  /* ---------- turunan ---------- */
  D.numbers = { night: D.people.reduce((s, p) => s + p.night, 0) };
  D.quietestDay.shortLabel = D.quietestDay.label.replace(/^\w+,\s*/, '');
  const lmDate = new Date(D.longestMessage.date);
  D.longestMessage.when = `${lmDate.getDate()} ${MONTH_ID[lmDate.getMonth()]} ${lmDate.getFullYear()}`;
  const byName = Object.fromEntries(D.people.map((p) => [p.name, p]));

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, html) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  };

  function resolve(path) {
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), D);
  }

  /* ---------- isi teks & angka ---------- */
  $$('[data-text]').forEach((n) => {
    const v = resolve(n.dataset.text);
    if (v != null) n.textContent = v;
  });
  const numEls = $$('[data-num]').map((n) => {
    const raw = resolve(n.dataset.num);
    const val = typeof raw === 'number' ? raw : 0;
    const dec = Number(n.dataset.dec || 0);
    n.dataset.value = val;
    n.textContent = dec ? val.toFixed(dec).replace('.', ',') : nf.format(val);
    return n;
  });

  function countUp(node, to, dur = 900, dec = 0) {
    const fmt = (v) => (dec ? Number(v).toFixed(dec).replace('.', ',') : nf.format(Math.round(v)));
    if (RM.matches) { node.textContent = fmt(to); return; }
    const start = performance.now();
    const from = 0;
    const step = (t) => {
      const p = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    node.textContent = fmt(from);
    requestAnimationFrame(step);
  }

  /* ---------- grafik bulanan ---------- */
  const years = [];
  D.monthly.forEach((m) => {
    let g = years.find((y) => y.year === m.y);
    if (!g) { g = { year: m.y, months: [] }; years.push(g); }
    g.months.push(m);
  });
  $('#chartYears').innerHTML = years
    .map((g) => `<span style="flex:0 0 ${(g.months.length / D.monthly.length) * 100}%">${g.year}</span>`)
    .join('');

  const maxMonth = Math.max(...D.monthly.map((m) => m.count));
  $('#chartPlot').innerHTML = D.monthly
    .map((m, i) => {
      const h = Math.max(2, (m.count / maxMonth) * 100);
      const label = m.m === 1 || m.m === 7 ? `<em>${m.label}</em>` : '';
      return `<div class="bar" style="--h:${h}%;--td:${i * 22}ms" data-tip="${m.label} ${m.y} · ${nf.format(m.count)}"><i></i>${label}</div>`;
    })
    .join('');

  /* ---------- peringkat ---------- */
  const leader = D.people[0].messages;
  $('#rank').innerHTML = D.people
    .map(
      (p, i) => `
      <div class="rank-row">
        <div class="rank-row__top">
          <span class="ava" style="--c:${color[p.name]}">${initial(p.name)}</span>
          <span class="rank-row__name">${p.name}</span>
          <span class="rank-row__pct">${p.pct.toLocaleString('id-ID')}%</span>
          <span class="rank-row__num">${nf.format(p.messages)}</span>
        </div>
        <div class="rank-row__track" style="--c:${color[p.name]}">
          <i style="--w:${(p.messages / leader) * 100}%;--td:${120 + i * 90}ms"></i>
        </div>
      </div>`
    )
    .join('');

  /* ---------- jam ---------- */
  const maxHour = Math.max(...D.hours);
  const peakHour = D.hours.indexOf(maxHour);
  $('#hours').innerHTML = D.hours
    .map((c, h) => {
      const label = h % 3 === 0 ? `<em>${String(h).padStart(2, '0')}</em>` : '';
      return `<div class="hr${h === peakHour ? ' is-peak' : ''}" style="--h:${Math.max(3, (c / maxHour) * 100)}%;--td:${h * 24}ms" title="${String(h).padStart(2, '0')}.00 · ${nf.format(c)} pesan"><i></i>${label}</div>`;
    })
    .join('');

  /* ---------- hari teramai ---------- */
  const dayMax = Math.max(...D.busiestDayAuthors.map((d) => d.c));
  $('#daybreak').innerHTML = D.busiestDayAuthors
    .map(
      (d, i) => `
      <div class="daybreak__row" style="--c:${color[d.name]}">
        <span class="ava" style="--c:${color[d.name]}">${initial(d.name)}</span>
        <div class="daybreak__track"><i style="--w:${(d.c / dayMax) * 100}%;--td:${120 + i * 80}ms"></i></div>
        <span class="daybreak__num">${d.c}</span>
      </div>`
    )
    .join('');

  /* ---------- streak ---------- */
  $('#streakViz').innerHTML = Array.from({ length: D.streak.len }, (_, i) => `<i style="--i:${i}"></i>`).join('');

  /* ---------- emoji ---------- */
  $('#emojiRow').innerHTML = D.topEmojis
    .slice(0, 6)
    .map((e) => `<div class="emojirow__cell"><span>${e.e}</span><b>${nf.format(e.c)}×</b></div>`)
    .join('');

  /* ---------- word cloud ---------- */
  const picks = D.topWords.filter((w) => w.w.length > 1).slice(0, 24);
  const maxWord = picks[0]?.c || 1;
  const rankOf = new Map(picks.map((w, i) => [w.w, i]));
  const scattered = picks.slice().sort((a, b) => ((rankOf.get(a.w) * 7) % picks.length) - ((rankOf.get(b.w) * 7) % picks.length));
  $('#cloud').innerHTML = scattered
    .map((w, pos) => {
      const rank = rankOf.get(w.w);
      const t = Math.pow(w.c / maxWord, 1.4);
      const size = 1 + t * 2.5;
      const alpha = (0.4 + t * 0.6).toFixed(2);
      const hue = rank === 0 ? 'color:var(--green)' : `color:rgba(233,237,239,${alpha})`;
      const rot = rank === 0 ? 0 : (((pos % 5) - 2) * 1.6).toFixed(1);
      return `<span style="--i:${pos};font-size:${size.toFixed(2)}rem;rotate:${rot}deg;${hue}">${w.w}</span>`;
    })
    .join('');
  $('#topWordText').textContent = D.topWords[0].w;
  $('#topWordText').insertAdjacentText('afterend', ` (${nf.format(D.topWords[0].c)}×)`);

  /* ---------- kartu kata andalan ---------- */
  $('#sigCards').innerHTML = D.people
    .map(
      (p) => `
      <article class="card" style="--c:${color[p.name]}">
        <div class="card__who"><span class="ava" style="--c:${color[p.name]}">${initial(p.name)}</span><span>${p.name}</span></div>
        <span class="card__word">${p.topWords[0].w}</span>
        <p class="card__meta">${p.topEmoji[0].e} ${p.topEmoji[0].c}× · rata-rata <b>${p.avgWords.toLocaleString('id-ID')} kata</b> per pesan</p>
      </article>`
    )
    .join('');

  /* ---------- duo ---------- */
  const duo = D.duo;
  $('#duoBox').innerHTML = `
    <div class="duo__face" style="--c:${color[duo.a]}">${initial(duo.a)}</div>
    <span class="duo__x">×</span>
    <div class="duo__face" style="--c:${color[duo.b]}">${initial(duo.b)}</div>
    <div>
      <div class="duo__count">${nf.format(duo.total)}</div>
      <span class="duo__label">kali balas-balasan</span>
    </div>`;

  $('#duoList').innerHTML = D.duos
    .slice(1)
    .map(
      (d) => `<li><span class="duo__dot" style="color:${color[d.a]}"></span>${d.a} &amp; ${d.b}<b>${nf.format(d.total)}</b></li>`
    )
    .join('');

  /* ---------- pesan terpanjang ---------- */
  let quote = D.longestMessage.text.replace(/\s+\n/g, '\n');
  quote = quote.slice(0, 700);
  quote = quote.slice(0, Math.max(quote.lastIndexOf('\n'), 480));
  $('#longestQuote').textContent = quote.replace(/[\s.]+$/, '') + ' …';

  /* ---------- kamu ---------- */
  const me = byName['Ariq'];
  const rank = D.people.findIndex((p) => p.name === 'Ariq') + 1;
  const stats = [
    [nf.format(me.messages), 'pesan dari lu'],
    [me.pct.toLocaleString('id-ID') + '%', `dari seluruh grup · peringkat ${rank}`],
    [me.topWords[0].w, 'kata andalan'],
    [String(me.peakHour).padStart(2, '0') + '.00', 'jam paling aktif'],
    [me.medianReply + ' mnt', 'rata-rata dibalas orang'],
    [nf.format(me.media), 'foto & video lu'],
    [nf.format(me.night), 'pesan lewat tengah malam'],
  ];
  $('#youStats').innerHTML = stats.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');

  /* ---------- nama grup ---------- */
  $('#nameLine').innerHTML = D.group.names
    .map((n) => {
      const d = new Date(n.date);
      return `<li><time>${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}</time><span class="nm">${n.name}</span></li>`;
    })
    .join('');

  /* ---------- slide, rail, progress ---------- */
  const deck = $('#deck');
  const slides = $$('.slide');
  const rail = $('#rail');
  rail.innerHTML = slides
    .map((s, i) => `<button aria-label="${s.dataset.slide}" data-i="${i}"></button>`)
    .join('');
  const dots = $$('button', rail);

  let current = 0;
  function gotoS(i) {
    const idx = Math.max(0, Math.min(slides.length - 1, i));
    deck.scrollTo({ top: slides[idx].offsetTop, behavior: RM.matches ? 'auto' : 'smooth' });
  }
  dots.forEach((d) =>
    d.addEventListener('click', () => gotoS(Number(d.dataset.i)))
  );

  function activate(slide, idx) {
    if (slide._on) return;
    slide._on = true;
    slide.classList.add('is-active');
    $$('[data-num]', slide).forEach((n) => countUp(n, Number(n.dataset.value), 900, Number(n.dataset.dec || 0)));
    current = idx;
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === idx)));
  }

  const io = null; // diganti deteksi berbasis posisi scroll (lebih andal di layar kecil)

  function updateActive() {
    const mid = deck.scrollTop + deck.clientHeight * 0.42;
    let best = 0;
    let bestD = Infinity;
    slides.forEach((s, i) => {
      const c = s.offsetTop + s.offsetHeight * 0.5;
      const d = Math.abs(c - mid);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best === current && slides[best]._on) return;
    slides.forEach((s, i) => {
      if (i !== best) { s.classList.remove('is-active'); s._on = false; }
    });
    activate(slides[best], best);
  }
  slides.forEach((s) => io && io.observe(s));
  updateActive();

  function onScroll() {
    const max = deck.scrollHeight - deck.clientHeight;
    const p = max > 0 ? deck.scrollTop / max : 0;
    $('#progressBar').style.width = (p * 100).toFixed(2) + '%';
    updateActive();
  }
  deck.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  addEventListener('keydown', (e) => {
    if (['ArrowDown', 'PageDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); gotoS(current + 1); }
    if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); gotoS(current - 1); }
  });

  /* ---------- tombol ---------- */
  $('#restart').addEventListener('click', () => gotoS(0));

  const toast = el('div', 'toast');
  document.body.appendChild(toast);
  let toastTimer;
  function say(msg) {
    toast.textContent = msg;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2200);
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }

  $('#copyBtn').addEventListener('click', async () => {
    const t = [
      `WhatsApp Wrapped — ${D.group.current}`,
      `${D.range.startLabel} – ${D.range.endLabel} (${nf.format(D.range.activeDays)} hari aktif)`,
      `${nf.format(D.totals.messages)} pesan · ${nf.format(D.totals.words)} kata · ${nf.format(D.totals.media)} media`,
      D.people.map((p) => `${p.name}: ${nf.format(p.messages)} (${p.pct}%)`).join(' · '),
      `Hari teramai: ${D.busiestDay.label} — ${D.busiestDay.c} pesan`,
      `Kata paling sering: "${D.topWords[0].w}" (${nf.format(D.topWords[0].c)}×)`,
      `Duo terbaik: ${D.duo.a} & ${D.duo.b} (${nf.format(D.duo.total)} balasan)`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(t);
      say('Ringkasan tersalin');
    } catch {
      say(legacyCopy(t) ? 'Ringkasan tersalin' : 'Gagal menyalin — cek izin clipboard');
    }
  });
})();
