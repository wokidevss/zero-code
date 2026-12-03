/* core.js — behaviour for core.css. No dependencies. Load with defer.
   Hooks (all optional, attribute-driven):
   [data-theme-toggle]                 toggles light/dark, remembered per viewer
   [data-nav-toggle]                   opens the sidebar drawer on phones (.app gets .is-nav-open)
   [data-menu="id"]                    button that opens .menu#id (arrows, Escape, click-outside)
   [data-tip="text"] [data-kbd="K"]    tooltip on hover/focus (icon-only buttons must have one)
   .seg                                segmented control with a sliding thumb
   dialog.cmdk                         ⌘K / Ctrl+K palette with filtering and arrow keys
   [data-dialog="id"]                  opens dialog#id
   .list[data-keys]                    j/k or arrows move the selected row, Enter opens
   .site-nav                           gets .is-stuck after scrolling; [data-sheet="id"] opens a .sheet
   toast(title, text)                  global helper */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  /* theme */
  const saved = (() => { try { return localStorage.getItem('core-theme'); } catch { return null; } })();
  if (!root.dataset.theme) root.dataset.theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  $$('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('core-theme', root.dataset.theme); } catch {}
  }));

  /* sidebar drawer */
  const app = $('.app');
  $$('[data-nav-toggle]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); app && app.classList.toggle('is-nav-open'); }));
  app && app.addEventListener('click', (e) => { if (app.classList.contains('is-nav-open') && !e.target.closest('.sidebar')) app.classList.remove('is-nav-open'); });

  /* menus */
  const closeAll = (except) => $$('.menu:not([hidden])').forEach((m) => { if (m !== except) { m.hidden = true; const b = $(`[data-menu="${m.id}"]`); b && b.setAttribute('aria-expanded', 'false'); } });
  $$('[data-menu]').forEach((btn) => {
    const menu = document.getElementById(btn.dataset.menu); if (!menu) return;
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false'); menu.setAttribute('role', 'menu');
    const items = () => $$('.menu__item', menu);
    items().forEach((i) => i.setAttribute('role', 'menuitem'));
    const open = () => {
      closeAll(menu); menu.hidden = false; menu.classList.remove('is-in'); void menu.offsetWidth; menu.classList.add('is-in');
      const r = btn.getBoundingClientRect(), host = menu.offsetParent ? menu.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
      const right = r.left + menu.offsetWidth > innerWidth - 8;
      menu.style.top = (r.bottom - host.top + 4) + 'px';
      menu.style.left = (right ? r.right - host.left - menu.offsetWidth : r.left - host.left) + 'px';
      menu.style.setProperty('--origin', right ? 'top right' : 'top left');
      btn.setAttribute('aria-expanded', 'true'); items()[0] && items()[0].focus();
    };
    btn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden ? open() : closeAll(); });
    menu.addEventListener('keydown', (e) => {
      const list = items(), k = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(k + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus(); }
      if (e.key === 'Escape') { closeAll(); btn.focus(); }
    });
    menu.addEventListener('click', (e) => { const it = e.target.closest('.menu__item'); if (it) { closeAll(); btn.focus(); if (it.dataset.toast) toast(it.dataset.toast, it.dataset.toastText || ''); } });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu')) closeAll(); });

  /* tooltips */
  const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  let tipT;
  const showTip = (el) => {
    clearTimeout(tipT);
    tipT = setTimeout(() => {
      tip.textContent = el.dataset.tip;
      if (el.dataset.kbd) { const k = document.createElement('span'); k.className = 'kbd'; k.textContent = el.dataset.kbd; tip.appendChild(k); }
      const r = el.getBoundingClientRect(); tip.style.left = '0px'; tip.style.top = '0px'; tip.classList.add('is-in');
      const w = tip.offsetWidth, below = r.top < 44;
      tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
      tip.style.top = (below ? r.bottom + 6 : r.top - tip.offsetHeight - 6) + 'px';
    }, tip.classList.contains('is-in') ? 0 : 350);
  };
  const hideTip = () => { clearTimeout(tipT); tip.classList.remove('is-in'); };
  $$('[data-tip]').forEach((el) => {
    if (!el.getAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', el.dataset.tip);
    el.addEventListener('pointerenter', () => showTip(el)); el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', () => el.matches(':focus-visible') && showTip(el)); el.addEventListener('blur', hideTip);
  });

  /* segmented controls */
  $$('.seg').forEach((seg) => {
    const btns = $$('button', seg), thumb = document.createElement('span'); thumb.className = 'seg__thumb'; seg.prepend(thumb);
    const attr = btns[0] && btns[0].hasAttribute('aria-selected') ? 'aria-selected' : 'aria-pressed';
    const move = (b, instant) => { if (instant) thumb.style.transition = 'none'; thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft - 2}px)`; if (instant) requestAnimationFrame(() => { thumb.style.transition = ''; }); };
    btns.forEach((b) => b.addEventListener('click', () => { btns.forEach((x) => x.setAttribute(attr, String(x === b))); move(b); seg.dispatchEvent(new CustomEvent('change', { detail: b.dataset.value || b.textContent.trim() })); }));
    const cur = btns.find((b) => b.getAttribute(attr) === 'true') || btns[0];
    if (cur) { cur.setAttribute(attr, 'true'); requestAnimationFrame(() => move(cur, true)); document.fonts && document.fonts.ready.then(() => move(btns.find((b) => b.getAttribute(attr) === 'true'), true)); }
  });

  /* dialogs */
  $$('[data-dialog]').forEach((b) => b.addEventListener('click', () => { const d = document.getElementById(b.dataset.dialog); d && d.showModal(); }));
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

  /* command palette */
  const cmdk = $('dialog.cmdk');
  if (cmdk) {
    const input = $('input', cmdk), items = $$('.menu__item', cmdk);
    let act = 0;
    const visible = () => items.filter((i) => !i.hidden);
    const paint = () => visible().forEach((i, k) => i.dataset.active = String(k === act));
    const openK = () => { cmdk.showModal(); input.value = ''; items.forEach((i) => i.hidden = false); act = 0; paint(); input.focus(); };
    $$('[data-cmdk]').forEach((b) => b.addEventListener('click', openK));
    document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdk.open ? cmdk.close() : openK(); } });
    input.addEventListener('input', () => { const q = input.value.trim().toLowerCase(); items.forEach((i) => i.hidden = q && !i.textContent.toLowerCase().includes(q)); $$('.menu__label', cmdk).forEach((l) => { let n = l.nextElementSibling, any = false; while (n && !n.classList.contains('menu__label')) { if (!n.hidden) any = true; n = n.nextElementSibling; } l.hidden = !any; }); act = 0; paint(); });
    cmdk.addEventListener('keydown', (e) => {
      const v = visible(); if (!v.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + v.length) % v.length; paint(); v[act].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') { e.preventDefault(); v[act].click(); }
    });
    items.forEach((i) => i.addEventListener('click', () => { cmdk.close(); toast(i.dataset.toast || i.textContent.trim(), i.dataset.toastText || ''); }));
  }

  /* keyboard lists */
  $$('.list[data-keys]').forEach((list) => {
    const rows = () => $$('.list-row', list);
    rows().forEach((r) => { r.tabIndex = -1; r.addEventListener('click', () => select(r)); });
    const select = (r) => { rows().forEach((x) => x.setAttribute('aria-selected', String(x === r))); r.focus({ preventScroll: true }); r.scrollIntoView({ block: 'nearest' }); list.dispatchEvent(new CustomEvent('select', { detail: r })); };
    document.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea, dialog, .menu')) return;
      const all = rows(), k = all.findIndex((r) => r.getAttribute('aria-selected') === 'true');
      if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); select(all[Math.min(all.length - 1, k + 1)]); }
      if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); select(all[Math.max(0, k - 1)]); }
    });
  });

  /* marketing nav */
  const nav = $('.site-nav');
  if (nav) { const f = () => nav.classList.toggle('is-stuck', scrollY > 8); f(); addEventListener('scroll', f, { passive: true }); }
  $$('[data-sheet]').forEach((b) => {
    const sh = document.getElementById(b.dataset.sheet); if (!sh) return;
    b.setAttribute('aria-expanded', 'false');
    const set = (o) => { sh.hidden = !o; b.setAttribute('aria-expanded', String(o)); if (o) $('a, button', sh)?.focus(); };
    b.addEventListener('click', (e) => { e.stopPropagation(); set(sh.hidden); });
    document.addEventListener('click', (e) => { if (!sh.hidden && !sh.contains(e.target)) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sh.hidden) { set(false); b.focus(); } });
    $$('a', sh).forEach((a) => a.addEventListener('click', () => set(false)));
  });

  /* toasts */
  let box = $('.toasts');
  window.toast = (title, text) => {
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = '<duet-icon name="check-circle"></duet-icon><div class="grow"><b></b><span></span></div><button class="btn btn--ghost btn--xs" type="button">Undo</button>';
    t.querySelector('b').textContent = title; t.querySelector('span').textContent = text || '';
    box.appendChild(t);
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 170); };
    t.querySelector('button').addEventListener('click', kill); setTimeout(kill, 4000);
    while (box.children.length > 3) box.firstElementChild.remove();
  };
  $$('[data-toast]:not(.menu__item)').forEach((b) => b.addEventListener('click', () => toast(b.dataset.toast, b.dataset.toastText || '')));
})();
