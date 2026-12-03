/* woki components page — data + behaviours for every demo */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ic = (n) => `<i class="hgi hgi-stroke hgi-${n}" aria-hidden="true"></i>`;

  const C = [
    { id: 'button', g: 'actions', n: 'button', d: 'six variants, two sizes, icon buttons and a loading state. press feedback on every one.', h: `<div class="stack-v" style="align-items:center">
  <div class="row-h">
    <button class="ui-btn">continue</button>
    <button class="ui-btn ui-btn--secondary">secondary</button>
    <button class="ui-btn ui-btn--outline">outline</button>
    <button class="ui-btn ui-btn--ghost">ghost</button>
    <button class="ui-btn ui-btn--danger">delete</button>
    <button class="ui-btn ui-btn--link">learn more</button>
  </div>
  <div class="row-h">
    <button class="ui-btn ui-btn--outline ui-btn--icon" aria-label="add">${ic('add-01')}</button>
    <button class="ui-btn ui-btn--sm">${ic('mail-01')}send invite</button>
    <button class="ui-btn" data-demo="load">save changes</button>
  </div>
</div>` },
    { id: 'badge', g: 'display', n: 'badge', d: 'small labels for status and counts. status colours keep their meaning.', h: `<div class="row-h">
  <span class="ui-badge">new</span>
  <span class="ui-badge ui-badge--secondary">draft</span>
  <span class="ui-badge ui-badge--outline">v1.3</span>
  <span class="ui-badge ui-badge--ok"><i class="ui-dot"></i>live</span>
  <span class="ui-badge ui-badge--danger"><i class="ui-dot"></i>failed</span>
</div>` },
    { id: 'input', g: 'forms', n: 'input', d: 'labelled fields with helper text and an error state that says how to fix it.', h: `<div class="stack-v" style="width:320px">
  <div class="ui-field">
    <label class="ui-label" for="i-name">name</label>
    <input class="ui-input" id="i-name" placeholder="woki" />
  </div>
  <div class="ui-field">
    <label class="ui-label" for="i-mail">email</label>
    <input class="ui-input" id="i-mail" value="woki@" aria-invalid="true" aria-describedby="i-mail-e" />
    <p class="ui-help ui-help--error" id="i-mail-e">add the part after the @, like woki@gmail.com</p>
  </div>
</div>` },
    { id: 'textarea', g: 'forms', n: 'textarea', d: 'multi-line input with a live character count.', h: `<div class="ui-field" style="max-width:360px">
  <label class="ui-label" for="t-bio">bio</label>
  <textarea class="ui-textarea" id="t-bio" maxlength="160" data-demo="count">i build products and get people to use them.</textarea>
  <p class="ui-help" aria-live="polite"><span data-count>44</span>/160</p>
</div>` },
    { id: 'select', g: 'forms', n: 'select', d: 'a native select styled to match. keyboard and screen readers work for free.', h: `<div class="ui-field">
  <label class="ui-label" for="s-plan">plan</label>
  <select class="ui-select" id="s-plan">
    <option>starter · $0</option>
    <option selected>pro · $19 / month</option>
    <option>team · $49 / month</option>
  </select>
</div>` },
    { id: 'checkbox', g: 'forms', n: 'checkbox + radio', d: 'custom marks on real inputs, with 44px hit areas.', h: `<div class="row-h" style="gap:40px;align-items:flex-start">
  <div class="stack-v" style="gap:0">
    <label class="ui-check"><input type="checkbox" checked /> email me launches</label>
    <label class="ui-check"><input type="checkbox" /> weekly digest</label>
  </div>
  <fieldset class="stack-v" style="gap:0;border:0;padding:0;margin:0">
    <legend class="ui-label" style="margin-bottom:2px">billing</legend>
    <label class="ui-check"><input type="radio" name="b" checked /> monthly</label>
    <label class="ui-check"><input type="radio" name="b" /> yearly, save 20%</label>
  </fieldset>
</div>` },
    { id: 'switch', g: 'forms', n: 'switch', d: 'for settings that apply instantly. the thumb springs, the state is a real checkbox.', h: `<div class="stack-v">
  <label class="ui-check"><span class="ui-switch"><input type="checkbox" role="switch" checked /><span></span></span> autopilot</label>
  <label class="ui-check"><span class="ui-switch"><input type="checkbox" role="switch" /><span></span></span> post on weekends</label>
</div>` },
    { id: 'slider', g: 'forms', n: 'slider', d: 'a range input with a filled track and a live value.', h: `<div class="ui-slider">
  <div class="ui-slider-top"><label for="sl-1">posts per week</label><output for="sl-1">12</output></div>
  <input type="range" id="sl-1" min="1" max="30" value="12" data-demo="slider" />
</div>` },
    { id: 'otp', g: 'forms', n: 'one-time code', d: 'six boxes that auto-advance, accept paste and go green when complete.', h: `<div class="stack-v" style="align-items:center">
  <p class="ui-label">enter the code we emailed you</p>
  <div class="ui-otp" data-demo="otp">
    <input inputmode="numeric" maxlength="1" aria-label="digit 1" /><input inputmode="numeric" maxlength="1" aria-label="digit 2" /><input inputmode="numeric" maxlength="1" aria-label="digit 3" /><input inputmode="numeric" maxlength="1" aria-label="digit 4" /><input inputmode="numeric" maxlength="1" aria-label="digit 5" /><input inputmode="numeric" maxlength="1" aria-label="digit 6" />
  </div>
</div>` },
    { id: 'tabs', g: 'navigation', n: 'tabs', d: 'one sliding indicator, arrow-key navigation, panels that fade in.', h: `<div class="ui-tabs" data-demo="tabs">
  <div class="ui-tablist" role="tablist" aria-label="account">
    <span class="ui-tab-pill" aria-hidden="true"></span>
    <button class="ui-tab" role="tab" aria-selected="true">account</button>
    <button class="ui-tab" role="tab" aria-selected="false">billing</button>
    <button class="ui-tab" role="tab" aria-selected="false">team</button>
  </div>
  <div class="ui-tabpanel" role="tabpanel">your name, email and password.</div>
</div>` },
    { id: 'accordion', g: 'navigation', n: 'accordion', d: 'native details elements, so it works without javascript.', h: `<div class="ui-accordion">
  <details class="ui-acc" open><summary>is it free?</summary><div class="ui-acc-body">yes. every component here is free to copy, for personal or commercial work.</div></details>
  <details class="ui-acc"><summary>does it work in dark mode?</summary><div class="ui-acc-body">yes. every colour is a variable with a dark value.</div></details>
  <details class="ui-acc"><summary>do i need a framework?</summary><div class="ui-acc-body">no. it's plain html and css, with a few lines of javascript where needed.</div></details>
</div>` },
    { id: 'menu', g: 'overlays', n: 'dropdown menu', d: 'opens on click, closes on escape or outside click, arrow keys move between items.', h: `<div class="ui-menu-wrap" data-demo="menu">
  <button class="ui-btn ui-btn--outline" aria-haspopup="menu" aria-expanded="false">options ${ic('arrow-down-01')}</button>
  <div class="ui-menu" role="menu" hidden>
    <button role="menuitem">${ic('pencil-edit-02')}rename<kbd>⌘r</kbd></button>
    <button role="menuitem">${ic('copy-01')}duplicate<kbd>⌘d</kbd></button>
    <button role="menuitem">${ic('share-08')}share</button>
    <hr />
    <button role="menuitem" class="danger">${ic('delete-02')}delete</button>
  </div>
</div>` },
    { id: 'dialog', g: 'overlays', n: 'dialog', d: 'a native dialog: focus moves in, escape closes, the page behind is inert.', h: `<button class="ui-btn ui-btn--danger" data-demo="dialog">delete project</button>
<dialog class="ui-dialog" aria-labelledby="dlg-t">
  <div class="ui-dialog-in">
    <h3 id="dlg-t">delete "postrush landing"?</h3>
    <p>this removes the project and its 14 posts for everyone on your team. you can't undo it.</p>
    <div class="ui-dialog-actions">
      <button class="ui-btn ui-btn--outline" value="cancel">keep it</button>
      <button class="ui-btn ui-btn--danger" value="ok">delete project</button>
    </div>
  </div>
</dialog>` },
    { id: 'tooltip', g: 'overlays', n: 'tooltip', d: 'names icon-only buttons. shows on hover after a short delay, and on keyboard focus.', h: `<div class="row-h">
  <span class="ui-tip-wrap"><button class="ui-btn ui-btn--outline ui-btn--icon" aria-label="copy link">${ic('link-01')}</button><span class="ui-tip" role="tooltip">copy link</span></span>
  <span class="ui-tip-wrap"><button class="ui-btn ui-btn--outline ui-btn--icon" aria-label="download">${ic('download-04')}</button><span class="ui-tip" role="tooltip">download</span></span>
  <span class="ui-tip-wrap"><button class="ui-btn ui-btn--outline ui-btn--icon" aria-label="settings">${ic('settings-02')}</button><span class="ui-tip" role="tooltip">settings</span></span>
</div>` },
    { id: 'toast', g: 'feedback', n: 'toast', d: 'non-blocking confirmations that slide in, stack and offer undo.', h: `<div class="row-h">
  <button class="ui-btn" data-demo="toast" data-t="saved" data-m="your changes are live">save</button>
  <button class="ui-btn ui-btn--outline" data-demo="toast" data-t="archived" data-m="moved to archive">archive</button>
</div>` },
    { id: 'progress', g: 'feedback', n: 'progress + skeleton', d: 'a determinate bar for known work, and skeletons shaped like the content that is coming.', h: `<div class="stack-v" style="width:320px">
  <div class="ui-slider-top" style="width:100%"><span>uploading video</span><output data-pv>40%</output></div>
  <div class="ui-progress" data-demo="progress"><i></i></div>
  <div style="display:flex;gap:12px;align-items:center;margin-top:18px;width:100%">
    <span class="ui-skel" style="width:44px;height:44px;border-radius:50%"></span>
    <div style="flex:1;display:flex;flex-direction:column;gap:8px"><span class="ui-skel" style="height:12px;width:70%"></span><span class="ui-skel" style="height:12px;width:45%"></span></div>
  </div>
</div>` },
    { id: 'card', g: 'display', n: 'card', d: 'a grouped surface with a header, content and actions in a tinted footer.', h: `<div class="ui-card">
  <div class="ui-card-head"><h3>invite your team</h3><p>they'll get an email with a link to join.</p></div>
  <div class="ui-card-body">
    <div class="ui-field" style="max-width:none"><label class="ui-label" for="c-em">email</label><input class="ui-input" id="c-em" placeholder="name@company.com" /></div>
    <div class="ui-avatars"><span class="ui-avatar" style="--c:#6366f1">mk</span><span class="ui-avatar" style="--c:#f97316">jo</span><span class="ui-avatar" style="--c:#10b981">pr</span><span class="ui-avatar ui-avatar--more">+4</span></div>
  </div>
  <div class="ui-card-foot"><button class="ui-btn ui-btn--ghost ui-btn--sm">cancel</button><button class="ui-btn ui-btn--sm">send invite</button></div>
</div>` },
    { id: 'kbd', g: 'display', n: 'kbd', d: 'keyboard shortcuts that look like keys.', h: `<p style="font-size:15px;color:var(--ui-muted)">press <span class="ui-kbd">⌘</span> <span class="ui-kbd">k</span> to search, or <span class="ui-kbd">\\</span> to open tabs</p>` },
    { id: 'agent-run', g: 'ai', n: 'agent run', d: 'a live checklist instead of a spinner. each step names the action, item and limits.', frame: 'components/agent-run.html' },
    { id: 'approval-card', g: 'ai', n: 'approval card', d: 'the plan and the reason before an agent acts. hold to confirm, then undo.', frame: 'components/approval-card.html' },
    { id: 'autonomy-dial', g: 'ai', n: 'autonomy dial', d: 'how much an agent may do, set per kind of task.', frame: 'components/autonomy-dial.html' },
    { id: 'agent-composer', g: 'ai', n: 'agent composer', d: 'a named status until the first words arrive, then a streamed reply with sources.', frame: 'components/agent-composer.html' },
    { id: 'toast-stack', g: 'feedback', n: 'toast stack', d: 'toasts that pile up, fan out on hover and pause while you read.', frame: 'components/toast-stack.html' },
    { id: 'hold-to-delete', g: 'actions', n: 'hold to delete', d: 'a destructive button you can\'t trigger by accident.', frame: 'components/hold-to-delete.html' },
  ];
  const X = window.WOKI_LIB || { items: [], wire: () => {} };
  // newer items join the list; one with an existing id replaces the old version in place
  X.items.forEach((c) => { const k = C.findIndex((o) => o.id === c.id); if (k >= 0) C[k] = { ...c, upd: true }; else C.push({ ...c, isNew: true }); });
  const GROUPS = ['actions', 'buttons', 'forms', 'navigation', 'overlays', 'feedback', 'display', 'data', 'motion', 'effects', 'ai'];
  C.sort((a, b) => GROUPS.indexOf(a.g) - GROUPS.indexOf(b.g));
  const ICONS = { button: 'cursor-pointer-02', badge: 'tag-01', input: 'pencil-edit-02', textarea: 'paragraph', select: 'arrow-down-double', checkbox: 'checkmark-square-02', switch: 'toggle-on', slider: 'sliders-horizontal', otp: 'password-validation', tabs: 'browser', accordion: 'list-view', menu: 'more-horizontal-circle-01', dialog: 'square-arrow-expand-01', tooltip: 'message-01', toast: 'notification-03', progress: 'loading-03', card: 'id', kbd: 'keyboard', 'agent-run': 'task-done-01', 'approval-card': 'checkmark-badge-01', 'autonomy-dial': 'dashboard-speed-01', 'agent-composer': 'bubble-chat', 'toast-stack': 'notification-square', 'hold-to-delete': 'delete-02' };

  const A11Y = {
    actions: 'real <button> elements, visible focus rings, and a pressed state you can feel. loading states announce themselves and block double submits.',
    forms: 'every control has a real label. errors are tied to their field with aria-describedby and say how to fix the problem.',
    navigation: 'roles and aria-selected or native details elements, so screen readers know where you are and what will open.',
    overlays: 'focus moves in when it opens and back when it closes. escape always closes, and the page behind stays inert.',
    feedback: 'messages are announced through a polite live region without stealing focus, and they pause while you read.',
    display: 'decorative parts are hidden from assistive tech, and colours keep their meaning in both themes.',
    buttons: 'every one is a real <button> with a visible focus ring. effects never replace the label, and motion stops when reduced motion is on.',
    data: 'charts have a text summary, colour always comes with a number or an arrow, and hover details are also reachable by keyboard.',
    effects: 'purely visual layers. text stays real text, contrast holds at every frame, and animation pauses for reduced motion.',
    motion: 'every effect is decoration on top of a working control. with reduced motion on, things still work and simply stop moving.',
    ai: 'streaming text lands in a polite live region, status is written in words not just colour, and every irreversible step can be undone.',
  };
  const KEYS = {
    actions: [['tab', 'move between buttons'], ['enter / space', 'press (hold for hold-to-confirm)']],
    forms: [['tab', 'next field'], ['space', 'toggle checkbox or switch'], ['← →', 'move a slider or radio']],
    navigation: [['← →', 'move between tabs'], ['enter', 'open or close a section']],
    overlays: [['enter', 'open'], ['↑ ↓', 'move through items'], ['esc', 'close']],
    feedback: [['tab', 'reach the undo button'], ['hover / focus', 'pause the timer']],
    display: [['—', 'nothing to press, it just reads well']],
    motion: [['tab', 'reach the control under the effect'], ['enter / space', 'press it']],
    buttons: [['tab', 'focus the button'], ['enter / space', 'press it'], ['enter', 'finish a slide-to-confirm']],
    data: [['tab', 'move between items'], ['↑ ↓', 'move through a tree or list'], ['← →', 'open or close a folder']],
    effects: [['—', 'nothing to press, it just moves']],
    ai: [['tab', 'reach every action'], ['enter', 'run, send or expand'], ['esc', 'close or cancel']],
  };
  /* ---------- nav ---------- */
  const nav = $('#lib-nav'), q = $('#lib-q');
  let list = C, cur = 0, view = 'preview';
  const drawNav = () => {
    const t = q.value.trim().toLowerCase();
    list = C.filter((c) => !t || (c.n + ' ' + c.g + ' ' + c.d).toLowerCase().includes(t));
    nav.innerHTML = GROUPS.map((g) => {
      const items = list.filter((c) => c.g === g); if (!items.length) return '';
      return `<h3>${g}<span>${items.length}</span></h3>${items.map((c) => `<button type="button" data-id="${c.id}" aria-current="${C[cur].id === c.id}"><span class="ln-ico">${ic(ICONS[c.id] || c.i || 'square')}</span><span class="ln-t">${c.n}</span>${c.isNew ? '<em class="ln-new">new</em>' : c.upd ? '<em class="ln-new">updated</em>' : ''}</button>`).join('')}`;
    }).join('') || '<p class="lib-sub" style="padding:8px 10px">nothing matches</p>';
  };
  nav.addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) show(C.findIndex((c) => c.id === b.dataset.id)); });
  q.addEventListener('input', drawNav);

  /* ---------- stage ---------- */
  const prev = $('#c-preview'), code = $('#c-code'), segs = $$('.lib-seg button');
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = (html) => html.split('\n').map((l, k) => `<span class="cl"><span class="cn">${k + 1}</span>${l || ' '}</span>`).join('');
  const highlight = (s) => esc(s)
    .replace(/(&lt;\/?)([a-z0-9-]+)/g, '$1<span class="t">$2</span>')
    .replace(/([a-z-]+)=(&quot;|")([^"]*?)"/g, '<span class="a">$1</span>=<span class="s">"$3"</span>');
  const source = async (c) => c.frame ? (await (await fetch(c.frame)).text()) : c.h.replace(/<i class="hgi[^>]*><\/i>/g, '<i class="hgi hgi-stroke hgi-…"></i>');
  async function show(i, push = true) {
    if (i < 0 || i >= C.length) return;
    const c = C[i]; cur = i;
    const swap = async () => {
      $('#c-group').textContent = c.g; $('#c-name').textContent = c.n; $('#c-desc').textContent = c.d;
      $('#c-a11y').textContent = A11Y[c.g] || ''; $('#c-keys').innerHTML = (KEYS[c.g] || []).map(([k, v]) => `<li><kbd class="ui-kbd">${k}</kbd><span>${v}</span></li>`).join('');
      prev.classList.toggle('full', !!c.frame);
      prev.innerHTML = c.frame ? `<iframe title="${c.n} demo" src="${c.frame}?mode=${frameEl.dataset.mode || 'light'}"></iframe>` : c.h;
      wire(prev);
      $('code', code).innerHTML = lines(highlight(await source(c)));
      $('#c-count').textContent = `${i + 1} of ${C.length}`;
      const p = C[i - 1], n = C[i + 1];
      $('#c-prev').hidden = !p; $('#c-next').hidden = !n;
      if (p) $('#c-prev span').textContent = p.n; if (n) $('#c-next span').textContent = n.n;
      drawNav();
      if (push) history.replaceState(null, '', '#' + c.id);
      document.title = `${c.n} · components · woki`;
    };
    if (reduce || !prev.innerHTML) { await swap(); return; }
    prev.classList.remove('swap-in'); prev.classList.add('swap-out');
    setTimeout(async () => { prev.classList.remove('swap-out'); await swap(); void prev.offsetWidth; prev.classList.add('swap-in'); }, 160);
  }
  // preview width + preview-only theme
  const frameEl = $('#c-frame'), modeBtn = $('#c-mode');
  let pmode = root.dataset.mode || 'light';
  const applyMode = () => { frameEl.dataset.mode = pmode; modeBtn.querySelector('span').textContent = pmode === 'dark' ? 'light' : 'dark'; modeBtn.setAttribute('aria-label', `preview in ${pmode === 'dark' ? 'light' : 'dark'} mode`); const f = $('iframe', prev); if (f && f.contentWindow) f.contentWindow.postMessage({ woki: 'mode', mode: pmode }, '*'); };
  modeBtn.addEventListener('click', () => { pmode = pmode === 'dark' ? 'light' : 'dark'; applyMode(); });
  $$('.lib-tools button').forEach((b) => b.addEventListener('click', () => { $$('.lib-tools button').forEach((x) => x.setAttribute('aria-pressed', x === b)); frameEl.style.width = b.dataset.w; }));
  applyMode();
  segs.forEach((b) => b.addEventListener('click', () => {
    view = b.dataset.v; segs.forEach((s) => s.setAttribute('aria-selected', s === b));
    $('.lib-viewport').hidden = view !== 'preview'; code.hidden = view !== 'code';
  }));
  $('#c-replay')?.addEventListener('click', () => { const b = $('#c-replay'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); show(cur); });
  const cnt = $('.lib-stats b'); if (cnt) cnt.textContent = C.length;
  $('#c-prev').addEventListener('click', () => show(cur - 1));
  $('#c-next').addEventListener('click', () => show(cur + 1));
  $('#c-copy').addEventListener('click', async () => {
    const span = $('#c-copy span');
    try { await navigator.clipboard.writeText(await source(C[cur])); span.textContent = 'copied'; toast('copied', `${C[cur].n} is on your clipboard`); }
    catch { span.textContent = 'select the code'; }
    setTimeout(() => { span.textContent = 'copy'; }, 1600);
  });
  addEventListener('keydown', (e) => {
    if (/input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable || e.target.closest('[role="slider"], [role="listbox"], [role="tree"], .ui-cv-st, .ui-car-t, .ui-toc-a, .ui-wh-c, .ui-kb, .ui-mc, .ui-lx') || e.metaKey || e.ctrlKey || $('dialog[open]')) return;
    if (e.key === 'ArrowRight' || e.key === 'j') show(cur + 1);
    if (e.key === 'ArrowLeft' || e.key === 'k') show(cur - 1);
    if (e.key === 't') { const m = root.dataset.mode === 'dark' ? 'light' : 'dark'; root.dataset.mode = m; root.dataset.theme = m; try { localStorage.setItem('woki-mode', m); } catch {} const f = $('iframe', prev); f && f.contentWindow.postMessage({ woki: 'mode', mode: m }, '*'); }
  });

  /* ---------- toast helper (also a demo) ---------- */
  const toasts = $('.ui-toasts');
  function toast(t, m) {
    const el = document.createElement('div'); el.className = 'ui-toast';
    el.innerHTML = `<b></b><span></span><button class="ui-btn ui-btn--ghost ui-btn--sm">undo</button>`;
    el.querySelector('b').textContent = t; el.querySelector('span').textContent = m;
    toasts.appendChild(el);
    const kill = () => { el.classList.add('out'); setTimeout(() => el.remove(), 200); };
    el.querySelector('button').addEventListener('click', kill);
    setTimeout(kill, 3500);
    while (toasts.children.length > 3) toasts.firstElementChild.remove();
  }

  /* ---------- demo behaviours ---------- */
  function wire(s) {
    $$('[data-demo="load"]', s).forEach((b) => b.addEventListener('click', () => {
      const txt = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="ui-spin" aria-hidden="true"></span>saving…';
      setTimeout(() => { b.disabled = false; b.innerHTML = txt; toast('saved', 'your changes are live'); }, 1400);
    }));
    $$('[data-demo="count"]', s).forEach((t) => { const n = t.closest('.ui-field').querySelector('[data-count]'); t.addEventListener('input', () => { n.textContent = t.value.length; }); });
    $$('[data-demo="slider"]', s).forEach((r) => { const o = r.closest('.ui-slider').querySelector('output'); const f = () => { o.textContent = r.value; r.style.setProperty('--v', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }; r.addEventListener('input', f); f(); });
    $$('[data-demo="otp"]', s).forEach((box) => {
      const ins = $$('input', box);
      const check = () => box.classList.toggle('ok', ins.every((i) => i.value));
      ins.forEach((inp, k) => {
        inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, '').slice(-1); if (inp.value && ins[k + 1]) ins[k + 1].focus(); check(); });
        inp.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !inp.value && ins[k - 1]) ins[k - 1].focus(); });
        inp.addEventListener('paste', (e) => { const d = (e.clipboardData.getData('text').match(/\d/g) || []).slice(0, 6); if (!d.length) return; e.preventDefault(); d.forEach((v, j) => { if (ins[j]) ins[j].value = v; }); (ins[d.length] || ins[5]).focus(); check(); });
      });
    });
    $$('[data-demo="tabs"]', s).forEach((w) => {
      const tabs = $$('.ui-tab', w), pill = $('.ui-tab-pill', w), panel = $('.ui-tabpanel', w);
      const TXT = ['your name, email and password.', 'your plan, invoices and payment method.', 'who can see and edit your projects.'];
      const sel = (i, f) => { tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; }); pill.style.width = tabs[i].offsetWidth + 'px'; pill.style.transform = `translateX(${tabs[i].offsetLeft}px)`; panel.textContent = TXT[i]; panel.style.animation = 'none'; void panel.offsetWidth; panel.style.animation = ''; if (f) tabs[i].focus(); };
      tabs.forEach((t, i) => t.addEventListener('click', () => sel(i)));
      w.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'); sel((i + d + tabs.length) % tabs.length, true); });
      requestAnimationFrame(() => sel(0));
    });
    $$('[data-demo="menu"]', s).forEach((w) => {
      const btn = $('button[aria-haspopup]', w), menu = $('.ui-menu', w), items = $$('[role="menuitem"]', menu);
      const set = (o) => { menu.hidden = !o; btn.setAttribute('aria-expanded', o); if (o) items[0].focus(); };
      btn.addEventListener('click', (e) => { e.stopPropagation(); set(menu.hidden); });
      items.forEach((it, k) => { it.addEventListener('click', () => { set(false); btn.focus(); toast(it.textContent.replace(/⌘\w/, '').trim(), 'done'); }); it.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); items[(k + d + items.length) % items.length].focus(); } if (e.key === 'Escape') { set(false); btn.focus(); } }); });
      document.addEventListener('click', (e) => { if (!w.contains(e.target)) set(false); });
    });
    $$('[data-demo="dialog"]', s).forEach((b) => {
      const d = b.nextElementSibling;
      b.addEventListener('click', () => d.showModal());
      $$('.ui-dialog-actions button', d).forEach((x) => x.addEventListener('click', () => { d.close(); if (x.value === 'ok') toast('deleted', '"postrush landing" is gone'); }));
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    });
    $$('[data-demo="toast"]', s).forEach((b) => b.addEventListener('click', () => toast(b.dataset.t, b.dataset.m)));
    X.wire(s, toast);
    $$('[data-demo="progress"]', s).forEach((p) => { const out = s.querySelector('[data-pv]'); let v = 40; const t = setInterval(() => { if (!p.isConnected) return clearInterval(t); v = v >= 100 ? 8 : Math.min(100, v + 9); p.style.setProperty('--v', v + '%'); out.textContent = v + '%'; }, 700); });
  }

  const start = Math.max(0, C.findIndex((c) => '#' + c.id === location.hash));
  show(start, false);
})();
