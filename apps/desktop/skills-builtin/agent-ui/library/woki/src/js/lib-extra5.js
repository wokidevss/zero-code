/* woki components — batch five: overhauled leaderboard, carousel and magnetic button, plus twenty more. */
(() => {
  const L = window.WOKI_LIB; if (!L) return;
  const ic = (n) => `<i class="hgi hgi-stroke hgi-${n}" aria-hidden="true"></i>`;
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const later = (el, fn, ms) => setTimeout(() => { if (el.isConnected) fn(); }, ms);
  const alive = (el, fn, ms) => { const t = setInterval(() => { if (!el.isConnected) return clearInterval(t); fn(); }, ms); return t; };
  const roll = L.roll;
  const put = (it) => { const k = L.items.findIndex((i) => i.id === it.id); if (k >= 0) L.items[k] = it; else L.items.push(it); };
  const av = (i, c, s = 32) => `<span class="ui-avatar" style="--c:${c};width:${s}px;height:${s}px;font-size:${Math.round(s * .36)}px">${i}</span>`;
  const PEOPLE = [['maya kim', 'mk', '#6366f1', 'design'], ['jordan ong', 'jo', '#f97316', 'growth'], ['priya shah', 'pr', '#10b981', 'finance'], ['sam lee', 'sa', '#ec4899', 'video'], ['leo park', 'le', '#0ea5e9', 'engineering'], ['ava chen', 'av', '#a855f7', 'writing']];
  const flipEls = (els, fn, dur = 520) => { const f = new Map(els.map((e) => [e, e.getBoundingClientRect().top])); fn(); els.forEach((e) => { const d = f.get(e) - e.getBoundingClientRect().top; if (d) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: reduce ? 1 : dur, easing: 'cubic-bezier(.2,1,.3,1)' }); }); };

  const items = [
    /* ---------- overhauls ---------- */
    { id: 'leaderboard', g: 'display', n: 'leaderboard', i: 'ranking', d: 'a podium for the top three, bars that show the gap to first, a period switch that reshuffles everyone, and your own row pinned so you always know where you stand.', h: `<div class="ui-ld" data-x="lb2">
  <div class="ui-ld-h"><div><b>top creators</b><em>followers gained</em></div><div class="ui-seg ui-seg--sm" role="radiogroup" aria-label="period"><span class="ui-seg-thumb" aria-hidden="true"></span><button role="radio" aria-checked="true" data-p="0">week</button><button role="radio" aria-checked="false" data-p="1">month</button><button role="radio" aria-checked="false" data-p="2">all time</button></div></div>
  <div class="ui-pod">${[2, 1, 3].map((r) => `<div class="ui-pod-s" data-r="${r}"><div class="ui-pod-who"><span class="ui-pod-av"></span>${r === 1 ? `<span class="ui-pod-crown">${ic('crown')}</span>` : ''}<b></b><span class="ui-pod-v"><span class="ui-roll">0</span></span></div><div class="ui-pod-b"><span>${r}</span></div></div>`).join('')}</div>
  <ol class="ui-ld-l"></ol>
  <div class="ui-ld-me"><span class="ui-ld-r">12</span>${av('w', '#18181b', 30)}<span class="ui-ld-t"><b>you</b><em>3,210 to go for #11</em></span><span class="ui-ld-v"><span class="ui-roll">8,940</span></span></div>
</div>` },
    { id: 'carousel', g: 'display', n: 'cover carousel', i: 'carousel-horizontal', d: 'a 3d carousel with story-style progress bars. it plays on its own, pauses while you look, follows your drag with momentum, and side cards are one tap away.', h: `<div class="ui-cv" data-x="car2">
  <div class="ui-cv-bars" aria-hidden="true"></div>
  <div class="ui-cv-st" tabindex="0" role="region" aria-roledescription="carousel" aria-label="top posts">
    ${[['#0f172a', '#6366f1', 'tiktok', 'your exam is in 6 hours', '2.1k saves'], ['#4c1d95', '#ec4899', 'reels', 'study with me, 25 minutes', '1.4k saves'], ['#052e16', '#22c55e', 'shorts', 'the night before the hsc', '980 saves'], ['#7c2d12', '#f59e0b', 'tiktok', 'stop rewriting your notes', '3.2k saves'], ['#0c4a6e', '#38bdf8', 'reels', 'phone in another room', '1.1k saves']].map(([a, b, p, t, s], k) => `<article class="ui-cv-c" data-k="${k}" style="--a:${a};--b:${b}" aria-label="${k + 1} of 5: ${t}"><span class="ui-cv-p">${p}</span><span class="ui-cv-play">${ic('play')}</span><b>${t}</b><em>${ic('bookmark-02')}${s}</em></article>`).join('')}
  </div>
  <div class="ui-cv-n"><button data-d="-1" aria-label="previous">${ic('arrow-left-01')}</button><button class="ui-cv-pp" aria-label="pause">${ic('pause')}</button><span class="ui-cv-i" aria-live="polite">1 / 5</span><button data-d="1" aria-label="next">${ic('arrow-right-01')}</button></div>
</div>` },
    { id: 'magnetic', g: 'motion', n: 'magnetic buttons', i: 'magnet-01', d: 'buttons with real spring physics. they lean toward your cursor, the label moves further than the shape, a soft light follows inside, and they wobble home when you leave.', h: `<div class="ui-mgw" data-x="mag2">
  <button class="ui-mg" data-m="1"><span class="ui-mg-gl" aria-hidden="true"></span><span class="ui-mg-l">get early access</span><span class="ui-mg-i">${ic('arrow-right-01')}</span></button>
  <div class="ui-mg-row">${[['github', 'github'], ['new-twitter', 'x'], ['instagram', 'instagram'], ['mail-01', 'email']].map(([i, l]) => `<button class="ui-mg-ic" data-m="1" aria-label="${l}"><span class="ui-mg-l">${ic(i)}</span></button>`).join('')}</div>
</div>` },

    /* ---------- buttons ---------- */
    { id: 'icon-morph', g: 'buttons', n: 'morphing icons', i: 'play', d: 'icons that change shape instead of swapping: play folds into pause, the menu crosses into a close, a bookmark fills, sound waves fade into a cross.', h: `<div class="ui-im" data-x="im">
  <button class="ui-im-b" aria-pressed="false" aria-label="play"><span class="ui-pp"><i></i><i></i></span><em>play</em></button>
  <button class="ui-im-b" aria-pressed="false" aria-label="open menu"><span class="ui-burg"><i></i><i></i><i></i></span><em>menu</em></button>
  <button class="ui-im-b" aria-pressed="false" aria-label="save"><svg class="ui-bm" viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="bm-c"><rect class="ui-bm-r" x="0" y="24" width="24" height="24"/></clipPath></defs><path d="M6 3.5h12v17l-6-4.2-6 4.2z"/><path class="f" clip-path="url(#bm-c)" d="M6 3.5h12v17l-6-4.2-6 4.2z"/></svg><em>save</em></button>
  <button class="ui-im-b" aria-pressed="false" aria-label="mute"><svg class="ui-vol" viewBox="0 0 24 24" aria-hidden="true"><path class="s" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="w1" d="M15 9.5a3.5 3.5 0 010 5" pathLength="1"/><path class="w2" d="M17.5 7a7 7 0 010 10" pathLength="1"/><path class="x" d="M15.5 9.5l5 5m0-5l-5 5" pathLength="1"/></svg><em>sound</em></button>
</div>` },
    { id: 'expand-search', g: 'buttons', n: 'expanding search', i: 'search-01', d: 'an icon that opens into a search field, with recent searches underneath. press slash anywhere to open it, escape to fold it away.', h: `<div class="ui-xs" data-x="xs"><div class="ui-xs-b"><button class="ui-xs-i" aria-label="search, press slash">${ic('search-01')}</button><input placeholder="search posts, people, drafts" aria-label="search" tabindex="-1" /><kbd>/</kbd></div><ul class="ui-xs-r" hidden><li class="h">recent</li>${['exam week carousel', 'maya kim', 'brand kit colours'].map((t) => `<li><button>${ic('clock-01')}${t}</button></li>`).join('')}</ul></div>` },
    { id: 'speed-dial', g: 'buttons', n: 'speed dial', i: 'add-circle', d: 'a floating button that fans its actions up in a staggered arc, with labels sliding in beside them. the plus turns into a close.', h: `<div class="ui-sd" data-x="sd"><div class="ui-sd-app"><span></span><span></span><span class="s"></span><span></span></div><div class="ui-sd-w"><ul class="ui-sd-l" role="menu">${[['video-01', 'new video'], ['image-01', 'new carousel'], ['note-edit', 'new caption'], ['ai-chat-02', 'ask the agent']].map(([i, l], k) => `<li style="--k:${k}"><span>${l}</span><button role="menuitem" aria-label="${l}" tabindex="-1">${ic(i)}</button></li>`).join('')}</ul><button class="ui-sd-b" aria-expanded="false" aria-label="create">${ic('add-01')}</button></div></div>` },

    /* ---------- navigation ---------- */
    { id: 'hover-nav', g: 'navigation', n: 'hover highlight', i: 'cursor-magic-selection-02', d: 'a soft highlight that glides between links as you move across them, separate from the underline that marks where you are.', h: `<nav class="ui-hn" data-x="hn" aria-label="product"><span class="ui-hn-hl" aria-hidden="true"></span><span class="ui-hn-ul" aria-hidden="true"></span>${['overview', 'posts', 'analytics', 'brand kit', 'settings'].map((t, k) => `<a href="#" ${k === 1 ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>` },

    /* ---------- forms ---------- */
    { id: 'date-range', g: 'forms', n: 'date range', i: 'calendar-03', d: 'presets on the left, a calendar that previews the range as you hover, and a footer that says exactly how many days you picked.', h: `<div class="ui-dr" data-x="dr"><ul class="ui-dr-p">${['today', 'last 7 days', 'last 30 days', 'this month', 'last month'].map((p) => `<li><button>${p}</button></li>`).join('')}</ul><div class="ui-dr-c"><div class="ui-dr-h"><button data-m="-1" aria-label="previous month">${ic('arrow-left-01')}</button><b></b><button data-m="1" aria-label="next month">${ic('arrow-right-01')}</button></div><div class="ui-dr-w">${['m', 't', 'w', 't', 'f', 's', 's'].map((x) => `<span>${x}</span>`).join('')}</div><div class="ui-dr-g"></div><div class="ui-dr-f"><span class="ui-dr-o" aria-live="polite">pick a start date</span><button class="ui-btn ui-btn--sm" disabled>apply</button></div></div></div>` },
    { id: 'assignee', g: 'forms', n: 'assignee picker', i: 'user-add-01', d: 'pick people from a searchable list. faces fly into the stack on the button, and you can see who is on it at a glance.', h: `<div class="ui-as" data-x="as"><button class="ui-as-b" aria-haspopup="listbox" aria-expanded="false"><span class="ui-as-st"></span><span class="ui-as-t">assign</span>${ic('arrow-down-01')}</button><div class="ui-as-p" hidden><label class="ui-as-q">${ic('search-01')}<input placeholder="search people" aria-label="search people" /></label><ul role="listbox" aria-multiselectable="true"></ul></div></div>` },
    { id: 'mentions', g: 'forms', n: 'mentions', i: 'at', d: 'type @ and a list of people appears at your cursor. arrow keys pick, enter drops in a pill that deletes as one piece.', h: `<div class="ui-mn" data-x="mn"><label class="ui-label" id="mn-l">comment</label><div class="ui-mn-in" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="mn-l" spellcheck="false">looks great, can <span class="ui-pill2" contenteditable="false">@maya</span> check the hook? </div><ul class="ui-mn-pop" role="listbox" hidden></ul><p class="ui-help">type <span class="ui-kbd">@</span> to mention someone</p></div>` },

    /* ---------- feedback ---------- */
    { id: 'mood', g: 'feedback', n: 'mood slider', i: 'smile', d: 'a face that frowns or smiles as you slide, with a colour that warms up. one gesture, and the answer is obvious.', h: `<div class="ui-md" data-x="md" style="--v:.7"><p class="ui-md-q">how was your first week?</p><svg class="ui-md-f" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><ellipse class="e" cx="42" cy="50" rx="6" ry="8"/><ellipse class="e" cx="78" cy="50" rx="6" ry="8"/><path class="m" d=""/></svg><b class="ui-md-l" aria-live="polite">good</b><input type="range" min="0" max="100" value="70" aria-label="how was your first week" /><button class="ui-btn ui-btn--sm" data-send>send feedback</button></div>` },
    { id: 'checklist', g: 'feedback', n: 'onboarding checklist', i: 'task-done-01', d: 'getting started, done properly. a ring fills as you finish, each step opens to explain itself, and finishing everything gets a small celebration.', h: `<div class="ui-ck" data-x="ck"><div class="ui-ck-h"><svg class="ui-ck-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16"/><circle class="p" cx="20" cy="20" r="16" pathLength="100"/></svg><div><b>get started</b><em class="ui-ck-n" aria-live="polite"></em></div></div><ol class="ui-ck-l">${[['connect a platform', 'tiktok, instagram or youtube. we only read, never post without you.', true], ['set your brand voice', 'paste three posts you love. we learn the tone from those.', true], ['review your first drafts', 'three drafts are waiting. swipe right on the ones you like.'], ['pick a posting time', 'we suggest 7:30pm for your audience. change it any time.'], ['invite your team', 'optional. teammates can approve drafts too.']].map(([t, d, done], k) => `<li class="${done ? 'done' : ''}${k === 2 ? ' open' : ''}"><button class="ui-ck-t" aria-expanded="${k === 2}"><span class="ui-ck-c"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg></span><span>${t}</span>${ic('arrow-down-01')}</button><div class="ui-ck-b"><div><p>${d}</p><button class="ui-btn ui-btn--sm" data-done>${ic('tick-02')}mark done</button></div></div></li>`).join('')}</ol><p class="ui-ck-all" hidden>${ic('champion')}you're all set. first post goes out tonight.</p></div>` },
    { id: 'uploads', g: 'feedback', n: 'upload manager', i: 'cloud-upload', d: 'a docked panel for several uploads at once. overall progress in the header, pause or cancel each file, and it shrinks to a pill when you want it out of the way.', h: `<div class="ui-up" data-x="up"><div class="ui-up-app"><span></span><span></span><span></span></div><div class="ui-up-p"><div class="ui-up-h"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle class="p" cx="12" cy="12" r="9" pathLength="100"/></svg><b class="ui-up-t">uploading 3 files</b><button data-min aria-label="minimise" aria-expanded="true">${ic('arrow-down-01')}</button></div><ul class="ui-up-l"></ul></div></div>` },

    /* ---------- display + data ---------- */
    { id: 'bento', g: 'display', n: 'bento grid', i: 'dashboard-square-01', d: 'a feature grid where every tile does a little something on hover, so the page shows rather than tells.', h: `<div class="ui-bn" data-x="bn">
  <div class="ui-bn-c big"><span class="ui-bn-k">writes in your voice</span><p class="ui-bn-type"></p><span class="ui-bn-cap">${ic('ai-chat-02')}drafted in 4 seconds</span></div>
  <div class="ui-bn-c"><span class="ui-bn-k">12 languages</span><b class="ui-bn-word">hello</b></div>
  <div class="ui-bn-c"><span class="ui-bn-k">5 platforms</span><div class="ui-bn-orb"><span>${ic('tiktok')}</span><span>${ic('instagram')}</span><span>${ic('youtube')}</span><span>${ic('linkedin-01')}</span><span>${ic('new-twitter')}</span><i>p</i></div></div>
  <div class="ui-bn-c"><span class="ui-bn-k">posts at the right time</span><div class="ui-bn-clock"><i></i><i></i></div><em>7:30pm</em></div>
  <div class="ui-bn-c wide"><span class="ui-bn-k">learns from what gets saved</span><div class="ui-bn-bars">${[30, 42, 38, 55, 48, 70, 64, 88].map((h, k) => `<i style="--h:${h}%;--k:${k}"></i>`).join('')}</div></div>
</div>` },
    { id: 'rings', g: 'data', n: 'activity rings', i: 'target-02', d: 'three goals as nested rings that sweep closed. go past 100% and the ring keeps going round, a shade brighter.', h: `<div class="ui-rg" data-x="rg"><svg viewBox="0 0 200 200" aria-hidden="true"></svg><ul class="ui-rg-l"></ul><button class="ui-btn ui-btn--ghost ui-btn--sm" data-next>${ic('arrow-right-01')}next day</button></div>` },
    { id: 'schedule', g: 'data', n: 'week schedule', i: 'calendar-03', d: 'a week of posts on a time grid with a live now line. hover a post for details, click an empty slot to drop in a new one.', h: `<div class="ui-sc" data-x="sc"><div class="ui-sc-h"><b>this week</b><span>${ic('clock-01')}evenings, sydney</span></div><div class="ui-sc-g"><div class="ui-sc-t"></div><div class="ui-sc-d"></div></div><p class="ui-sc-tip" aria-hidden="true"></p></div>` },
    { id: 'code-block', g: 'display', n: 'code block', i: 'source-code', d: 'tabs that slide, line numbers, highlighted lines that matter, and a copy button that confirms itself.', h: `<div class="ui-cd" data-x="cd"><div class="ui-cd-h"><div class="ui-cd-tabs" role="tablist"><span class="ui-cd-pill" aria-hidden="true"></span><button role="tab" aria-selected="true">button.html</button><button role="tab" aria-selected="false">button.css</button><button role="tab" aria-selected="false">button.js</button></div><button class="ui-cd-cp" aria-label="copy code"><span class="a">${ic('copy-01')}</span><span class="b">${ic('tick-02')}</span></button></div><pre class="ui-cd-b"><code></code></pre></div>` },
    { id: 'terminal', g: 'display', n: 'terminal', i: 'command-line', d: 'a terminal that types the command, shows a spinner while it works, and prints the result line by line. replays when you ask.', h: `<div class="ui-tm" data-x="tm"><div class="ui-tm-h"><span class="ui-tm-d" aria-hidden="true"><i></i><i></i><i></i></span><b>~/postrush</b><button aria-label="replay">${ic('refresh')}</button></div><pre class="ui-tm-b" aria-live="polite"></pre></div>` },

    /* ---------- overlays ---------- */
    { id: 'lightbox', g: 'overlays', n: 'lightbox', i: 'image-01', d: 'thumbnails that open into a full view from exactly where they sit. arrows, swipe and keys to move, escape to fly back.', h: `<div class="ui-lx" data-x="lx"><div class="ui-lx-g">${[['#0f172a', '#6366f1', '#f472b6', 'late night desk'], ['#422006', '#f59e0b', '#fde68a', 'golden hour notes'], ['#052e16', '#22c55e', '#a7f3d0', 'library, week 9'], ['#3b0764', '#ec4899', '#60a5fa', 'neon flashcards'], ['#0c4a6e', '#38bdf8', '#e0f2fe', 'rainy saturday'], ['#450a0a', '#ef4444', '#fecaca', 'exam morning']].map(([a, b, c, t], k) => `<button class="ui-lx-t" data-k="${k}" style="--a:${a};--b:${b};--c:${c}" aria-label="open ${t}"><span class="ui-lx-art"></span></button>`).join('')}</div></div>` },

    /* ---------- ai ---------- */
    { id: 'tone', g: 'ai', n: 'tone rewrite', i: 'mic-01', d: 'slide between formal and casual and the text rewrites itself. length chips do the same for how much it says.', h: `<div class="ui-tn" data-x="tn"><p class="ui-tn-t" aria-live="polite"></p><div class="ui-tn-s"><span>formal</span><input type="range" min="0" max="4" step="1" value="2" aria-label="tone, formal to casual" /><span>casual</span></div><div class="ui-chips ui-chips--sm" role="radiogroup" aria-label="length"><button role="radio" aria-checked="false" data-l="0">short</button><button role="radio" aria-checked="true" data-l="1">medium</button><button role="radio" aria-checked="false" data-l="2">long</button></div></div>` },
    { id: 'reasoning', g: 'ai', n: 'reasoning trace', i: 'ai-brain-01', d: 'what the model did on the way to an answer: thoughts, searches, sources read and the decision, unfolding step by step, then folding away.', h: `<div class="ui-rs" data-x="rs"><button class="ui-rs-h" aria-expanded="true"><span class="ui-rs-ic">${ic('ai-brain-01')}</span><span class="ui-rs-ti">thinking</span>${ic('arrow-down-01')}</button><div class="ui-rs-b"><ol class="ui-rs-l"></ol></div><p class="ui-rs-a" aria-live="polite"></p><button class="ui-btn ui-btn--ghost ui-btn--sm" data-again hidden>${ic('refresh')}ask again</button></div>` },
    { id: 'plan-editor', g: 'ai', n: 'editable plan', i: 'task-edit-01', d: 'the agent shows its plan before it starts. drag to reorder, edit any step, remove or add one, then run it and watch each step tick off.', h: `<div class="ui-pe" data-x="pe"><div class="ui-pe-h"><b>plan for: launch week</b><span class="ui-pe-st">draft</span></div><ol class="ui-pe-l"></ol><form class="ui-pe-add"><input placeholder="add a step" aria-label="add a step" /><button class="ui-btn ui-btn--ghost ui-btn--sm" type="submit">${ic('add-01')}add</button></form><div class="ui-pe-f"><button class="ui-btn ui-btn--sm" data-run>${ic('play')}run plan</button></div></div>` },
    { id: 'captions', g: 'ai', n: 'live captions', i: 'closed-caption', d: 'captions that light up word by word with the speaker named, and a transcript beside it that keeps the current line in view.', h: `<div class="ui-cc" data-x="cc"><div class="ui-cc-v"><span class="ui-cc-tag">${ic('voice')}live</span><p class="ui-cc-cap"><b></b><span></span></p><button class="ui-cc-pp" aria-label="pause">${ic('pause')}</button></div><ol class="ui-cc-tr"></ol></div>` },
  ];
  items.forEach(put);

  /* ---------- behaviours ---------- */
  const seg = (wrap, onPick) => { const bs = $$('[role="radio"]', wrap), th = $('.ui-seg-thumb', wrap); const pick = (i) => { bs.forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); if (th) { th.style.width = bs[i].offsetWidth + 'px'; th.style.transform = `translateX(${bs[i].offsetLeft}px)`; } onPick && onPick(i); }; bs.forEach((b, i) => b.addEventListener('click', () => pick(i))); wrap.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true'); pick((i + d + bs.length) % bs.length); bs[(i + d + bs.length) % bs.length].focus(); }); requestAnimationFrame(() => pick(Math.max(0, bs.findIndex((b) => b.getAttribute('aria-checked') === 'true')))); };

  function wire(s, toast) {
    /* leaderboard v2 */
    $$('[data-x="lb2"]', s).forEach((w) => {
      const C = [['maya kim', 'mk', '#6366f1', [4210, 15200, 98100]], ['jordan ong', 'jo', '#f97316', [3890, 16900, 84200]], ['priya shah', 'pr', '#10b981', [3120, 11800, 102300]], ['sam lee', 'sa', '#ec4899', [2980, 9400, 61800]], ['leo park', 'le', '#0ea5e9', [2410, 12100, 55100]], ['ava chen', 'av', '#a855f7', [1990, 8800, 70400]], ['noah reid', 'nr', '#14b8a6', [1620, 7100, 39900]], ['zoe tan', 'zt', '#eab308', [1340, 6200, 45500]]].map(([n, i, c, v], id) => ({ id, n, i, c, v: v.slice(), prev: null }));
      let per = 0; const ol = $('.ui-ld-l', w), slots = Object.fromEntries($$('.ui-pod-s', w).map((sl) => [sl.dataset.r, sl]));
      ol.innerHTML = C.map((x) => `<li data-id="${x.id}"><span class="ui-ld-r"></span>${av(x.i, x.c, 30)}<span class="ui-ld-t"><b>${x.n}</b><span class="ui-ld-bar"><i></i></span></span><span class="ui-ld-d"></span><span class="ui-ld-v"><span class="ui-roll"></span></span></li>`).join('');
      const f = (v) => v.toLocaleString('en-AU');
      const draw = (first) => {
        const sorted = C.slice().sort((a, b) => b.v[per] - a.v[per]), max = sorted[0].v[per];
        sorted.slice(0, 3).forEach((x, k) => { const sl = slots[k + 1], who = $('.ui-pod-who', sl), changed = sl.dataset.id !== String(x.id);
          sl.dataset.id = x.id; $('.ui-pod-av', sl).innerHTML = av(x.i, x.c, k ? 44 : 54); $('b', who).textContent = x.n.split(' ')[0]; roll($('.ui-roll', sl), f(x.v[per])); sl.style.setProperty('--h', (k === 0 ? 100 : k === 1 ? 74 : 56) + '%');
          if (changed && !first) { who.classList.remove('swap'); void who.offsetWidth; who.classList.add('swap'); } });
        const rest = sorted.slice(3), lis = $$('li', ol);
        flipEls(lis.filter((li) => !li.hidden), () => { lis.forEach((li) => { li.hidden = true; }); rest.forEach((x) => { const li = $(`[data-id="${x.id}"]`, ol); li.hidden = false; ol.appendChild(li); }); });
        rest.forEach((x, k) => { const li = $(`[data-id="${x.id}"]`, ol), r = k + 4; $('.ui-ld-r', li).textContent = r; $('.ui-ld-bar i', li).style.width = (x.v[per] / max * 100) + '%'; roll($('.ui-roll', li), f(x.v[per]));
          const mv = x.prev == null ? 0 : x.prev - r, d = $('.ui-ld-d', li); d.className = 'ui-ld-d ' + (mv > 0 ? 'up' : mv < 0 ? 'dn' : ''); d.innerHTML = mv ? `${ic(mv > 0 ? 'arrow-up-02' : 'arrow-down-02')}${Math.abs(mv)}` : ''; });
        sorted.forEach((x, k) => { x.prev = k + 1; });
      };
      seg($('.ui-seg', w), (i) => { per = i; C.forEach((x) => { x.prev = null; }); draw(); });
      alive(w, () => { if (w.matches(':hover')) return; C.forEach((x) => { x.v[per] += Math.round(Math.random() * (per === 0 ? 220 : 600)); }); draw(); }, 3200);
      requestAnimationFrame(() => { draw(true); w.classList.add('in'); });
    });

    /* cover carousel */
    $$('[data-x="car2"]', s).forEach((w) => {
      const st = $('.ui-cv-st', w), cs = $$('.ui-cv-c', st), N = cs.length, bars = $('.ui-cv-bars', w), idx = $('.ui-cv-i', w), pp = $('.ui-cv-pp', w);
      bars.innerHTML = cs.map(() => '<i><b></b></i>').join(''); const bs = $$('i', bars);
      let pos = 0, tgt = 0, vel = 0, raf = 0, playing = !reduce, t0 = performance.now(), held = false; const DUR = 4200;
      const layout = () => { cs.forEach((c, k) => { let o = k - pos; const a = Math.abs(o); c.style.transform = `translateX(${o * 56}%) translateZ(${-a * 140}px) rotateY(${Math.max(-1, Math.min(1, o)) * -24}deg)`; c.style.opacity = a > 2.2 ? 0 : 1 - a * .28; c.style.zIndex = 100 - Math.round(a * 10); c.style.setProperty('--dim', Math.min(1, a)); c.setAttribute('aria-hidden', a > .5); c.tabIndex = a < .5 ? 0 : -1; }); const k = ((Math.round(pos) % N) + N) % N; idx.textContent = `${k + 1} / ${N}`; bs.forEach((b, j) => { b.classList.toggle('done', j < k); b.classList.toggle('on', j === k); }); };
      const spring = () => { const f = (tgt - pos) * .14; vel = (vel + f) * .72; pos += vel; if (Math.abs(tgt - pos) < .001 && Math.abs(vel) < .001) { pos = tgt; raf = 0; layout(); return; } layout(); raf = requestAnimationFrame(spring); };
      const go = (k) => { tgt = Math.max(0, Math.min(N - 1, k)); t0 = performance.now(); bs.forEach((b) => b.firstChild.style.width = ''); if (!raf) raf = requestAnimationFrame(spring); };
      const tick = () => { if (!w.isConnected) return; const p = playing && !held ? Math.min(1, (performance.now() - t0) / DUR) : null; const k = Math.round(tgt); if (p != null) { bs[k].firstChild.style.width = p * 100 + '%'; if (p >= 1) go(k + 1 >= N ? 0 : k + 1); } else t0 = performance.now() - (parseFloat(bs[k].firstChild.style.width || 0) / 100) * DUR; requestAnimationFrame(tick); };
      $$('[data-d]', w).forEach((b) => b.addEventListener('click', () => go(Math.round(tgt) + +b.dataset.d)));
      pp.addEventListener('click', () => { playing = !playing; pp.innerHTML = ic(playing ? 'pause' : 'play'); pp.setAttribute('aria-label', playing ? 'pause' : 'play'); });
      cs.forEach((c, k) => c.addEventListener('click', () => { if (Math.abs(k - pos) > .5 && !moved) go(k); }));
      st.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(Math.round(tgt) + d); } });
      w.addEventListener('pointerenter', () => { held = true; }); w.addEventListener('pointerleave', () => { held = false; }); st.addEventListener('focusin', () => { held = true; }); st.addEventListener('focusout', () => { held = false; });
      let x0 = 0, p0 = 0, lastX = 0, lastT = 0, v = 0, drag = false, moved = false;
      st.addEventListener('pointerdown', (e) => { drag = true; moved = false; x0 = lastX = e.clientX; p0 = pos; lastT = performance.now(); cancelAnimationFrame(raf); raf = 0; st.setPointerCapture(e.pointerId); st.classList.add('drag'); });
      st.addEventListener('pointermove', (e) => { if (!drag) return; const cw = cs[0].offsetWidth; if (Math.abs(e.clientX - x0) > 4) moved = true; pos = p0 - (e.clientX - x0) / (cw * .56); pos = pos < 0 ? pos * .3 : pos > N - 1 ? N - 1 + (pos - N + 1) * .3 : pos; const now = performance.now(); v = (e.clientX - lastX) / Math.max(1, now - lastT); lastX = e.clientX; lastT = now; layout(); });
      const up = () => { if (!drag) return; drag = false; st.classList.remove('drag'); vel = 0; go(Math.round(pos - Math.max(-.6, Math.min(.6, v * .5)))); setTimeout(() => { moved = false; }, 0); };
      st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
      layout(); requestAnimationFrame(tick);
    });

    /* magnetic v2: spring physics */
    $$('[data-x="mag2"]', s).forEach((w) => {
      const els = $$('[data-m]', w).map((el) => ({ el, l: $('.ui-mg-l', el), x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 })); let raf = 0, mx = null, my = null;
      const step = () => { let moving = false;
        els.forEach((o) => { const r = o.el.getBoundingClientRect(), cx = r.left + r.width / 2 - o.x, cy = r.top + r.height / 2 - o.y; let tx = 0, ty = 0;
          if (mx != null) { const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy), R = Math.max(r.width, r.height) * .9 + 40; if (d < R) { const pull = (1 - d / R) * .45 + .15; tx = dx * pull; ty = dy * pull; } }
          o.vx = (o.vx + (tx - o.x) * .16) * .74; o.vy = (o.vy + (ty - o.y) * .16) * .74; o.x += o.vx; o.y += o.vy;
          if (Math.abs(o.vx) + Math.abs(o.vy) > .02 || Math.abs(tx - o.x) + Math.abs(ty - o.y) > .1) moving = true;
          o.el.style.transform = `translate(${o.x}px, ${o.y}px)`; if (o.l) o.l.style.transform = `translate(${o.x * .35}px, ${o.y * .35}px)`; });
        raf = moving ? requestAnimationFrame(step) : 0; };
      if (reduce) return;
      w.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; const b = els[0].el, r = b.getBoundingClientRect(); b.style.setProperty('--gx', e.clientX - r.left + 'px'); b.style.setProperty('--gy', e.clientY - r.top + 'px'); if (!raf) raf = requestAnimationFrame(step); });
      w.addEventListener('pointerleave', () => { mx = my = null; if (!raf) raf = requestAnimationFrame(step); });
      els[0].el.addEventListener('click', () => toast('you\'re on the list', 'we\'ll email you first'));
    });

    /* icon morphs */
    $$('[data-x="im"]', s).forEach((w) => {
      const L2 = [['play', 'pause'], ['open menu', 'close menu'], ['save', 'saved'], ['mute', 'unmute']], T = [['play', 'pause'], ['menu', 'close'], ['save', 'saved'], ['sound', 'muted']];
      $$('.ui-im-b', w).forEach((b, k) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', L2[k][on ? 1 : 0]); $('em', b).textContent = T[k][on ? 1 : 0]; }));
    });

    /* expanding search */
    $$('[data-x="xs"]', s).forEach((w) => {
      const box = $('.ui-xs-b', w), btn = $('.ui-xs-i', w), inp = $('input', w), rec = $('.ui-xs-r', w);
      const open = (o) => { w.classList.toggle('open', o); inp.tabIndex = o ? 0 : -1; rec.hidden = !o || !!inp.value; if (o) setTimeout(() => inp.focus(), 60); else { inp.value = ''; btn.focus(); } };
      btn.addEventListener('click', () => open(!w.classList.contains('open')));
      inp.addEventListener('input', () => { rec.hidden = !!inp.value; });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); if (e.key === 'Enter' && inp.value.trim()) toast('searching', inp.value.trim()); });
      inp.addEventListener('blur', () => later(w, () => { if (!w.contains(document.activeElement) && !inp.value) open(false); }, 150));
      $$('.ui-xs-r button', w).forEach((b) => b.addEventListener('click', () => { inp.value = b.textContent.trim(); rec.hidden = true; inp.focus(); }));
      const slash = (e) => { if (!w.isConnected) return removeEventListener('keydown', slash); if (e.key === '/' && !/input|textarea/i.test(e.target.tagName) && !e.target.isContentEditable) { e.preventDefault(); open(true); } };
      addEventListener('keydown', slash);
    });

    /* speed dial */
    $$('[data-x="sd"]', s).forEach((w) => {
      const b = $('.ui-sd-b', w), items2 = $$('.ui-sd-l button', w);
      const set = (o) => { w.classList.toggle('open', o); b.setAttribute('aria-expanded', o); items2.forEach((x) => { x.tabIndex = o ? 0 : -1; }); if (o) later(w, () => items2[items2.length - 1].focus(), 150); };
      b.addEventListener('click', (e) => { e.stopPropagation(); set(!w.classList.contains('open')); });
      items2.forEach((x) => x.addEventListener('click', () => { toast(x.getAttribute('aria-label'), 'let\'s make it'); set(false); b.focus(); }));
      w.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); b.focus(); } });
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
    });

    /* hover highlight nav */
    $$('[data-x="hn"]', s).forEach((n) => {
      const hl = $('.ui-hn-hl', n), ul = $('.ui-hn-ul', n), as = $$('a', n);
      const place = (el, a) => { el.style.transform = `translateX(${a.offsetLeft}px)`; el.style.width = a.offsetWidth + 'px'; };
      const cur = () => as.find((a) => a.hasAttribute('aria-current'));
      as.forEach((a) => { a.addEventListener('pointerenter', () => { if (!n.classList.contains('hov')) { hl.style.transition = 'none'; place(hl, a); void hl.offsetWidth; hl.style.transition = ''; } n.classList.add('hov'); place(hl, a); }); a.addEventListener('focus', () => { n.classList.add('hov'); place(hl, a); });
        a.addEventListener('click', (e) => { e.preventDefault(); as.forEach((x) => x.removeAttribute('aria-current')); a.setAttribute('aria-current', 'page'); place(ul, a); }); });
      n.addEventListener('pointerleave', () => n.classList.remove('hov')); n.addEventListener('focusout', (e) => { if (!n.contains(e.relatedTarget)) n.classList.remove('hov'); });
      requestAnimationFrame(() => place(ul, cur()));
    });

    /* date range */
    $$('[data-x="dr"]', s).forEach((w) => {
      const T = new Date(); T.setHours(0, 0, 0, 0); let view = new Date(T.getFullYear(), T.getMonth(), 1), a = null, b = null, hov = null;
      const g = $('.ui-dr-g', w), head = $('.ui-dr-h b', w), out = $('.ui-dr-o', w), apply = $('.ui-dr-f .ui-btn', w);
      const D = (d) => d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short' }).toLowerCase();
      const draw = (dir = 0) => { head.textContent = view.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' }).toLowerCase(); const st = (view.getDay() + 6) % 7, n = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate(); const lo = a && (b || hov) ? new Date(Math.min(a, b || hov)) : a, hi = a && (b || hov) ? new Date(Math.max(a, b || hov)) : a;
        let h = '<span></span>'.repeat(st); for (let d = 1; d <= n; d++) { const dt = new Date(view.getFullYear(), view.getMonth(), d), t = +dt; const cls = [t === +T ? 'today' : '', lo && t > +lo && t < +hi ? 'in' : '', lo && t === +lo ? 'lo' : '', hi && t === +hi ? 'hi' : '', !b && hov && a ? 'pre' : ''].join(' '); h += `<button data-t="${t}" class="${cls}">${d}</button>`; }
        g.innerHTML = h; if (dir) { g.style.setProperty('--dir', dir); g.classList.remove('mv'); void g.offsetWidth; g.classList.add('mv'); }
        if (a && b) { const days = Math.round((Math.max(a, b) - Math.min(a, b)) / 864e5) + 1; out.innerHTML = `<b>${D(new Date(Math.min(a, b)))} – ${D(new Date(Math.max(a, b)))}</b> · ${days} day${days > 1 ? 's' : ''}`; apply.disabled = false; } else { out.textContent = a ? 'now pick an end date' : 'pick a start date'; apply.disabled = true; } };
      g.addEventListener('click', (e) => { const btn = e.target.closest('button'); if (!btn) return; const t = +btn.dataset.t; if (!a || b) { a = t; b = null; } else b = t; $$('.ui-dr-p button', w).forEach((x) => x.classList.remove('on')); draw(); });
      g.addEventListener('pointerover', (e) => { const btn = e.target.closest('button'); if (!btn || !a || b) return; if (hov !== +btn.dataset.t) { hov = +btn.dataset.t; draw(); } });
      g.addEventListener('pointerleave', () => { if (hov) { hov = null; draw(); } });
      $$('[data-m]', w).forEach((m) => m.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + +m.dataset.m, 1); draw(+m.dataset.m); }));
      $$('.ui-dr-p button', w).forEach((p, k) => p.addEventListener('click', () => { $$('.ui-dr-p button', w).forEach((x) => x.classList.toggle('on', x === p)); const d = (n) => +new Date(T.getFullYear(), T.getMonth(), T.getDate() - n);
        [[+T, +T], [d(6), +T], [d(29), +T], [+new Date(T.getFullYear(), T.getMonth(), 1), +T], [+new Date(T.getFullYear(), T.getMonth() - 1, 1), +new Date(T.getFullYear(), T.getMonth(), 0)]].forEach((r, j) => { if (j === k) { [a, b] = r; } }); view = new Date(new Date(b).getFullYear(), new Date(b).getMonth(), 1); draw(); }));
      apply.addEventListener('click', () => toast('range applied', out.textContent));
      draw();
    });

    /* assignee picker */
    $$('[data-x="as"]', s).forEach((w) => {
      const btn = $('.ui-as-b', w), pop = $('.ui-as-p', w), ul = $('ul', pop), q = $('input', pop), stack = $('.ui-as-st', w), lab = $('.ui-as-t', w); const sel = new Set([0, 3]); let act = 0;
      const drawStack = (added) => { stack.innerHTML = [...sel].map((k) => `<span class="${k === added ? 'in' : ''}">${av(PEOPLE[k][1], PEOPLE[k][2], 26)}</span>`).join(''); lab.textContent = sel.size ? `${sel.size} assigned` : 'assign'; };
      const draw = () => { const v = q.value.trim().toLowerCase(); const list = PEOPLE.map((p, k) => [p, k]).filter(([p]) => p[0].includes(v) || p[3].includes(v)); act = Math.min(act, Math.max(0, list.length - 1));
        ul.innerHTML = list.map(([p, k], j) => `<li role="option" aria-selected="${sel.has(k)}" data-k="${k}" class="${j === act ? 'act' : ''}">${av(p[1], p[2], 28)}<span><b>${p[0]}</b><em>${p[3]}</em></span><span class="ui-as-ck">${ic('tick-02')}</span></li>`).join('') || '<li class="e">no one matches</li>'; };
      const set = (o) => { pop.hidden = !o; btn.setAttribute('aria-expanded', o); if (o) { q.value = ''; act = 0; draw(); setTimeout(() => q.focus(), 30); } };
      const toggle = (k) => { const add = !sel.has(k); add ? sel.add(k) : sel.delete(k); drawStack(add ? k : null); draw(); };
      btn.addEventListener('click', (e) => { e.stopPropagation(); set(pop.hidden); });
      ul.addEventListener('click', (e) => { const li = e.target.closest('[data-k]'); if (li) toggle(+li.dataset.k); });
      q.addEventListener('input', () => { act = 0; draw(); });
      q.addEventListener('keydown', (e) => { const lis = $$('[data-k]', ul); if (e.key === 'ArrowDown') { e.preventDefault(); act = (act + 1) % lis.length; draw(); } if (e.key === 'ArrowUp') { e.preventDefault(); act = (act - 1 + lis.length) % lis.length; draw(); } if (e.key === 'Enter' && lis[act]) { e.preventDefault(); toggle(+lis[act].dataset.k); } if (e.key === 'Escape') { set(false); btn.focus(); } });
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
      drawStack();
    });

    /* mentions */
    $$('[data-x="mn"]', s).forEach((w) => {
      const ed = $('.ui-mn-in', w), pop = $('.ui-mn-pop', w); let act = 0, hits = [], ctx = null;
      const find = () => { const sel = getSelection(); if (!sel.rangeCount || !ed.contains(sel.anchorNode) || sel.anchorNode.nodeType !== 3) return null; const t = sel.anchorNode.textContent.slice(0, sel.anchorOffset), m = t.match(/(?:^|\s)@(\w*)$/); return m ? { node: sel.anchorNode, end: sel.anchorOffset, start: sel.anchorOffset - m[1].length - 1, q: m[1].toLowerCase() } : null; };
      const draw = () => { ctx = find(); if (!ctx) { pop.hidden = true; return; } hits = PEOPLE.filter((p) => p[0].replace(' ', '').includes(ctx.q)); if (!hits.length) { pop.hidden = true; return; } act = Math.min(act, hits.length - 1);
        pop.innerHTML = hits.map((p, k) => `<li role="option" aria-selected="${k === act}" data-k="${k}">${av(p[1], p[2], 24)}<b>${p[0]}</b><em>${p[3]}</em></li>`).join('');
        const r = document.createRange(); r.setStart(ctx.node, ctx.start); r.setEnd(ctx.node, ctx.start + 1); const rr = r.getBoundingClientRect(), wr = w.getBoundingClientRect(); pop.style.left = Math.min(wr.width - 230, rr.left - wr.left) + 'px'; pop.style.top = rr.bottom - wr.top + 6 + 'px'; if (pop.hidden) { pop.hidden = false; pop.classList.remove('in'); void pop.offsetWidth; pop.classList.add('in'); } };
      const insert = (p) => { if (!ctx) return; const r = document.createRange(); r.setStart(ctx.node, ctx.start); r.setEnd(ctx.node, ctx.end); r.deleteContents(); const pill = document.createElement('span'); pill.className = 'ui-pill2 in'; pill.contentEditable = 'false'; pill.textContent = '@' + p[0].split(' ')[0]; const sp = document.createTextNode(' '); r.insertNode(sp); r.insertNode(pill); const sel = getSelection(), c = document.createRange(); c.setStart(sp, 1); c.collapse(true); sel.removeAllRanges(); sel.addRange(c); pop.hidden = true; };
      ed.addEventListener('input', () => { act = 0; draw(); });
      ed.addEventListener('keyup', (e) => { if (!['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) draw(); });
      ed.addEventListener('keydown', (e) => { if (pop.hidden) return; if (e.key === 'ArrowDown') { e.preventDefault(); act = (act + 1) % hits.length; draw(); } if (e.key === 'ArrowUp') { e.preventDefault(); act = (act - 1 + hits.length) % hits.length; draw(); } if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insert(hits[act]); } if (e.key === 'Escape') pop.hidden = true; });
      pop.addEventListener('pointerdown', (e) => { e.preventDefault(); const li = e.target.closest('[data-k]'); if (li) insert(hits[+li.dataset.k]); });
      ed.addEventListener('blur', () => later(w, () => { pop.hidden = true; }, 150));
    });

    /* mood slider */
    $$('[data-x="md"]', s).forEach((w) => {
      const r = $('input', w), m = $('.m', w), lab = $('.ui-md-l', w), W = ['awful', 'not great', 'okay', 'good', 'loved it'];
      const upd = () => { const v = r.value / 100; w.style.setProperty('--v', v); const c = 82 + (v - .5) * 44; m.setAttribute('d', `M38 ${80 - (v - .5) * 4} Q60 ${c} 82 ${80 - (v - .5) * 4}`); $$('.e', w).forEach((e) => e.setAttribute('ry', 4 + v * 5)); const k = Math.min(4, Math.floor(v * 5)); if (lab.textContent !== W[k]) { lab.textContent = W[k]; lab.classList.remove('pop'); void lab.offsetWidth; lab.classList.add('pop'); } };
      r.addEventListener('input', upd); upd();
      $('[data-send]', w).addEventListener('click', () => { w.classList.remove('sent'); void w.offsetWidth; w.classList.add('sent'); toast('thanks', `you said: ${lab.textContent}`); });
    });

    /* checklist */
    $$('[data-x="ck"]', s).forEach((w) => {
      const lis = $$('.ui-ck-l li', w), n = $('.ui-ck-n', w), ring = $('.ui-ck-ring .p', w), all = $('.ui-ck-all', w);
      const upd = () => { const d = lis.filter((l) => l.classList.contains('done')).length; n.textContent = `${d} of ${lis.length} done`; ring.style.strokeDasharray = `${d / lis.length * 100} 100`; const fin = d === lis.length; all.hidden = !fin; w.classList.toggle('fin', fin); };
      lis.forEach((li) => { const t = $('.ui-ck-t', li);
        t.addEventListener('click', () => { const o = !li.classList.contains('open'); lis.forEach((x) => { x.classList.remove('open'); $('.ui-ck-t', x).setAttribute('aria-expanded', 'false'); }); li.classList.toggle('open', o); t.setAttribute('aria-expanded', o); });
        $('[data-done]', li).addEventListener('click', () => { li.classList.add('done'); li.classList.remove('open'); t.setAttribute('aria-expanded', 'false'); upd(); const nx = lis.find((x) => !x.classList.contains('done')); if (nx) later(w, () => { nx.classList.add('open'); $('.ui-ck-t', nx).setAttribute('aria-expanded', 'true'); }, 350); }); });
      upd();
    });

    /* upload manager */
    $$('[data-x="up"]', s).forEach((w) => {
      const ul = $('.ui-up-l', w), t = $('.ui-up-t', w), ring = $('.ui-up-h .p', w), min = $('[data-min]', w), p = $('.ui-up-p', w);
      const F = [['launch-video.mp4', 18.4, 'video-01'], ['carousel-01.png', 2.2, 'image-01'], ['voiceover.m4a', 6.8, 'mic-01']].map(([n, mb, i]) => ({ n, mb, i, p: 0, st: 'up' }));
      ul.innerHTML = F.map((f, k) => `<li data-k="${k}"><span class="ui-up-ic">${ic(f.i)}</span><span class="ui-up-m"><b>${f.n}</b><em></em><span class="ui-up-bar"><i></i></span></span><button data-pa aria-label="pause">${ic('pause')}</button><button data-x2 aria-label="cancel">${ic('cancel-01')}</button></li>`).join('');
      const draw = () => { const live = F.filter((f) => f.st !== 'x'), tot = live.reduce((a, f) => a + f.p, 0) / Math.max(1, live.length), done = live.filter((f) => f.st === 'ok').length;
        ring.style.strokeDasharray = `${tot} 100`; t.textContent = done === live.length ? `${done} uploaded` : `uploading ${live.length - done} file${live.length - done > 1 ? 's' : ''} · ${Math.round(tot)}%`; w.classList.toggle('done', done === live.length);
        F.forEach((f, k) => { const li = $(`[data-k="${k}"]`, ul); if (!li) return; $('.ui-up-bar i', li).style.width = f.p + '%'; $('em', li).textContent = f.st === 'ok' ? `${f.mb} mb · done` : f.st === 'pa' ? `paused at ${Math.round(f.p)}%` : `${(f.mb * f.p / 100).toFixed(1)} of ${f.mb} mb`; li.dataset.st = f.st; }); };
      alive(w, () => { F.forEach((f) => { if (f.st === 'up') { f.p = Math.min(100, f.p + 18 / f.mb + Math.random() * 3); if (f.p >= 100) f.st = 'ok'; } }); draw(); }, 140);
      ul.addEventListener('click', (e) => { const li = e.target.closest('li'); if (!li) return; const f = F[+li.dataset.k];
        if (e.target.closest('[data-pa]') && f.st !== 'ok') { f.st = f.st === 'pa' ? 'up' : 'pa'; const b = e.target.closest('[data-pa]'); b.innerHTML = ic(f.st === 'pa' ? 'play' : 'pause'); b.setAttribute('aria-label', f.st === 'pa' ? 'resume' : 'pause'); }
        if (e.target.closest('[data-x2]')) { f.st = 'x'; li.classList.add('out'); later(li, () => li.remove(), 300); } draw(); });
      min.addEventListener('click', () => { const m = !p.classList.contains('min'); p.classList.toggle('min', m); min.setAttribute('aria-expanded', !m); min.setAttribute('aria-label', m ? 'expand' : 'minimise'); });
      draw();
    });

    /* bento */
    $$('[data-x="bn"]', s).forEach((w) => {
      const tp = $('.ui-bn-type', w), word = $('.ui-bn-word', w); const LINES = ['your exam is in 6 hours. same.', 'stop rewriting your notes.', 'study with me, 25 minutes.']; let li = 0, ci = 0, del = false;
      const type = () => { if (!w.isConnected) return; const t = LINES[li]; ci += del ? -1 : 1; tp.textContent = t.slice(0, ci); let wait = del ? 25 : 55; if (!del && ci === t.length) { del = true; wait = 1600; } else if (del && ci === 0) { del = false; li = (li + 1) % LINES.length; wait = 250; } setTimeout(type, wait); }; type();
      const W = ['hello', 'hola', 'bonjour', 'ciao', 'hallo', 'olá', 'namaste', 'salut']; let wi = 0; alive(w, () => { wi = (wi + 1) % W.length; word.classList.remove('in'); void word.offsetWidth; word.textContent = W[wi]; word.classList.add('in'); }, 1400);
    });

    /* activity rings */
    $$('[data-x="rg"]', s).forEach((w) => {
      const svg = $('svg', w), ul = $('.ui-rg-l', w), R = [['posts', '#f43f5e', 5, 7], ['saves', '#84cc16', 2400, 2000], ['followers', '#06b6d4', 300, 500]], radii = [80, 58, 36];
      svg.innerHTML = R.map(([, c], k) => `<circle cx="100" cy="100" r="${radii[k]}" style="--c:${c}" class="bg"/><circle cx="100" cy="100" r="${radii[k]}" style="--c:${c}" class="fg" pathLength="100"/><circle cx="100" cy="100" r="${radii[k]}" style="--c:${c}" class="fg2" pathLength="100"/>`).join('');
      ul.innerHTML = R.map(([n, c], k) => `<li style="--c:${c}"><i></i><span><b>${n}</b><em><span class="ui-roll">0</span> / ${R[k][3].toLocaleString('en-AU')}</em></span><span class="ui-rg-p">0%</span></li>`).join('');
      const draw = () => R.forEach(([, , v, goal], k) => { const p = v / goal * 100; const fg = $$('.fg', svg)[k], fg2 = $$('.fg2', svg)[k]; fg.style.strokeDasharray = `${Math.min(100, p)} 100`; fg2.style.strokeDasharray = `${Math.max(0, Math.min(100, p - 100))} 100`; const li = $$('li', ul)[k]; roll($('.ui-roll', li), v.toLocaleString('en-AU')); $('.ui-rg-p', li).textContent = Math.round(p) + '%'; li.classList.toggle('over', p > 100); });
      $('[data-next]', w).addEventListener('click', () => { R.forEach((r) => { r[2] = Math.round(r[3] * (.3 + Math.random() * 1.1)); }); draw(); });
      requestAnimationFrame(() => requestAnimationFrame(draw));
    });

    /* week schedule */
    $$('[data-x="sc"]', s).forEach((w) => {
      const tcol = $('.ui-sc-t', w), days = $('.ui-sc-d', w), tip = $('.ui-sc-tip', w), H0 = 17, H1 = 22, DN = ['mon', 'tue', 'wed', 'thu', 'fri'];
      const EV = [[0, 19.5, .75, 'study timer hook', 'tiktok', '#6366f1'], [1, 18, 1, 'founder story', 'linkedin', '#0a66c2'], [1, 20, .5, 'streak reminder', 'youtube', '#ef4444'], [2, 19.5, 1, 'exam week carousel', 'instagram', '#ec4899'], [3, 21, .75, 'night before the hsc', 'tiktok', '#6366f1'], [4, 18.5, 1.5, 'live q&a', 'youtube', '#ef4444']];
      tcol.innerHTML = '<span></span>' + Array.from({ length: H1 - H0 }, (_, k) => `<span>${H0 + k - 12}pm</span>`).join('');
      const pct = (h) => (h - H0) / (H1 - H0) * 100;
      days.innerHTML = DN.map((d, k) => `<div class="ui-sc-col" data-d="${k}"><p>${d}</p><div class="ui-sc-in">${EV.filter((e) => e[0] === k).map((e) => `<button class="ui-sc-ev" style="top:${pct(e[1])}%;height:${e[2] / (H1 - H0) * 100}%;--c:${e[5]}" data-i="${EV.indexOf(e)}"><b>${e[3]}</b><em>${e[4]}</em></button>`).join('')}</div></div>`).join('') + '<span class="ui-sc-now" aria-hidden="true"><i></i></span>';
      const now = $('.ui-sc-now', days); const tm = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60; const hh = h < H0 || h > H1 ? 19.75 : h; now.style.top = `calc(26px + (100% - 26px) * ${pct(hh) / 100})`; }; tm(); alive(w, tm, 30000);
      days.addEventListener('pointerover', (e) => { const ev = e.target.closest('.ui-sc-ev'); if (!ev) { tip.classList.remove('on'); return; } const x = EV[+ev.dataset.i]; if (!x) return; const fmt = (h) => `${Math.floor(h) - 12}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}pm`; tip.innerHTML = `<b>${x[3]}</b>${x[4]} · ${fmt(x[1])} – ${fmt(x[1] + x[2])}`; const r = ev.getBoundingClientRect(), wr = w.getBoundingClientRect(); tip.style.left = r.left - wr.left + r.width / 2 + 'px'; tip.style.top = r.top - wr.top + 'px'; tip.classList.add('on'); });
      days.addEventListener('pointerleave', () => tip.classList.remove('on'));
      days.addEventListener('click', (e) => { const inr = e.target.closest('.ui-sc-in'); if (!inr || e.target.closest('.ui-sc-ev')) return; const r = inr.getBoundingClientRect(), h = H0 + Math.floor((e.clientY - r.top) / r.height * (H1 - H0) * 2) / 2; const b = document.createElement('button'); b.className = 'ui-sc-ev new'; b.style.cssText = `top:${pct(h)}%;height:${.5 / (H1 - H0) * 100}%;--c:#10b981`; b.innerHTML = '<b>new post</b><em>draft</em>'; inr.appendChild(b); toast('slot added', `${DN[+inr.parentElement.dataset.d]} at ${Math.floor(h) - 12}:${h % 1 ? '30' : '00'}pm`); });
    });

    /* code block */
    $$('[data-x="cd"]', s).forEach((w) => {
      const code = $('code', w), tabs = $$('[role="tab"]', w), pill = $('.ui-cd-pill', w), cp = $('.ui-cd-cp', w);
      const SRC = [
        ['<button class="ui-btn" data-demo="load">', '  save changes', '</button>', '', '<!-- loading state -->', '<button class="ui-btn" disabled>', '  <span class="ui-spin"></span>saving…', '</button>'],
        ['.ui-btn {', '  min-height: 44px;', '  padding: 0 16px;', '  border-radius: 10px;', '  transition: transform .25s var(--ui-spring);', '}', '.ui-btn:active { transform: scale(.95); }'],
        ['btn.addEventListener(\'click\', async () => {', '  btn.disabled = true;', '  await save();', '  btn.disabled = false;', '  toast(\'saved\', \'your changes are live\');', '});'],
      ], HL = [[1, 6], [4, 6], [1, 3]];
      const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const RX = [/(<!--.*?-->)|(<\/?)([a-z0-9-]+)|([a-z-]+)(=)("[^"]*")/g, /(\/\*.*?\*\/)|(^\s*[.#]?[a-z-]+(?=\s*\{))|([a-z-]+)(:\s)|(var\(--[a-z-]+\))/g, /(\/\/.*$)|('[^']*')|\b(async|await|const|true|false|function|return)\b/g];
      const wrap = (k, g) => k === 0 ? (g[0] ? `<span class="c">${esc(g[0])}</span>` : g[1] != null ? `${esc(g[1])}<span class="t">${g[2]}</span>` : `<span class="a">${g[3]}</span>=<span class="s">${esc(g[5])}</span>`)
        : k === 1 ? (g[0] ? `<span class="c">${esc(g[0])}</span>` : g[1] ? `<span class="t">${esc(g[1])}</span>` : g[2] ? `<span class="a">${g[2]}</span>${g[3]}` : `<span class="k">${esc(g[4])}</span>`)
        : (g[0] ? `<span class="c">${esc(g[0])}</span>` : g[1] ? `<span class="s">${esc(g[1])}</span>` : `<span class="k">${g[2]}</span>`);
      const hi = (l, k) => { let out = '', last = 0; l.replace(RX[k], (m, ...g) => { const at = g[g.length - 2]; out += esc(l.slice(last, at)) + wrap(k, g.slice(0, -2)); last = at + m.length; return m; }); return out + esc(l.slice(last)); };
      const show = (k) => { tabs.forEach((t, j) => t.setAttribute('aria-selected', j === k)); pill.style.transform = `translateX(${tabs[k].offsetLeft}px)`; pill.style.width = tabs[k].offsetWidth + 'px'; code.innerHTML = SRC[k].map((l, j) => `<span class="ln${HL[k].includes(j + 1) ? ' hl' : ''}" style="--j:${j}"><i>${j + 1}</i>${hi(l, k) || ' '}</span>`).join(''); w._k = k; };
      tabs.forEach((t, k) => t.addEventListener('click', () => show(k)));
      cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(SRC[w._k].join('\n')); } catch {} cp.classList.add('ok'); later(cp, () => cp.classList.remove('ok'), 1500); });
      requestAnimationFrame(() => show(0));
    });

    /* terminal */
    $$('[data-x="tm"]', s).forEach((w) => {
      const pre = $('.ui-tm-b', w); let run = 0;
      const play = () => { const id = ++run; pre.innerHTML = ''; const line = (h, cls = '') => { const d = document.createElement('span'); d.className = 'ln ' + cls; d.innerHTML = h; pre.appendChild(d); pre.scrollTop = pre.scrollHeight; return d; };
        const cmd = 'npx woki add button dialog toast', p = line('<span class="pr">❯</span> <span class="cm"></span><span class="cur"></span>'); const cm = $('.cm', p); let i = 0;
        const typeIt = () => { if (id !== run || !w.isConnected) return; cm.textContent = cmd.slice(0, ++i); if (i < cmd.length) setTimeout(typeIt, 30 + Math.random() * 40); else { $('.cur', p).remove(); setTimeout(out, 300); } };
        const SP = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
        const out = () => { const sp = line('<span class="sp">⠋</span> resolving 3 components', 'dim'); let f = 0; const t = setInterval(() => { if (id !== run || !w.isConnected) return clearInterval(t); $('.sp', sp).textContent = SP[f++ % SP.length]; }, 70);
          setTimeout(() => { clearInterval(t); if (id !== run) return; sp.innerHTML = '<span class="ok">✓</span> resolved 3 components <span class="dim">· 0 dependencies</span>'; ['button', 'dialog', 'toast'].forEach((n, k) => setTimeout(() => id === run && line(`  <span class="ok">+</span> components/ui/${n}.html`), 200 + k * 160)); setTimeout(() => { if (id !== run) return; line(''); line('<span class="ok">done</span> in 0.8s. light and dark included.'); line('<span class="pr">❯</span> <span class="cur"></span>'); }, 800); }, 1300); };
        typeIt(); };
      $('button', w).addEventListener('click', play); play();
    });

    /* lightbox */
    $$('[data-x="lx"]', s).forEach((w) => {
      const ts = $$('.ui-lx-t', w), CAP = ['late night desk', 'golden hour notes', 'library, week 9', 'neon flashcards', 'rainy saturday', 'exam morning']; let ov = null, k = 0;
      const open = (i) => { k = i; const t = ts[i], a = w.getBoundingClientRect(), r = t.getBoundingClientRect(); ov = document.createElement('div'); ov.className = 'ui-lx-o'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'image viewer');
        ov.innerHTML = `<div class="ui-lx-bg"></div><div class="ui-lx-img" style="${t.getAttribute('style')}"><span class="ui-lx-art"></span></div><div class="ui-lx-bar"><span class="ui-lx-c"></span><b class="ui-lx-cap"></b><span><button data-d="-1" aria-label="previous">${ic('arrow-left-01')}</button><button data-d="1" aria-label="next">${ic('arrow-right-01')}</button><button data-close aria-label="close">${ic('cancel-01')}</button></span></div>`;
        w.appendChild(ov); const img = $('.ui-lx-img', ov), ir = img.getBoundingClientRect(); t.style.visibility = 'hidden';
        img.animate([{ transform: `translate(${r.left - ir.left}px, ${r.top - ir.top}px) scale(${r.width / ir.width}, ${r.height / ir.height})`, borderRadius: '12px' }, { transform: 'none', borderRadius: '16px' }], { duration: reduce ? 1 : 480, easing: 'cubic-bezier(.2,1.1,.3,1)' });
        cap(); later(ov, () => ov.classList.add('in'), 20); $('[data-close]', ov).focus({ preventScroll: true });
        $('[data-close]', ov).addEventListener('click', close); $('.ui-lx-bg', ov).addEventListener('click', close); $$('[data-d]', ov).forEach((b) => b.addEventListener('click', () => nav(+b.dataset.d)));
        let x0 = null; img.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); img.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 40) nav(e.clientX < x0 ? 1 : -1); x0 = null; }); void a; };
      const cap = () => { $('.ui-lx-c', ov).textContent = `${k + 1} / ${ts.length}`; $('.ui-lx-cap', ov).textContent = CAP[k]; };
      const nav = (d) => { const nk = (k + d + ts.length) % ts.length, img = $('.ui-lx-img', ov); img.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-d * 40}px)`, opacity: 0 }], { duration: reduce ? 1 : 160, easing: 'ease-in' }).onfinish = () => { ts[k].style.visibility = ''; k = nk; ts[k].style.visibility = 'hidden'; img.setAttribute('style', ts[k].getAttribute('style')); cap(); img.animate([{ transform: `translateX(${d * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: reduce ? 1 : 300, easing: 'cubic-bezier(.2,1,.3,1)' }); }; };
      const close = () => { if (!ov) return; const o = ov, img = $('.ui-lx-img', o), t = ts[k], r = t.getBoundingClientRect(), ir = img.getBoundingClientRect(); ov = null; o.classList.remove('in');
        img.animate([{ transform: 'none' }, { transform: `translate(${r.left - ir.left}px, ${r.top - ir.top}px) scale(${r.width / ir.width}, ${r.height / ir.height})`, borderRadius: '12px' }], { duration: reduce ? 1 : 380, easing: 'cubic-bezier(.3,1,.4,1)' }).onfinish = () => { o.remove(); t.style.visibility = ''; t.focus(); }; };
      ts.forEach((t, i) => t.addEventListener('click', () => open(i)));
      w.addEventListener('keydown', (e) => { if (!ov) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') nav(1); if (e.key === 'ArrowLeft') nav(-1); });
    });

    /* tone rewrite */
    $$('[data-x="tn"]', s).forEach((w) => {
      const t = $('.ui-tn-t', w), r = $('input', w); let len = 1;
      const V = [
        ['we are pleased to announce our new study application.', 'we are pleased to announce a new study application designed to improve examination outcomes.', 'we are pleased to announce a new study application, designed to improve examination outcomes through structured, evidence-based daily practice.'],
        ['introducing our new study app.', 'introducing a new study app built to help students perform better in exams.', 'introducing a new study app built to help students perform better in exams, with short daily sessions that fit around school.'],
        ['meet our new study app.', 'meet the new study app that helps you do better in exams.', 'meet the new study app that helps you do better in exams, in about twenty minutes a day.'],
        ['new study app. it actually works.', 'we made a study app that actually works. twenty minutes a day.', 'we made a study app that actually works. twenty minutes a day, no rewriting notes, and your grades go up.'],
        ['exam in 6 hours? same.', 'your exam is in 6 hours and you just opened tiktok. same. this helps.', 'your exam is in 6 hours and you just opened tiktok. same. here\'s the 20 minute trick that actually got me through mine.'],
      ];
      const upd = () => { const v = V[+r.value][len]; if (t.textContent === v) return; t.classList.add('out'); later(t, () => { t.textContent = v; t.classList.remove('out'); }, 160); w.style.setProperty('--tv', r.value / 4); };
      r.addEventListener('input', upd);
      $$('[data-l]', w).forEach((b) => b.addEventListener('click', () => { $$('[data-l]', w).forEach((x) => x.setAttribute('aria-checked', x === b)); len = +b.dataset.l; upd(); }));
      t.textContent = V[2][1]; w.style.setProperty('--tv', .5);
    });

    /* reasoning trace */
    $$('[data-x="rs"]', s).forEach((w) => {
      const h = $('.ui-rs-h', w), ti = $('.ui-rs-ti', w), ol = $('.ui-rs-l', w), ans = $('.ui-rs-a', w), again = $('[data-again]', w); let run = 0;
      const STEPS = [['think', 'ai-brain-01', 'the question is about timing, not content. i need data on when students scroll.'], ['search', 'search-01', 'searched <q>student tiktok usage by hour</q>', ['tiktok.com', 'studentlife.org', 'pew research']], ['read', 'book-open-01', 'read 3 sources. usage peaks 8–10pm on school nights.'], ['think', 'ai-brain-01', 'saves lag posts by about 40 minutes, so post a little before the peak.'], ['decide', 'checkmark-circle-02', 'recommend 7:30pm on weeknights.']];
      const go = () => { const id = ++run; ol.innerHTML = ''; ans.textContent = ''; again.hidden = true; ti.className = 'ui-rs-ti ui-shimmer'; ti.textContent = 'thinking'; h.setAttribute('aria-expanded', 'true'); w.classList.remove('shut'); const t0 = Date.now();
        STEPS.forEach(([k, i, txt, src], j) => later(w, () => { if (id !== run) return; ol.insertAdjacentHTML('beforeend', `<li data-k="${k}"><span class="ui-rs-i">${ic(i)}</span><div><p>${txt}</p>${src ? `<div class="ui-rs-src">${src.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}</div></li>`); }, 300 + j * 850));
        later(w, () => { if (id !== run) return; ti.className = 'ui-rs-ti'; ti.textContent = `thought for ${Math.round((Date.now() - t0) / 1000)}s`; w.classList.add('shut'); h.setAttribute('aria-expanded', 'false'); let k2 = 0; const words = 'post at 7:30pm on weeknights. students are winding down from homework and saves peak about 40 minutes later.'.split(' '); const tick = () => { if (id !== run || !w.isConnected) return; ans.textContent = words.slice(0, ++k2).join(' '); if (k2 < words.length) setTimeout(tick, 40); else again.hidden = false; }; tick(); }, 300 + STEPS.length * 850 + 300); };
      h.addEventListener('click', () => { const o = h.getAttribute('aria-expanded') !== 'true'; h.setAttribute('aria-expanded', o); w.classList.toggle('shut', !o); });
      again.addEventListener('click', go); go();
    });

    /* editable plan */
    $$('[data-x="pe"]', s).forEach((w) => {
      const ol = $('.ui-pe-l', w), form = $('form', w), inp = $('input', form), st = $('.ui-pe-st', w), runB = $('[data-run]', w); let running = false;
      const row = (t) => `<li><button class="ui-pe-h2" aria-label="drag to reorder">${ic('drag-drop-vertical')}</button><span class="ui-pe-n"></span><span class="ui-pe-t" contenteditable="true" spellcheck="false">${t}</span><button class="ui-pe-x" aria-label="remove step">${ic('cancel-01')}</button></li>`;
      ol.innerHTML = ['research 40 competitor posts', 'draft 5 hooks in your voice', 'make 3 videos from the best hooks', 'schedule them for 7:30pm'].map(row).join('');
      const renum = () => $$('li', ol).forEach((li, k) => { $('.ui-pe-n', li).textContent = k + 1; });
      ol.addEventListener('click', (e) => { const x = e.target.closest('.ui-pe-x'); if (x && !running) { const li = x.parentElement; li.classList.add('out'); later(li, () => { li.remove(); renum(); }, 250); } });
      ol.addEventListener('keydown', (e) => { if (e.target.classList.contains('ui-pe-t') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
      form.addEventListener('submit', (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v || running) return; ol.insertAdjacentHTML('beforeend', row(v.replace(/</g, '&lt;'))); ol.lastElementChild.classList.add('in'); inp.value = ''; renum(); });
      let drag = null, y0 = 0;
      ol.addEventListener('pointerdown', (e) => { const h = e.target.closest('.ui-pe-h2'); if (!h || running) return; e.preventDefault(); drag = h.parentElement; y0 = e.clientY; drag.classList.add('drag'); h.setPointerCapture(e.pointerId); });
      ol.addEventListener('pointermove', (e) => { if (!drag) return; let dy = e.clientY - y0; const sib = dy > 0 ? drag.nextElementSibling : drag.previousElementSibling; if (sib && Math.abs(dy) > sib.offsetHeight / 2) { const b = drag.getBoundingClientRect().top; flipEls($$('li', ol).filter((x) => x !== drag), () => (dy > 0 ? sib.after(drag) : sib.before(drag)), 260); const m = drag.getBoundingClientRect().top - b; y0 += m; dy -= m; renum(); } drag.style.transform = `translateY(${dy}px)`; });
      const end = () => { if (!drag) return; drag.classList.remove('drag'); drag.style.transform = ''; drag = null; }; ol.addEventListener('pointerup', end); ol.addEventListener('pointercancel', end);
      runB.addEventListener('click', () => { if (running) return; running = true; w.classList.add('run'); st.textContent = 'running'; runB.disabled = true; $$('.ui-pe-t', ol).forEach((t) => { t.contentEditable = 'false'; }); const lis = $$('li', ol);
        lis.forEach((li, k) => { later(li, () => li.classList.add('now'), k * 1100); later(li, () => { li.classList.remove('now'); li.classList.add('ok'); if (k === lis.length - 1) { st.textContent = 'done'; w.classList.add('fin'); later(w, () => { running = false; w.classList.remove('run', 'fin'); st.textContent = 'draft'; runB.disabled = false; lis.forEach((x) => x.classList.remove('ok')); $$('.ui-pe-t', ol).forEach((t) => { t.contentEditable = 'true'; }); }, 2600); } }, k * 1100 + 1000); }); });
      renum();
    });

    /* live captions */
    $$('[data-x="cc"]', s).forEach((w) => {
      const cap = $('.ui-cc-cap', w), who = $('b', cap), txt = $('span', cap), tr = $('.ui-cc-tr', w), pp = $('.ui-cc-pp', w);
      const S2 = [['maya', 'so the carousel did really well last week'], ['jordan', 'yeah two thousand saves which is four times normal'], ['maya', 'i think it was the time we posted it'], ['jordan', 'seven thirty right before people go to bed'], ['maya', 'let\'s do that for every post this week']]; let li = 0, wi = 0, playing = true, sec = 0;
      tr.innerHTML = S2.map(([n, t], k) => `<li data-k="${k}"><em>0:${String(k * 4).padStart(2, '0')}</em><b>${n}</b><span>${t}</span></li>`).join('');
      const step = () => { if (!playing) return; const [n, t] = S2[li], words = t.split(' '); if (wi === 0) { who.textContent = n; who.dataset.n = n; $$('li', tr).forEach((x, k) => x.classList.toggle('on', k === li)); const cur = $$('li', tr)[li]; tr.scrollTo({ top: cur.offsetTop - tr.offsetTop - 40, behavior: reduce ? 'auto' : 'smooth' }); }
        txt.innerHTML = words.map((x, k) => `<span class="${k < wi ? 'said' : k === wi ? 'now' : ''}">${x}</span>`).join(' '); wi++; if (wi > words.length) { wi = 0; li = (li + 1) % S2.length; } sec++; };
      alive(w, step, 260);
      pp.addEventListener('click', () => { playing = !playing; pp.innerHTML = ic(playing ? 'pause' : 'play'); pp.setAttribute('aria-label', playing ? 'pause' : 'play'); w.classList.toggle('paused', !playing); });
      void sec;
    });
  }

  const prev = L.wire; L.wire = (sc, toast) => { prev(sc, toast); wire(sc, toast); };
})();
