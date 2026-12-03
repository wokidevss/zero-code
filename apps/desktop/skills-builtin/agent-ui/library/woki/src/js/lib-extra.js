/* woki components — the newer set: general, motion and ai. library.js merges these in. */
(() => {
  const ic = (n) => `<i class="hgi hgi-stroke hgi-${n}" aria-hidden="true"></i>`;
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.3l-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"/></svg>';
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.1 5.1 3 1.5-1.9 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  const items = [
    /* ---------- general ---------- */
    { id: 'segmented', g: 'navigation', n: 'segmented control', i: 'layout-grid', d: 'pick one of a few views. the thumb slides and squashes a little, like it has weight.', h: `<div class="ui-seg" role="radiogroup" aria-label="view" data-x="seg">
  <span class="ui-seg-thumb" aria-hidden="true"></span>
  <button role="radio" aria-checked="true">${ic('list-view')}list</button>
  <button role="radio" aria-checked="false">${ic('grid-view')}board</button>
  <button role="radio" aria-checked="false">${ic('calendar-03')}calendar</button>
</div>` },
    { id: 'tag-input', g: 'forms', n: 'tag input', i: 'tag-02', d: 'type and press enter or comma to add. backspace on an empty field pulls the last tag back.', h: `<div class="ui-field" style="max-width:380px">
  <label class="ui-label" for="tg-in">topics</label>
  <div class="ui-tags" data-x="tags">
    <span class="ui-tag">design<button type="button" aria-label="remove design">${ic('cancel-01')}</button></span>
    <span class="ui-tag">growth<button type="button" aria-label="remove growth">${ic('cancel-01')}</button></span>
    <input id="tg-in" placeholder="add a topic" autocomplete="off" />
  </div>
  <p class="ui-help">enter or comma to add · backspace to remove</p>
</div>` },
    { id: 'dropzone', g: 'forms', n: 'file dropzone', i: 'cloud-upload', d: 'drag files in or browse. each file gets its own progress, and finished ones settle with a tick.', h: `<div class="ui-drop" data-x="drop">
  <label class="ui-drop-zone">
    <input type="file" multiple class="ui-sr" />
    <span class="ui-drop-ico">${ic('cloud-upload')}</span>
    <b>drop files here or <u>browse</u></b>
    <em>png, jpg or mp4 · up to 50mb each</em>
  </label>
  <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-sample>use sample files</button>
  <ul class="ui-files" aria-live="polite"></ul>
</div>` },
    { id: 'rating', g: 'forms', n: 'rating', i: 'star', d: 'hover to preview, click to set. stars pop in order, and the label says what the number means.', h: `<div class="ui-rate" data-x="rate">
  <div class="ui-rate-stars" role="radiogroup" aria-label="rate this">
    <button role="radio" aria-checked="false" aria-label="1 star">${STAR}</button><button role="radio" aria-checked="false" aria-label="2 stars">${STAR}</button><button role="radio" aria-checked="false" aria-label="3 stars">${STAR}</button><button role="radio" aria-checked="false" aria-label="4 stars">${STAR}</button><button role="radio" aria-checked="false" aria-label="5 stars">${STAR}</button>
  </div>
  <p class="ui-rate-l" aria-live="polite">tap to rate</p>
</div>` },
    { id: 'date-picker', g: 'forms', n: 'date picker', i: 'calendar-03', d: 'a month grid with a sliding month change. today is marked, the choice springs in, arrow keys move by day.', h: `<div class="ui-cal" data-x="cal"></div>` },
    { id: 'stepper', g: 'navigation', n: 'stepper', i: 'workflow-square-03', d: 'progress through a flow. the line fills, finished steps draw a tick, and back always works.', h: `<div class="ui-steps" data-x="steps" style="--k:0">
  <ol>
    <li><span class="ui-step-dot"><i>1</i>${CHECK}</span><b>account</b></li>
    <li><span class="ui-step-dot"><i>2</i>${CHECK}</span><b>brand</b></li>
    <li><span class="ui-step-dot"><i>3</i>${CHECK}</span><b>connect</b></li>
    <li><span class="ui-step-dot"><i>4</i>${CHECK}</span><b>launch</b></li>
  </ol>
  <p class="ui-steps-p" aria-live="polite">make your account.</p>
  <div class="row-h"><button class="ui-btn ui-btn--outline ui-btn--sm" data-back>back</button><button class="ui-btn ui-btn--sm" data-next>continue</button></div>
</div>` },
    { id: 'pagination', g: 'navigation', n: 'pagination', i: 'more-horizontal-circle-01', d: 'numbered pages with a sliding marker and arrow buttons that switch off at the ends.', h: `<nav class="ui-pages" aria-label="pagination" data-x="pages">
  <button class="ui-pages-arrow" data-d="-1" aria-label="previous page">${ic('arrow-left-01')}</button>
  <span class="ui-pages-n"><span class="ui-pages-pill" aria-hidden="true"></span></span>
  <button class="ui-pages-arrow" data-d="1" aria-label="next page">${ic('arrow-right-01')}</button>
</nav>` },
    { id: 'command', g: 'overlays', n: 'command palette', i: 'command', d: 'type to filter, arrows to move, enter to run. the highlight glides between rows.', h: `<div class="ui-cmd" data-x="cmd">
  <label class="ui-cmd-in">${ic('search-01')}<input placeholder="search or jump to…" aria-label="search commands" role="combobox" aria-expanded="true" aria-controls="cmd-list" /><kbd>esc</kbd></label>
  <div class="ui-cmd-list" id="cmd-list" role="listbox"><span class="ui-cmd-hl" aria-hidden="true"></span></div>
  <p class="ui-cmd-empty" hidden>nothing matches "<span></span>"</p>
</div>` },
    { id: 'hover-card', g: 'overlays', n: 'hover card', i: 'user-circle', d: 'a profile preview on hover or focus. it waits a beat so it never flickers past.', h: `<p class="ui-hc-text">made by <span class="ui-hc" tabindex="0">@woki<span class="ui-hc-card" role="tooltip">
  <span class="ui-hc-top"><span class="ui-hc-av">w</span><span><b>woki</b><em>founder · sydney</em></span></span>
  <span class="ui-hc-bio">building postrush, an ai marketing team. before that, studymax.</span>
  <span class="ui-hc-stats"><span><b>7</b> posts</span><span><b>52</b> components</span></span>
</span></span>, free to use.</p>` },
    { id: 'copy-button', g: 'actions', n: 'copy button', i: 'copy-01', d: 'the icon morphs into a tick when it copies, then quietly changes back.', h: `<div class="ui-copy" data-x="copy">
  <code>npx woki add button</code>
  <button type="button" aria-label="copy command"><span class="ui-copy-a">${ic('copy-01')}</span><span class="ui-copy-b">${ic('tick-02')}</span></button>
</div>` },
    { id: 'like', g: 'actions', n: 'like button', i: 'favourite', d: 'a heart that bursts, and a count that rolls to its new number instead of jumping.', h: `<button class="ui-like" data-x="like" aria-pressed="false" aria-label="like">
  <span class="ui-like-h">${HEART}<span class="ui-burst" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></span>
  <span class="ui-roll" data-v="128">128</span>
</button>` },
    { id: 'pricing', g: 'display', n: 'pricing toggle', i: 'dollar-circle', d: 'switch billing and the price rolls digit by digit. the saving is stated, not hidden.', h: `<div class="ui-price" data-x="price">
  <div class="ui-seg ui-seg--sm" role="radiogroup" aria-label="billing">
    <span class="ui-seg-thumb" aria-hidden="true"></span>
    <button role="radio" aria-checked="true">monthly</button>
    <button role="radio" aria-checked="false">yearly <span class="ui-save">−20%</span></button>
  </div>
  <div class="ui-price-card">
    <p class="ui-price-name">pro</p>
    <p class="ui-price-amt"><span class="ui-price-cur">$</span><span class="ui-roll" data-v="19">19</span><span class="ui-price-per">/ month</span></p>
    <p class="ui-price-note">billed monthly. cancel any time.</p>
    <button class="ui-btn" style="width:100%">start free trial</button>
  </div>
</div>` },
    { id: 'number-ticker', g: 'display', n: 'number ticker', i: 'chart-increase', d: 'big numbers that roll into place column by column. tabular digits, so nothing shifts.', h: `<div class="ui-stat" data-x="ticker">
  <p class="ui-stat-l">total views</p>
  <p class="ui-stat-v"><span class="ui-roll" data-v="8,700,000">8,700,000</span></p>
  <p class="ui-stat-d">${ic('arrow-up-right-01')}<span>+390k this week</span></p>
  <button class="ui-btn ui-btn--outline ui-btn--sm" data-go>simulate a viral day</button>
</div>` },
    { id: 'avatar-stack', g: 'display', n: 'avatar stack', i: 'user-group', d: 'overlapping faces that fan out on hover so each name is reachable.', h: `<div class="ui-stack" tabindex="0" aria-label="6 people on this project">
  <span class="ui-avatar" style="--c:#6366f1" data-n="maya">mk</span><span class="ui-avatar" style="--c:#f97316" data-n="jordan">jo</span><span class="ui-avatar" style="--c:#10b981" data-n="priya">pr</span><span class="ui-avatar" style="--c:#ec4899" data-n="sam">sa</span><span class="ui-avatar" style="--c:#0ea5e9" data-n="leo">le</span><span class="ui-avatar ui-avatar--more" data-n="and 1 more">+1</span>
</div>` },

    /* ---------- motion ---------- */
    { id: 'magnetic', g: 'motion', n: 'magnetic button', i: 'magnet-01', d: 'the button leans toward your cursor and springs back. the label moves a little further than the shape.', h: `<button class="ui-btn ui-mag" data-x="mag"><span>get early access</span>${ic('arrow-right-01')}</button>` },
    { id: 'spotlight', g: 'motion', n: 'spotlight cards', i: 'flash', d: 'a soft light follows the cursor across the borders of a whole grid at once.', h: `<div class="ui-spot" data-x="spot">
  <div class="ui-spot-c">${ic('rocket-01')}<b>ship faster</b><span>post every day without filming every day.</span></div>
  <div class="ui-spot-c">${ic('chart-increase')}<b>grow on autopilot</b><span>it learns what your audience saves.</span></div>
  <div class="ui-spot-c">${ic('globe-02')}<b>twelve languages</b><span>one post, every market you sell to.</span></div>
</div>` },
    { id: 'tilt', g: 'motion', n: 'tilt card', i: 'credit-card', d: 'a card that tilts in 3d with a glare that tracks the light. settles flat when you leave.', h: `<div class="ui-tilt" data-x="tilt">
  <div class="ui-tilt-card">
    <span class="ui-tilt-glare" aria-hidden="true"></span>
    <span class="ui-tilt-top"><b>woki</b><em>founder pass</em></span>
    <span class="ui-tilt-chip" aria-hidden="true"></span>
    <span class="ui-tilt-num">•••• 2026</span>
    <span class="ui-tilt-bot"><span>sydney</span><span>year 12</span></span>
  </div>
</div>` },
    { id: 'text-reveal', g: 'motion', n: 'text reveal', i: 'text-font', d: 'words that blur into place one at a time, and a shimmer for things still in progress.', h: `<div class="ui-reveal" data-x="reveal">
  <p class="ui-shimmer">researching your niche</p>
  <h3 class="ui-words">make the thing people already want, then tell them it exists.</h3>
  <button class="ui-btn ui-btn--outline ui-btn--sm" data-replay>${ic('refresh')}replay</button>
</div>` },
    { id: 'dock', g: 'motion', n: 'dock', i: 'layout-bottom', d: 'icons swell as the cursor passes, with a cosine falloff so neighbours make room smoothly.', h: `<nav class="ui-dock" data-x="dock" aria-label="apps">
  <button style="--a:#3b82f6;--b:#1d4ed8" aria-label="files">${ic('folder-01')}</button><button style="--a:#fbbf24;--b:#f59e0b" aria-label="notes">${ic('note-edit')}</button><button style="--a:#34d399;--b:#059669" aria-label="messages">${ic('message-01')}</button><button style="--a:#f472b6;--b:#db2777" aria-label="music">${ic('music-note-03')}</button><button style="--a:#a78bfa;--b:#7c3aed" aria-label="photos">${ic('image-01')}</button><button style="--a:#9ca3af;--b:#4b5563" aria-label="settings">${ic('settings-02')}</button>
</nav>` },

    /* ---------- ai ---------- */
    { id: 'ai-stream', g: 'ai', n: 'streaming reply', i: 'ai-chat-02', d: 'a shimmer while it thinks, a collapsible note of what it considered, then the answer streams with a caret.', h: `<div class="ui-chat" data-x="stream">
  <div class="ui-msg ui-msg--me">write a hook for a study app tiktok</div>
  <div class="ui-msg ui-msg--ai">
    <details class="ui-think"><summary><span class="ui-shimmer">thinking</span>${ic('arrow-down-01')}</summary><ol><li>who scrolls study tiktok at night</li><li>what they feel right before an exam</li><li>three openers, keep the shortest</li></ol></details>
    <p class="ui-stream" aria-live="polite"></p>
    <div class="ui-msg-acts" hidden><button aria-label="copy">${ic('copy-01')}</button><button aria-label="regenerate" data-again>${ic('refresh')}</button></div>
  </div>
</div>` },
    { id: 'model-picker', g: 'ai', n: 'model picker', i: 'ai-brain-01', d: 'choose speed or depth. each option shows what it is good at and what it costs you in time.', h: `<div class="ui-model" data-x="model">
  <button class="ui-model-btn" aria-haspopup="listbox" aria-expanded="false"><span class="ui-model-ico">${ic('flash')}</span><span class="ui-model-t"><b>fast</b><em>quick drafts</em></span>${ic('unfold-more')}</button>
  <ul class="ui-model-list" role="listbox" hidden>
    <li role="option" aria-selected="true" data-k="0">${ic('flash')}<span><b>fast</b><em>quick drafts and replies</em></span><span class="ui-meter" style="--s:3" aria-label="speed 3 of 3"><i></i><i></i><i></i></span></li>
    <li role="option" aria-selected="false" data-k="1">${ic('justice-scale-01')}<span><b>balanced</b><em>most everyday work</em></span><span class="ui-meter" style="--s:2" aria-label="speed 2 of 3"><i></i><i></i><i></i></span></li>
    <li role="option" aria-selected="false" data-k="2">${ic('ai-brain-01')}<span><b>deep</b><em>hard problems, slower</em></span><span class="ui-meter" style="--s:1" aria-label="speed 1 of 3"><i></i><i></i><i></i></span></li>
  </ul>
</div>` },
    { id: 'context-meter', g: 'ai', n: 'context meter', i: 'pie-chart', d: 'how much of the context window is used, and by what. turns amber before it runs out, with a way to compact.', h: `<div class="ui-ctx" data-x="ctx">
  <div class="ui-ctx-ring"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle class="ui-ctx-arc" cx="22" cy="22" r="18" pathLength="100"/></svg><b class="ui-ctx-pct">0%</b></div>
  <div class="ui-ctx-main">
    <p class="ui-ctx-h"><b><span class="ui-roll" data-v="0">0</span>k</b> of 200k tokens</p>
    <div class="ui-ctx-bar" aria-hidden="true"><i style="--c:#8b5cf6"></i><i style="--c:#0ea5e9"></i><i style="--c:#10b981"></i></div>
    <p class="ui-ctx-leg"><span style="--c:#8b5cf6">system</span><span style="--c:#0ea5e9">files</span><span style="--c:#10b981">chat</span></p>
    <div class="row-h" style="justify-content:flex-start"><button class="ui-btn ui-btn--outline ui-btn--sm" data-add>${ic('attachment-01')}attach a file</button><button class="ui-btn ui-btn--ghost ui-btn--sm" data-compact>compact</button></div>
  </div>
</div>` },
    { id: 'prompt-chips', g: 'ai', n: 'prompt suggestions', i: 'idea-01', d: 'starter prompts that type themselves into the composer, so people learn what to ask.', h: `<div class="ui-sugg" data-x="sugg">
  <div class="ui-chips">
    <button>${ic('video-01')}script a 20s tiktok</button>
    <button>${ic('calendar-03')}plan next week's posts</button>
    <button>${ic('search-01')}what's my competition doing</button>
    <button>${ic('translate')}translate my best post</button>
  </div>
  <div class="ui-composer"><textarea rows="2" placeholder="ask anything" aria-label="message"></textarea><button class="ui-send" aria-label="send">${ic('arrow-up-02')}</button></div>
</div>` },
    { id: 'voice', g: 'ai', n: 'voice input', i: 'mic-01', d: 'tap to dictate. the waveform follows your voice, a timer runs, and words land as they are heard.', h: `<div class="ui-voice" data-x="voice">
  <button class="ui-mic" aria-pressed="false" aria-label="start dictation">${ic('mic-01')}</button>
  <div class="ui-wave" aria-hidden="true">${'<i></i>'.repeat(28)}</div>
  <p class="ui-voice-t"><span class="ui-voice-time">0:00</span><span class="ui-voice-s">tap to talk</span></p>
  <p class="ui-voice-txt" aria-live="polite"></p>
</div>` },
    { id: 'tool-call', g: 'ai', n: 'tool call', i: 'wrench-01', d: 'what the agent called, with what, and what came back. collapsed by default, honest about failure.', h: `<div class="ui-tools" data-x="tool">
  <div class="ui-tool">
    <button class="ui-tool-h" aria-expanded="false"><span class="ui-tool-ico">${ic('search-01')}</span><span class="ui-tool-t"><b>search_web</b><em>"study apps teens actually use"</em></span><span class="ui-tool-st" data-st="run"><span class="ui-spin"></span><span>running</span></span>${ic('arrow-down-01')}</button>
    <div class="ui-tool-b"><div><pre><span class="k">query</span>: "study apps teens actually use"
<span class="k">limit</span>: 5</pre><pre class="ui-tool-out">5 results · 1.2s
1. the top 10 study apps of 2026
2. why students quit study apps
…</pre></div></div>
  </div>
  <button class="ui-btn ui-btn--ghost ui-btn--sm" data-again>${ic('refresh')}run again</button>
</div>` },
    { id: 'diff-review', g: 'ai', n: 'diff review', i: 'git-compare', d: 'a suggested change shown as a diff. accept or reject the hunk, and see it settle either way.', h: `<div class="ui-diff" data-x="diff">
  <div class="ui-diff-h"><span>${ic('file-01')}<b>hero.html</b></span><span class="ui-diff-n"><em class="a">+2</em><em class="d">−2</em></span><span class="ui-diff-acts"><button class="ui-btn ui-btn--ghost ui-btn--sm" data-r>reject</button><button class="ui-btn ui-btn--sm" data-a>${ic('tick-02')}accept</button></span></div>
  <pre class="ui-diff-b"><span class="c"><i>12</i>&lt;section class="hero"&gt;</span><span class="d"><i>13</i>  &lt;h1&gt;the best ai marketing tool&lt;/h1&gt;</span><span class="d"><i>14</i>  &lt;p&gt;powerful features for everyone&lt;/p&gt;</span><span class="a"><i>13</i>  &lt;h1&gt;post every day without filming&lt;/h1&gt;</span><span class="a"><i>14</i>  &lt;p&gt;it learns what your audience saves&lt;/p&gt;</span><span class="c"><i>15</i>&lt;/section&gt;</span></pre>
  <p class="ui-diff-s" aria-live="polite"></p>
</div>` },
    { id: 'response-actions', g: 'ai', n: 'response actions', i: 'thumbs-up', d: 'copy, retry and rate an answer. a thumbs-down asks why in one tap, then says thanks and gets out of the way.', h: `<div class="ui-fb" data-x="fb">
  <p class="ui-fb-msg">post at 7:30pm on weeknights. your audience is still in study mode, and saves spike right after.</p>
  <div class="ui-fb-acts">
    <button aria-label="copy" data-c>${ic('copy-01')}</button><button aria-label="try again" data-g>${ic('refresh')}</button><span class="ui-fb-sep"></span><button aria-label="good answer" aria-pressed="false" data-u>${ic('thumbs-up')}</button><button aria-label="bad answer" aria-pressed="false" data-d>${ic('thumbs-down')}</button>
  </div>
  <div class="ui-fb-why" hidden><p>what went wrong?</p><div class="ui-chips ui-chips--sm"><button>not accurate</button><button>too vague</button><button>wrong tone</button><button>too long</button></div></div>
  <p class="ui-fb-ty" hidden>${ic('tick-02')}thanks, that helps.</p>
</div>` },
    { id: 'citations', g: 'ai', n: 'citations', i: 'link-square-01', d: 'numbered sources inline. hover or focus a number to see where the claim came from.', h: `<p class="ui-cite-p">studymax grew to 8.7 million views with no ad budget<span class="ui-cite" tabindex="0">1<span class="ui-cite-card" role="tooltip"><span class="ui-cite-src"><span class="ui-cite-fav" style="--c:#000">t</span>tiktok.com</span><b>@studymax · profile</b><em>390k likes across 40 videos, posted by hand.</em></span></span>, and most viewers found it through saves, not shares<span class="ui-cite" tabindex="0">2<span class="ui-cite-card" role="tooltip"><span class="ui-cite-src"><span class="ui-cite-fav" style="--c:#6366f1">w</span>woki.dev</span><b>do things that don't scale, on tiktok</b><em>saves told us what to make next.</em></span></span>.</p>` },
  ];

  /* ---------- shared helpers ---------- */
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // rolling digits: every digit is a column that slides to its value
  const roll = (el, str) => {
    str = String(str); const chars = [...str], key = chars.map((c) => /\d/.test(c) ? 'd' : c).join('');
    if (el.dataset.key !== key) {
      el.innerHTML = chars.map((c) => /\d/.test(c) ? `<span class="r-d"><span class="r-c">${[...'0123456789'].map((n) => `<span>${n}</span>`).join('')}</span></span>` : `<span class="r-s">${c}</span>`).join('');
      el.dataset.key = key; void el.offsetWidth;
    }
    el.setAttribute('aria-label', str);
    chars.forEach((c, k) => { if (/\d/.test(c)) el.children[k].firstChild.style.transform = `translateY(${-c * 10}%)`; });
  };
  // a thumb that slides under the chosen item
  const slide = (thumb, el) => { thumb.style.width = el.offsetWidth + 'px'; thumb.style.transform = `translateX(${el.offsetLeft}px)`; };
  const radio = (wrap, onPick) => {
    const bs = $$('[role="radio"]', wrap), th = $('.ui-seg-thumb', wrap);
    const pick = (i, focus) => {
      bs.forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; });
      if (th) { slide(th, bs[i]); th.classList.remove('sq'); void th.offsetWidth; th.classList.add('sq'); }
      if (focus) bs[i].focus(); onPick && onPick(i);
    };
    bs.forEach((b, i) => b.addEventListener('click', () => pick(i)));
    wrap.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = bs.findIndex((b) => b.getAttribute('aria-checked') === 'true'); pick((i + d + bs.length) % bs.length, true); });
    requestAnimationFrame(() => { const i = Math.max(0, bs.findIndex((b) => b.getAttribute('aria-checked') === 'true')); bs.forEach((b, k) => { b.tabIndex = k === i ? 0 : -1; }); th && slide(th, bs[i]); });
    return pick;
  };
  const alive = (el, fn, ms) => { const t = setInterval(() => { if (!el.isConnected) return clearInterval(t); fn(); }, ms); return t; };
  const typeInto = (el, text, speed = 18, done) => {
    let i = 0; el.dataset.typing = '1';
    const step = () => { if (!el.isConnected) return; i++; const v = text.slice(0, i); 'value' in el && el.tagName !== 'P' ? (el.value = v) : (el.textContent = v); if (i < text.length) setTimeout(step, speed + Math.random() * speed); else { delete el.dataset.typing; done && done(); } };
    step();
  };

  /* ---------- behaviours ---------- */
  function wire(s, toast) {
    $$('[data-x="seg"]', s).forEach((w) => radio(w));

    $$('[data-x="tags"]', s).forEach((w) => {
      const inp = $('input', w);
      const add = (t) => { t = t.trim().toLowerCase(); if (!t || $$('.ui-tag', w).some((x) => x.firstChild.textContent === t)) { w.classList.remove('dup'); void w.offsetWidth; w.classList.add('dup'); return; }
        const el = document.createElement('span'); el.className = 'ui-tag in'; el.innerHTML = `<span></span><button type="button" aria-label="remove ${t}"><i class="hgi hgi-stroke hgi-cancel-01" aria-hidden="true"></i></button>`; el.firstChild.textContent = t; w.insertBefore(el, inp); };
      const rm = (el) => { el.classList.add('out'); setTimeout(() => el.remove(), 180); };
      $$('.ui-tag', w).forEach((el) => { const t = el.firstChild; const sp = document.createElement('span'); sp.textContent = t.textContent; el.replaceChild(sp, t); });
      w.addEventListener('click', (e) => { const b = e.target.closest('.ui-tag button'); if (b) { rm(b.parentElement); inp.focus(); } else inp.focus(); });
      inp.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ',') && inp.value.trim()) { e.preventDefault(); add(inp.value); inp.value = ''; }
        else if (e.key === 'Backspace' && !inp.value) { const l = $$('.ui-tag:not(.out)', w).pop(); if (l) { e.preventDefault(); inp.value = l.firstChild.textContent; rm(l); } }
      });
    });

    $$('[data-x="drop"]', s).forEach((w) => {
      const zone = $('.ui-drop-zone', w), list = $('.ui-files', w), input = $('input', w);
      const size = (n) => n > 1e6 ? (n / 1e6).toFixed(1) + ' mb' : Math.max(1, Math.round(n / 1e3)) + ' kb';
      const addFile = (name, bytes, k) => {
        const li = document.createElement('li'); li.className = 'ui-file';
        const ext = (name.split('.').pop() || '').slice(0, 4);
        li.innerHTML = `<span class="ui-file-ext">${ext}</span><span class="ui-file-m"><b></b><em>${size(bytes)}</em><span class="ui-file-bar"><i></i></span></span><span class="ui-file-st">0%</span>`;
        $('b', li).textContent = name; list.appendChild(li);
        let p = 0; const bar = $('.ui-file-bar i', li), st = $('.ui-file-st', li);
        setTimeout(() => { const t = alive(li, () => { p = Math.min(100, p + 6 + Math.random() * 16); bar.style.width = p + '%'; st.textContent = Math.round(p) + '%'; if (p >= 100) { clearInterval(t); li.classList.add('done'); st.innerHTML = '<i class="hgi hgi-stroke hgi-tick-02" aria-hidden="true"></i>'; } }, 160); }, k * 250);
      };
      const take = (files) => [...files].slice(0, 5).forEach((f, k) => addFile(f.name.toLowerCase(), f.size, k));
      ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('over'); }));
      ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('over'); }));
      zone.addEventListener('drop', (e) => take(e.dataTransfer.files));
      input.addEventListener('change', () => take(input.files));
      $('[data-sample]', w).addEventListener('click', () => [['launch-video.mp4', 18.4e6], ['cover.png', 820e3], ['brand-kit.pdf', 2.1e6]].forEach(([n, b], k) => addFile(n, b, k)));
    });

    $$('[data-x="rate"]', s).forEach((w) => {
      const bs = $$('button', w), lab = $('.ui-rate-l', w), WORDS = ['', 'not for me', 'could be better', 'it\'s good', 'really good', 'love it'];
      let val = 0;
      const paint = (n, pop) => bs.forEach((b, k) => { b.classList.toggle('on', k < n); if (pop && k < n) { b.style.setProperty('--dl', k * 45 + 'ms'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
      bs.forEach((b, k) => {
        b.addEventListener('pointerenter', () => { paint(k + 1); lab.textContent = WORDS[k + 1]; });
        b.addEventListener('click', () => { val = k + 1; bs.forEach((x, j) => x.setAttribute('aria-checked', j === k)); paint(val, true); lab.textContent = WORDS[val]; });
      });
      $('.ui-rate-stars', w).addEventListener('pointerleave', () => { paint(val); lab.textContent = val ? WORDS[val] : 'tap to rate'; });
    });

    $$('[data-x="cal"]', s).forEach((w) => {
      const today = new Date(); let view = new Date(today.getFullYear(), today.getMonth(), 1), sel = null;
      const M = (d) => d.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' }).toLowerCase();
      w.innerHTML = `<div class="ui-cal-h"><button class="ui-cal-nav" data-d="-1" aria-label="previous month"><i class="hgi hgi-stroke hgi-arrow-left-01" aria-hidden="true"></i></button><b aria-live="polite"></b><button class="ui-cal-nav" data-d="1" aria-label="next month"><i class="hgi hgi-stroke hgi-arrow-right-01" aria-hidden="true"></i></button></div><div class="ui-cal-w" aria-hidden="true">${['m', 't', 'w', 't', 'f', 's', 's'].map((x) => `<span>${x}</span>`).join('')}</div><div class="ui-cal-g" role="grid"></div><p class="ui-cal-f">pick a date</p>`;
      const grid = $('.ui-cal-g', w), head = $('.ui-cal-h b', w), foot = $('.ui-cal-f', w);
      const same = (a, b) => a && b && a.toDateString() === b.toDateString();
      const draw = (dir = 0, focusDay) => {
        head.textContent = M(view);
        const start = (view.getDay() + 6) % 7, days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
        let html = ''; for (let k = 0; k < start; k++) html += '<span></span>';
        for (let d = 1; d <= days; d++) { const dt = new Date(view.getFullYear(), view.getMonth(), d); html += `<button data-d="${d}" class="${same(dt, today) ? 'today' : ''} ${same(dt, sel) ? 'sel' : ''}" aria-label="${dt.toDateString().toLowerCase()}" tabindex="${(focusDay ? d === focusDay : same(dt, sel) || (!sel && same(dt, today)) || (!sel && d === 1 && view.getMonth() !== today.getMonth())) ? 0 : -1}">${d}</button>`; }
        grid.innerHTML = html; grid.style.setProperty('--dir', dir); grid.classList.remove('mv'); void grid.offsetWidth; if (dir) grid.classList.add('mv');
        if (focusDay) $(`[data-d="${focusDay}"]`, grid)?.focus();
      };
      w.addEventListener('click', (e) => {
        const n = e.target.closest('.ui-cal-nav'); if (n) { view = new Date(view.getFullYear(), view.getMonth() + +n.dataset.d, 1); draw(+n.dataset.d); return; }
        const b = e.target.closest('.ui-cal-g button'); if (!b) return;
        sel = new Date(view.getFullYear(), view.getMonth(), +b.dataset.d); draw(0, +b.dataset.d);
        foot.textContent = sel.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).toLowerCase();
      });
      grid.addEventListener('keydown', (e) => {
        const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]; const b = e.target.closest('button'); if (!d || !b) return; e.preventDefault();
        const t = new Date(view.getFullYear(), view.getMonth(), +b.dataset.d + d);
        if (t.getMonth() !== view.getMonth()) { const dir = t > view ? 1 : -1; view = new Date(t.getFullYear(), t.getMonth(), 1); draw(dir, t.getDate()); } else draw(0, t.getDate());
      });
      draw();
    });

    $$('[data-x="steps"]', s).forEach((w) => {
      const lis = $$('li', w), p = $('.ui-steps-p', w), next = $('[data-next]', w), back = $('[data-back]', w);
      const TXT = ['make your account.', 'add your logo, colours and voice.', 'connect tiktok, instagram and youtube.', 'review the first week and go live.', 'you\'re live. first post goes out at 7:30pm.'];
      let k = 0;
      const set = (n) => { k = Math.max(0, Math.min(4, n)); w.style.setProperty('--k', Math.min(k, 3)); lis.forEach((li, j) => { li.classList.toggle('done', j < k); li.classList.toggle('on', j === k); li.setAttribute('aria-current', j === k ? 'step' : 'false'); }); p.textContent = TXT[k]; back.disabled = k === 0; next.textContent = k >= 3 ? (k === 4 ? 'start over' : 'launch') : 'continue'; };
      next.addEventListener('click', () => set(k === 4 ? 0 : k + 1)); back.addEventListener('click', () => set(k - 1)); set(0);
    });

    $$('[data-x="pages"]', s).forEach((w) => {
      const box = $('.ui-pages-n', w), pill = $('.ui-pages-pill', w), arrows = $$('.ui-pages-arrow', w), N = 7; let cur = 1;
      box.insertAdjacentHTML('beforeend', Array.from({ length: N }, (_, k) => `<button data-p="${k + 1}" aria-label="page ${k + 1}">${k + 1}</button>`).join(''));
      const bs = $$('[data-p]', box);
      const go = (n) => { cur = Math.max(1, Math.min(N, n)); bs.forEach((b) => { const on = +b.dataset.p === cur; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }); slide(pill, bs[cur - 1]); arrows[0].disabled = cur === 1; arrows[1].disabled = cur === N; };
      box.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) go(+b.dataset.p); });
      arrows.forEach((a) => a.addEventListener('click', () => go(cur + +a.dataset.d)));
      requestAnimationFrame(() => go(1));
    });

    $$('[data-x="cmd"]', s).forEach((w) => {
      const CMDS = [['suggestions', 'new post', 'add-square', 'n'], ['suggestions', 'schedule a week', 'calendar-03', 'w'], ['suggestions', 'ask the agent', 'ai-chat-02', 'a'], ['navigate', 'analytics', 'chart-increase', 'g a'], ['navigate', 'brand kit', 'paint-board', 'g b'], ['navigate', 'settings', 'settings-02', 'g s'], ['account', 'invite a teammate', 'user-add-01', ''], ['account', 'log out', 'logout-03', '']];
      const list = $('.ui-cmd-list', w), hl = $('.ui-cmd-hl', w), inp = $('input', w), empty = $('.ui-cmd-empty', w);
      let act = 0, rows = [];
      const draw = () => {
        const q = inp.value.trim().toLowerCase(), hits = CMDS.filter((c) => !q || c[1].includes(q));
        let g = ''; list.querySelectorAll('.ui-cmd-g, .ui-cmd-r').forEach((x) => x.remove());
        hits.forEach((c) => { if (c[0] !== g) { g = c[0]; list.insertAdjacentHTML('beforeend', `<p class="ui-cmd-g">${g}</p>`); } list.insertAdjacentHTML('beforeend', `<div class="ui-cmd-r" role="option" aria-selected="false"><i class="hgi hgi-stroke hgi-${c[2]}" aria-hidden="true"></i><span>${c[1]}</span>${c[3] ? `<kbd>${c[3]}</kbd>` : ''}</div>`); });
        rows = $$('.ui-cmd-r', list); empty.hidden = !!rows.length; $('span', empty).textContent = inp.value; hl.style.opacity = rows.length ? 1 : 0; act = 0; mark();
      };
      const mark = () => { rows.forEach((r, k) => r.setAttribute('aria-selected', k === act)); const r = rows[act]; if (r) { hl.style.transform = `translateY(${r.offsetTop}px)`; hl.style.height = r.offsetHeight + 'px'; } };
      inp.addEventListener('input', draw);
      inp.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && rows.length) { e.preventDefault(); act = (act + d + rows.length) % rows.length; mark(); } if (e.key === 'Enter' && rows[act]) { e.preventDefault(); toast($('span', rows[act]).textContent, 'ran from the palette'); } if (e.key === 'Escape') { inp.value = ''; draw(); } });
      list.addEventListener('pointermove', (e) => { const r = e.target.closest('.ui-cmd-r'); if (r) { act = rows.indexOf(r); mark(); } });
      list.addEventListener('click', (e) => { const r = e.target.closest('.ui-cmd-r'); if (r) toast($('span', r).textContent, 'ran from the palette'); });
      requestAnimationFrame(draw);
    });

    $$('[data-x="copy"]', s).forEach((w) => {
      const b = $('button', w);
      b.addEventListener('click', async () => { try { await navigator.clipboard.writeText($('code', w).textContent); } catch {} b.classList.add('done'); b.setAttribute('aria-label', 'copied'); clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('done'); b.setAttribute('aria-label', 'copy command'); }, 1600); });
    });

    $$('[data-x="like"]', s).forEach((b) => {
      const n = $('.ui-roll', b); let c = 128, on = false; roll(n, c);
      b.addEventListener('click', () => { on = !on; c += on ? 1 : -1; b.setAttribute('aria-pressed', on); b.classList.remove('burst'); void b.offsetWidth; if (on) b.classList.add('burst'); roll(n, c); });
    });

    $$('[data-x="price"]', s).forEach((w) => {
      const amt = $('.ui-roll', w), per = $('.ui-price-per', w), note = $('.ui-price-note', w); roll(amt, 19);
      radio($('.ui-seg', w), (i) => { roll(amt, i ? 182 : 19); per.textContent = i ? '/ year' : '/ month'; note.textContent = i ? 'billed yearly. that\'s $15.20 a month.' : 'billed monthly. cancel any time.'; });
    });

    $$('[data-x="ticker"]', s).forEach((w) => {
      const v = $('.ui-roll', w), d = $('.ui-stat-d span', w); let n = 8700000;
      const f = (x) => x.toLocaleString('en-AU');
      roll(v, f(0)); setTimeout(() => roll(v, f(n)), 120);
      $('[data-go]', w).addEventListener('click', () => { const add = 120000 + Math.round(Math.random() * 480000); n += add; roll(v, f(n)); d.textContent = '+' + Math.round(add / 1000) + 'k today'; });
    });

    $$('[data-x="mag"]', s).forEach((b) => {
      if (reduce) return; const label = $('span', b);
      const zone = b.parentElement;
      zone.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2), dist = Math.hypot(x, y);
        if (dist > 140) { b.style.transform = ''; label.style.transform = ''; return; }
        b.style.transform = `translate(${x * .3}px, ${y * .4}px)`; label.style.transform = `translate(${x * .12}px, ${y * .12}px)`; });
      zone.addEventListener('pointerleave', () => { b.style.transform = ''; label.style.transform = ''; });
    });

    $$('[data-x="spot"]', s).forEach((w) => {
      w.addEventListener('pointermove', (e) => $$('.ui-spot-c', w).forEach((c) => { const r = c.getBoundingClientRect(); c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px'); }));
    });

    $$('[data-x="tilt"]', s).forEach((w) => {
      const c = $('.ui-tilt-card', w); if (reduce) return;
      w.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.transform = `rotateY(${x * 22}deg) rotateX(${-y * 22}deg) translateZ(0)`; c.style.setProperty('--gx', (x + .5) * 100 + '%'); c.style.setProperty('--gy', (y + .5) * 100 + '%'); c.classList.add('live'); });
      w.addEventListener('pointerleave', () => { c.style.transform = ''; c.classList.remove('live'); });
    });

    $$('[data-x="reveal"]', s).forEach((w) => {
      const h = $('.ui-words', w), txt = h.textContent;
      const play = () => { h.innerHTML = txt.split(' ').map((t, k) => `<span style="--k:${k}">${t}</span>`).join(' '); h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); };
      $('[data-replay]', w).addEventListener('click', play); play();
    });

    $$('[data-x="dock"]', s).forEach((w) => {
      const bs = $$('button', w); let rest = [], mx = null, base = 44, cur = [], raf = 0;
      const step = () => { let mv = false; bs.forEach((b, i) => { const dist = mx == null ? 1e9 : Math.abs(mx - rest[i]), t = dist > 140 ? base : base * (1 + .7 * (Math.cos(dist / 140 * Math.PI) + 1) / 2); cur[i] += (t - cur[i]) * .25; if (Math.abs(t - cur[i]) > .1) mv = true; else cur[i] = t; b.style.width = b.style.height = cur[i] + 'px'; }); raf = mv ? requestAnimationFrame(step) : 0; };
      w.addEventListener('pointerenter', (e) => { if (!raf) { bs.forEach((b) => { b.style.width = b.style.height = ''; }); base = bs[0].offsetWidth; cur = bs.map(() => base); rest = bs.map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; }); } mx = e.clientX; if (!raf) raf = requestAnimationFrame(step); });
      w.addEventListener('pointermove', (e) => { mx = e.clientX; if (!raf) raf = requestAnimationFrame(step); });
      w.addEventListener('pointerleave', () => { mx = null; if (!raf) raf = requestAnimationFrame(step); });
      bs.forEach((b) => b.addEventListener('click', () => { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); }));
    });

    $$('[data-x="stream"]', s).forEach((w) => {
      const think = $('.ui-think', w), sum = $('summary span', think), out = $('.ui-stream', w), acts = $('.ui-msg-acts', w);
      const REPLY = 'your exam is in 6 hours and you\'ve opened tiktok. same. here\'s the 20 minute trick that got me through mine.';
      const run = () => {
        out.textContent = ''; acts.hidden = true; sum.className = 'ui-shimmer'; sum.textContent = 'thinking'; out.classList.add('typing'); const t0 = Date.now();
        setTimeout(() => { if (!w.isConnected) return; sum.className = ''; sum.textContent = `thought for ${Math.round((Date.now() - t0) / 1000)}s`; const words = REPLY.split(' '); let k = 0;
          const tick = () => { if (!w.isConnected) return; out.textContent = words.slice(0, ++k).join(' '); if (k < words.length) setTimeout(tick, 45 + Math.random() * 70); else { out.classList.remove('typing'); acts.hidden = false; } }; tick(); }, 1900);
      };
      $('[data-again]', w).addEventListener('click', run); acts.querySelector('[aria-label="copy"]').addEventListener('click', () => toast('copied', 'the reply is on your clipboard'));
      run();
    });

    $$('[data-x="model"]', s).forEach((w) => {
      const btn = $('.ui-model-btn', w), list = $('.ui-model-list', w), opts = $$('[role="option"]', list);
      const set = (o) => { list.hidden = !o; btn.setAttribute('aria-expanded', o); w.classList.toggle('open', o); if (o) (opts.find((x) => x.getAttribute('aria-selected') === 'true') || opts[0]).focus(); };
      opts.forEach((o) => { o.tabIndex = -1; });
      const pick = (o) => { opts.forEach((x) => x.setAttribute('aria-selected', x === o)); $('.ui-model-ico', btn).innerHTML = $('i', o).outerHTML; $('.ui-model-t', btn).innerHTML = $('span', o).innerHTML; set(false); btn.focus(); };
      btn.addEventListener('click', (e) => { e.stopPropagation(); set(list.hidden); });
      opts.forEach((o, k) => { o.addEventListener('click', () => pick(o)); o.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); opts[(k + d + opts.length) % opts.length].focus(); } if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(o); } if (e.key === 'Escape') { set(false); btn.focus(); } }); });
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
    });

    $$('[data-x="ctx"]', s).forEach((w) => {
      const parts = [8, 24, 38]; const segs = $$('.ui-ctx-bar i', w), arc = $('.ui-ctx-arc', w), pct = $('.ui-ctx-pct', w), num = $('.ui-roll', w);
      const draw = () => { const used = parts.reduce((a, b) => a + b, 0), p = Math.min(100, used / 200 * 100); segs.forEach((g, k) => { g.style.width = parts[k] / 200 * 100 + '%'; }); arc.style.strokeDasharray = `${p} 100`; pct.textContent = Math.round(p) + '%'; w.classList.toggle('warn', p >= 80); w.classList.toggle('full', p >= 96); roll(num, Math.round(used)); };
      $('[data-add]', w).addEventListener('click', () => { if (parts[1] + parts[0] + parts[2] >= 196) return toast('context is full', 'compact the chat to keep going'); parts[1] += 22; parts[2] += 6; draw(); });
      $('[data-compact]', w).addEventListener('click', () => { parts[2] = Math.round(parts[2] * .25); parts[1] = Math.round(parts[1] * .5); draw(); });
      requestAnimationFrame(draw);
    });

    $$('[data-x="sugg"]', s).forEach((w) => {
      const ta = $('textarea', w), chips = $$('.ui-chips button', w), send = $('.ui-send', w);
      const sync = () => send.classList.toggle('ready', !!ta.value.trim());
      chips.forEach((c) => c.addEventListener('click', () => { if (ta.dataset.typing) return; chips.forEach((x) => x.classList.toggle('used', x === c)); ta.value = ''; ta.focus(); typeInto(ta, c.textContent.trim(), 16, sync); }));
      ta.addEventListener('input', sync);
      send.addEventListener('click', () => { if (!ta.value.trim()) return; toast('sent', ta.value.trim()); ta.value = ''; sync(); chips.forEach((x) => x.classList.remove('used')); });
    });

    $$('[data-x="voice"]', s).forEach((w) => {
      const mic = $('.ui-mic', w), bars = $$('.ui-wave i', w), time = $('.ui-voice-time', w), st = $('.ui-voice-s', w), txt = $('.ui-voice-txt', w);
      const SAID = 'remind me to post the study timer video tonight at seven thirty'.split(' ');
      let on = false, t0 = 0, loop = 0, k = 0;
      const stop = () => { on = false; clearInterval(loop); mic.setAttribute('aria-pressed', 'false'); mic.setAttribute('aria-label', 'start dictation'); w.classList.remove('rec'); st.textContent = txt.textContent ? 'done · tap to redo' : 'tap to talk'; bars.forEach((b) => { b.style.transform = ''; }); };
      mic.addEventListener('click', () => {
        if (on) return stop();
        on = true; t0 = Date.now(); k = 0; txt.textContent = ''; mic.setAttribute('aria-pressed', 'true'); mic.setAttribute('aria-label', 'stop dictation'); w.classList.add('rec'); st.textContent = 'listening';
        loop = alive(w, () => {
          const e = (Date.now() - t0) / 1000; time.textContent = `0:${String(Math.floor(e)).padStart(2, '0')}`;
          bars.forEach((b, j) => { const v = .15 + Math.abs(Math.sin(e * 6 + j * .55)) * .5 * Math.random() + Math.random() * .35; b.style.transform = `scaleY(${v})`; });
          if (Math.random() > .55 && k < SAID.length) txt.textContent = SAID.slice(0, ++k).join(' ');
          if (k >= SAID.length && e > 4.2) stop();
        }, 110);
      });
    });

    $$('[data-x="tool"]', s).forEach((w) => {
      const h = $('.ui-tool-h', w), tool = $('.ui-tool', w), stEl = $('.ui-tool-st', w);
      h.addEventListener('click', () => { const o = h.getAttribute('aria-expanded') !== 'true'; h.setAttribute('aria-expanded', o); tool.classList.toggle('open', o); });
      const run = () => { stEl.dataset.st = 'run'; stEl.innerHTML = '<span class="ui-spin"></span><span>running</span>'; setTimeout(() => { if (!w.isConnected) return; const ok = Math.random() > .25; stEl.dataset.st = ok ? 'ok' : 'err'; stEl.innerHTML = ok ? '<i class="hgi hgi-stroke hgi-tick-02" aria-hidden="true"></i><span>5 results · 1.2s</span>' : '<i class="hgi hgi-stroke hgi-alert-circle" aria-hidden="true"></i><span>timed out · retried</span>'; }, 1500); };
      $('[data-again]', w).addEventListener('click', run); run();
    });

    $$('[data-x="diff"]', s).forEach((w) => {
      const b = $('.ui-diff-b', w), msg = $('.ui-diff-s', w), acts = $('.ui-diff-acts', w);
      const done = (ok) => { w.classList.add(ok ? 'accepted' : 'rejected'); msg.textContent = ok ? 'change applied to hero.html' : 'kept the original'; acts.innerHTML = '<button class="ui-btn ui-btn--ghost ui-btn--sm" data-undo>undo</button>'; $('[data-undo]', acts).addEventListener('click', reset); };
      const html = b.innerHTML, ah = acts.innerHTML;
      const reset = () => { w.classList.remove('accepted', 'rejected'); b.innerHTML = html; msg.textContent = ''; acts.innerHTML = ah; bind(); };
      const bind = () => { $('[data-a]', acts).addEventListener('click', () => done(true)); $('[data-r]', acts).addEventListener('click', () => done(false)); };
      bind();
    });

    $$('[data-x="fb"]', s).forEach((w) => {
      const up = $('[data-u]', w), dn = $('[data-d]', w), why = $('.ui-fb-why', w), ty = $('.ui-fb-ty', w), g = $('[data-g]', w);
      const thanks = () => { why.hidden = true; ty.hidden = false; ty.classList.remove('in'); void ty.offsetWidth; ty.classList.add('in'); };
      up.addEventListener('click', () => { const o = up.getAttribute('aria-pressed') !== 'true'; up.setAttribute('aria-pressed', o); dn.setAttribute('aria-pressed', 'false'); why.hidden = true; ty.hidden = !o; if (o) thanks(); up.classList.remove('pop'); void up.offsetWidth; up.classList.add('pop'); });
      dn.addEventListener('click', () => { const o = dn.getAttribute('aria-pressed') !== 'true'; dn.setAttribute('aria-pressed', o); up.setAttribute('aria-pressed', 'false'); ty.hidden = true; why.hidden = !o; });
      $$('.ui-fb-why button', w).forEach((c) => c.addEventListener('click', thanks));
      $('[data-c]', w).addEventListener('click', () => toast('copied', 'the answer is on your clipboard'));
      g.addEventListener('click', () => { g.classList.remove('spin'); void g.offsetWidth; g.classList.add('spin'); const m = $('.ui-fb-msg', w); m.classList.add('regen'); setTimeout(() => m.classList.remove('regen'), 900); });
    });
  }

  window.WOKI_LIB = { items, wire, roll };
})();
