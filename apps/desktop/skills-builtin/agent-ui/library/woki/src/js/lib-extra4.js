/* woki components — batch four, part two: forms, data, display, feedback and ai. */
(() => {
  const L = window.WOKI_LIB; if (!L) return;
  const ic = (n) => `<i class="hgi hgi-stroke hgi-${n}" aria-hidden="true"></i>`;
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const later = (el, fn, ms) => setTimeout(() => { if (el.isConnected) fn(); }, ms);
  const roll = L.roll;
  const stream = (el, text, done, speed = 26) => { const w = text.split(' '); let k = 0; el.classList.add('typing'); const t = () => { if (!el.isConnected) return; el.textContent = w.slice(0, ++k).join(' '); if (k < w.length) setTimeout(t, speed + Math.random() * speed * 1.5); else { el.classList.remove('typing'); done && done(); } }; t(); };
  const flip = (els, fn) => { const first = new Map(els.map((e) => [e, e.getBoundingClientRect().top])); fn(); els.forEach((e) => { const d = first.get(e) - e.getBoundingClientRect().top; if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: reduce ? 1 : 520, easing: 'cubic-bezier(.2,1,.3,1)' }); }); };

  const items = [
    /* ---------- forms ---------- */
    { id: 'combobox', g: 'forms', n: 'combobox', i: 'search-list-01', d: 'a searchable select. matches are highlighted, arrows move, enter picks, and if nothing fits you can create it.', h: `<div class="ui-cb" data-x="cb">
  <label class="ui-label" for="cb-in">timezone</label>
  <div class="ui-cb-f"><span class="ui-cb-ic">${ic('globe-02')}</span><input id="cb-in" role="combobox" aria-expanded="false" aria-controls="cb-l" aria-autocomplete="list" value="sydney" autocomplete="off" /><button class="ui-cb-x" aria-label="clear">${ic('cancel-01')}</button>${ic('unfold-more')}</div>
  <ul class="ui-cb-l" id="cb-l" role="listbox" hidden></ul>
</div>` },
    { id: 'wheel-picker', g: 'forms', n: 'wheel picker', i: 'clock-01', d: 'scroll wheels like a phone time picker. rows curve away in 3d, snap to the band, and the chosen time reads out below.', h: `<div class="ui-wh" data-x="wh"><div class="ui-wh-w"><span class="ui-wh-band" aria-hidden="true"></span><div class="ui-wh-c" data-k="h" tabindex="0" role="listbox" aria-label="hour"></div><div class="ui-wh-c" data-k="m" tabindex="0" role="listbox" aria-label="minute"></div><div class="ui-wh-c" data-k="p" tabindex="0" role="listbox" aria-label="am or pm"></div></div><p class="ui-wh-o" aria-live="polite"></p></div>` },
    { id: 'stepper-input', g: 'forms', n: 'number stepper', i: 'plus-sign-square', d: 'minus and plus around a rolling number. hold to speed up, limits shake instead of failing silently, and you can type too.', h: `<div class="ui-ns" data-x="ns" data-min="1" data-max="12"><span class="ui-label" id="ns-l">seats</span><div class="ui-ns-c"><button data-d="-1" aria-label="remove a seat">${ic('minus-sign')}</button><span class="ui-ns-v"><span class="ui-roll">3</span><input aria-labelledby="ns-l" inputmode="numeric" value="3" /></span><button data-d="1" aria-label="add a seat">${ic('add-01')}</button></div><p class="ui-ns-p"><span class="ui-roll">57</span> a month</p></div>` },
    { id: 'inline-edit', g: 'forms', n: 'inline edit', i: 'pencil-edit-02', d: 'text that becomes a field in place. enter saves with a tick, escape puts it back, an empty title refuses politely.', h: `<div class="ui-ie" data-x="ie"><p class="ui-label">campaign</p><div class="ui-ie-w"><button class="ui-ie-t"><span>exam week push</span>${ic('pencil-edit-02')}</button><input class="ui-ie-i" hidden aria-label="campaign name" /><span class="ui-ie-ok" aria-hidden="true">${ic('tick-02')}</span></div><p class="ui-ie-m">click the title to rename it</p></div>` },
    { id: 'signature', g: 'forms', n: 'signature pad', i: 'signature', d: 'draw with mouse, pen or finger. strokes are smoothed and thin out when you move fast, like ink. undo and clear included.', h: `<div class="ui-sig" data-x="sig"><div class="ui-sig-pad"><canvas aria-label="signature drawing area"></canvas><span class="ui-sig-x" aria-hidden="true">×</span><span class="ui-sig-line" aria-hidden="true"></span><p class="ui-sig-h">sign here</p></div><div class="ui-sig-a"><button class="ui-btn ui-btn--ghost ui-btn--sm" data-u>${ic('arrow-turn-backward')}undo</button><button class="ui-btn ui-btn--ghost ui-btn--sm" data-c>clear</button><button class="ui-btn ui-btn--sm" data-s disabled>approve and sign</button></div></div>` },

    /* ---------- data ---------- */
    { id: 'bar-chart', g: 'data', n: 'bar chart', i: 'chart-column', d: 'bars that grow in order, a tooltip that follows, and a metric switch that morphs every bar to its new height.', h: `<div class="ui-bar" data-x="bar"><div class="ui-bar-h"><div><p>this week</p><b class="ui-bar-tot"><span class="ui-roll">0</span></b></div><div class="ui-seg ui-seg--sm" role="radiogroup" aria-label="metric"><span class="ui-seg-thumb" aria-hidden="true"></span><button role="radio" aria-checked="true">views</button><button role="radio" aria-checked="false">saves</button></div></div><div class="ui-bar-c" role="img"><div class="ui-bar-g" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="ui-bar-b"></div><p class="ui-bar-tip" aria-hidden="true"></p></div></div>` },
    { id: 'donut', g: 'data', n: 'donut chart', i: 'pie-chart', d: 'segments sweep in, hovering one lifts it and the centre tells you its share. the legend works the same way.', h: `<div class="ui-dn" data-x="dn"><div class="ui-dn-c"><svg viewBox="0 0 120 120" role="img" aria-label="views by platform"></svg><div class="ui-dn-m"><b>1.24m</b><span>views</span></div></div><ul class="ui-dn-l"></ul></div>` },
    { id: 'data-table', g: 'data', n: 'data table', i: 'table', d: 'sortable columns, row selection with a real indeterminate state, and a bulk bar that rises when you pick something.', h: `<div class="ui-dt" data-x="dt"><div class="ui-dt-s"><table><thead><tr><th><input type="checkbox" aria-label="select all" class="ui-dt-all" /></th><th><button data-k="t">post</button></th><th><button data-k="p">platform</button></th><th class="r"><button data-k="v">views</button></th><th class="r"><button data-k="s">saves</button></th><th><button data-k="st">status</button></th></tr></thead><tbody></tbody></table></div><div class="ui-dt-bulk" aria-live="polite"><span><b>0</b> selected</span><button class="ui-btn ui-btn--ghost ui-btn--sm">${ic('archive-02')}archive</button><button class="ui-btn ui-btn--ghost ui-btn--sm">${ic('download-04')}export</button><button class="ui-btn ui-btn--ghost ui-btn--sm" data-clear aria-label="clear selection">${ic('cancel-01')}</button></div></div>` },
    { id: 'kanban', g: 'data', n: 'kanban board', i: 'task-01', d: 'drag cards between columns. a gap opens where the card will land, counts update, and the card tilts while it is in your hand.', h: `<div class="ui-kb" data-x="kb">${[['ideas', '#a1a1aa', [['study timer hook', 'tiktok'], ['founder story', 'linkedin']]], ['drafting', '#f59e0b', [['exam week carousel', 'instagram'], ['streak reminder', 'youtube']]], ['scheduled', '#10b981', [['2am study vlog', 'tiktok']]]].map(([n, c, cards]) => `<section class="ui-kb-col" style="--c:${c}"><h4><i></i>${n}<span>${cards.length}</span></h4><div class="ui-kb-l">${cards.map(([t, p]) => `<article class="ui-kb-c" tabindex="0"><b>${t}</b><em>${p}</em></article>`).join('')}</div></section>`).join('')}</div>` },

    /* ---------- display ---------- */
    { id: 'leaderboard', g: 'display', n: 'leaderboard', i: 'ranking', d: 'a ranked list where rows glide to their new place, scores roll and each row says how far it moved.', h: `<div class="ui-lb" data-x="lb"><div class="ui-lb-h"><b>top posts this week</b><button class="ui-btn ui-btn--outline ui-btn--sm" data-go>${ic('refresh')}next day</button></div><ol class="ui-lb-l"></ol></div>` },
    { id: 'carousel', g: 'display', n: 'carousel', i: 'carousel-horizontal', d: 'swipe, drag, or use the arrows. cards snap into place, and the active dot stretches into a little progress pill.', h: `<div class="ui-car" data-x="car"><div class="ui-car-t" tabindex="0" aria-label="posts">${[['#0f172a', '#6366f1', 'your exam is in 6 hours', '2.1k saves'], ['#4c1d95', '#ec4899', 'study with me, 25 minutes', '1.4k saves'], ['#052e16', '#22c55e', 'the night before the hsc', '980 saves'], ['#7c2d12', '#f59e0b', 'stop rewriting your notes', '3.2k saves'], ['#0c4a6e', '#38bdf8', 'phone in another room', '1.1k saves']].map(([a, b, t, s]) => `<article class="ui-car-c" style="--a:${a};--b:${b}"><span>${ic('play')}</span><b>${t}</b><em>${s}</em></article>`).join('')}</div><div class="ui-car-n"><button data-d="-1" aria-label="previous">${ic('arrow-left-01')}</button><span class="ui-car-d"></span><button data-d="1" aria-label="next">${ic('arrow-right-01')}</button></div></div>` },
    { id: 'activity', g: 'display', n: 'activity feed', i: 'activity-01', d: 'a timeline of what happened, with icons on a thread. new items slide in at the top and older ones load below.', h: `<div class="ui-af" data-x="af"><ol class="ui-af-l"></ol><button class="ui-btn ui-btn--ghost ui-btn--sm" data-more>${ic('arrow-down-01')}show older</button></div>` },

    /* ---------- feedback ---------- */
    { id: 'empty-state', g: 'feedback', n: 'empty state', i: 'inbox', d: 'an empty screen that still helps: a small illustration that floats, one sentence on what goes here, and the next step.', h: `<div class="ui-es"><div class="ui-es-art" aria-hidden="true"><span class="a"></span><span class="b"></span><span class="c">${ic('sparkles')}</span></div><b>no drafts yet</b><p>connect a platform and your first three drafts arrive within the hour.</p><div class="row-h"><button class="ui-btn ui-btn--sm">${ic('link-01')}connect tiktok</button><button class="ui-btn ui-btn--ghost ui-btn--sm">see an example</button></div></div>` },
    { id: 'alerts', g: 'feedback', n: 'alerts', i: 'alert-circle', d: 'inline messages for each kind of news. icons carry the meaning with the colour, actions sit right there, and dismissing collapses the space.', h: `<div class="ui-al" data-x="al">
  <div class="ui-alert" data-t="info">${ic('information-circle')}<div><b>new: schedule in your audience's timezone</b><p>posts now go out at their 7:30pm, wherever they are.</p></div><button aria-label="dismiss">${ic('cancel-01')}</button></div>
  <div class="ui-alert" data-t="ok">${ic('checkmark-circle-02')}<div><b>tiktok connected</b><p>we found 40 videos to learn your style from.</p></div><button aria-label="dismiss">${ic('cancel-01')}</button></div>
  <div class="ui-alert" data-t="warn">${ic('alert-02')}<div><b>you're at 90% of this month's videos</b><p>12 left. upgrade or they pause on the 28th.</p><span class="ui-alert-a"><button class="ui-btn ui-btn--sm">upgrade</button></span></div><button aria-label="dismiss">${ic('cancel-01')}</button></div>
  <div class="ui-alert" data-t="err">${ic('alert-circle')}<div><b>instagram post failed</b><p>the caption is over 2,200 characters.</p><span class="ui-alert-a"><button class="ui-btn ui-btn--outline ui-btn--sm" data-retry>${ic('refresh')}shorten and retry</button></span></div><button aria-label="dismiss">${ic('cancel-01')}</button></div>
</div>` },

    /* ---------- ai ---------- */
    { id: 'ai-thread', g: 'ai', n: 'chat thread', i: 'bubble-chat', d: 'a full conversation: grouped bubbles, a file card, a typing indicator that breathes, and replies that arrive in order.', h: `<div class="ui-th" data-x="th">
  <div class="ui-th-h"><span class="ui-th-av">${ic('ai-chat-02')}</span><span><b>postrush agent</b><em>usually replies in seconds</em></span></div>
  <div class="ui-th-l" aria-live="polite">
    <div class="ui-bub me">can you look at last week?</div><div class="ui-bub me">this one did weirdly well</div>
    <div class="ui-file2 me">${ic('pdf-01')}<span><b>week-46-report.pdf</b><em>284 kb</em></span></div>
    <div class="ui-bub ai">the exam week carousel got 2,104 saves, about 4x your average. people saved it right before bed.</div>
  </div>
  <form class="ui-th-c"><input placeholder="message the agent" aria-label="message" /><button class="ui-send ready" aria-label="send">${ic('arrow-up-02')}</button></form>
</div>` },
    { id: 'ai-permission', g: 'ai', n: 'permission request', i: 'shield-user', d: 'before an agent does something that matters, it asks. what, where, how reversible, and three honest choices. allowing starts an undo window.', h: `<div class="ui-pm" data-x="pm">
  <div class="ui-pm-h"><span class="ui-pm-ic">${ic('sent')}</span><div><p>postrush wants to</p><b>publish 3 posts to tiktok</b></div><span class="ui-pm-risk">${ic('alert-02')}public</span></div>
  <details class="ui-pm-d"><summary>what exactly${ic('arrow-down-01')}</summary><ul><li>${ic('video-01')}your exam is in 6 hours <em>7:30pm</em></li><li>${ic('video-01')}study with me, 25 min <em>8:15pm</em></li><li>${ic('video-01')}phone in another room <em>9:00pm</em></li></ul></details>
  <p class="ui-pm-n">${ic('information-circle')}you can unpublish within 5 minutes. after that, people may have seen it.</p>
  <div class="ui-pm-a"><button class="ui-btn ui-btn--ghost ui-btn--sm" data-a="deny">deny</button><button class="ui-btn ui-btn--outline ui-btn--sm" data-a="once">allow once</button><button class="ui-btn ui-btn--sm" data-a="always">always allow</button></div>
  <div class="ui-pm-r" hidden><span class="ui-pm-ok">${ic('tick-02')}</span><p></p><button class="ui-btn ui-btn--ghost ui-btn--sm" data-undo>undo</button></div>
</div>` },
    { id: 'model-compare', g: 'ai', n: 'compare answers', i: 'git-compare', d: 'two answers side by side, streamed at once. vote first, then the models are revealed, so the choice stays honest.', h: `<div class="ui-mx" data-x="mx">
  <p class="ui-mx-q">${ic('search-01')}write a one-line hook for a study app</p>
  <div class="ui-mx-g"><div class="ui-mx-c"><p class="ui-mx-n"><span>a</span><em>hidden</em></p><p class="ui-mx-t" data-t="a"></p></div><div class="ui-mx-c"><p class="ui-mx-n"><span>b</span><em>hidden</em></p><p class="ui-mx-t" data-t="b"></p></div></div>
  <div class="ui-mx-v" hidden><button class="ui-btn ui-btn--outline ui-btn--sm" data-v="a">${ic('arrow-left-01')}a is better</button><button class="ui-btn ui-btn--ghost ui-btn--sm" data-v="t">tie</button><button class="ui-btn ui-btn--outline ui-btn--sm" data-v="b">b is better${ic('arrow-right-01')}</button></div>
  <button class="ui-btn ui-btn--ghost ui-btn--sm ui-mx-again" data-again hidden>${ic('refresh')}ask again</button>
</div>` },
    { id: 'track-changes', g: 'ai', n: 'suggested edits', i: 'edit-02', d: 'ai edits shown as tracked changes in your text. hover one to accept or reject it, or take them all at once.', h: `<div class="ui-tc" data-x="tc">
  <div class="ui-tc-h"><b><span class="ui-tc-n">3</span> suggestions</b><span><button class="ui-btn ui-btn--ghost ui-btn--sm" data-all="0">reject all</button><button class="ui-btn ui-btn--sm" data-all="1">${ic('tick-02')}accept all</button></span></div>
  <p class="ui-tc-p">our app <span class="ui-sg" tabindex="0"><del>is a very good study app that</del><ins>quietly</ins><span class="ui-sg-b"><button data-a="1" aria-label="accept">${ic('tick-02')}</button><button data-a="0" aria-label="reject">${ic('cancel-01')}</button></span></span> helps students <span class="ui-sg" tabindex="0"><del>study better and get good grades</del><ins>score higher</ins><span class="ui-sg-b"><button data-a="1" aria-label="accept">${ic('tick-02')}</button><button data-a="0" aria-label="reject">${ic('cancel-01')}</button></span></span> in their exams<span class="ui-sg" tabindex="0"><del> by studying</del><ins>, in 20 minutes a day</ins><span class="ui-sg-b"><button data-a="1" aria-label="accept">${ic('tick-02')}</button><button data-a="0" aria-label="reject">${ic('cancel-01')}</button></span></span>.</p>
</div>` },
  ];
  L.items.push(...items);

  function wire(s, toast) {
    /* combobox */
    $$('[data-x="cb"]', s).forEach((w) => {
      const inp = $('input', w), list = $('.ui-cb-l', w), x = $('.ui-cb-x', w);
      let O = ['sydney · gmt+11', 'melbourne · gmt+11', 'brisbane · gmt+10', 'perth · gmt+8', 'auckland · gmt+13', 'singapore · gmt+8', 'tokyo · gmt+9', 'london · gmt+0', 'new york · gmt−5', 'los angeles · gmt−8'], sel = O[0], act = 0, hits = [];
      inp.value = sel;
      const draw = () => { const q = inp.value.trim().toLowerCase(), base = q === sel ? '' : q; hits = O.filter((o) => o.includes(base));
        list.innerHTML = hits.map((o, k) => { const i = base ? o.indexOf(base) : -1; const lab = i >= 0 ? `${o.slice(0, i)}<mark>${o.slice(i, i + base.length)}</mark>${o.slice(i + base.length)}` : o; return `<li role="option" id="cb-o${k}" aria-selected="${o === sel}" class="${k === act ? 'act' : ''}"><span>${lab}</span>${o === sel ? ic('tick-02') : ''}</li>`; }).join('') + (base && !hits.some((o) => o.startsWith(base)) ? `<li role="option" class="ui-cb-new ${hits.length === act ? 'act' : ''}" data-new>${ic('add-01')}add "${inp.value.trim()}"</li>` : '');
        if (!list.children.length) list.innerHTML = '<li class="ui-cb-e">no matches</li>'; inp.setAttribute('aria-activedescendant', 'cb-o' + act); };
      const open = (o) => { list.hidden = !o; inp.setAttribute('aria-expanded', o); w.classList.toggle('open', o); if (o) draw(); };
      const pick = (li) => { if (!li || li.classList.contains('ui-cb-e')) return; if (li.dataset.new !== undefined) { const v = inp.value.trim().toLowerCase(); O = [v, ...O]; sel = v; } else sel = hits[[...list.children].indexOf(li)]; inp.value = sel; open(false); w.classList.remove('picked'); void w.offsetWidth; w.classList.add('picked'); };
      inp.addEventListener('focus', () => { inp.select(); act = Math.max(0, O.indexOf(sel)); open(true); });
      inp.addEventListener('input', () => { act = 0; open(true); });
      inp.addEventListener('keydown', (e) => { const n = list.children.length; if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) open(true); act = (act + 1) % n; draw(); list.children[act]?.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'ArrowUp') { e.preventDefault(); act = (act - 1 + n) % n; draw(); list.children[act]?.scrollIntoView({ block: 'nearest' }); } else if (e.key === 'Enter') { e.preventDefault(); pick(list.children[act]); } else if (e.key === 'Escape') { inp.value = sel; open(false); } });
      list.addEventListener('pointerdown', (e) => { e.preventDefault(); pick(e.target.closest('li')); });
      inp.addEventListener('blur', () => later(w, () => { if (!list.hidden) { inp.value = sel; open(false); } }, 120));
      x.addEventListener('click', () => { inp.value = ''; inp.focus(); open(true); });
    });

    /* wheel picker */
    $$('[data-x="wh"]', s).forEach((w) => {
      const out = $('.ui-wh-o', w), RH = 40;
      const V = { h: Array.from({ length: 12 }, (_, k) => String(k + 1)), m: Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0')), p: ['am', 'pm'] };
      const init = { h: 6, m: 6, p: 1 }; const val = {};
      $$('.ui-wh-c', w).forEach((c) => { const k = c.dataset.k; c.innerHTML = `<div class="ui-wh-pad"></div>${V[k].map((v) => `<span role="option">${v}</span>`).join('')}<div class="ui-wh-pad"></div>`;
        const rows = $$('span', c);
        const paint = () => { const mid = c.scrollTop + c.clientHeight / 2; rows.forEach((r) => { const d = (r.offsetTop + RH / 2 - mid) / RH; const a = Math.max(-1, Math.min(1, d / 3)); r.style.transform = `rotateX(${-a * 70}deg) translateZ(0)`; r.style.opacity = 1 - Math.min(.85, Math.abs(d) * .28); }); const i = Math.round(c.scrollTop / RH); val[k] = V[k][Math.max(0, Math.min(V[k].length - 1, i))]; rows.forEach((r, j) => r.setAttribute('aria-selected', j === i)); out.innerHTML = `posts go out at <b>${val.h}:${val.m} ${val.p}</b>`; };
        c.addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true });
        c.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); c.scrollBy({ top: d * RH, behavior: reduce ? 'auto' : 'smooth' }); });
        rows.forEach((r, j) => r.addEventListener('click', () => c.scrollTo({ top: j * RH, behavior: reduce ? 'auto' : 'smooth' })));
        requestAnimationFrame(() => { c.scrollTop = init[k] * RH; paint(); }); });
    });

    /* number stepper */
    $$('[data-x="ns"]', s).forEach((w) => {
      const min = +w.dataset.min, max = +w.dataset.max, r = $('.ui-ns-v .ui-roll', w), inp = $('input', w), price = $('.ui-ns-p .ui-roll', w), bs = $$('[data-d]', w); let v = 3, hold = 0, rep = 0;
      const set = (n, shake) => { if (n < min || n > max) { if (shake) { w.classList.remove('nope'); void w.offsetWidth; w.classList.add('nope'); } n = Math.max(min, Math.min(max, n)); } v = n; roll(r, String(v)); inp.value = v; roll(price, String(v * 19)); bs[0].disabled = v <= min; bs[1].disabled = v >= max; };
      bs.forEach((b) => { const d = +b.dataset.d; const go = () => set(v + d, true);
        b.addEventListener('pointerdown', () => { go(); let sp = 380; const loop = () => { go(); sp = Math.max(60, sp * .8); rep = setTimeout(loop, sp); }; hold = setTimeout(loop, 420); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => { clearTimeout(hold); clearTimeout(rep); }));
        b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
      w.addEventListener('keydown', (e) => { if (e.target === inp && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); set(v + (e.key === 'ArrowUp' ? 1 : -1), true); } });
      inp.addEventListener('change', () => set(parseInt(inp.value, 10) || min, true));
      set(3);
    });

    /* inline edit */
    $$('[data-x="ie"]', s).forEach((w) => {
      const t = $('.ui-ie-t', w), sp = $('span', t), inp = $('.ui-ie-i', w), m = $('.ui-ie-m', w);
      const edit = () => { inp.value = sp.textContent; inp.style.width = Math.max(120, t.offsetWidth) + 'px'; t.hidden = true; inp.hidden = false; inp.focus(); inp.select(); m.textContent = 'enter to save · esc to cancel'; };
      const done = (save) => { if (save && !inp.value.trim()) { inp.classList.remove('nope'); void inp.offsetWidth; inp.classList.add('nope'); m.textContent = 'a campaign needs a name'; return; } if (save && inp.value.trim() !== sp.textContent) { sp.textContent = inp.value.trim().toLowerCase(); w.classList.remove('saved'); void w.offsetWidth; w.classList.add('saved'); m.textContent = 'saved'; } else m.textContent = 'click the title to rename it'; inp.hidden = true; t.hidden = false; t.focus(); };
      t.addEventListener('click', edit);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(true); } if (e.key === 'Escape') { e.preventDefault(); done(false); } });
      inp.addEventListener('input', () => { inp.style.width = Math.max(120, inp.value.length * 13 + 40) + 'px'; });
      inp.addEventListener('blur', () => { if (!inp.hidden) done(true); });
    });

    /* signature pad */
    $$('[data-x="sig"]', s).forEach((w) => {
      const cv = $('canvas', w), pad = $('.ui-sig-pad', w), signBtn = $('[data-s]', w); let ctx, strokes = [], cur = null;
      const size = () => { const r = pad.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); cv.width = r.width * dpr; cv.height = r.height * dpr; ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); redraw(); };
      const col = () => getComputedStyle(w).getPropertyValue('--ui-fg').trim() || '#18181b';
      const seg = (a, b, c2) => { ctx.beginPath(); ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); ctx.quadraticCurveTo(b.x, b.y, (b.x + c2.x) / 2, (b.y + c2.y) / 2); ctx.lineWidth = b.w; ctx.lineCap = 'round'; ctx.strokeStyle = col(); ctx.stroke(); };
      const drawStroke = (st) => { if (st.length < 3) { if (st[0]) { ctx.beginPath(); ctx.arc(st[0].x, st[0].y, st[0].w / 2, 0, 7); ctx.fillStyle = col(); ctx.fill(); } return; } for (let i = 1; i < st.length - 1; i++) seg(st[i - 1], st[i], st[i + 1]); };
      const redraw = () => { if (!ctx) return; ctx.clearRect(0, 0, cv.width, cv.height); strokes.forEach(drawStroke); w.classList.toggle('has', strokes.length > 0); signBtn.disabled = !strokes.length; };
      const pt = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
      cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); const p = pt(e); p.w = 2.6; cur = [p]; strokes.push(cur); redraw(); });
      cv.addEventListener('pointermove', (e) => { if (!cur) return; const p = pt(e), l = cur[cur.length - 1], d = Math.hypot(p.x - l.x, p.y - l.y), sp = d / Math.max(1, p.t - l.t); if (d < 1.5) return; p.w = Math.max(1.1, Math.min(3.4, l.w * .6 + (3.4 - sp * 1.4) * .4)); cur.push(p); const n = cur.length; if (n >= 3) seg(cur[n - 3], cur[n - 2], cur[n - 1]); w.classList.add('has'); signBtn.disabled = false; });
      const end = () => { cur = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      $('[data-u]', w).addEventListener('click', () => { strokes.pop(); redraw(); }); $('[data-c]', w).addEventListener('click', () => { strokes = []; redraw(); });
      signBtn.addEventListener('click', () => { w.classList.add('signed'); toast('signed', 'contract approved'); later(w, () => w.classList.remove('signed'), 1600); });
      requestAnimationFrame(size); new ResizeObserver(() => w.isConnected && size()).observe(pad);
    });

    /* bar chart */
    $$('[data-x="bar"]', s).forEach((w) => {
      const D = { views: [182, 240, 210, 320, 410, 380, 290], saves: [9.1, 14.2, 11.8, 21.5, 30.4, 26.1, 17.9] }, DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
      const box = $('.ui-bar-b', w), tip = $('.ui-bar-tip', w), tot = $('.ui-bar-tot .ui-roll', w), chart = $('.ui-bar-c', w); let key = 'views';
      box.innerHTML = DAYS.map((d, k) => `<div class="ui-bar-x" style="--k:${k}"><span class="ui-bar-r"><i></i></span><em>${d}</em></div>`).join('');
      const fmt = (v) => key === 'views' ? v + 'k' : v.toFixed(1) + 'k';
      const draw = () => { const vals = D[key], mx = Math.max(...vals) * 1.1; $$('.ui-bar-x', box).forEach((x, k) => { x.style.setProperty('--v', vals[k] / mx); x.dataset.v = fmt(vals[k]); x.dataset.d = DAYS[k]; }); const t = vals.reduce((a, b) => a + b, 0); roll(tot, key === 'views' ? (t / 1000).toFixed(2) + 'm' : t.toFixed(1) + 'k'); chart.setAttribute('aria-label', `${key} by day, peak on friday at ${fmt(Math.max(...vals))}`); };
      box.addEventListener('pointerover', (e) => { const x = e.target.closest('.ui-bar-x'); if (!x) return; box.classList.add('hov'); $$('.ui-bar-x', box).forEach((y) => y.classList.toggle('on', y === x)); const cr = chart.getBoundingClientRect(), r = $('i', x).getBoundingClientRect(); tip.innerHTML = `<b>${x.dataset.v}</b> ${key} · ${x.dataset.d}`; tip.style.left = r.left - cr.left + r.width / 2 + 'px'; tip.style.top = r.top - cr.top + 'px'; tip.classList.add('on'); });
      box.addEventListener('pointerleave', () => { box.classList.remove('hov'); tip.classList.remove('on'); });
      const seg = $('.ui-seg', w), bs = $$('[role="radio"]', seg), th = $('.ui-seg-thumb', seg);
      const pick = (i) => { bs.forEach((b, k) => b.setAttribute('aria-checked', k === i)); th.style.width = bs[i].offsetWidth + 'px'; th.style.transform = `translateX(${bs[i].offsetLeft}px)`; key = i ? 'saves' : 'views'; draw(); };
      bs.forEach((b, i) => b.addEventListener('click', () => pick(i)));
      requestAnimationFrame(() => { pick(0); w.classList.add('in'); });
    });

    /* donut */
    $$('[data-x="dn"]', s).forEach((w) => {
      const D = [['tiktok', 52, '#18181b'], ['instagram', 24, '#ec4899'], ['youtube', 15, '#ef4444'], ['linkedin', 9, '#0a66c2']], svg = $('svg', w), ul = $('.ui-dn-l', w), mid = $('.ui-dn-m', w), r = 46, C = 2 * Math.PI * r;
      let acc = 0; svg.innerHTML = `<circle cx="60" cy="60" r="${r}" class="bg"/>` + D.map(([n, v, c], k) => { const len = v / 100 * C - 2.5, off = -acc / 100 * C; acc += v; return `<circle class="seg" data-k="${k}" cx="60" cy="60" r="${r}" stroke="${c}" stroke-dasharray="${len} ${C}" stroke-dashoffset="${off}" style="--len:${len};--C:${C};--k:${k}"><title>${n} ${v}%</title></circle>`; }).join('');
      ul.innerHTML = D.map(([n, v, c], k) => `<li data-k="${k}" tabindex="0"><i style="--c:${c}"></i>${n}<b>${v}%</b></li>`).join('');
      const hi = (k) => { w.classList.toggle('hov', k != null); $$('.seg', svg).forEach((s2) => s2.classList.toggle('on', +s2.dataset.k === k)); $$('li', ul).forEach((l) => l.classList.toggle('on', +l.dataset.k === k)); mid.innerHTML = k == null ? '<b>1.24m</b><span>views</span>' : `<b>${D[k][1]}%</b><span>${D[k][0]}</span>`; };
      w.addEventListener('pointerover', (e) => { const t = e.target.closest('[data-k]'); hi(t ? +t.dataset.k : null); }); w.addEventListener('pointerleave', () => hi(null));
      ul.addEventListener('focusin', (e) => hi(+e.target.dataset.k)); ul.addEventListener('focusout', () => hi(null));
      requestAnimationFrame(() => w.classList.add('in'));
    });

    /* data table */
    $$('[data-x="dt"]', s).forEach((w) => {
      const R = [['your exam is in 6 hours', 'tiktok', 412000, 2104, 'live'], ['study with me, 25 min', 'youtube', 98000, 1402, 'live'], ['the night before the hsc', 'instagram', 61000, 980, 'scheduled'], ['stop rewriting your notes', 'tiktok', 230000, 3211, 'live'], ['phone in another room', 'linkedin', 12000, 140, 'draft'], ['streak reminder', 'instagram', 0, 0, 'failed']].map((r, k) => ({ id: k, t: r[0], p: r[1], v: r[2], s: r[3], st: r[4], sel: false }));
      const tb = $('tbody', w), all = $('.ui-dt-all', w), bulk = $('.ui-dt-bulk', w), n = $('b', bulk); let sort = { k: 'v', d: -1 };
      const fmt = (x) => x >= 1000 ? (x / 1000).toFixed(x >= 100000 ? 0 : 1) + 'k' : String(x);
      const draw = (anim) => { const rows = R.slice().sort((a, b) => (a[sort.k] > b[sort.k] ? 1 : a[sort.k] < b[sort.k] ? -1 : 0) * sort.d);
        const old = new Map($$('tr', tb).map((tr) => [tr.dataset.id, tr.getBoundingClientRect().top]));
        tb.innerHTML = rows.map((r) => `<tr data-id="${r.id}" class="${r.sel ? 'sel' : ''}"><td><input type="checkbox" aria-label="select ${r.t}" ${r.sel ? 'checked' : ''} /></td><td><b>${r.t}</b></td><td><span class="ui-dt-p">${r.p}</span></td><td class="r">${fmt(r.v)}</td><td class="r">${fmt(r.s)}</td><td><span class="ui-dt-st" data-s="${r.st}">${r.st}</span></td></tr>`).join('');
        if (anim) $$('tr', tb).forEach((tr) => { const o = old.get(tr.dataset.id); if (o != null) { const d = o - tr.getBoundingClientRect().top; if (d) tr.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: reduce ? 1 : 420, easing: 'cubic-bezier(.2,1,.3,1)' }); } });
        $$('thead button', w).forEach((b) => { b.parentElement.setAttribute('aria-sort', b.dataset.k === sort.k ? (sort.d > 0 ? 'ascending' : 'descending') : 'none'); b.innerHTML = b.textContent.trim() + (b.dataset.k === sort.k ? ic(sort.d > 0 ? 'arrow-up-02' : 'arrow-down-02') : ic('arrow-up-down')); });
        const c = R.filter((r) => r.sel).length; all.checked = c === R.length; all.indeterminate = c > 0 && c < R.length; roll(n, String(c)); w.classList.toggle('picking', c > 0); };
      $$('thead button', w).forEach((b) => b.addEventListener('click', () => { sort = { k: b.dataset.k, d: sort.k === b.dataset.k ? -sort.d : (b.dataset.k === 't' || b.dataset.k === 'p' || b.dataset.k === 'st' ? 1 : -1) }; draw(true); }));
      tb.addEventListener('change', (e) => { const tr = e.target.closest('tr'); const r = R.find((x) => x.id === +tr.dataset.id); r.sel = e.target.checked; draw(); });
      tb.addEventListener('click', (e) => { if (e.target.closest('input')) return; const tr = e.target.closest('tr'); if (!tr) return; const r = R.find((x) => x.id === +tr.dataset.id); r.sel = !r.sel; draw(); });
      all.addEventListener('change', () => { R.forEach((r) => { r.sel = all.checked; }); draw(); });
      $('[data-clear]', bulk).addEventListener('click', () => { R.forEach((r) => { r.sel = false; }); draw(); });
      $$('.ui-dt-bulk .ui-btn:not([data-clear])', w).forEach((b) => b.addEventListener('click', () => toast(b.textContent.trim(), `${R.filter((r) => r.sel).length} posts`)));
      draw();
    });

    /* kanban */
    $$('[data-x="kb"]', s).forEach((w) => {
      const count = () => $$('.ui-kb-col', w).forEach((c) => { $('h4 span', c).textContent = $$('.ui-kb-c', c).length; });
      let drag = null, ghost = null, ox = 0, oy = 0;
      w.addEventListener('pointerdown', (e) => { const c = e.target.closest('.ui-kb-c'); if (!c) return; e.preventDefault(); const r = c.getBoundingClientRect(), wr = w.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; drag = c;
        ghost = c.cloneNode(true); ghost.classList.add('ghost'); ghost.style.width = r.width + 'px'; ghost.style.left = r.left - wr.left + 'px'; ghost.style.top = r.top - wr.top + 'px'; w.appendChild(ghost); c.classList.add('hole'); w.setPointerCapture(e.pointerId); });
      w.addEventListener('pointermove', (e) => { if (!drag) return; const wr = w.getBoundingClientRect(); ghost.style.left = e.clientX - wr.left - ox + 'px'; ghost.style.top = e.clientY - wr.top - oy + 'px';
        const col = $$('.ui-kb-col', w).find((c) => { const r = c.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right; }); if (!col) return; const l = $('.ui-kb-l', col), cards = $$('.ui-kb-c:not(.hole)', l);
        const after = cards.find((c) => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }); const all = $$('.ui-kb-c', w);
        if ((after && drag.nextElementSibling !== after) || (!after && l.lastElementChild !== drag)) flip(all.filter((x) => x !== drag), () => (after ? l.insertBefore(drag, after) : l.appendChild(drag))); count(); });
      const end = () => { if (!drag) return; const r = drag.getBoundingClientRect(), wr = w.getBoundingClientRect(), g = ghost, d = drag; g.animate([{ left: g.style.left, top: g.style.top, transform: 'rotate(3deg) scale(1.04)' }, { left: r.left - wr.left + 'px', top: r.top - wr.top + 'px', transform: 'none' }], { duration: reduce ? 1 : 260, easing: 'cubic-bezier(.2,1,.3,1)' }).onfinish = () => { g.remove(); d.classList.remove('hole'); }; drag = null; count(); };
      w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end);
      w.addEventListener('keydown', (e) => { const c = e.target.closest('.ui-kb-c'); if (!c) return; const cols = $$('.ui-kb-col', w), ci = cols.indexOf(c.closest('.ui-kb-col')); const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && cols[ci + d]) { e.preventDefault(); flip($$('.ui-kb-c', w), () => $('.ui-kb-l', cols[ci + d]).appendChild(c)); c.focus(); count(); } });
    });

    /* leaderboard */
    $$('[data-x="lb"]', s).forEach((w) => {
      const ol = $('.ui-lb-l', w); const P = [['your exam is in 6 hours', 'tiktok', 4120], ['stop rewriting your notes', 'tiktok', 3890], ['exam week carousel', 'instagram', 2104], ['study with me, 25 min', 'youtube', 1402], ['phone in another room', 'linkedin', 980]].map(([t, p, v], k) => ({ t, p, v, id: k, prev: k }));
      ol.innerHTML = P.map((x) => `<li data-id="${x.id}"><span class="ui-lb-r"></span><span class="ui-lb-t"><b>${x.t}</b><em>${x.p}</em></span><span class="ui-lb-d"></span><span class="ui-lb-v"><span class="ui-roll"></span></span></li>`).join('');
      const draw = () => { const sorted = P.slice().sort((a, b) => b.v - a.v); const lis = $$('li', ol);
        flip(lis, () => sorted.forEach((x) => ol.appendChild($(`[data-id="${x.id}"]`, ol))));
        sorted.forEach((x, k) => { const li = $(`[data-id="${x.id}"]`, ol); $('.ui-lb-r', li).textContent = k + 1; li.classList.toggle('top', k === 0); const mv = x.prev - k, d = $('.ui-lb-d', li); d.className = 'ui-lb-d ' + (mv > 0 ? 'up' : mv < 0 ? 'dn' : ''); d.innerHTML = mv ? `${ic(mv > 0 ? 'arrow-up-02' : 'arrow-down-02')}${Math.abs(mv)}` : '–'; roll($('.ui-roll', li), x.v.toLocaleString('en-AU')); x.prev = k; }); };
      $('[data-go]', w).addEventListener('click', () => { P.forEach((x) => { x.v += Math.round(Math.random() * 1400 + (x.id > 2 ? 500 : 0)); }); draw(); });
      draw();
    });

    /* carousel */
    $$('[data-x="car"]', s).forEach((w) => {
      const tr = $('.ui-car-t', w), cs = $$('.ui-car-c', tr), dots = $('.ui-car-d', w), bs = $$('[data-d]', w);
      dots.innerHTML = cs.map((_, k) => `<button aria-label="go to ${k + 1}"></button>`).join(''); const ds = $$('button', dots);
      const idx = () => Math.round(tr.scrollLeft / (cs[0].offsetWidth + 12));
      const go = (k) => tr.scrollTo({ left: Math.max(0, Math.min(cs.length - 1, k)) * (cs[0].offsetWidth + 12), behavior: reduce ? 'auto' : 'smooth' });
      const upd = () => { const k = idx(); ds.forEach((d, j) => d.classList.toggle('on', j === k)); bs[0].disabled = tr.scrollLeft < 4; bs[1].disabled = tr.scrollLeft > tr.scrollWidth - tr.clientWidth - 4; cs.forEach((c) => { const r = c.getBoundingClientRect(), tr2 = tr.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - (tr2.left + tr2.width / 2)) / tr2.width; c.style.setProperty('--d', Math.min(1, d)); }); };
      tr.addEventListener('scroll', () => requestAnimationFrame(upd), { passive: true });
      bs.forEach((b) => b.addEventListener('click', () => go(idx() + +b.dataset.d))); ds.forEach((d, k) => d.addEventListener('click', () => go(k)));
      tr.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(idx() + d); } });
      let down = false, x0 = 0, s0 = 0; tr.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; down = true; x0 = e.clientX; s0 = tr.scrollLeft; tr.classList.add('drag'); tr.setPointerCapture(e.pointerId); });
      tr.addEventListener('pointermove', (e) => { if (down) tr.scrollLeft = s0 - (e.clientX - x0); });
      tr.addEventListener('pointerup', () => { if (!down) return; down = false; tr.classList.remove('drag'); go(idx()); });
      requestAnimationFrame(upd);
    });

    /* activity feed */
    $$('[data-x="af"]', s).forEach((w) => {
      const ol = $('.ui-af-l', w); const A = [['sent', '#10b981', 'published <b>your exam is in 6 hours</b> to tiktok', '2m'], ['ai-chat-02', '#8b5cf6', 'agent drafted <b>3 posts</b> for tomorrow', '14m'], ['message-01', '#0ea5e9', '<b>maya</b> commented on the script', '1h'], ['chart-increase', '#f59e0b', 'carousel passed <b>2,000 saves</b>', '3h'], ['user-add-01', '#ec4899', '<b>jordan</b> joined the workspace', 'yesterday'], ['link-01', '#71717a', 'connected <b>youtube</b>', 'tue'], ['paint-board', '#14b8a6', 'updated the brand kit', 'mon']];
      let shown = 0; const add = (n) => { A.slice(shown, shown + n).forEach(([i, c, t, tm], k) => { ol.insertAdjacentHTML('beforeend', `<li style="--c:${c};--k:${k}"><span class="ui-af-i">${ic(i)}</span><p>${t}</p><em>${tm}</em></li>`); }); shown += n; if (shown >= A.length) $('[data-more]', w).hidden = true; };
      add(4); $('[data-more]', w).addEventListener('click', () => add(3));
    });

    /* alerts */
    $$('[data-x="al"]', s).forEach((w) => {
      $$('.ui-alert > button', w).forEach((b) => b.addEventListener('click', () => { const a = b.parentElement; a.style.height = a.offsetHeight + 'px'; requestAnimationFrame(() => a.classList.add('out')); later(a, () => a.remove(), 380); }));
      const r = $('[data-retry]', w); if (r) r.addEventListener('click', () => { const a = r.closest('.ui-alert'); r.disabled = true; r.innerHTML = '<span class="ui-spin"></span>retrying'; later(a, () => { a.dataset.t = 'ok'; $('i', a).className = 'hgi hgi-stroke hgi-checkmark-circle-02'; $('b', a).textContent = 'instagram post published'; $('p', a).textContent = 'we trimmed the caption to 2,180 characters.'; $('.ui-alert-a', a).remove(); a.classList.add('flash'); }, 1300); });
    });

    /* chat thread */
    $$('[data-x="th"]', s).forEach((w) => {
      const list = $('.ui-th-l', w), form = $('form', w), inp = $('input', form);
      const REPL = [['that timing matters more than the content.', 'want me to schedule the next 3 for 9:30pm?'], ['done. drafts are in your queue.'], ['good question. saves predict follows better than likes.', 'i would chase saves.']]; let rk = 0;
      const add = (cls, html) => { list.insertAdjacentHTML('beforeend', `<div class="ui-bub ${cls} in">${html}</div>`); list.scrollTop = list.scrollHeight; };
      const reply = () => { const lines = REPL[rk++ % REPL.length]; let k = 0; const next = () => { const typing = document.createElement('div'); typing.className = 'ui-typing in'; typing.innerHTML = '<i></i><i></i><i></i>'; list.appendChild(typing); list.scrollTop = list.scrollHeight; later(w, () => { typing.remove(); add('ai', lines[k]); if (++k < lines.length) later(w, next, 350); }, 900 + lines[k].length * 12); }; next(); };
      form.addEventListener('submit', (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; const d = document.createElement('div'); d.className = 'ui-bub me in'; d.textContent = v; list.appendChild(d); list.scrollTop = list.scrollHeight; inp.value = ''; later(w, reply, 400); });
      later(w, () => { const typing = document.createElement('div'); typing.className = 'ui-typing in'; typing.innerHTML = '<i></i><i></i><i></i>'; list.appendChild(typing); later(w, () => { typing.remove(); add('ai', 'post it at 9:30pm again tonight. same audience, same mood.'); }, 1800); }, 900);
    });

    /* permission */
    $$('[data-x="pm"]', s).forEach((w) => {
      const res = $('.ui-pm-r', w), acts = $('.ui-pm-a', w), p = $('p', res); let t = 0;
      const show = (txt, ok) => { acts.hidden = true; res.hidden = false; res.dataset.ok = ok; p.innerHTML = txt; w.classList.add('decided'); };
      $$('[data-a]', acts).forEach((b) => b.addEventListener('click', () => {
        if (b.dataset.a === 'deny') return show('<b>denied.</b> nothing was posted.', 0);
        let left = 300; const lab = b.dataset.a === 'always' ? 'allowed for tiktok from now on.' : 'allowed this once.';
        show(`<b>${lab}</b> publishing · undo for <span class="ui-pm-t">5:00</span>`, 1);
        clearInterval(t); t = setInterval(() => { if (!w.isConnected) return clearInterval(t); left--; const el = $('.ui-pm-t', w); if (el) el.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (left <= 0) clearInterval(t); }, 1000);
      }));
      $('[data-undo]', res).addEventListener('click', () => { clearInterval(t); res.hidden = true; acts.hidden = false; w.classList.remove('decided'); toast('undone', 'the posts were taken down'); });
    });

    /* model compare */
    $$('[data-x="mx"]', s).forEach((w) => {
      const ta = $('[data-t="a"]', w), tb2 = $('[data-t="b"]', w), vote = $('.ui-mx-v', w), again = $('[data-again]', w), names = $$('.ui-mx-n em', w);
      const A = [['study less. score more. here is how.', 'your exam is in 6 hours and you just opened tiktok. same. here is the 20 minute trick that saved me.'], ['the study app your friends won\'t tell you about.', 'stop rewriting your notes. the students who score highest do this one thing instead.']]; let r = 0;
      const run = () => { const [a, b] = A[r++ % A.length]; vote.hidden = true; again.hidden = true; names.forEach((n) => { n.textContent = 'hidden'; n.parentElement.classList.remove('shown'); }); $$('.ui-mx-c', w).forEach((c) => c.classList.remove('win', 'lose')); let done = 0; const fin = () => { if (++done === 2) { vote.hidden = false; } }; stream(ta, a, fin, 30); stream(tb2, b, fin, 22); };
      $$('[data-v]', vote).forEach((b) => b.addEventListener('click', () => { const v = b.dataset.v; vote.hidden = true; const cs = $$('.ui-mx-c', w); if (v !== 't') { cs[v === 'a' ? 0 : 1].classList.add('win'); cs[v === 'a' ? 1 : 0].classList.add('lose'); } ['fast', 'deep'].forEach((n, k) => later(w, () => { names[k].textContent = n; names[k].parentElement.classList.add('shown'); }, 150 + k * 180)); later(w, () => { again.hidden = false; }, 600); }));
      again.addEventListener('click', run); run();
    });

    /* suggested edits */
    $$('[data-x="tc"]', s).forEach((w) => {
      const n = $('.ui-tc-n', w);
      const res = (sg, ok) => { sg.classList.add(ok ? 'acc' : 'rej'); later(sg, () => { const t = document.createTextNode(ok ? $('ins', sg).textContent : $('del', sg).textContent); const span = document.createElement('span'); span.className = 'ui-sg-done'; span.appendChild(t); sg.replaceWith(span); n.textContent = $$('.ui-sg', w).length; if (!$$('.ui-sg', w).length) w.classList.add('clean'); }, 380); };
      w.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) res(b.closest('.ui-sg'), b.dataset.a === '1'); const all = e.target.closest('[data-all]'); if (all) $$('.ui-sg', w).forEach((sg, k) => later(sg, () => res(sg, all.dataset.all === '1'), k * 120)); });
      w.addEventListener('keydown', (e) => { const sg = e.target.closest('.ui-sg'); if (!sg) return; if (e.key === 'Enter') { e.preventDefault(); res(sg, true); } if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); res(sg, false); } });
    });
  }

  const prev = L.wire; L.wire = (sc, toast) => { prev(sc, toast); wire(sc, toast); };
})();
