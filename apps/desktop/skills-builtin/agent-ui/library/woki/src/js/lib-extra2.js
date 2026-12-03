/* woki components — batch three: unique buttons, effects, data, specialised and more ai. merges into window.WOKI_LIB. */
(() => {
  const L = window.WOKI_LIB; if (!L) return;
  const ic = (n) => `<i class="hgi hgi-stroke hgi-${n}" aria-hidden="true"></i>`;
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  const items = [
    /* ---------- forms (the slider, rebuilt) ---------- */
    { id: 'slider', g: 'forms', n: 'slider', i: 'sliders-horizontal', d: 'a value bubble that follows the thumb, a fill that meets it exactly, ticks, and a two-thumb range. native inputs underneath, so keys and screen readers just work.', h: `<div class="stack-v" style="width:340px;gap:34px">
  <div class="ui-range" data-x="range" data-fmt="{v} posts">
    <div class="ui-range-top"><label for="rg-1">posts per week</label><output for="rg-1"></output></div>
    <div class="ui-range-box">
      <span class="ui-range-track"><i class="ui-range-fill"></i></span>
      <span class="ui-range-ticks" aria-hidden="true"></span>
      <span class="ui-range-thumb" aria-hidden="true"><b class="ui-range-tip"></b></span>
      <input type="range" id="rg-1" min="0" max="28" step="1" value="12" />
    </div>
  </div>
  <div class="ui-range ui-range--dual" data-x="range2" data-fmt="\${v}">
    <div class="ui-range-top"><span id="rg-2l">budget per month</span><output></output></div>
    <div class="ui-range-box">
      <span class="ui-range-track"><i class="ui-range-fill"></i></span>
      <span class="ui-range-thumb" data-t="a" aria-hidden="true"><b class="ui-range-tip"></b></span>
      <span class="ui-range-thumb" data-t="b" aria-hidden="true"><b class="ui-range-tip"></b></span>
      <input type="range" min="0" max="500" step="10" value="80" aria-labelledby="rg-2l" aria-label="minimum" />
      <input type="range" min="0" max="500" step="10" value="320" aria-labelledby="rg-2l" aria-label="maximum" />
    </div>
  </div>
</div>` },
    { id: 'password', g: 'forms', n: 'password strength', i: 'square-lock-02', d: 'a meter that fills as you type, rules that tick off one by one, and a show button that does not move your cursor.', h: `<div class="ui-pw" data-x="pw">
  <label class="ui-label" for="pw-in">new password</label>
  <div class="ui-pw-in"><input id="pw-in" type="password" autocomplete="new-password" placeholder="at least 10 characters" /><button type="button" aria-label="show password" aria-pressed="false">${ic('view')}</button></div>
  <div class="ui-pw-bar" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <p class="ui-pw-l" aria-live="polite">too short</p>
  <ul class="ui-pw-rules"><li data-r="len">10+ characters</li><li data-r="num">a number</li><li data-r="case">upper and lower case</li><li data-r="sym">a symbol</li></ul>
</div>` },
    { id: 'color-picker', g: 'forms', n: 'brand colour', i: 'paint-board', d: 'swatches with a springy ring, a hex field that validates as you type, and a live preview of the brand.', h: `<div class="ui-color" data-x="color">
  <div class="ui-color-prev"><span class="ui-color-logo">w</span><span><b>woki</b><em>this is your brand</em></span><button class="ui-color-cta" tabindex="-1">follow</button></div>
  <div class="ui-swatches" role="radiogroup" aria-label="brand colour"></div>
  <label class="ui-hex"><span>#</span><input value="6366f1" maxlength="6" aria-label="hex colour" spellcheck="false" /><button type="button" aria-label="copy hex">${ic('copy-01')}</button></label>
</div>` },

    /* ---------- buttons ---------- */
    { id: 'shine-button', g: 'buttons', n: 'shimmer border', i: 'star', d: 'a thin light that circles the edge forever. calm enough for a primary call to action.', h: `<div class="row-h" style="gap:14px">
  <button class="ui-shine"><span>${ic('sparkles')}get started</span></button>
  <button class="ui-shine ui-shine--light"><span>book a demo</span></button>
</div>` },
    { id: 'glow-button', g: 'buttons', n: 'glow button', i: 'flash', d: 'a moving gradient with its own soft light underneath. the glow leans in on hover.', h: `<button class="ui-glow"><span>try postrush free</span>${ic('arrow-right-01')}</button>` },
    { id: 'keycap', g: 'buttons', n: 'keycaps', i: 'keyboard', d: 'keys with real travel. press them, or press the same keys on your keyboard and watch them go down.', h: `<div class="ui-keys" data-x="keys">
  <button class="ui-key ui-key--wide" data-k="Meta Control">${navigator.platform && /mac/i.test(navigator.platform) ? '⌘' : 'ctrl'}</button><button class="ui-key ui-key--wide" data-k="Shift">shift</button><button class="ui-key" data-k="k">k</button><button class="ui-key ui-key--enter" data-k="Enter">enter ↵</button>
</div>` },
    { id: 'morph-submit', g: 'buttons', n: 'morphing submit', i: 'loading-03', d: 'the button becomes the spinner, then the tick. one shape, three states, no layout jump.', h: `<button class="ui-morph" data-x="morph"><span class="ui-morph-t">publish post</span><span class="ui-morph-s" aria-hidden="true"></span><span class="ui-morph-c" aria-hidden="true">${CHECK}</span></button>` },
    { id: 'slide-confirm', g: 'buttons', n: 'slide to confirm', i: 'arrow-right-double', d: 'drag the knob all the way to publish. let go early and it springs home. enter works too.', h: `<div class="ui-slide" data-x="slide">
  <span class="ui-slide-fill" aria-hidden="true"></span>
  <span class="ui-slide-t">slide to publish</span>
  <button class="ui-slide-k" aria-label="publish, press enter or drag right">${ic('arrow-right-01')}</button>
</div>` },
    { id: 'ripple', g: 'buttons', n: 'ripple', i: 'circle', d: 'ink that spreads from exactly where you pressed. works with keyboard presses too, from the centre.', h: `<div class="row-h" data-x="ripple"><button class="ui-btn ui-ripple">save draft</button><button class="ui-btn ui-btn--outline ui-ripple">preview</button><button class="ui-btn ui-btn--secondary ui-ripple ui-btn--icon" aria-label="like">${ic('favourite')}</button></div>` },
    { id: 'confetti', g: 'buttons', n: 'confetti button', i: 'gift', d: 'for the moments that deserve it. confetti with real arcs and gravity, from the button itself.', h: `<button class="ui-btn ui-confetti" data-x="confetti">${ic('rocket-01')}ship it</button>` },
    { id: 'theme-toggle', g: 'buttons', n: 'theme toggle', i: 'sun-03', d: 'the sun folds into a moon. rays tuck away, a bite appears, it all rotates in one move.', h: `<button class="ui-theme" data-x="theme" aria-pressed="false" aria-label="dark mode">
  <svg viewBox="0 0 24 24" aria-hidden="true"><mask id="ui-moon"><rect width="24" height="24" fill="#fff"/><circle class="ui-theme-bite" cx="24" cy="4" r="7" fill="#000"/></mask><circle class="ui-theme-core" cx="12" cy="12" r="5" mask="url(#ui-moon)"/><g class="ui-theme-rays"><path d="M12 1.5v2.2M12 20.3v2.2M1.5 12h2.2M20.3 12h2.2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5"/></g></svg>
</button>` },

    /* ---------- effects ---------- */
    { id: 'aurora', g: 'effects', n: 'aurora', i: 'sun-cloud-01', d: 'slow, blurred colour that drifts behind a headline. pure css, and it stops for reduced motion.', h: `<div class="ui-aurora"><span></span><span></span><span></span><div class="ui-aurora-c"><p>introducing</p><h3>a marketing team that never sleeps</h3><button class="ui-btn ui-btn--sm" style="background:#fff;color:#111">join the waitlist</button></div></div>` },
    { id: 'gradient-text', g: 'effects', n: 'gradient text', i: 'text-font', d: 'a headline with colour that slowly flows through it. readable at every frame.', h: `<h3 class="ui-gtext">build it.<br /><span>then get it seen.</span></h3>` },
    { id: 'typewriter', g: 'effects', n: 'typewriter', i: 'keyboard', d: 'one phrase, rotating endings. types, waits, deletes faster than it typed, like a person.', h: `<p class="ui-type" data-x="type">i build <span class="ui-type-w" data-words="products|audiences|brands|study tools|things people use"></span></p>` },
    { id: 'marquee', g: 'effects', n: 'marquee', i: 'arrow-left-right', d: 'two rows drifting in opposite directions, faded at the edges. hover to pause and read.', h: `<div class="ui-marq">
  <div class="ui-marq-row"><div>${['tiktok', 'instagram', 'youtube', 'linkedin', 'x', 'threads', 'pinterest'].map((n) => `<span>${ic({ tiktok: 'tiktok', instagram: 'instagram', youtube: 'youtube', linkedin: 'linkedin-01', x: 'new-twitter', threads: 'threads', pinterest: 'pinterest' }[n])}${n}</span>`).join('')}</div></div>
  <div class="ui-marq-row ui-marq-row--rev"><div>${['8.7m views', '390k likes', '12 languages', '5 platforms', '0 ad spend', '1 founder'].map((n) => `<span class="ui-marq-stat">${n}</span>`).join('')}</div></div>
</div>` },
    { id: 'scramble', g: 'effects', n: 'scramble text', i: 'shuffle', d: 'letters decode into place from noise. hover a word, or replay the whole line.', h: `<div class="ui-scr" data-x="scramble"><p><span>signal</span> <span>over</span> <span>noise</span></p><button class="ui-btn ui-btn--outline ui-btn--sm" data-replay>${ic('refresh')}decode</button></div>` },
    { id: 'border-beam', g: 'effects', n: 'border beam', i: 'loading-01', d: 'a beam of light that travels the border of a card, for the one thing on the page that is live.', h: `<div class="ui-beam"><div class="ui-beam-in"><span class="ui-beam-ico">${ic('ai-chat-02')}</span><b>agent is drafting</b><span>3 posts for tomorrow · 40s left</span></div></div>` },
    { id: 'flip-card', g: 'effects', n: 'flip card', i: 'rotate-01', d: 'a number on the front, the story on the back. tap, click or press enter to turn it over.', h: `<button class="ui-flip" data-x="flip" aria-pressed="false" aria-label="flip card"><span class="ui-flip-in"><span class="ui-flip-f"><em>studymax</em><b>8.7m</b><span>views, no ad budget</span><i>${ic('rotate-01')}tap to flip</i></span><span class="ui-flip-b"><em>how</em><span>40 videos posted by hand. we watched which ones got saved, then made more of those.</span><i>${ic('rotate-01')}tap to flip back</i></span></span></button>` },
    { id: 'compare', g: 'effects', n: 'before / after', i: 'image-composition', d: 'drag the divider to compare two versions. the handle is a real range input underneath.', h: `<div class="ui-cmp" data-x="compare" style="--c:50%">
  <div class="ui-cmp-a"><span class="ui-cmp-tag">before</span><div class="ui-cmp-post"><b>New Post!!</b><span>Check out our app. Link in bio.</span></div></div>
  <div class="ui-cmp-b"><span class="ui-cmp-tag">after</span><div class="ui-cmp-post"><b>your exam is in 6 hours.</b><span>here's the 20 minute trick.</span></div></div>
  <span class="ui-cmp-h" aria-hidden="true"><i>${ic('arrow-left-right')}</i></span>
  <input type="range" min="0" max="100" value="50" aria-label="compare before and after" />
</div>` },

    /* ---------- data ---------- */
    { id: 'heatmap', g: 'data', n: 'activity heatmap', i: 'grid-view', d: 'twenty weeks of posting at a glance. hover any day for the exact count.', h: `<div class="ui-heat" data-x="heat"><div class="ui-heat-top"><b>412 posts</b><span>in the last 20 weeks</span></div><div class="ui-heat-g" role="img" aria-label="posting activity, busiest on weeknights"></div><div class="ui-heat-leg"><span>less</span><i data-l="0"></i><i data-l="1"></i><i data-l="2"></i><i data-l="3"></i><i data-l="4"></i><span>more</span></div><p class="ui-heat-tip" aria-hidden="true"></p></div>` },
    { id: 'kpi', g: 'data', n: 'kpi cards', i: 'chart-line-data-01', d: 'a number, its change and a sparkline that draws itself in. green and red always come with an arrow.', h: `<div class="ui-kpis" data-x="kpi"></div>` },
    { id: 'countdown', g: 'data', n: 'launch countdown', i: 'timer-02', d: 'days, hours, minutes and seconds on tiles. digits roll instead of snapping.', h: `<div class="ui-count" data-x="count"><p class="ui-count-h">postrush 2.0 launches in</p><div class="ui-count-g"></div></div>` },
    { id: 'file-tree', g: 'data', n: 'file tree', i: 'folder-library', d: 'folders that open with a smooth height change, files coloured by type, arrow keys to move.', h: `<div class="ui-tree" data-x="tree" role="tree" aria-label="project files"></div>` },
    { id: 'sortable', g: 'display', n: 'sortable list', i: 'drag-drop-vertical', d: 'drag the handle to reorder. everything else slides out of the way. space then arrows on a keyboard.', h: `<ol class="ui-sort" data-x="sort" aria-label="posting order">
  <li><button class="ui-sort-h" aria-label="move study timer hook">${ic('drag-drop-vertical')}</button><span class="ui-sort-n">1</span><b>study timer hook</b><em>tiktok · 7:30pm</em></li>
  <li><button class="ui-sort-h" aria-label="move exam week carousel">${ic('drag-drop-vertical')}</button><span class="ui-sort-n">2</span><b>exam week carousel</b><em>instagram · 8pm</em></li>
  <li><button class="ui-sort-h" aria-label="move founder story">${ic('drag-drop-vertical')}</button><span class="ui-sort-n">3</span><b>founder story</b><em>linkedin · 9am</em></li>
  <li><button class="ui-sort-h" aria-label="move streak reminder">${ic('drag-drop-vertical')}</button><span class="ui-sort-n">4</span><b>streak reminder</b><em>youtube · 6pm</em></li>
</ol>` },
    { id: 'swipe-actions', g: 'display', n: 'swipe actions', i: 'swipe-left-02', d: 'swipe a row left to archive or right to pin, like mail on a phone. buttons do the same for mouse and keys.', h: `<ul class="ui-swl" data-x="swipe">
  ${[['ms', '#6366f1', 'maya', 'can we move the shoot to thursday?'], ['jo', '#f97316', 'jordan', 'the carousel got 2k saves overnight'], ['pr', '#10b981', 'priya', 'invoice for october is ready']].map(([a, c, n, m]) => `<li><span class="ui-swl-bg l">${ic('pin')}pin</span><span class="ui-swl-bg r">${ic('archive-02')}archive</span><div class="ui-swl-row"><span class="ui-avatar" style="--c:${c};width:36px;height:36px;font-size:12px">${a}</span><span class="ui-swl-t"><b>${n}</b><em>${m}</em></span><button class="ui-swl-x" aria-label="archive message from ${n}">${ic('archive-02')}</button></div></li>`).join('')}
</ul>` },
    { id: 'notifications', g: 'overlays', n: 'notification bell', i: 'notification-03', d: 'a count that rolls, a bell that rings when something new lands, and a panel to clear them.', h: `<div class="ui-bell" data-x="bell">
  <button class="ui-bell-b" aria-haspopup="true" aria-expanded="false" aria-label="notifications">${ic('notification-03')}<span class="ui-bell-n"><span class="ui-roll">3</span></span></button>
  <div class="ui-bell-p" hidden><div class="ui-bell-h"><b>notifications</b><button data-read>mark all read</button></div><ul></ul></div>
  <button class="ui-btn ui-btn--ghost ui-btn--sm" data-new>${ic('add-01')}simulate one</button>
</div>` },

    /* ---------- ai ---------- */
    { id: 'ai-selection', g: 'ai', n: 'rewrite selection', i: 'magic-wand-01', d: 'select any words and a small toolbar offers to rewrite just those. the new text streams in place.', h: `<div class="ui-sel" data-x="sel">
  <p class="ui-sel-p">our app is a very good study app that helps students study better and get good grades in their exams by studying.</p>
  <div class="ui-sel-bar" role="toolbar" aria-label="rewrite" hidden><button data-m="punchier">${ic('flash')}punchier</button><button data-m="shorter">${ic('text-align-left')}shorter</button><button data-m="casual">${ic('smile')}casual</button></div>
  <button class="ui-btn ui-btn--ghost ui-btn--sm" data-try>${ic('cursor-text')}select some text, or try it</button>
</div>` },
    { id: 'ai-ghost', g: 'ai', n: 'ghost autocomplete', i: 'text-wrap', d: 'suggestions appear as grey text after your cursor. tab takes it, keep typing to ignore it.', h: `<div class="ui-ghost" data-x="ghost"><label class="ui-label" for="gh-in">caption</label><div class="ui-ghost-box"><div class="ui-ghost-m" aria-hidden="true"><span class="t"></span><span class="g"></span></div><textarea id="gh-in" rows="3" spellcheck="false" placeholder="start typing… try “your exam”"></textarea></div><p class="ui-help"><span class="ui-kbd">tab</span> to accept · <span class="ui-kbd">esc</span> to dismiss</p></div>` },
    { id: 'ai-answer', g: 'ai', n: 'answer with sources', i: 'search-list-01', d: 'sources load first as cards, then the answer streams with numbered references and follow-up questions.', h: `<div class="ui-ans" data-x="answer">
  <p class="ui-ans-q">${ic('search-01')}when should a study app post on tiktok?</p>
  <div class="ui-ans-src"></div>
  <p class="ui-ans-a" aria-live="polite"></p>
  <div class="ui-ans-rel" hidden><p>related</p><div class="ui-chips ui-chips--sm"><button>${ic('arrow-turn-forward')}best hooks for students</button><button>${ic('arrow-turn-forward')}how often to post</button></div></div>
</div>` },
    { id: 'agent-lanes', g: 'ai', n: 'parallel agents', i: 'workflow-circle-03', d: 'several agents working at once, each in its own lane with its current step. finishes with one summary.', h: `<div class="ui-lanes" data-x="lanes"><div class="ui-lanes-h"><b>3 agents working</b><button class="ui-btn ui-btn--ghost ui-btn--sm" data-again>${ic('refresh')}run again</button></div><div class="ui-lanes-l"></div><p class="ui-lanes-s" aria-live="polite"></p></div>` },
    { id: 'ai-images', g: 'ai', n: 'image generation', i: 'image-01', d: 'four images that resolve from noise at their own pace. pick one and it lifts out of the grid.', h: `<div class="ui-gen" data-x="gen"><p class="ui-gen-p">${ic('sparkles')}<span>a neon study desk at 2am, lofi, warm lamp</span></p><div class="ui-gen-g"></div><div class="row-h"><button class="ui-btn ui-btn--outline ui-btn--sm" data-again>${ic('refresh')}regenerate</button></div></div>` },
    { id: 'voice-orb', g: 'ai', n: 'voice orb', i: 'voice', d: 'a living orb for voice mode. it breathes when idle, leans in while listening and pulses as it speaks.', h: `<div class="ui-orbw" data-x="orb" data-s="idle"><div class="ui-orb"><span></span><span></span><span></span></div><p class="ui-orb-s" aria-live="polite">tap to start</p><div class="ui-seg ui-seg--sm" role="radiogroup" aria-label="state"><span class="ui-seg-thumb" aria-hidden="true"></span><button role="radio" aria-checked="true" data-s="idle">idle</button><button role="radio" aria-checked="false" data-s="listen">listening</button><button role="radio" aria-checked="false" data-s="speak">speaking</button></div></div>` },
    { id: 'ai-memory', g: 'ai', n: 'memory', i: 'brain', d: 'what the assistant remembers, in plain words. forget any of it with one tap, or turn memory off.', h: `<div class="ui-mem" data-x="mem">
  <div class="ui-mem-h"><span>${ic('brain')}<b>woki remembers</b></span><label class="ui-check"><span class="ui-switch"><input type="checkbox" role="switch" checked aria-label="memory" /><span></span></span></label></div>
  <ul class="ui-mem-l"><li>posts in lowercase, no emojis<button aria-label="forget this">${ic('cancel-01')}</button></li><li>audience is year 11 and 12 students<button aria-label="forget this">${ic('cancel-01')}</button></li><li>best time is 7:30pm sydney<button aria-label="forget this">${ic('cancel-01')}</button></li><li>never mention competitors by name<button aria-label="forget this">${ic('cancel-01')}</button></li></ul>
  <form class="ui-mem-add"><input placeholder="tell it something to remember" aria-label="new memory" /><button class="ui-btn ui-btn--sm" type="submit">remember</button></form>
</div>` },
    { id: 'prompt-template', g: 'ai', n: 'prompt template', i: 'note-edit', d: 'a reusable prompt with fill-in pills. edit a pill and the final prompt updates underneath.', h: `<div class="ui-tpl" data-x="tpl">
  <p class="ui-tpl-t">write a <span class="ui-pill" contenteditable="true" spellcheck="false" data-k="length">20 second</span> tiktok script for <span class="ui-pill" contenteditable="true" spellcheck="false" data-k="brand">studymax</span> aimed at <span class="ui-pill" contenteditable="true" spellcheck="false" data-k="who">year 12 students</span>, in a <span class="ui-pill" contenteditable="true" spellcheck="false" data-k="tone">calm, honest</span> tone.</p>
  <div class="ui-tpl-f"><button class="ui-btn ui-btn--outline ui-btn--sm" data-fill>${ic('sparkles')}fill with ideas</button><button class="ui-btn ui-btn--sm" data-run>${ic('play')}run</button></div>
  <pre class="ui-tpl-o"></pre>
</div>` },
    { id: 'swipe-deck', g: 'ai', n: 'swipe to approve', i: 'cards-01', d: 'ai drafts as a deck. swipe right to schedule, left to skip. the buttons do the same, and it tells you what happened.', h: `<div class="ui-deck" data-x="deck"><div class="ui-deck-s"></div><div class="ui-deck-a"><button class="ui-deck-no" aria-label="skip">${ic('cancel-01')}</button><span class="ui-deck-c" aria-live="polite"></span><button class="ui-deck-yes" aria-label="schedule">${ic('tick-02')}</button></div></div>` },
  ];

  /* ---------- helpers ---------- */
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const roll = L.roll;
  const alive = (el, fn, ms) => { const t = setInterval(() => { if (!el.isConnected) return clearInterval(t); fn(); }, ms); return t; };
  const later = (el, fn, ms) => setTimeout(() => { if (el.isConnected) fn(); }, ms);
  const stream = (el, text, done, speed = 28) => { const w = text.split(' '); let k = 0; el.classList.add('typing'); const t = () => { if (!el.isConnected) return; el.textContent = w.slice(0, ++k).join(' '); if (k < w.length) setTimeout(t, speed + Math.random() * speed * 1.6); else { el.classList.remove('typing'); done && done(); } }; t(); };
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const radio = (wrap, onPick) => {
    const bs = $$('[role="radio"]', wrap), th = $('.ui-seg-thumb', wrap);
    const pick = (i, f) => { bs.forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); if (th) { th.style.width = bs[i].offsetWidth + 'px'; th.style.transform = `translateX(${bs[i].offsetLeft}px)`; } if (f) bs[i].focus(); onPick && onPick(i, bs[i]); };
    bs.forEach((b, i) => b.addEventListener('click', () => pick(i)));
    wrap.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true'); pick((i + d + bs.length) % bs.length, true); });
    requestAnimationFrame(() => pick(Math.max(0, bs.findIndex((b) => b.getAttribute('aria-checked') === 'true'))));
  };

  function wire(s, toast) {
    /* slider */
    $$('[data-x="range"]', s).forEach((w) => {
      const inp = $('input', w), out = $('output', w), tip = $('.ui-range-tip', w), ticks = $('.ui-range-ticks', w), fmt = w.dataset.fmt;
      const n = (+inp.max - +inp.min) / 4; ticks.innerHTML = Array.from({ length: 5 }, (_, k) => `<i style="--t:${k / 4}"></i>`).join('');
      const set = () => { const p = (inp.value - inp.min) / (inp.max - inp.min); w.style.setProperty('--p', p); out.textContent = fmt.replace('{v}', inp.value); tip.textContent = inp.value; $$('i', ticks).forEach((t) => t.classList.toggle('on', +t.style.getPropertyValue('--t') <= p + .001)); };
      inp.addEventListener('input', set); set();
      inp.addEventListener('pointerdown', () => w.classList.add('drag')); addEventListener('pointerup', () => w.classList.remove('drag'));
      void n;
    });
    $$('[data-x="range2"]', s).forEach((w) => {
      const [a, b] = $$('input', w), out = $('output', w), [ta, tb] = $$('.ui-range-tip', w), gap = 40, fmt = w.dataset.fmt;
      const set = (e) => {
        if (+a.value > +b.value - gap) { if (e && e.target === a) a.value = +b.value - gap; else b.value = +a.value + gap; }
        const pa = a.value / a.max, pb = b.value / b.max; w.style.setProperty('--a', pa); w.style.setProperty('--b', pb);
        ta.textContent = fmt.replace('{v}', a.value); tb.textContent = fmt.replace('{v}', b.value); out.textContent = `${fmt.replace('{v}', a.value)} – ${fmt.replace('{v}', b.value)}`;
        a.style.zIndex = pa > .9 ? 3 : 2;
      };
      [a, b].forEach((x) => { x.addEventListener('input', set); x.addEventListener('pointerdown', () => w.classList.add('drag')); }); addEventListener('pointerup', () => w.classList.remove('drag')); set();
    });

    /* password */
    $$('[data-x="pw"]', s).forEach((w) => {
      const inp = $('input', w), eye = $('.ui-pw-in button', w), bars = $$('.ui-pw-bar i', w), lab = $('.ui-pw-l', w);
      const R = { len: (v) => v.length >= 10, num: (v) => /\d/.test(v), case: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v), sym: (v) => /[^a-z0-9]/i.test(v) };
      const WORDS = ['too short', 'weak', 'okay', 'good', 'strong'], COL = ['#dc2626', '#dc2626', '#d97706', '#65a30d', '#16a34a'];
      const check = () => { const v = inp.value; let sc = 0; $$('[data-r]', w).forEach((li) => { const ok = R[li.dataset.r](v); li.classList.toggle('ok', ok); sc += ok; }); if (!v) sc = 0; bars.forEach((b, k) => { b.style.background = k < sc ? COL[sc] : ''; b.classList.toggle('on', k < sc); }); lab.textContent = v ? WORDS[sc] : 'too short'; lab.style.color = v ? COL[sc] : ''; };
      inp.addEventListener('input', check);
      eye.addEventListener('click', () => { const show = inp.type === 'password'; const st = inp.selectionStart, en = inp.selectionEnd; inp.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', show); eye.setAttribute('aria-label', show ? 'hide password' : 'show password'); eye.innerHTML = `<i class="hgi hgi-stroke hgi-${show ? 'view-off' : 'view'}" aria-hidden="true"></i>`; inp.focus(); try { inp.setSelectionRange(st, en); } catch {} });
    });

    /* colour */
    $$('[data-x="color"]', s).forEach((w) => {
      const C = ['6366f1', '0ea5e9', '10b981', 'f59e0b', 'ef4444', 'ec4899', '18181b'], sw = $('.ui-swatches', w), hex = $('.ui-hex input', w), lab = $('.ui-hex', w);
      sw.innerHTML = C.map((c, k) => `<button role="radio" aria-checked="${k === 0}" aria-label="#${c}" style="--c:#${c}"></button>`).join('');
      const apply = (c) => { w.style.setProperty('--brand', '#' + c); $$('button', sw).forEach((b) => b.setAttribute('aria-checked', b.getAttribute('aria-label') === '#' + c)); };
      sw.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const c = b.getAttribute('aria-label').slice(1); hex.value = c; lab.classList.remove('bad'); apply(c); });
      hex.addEventListener('input', () => { hex.value = hex.value.replace(/[^0-9a-f]/gi, '').toLowerCase(); const ok = /^([0-9a-f]{3}|[0-9a-f]{6})$/.test(hex.value); lab.classList.toggle('bad', !ok && hex.value.length >= 3); if (ok) apply(hex.value.length === 3 ? hex.value.replace(/./g, '$&$&') : hex.value); });
      $('.ui-hex button', w).addEventListener('click', async () => { try { await navigator.clipboard.writeText('#' + hex.value); } catch {} toast('copied', '#' + hex.value); });
      apply(C[0]);
    });

    /* keycaps */
    $$('[data-x="keys"]', s).forEach((w) => {
      const keys = $$('.ui-key', w), find = (k) => keys.find((b) => b.dataset.k.split(' ').some((x) => x.toLowerCase() === k.toLowerCase()));
      const dn = (e) => { if (!w.isConnected) return removeEventListener('keydown', dn); const b = find(e.key); if (b) b.classList.add('down'); };
      const up = (e) => { if (!w.isConnected) return removeEventListener('keyup', up); const b = find(e.key); if (b) b.classList.remove('down'); };
      addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', () => keys.forEach((b) => b.classList.remove('down')));
    });

    /* morph submit */
    $$('[data-x="morph"]', s).forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.st) return; b.dataset.st = 'load'; b.setAttribute('aria-busy', 'true');
      later(b, () => { b.dataset.st = 'done'; b.removeAttribute('aria-busy'); toast('published', 'your post is live'); later(b, () => { delete b.dataset.st; }, 1700); }, 1500);
    }));

    /* slide to confirm */
    $$('[data-x="slide"]', s).forEach((w) => {
      const k = $('.ui-slide-k', w), t = $('.ui-slide-t', w); let x0 = 0, x = 0, max = 0, drag = false;
      const set = (v, anim) => { x = Math.max(0, Math.min(max, v)); w.classList.toggle('anim', !!anim); w.style.setProperty('--x', x + 'px'); w.style.setProperty('--f', max ? x / max : 0); };
      const done = () => { w.classList.add('ok'); set(max, true); t.textContent = 'published'; k.innerHTML = '<i class="hgi hgi-stroke hgi-tick-02" aria-hidden="true"></i>'; toast('published', 'going out at 7:30pm'); later(w, () => { w.classList.remove('ok'); t.textContent = 'slide to publish'; k.innerHTML = '<i class="hgi hgi-stroke hgi-arrow-right-01" aria-hidden="true"></i>'; set(0, true); }, 2200); };
      k.addEventListener('pointerdown', (e) => { if (w.classList.contains('ok')) return; drag = true; max = w.clientWidth - k.offsetWidth - 8; x0 = e.clientX - x; k.setPointerCapture(e.pointerId); });
      k.addEventListener('pointermove', (e) => { if (drag) set(e.clientX - x0); });
      k.addEventListener('pointerup', () => { if (!drag) return; drag = false; if (x >= max * .92) done(); else set(0, true); });
      k.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !w.classList.contains('ok')) { e.preventDefault(); max = w.clientWidth - k.offsetWidth - 8; done(); } });
    });

    /* ripple */
    $$('[data-x="ripple"] .ui-ripple', s).forEach((b) => b.addEventListener('pointerdown', (e) => rip(b, e.clientX, e.clientY)));
    $$('[data-x="ripple"] .ui-ripple', s).forEach((b) => b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const r = b.getBoundingClientRect(); rip(b, r.left + r.width / 2, r.top + r.height / 2); } }));
    function rip(b, cx, cy) { const r = b.getBoundingClientRect(), d = Math.hypot(r.width, r.height) * 2, i = document.createElement('i'); i.className = 'ui-ink'; i.style.cssText = `width:${d}px;height:${d}px;left:${cx - r.left - d / 2}px;top:${cy - r.top - d / 2}px`; b.appendChild(i); setTimeout(() => i.remove(), 700); }

    /* confetti */
    $$('[data-x="confetti"]', s).forEach((b) => b.addEventListener('click', () => {
      const host = b.closest('.lib-preview') || document.body, hr = host.getBoundingClientRect(), r = b.getBoundingClientRect();
      const COL = ['#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#a855f7', '#fde047'];
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      if (reduce) return toast('shipped', 'nice one');
      for (let k = 0; k < 46; k++) {
        const p = document.createElement('i'); p.className = 'ui-conf'; const c = COL[k % COL.length];
        p.style.cssText = `left:${r.left - hr.left + r.width / 2 + host.scrollLeft}px;top:${r.top - hr.top + r.height / 2 + host.scrollTop}px;background:${c};${k % 3 ? '' : 'border-radius:50%;'}`;
        host.appendChild(p);
        const ang = -Math.PI / 2 + (Math.random() - .5) * 1.9, v = 160 + Math.random() * 200, dx = Math.cos(ang) * v, dy = Math.sin(ang) * v, rot = (Math.random() - .5) * 900;
        p.animate([{ transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 }, { transform: `translate(${dx * .7}px,${dy * .8}px) rotate(${rot * .6}deg) scale(1)`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy * .35 + 220}px) rotate(${rot}deg) scale(.7)`, opacity: 0 }], { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.15,.6,.45,1)' }).onfinish = () => p.remove();
      }
    }));

    /* theme toggle */
    $$('[data-x="theme"]', s).forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'light mode' : 'dark mode'); }));

    /* typewriter */
    $$('[data-x="type"]', s).forEach((p) => {
      const el = $('.ui-type-w', p), words = el.dataset.words.split('|'); let wi = 0, ci = 0, del = false;
      const tick = () => { if (!p.isConnected) return; const w = words[wi]; ci += del ? -1 : 1; el.textContent = w.slice(0, ci);
        let wait = del ? 35 : 70 + Math.random() * 60;
        if (!del && ci === w.length) { del = true; wait = 1500; } else if (del && ci === 0) { del = false; wi = (wi + 1) % words.length; wait = 300; }
        setTimeout(tick, wait); };
      tick();
    });

    /* scramble */
    $$('[data-x="scramble"]', s).forEach((w) => {
      const CH = 'abcdefghijklmnopqrstuvwxyz#%&*+=<>/', words = $$('p span', w);
      const run = (el, delay = 0) => { const t = el.dataset.t || (el.dataset.t = el.textContent); let f = -delay; clearInterval(el._i); el._i = setInterval(() => { if (!el.isConnected) return clearInterval(el._i); f++; el.textContent = [...t].map((c, k) => (f > k * 3 + 6 ? c : f < 0 ? c : CH[Math.random() * CH.length | 0])).join(''); if (f > t.length * 3 + 6) clearInterval(el._i); }, 32); };
      words.forEach((el) => el.addEventListener('pointerenter', () => run(el)));
      $('[data-replay]', w).addEventListener('click', () => words.forEach((el, k) => run(el, k * 5)));
      words.forEach((el, k) => run(el, k * 5));
    });

    /* marquee: duplicate each row once so the loop is seamless */
    $$('.ui-marq-row > div', s).forEach((d) => { if (d.dataset.dup) return; d.dataset.dup = 1; d.insertAdjacentHTML('beforeend', d.innerHTML.replace(/<span/g, '<span aria-hidden="true"')); });

    /* flip */
    $$('[data-x="flip"]', s).forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); }));

    /* compare */
    $$('[data-x="compare"]', s).forEach((w) => { const r = $('input', w); const f = () => w.style.setProperty('--c', r.value + '%'); r.addEventListener('input', f); f(); });

    /* heatmap */
    $$('[data-x="heat"]', s).forEach((w) => {
      const g = $('.ui-heat-g', w), tip = $('.ui-heat-tip', w), r = rng(42), today = new Date(), DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
      let html = ''; const N = 20 * 7;
      for (let k = 0; k < N; k++) { const d = new Date(today); d.setDate(today.getDate() - (N - 1 - k)); const wk = d.getDay() >= 1 && d.getDay() <= 4; const v = Math.max(0, Math.round((r() * 4.2 + (wk ? 1.3 : -.6)) * (k / N * .6 + .55))); const l = Math.min(4, v); html += `<i data-l="${l}" data-v="${v}" data-d="${DAYS[d.getDay()]} ${d.getDate()} ${d.toLocaleDateString('en-AU', { month: 'short' }).toLowerCase()}" style="--k:${k}"></i>`; }
      g.innerHTML = html;
      g.addEventListener('pointerover', (e) => { const c = e.target.closest('i'); if (!c) return; tip.textContent = `${c.dataset.v} post${c.dataset.v === '1' ? '' : 's'} · ${c.dataset.d}`; const gr = w.getBoundingClientRect(), cr = c.getBoundingClientRect(); tip.style.left = cr.left - gr.left + cr.width / 2 + 'px'; tip.style.top = cr.top - gr.top + 'px'; tip.classList.add('on'); });
      g.addEventListener('pointerleave', () => tip.classList.remove('on'));
    });

    /* kpi */
    $$('[data-x="kpi"]', s).forEach((w) => {
      const K = [['views', '1.24m', 18.2, 7], ['saves', '48.1k', 32.5, 11], ['cost per follower', '$0.00', -4.1, 19]];
      w.innerHTML = K.map(([l, v, d, seed]) => { const r = rng(seed), pts = []; let y = d > 0 ? 48 : 14; for (let k = 0; k < 24; k++) { y += (r() - (d > 0 ? .62 : .38)) * 9; y = Math.max(8, Math.min(52, y)); pts.push(y); } const path = pts.map((p, k) => (k ? 'L' : 'M') + (k / 23 * 120).toFixed(1) + ',' + p.toFixed(1)).join(''); const up = d >= 0;
        return `<div class="ui-kpi"><p class="ui-kpi-l">${l}</p><p class="ui-kpi-v">${v}</p><span class="ui-kpi-d ${up ? 'up' : 'down'}"><i class="hgi hgi-stroke hgi-arrow-${up ? 'up' : 'down'}-right-01" aria-hidden="true"></i>${Math.abs(d)}%</span><svg viewBox="0 0 120 60" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${path}L120,60L0,60Z"/><path class="l" d="${path}" pathLength="1"/></svg></div>`; }).join('');
    });

    /* countdown */
    $$('[data-x="count"]', s).forEach((w) => {
      const g = $('.ui-count-g', w), U = ['days', 'hours', 'minutes', 'seconds'];
      g.innerHTML = U.map((u) => `<div class="ui-count-u"><span class="ui-count-t"><span class="ui-roll">00</span></span><em>${u}</em></div>`).join('<span class="ui-count-sep" aria-hidden="true">:</span>');
      const now = new Date(), target = new Date(now.getFullYear(), now.getMonth() + 1, 1, 19, 30), rolls = $$('.ui-roll', g);
      const tick = () => { let t = Math.max(0, (target - Date.now()) / 1000); const v = [Math.floor(t / 86400), Math.floor(t % 86400 / 3600), Math.floor(t % 3600 / 60), Math.floor(t % 60)]; v.forEach((x, k) => roll(rolls[k], String(x).padStart(2, '0'))); };
      tick(); alive(w, tick, 1000);
    });

    /* file tree */
    $$('[data-x="tree"]', s).forEach((w) => {
      const T = ['postrush', [['app', [['page.tsx'], ['layout.tsx'], ['agents', [['research.ts'], ['script.ts'], ['publish.ts']]]]], ['public', [['logo.svg'], ['og.png']]], ['package.json'], ['readme.md']]];
      const COL = { tsx: '#3b82f6', ts: '#3b82f6', svg: '#f59e0b', png: '#a855f7', json: '#eab308', md: '#71717a' };
      const node = ([name, kids], depth, open) => kids
        ? `<li role="treeitem" aria-expanded="${open}" tabindex="-1"><span class="ui-tree-r" style="--d:${depth}"><i class="hgi hgi-stroke hgi-arrow-right-01 ui-tree-c" aria-hidden="true"></i><i class="hgi hgi-stroke hgi-folder-01 ui-tree-f" aria-hidden="true"></i>${name}</span><div class="ui-tree-k"><ul role="group">${kids.map((k) => node(k, depth + 1, depth < 1)).join('')}</ul></div></li>`
        : `<li role="treeitem" tabindex="-1"><span class="ui-tree-r" style="--d:${depth}"><i class="ui-tree-dot" style="--c:${COL[name.split('.').pop()] || '#71717a'}" aria-hidden="true"></i>${name}</span></li>`;
      w.innerHTML = `<ul>${node(T, 0, true)}</ul>`;
      const items = () => $$('li', w).filter((li) => !li.closest('[aria-expanded="false"] .ui-tree-k'));
      const sel = (li) => { $$('li', w).forEach((x) => { x.tabIndex = -1; x.removeAttribute('aria-selected'); }); li.tabIndex = 0; li.setAttribute('aria-selected', 'true'); li.focus(); };
      $('li', w).tabIndex = 0;
      w.addEventListener('click', (e) => { const r = e.target.closest('.ui-tree-r'); if (!r) return; const li = r.parentElement; if (li.hasAttribute('aria-expanded')) li.setAttribute('aria-expanded', li.getAttribute('aria-expanded') !== 'true'); sel(li); });
      w.addEventListener('keydown', (e) => { const li = e.target.closest('li'); if (!li) return; const list = items(), i = list.indexOf(li);
        if (e.key === 'ArrowDown' && list[i + 1]) { e.preventDefault(); sel(list[i + 1]); } if (e.key === 'ArrowUp' && list[i - 1]) { e.preventDefault(); sel(list[i - 1]); }
        if (e.key === 'ArrowRight' && li.getAttribute('aria-expanded') === 'false') { e.preventDefault(); li.setAttribute('aria-expanded', 'true'); }
        if (e.key === 'ArrowLeft' && li.getAttribute('aria-expanded') === 'true') { e.preventDefault(); li.setAttribute('aria-expanded', 'false'); }
        if (e.key === 'Enter') li.querySelector('.ui-tree-r').click(); });
    });

    /* sortable */
    $$('[data-x="sort"]', s).forEach((list) => {
      const renum = () => $$('li', list).forEach((li, k) => { $('.ui-sort-n', li).textContent = k + 1; });
      const flip = (fn) => { const lis = $$('li', list), first = new Map(lis.map((li) => [li, li.getBoundingClientRect().top])); fn(); lis.forEach((li) => { const d = first.get(li) - li.getBoundingClientRect().top; if (d && !li.classList.contains('drag')) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }); renum(); };
      let drag = null, y0 = 0;
      list.addEventListener('pointerdown', (e) => { const h = e.target.closest('.ui-sort-h'); if (!h) return; e.preventDefault(); drag = h.parentElement; y0 = e.clientY; drag.classList.add('drag'); h.setPointerCapture(e.pointerId); });
      list.addEventListener('pointermove', (e) => { if (!drag) return; let dy = e.clientY - y0; drag.style.transform = `translateY(${dy}px) scale(1.02)`;
        const sib = dy > 0 ? drag.nextElementSibling : drag.previousElementSibling; if (sib) { const h = sib.offsetHeight; if (Math.abs(dy) > h / 2) { const before = drag.getBoundingClientRect().top; flip(() => dy > 0 ? sib.after(drag) : sib.before(drag)); const moved = drag.getBoundingClientRect().top - before; y0 += moved; dy -= moved; drag.style.transform = `translateY(${dy}px) scale(1.02)`; } } });
      const end = () => { if (!drag) return; const d = drag; d.classList.remove('drag'); d.animate([{ transform: d.style.transform }, { transform: 'none' }], { duration: 250, easing: 'cubic-bezier(.3,1.4,.5,1)' }); d.style.transform = ''; drag = null; };
      list.addEventListener('pointerup', end); list.addEventListener('pointercancel', end);
      list.addEventListener('keydown', (e) => { const h = e.target.closest('.ui-sort-h'); if (!h) return; const li = h.parentElement;
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); li.classList.toggle('picked'); return; }
        if (!li.classList.contains('picked')) return; const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d) return; e.preventDefault();
        flip(() => d < 0 ? li.previousElementSibling?.before(li) : li.nextElementSibling?.after(li)); h.focus(); });
    });

    /* swipe actions */
    $$('[data-x="swipe"]', s).forEach((ul) => {
      const kill = (li, dir) => { li.classList.add('gone'); li.style.setProperty('--out', dir * 110 + '%'); later(li, () => { li.style.height = li.offsetHeight + 'px'; requestAnimationFrame(() => { li.classList.add('collapse'); }); later(li, () => li.remove(), 320); }, 220); toast(dir < 0 ? 'archived' : 'pinned', $('b', li).textContent); };
      $$('li', ul).forEach((li) => {
        const row = $('.ui-swl-row', li); let x0 = 0, dx = 0, on = false;
        row.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; on = true; x0 = e.clientX; row.setPointerCapture(e.pointerId); row.style.transition = 'none'; });
        row.addEventListener('pointermove', (e) => { if (!on) return; dx = e.clientX - x0; row.style.transform = `translateX(${dx}px)`; li.classList.toggle('l', dx > 20); li.classList.toggle('r', dx < -20); li.classList.toggle('arm', Math.abs(dx) > row.offsetWidth * .35); });
        const up = () => { if (!on) return; on = false; row.style.transition = ''; if (Math.abs(dx) > row.offsetWidth * .35) { if (dx < 0) kill(li, -1); else { row.style.transform = ''; li.classList.add('pinned'); toast('pinned', $('b', li).textContent); } } else row.style.transform = ''; li.classList.remove('arm'); dx = 0; };
        row.addEventListener('pointerup', up); row.addEventListener('pointercancel', up);
        $('.ui-swl-x', li).addEventListener('click', () => { li.classList.add('r'); kill(li, -1); });
      });
    });

    /* bell */
    $$('[data-x="bell"]', s).forEach((w) => {
      const b = $('.ui-bell-b', w), p = $('.ui-bell-p', w), ul = $('ul', p), n = $('.ui-roll', w), badge = $('.ui-bell-n', w);
      const N = [['jordan', 'your carousel hit 2k saves', 'chart-increase'], ['postrush', '3 drafts are ready to review', 'ai-chat-02'], ['maya', 'commented on your script', 'message-01'], ['studymax', 'streak reminder sent to 40k people', 'notification-03'], ['priya', 'invoice for october is ready', 'invoice-01']];
      let list = N.slice(0, 3).map((x) => ({ x, unread: true })), k = 3;
      const draw = () => { const u = list.filter((i) => i.unread).length; roll(n, u); badge.classList.toggle('zero', !u); ul.innerHTML = list.map((i) => `<li class="${i.unread ? 'un' : ''}"><span class="ui-bell-i">${ic(i.x[2])}</span><span><b>${i.x[0]}</b> ${i.x[1]}<em>just now</em></span></li>`).join('') || '<li class="ui-bell-e">you\'re all caught up</li>'; };
      const set = (o) => { p.hidden = !o; b.setAttribute('aria-expanded', o); };
      b.addEventListener('click', (e) => { e.stopPropagation(); set(p.hidden); });
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
      $('[data-read]', w).addEventListener('click', () => { list.forEach((i) => { i.unread = false; }); draw(); });
      $('[data-new]', w).addEventListener('click', () => { list.unshift({ x: N[k++ % N.length], unread: true }); list = list.slice(0, 6); draw(); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); });
      draw();
    });

    /* ai: rewrite selection */
    $$('[data-x="sel"]', s).forEach((w) => {
      const p = $('.ui-sel-p', w), bar = $('.ui-sel-bar', w); let range = null;
      const ALT = { punchier: ['study less. score more.', 'the study app that actually works.'], shorter: ['a study app that lifts your grades.', 'it helps you study and score higher.'], casual: ['honestly just a really good study app', 'the study app your friends are already using'] };
      const place = () => { const sel = getSelection(); if (!sel.rangeCount || sel.isCollapsed || !p.contains(sel.anchorNode) || !p.contains(sel.focusNode)) { bar.hidden = true; return; } range = sel.getRangeAt(0); const rr = range.getBoundingClientRect(), wr = w.getBoundingClientRect(); bar.hidden = false; bar.style.left = Math.max(0, Math.min(wr.width - bar.offsetWidth, rr.left - wr.left + rr.width / 2 - bar.offsetWidth / 2)) + 'px'; bar.style.top = rr.top - wr.top - bar.offsetHeight - 8 + 'px'; bar.classList.remove('in'); void bar.offsetWidth; bar.classList.add('in'); };
      p.addEventListener('mouseup', () => setTimeout(place, 0)); p.addEventListener('keyup', place); p.addEventListener('touchend', () => setTimeout(place, 50));
      $$('button', bar).forEach((b) => b.addEventListener('click', () => { if (!range) return; const span = document.createElement('mark'); span.className = 'ui-sel-new'; range.deleteContents(); range.insertNode(span); getSelection().removeAllRanges(); bar.hidden = true; const opts = ALT[b.dataset.m]; stream(span, opts[Math.random() * opts.length | 0], () => later(span, () => span.classList.add('settled'), 900), 60); }));
      $('[data-try]', w).addEventListener('click', () => { const t = p.firstChild; if (t.nodeType !== 3) return; const txt = t.textContent, i = txt.indexOf('a very good'); if (i < 0) return; const r = document.createRange(); r.setStart(t, i); r.setEnd(t, Math.min(txt.length, i + 'a very good study app'.length)); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); place(); });
    });

    /* ai: ghost autocomplete */
    $$('[data-x="ghost"]', s).forEach((w) => {
      const ta = $('textarea', w), t = $('.ui-ghost-m .t', w), g = $('.ui-ghost-m .g', w);
      const S = ['your exam is in 6 hours and you just opened tiktok. same. here is the 20 minute trick that saved me.', 'stop rewriting your notes. do this instead.', 'study with me for 25 minutes, then you can scroll.', 'the one thing top students do the night before an exam.'];
      let sug = '';
      const upd = () => { const v = ta.value, low = v.toLowerCase(); sug = ''; if (v.trim().length >= 3) { const m = S.find((x) => x.startsWith(low) && x.length > v.length) || (low.endsWith(' ') ? '' : ''); if (m) sug = m.slice(v.length); } t.textContent = v; g.textContent = sug; };
      ta.addEventListener('input', upd); ta.addEventListener('scroll', () => { $('.ui-ghost-m', w).scrollTop = ta.scrollTop; });
      ta.addEventListener('keydown', (e) => { if (e.key === 'Tab' && sug) { e.preventDefault(); ta.value += sug; upd(); w.classList.remove('took'); void w.offsetWidth; w.classList.add('took'); } if (e.key === 'Escape' && sug) { sug = ''; g.textContent = ''; } });
      upd();
    });

    /* ai: answer with sources */
    $$('[data-x="answer"]', s).forEach((w) => {
      const src = $('.ui-ans-src', w), a = $('.ui-ans-a', w), rel = $('.ui-ans-rel', w);
      const SRC = [['t', '#000', 'tiktok creator portal', 'tiktok.com'], ['w', '#6366f1', 'do things that don\'t scale', 'woki.dev'], ['s', '#0ea5e9', 'student screen-time study', 'studentlife.org'], ['p', '#f97316', 'posting time report 2026', 'postrush.co']];
      src.innerHTML = SRC.map(([l, c, t, d], k) => `<a class="ui-ans-s" style="--k:${k}" href="#" onclick="return false"><span class="ui-ans-n">${k + 1}</span><b>${t}</b><span class="ui-ans-d"><span class="ui-cite-fav" style="--c:${c}">${l}</span>${d}</span></a>`).join('');
      const ANS = 'weeknights between 7 and 9pm, sydney time. that is when students stop homework and start scrolling [1][3]. saves peak about 40 minutes after posting, so a 7:30pm post catches the whole window [2][4].';
      later(w, () => stream(a, ANS, () => { a.innerHTML = a.textContent.replace(/\[(\d)\]/g, '<span class="ui-cite">$1</span>'); rel.hidden = false; }, 22), 1100);
    });

    /* ai: parallel agents */
    $$('[data-x="lanes"]', s).forEach((w) => {
      const lanes = $('.ui-lanes-l', w), sum = $('.ui-lanes-s', w), head = $('.ui-lanes-h b', w);
      const A = [['research', 'search-01', '#8b5cf6', ['reading 40 competitor posts', 'grouping hooks by format', 'ranking by saves']], ['script', 'note-edit', '#0ea5e9', ['drafting 3 hooks', 'tightening to 20 seconds', 'matching your voice']], ['edit', 'video-01', '#10b981', ['cutting b-roll', 'adding captions', 'exporting 9:16']]];
      const run = () => {
        lanes.innerHTML = A.map(([n, i, c]) => `<div class="ui-lane" style="--c:${c}"><span class="ui-lane-i">${ic(i)}</span><div class="ui-lane-m"><p><b>${n}</b><span class="ui-lane-s">starting</span></p><span class="ui-lane-b"><i></i></span></div><span class="ui-lane-p">0%</span></div>`).join('');
        sum.textContent = ''; head.textContent = '3 agents working'; w.classList.remove('done');
        const L = $$('.ui-lane', lanes); let finished = 0;
        L.forEach((el, k) => { let p = 0; const speed = 2.2 + k * .9 + Math.random(); const t = alive(el, () => { p = Math.min(100, p + speed + Math.random() * 3); $('i', el).style.width = p + '%'; $('.ui-lane-p', el).textContent = Math.round(p) + '%'; $('.ui-lane-s', el).textContent = A[k][3][Math.min(2, Math.floor(p / 34))];
          if (p >= 100) { clearInterval(t); el.classList.add('ok'); $('.ui-lane-p', el).innerHTML = '<i class="hgi hgi-stroke hgi-tick-02" aria-hidden="true"></i>'; $('.ui-lane-s', el).textContent = 'done'; finished++; head.textContent = finished === 3 ? 'all done' : `${3 - finished} agent${3 - finished > 1 ? 's' : ''} working`; if (finished === 3) { w.classList.add('done'); sum.textContent = '3 videos ready in your drafts. 11 minutes of work, 0 by you.'; } } }, 90); });
      };
      $('[data-again]', w).addEventListener('click', run); run();
    });

    /* ai: images */
    $$('[data-x="gen"]', s).forEach((w) => {
      const g = $('.ui-gen-g', w);
      const ART = [['#0f172a', '#f472b6', '#22d3ee', '#fbbf24'], ['#1e1b4b', '#a78bfa', '#f97316', '#fde68a'], ['#052e16', '#34d399', '#60a5fa', '#fef3c7'], ['#3b0764', '#f43f5e', '#38bdf8', '#fcd34d']];
      const run = () => {
        g.innerHTML = ART.map((c, k) => `<button class="ui-gen-t" style="--a:${c[0]};--b:${c[1]};--c:${c[2]};--d:${c[3]};--r:${k * 37 + 10}deg" aria-label="image ${k + 1}"><span class="ui-gen-art"></span><span class="ui-gen-pc">0%</span></button>`).join('');
        $$('.ui-gen-t', g).forEach((t, k) => { let p = 0; const sp = 3 + Math.random() * 4; const id = alive(t, () => { p = Math.min(100, p + sp); t.style.setProperty('--q', p / 100); $('.ui-gen-pc', t).textContent = Math.round(p) + '%'; if (p >= 100) { clearInterval(id); t.classList.add('ok'); } }, 80 + k * 15); });
      };
      g.addEventListener('click', (e) => { const t = e.target.closest('.ui-gen-t.ok'); if (!t) return; $$('.ui-gen-t', g).forEach((x) => x.classList.toggle('pick', x === t)); });
      $('[data-again]', w).addEventListener('click', run); run();
    });

    /* ai: voice orb */
    $$('[data-x="orb"]', s).forEach((w) => {
      const st = $('.ui-orb-s', w), orb = $('.ui-orb', w), T = { idle: 'tap to start', listen: 'listening…', speak: 'posting at 7:30 works best for you' };
      radio($('.ui-seg', w), (i, b) => { w.dataset.s = b.dataset.s; st.textContent = T[b.dataset.s]; });
      let t = 0; alive(w, () => { t += .12; const amp = w.dataset.s === 'speak' ? .1 + Math.abs(Math.sin(t * 3.1) * Math.sin(t * 1.7)) * .16 : w.dataset.s === 'listen' ? .04 + Math.random() * .05 : .02 * Math.sin(t); orb.style.setProperty('--amp', (1 + amp).toFixed(3)); }, 60);
      orb.addEventListener('click', () => $$('[role="radio"]', w)[w.dataset.s === 'idle' ? 1 : 0].click());
    });

    /* ai: memory */
    $$('[data-x="mem"]', s).forEach((w) => {
      const ul = $('.ui-mem-l', w), sw = $('.ui-mem-h input', w), form = $('form', w), inp = $('input', form);
      const bind = (li) => $('button', li).addEventListener('click', () => { li.classList.add('out'); later(li, () => li.remove(), 380); });
      $$('li', ul).forEach(bind);
      sw.addEventListener('change', () => { w.classList.toggle('off', !sw.checked); toast(sw.checked ? 'memory on' : 'memory off', sw.checked ? 'it will remember new things' : 'nothing new will be saved'); });
      form.addEventListener('submit', (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; const li = document.createElement('li'); li.className = 'in'; li.innerHTML = `<span></span><button aria-label="forget this"><i class="hgi hgi-stroke hgi-cancel-01" aria-hidden="true"></i></button>`; li.firstChild.textContent = v.toLowerCase(); ul.prepend(li); bind(li); inp.value = ''; });
    });

    /* ai: prompt template */
    $$('[data-x="tpl"]', s).forEach((w) => {
      const pills = $$('.ui-pill', w), out = $('.ui-tpl-o', w);
      const IDEAS = { length: ['15 second', '30 second', '45 second'], brand: ['postrush', 'studymax', 'hsc prac'], who: ['first-year uni students', 'busy founders', 'year 11 students'], tone: ['playful', 'blunt, funny', 'warm'] };
      const sync = () => { out.textContent = $('.ui-tpl-t', w).textContent.replace(/\s+/g, ' ').trim(); };
      pills.forEach((p) => { p.addEventListener('input', sync); p.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); p.blur(); } }); });
      $('[data-fill]', w).addEventListener('click', () => { pills.forEach((p, k) => later(p, () => { const o = IDEAS[p.dataset.k]; p.textContent = o[Math.random() * o.length | 0]; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); sync(); }, k * 120)); });
      $('[data-run]', w).addEventListener('click', () => toast('running', 'script coming up in a few seconds'));
      sync();
    });

    /* ai: swipe deck */
    $$('[data-x="deck"]', s).forEach((w) => {
      const st = $('.ui-deck-s', w), cnt = $('.ui-deck-c', w);
      const D = [['tiktok', 'your exam is in 6 hours. here\'s the 20 minute trick.', '#0f172a'], ['instagram', '3 things top students never do the night before', '#7c3aed'], ['youtube', 'i studied with my phone in another room for a week', '#dc2626'], ['linkedin', 'what 8.7m views taught me about distribution', '#0a66c2']];
      let yes = 0, no = 0;
      const draw = () => { st.innerHTML = D.map(([p, t, c], k) => `<div class="ui-card3" style="--k:${k};--c:${c}"><span class="ui-card3-p">${p}</span><p>${t}</p><span class="ui-card3-m"><i class="hgi hgi-stroke hgi-ai-chat-02" aria-hidden="true"></i>draft ${k + 1} of ${D.length}</span><b class="ui-stamp y">schedule</b><b class="ui-stamp n">skip</b></div>`).reverse().join(''); yes = no = 0; cnt.textContent = `${D.length} drafts to review`; w.classList.remove('empty'); };
      const top = () => $$('.ui-card3:not(.gone)', st).pop();
      const decide = (dir) => { const c = top(); if (!c) return; c.classList.add('gone'); c.style.transform = `translate(${dir * 130}%, -20px) rotate(${dir * 18}deg)`; dir > 0 ? yes++ : no++;
        const left = $$('.ui-card3:not(.gone)', st).length; cnt.textContent = left ? `${left} left · ${yes} scheduled` : `${yes} scheduled, ${no} skipped`; if (!left) { w.classList.add('empty'); later(w, draw, 2200); } };
      st.addEventListener('pointerdown', (e) => { const c = top(); if (!c || !c.contains(e.target)) return; const x0 = e.clientX; c.setPointerCapture(e.pointerId); c.style.transition = 'none';
        const mv = (ev) => { const dx = ev.clientX - x0; c.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; c.style.setProperty('--y', Math.max(0, dx / 120)); c.style.setProperty('--n', Math.max(0, -dx / 120)); };
        const up = (ev) => { c.removeEventListener('pointermove', mv); c.removeEventListener('pointerup', up); c.style.transition = ''; const dx = ev.clientX - x0; c.style.removeProperty('--y'); c.style.removeProperty('--n'); if (Math.abs(dx) > 100) decide(Math.sign(dx)); else c.style.transform = ''; };
        c.addEventListener('pointermove', mv); c.addEventListener('pointerup', up); });
      $('.ui-deck-yes', w).addEventListener('click', () => decide(1)); $('.ui-deck-no', w).addEventListener('click', () => decide(-1));
      w.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') decide(1); if (e.key === 'ArrowLeft') decide(-1); });
      draw();
    });
  }

  L.items.push(...items);
  const prev = L.wire; L.wire = (s, toast) => { prev(s, toast); wire(s, toast); };
})();
