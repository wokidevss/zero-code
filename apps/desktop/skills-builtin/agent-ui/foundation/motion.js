/* motion.js — expressive layer for core.css (+ motion.css). Load with defer after core.js.
   Hooks:
   [data-reveal]            blur-rise when scrolled into view (children with [data-reveal-item] stagger)
   [data-split]             headline words rise in on load
   [data-roll]              rolling digits; call roll(el, "£124") to change, or set data-roll-to + reveal
   [data-count]             counts up (rolls) from zero when revealed
   .marquee                 infinite logo/quote strip (content duplicated automatically)
   [data-spotlight]         cursor light on cards
   [data-magnetic]          button follows the cursor a little
   [data-tilt]              3D tilt toward the cursor (hero renders)
   [data-typing="a|b|c"]    types and deletes phrases
   canvas[data-shader="mesh|ember|aurora|beams"][data-colors="#a,#b,#c,#d"]   WebGL background
   img[data-treat="halftone"][data-paper="#fff"][data-cell="6"]               photo → halftone dots
   All respect prefers-reduced-motion and keep content readable without JS. */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- rolling digits ---------- */
  const DIG = '0123456789';
  function build(el, text) {
    el.classList.add('roll'); el.textContent = '';
    el.setAttribute('aria-label', text);
    [...text].forEach((ch, i) => {
      if (DIG.includes(ch)) {
        const c = document.createElement('span'); c.className = 'roll__c'; c.setAttribute('aria-hidden', 'true');
        const col = document.createElement('span'); col.className = 'roll__col'; col.style.setProperty('--d', i);
        col.innerHTML = DIG.split('').map((d) => `<span>${d}</span>`).join('');
        col.style.transform = `translateY(-${DIG.indexOf(ch) * 10}%)`;
        c.appendChild(col); el.appendChild(c);
      } else { const s = document.createElement('span'); s.className = 'roll__s'; s.setAttribute('aria-hidden', 'true'); s.textContent = ch; el.appendChild(s); }
    });
    el._roll = text;
  }
  window.roll = (el, text) => {
    const old = el._roll;
    if (!old || old.replace(/\d/g, '0') !== text.replace(/\d/g, '0')) { build(el, text.replace(/\d/g, '0')); requestAnimationFrame(() => requestAnimationFrame(() => roll(el, text))); return; }
    el.setAttribute('aria-label', text); el._roll = text;
    const cols = $$('.roll__col', el); let k = 0;
    [...text].forEach((ch) => { if (DIG.includes(ch)) { cols[k].style.transform = `translateY(-${DIG.indexOf(ch) * 10}%)`; k++; } });
  };
  $$('[data-roll]').forEach((el) => build(el, el.textContent.trim()));

  /* ---------- reveal on scroll ---------- */
  const vh = innerHeight;
  const revealables = $$('[data-reveal]');
  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      const items = $$('[data-reveal-item]', e.target); const targets = items.length ? items : [e.target];
      targets.forEach((t, i) => { t.style.setProperty('--rv-i', i); t.classList.remove('rv-wait'); t.classList.add('rv-in'); });
      $$('[data-count]', e.target).concat(e.target.matches('[data-count]') ? [e.target] : []).forEach((c) => { const to = c.dataset.countTo || c._final; roll(c, to); });
    }), { rootMargin: '0px 0px -12% 0px' });
    revealables.forEach((el) => {
      // only hold back things below the first screen, so the top is always crisp
      if (el.getBoundingClientRect().top < vh * .9) return;
      const items = $$('[data-reveal-item]', el); (items.length ? items : [el]).forEach((t) => t.classList.add('rv-wait'));
      $$('[data-count]', el).forEach((c) => { c._final = c.textContent.trim(); c.dataset.countTo = c._final; build(c, c._final.replace(/\d/g, '0')); });
      io.observe(el);
    });
  }

  /* ---------- split headline ---------- */
  $$('[data-split]').forEach((h) => {
    if (reduce) return;
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) { const frag = document.createDocumentFragment(); n.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; } const s = document.createElement('span'); s.className = 'split-w'; s.textContent = w; frag.appendChild(s); }); n.replaceWith(frag); }
      else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
    walk(h); $$('.split-w', h).forEach((w, i) => w.style.setProperty('--w', i));
    h.classList.add('split-ready');
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add('split-go')));
  });

  /* ---------- marquee ---------- */
  $$('.marquee').forEach((m) => { const t = m.querySelector('.marquee__track'); if (!t || t.dataset.dup) return; t.dataset.dup = 1; [...t.children].forEach((c) => { const d = c.cloneNode(true); d.setAttribute('aria-hidden', 'true'); t.appendChild(d); }); });

  /* ---------- pointer effects ---------- */
  if (fine && !reduce) {
    $$('[data-spotlight]').forEach((el) => el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`); }));
    $$('[data-magnetic]').forEach((el) => {
      const k = parseFloat(el.dataset.magnetic) || .25;
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * k}px, ${(e.clientY - r.top - r.height / 2) * k}px)`; });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
    $$('[data-tilt]').forEach((el) => {
      const max = parseFloat(el.dataset.tilt) || 4;
      addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const x = (e.clientX / innerWidth - .5) * 2, y = (e.clientY / innerHeight - .5) * 2; el.style.transform = `perspective(1600px) rotateX(${(-y * max * .6).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`; }, { passive: true });
    });
  }

  /* ---------- typing ---------- */
  $$('[data-typing]').forEach((el) => {
    const lines = el.dataset.typing.split('|'); if (reduce) { el.textContent = lines[0]; return; }
    let l = 0, c = lines[0].length, back = true; el.textContent = lines[0];
    const tick = () => { if (!el.isConnected) return; const s = lines[l]; c += back ? -1 : 1; el.textContent = s.slice(0, c);
      if (!back && c >= s.length) { back = true; return setTimeout(tick, 2200); } if (back && c <= 0) { back = false; l = (l + 1) % lines.length; } setTimeout(tick, back ? 18 : 42); };
    setTimeout(tick, 2600);
  });

  /* ---------- WebGL shader backgrounds ---------- */
  const FRAG = `precision highp float;uniform vec2 r;uniform float t;uniform vec3 c0,c1,c2,c3;uniform int m;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
  void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.);vec3 col;
  if(m==0){float a=fbm(p*1.1+vec2(t*.025,t*.018));float b=fbm(p*1.4-vec2(t*.02,-t*.02)+a*1.5);
    col=mix(c0,c1,smoothstep(.25,.75,a));col=mix(col,c2,smoothstep(.4,.8,b));col=mix(col,c3,smoothstep(.55,.9,fbm(p*1.8+b+t*.01)));}
  else if(m==1){vec2 q=(uv-vec2(.5,-.28))*vec2(.85,1.25);float f=fbm(p*1.8+vec2(0.,-t*.06));float g=smoothstep(1.3,0.,length(q)+f*.32);
    col=mix(c0,c1,smoothstep(.0,.45,g));col=mix(col,c2,smoothstep(.4,.78,g));col=mix(col,c3,smoothstep(.72,1.,g));}
  else if(m==2){float w=uv.x*.75+uv.y*.65-.8+(fbm(p*1.3+t*.025)-.5)*.55;float band=exp(-w*w*9.);
    vec3 bc=mix(c1,c2,smoothstep(.3,.7,fbm(p*1.7-t*.02)));bc=mix(bc,c3,smoothstep(.45,1.,uv.x*uv.y*1.6));col=mix(c0,bc,band);}
  else{float x=uv.x*90.;float s=n(vec2(floor(x),3.))*.55+.45;float cr=.36+.07*sin(uv.x*5.+t*.35)+.04*sin(uv.x*13.-t*.25);
    float g=exp(-pow((uv.y-cr)*4.5,2.))*s;col=mix(c0,c1,smoothstep(0.,1.,uv.y)*.55*s);col=mix(col,c2,g);col+=c3*g*g*.6;}
  col+=(h(gl_FragCoord.xy+fract(t))-.5)*(2./255.);gl_FragColor=vec4(col,1.);}`;
  const hex = (c) => { const m = c.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255); };
  $$('canvas[data-shader]').forEach((cv) => {
    const gl = cv.getContext('webgl', { antialias: false, premultipliedAlpha: false }); if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(pr, n);
    const cols = (cv.dataset.colors || '#0b0b10,#3a2fd0,#e05ea0,#ffd2a8').split(',').map(hex);
    ['c0', 'c1', 'c2', 'c3'].forEach((n, i) => gl.uniform3fv(U(n), cols[i] || cols[cols.length - 1]));
    gl.uniform1i(U('m'), { mesh: 0, ember: 1, aurora: 2, beams: 3 }[cv.dataset.shader] || 0);
    const scale = parseFloat(cv.dataset.scale) || .5; let raf, vis = true, t0 = performance.now() - (parseFloat(cv.dataset.seed) || 20) * 1000;
    const size = () => { cv.width = Math.max(2, cv.clientWidth * scale); cv.height = Math.max(2, cv.clientHeight * scale); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U('r'), cv.width, cv.height); };
    const draw = (now) => { gl.uniform1f(U('t'), (now - t0) / 1000 * (parseFloat(cv.dataset.speed) || 1)); gl.drawArrays(gl.TRIANGLES, 0, 3); if (!reduce && vis) raf = setTimeout(() => requestAnimationFrame(draw), 33); };
    size(); draw(performance.now());
    new ResizeObserver(() => { size(); draw(performance.now()); }).observe(cv);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; clearTimeout(raf); if (vis) draw(performance.now()); }).observe(cv);
  });

  /* ---------- photo → halftone dots ---------- */
  /* photo -> chunky pixels (pixel-art look) */
  $$('img[data-treat="pixel"]').forEach((img) => {
    const run = () => {
      const W = img.clientWidth, H = img.clientHeight, cell = parseFloat(img.dataset.cell) || 8;
      const off = document.createElement('canvas'), gw = Math.ceil(W / cell), gh = Math.ceil(H / cell); off.width = gw; off.height = gh;
      const ir = img.naturalWidth / img.naturalHeight, br = W / H; let sw = img.naturalWidth, sh2 = img.naturalHeight, sx = 0, sy = 0;
      if (ir > br) { sw = sh2 * br; sx = (img.naturalWidth - sw) / 2; } else { sh2 = sw / br; sy = (img.naturalHeight - sh2) * (parseFloat(img.dataset.focusY) || .5); }
      off.getContext('2d').drawImage(img, sx, sy, sw, sh2, 0, 0, gw, gh);
      const cv = document.createElement('canvas'); cv.className = img.className; cv.style.cssText = img.style.cssText; cv.setAttribute('aria-hidden', 'true');
      cv.width = gw * cell; cv.height = gh * cell; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(off, 0, 0, cv.width, cv.height);
      img.style.visibility = 'hidden'; img.after(cv);
    };
    if (img.complete && img.naturalWidth) run(); else img.addEventListener('load', run, { once: true });
  });
  $$('img[data-treat="halftone"], img[data-treat="map"]').forEach((img) => {
    const run = () => {
      const cv = document.createElement('canvas'); cv.className = img.className; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = img.style.cssText;
      const W = img.clientWidth || img.parentElement.clientWidth, H = img.clientHeight || img.parentElement.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.scale(dpr, dpr);
      const cell = parseFloat(img.dataset.cell) || 6, paper = img.dataset.paper || getComputedStyle(document.body).backgroundColor;
      const off = document.createElement('canvas'), gw = Math.ceil(W / cell), gh = Math.ceil(H / cell); off.width = gw; off.height = gh; const o = off.getContext('2d');
      const ir = img.naturalWidth / img.naturalHeight, br = W / H; let sw = img.naturalWidth, sh2 = img.naturalHeight, sx = 0, sy = 0;
      if (ir > br) { sw = sh2 * br; sx = (img.naturalWidth - sw) / 2; } else { sh2 = sw / br; sy = (img.naturalHeight - sh2) * (parseFloat(img.dataset.focusY) || .5); }
      if (img.dataset.mirror) { // left half as is, right half mirrored: the subject frames both sides
        const hw = Math.ceil(gw / 2);
        const srcX = img.dataset.mirror === 'right' ? sx + sw / 2 : sx; // which half of the photo frames the page
        if (img.dataset.mirror === 'right') { o.drawImage(img, srcX, sy, sw / 2, sh2, gw - hw, 0, hw, gh); o.save(); o.scale(-1, 1); o.drawImage(img, srcX, sy, sw / 2, sh2, -hw, 0, hw, gh); o.restore(); }
        else { o.drawImage(img, srcX, sy, sw / 2, sh2, 0, 0, hw, gh); o.save(); o.translate(gw, 0); o.scale(-1, 1); o.drawImage(img, srcX, sy, sw / 2, sh2, 0, 0, hw, gh); o.restore(); }
      } else o.drawImage(img, sx, sy, sw, sh2, 0, 0, gw, gh);
      // data-clear="cx,cy,rx,ry" (fractions): dots shrink to nothing inside this ellipse, so text sits on paper
      const clr = (img.dataset.clear || '').split(',').map(Number);
      const top = parseFloat(img.dataset.fadeTop) || 0;
      const fade = (x, y) => { const tf = top ? Math.max(0, Math.min(1, (y / gh) / top)) : 1; if (clr.length < 4) return tf; const dx = (x / gw - clr[0]) / clr[2], dy = (y / gh - clr[1]) / clr[3], r = Math.sqrt(dx * dx + dy * dy); return tf * Math.max(0, Math.min(1, (r - .55) / .45)); };
      let d; try { d = o.getImageData(0, 0, gw, gh).data; } catch { return; } // cross-origin without CORS: keep the photo
      c.fillStyle = paper; c.fillRect(0, 0, W, H);
      // data-map="#dark,#mid,#light,…": gradient-map the photo onto a brand palette by luminance
      // data-sky="#color" data-sky-h=".45": tint the top of the image toward a sky colour
      const hx = (c) => { const m = c.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16)); };
      const pal = img.dataset.map ? img.dataset.map.split(',').map(hx) : null;
      const sky = img.dataset.sky ? hx(img.dataset.sky) : null, skyH = parseFloat(img.dataset.skyH) || .45;
      let lo = 0, hi = 1;
      if (pal) { const Ls = []; for (let k = 0; k < d.length; k += 16) Ls.push((d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255); Ls.sort((a, b) => a - b); lo = Ls[Math.floor(Ls.length * .02)]; hi = Ls[Math.floor(Ls.length * .98)]; }
      const mapc = (L0) => { const L = (L0 - lo) / Math.max(.05, hi - lo); const t = Math.min(.999, Math.max(0, L)) * (pal.length - 1), k = Math.floor(t), f = t - k; return [0, 1, 2].map((j) => pal[k][j] * (1 - f) + pal[k + 1][j] * f); };
      const wash = parseFloat(img.dataset.wash) || 0, pc = (() => { const t = document.createElement('canvas').getContext('2d'); t.fillStyle = paper; t.fillRect(0, 0, 1, 1); return t.getImageData(0, 0, 1, 1).data; })();
      const darkPaper = (pc[0] * .3 + pc[1] * .59 + pc[2] * .11) < 110;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const i = (y * gw + x) * 4, L = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, f = fade(x, y), s = img.dataset.treat === 'map' ? cell * f : cell * (darkPaper ? .45 + L * .7 : 1.05 - L * .75) * f; if (s < .35) continue; const solid = img.dataset.treat === 'map';
        let rgb = [d[i], d[i + 1], d[i + 2]];
        if (pal) rgb = mapc(L);
        if (sky) { const w = Math.min(1, Math.max(0, 1 - (y / gh) / skyH) * 1.7); rgb = rgb.map((v, j) => v * (1 - w) + sky[j] * w); }
        const mix = (k) => Math.round(rgb[k] * (1 - wash) + pc[k] * wash); c.fillStyle = `rgb(${mix(0)},${mix(1)},${mix(2)})`; if (solid) { c.fillRect(x * cell, y * cell, cell + .5, cell + .5); continue; } c.beginPath(); c.arc(x * cell + cell / 2, y * cell + cell / 2, Math.min(cell * .62, s * .62), 0, 6.283); c.fill();
      }
      img.style.visibility = 'hidden'; img.after(cv);
    };
    if (img.complete && img.naturalWidth) run(); else img.addEventListener('load', run, { once: true });
  });
})();
