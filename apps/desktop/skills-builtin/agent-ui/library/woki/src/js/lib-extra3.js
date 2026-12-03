/* woki components — batch four, part one: redesigns of the weak ones, plus buttons, overlays and navigation. */
(() => {
  const L = window.WOKI_LIB; if (!L) return;
  const ic = (n) => `<i class="hgi hgi-stroke hgi-${n}" aria-hidden="true"></i>`;
  const $ = (s, r) => r.querySelector(s), $$ = (s, r) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const later = (el, fn, ms) => setTimeout(() => { if (el.isConnected) fn(); }, ms);
  const alive = (el, fn, ms) => { const t = setInterval(() => { if (!el.isConnected) return clearInterval(t); fn(); }, ms); return t; };
  const roll = L.roll;
  const drop = (ids) => ids.forEach((id) => { const k = L.items.findIndex((i) => i.id === id); if (k >= 0) L.items.splice(k, 1); });
  const put = (it) => { const k = L.items.findIndex((i) => i.id === it.id); if (k >= 0) L.items[k] = it; else L.items.push(it); };
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  drop(['compare', 'glow-button', 'tilt', 'flip-card', 'agent-lanes', 'notifications', 'color-picker', 'file-tree', 'slide-confirm', 'confetti']);

  const items = [
    /* ---------- redesigns ---------- */
    { id: 'switch', g: 'forms', n: 'switch', i: 'toggle-on', d: 'a settings list where the whole row toggles. the thumb stretches as you press, an icon inside says on or off, and disabled rows say why.', h: `<div class="ui-set" data-x="set">
  ${[['flash', '#f59e0b', 'autopilot', 'post the best draft every evening', true], ['calendar-03', '#0ea5e9', 'weekend posts', 'keep posting on saturday and sunday', false], ['mail-01', '#8b5cf6', 'weekly digest', 'a summary every monday at 8am', true], ['user-group', '#71717a', 'team approvals', 'available on the team plan', false, true]].map(([i, c, t, d, on, dis], k) => `<div class="ui-set-row${dis ? ' dis' : ''}"><span class="ui-set-ico" style="--c:${c}">${ic(i)}</span><span class="ui-set-t"><b id="set-${k}">${t}</b><em>${d}</em></span><button class="ui-sw" role="switch" aria-checked="${on}" aria-labelledby="set-${k}"${dis ? ' disabled' : ''}><span class="ui-sw-th"><svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg><svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10"/></svg></span></button></div>`).join('')}
</div>` },
    { id: 'file-tree', g: 'data', n: 'file explorer', i: 'folder-library', d: 'an editor-style tree with indent guides, file-type badges, git status, a filter that opens folders to show matches, and a path you can read.', h: `<div class="ui-fx" data-x="fx">
  <div class="ui-fx-h"><b>postrush</b><span>main</span></div>
  <label class="ui-fx-q">${ic('search-01')}<input placeholder="filter files" aria-label="filter files" /></label>
  <div class="ui-fx-t" role="tree" aria-label="files"></div>
  <p class="ui-fx-p" aria-live="polite"></p>
</div>` },
    { id: 'morph-card', g: 'display', n: 'expanding card', i: 'square-arrow-expand-01', d: 'tap a card and it grows into the full story from exactly where it was. escape or the close button sends it home.', h: `<div class="ui-mc" data-x="mc">
  ${[['postrush', 'an ai marketing team', '#0b0b0f', '#6366f1', 'researches your niche, writes the scripts, makes the videos and posts them to five platforms in twelve languages. you swipe to approve.', ['5 platforms', '12 languages', 'swipe to approve']], ['studymax', 'a study app that plays like a game', '#4c1d95', '#a855f7', 'ranks, streaks and a mascot that nags you. grew to 8.7 million views on tiktok with no ad budget, posted by hand.', ['8.7m views', '390k likes', '0 ad spend']], ['agent ui', 'my design taste, as a skill', '#052e16', '#10b981', 'an open-source skill that teaches coding agents to stop making generic interfaces. checks, fixes and a design system in one.', ['open source', 'mit licence', 'works with any agent']]].map(([n, t, a, b, d, chips], k) => `<button class="ui-mc-c" data-k="${k}" style="--a:${a};--b:${b}" aria-label="open ${n}"><span class="ui-mc-art" aria-hidden="true"></span><span class="ui-mc-tx"><b>${n}</b><em>${t}</em></span><template><p>${d}</p><div class="ui-mc-chips">${chips.map((c) => `<span>${c}</span>`).join('')}</div></template></button>`).join('')}
</div>` },
    { id: 'notifications', g: 'overlays', n: 'inbox', i: 'notification-03', d: 'a proper notification centre. tabs with counts, grouped by day, unread marked with a bar, actions right on the item, and a calm empty state.', h: `<div class="ui-ib" data-x="ib">
  <button class="ui-ib-b" aria-haspopup="dialog" aria-expanded="false" aria-label="inbox">${ic('notification-03')}<span class="ui-ib-n"><span class="ui-roll">4</span></span></button>
  <div class="ui-ib-p" role="dialog" aria-label="inbox" hidden>
    <div class="ui-ib-h"><b>inbox</b><button data-read>${ic('tick-double-02')}mark all read</button></div>
    <div class="ui-ib-tabs" role="tablist"><span class="ui-ib-pill" aria-hidden="true"></span><button role="tab" aria-selected="true" data-f="all">all <em></em></button><button role="tab" aria-selected="false" data-f="ai">agents <em></em></button><button role="tab" aria-selected="false" data-f="me">mentions <em></em></button></div>
    <div class="ui-ib-l"></div>
  </div>
  <button class="ui-btn ui-btn--ghost ui-btn--sm" data-new>${ic('add-01')}send one</button>
</div>` },
    { id: 'color-picker', g: 'forms', n: 'colour picker', i: 'paint-board', d: 'a real picker: drag the saturation square, slide the hue, type a hex, or sample any colour on screen where the browser allows it.', h: `<div class="ui-cp" data-x="cp">
  <div class="ui-cp-sv" tabindex="0" role="slider" aria-label="saturation and brightness" aria-valuetext=""><span class="ui-cp-k" aria-hidden="true"></span></div>
  <div class="ui-cp-row">
    <button class="ui-cp-eye" type="button" aria-label="pick a colour from the screen">${ic('colors')}</button>
    <span class="ui-cp-prev" aria-hidden="true"></span>
    <div class="ui-cp-hue"><input type="range" min="0" max="360" value="245" aria-label="hue" /></div>
  </div>
  <div class="ui-cp-f"><label><span>hex</span><input class="ui-cp-hex" maxlength="7" spellcheck="false" /></label><label><span>r</span><input class="ui-cp-n" data-c="0" inputmode="numeric" maxlength="3" /></label><label><span>g</span><input class="ui-cp-n" data-c="1" inputmode="numeric" maxlength="3" /></label><label><span>b</span><input class="ui-cp-n" data-c="2" inputmode="numeric" maxlength="3" /></label></div>
  <div class="ui-cp-sw" role="group" aria-label="swatches"></div>
</div>` },
    { id: 'agent-graph', g: 'ai', n: 'agent graph', i: 'workflow-circle-03', d: 'one planner hands work to three agents, then a reviewer checks it. lines light up as work flows. tap any node to read its live log.', h: `<div class="ui-ag" data-x="ag">
  <div class="ui-ag-top"><b>launch video</b><span class="ui-ag-st">idle</span><button class="ui-btn ui-btn--ghost ui-btn--sm" data-run>${ic('play')}run</button></div>
  <div class="ui-ag-g">
    <svg class="ui-ag-w" aria-hidden="true"></svg>
    <button class="ui-ag-n" data-n="plan" style="--c:#71717a;grid-area:p">${ic('route-01')}<span><b>planner</b><em>waiting</em></span></button>
    <button class="ui-ag-n" data-n="research" style="--c:#8b5cf6;grid-area:a">${ic('search-01')}<span><b>research</b><em>waiting</em></span></button>
    <button class="ui-ag-n" data-n="script" style="--c:#0ea5e9;grid-area:b">${ic('note-edit')}<span><b>script</b><em>waiting</em></span></button>
    <button class="ui-ag-n" data-n="edit" style="--c:#f59e0b;grid-area:c">${ic('video-01')}<span><b>edit</b><em>waiting</em></span></button>
    <button class="ui-ag-n" data-n="review" style="--c:#10b981;grid-area:r">${ic('checkmark-badge-01')}<span><b>review</b><em>waiting</em></span></button>
  </div>
  <div class="ui-ag-log"><p class="ui-ag-lh">planner log</p><ol aria-live="polite"></ol></div>
</div>` },
    { id: 'slide-confirm', g: 'buttons', n: 'slide to confirm', i: 'arrow-right-double', d: 'drag to commit. the label is wiped away as you pass it, the end has a little give, and it snaps home if you let go early. enter or arrow keys work too.', h: `<div class="stack-v" style="align-items:center;gap:14px">
  <div class="ui-sl" data-x="slide2" data-t="slide to publish" data-ok="published"><span class="ui-sl-fill" aria-hidden="true"></span><span class="ui-sl-t" aria-hidden="true"><span>slide to publish</span><i class="ui-sl-ch">${ic('arrow-right-01')}${ic('arrow-right-01')}${ic('arrow-right-01')}</i></span><button class="ui-sl-k" aria-label="slide to publish. press enter to confirm">${ic('arrow-right-01')}</button></div>
  <div class="ui-sl ui-sl--danger" data-x="slide2" data-t="slide to delete" data-ok="deleted"><span class="ui-sl-fill" aria-hidden="true"></span><span class="ui-sl-t" aria-hidden="true"><span>slide to delete</span><i class="ui-sl-ch">${ic('arrow-right-01')}${ic('arrow-right-01')}${ic('arrow-right-01')}</i></span><button class="ui-sl-k" aria-label="slide to delete. press enter to confirm">${ic('delete-02')}</button></div>
</div>` },
    { id: 'confetti', g: 'buttons', n: 'confetti', i: 'gift', d: 'canvas confetti with real physics: gravity, air drag, flutter and three shapes. one burst from the button, or cannons from both corners.', h: `<div class="row-h" style="gap:12px">
  <button class="ui-btn ui-cf-b" data-x="cf" data-mode="burst"><span class="ui-cf-r">${ic('rocket-01')}</span>ship it</button>
  <button class="ui-btn ui-btn--outline" data-x="cf" data-mode="cannons">${ic('gift')}celebrate</button>
</div>` },

    /* ---------- buttons ---------- */
    { id: 'split-button', g: 'buttons', n: 'split button', i: 'arrow-down-01', d: 'one main action with its alternatives a click away. pick another and it becomes the main action, label morphing in.', h: `<div class="ui-split" data-x="split">
  <button class="ui-split-a"><span class="ui-split-l">publish now</span></button><button class="ui-split-t" aria-haspopup="menu" aria-expanded="false" aria-label="more publish options">${ic('arrow-down-01')}</button>
  <div class="ui-split-m" role="menu" hidden>
    <button role="menuitem" data-l="publish now">${ic('sent')}<span><b>publish now</b><em>goes live everywhere</em></span></button>
    <button role="menuitem" data-l="schedule 7:30pm">${ic('clock-01')}<span><b>schedule 7:30pm</b><em>your best time tonight</em></span></button>
    <button role="menuitem" data-l="save draft">${ic('note-edit')}<span><b>save draft</b><em>nothing goes out</em></span></button>
  </div>
</div>` },
    { id: 'download', g: 'buttons', n: 'download', i: 'download-04', d: 'the button fills as the file arrives, then settles on a tick. a round icon version shows the same progress as a ring.', h: `<div class="row-h" style="gap:14px">
  <button class="ui-dl" data-x="dl"><span class="ui-dl-f" aria-hidden="true"></span><span class="ui-dl-l">${ic('download-04')}<span>download video</span></span></button>
  <button class="ui-dlr" data-x="dlr" aria-label="download"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle class="p" cx="20" cy="20" r="17" pathLength="100"/></svg><span class="a">${ic('download-04')}</span><span class="b">${ic('tick-02')}</span></button>
</div>` },
    { id: 'reactions', g: 'buttons', n: 'reactions', i: 'smile', d: 'reaction chips with counts that roll. the picker springs open, each option lifts as you pass it, and yours is outlined.', h: `<div class="ui-rx" data-x="rx">
  <div class="ui-rx-m"><span class="ui-avatar" style="--c:#f97316;width:34px;height:34px;font-size:12px">jo</span><div><p><b>jordan</b> <em>2m</em></p><p>the carousel just passed 2k saves 🎉</p></div></div>
  <div class="ui-rx-row"><button class="ui-rx-c" data-e="🔥" aria-pressed="false"><span>🔥</span><span class="ui-roll">12</span></button><button class="ui-rx-c" data-e="👏" aria-pressed="true"><span>👏</span><span class="ui-roll">4</span></button>
    <span class="ui-rx-add"><button class="ui-rx-open" aria-label="add a reaction" aria-expanded="false">${ic('smile')}<span>+</span></button><span class="ui-rx-pk" role="group" aria-label="reactions" hidden>${['👍', '❤️', '😂', '🔥', '👏', '🚀'].map((e) => `<button data-e="${e}" aria-label="react ${e}">${e}</button>`).join('')}</span></span></div>
</div>` },
    { id: 'toolbar', g: 'buttons', n: 'format toolbar', i: 'text-bold', d: 'toggle buttons that remember their state, an alignment group with a sliding marker, and shortcuts shown in tooltips.', h: `<div class="ui-tb" data-x="tb">
  <div class="ui-tb-bar" role="toolbar" aria-label="formatting">
    <button aria-pressed="true" data-f="b" data-tip="bold · ⌘b">${ic('text-bold')}</button><button aria-pressed="false" data-f="i" data-tip="italic · ⌘i">${ic('text-italic')}</button><button aria-pressed="false" data-f="u" data-tip="underline · ⌘u">${ic('text-underline')}</button><button aria-pressed="false" data-f="s" data-tip="strike">${ic('text-strikethrough')}</button>
    <span class="ui-tb-sep"></span>
    <span class="ui-tb-al" role="radiogroup" aria-label="align"><span class="ui-tb-pill" aria-hidden="true"></span><button role="radio" aria-checked="true" data-a="left" data-tip="left">${ic('text-align-left')}</button><button role="radio" aria-checked="false" data-a="center" data-tip="centre">${ic('text-align-center')}</button><button role="radio" aria-checked="false" data-a="right" data-tip="right">${ic('text-align-right')}</button></span>
  </div>
  <p class="ui-tb-txt b">make the thing people already want, then tell them it exists.</p>
</div>` },

    /* ---------- overlays ---------- */
    { id: 'dynamic-island', g: 'overlays', n: 'dynamic island', i: 'notification-square', d: 'a black pill that morphs to fit what is happening: a timer, an upload, an incoming message. springs between every shape.', h: `<div class="ui-di" data-x="di">
  <div class="ui-di-scr"><div class="ui-di-p" data-s="idle" aria-live="polite"><div class="ui-di-c"></div></div><p class="ui-di-hint">pick a moment below</p></div>
  <div class="row-h"><button class="ui-btn ui-btn--outline ui-btn--sm" data-s="timer">${ic('timer-02')}timer</button><button class="ui-btn ui-btn--outline ui-btn--sm" data-s="up">${ic('cloud-upload')}upload</button><button class="ui-btn ui-btn--outline ui-btn--sm" data-s="msg">${ic('message-01')}message</button></div>
</div>` },
    { id: 'bottom-sheet', g: 'overlays', n: 'bottom sheet', i: 'layout-bottom', d: 'a sheet that follows your finger. it snaps to half or full height, flicks away when you throw it down, and the backdrop dims as it rises.', h: `<div class="ui-bs" data-x="bs">
  <div class="ui-bs-ph"><div class="ui-bs-app"><span class="ui-bs-bar"></span><div class="ui-bs-post"><span></span><b>exam week carousel</b><em>2,104 saves</em></div><button class="ui-btn ui-btn--sm" data-open>${ic('share-08')}share</button></div>
    <div class="ui-bs-dim"></div>
    <div class="ui-bs-s" role="dialog" aria-label="share" aria-modal="false" hidden><span class="ui-bs-hd" aria-hidden="true"></span><p class="ui-bs-t">share to</p>
      <div class="ui-bs-tg">${[['tiktok', '#000'], ['instagram', '#e1306c'], ['youtube', '#ff0000'], ['linkedin-01', '#0a66c2'], ['new-twitter', '#111']].map(([i, c]) => `<button style="--c:${c}">${ic(i)}<span>${i.split('-')[0].replace('new', 'x')}</span></button>`).join('')}</div>
      <div class="ui-bs-o"><button>${ic('link-01')}copy link</button><button>${ic('download-04')}save video</button><button>${ic('qr-code')}show qr code</button><button>${ic('flag-02')}report a problem</button></div></div>
  </div>
</div>` },
    { id: 'context-menu', g: 'overlays', n: 'context menu', i: 'mouse-right-click-01', d: 'right-click, long-press or press the menu key. it opens at the pointer, stays on screen, and has a submenu that waits for you.', h: `<div class="ui-cx" data-x="cx" tabindex="0" aria-label="right-click area, press shift f10 for the menu">
  <div class="ui-cx-file">${ic('video-01')}<span><b>launch-video.mp4</b><em>18.4 mb · edited 2m ago</em></span></div>
  <p class="ui-cx-hint">${ic('mouse-right-click-01')}right-click anywhere here</p>
  <div class="ui-cx-m" role="menu" hidden>
    <button role="menuitem">${ic('view')}open<kbd>↵</kbd></button>
    <button role="menuitem">${ic('pencil-edit-02')}rename<kbd>⌘r</kbd></button>
    <button role="menuitem">${ic('copy-01')}duplicate<kbd>⌘d</kbd></button>
    <div class="ui-cx-sub"><button role="menuitem" aria-haspopup="menu" aria-expanded="false">${ic('folder-01')}move to<i class="hgi hgi-stroke hgi-arrow-right-01 ui-cx-arr" aria-hidden="true"></i></button><div class="ui-cx-m ui-cx-m2" role="menu" hidden><button role="menuitem">${ic('folder-01')}drafts</button><button role="menuitem">${ic('folder-01')}scheduled</button><button role="menuitem">${ic('folder-01')}archive</button></div></div>
    <hr />
    <button role="menuitem" class="danger">${ic('delete-02')}delete<kbd>⌫</kbd></button>
  </div>
</div>` },

    /* ---------- navigation ---------- */
    { id: 'tab-bar', g: 'navigation', n: 'mobile tab bar', i: 'smart-phone-01', d: 'a phone tab bar where the active tab fills its icon, grows a label and bounces once. the create button sits proud of the bar.', h: `<div class="ui-tbar" data-x="tbar"><div class="ui-tbar-scr"><p class="ui-tbar-v">home</p></div>
  <nav class="ui-tbar-n" aria-label="app"><span class="ui-tbar-pill" aria-hidden="true"></span>
    ${[['home-01', 'home'], ['search-01', 'search'], ['add-01', 'create'], ['inbox', 'inbox'], ['user-circle', 'profile']].map(([i, l], k) => `<button class="${k === 2 ? 'mid' : ''}" ${k === 0 ? 'aria-current="page"' : ''} aria-label="${l}">${ic(i)}<span>${l}</span></button>`).join('')}
  </nav></div>` },
    { id: 'sidebar', g: 'navigation', n: 'collapsible sidebar', i: 'sidebar-left', d: 'an app sidebar that folds to icons. labels fade before the width moves, tooltips appear only when folded, and the active marker slides.', h: `<div class="ui-sb" data-x="sb">
  <aside class="ui-sb-a"><div class="ui-sb-ws"><span class="ui-sb-logo">p</span><span class="ui-sb-l"><b>postrush</b><em>pro plan</em></span></div>
    <nav class="ui-sb-n"><span class="ui-sb-mk" aria-hidden="true"></span>${[['home-01', 'overview'], ['calendar-03', 'calendar'], ['ai-chat-02', 'agents'], ['chart-increase', 'analytics'], ['paint-board', 'brand kit'], ['settings-02', 'settings']].map(([i, l], k) => `<button ${k === 0 ? 'aria-current="page"' : ''} data-tip="${l}">${ic(i)}<span class="ui-sb-l">${l}</span>${k === 2 ? '<em class="ui-sb-b">3</em>' : ''}</button>`).join('')}</nav>
    <button class="ui-sb-t" aria-label="collapse sidebar" aria-expanded="true">${ic('sidebar-left')}<span class="ui-sb-l">collapse</span></button></aside>
  <main class="ui-sb-m"><p class="ui-sb-h">overview</p><span></span><span></span><span class="s"></span></main>
</div>` },
    { id: 'toc', g: 'navigation', n: 'table of contents', i: 'left-to-right-list-bullet', d: 'a contents list that follows your reading. the marker glides to the section in view and the line fills as you go.', h: `<div class="ui-toc" data-x="toc">
  <nav class="ui-toc-n" aria-label="on this page"><span class="ui-toc-line"><i></i></span><span class="ui-toc-mk" aria-hidden="true"></span></nav>
  <article class="ui-toc-a" tabindex="0">${[['why short videos', 'people decide in about a second whether to keep watching. the first frame has to be the hook, not a logo.'], ['the hook', 'say the problem in their words. your exam is in 6 hours lands harder than study tips for students.'], ['the middle', 'one idea, shown not told. if it needs a second idea, it needs a second video.'], ['the ending', 'end on the result, not a call to action. people follow accounts that keep paying off.'], ['what to measure', 'saves, then shares, then watch time. likes are the least useful number on the screen.']].map(([t, p], k) => `<section id="toc-${k}"><h4>${t}</h4><p>${p}</p><p>${p}</p></section>`).join('')}</article>
</div>` },
  ];
  items.forEach(put);

  /* ---------- behaviours ---------- */
  function wire(s, toast) {
    /* switch settings */
    $$('[data-x="set"]', s).forEach((w) => {
      $$('.ui-set-row', w).forEach((row) => {
        const b = $('.ui-sw', row);
        const flip = () => { if (b.disabled) { row.classList.remove('nope'); void row.offsetWidth; row.classList.add('nope'); return; } b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); };
        b.addEventListener('click', (e) => { e.stopPropagation(); flip(); });
        row.addEventListener('click', flip);
      });
    });

    /* file explorer */
    $$('[data-x="fx"]', s).forEach((w) => {
      const T = ['postrush', [['app', [['page.tsx', 'M'], ['layout.tsx'], ['agents', [['research.ts', 'M'], ['script.ts', 'A'], ['publish.ts']]], ['globals.css']]], ['lib', [['tiktok.ts'], ['schedule.ts', 'M']]], ['public', [['logo.svg'], ['og.png', 'A']]], ['package.json'], ['readme.md']]];
      const TY = { tsx: ['tsx', '#3b82f6'], ts: ['ts', '#2563eb'], css: ['css', '#a855f7'], svg: ['svg', '#f59e0b'], png: ['img', '#10b981'], json: ['{}', '#ca8a04'], md: ['md', '#71717a'] };
      const tree = $('.ui-fx-t', w), q = $('input', w), path = $('.ui-fx-p', w);
      const node = ([name, kids, st], depth, trail) => {
        const p = trail ? trail + ' / ' + name : name;
        if (Array.isArray(kids)) return `<div class="ui-fx-d" role="treeitem" aria-expanded="${depth < 2}" data-p="${p}" data-name="${name}"><div class="ui-fx-r" style="--d:${depth}" tabindex="-1">${ic('arrow-right-01')}<span class="ui-fx-fo">${ic('folder-01')}${ic('folder-open')}</span><span class="ui-fx-nm">${name}</span></div><div class="ui-fx-k" role="group"><div>${kids.map((k) => node(k, depth + 1, p)).join('')}</div></div></div>`;
        const ext = name.split('.').pop(), [lb, c] = TY[ext] || ['·', '#71717a'];
        return `<div class="ui-fx-f" role="treeitem" data-p="${p}" data-name="${name}"><div class="ui-fx-r" style="--d:${depth}" tabindex="-1"><span class="ui-fx-ty" style="--c:${c}">${lb}</span><span class="ui-fx-nm">${name}</span>${kids ? `<em class="ui-fx-g ${kids}">${kids}</em>` : ''}</div></div>`;
      };
      tree.innerHTML = node(T, 0, '');
      const rows = () => $$('.ui-fx-r', tree).filter((r) => r.offsetParent && !r.closest('.ui-fx-d[aria-expanded="false"] .ui-fx-k'));
      const select = (r, f = true) => { $$('.ui-fx-r', tree).forEach((x) => { x.tabIndex = -1; x.classList.remove('on'); x.parentElement.removeAttribute('aria-selected'); }); r.tabIndex = 0; r.classList.add('on'); r.parentElement.setAttribute('aria-selected', 'true'); if (f) r.focus({ preventScroll: true }); path.innerHTML = r.parentElement.dataset.p.split(' / ').map((x, k, a) => k === a.length - 1 ? `<b>${x}</b>` : `<span>${x}</span>`).join(ic('arrow-right-01')); };
      const toggle = (d, o) => d.setAttribute('aria-expanded', o ?? d.getAttribute('aria-expanded') !== 'true');
      tree.addEventListener('click', (e) => { const r = e.target.closest('.ui-fx-r'); if (!r) return; const d = r.parentElement; if (d.classList.contains('ui-fx-d')) toggle(d); select(r); });
      tree.addEventListener('keydown', (e) => { const r = e.target.closest('.ui-fx-r'); if (!r) return; const list = rows(), i = list.indexOf(r), d = r.parentElement;
        if (e.key === 'ArrowDown' && list[i + 1]) { e.preventDefault(); select(list[i + 1]); } else if (e.key === 'ArrowUp' && list[i - 1]) { e.preventDefault(); select(list[i - 1]); }
        else if (e.key === 'ArrowRight' && d.getAttribute('aria-expanded') === 'false') { e.preventDefault(); toggle(d, true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); if (d.getAttribute('aria-expanded') === 'true') toggle(d, false); else { const up = d.parentElement.closest('.ui-fx-d'); if (up) select($('.ui-fx-r', up)); } }
        else if (e.key === 'Enter') r.click(); });
      q.addEventListener('input', () => { const v = q.value.trim().toLowerCase();
        $$('.ui-fx-f, .ui-fx-d', tree).forEach((n) => { n.classList.remove('miss'); const nm = $('.ui-fx-nm', n); nm.innerHTML = n.dataset.name; });
        if (!v) return;
        $$('.ui-fx-f', tree).forEach((f) => { const hit = f.dataset.name.includes(v); f.classList.toggle('miss', !hit); if (hit) { const nm = $('.ui-fx-nm', f), k = f.dataset.name.indexOf(v); nm.innerHTML = `${f.dataset.name.slice(0, k)}<mark>${f.dataset.name.slice(k, k + v.length)}</mark>${f.dataset.name.slice(k + v.length)}`; let p = f.parentElement.closest('.ui-fx-d'); while (p) { toggle(p, true); p = p.parentElement.closest('.ui-fx-d'); } } });
        $$('.ui-fx-d', tree).reverse().forEach((d) => { if (d === tree.firstElementChild) return; d.classList.toggle('miss', !$$('.ui-fx-f:not(.miss)', d).length); }); });
      select($('.ui-fx-r', tree), false);
    });

    /* expanding card */
    $$('[data-x="mc"]', s).forEach((w) => {
      let open = null;
      const close = () => { if (!open) return; const { ov, card } = open; open = null; const a = w.getBoundingClientRect(), c = card.getBoundingClientRect();
        $('.ui-mc-body', ov).style.opacity = 0;
        ov.animate([{ transform: 'none', borderRadius: '20px' }, { transform: `translate(${c.left - a.left}px, ${c.top - a.top}px) scale(${c.width / a.width}, ${c.height / a.height})`, borderRadius: '16px' }], { duration: reduce ? 1 : 420, easing: 'cubic-bezier(.3,1,.4,1)' }).onfinish = () => { ov.remove(); card.style.visibility = ''; card.focus(); }; };
      w.addEventListener('click', (e) => { const card = e.target.closest('.ui-mc-c'); if (card && !open) {
        const a = w.getBoundingClientRect(), c = card.getBoundingClientRect(), ov = document.createElement('div'); ov.className = 'ui-mc-o'; ov.style.cssText = card.getAttribute('style'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', $('b', card).textContent);
        ov.innerHTML = `<span class="ui-mc-art" aria-hidden="true"></span><div class="ui-mc-head">${$('.ui-mc-tx', card).outerHTML}<button class="ui-mc-x" aria-label="close">${ic('cancel-01')}</button></div><div class="ui-mc-body">${$('template', card).innerHTML}</div>`;
        w.appendChild(ov); card.style.visibility = 'hidden'; open = { ov, card };
        ov.animate([{ transform: `translate(${c.left - a.left}px, ${c.top - a.top}px) scale(${c.width / a.width}, ${c.height / a.height})`, borderRadius: '16px' }, { transform: 'none', borderRadius: '20px' }], { duration: reduce ? 1 : 520, easing: 'cubic-bezier(.2,1.2,.3,1)' });
        later(ov, () => ov.classList.add('in'), 160); $('.ui-mc-x', ov).addEventListener('click', (ev) => { ev.stopPropagation(); close(); }); $('.ui-mc-x', ov).focus({ preventScroll: true }); } });
      w.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    });

    /* inbox */
    $$('[data-x="ib"]', s).forEach((w) => {
      const b = $('.ui-ib-b', w), p = $('.ui-ib-p', w), list = $('.ui-ib-l', w), n = $('.ui-roll', b), tabs = $$('[role="tab"]', w), pill = $('.ui-ib-pill', w);
      const POOL = [{ f: 'ai', who: 'postrush', av: ['p', '#0b0b0f'], t: '<b>3 drafts</b> are ready for tomorrow', act: true, day: 'today' }, { f: 'me', who: 'maya', av: ['mk', '#6366f1'], t: '<b>maya</b> mentioned you: "can we use the 2am hook?"', day: 'today' }, { f: 'all', who: 'jordan', av: ['jo', '#f97316'], t: '<b>jordan</b> shared the october report', day: 'today' }, { f: 'ai', who: 'postrush', av: ['p', '#0b0b0f'], t: 'tiktok post hit <b>2,104 saves</b>, your best this month', day: 'earlier' }, { f: 'me', who: 'priya', av: ['pr', '#10b981'], t: '<b>priya</b> replied in brand kit', day: 'earlier' }];
      let items = POOL.slice(0, 4).map((x, k) => ({ ...x, id: k, un: k < 4 && k !== 2 })), filt = 'all', next = 4;
      const tmpl = (x) => `<div class="ui-ib-i${x.un ? ' un' : ''}" data-id="${x.id}"><span class="ui-avatar" style="--c:${x.av[1]};width:34px;height:34px;font-size:12px">${x.av[0]}</span><div class="ui-ib-tx"><p>${x.t}</p><em>${x.day === 'today' ? 'just now' : 'yesterday'}</em>${x.act ? '<div class="ui-ib-act"><button class="ui-btn ui-btn--sm" data-ok>review</button><button class="ui-btn ui-btn--ghost ui-btn--sm" data-skip>later</button></div>' : ''}</div><span class="ui-ib-hov"><button aria-label="mark read" data-mr>${ic('tick-02')}</button><button aria-label="archive" data-ar>${ic('archive-02')}</button></span></div>`;
      const draw = () => {
        const vis = items.filter((x) => filt === 'all' || x.f === filt), un = items.filter((x) => x.un).length;
        roll(n, un); b.classList.toggle('zero', !un);
        tabs.forEach((t) => { const f = t.dataset.f; $('em', t).textContent = items.filter((x) => x.un && (f === 'all' || x.f === f)).length || ''; });
        if (!vis.length) { list.innerHTML = `<div class="ui-ib-e"><svg viewBox="0 0 80 60" aria-hidden="true"><rect x="14" y="14" width="52" height="34" rx="8"/><path d="M14 30h16l4 6h12l4-6h16"/></svg><b>you're all caught up</b><span>new things land here first</span></div>`; return; }
        list.innerHTML = ['today', 'earlier'].map((d) => { const g = vis.filter((x) => x.day === d); return g.length ? `<p class="ui-ib-g">${d}</p>${g.map(tmpl).join('')}` : ''; }).join('');
      };
      const sel = (t) => { tabs.forEach((x) => x.setAttribute('aria-selected', x === t)); pill.style.width = t.offsetWidth + 'px'; pill.style.transform = `translateX(${t.offsetLeft}px)`; filt = t.dataset.f; draw(); };
      tabs.forEach((t) => t.addEventListener('click', () => sel(t)));
      const set = (o) => { p.hidden = !o; b.setAttribute('aria-expanded', o); if (o) requestAnimationFrame(() => sel(tabs.find((t) => t.getAttribute('aria-selected') === 'true'))); };
      b.addEventListener('click', (e) => { e.stopPropagation(); set(p.hidden); });
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
      w.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !p.hidden) { set(false); b.focus(); } });
      list.addEventListener('click', (e) => { const row = e.target.closest('.ui-ib-i'); if (!row) return; const x = items.find((i) => i.id === +row.dataset.id);
        if (e.target.closest('[data-ar]')) { row.classList.add('out'); later(row, () => { items = items.filter((i) => i !== x); draw(); }, 260); return; }
        if (e.target.closest('[data-ok]')) toast('opening drafts', '3 drafts for tomorrow'); x.un = false; draw(); });
      $('[data-read]', w).addEventListener('click', () => { items.forEach((x) => { x.un = false; }); draw(); });
      $('[data-new]', w).addEventListener('click', () => { const src = POOL[next++ % POOL.length]; items.unshift({ ...src, id: next * 10, un: true, day: 'today' }); draw(); b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); });
      draw();
    });

    /* colour picker */
    $$('[data-x="cp"]', s).forEach((w) => {
      const sv = $('.ui-cp-sv', w), k = $('.ui-cp-k', w), hue = $('.ui-cp-hue input', w), hex = $('.ui-cp-hex', w), nums = $$('.ui-cp-n', w), prev = $('.ui-cp-prev', w), sw = $('.ui-cp-sw', w), eye = $('.ui-cp-eye', w);
      let H = 245, S = .62, V = .95;
      const hsv2rgb = (h, s2, v) => { const f = (n) => { const kk = (n + h / 60) % 6; return Math.round((v - v * s2 * Math.max(0, Math.min(kk, 4 - kk, 1))) * 255); }; return [f(5), f(3), f(1)]; };
      const rgb2hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx]; };
      const toHex = (rgb) => '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('');
      const paint = (skip) => { const rgb = hsv2rgb(H, S, V), hx = toHex(rgb); w.style.setProperty('--h', H); w.style.setProperty('--col', hx); k.style.left = S * 100 + '%'; k.style.top = (1 - V) * 100 + '%'; hue.value = H;
        if (skip !== 'hex') hex.value = hx; if (skip !== 'n') nums.forEach((x, i) => { x.value = rgb[i]; }); sv.setAttribute('aria-valuetext', `${hx}, saturation ${Math.round(S * 100)}%, brightness ${Math.round(V * 100)}%`); };
      const fromRgb = (rgb) => { [H, S, V] = rgb2hsv(...rgb); };
      const drag = (e) => { const r = sv.getBoundingClientRect(); S = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); V = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); paint(); };
      sv.addEventListener('pointerdown', (e) => { sv.setPointerCapture(e.pointerId); w.classList.add('drag'); drag(e); const mv = (ev) => drag(ev), up = () => { w.classList.remove('drag'); sv.removeEventListener('pointermove', mv); sv.removeEventListener('pointerup', up); }; sv.addEventListener('pointermove', mv); sv.addEventListener('pointerup', up); });
      sv.addEventListener('keydown', (e) => { const st = e.shiftKey ? .1 : .02, d = { ArrowRight: [st, 0], ArrowLeft: [-st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[e.key]; if (!d) return; e.preventDefault(); S = Math.max(0, Math.min(1, S + d[0])); V = Math.max(0, Math.min(1, V + d[1])); paint(); });
      hue.addEventListener('input', () => { H = +hue.value; paint(); });
      hex.addEventListener('input', () => { const v = hex.value.replace(/[^#0-9a-f]/gi, ''); const m = v.replace('#', ''); hex.classList.toggle('bad', !/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(m)); if (/^[0-9a-f]{6}$/i.test(m)) { fromRgb([0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16))); paint('hex'); } });
      nums.forEach((x) => x.addEventListener('input', () => { x.value = x.value.replace(/\D/g, ''); const rgb = nums.map((y) => Math.min(255, +y.value || 0)); fromRgb(rgb); paint('n'); }));
      const SW = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#18181b', '#f4f4f5'];
      const drawSw = (list) => { sw.innerHTML = list.map((c) => `<button style="--c:${c}" aria-label="${c}"></button>`).join('') + `<button class="ui-cp-add" aria-label="save current colour">${ic('add-01')}</button>`; };
      let saved = SW.slice(); drawSw(saved);
      sw.addEventListener('click', (e) => { const btn = e.target.closest('button'); if (!btn) return; if (btn.classList.contains('ui-cp-add')) { const c = hex.value; saved = [c, ...saved.filter((x) => x !== c)].slice(0, 9); drawSw(saved); sw.firstElementChild.classList.add('in'); return; } const m = btn.getAttribute('aria-label').slice(1); fromRgb([0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16))); paint(); });
      if ('EyeDropper' in window) eye.addEventListener('click', async () => { try { const r = await new window.EyeDropper().open(); const m = r.sRGBHex.replace('#', ''); fromRgb([0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16))); paint(); } catch {} }); else eye.hidden = true;
      paint();
    });

    /* agent graph */
    $$('[data-x="ag"]', s).forEach((w) => {
      const g = $('.ui-ag-g', w), svg = $('.ui-ag-w', w), st = $('.ui-ag-st', w), log = $('.ui-ag-log ol', w), lh = $('.ui-ag-lh', w);
      const N = Object.fromEntries($$('.ui-ag-n', w).map((n) => [n.dataset.n, n]));
      const E = [['plan', 'research'], ['plan', 'script'], ['plan', 'edit'], ['research', 'review'], ['script', 'review'], ['edit', 'review']];
      const LOGS = { plan: ['read the brief: launch video for studymax', 'split into research, script and edit', 'handed off to 3 agents'], research: ['scanned 40 competitor videos', 'top hooks open on a problem, not a logo', 'sent 5 hooks to script'], script: ['drafted 3 versions at 20s', 'kept the one that names the exam', 'matched your voice: lowercase, calm'], edit: ['cut b-roll to the beat', 'burned in captions, 2 lines max', 'exported 9:16 at 1080p'], review: ['checked claims against sources', 'flagged 0 problems', 'ready in your drafts'] };
      const logs = Object.fromEntries(Object.keys(N).map((k) => [k, []])); let watch = 'plan', running = false;
      const lay = () => { const gr = g.getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${gr.width} ${gr.height}`); svg.innerHTML = E.map(([a, b]) => { const ra = N[a].getBoundingClientRect(), rb = N[b].getBoundingClientRect(); const x1 = ra.left + ra.width / 2 - gr.left, y1 = ra.bottom - gr.top, x2 = rb.left + rb.width / 2 - gr.left, y2 = rb.top - gr.top, my = (y1 + y2) / 2; const d = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`; return `<path class="bg" d="${d}"/><path class="fl" data-e="${a}-${b}" d="${d}"/>`; }).join(''); };
      const showLog = () => { lh.textContent = `${watch} log`; log.innerHTML = logs[watch].map((l) => `<li>${l}</li>`).join('') || '<li class="w">waiting to start</li>'; $$('.ui-ag-n', w).forEach((n) => n.classList.toggle('watch', n.dataset.n === watch)); };
      const setN = (k, state, sub) => { N[k].dataset.s = state; $('em', N[k]).textContent = sub; };
      const edge = (a, b, on) => { const p = $(`[data-e="${a}-${b}"]`, svg); if (p) p.classList.toggle('on', on); };
      const runNode = (k, ms, done) => { setN(k, 'run', 'working'); let i = 0; const step = ms / LOGS[k].length; const t = alive(w, () => { logs[k].push(LOGS[k][i++]); if (watch === k) showLog(); if (i >= LOGS[k].length) { clearInterval(t); setN(k, 'ok', 'done'); done(); } }, step); };
      const run = () => { if (running) return; running = true; Object.keys(logs).forEach((k) => { logs[k] = []; setN(k, '', 'waiting'); }); $$('.fl', svg).forEach((p) => p.classList.remove('on')); st.textContent = 'running'; w.classList.add('live'); w.classList.remove('done'); watch = 'plan'; showLog();
        runNode('plan', 1400, () => { const kids = ['research', 'script', 'edit']; let left = 3; kids.forEach((k, j) => { edge('plan', k, true); later(w, () => runNode(k, 2000 + j * 700, () => { edge('plan', k, false); edge(k, 'review', true); if (--left === 0) later(w, () => runNode('review', 1300, () => { E.forEach(([a, b]) => edge(a, b, false)); st.textContent = 'done in 6.1s'; running = false; w.classList.remove('live'); w.classList.add('done'); toast('video ready', 'it is in your drafts'); }), 300); }), 200); }); });
      };
      $$('.ui-ag-n', w).forEach((n) => n.addEventListener('click', () => { watch = n.dataset.n; showLog(); }));
      $('[data-run]', w).addEventListener('click', run);
      requestAnimationFrame(() => { lay(); showLog(); later(w, run, 500); });
      const ro = new ResizeObserver(() => { if (w.isConnected) lay(); }); ro.observe(g);
    });

    /* slide to confirm, v2 */
    $$('[data-x="slide2"]', s).forEach((w) => {
      const k = $('.ui-sl-k', w), txt = $('.ui-sl-t span', w), icon = k.innerHTML; let x = 0, max = 0, x0 = 0, drag = false, done = false;
      const m = () => (max = w.clientWidth - k.offsetWidth - 8);
      const set = (v, anim) => { const over = v > max ? max + (v - max) * .18 : v; x = Math.max(0, over); w.classList.toggle('anim', !!anim); w.style.setProperty('--x', x + 'px'); w.style.setProperty('--f', Math.min(1, max ? x / max : 0)); };
      const finish = () => { done = true; w.classList.add('ok'); set(max, true); txt.textContent = w.dataset.ok; k.innerHTML = '<i class="hgi hgi-stroke hgi-tick-02" aria-hidden="true"></i>'; try { navigator.vibrate && navigator.vibrate(18); } catch {} toast(w.dataset.ok, w.dataset.ok === 'deleted' ? 'moved to trash for 30 days' : 'going out at 7:30pm');
        later(w, () => { done = false; w.classList.remove('ok'); txt.textContent = w.dataset.t; k.innerHTML = icon; set(0, true); }, 2400); };
      k.addEventListener('pointerdown', (e) => { if (done) return; drag = true; m(); x0 = e.clientX - x; k.setPointerCapture(e.pointerId); w.classList.add('drag'); });
      k.addEventListener('pointermove', (e) => { if (drag) set(e.clientX - x0); });
      const up = () => { if (!drag) return; drag = false; w.classList.remove('drag'); if (x >= max * .86) finish(); else set(0, true); };
      k.addEventListener('pointerup', up); k.addEventListener('pointercancel', up);
      k.addEventListener('keydown', (e) => { if (done) return; m(); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); } else if (e.key === 'ArrowRight') { e.preventDefault(); set(x + max / 6, true); if (x >= max) finish(); } else if (e.key === 'ArrowLeft') { e.preventDefault(); set(x - max / 6, true); } });
    });

    /* confetti, v2: canvas physics */
    $$('[data-x="cf"]', s).forEach((b) => b.addEventListener('click', () => {
      b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
      if (reduce) return toast('shipped', 'nice one');
      const host = b.closest('.lib-preview') || document.body, hr = host.getBoundingClientRect(), br = b.getBoundingClientRect();
      let cv = $('canvas.ui-cf-c', host); if (!cv) { cv = document.createElement('canvas'); cv.className = 'ui-cf-c'; host.appendChild(cv); }
      const dpr = Math.min(2, devicePixelRatio || 1); cv.width = hr.width * dpr; cv.height = hr.height * dpr; cv.style.width = hr.width + 'px'; cv.style.height = hr.height + 'px'; cv.style.top = host.scrollTop + 'px';
      const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const COL = ['#f43f5e', '#f59e0b', '#fde047', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
      const P = cv._p || (cv._p = []);
      const spawn = (x, y, ang, spread, n, power) => { for (let i = 0; i < n; i++) { const a = ang + (Math.random() - .5) * spread, v = power * (.55 + Math.random() * .65); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * Math.PI, vr: (Math.random() - .5) * .35, w: 6 + Math.random() * 5, h: 8 + Math.random() * 7, c: COL[i % COL.length], t: Math.random() * 10, sh: i % 5 === 0 ? 'c' : i % 4 === 0 ? 'rib' : 'r', life: 0 }); } };
      if (b.dataset.mode === 'cannons') { spawn(0, hr.height, -Math.PI / 3.2, .5, 80, 17); spawn(hr.width, hr.height, -Math.PI + Math.PI / 3.2, .5, 80, 17); }
      else spawn(br.left - hr.left + br.width / 2, br.top - hr.top + br.height / 2, -Math.PI / 2, 1.5, 130, 13);
      if (cv._run) return; cv._run = true;
      const tick = () => { ctx.clearRect(0, 0, hr.width, hr.height);
        for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.life++; p.vx *= .985; p.vy = p.vy * .985 + .32; p.x += p.vx + Math.sin(p.t) * .6; p.y += p.vy; p.r += p.vr; p.t += .12;
          const flip = Math.cos(p.t * 1.6); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, flip); ctx.globalAlpha = Math.max(0, 1 - Math.max(0, p.life - 110) / 50); ctx.fillStyle = p.c;
          if (p.sh === 'c') { ctx.beginPath(); ctx.arc(0, 0, p.w / 2.2, 0, 7); ctx.fill(); } else if (p.sh === 'rib') { ctx.beginPath(); ctx.moveTo(-p.w, 0); for (let k = 0; k <= 4; k++) ctx.lineTo(-p.w + k * p.w / 2, Math.sin(k + p.t) * 3); ctx.lineWidth = 3; ctx.strokeStyle = p.c; ctx.stroke(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore(); if (p.life > 160 || p.y > hr.height + 40) P.splice(i, 1); }
        if (P.length && cv.isConnected) requestAnimationFrame(tick); else { cv._run = false; ctx.clearRect(0, 0, hr.width, hr.height); } };
      tick();
    }));

    /* split button */
    $$('[data-x="split"]', s).forEach((w) => {
      const a = $('.ui-split-a', w), t = $('.ui-split-t', w), m = $('.ui-split-m', w), lab = $('.ui-split-l', w), its = $$('[role="menuitem"]', m);
      const set = (o) => { m.hidden = !o; t.setAttribute('aria-expanded', o); w.classList.toggle('open', o); if (o) its[0].focus(); };
      t.addEventListener('click', (e) => { e.stopPropagation(); set(m.hidden); });
      its.forEach((it, k) => { it.addEventListener('click', () => { lab.classList.add('out'); later(lab, () => { lab.textContent = it.dataset.l; lab.classList.remove('out'); lab.classList.add('in'); later(lab, () => lab.classList.remove('in'), 300); }, 140); set(false); a.focus(); });
        it.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); its[(k + d + its.length) % its.length].focus(); } if (e.key === 'Escape') { set(false); t.focus(); } }); });
      a.addEventListener('click', () => toast(lab.textContent, 'done'));
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
    });

    /* download */
    $$('[data-x="dl"]', s).forEach((b) => b.addEventListener('click', () => { if (b.dataset.st) return; b.dataset.st = 'run'; const l = $('.ui-dl-l span', b); let p = 0;
      const t = alive(b, () => { p = Math.min(100, p + 3 + Math.random() * 9); b.style.setProperty('--p', p / 100); l.textContent = `${Math.round(p)}% · ${(p * .184).toFixed(1)} of 18.4 mb`; if (p >= 100) { clearInterval(t); b.dataset.st = 'ok'; l.textContent = 'saved to downloads'; $('.ui-dl-l i', b).className = 'hgi hgi-stroke hgi-tick-02'; later(b, () => { delete b.dataset.st; b.style.setProperty('--p', 0); l.textContent = 'download video'; $('.ui-dl-l i', b).className = 'hgi hgi-stroke hgi-download-04'; }, 2200); } }, 110); }));
    $$('[data-x="dlr"]', s).forEach((b) => b.addEventListener('click', () => { if (b.dataset.st) return; b.dataset.st = 'run'; let p = 0;
      const t = alive(b, () => { p = Math.min(100, p + 4 + Math.random() * 8); b.style.setProperty('--p', p); if (p >= 100) { clearInterval(t); b.dataset.st = 'ok'; b.setAttribute('aria-label', 'downloaded'); later(b, () => { delete b.dataset.st; b.style.setProperty('--p', 0); b.setAttribute('aria-label', 'download'); }, 2000); } }, 110); }));

    /* reactions */
    $$('[data-x="rx"]', s).forEach((w) => {
      const row = $('.ui-rx-row', w), open = $('.ui-rx-open', w), pk = $('.ui-rx-pk', w);
      $$('.ui-rx-c .ui-roll', w).forEach((r) => roll(r, r.textContent));
      const bump = (e) => { let c = $$('.ui-rx-c', row).find((x) => x.dataset.e === e);
        if (!c) { c = document.createElement('button'); c.className = 'ui-rx-c in'; c.dataset.e = e; c.setAttribute('aria-pressed', 'false'); c.innerHTML = `<span>${e}</span><span class="ui-roll"></span>`; row.insertBefore(c, $('.ui-rx-add', row)); roll($('.ui-roll', c), '0'); }
        const r = $('.ui-roll', c), on = c.getAttribute('aria-pressed') === 'true', v = +r.getAttribute('aria-label') + (on ? -1 : 1);
        c.setAttribute('aria-pressed', !on); roll(r, String(v)); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); if (v === 0) { c.classList.add('out'); later(c, () => c.remove(), 200); } };
      row.addEventListener('click', (e) => { const c = e.target.closest('.ui-rx-c'); if (c) bump(c.dataset.e); });
      const set = (o) => { pk.hidden = !o; open.setAttribute('aria-expanded', o); };
      open.addEventListener('click', (e) => { e.stopPropagation(); set(pk.hidden); });
      pk.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { bump(b.dataset.e); set(false); } });
      document.addEventListener('click', (e) => { if (w.isConnected && !w.contains(e.target)) set(false); });
    });

    /* format toolbar */
    $$('[data-x="tb"]', s).forEach((w) => {
      const txt = $('.ui-tb-txt', w), al = $('.ui-tb-al', w), pill = $('.ui-tb-pill', w), rs = $$('[role="radio"]', al);
      $$('[data-f]', w).forEach((b) => b.addEventListener('click', () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); txt.classList.toggle(b.dataset.f, on); }));
      const pick = (r) => { rs.forEach((x) => x.setAttribute('aria-checked', x === r)); pill.style.transform = `translateX(${r.offsetLeft}px)`; pill.style.width = r.offsetWidth + 'px'; txt.style.textAlign = r.dataset.a; };
      rs.forEach((r) => r.addEventListener('click', () => pick(r)));
      w.addEventListener('keydown', (e) => { if (!(e.metaKey || e.ctrlKey)) return; const k = { b: 'b', i: 'i', u: 'u' }[e.key.toLowerCase()]; if (k) { e.preventDefault(); $(`[data-f="${k}"]`, w).click(); } });
      requestAnimationFrame(() => pick(rs[0]));
    });

    /* dynamic island */
    $$('[data-x="di"]', s).forEach((w) => {
      const p = $('.ui-di-p', w), c = $('.ui-di-c', w); let t0 = 0, iv = 0, back = 0;
      const C = {
        timer: () => `<span class="ui-di-ic" style="color:#ff9f0a">${ic('timer-02')}</span><span class="ui-di-wave">${'<i></i>'.repeat(5)}</span><b class="ui-di-tm" style="color:#ff9f0a">0:00</b>`,
        up: () => `<span class="ui-di-ring"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle class="p" cx="12" cy="12" r="9" pathLength="100"/></svg></span><span class="ui-di-tx"><b>uploading 3 videos</b><em class="ui-di-pc">0%</em></span>`,
        msg: () => `<span class="ui-avatar" style="--c:#6366f1;width:40px;height:40px;font-size:13px">mk</span><span class="ui-di-tx"><b>maya</b><em>can we use the 2am hook for tomorrow?</em></span><span class="ui-di-btns"><button>reply</button></span>`,
      };
      const go = (st) => { clearInterval(iv); clearTimeout(back); p.dataset.s = st; c.classList.remove('in'); void c.offsetWidth; c.innerHTML = st === 'idle' ? '' : C[st](); c.classList.add('in'); t0 = Date.now();
        if (st === 'timer') iv = alive(w, () => { const e = Math.floor((Date.now() - t0) / 1000) + 754; const tm = $('.ui-di-tm', c); if (tm) tm.textContent = `${Math.floor(e / 60)}:${String(e % 60).padStart(2, '0')}`; }, 500);
        if (st === 'up') { let pc = 0; iv = alive(w, () => { pc = Math.min(100, pc + 4); const r = $('.p', c); if (r) r.style.strokeDasharray = `${pc} 100`; const t = $('.ui-di-pc', c); if (t) t.textContent = pc < 100 ? `${pc}% · ${Math.ceil((100 - pc) / 12)}s left` : 'done'; if (pc >= 100) { clearInterval(iv); back = setTimeout(() => w.isConnected && go('idle'), 1400); } }, 120); }
        if (st === 'msg') back = setTimeout(() => w.isConnected && go('idle'), 4200);
      };
      $$('[data-s]', w).forEach((b) => { if (b.tagName === 'BUTTON') b.addEventListener('click', () => go(p.dataset.s === b.dataset.s ? 'idle' : b.dataset.s)); });
      p.addEventListener('click', () => { if (p.dataset.s !== 'idle') go('idle'); });
    });

    /* bottom sheet */
    $$('[data-x="bs"]', s).forEach((w) => {
      const sh = $('.ui-bs-s', w), dim = $('.ui-bs-dim', w), ph = $('.ui-bs-ph', w); let y = 0, H = 0, snaps = [], cur = 0;
      const place = (v, anim) => { y = v; sh.style.transition = anim ? 'transform .45s cubic-bezier(.2,1,.3,1)' : 'none'; dim.style.transition = anim ? 'opacity .45s' : 'none'; sh.style.transform = `translateY(${v}px)`; dim.style.opacity = Math.max(0, 1 - v / H) * .55; };
      const open = () => { sh.hidden = false; H = ph.clientHeight; snaps = [H * .12, H * .45]; place(H, false); dim.style.pointerEvents = 'auto'; requestAnimationFrame(() => place(snaps[1], true)); cur = 1; };
      const close = () => { place(H, true); dim.style.pointerEvents = 'none'; later(sh, () => { sh.hidden = true; }, 420); };
      $('[data-open]', w).addEventListener('click', open); dim.addEventListener('click', close);
      let y0 = 0, s0 = 0, lastY = 0, lastT = 0, vel = 0, drag = false;
      sh.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; drag = true; y0 = e.clientY; s0 = y; lastY = e.clientY; lastT = performance.now(); sh.setPointerCapture(e.pointerId); });
      sh.addEventListener('pointermove', (e) => { if (!drag) return; let v = s0 + e.clientY - y0; if (v < snaps[0]) v = snaps[0] - (snaps[0] - v) * .25; place(v, false); const now = performance.now(); vel = (e.clientY - lastY) / Math.max(1, now - lastT); lastY = e.clientY; lastT = now; });
      sh.addEventListener('pointerup', () => { if (!drag) return; drag = false; if (vel > .8 || y > H * .72) return close(); const tgt = vel < -.6 ? snaps[0] : snaps.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)); place(tgt, true); });
      sh.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
      $$('.ui-bs-tg button, .ui-bs-o button', sh).forEach((b) => b.addEventListener('click', () => { toast(b.textContent.trim(), 'shared'); close(); }));
    });

    /* context menu */
    $$('[data-x="cx"]', s).forEach((w) => {
      const m = $('.ui-cx-m', w), its = $$(':scope > [role="menuitem"], :scope > .ui-cx-sub > [role="menuitem"]', m), sub = $('.ui-cx-sub', m), m2 = $('.ui-cx-m2', m), subBtn = $('[aria-haspopup]', sub); let subT = 0;
      const openAt = (x, y) => { const r = w.getBoundingClientRect(); m.hidden = false; const mw = m.offsetWidth, mh = m.offsetHeight; const left = Math.min(x - r.left, r.width - mw - 6), top = Math.min(y - r.top, r.height - mh - 6); m.style.left = Math.max(6, left) + 'px'; m.style.top = Math.max(6, top) + 'px'; m.style.transformOrigin = `${x - r.left - left}px ${y - r.top - top}px`; m.classList.remove('in'); void m.offsetWidth; m.classList.add('in'); sub.classList.toggle('flip', left + mw * 2 > r.width); its[0].focus(); };
      const shut = () => { m.hidden = true; m2.hidden = true; subBtn.setAttribute('aria-expanded', 'false'); };
      w.addEventListener('contextmenu', (e) => { e.preventDefault(); openAt(e.clientX, e.clientY); });
      let lp = 0; w.addEventListener('touchstart', (e) => { const t = e.touches[0]; lp = setTimeout(() => openAt(t.clientX, t.clientY), 480); }, { passive: true }); w.addEventListener('touchend', () => clearTimeout(lp)); w.addEventListener('touchmove', () => clearTimeout(lp), { passive: true });
      w.addEventListener('keydown', (e) => { if ((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu') { e.preventDefault(); const r = w.getBoundingClientRect(); openAt(r.left + 40, r.top + 40); } });
      const openSub = () => { m2.hidden = false; subBtn.setAttribute('aria-expanded', 'true'); };
      sub.addEventListener('pointerenter', () => { clearTimeout(subT); subT = setTimeout(openSub, 120); }); sub.addEventListener('pointerleave', () => { clearTimeout(subT); subT = setTimeout(() => { m2.hidden = true; subBtn.setAttribute('aria-expanded', 'false'); }, 300); });
      m.addEventListener('keydown', (e) => { const list = m2.hidden ? its : $$('[role="menuitem"]', m2), i = list.indexOf(document.activeElement); const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); } else if (e.key === 'ArrowRight' && document.activeElement === subBtn) { e.preventDefault(); openSub(); $('[role="menuitem"]', m2).focus(); } else if (e.key === 'ArrowLeft' && !m2.hidden) { e.preventDefault(); m2.hidden = true; subBtn.setAttribute('aria-expanded', 'false'); subBtn.focus(); } else if (e.key === 'Escape') { e.preventDefault(); shut(); w.focus(); } });
      m.addEventListener('click', (e) => { const it = e.target.closest('[role="menuitem"]'); if (!it || it === subBtn) { if (it) openSub(); return; } toast(it.textContent.replace(/[⌘↵⌫]\w?/g, '').trim(), 'launch-video.mp4'); shut(); });
      document.addEventListener('pointerdown', (e) => { if (w.isConnected && !m.contains(e.target)) shut(); });
    });

    /* mobile tab bar */
    $$('[data-x="tbar"]', s).forEach((w) => {
      const bs = $$('.ui-tbar-n button', w), pill = $('.ui-tbar-pill', w), v = $('.ui-tbar-v', w);
      const go = (b) => { if (b.classList.contains('mid')) { b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); return toast('new post', 'what are we making today?'); } bs.forEach((x) => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'page'); pill.style.transform = `translateX(${b.offsetLeft}px)`; pill.style.width = b.offsetWidth + 'px'; v.textContent = b.getAttribute('aria-label'); v.classList.remove('in'); void v.offsetWidth; v.classList.add('in'); };
      bs.forEach((b) => b.addEventListener('click', () => go(b)));
      requestAnimationFrame(() => { const b = bs[0]; pill.style.transform = `translateX(${b.offsetLeft}px)`; pill.style.width = b.offsetWidth + 'px'; });
    });

    /* collapsible sidebar */
    $$('[data-x="sb"]', s).forEach((w) => {
      const a = $('.ui-sb-a', w), t = $('.ui-sb-t', w), bs = $$('.ui-sb-n button', w), mk = $('.ui-sb-mk', w), h = $('.ui-sb-h', w);
      const mark = () => { const b = bs.find((x) => x.hasAttribute('aria-current')); mk.style.transform = `translateY(${b.offsetTop}px)`; mk.style.height = b.offsetHeight + 'px'; };
      bs.forEach((b) => b.addEventListener('click', () => { bs.forEach((x) => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'page'); mark(); h.textContent = b.dataset.tip; }));
      if (w.clientWidth < 460) { a.classList.add('col'); t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-label', 'expand sidebar'); }
      t.addEventListener('click', () => { const col = !a.classList.contains('col'); a.classList.toggle('col', col); t.setAttribute('aria-expanded', !col); t.setAttribute('aria-label', col ? 'expand sidebar' : 'collapse sidebar'); });
      requestAnimationFrame(mark);
    });

    /* table of contents */
    $$('[data-x="toc"]', s).forEach((w) => {
      const art = $('.ui-toc-a', w), nav = $('.ui-toc-n', w), mk = $('.ui-toc-mk', w), fill = $('.ui-toc-line i', nav), secs = $$('section', art);
      nav.insertAdjacentHTML('beforeend', secs.map((sec, k) => `<a href="#${sec.id}" data-k="${k}">${$('h4', sec).textContent}</a>`).join(''));
      const links = $$('a', nav);
      const spy = () => { const top = art.scrollTop + 30; let k = 0; secs.forEach((sec, j) => { if (sec.offsetTop - art.offsetTop <= top) k = j; }); if (art.scrollTop + art.clientHeight >= art.scrollHeight - 4) k = secs.length - 1;
        links.forEach((l, j) => l.classList.toggle('on', j === k)); const l = links[k]; mk.style.transform = `translateY(${l.offsetTop}px)`; mk.style.height = l.offsetHeight + 'px'; fill.style.height = Math.min(100, (art.scrollTop / Math.max(1, art.scrollHeight - art.clientHeight)) * 100) + '%'; };
      art.addEventListener('scroll', () => requestAnimationFrame(spy), { passive: true });
      links.forEach((l, k) => l.addEventListener('click', (e) => { e.preventDefault(); art.scrollTo({ top: secs[k].offsetTop - art.offsetTop - 4, behavior: reduce ? 'auto' : 'smooth' }); }));
      requestAnimationFrame(spy);
    });
  }

  const prev = L.wire; L.wire = (sc, toast) => { prev(sc, toast); wire(sc, toast); };
})();
