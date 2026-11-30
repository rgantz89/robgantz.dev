/* Command palette: Ctrl/Cmd+K (or the search button in the header) to jump anywhere on the site.
   No libraries; uses <dialog> for focus handling and Escape-to-close. */
(function () {
  'use strict';
  if (!window.HTMLDialogElement) return;

  var onHome = !!document.getElementById('landing');
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  function sec(id) { return onHome ? '#' + id : 'index.html#' + id; }

  var ICON = {
    hash: '<path d="M5 9h14M5 15h14M10 3 8 21M16 3l-2 18"/>',
    page: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
    pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    down: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    out: '<path d="M14 4h6v6M20 4 10 14M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'
  };

  var ITEMS = [
    { g: 'On the home page', t: 'Top', k: 'home landing start globe', h: onHome ? '#landing' : 'index.html', i: 'hash' },
    { g: 'On the home page', t: 'The 60-second version', k: 'summary tldr quick overview', h: sec('tldr'), i: 'hash' },
    { g: 'On the home page', t: 'Results running in production', k: 'impact numbers results', h: sec('impact'), i: 'hash' },
    { g: 'On the home page', t: 'Work', k: 'case studies projects', h: sec('work'), i: 'hash' },
    { g: 'On the home page', t: 'Engineering beyond the code', k: 'ownership leadership pillars', h: sec('beyond'), i: 'hash' },
    { g: 'On the home page', t: 'How this site runs', k: 'stack aws architecture diagram terraform', h: sec('stack'), i: 'hash' },
    { g: 'On the home page', t: 'Skills', k: 'tools tech python sql', h: sec('skills'), i: 'hash' },
    { g: 'On the home page', t: 'Experience', k: 'career history timeline charter', h: sec('experience'), i: 'hash' },
    { g: 'On the home page', t: 'Off the clock', k: 'side projects dashboard hobbies', h: sec('off-the-clock'), i: 'hash' },
    { g: 'On the home page', t: 'Contact', k: 'email reach hire', h: sec('contact'), i: 'hash' },
    { g: 'Pages', t: 'Change governance case study', k: 'platform flagship automation outages', h: 'change-governance.html', i: 'page' },
    { g: 'Pages', t: 'Change risk playground', k: 'demo interactive try', h: 'change-risk-playground.html', i: 'play' },
    { g: 'Pages', t: 'Ops dashboards on AWS', k: 'ec2 s3 cloudfront dashboards', h: 'ops-dashboards-aws.html', i: 'page' },
    { g: 'Pages', t: 'Infrastructure as code (Terraform)', k: 'iac github actions oidc ci cd', h: 'infrastructure-as-code.html', i: 'page' },
    { g: 'Pages', t: 'Live status', k: 'uptime slo monitoring health', h: 'status.html', i: 'pulse' },
    { g: 'Actions', t: 'Download resume', k: 'cv pdf', h: 'resume.pdf', i: 'down', ev: 'resume-download' },
    { g: 'Actions', t: 'Email Rob', k: 'contact mail hire', h: 'mailto:rob@robgantz.dev', i: 'mail' },
    { g: 'Actions', t: 'Copy email address', k: 'clipboard rob@robgantz.dev', copy: 'rob@robgantz.dev', i: 'copy' },
    { g: 'Elsewhere', t: 'GitHub', k: 'code repos rgantz89', h: 'https://github.com/rgantz89', i: 'out', ext: true },
    { g: 'Elsewhere', t: 'LinkedIn', k: 'profile network', h: 'https://linkedin.com/in/robert-gantz', i: 'out', ext: true },
    { g: 'Elsewhere', t: 'Source code for this site', k: 'github repo robgantz.dev', h: 'https://github.com/rgantz89/robgantz.dev', i: 'out', ext: true }
  ];

  var css = '' +
    '.pal-btn{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 10px 0 12px;border-radius:999px;border:1px solid #22385A;background:rgba(11,23,41,.7);color:#9FB0C3;font:500 .8125rem Geist,system-ui,sans-serif;cursor:pointer}' +
    '.pal-btn:hover{color:#E6EDF5;border-color:#3A5A84}' +
    '.pal-btn:focus-visible{outline:2px solid #22D3EE;outline-offset:2px}' +
    '.pal-btn kbd{font:600 .6875rem "Geist Mono",ui-monospace,monospace;padding:2px 6px;border-radius:6px;border:1px solid #2A4060;color:#C9D6E3;background:#0B1729}' +
    '.pal-btn-m{display:none;min-height:44px;width:44px;padding:0;justify-content:center}' +
    '@media (max-width:860px){.pal-btn-d{display:none}.pal-btn-m{display:inline-flex}}' +
    '.pal{padding:0;border:0;background:transparent;max-width:none;max-height:none;width:100%;height:100%;margin:0;color:#E6EDF5;font-family:Geist,system-ui,sans-serif}' +
    '.pal::backdrop{background:rgba(3,8,17,.62);backdrop-filter:blur(6px)}' +
    '.pal-box{width:min(640px,calc(100% - 24px));margin:12vh auto 0;border-radius:18px;border:1px solid #22385A;background:linear-gradient(180deg,#0F1D31,#0A1424);box-shadow:0 40px 100px -30px rgba(0,0,0,.9),0 0 0 1px rgba(34,211,238,.06);overflow:hidden}' +
    '.pal[open] .pal-box{animation:pal-in .18s ease-out}' +
    '@keyframes pal-in{from{opacity:0;transform:translateY(-6px) scale(.985)}}' +
    '@media (prefers-reduced-motion:reduce){.pal[open] .pal-box{animation:none}}' +
    '.pal-in{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid #16273F}' +
    '.pal-in svg{flex:none;color:#22D3EE}' +
    '.pal-in input{flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font:500 1.0625rem Geist,system-ui,sans-serif}' +
    '.pal-in input::placeholder{color:#6B7E96}' +
    '.pal-in kbd{font:600 .6875rem "Geist Mono",ui-monospace,monospace;padding:3px 7px;border-radius:6px;border:1px solid #2A4060;color:#8597AC}' +
    '.pal-list{list-style:none;margin:0;padding:8px;max-height:min(52vh,440px);overflow:auto}' +
    '.pal-g{padding:10px 10px 6px;font:600 .6875rem "Geist Mono",ui-monospace,monospace;letter-spacing:.08em;text-transform:uppercase;color:#6B7E96}' +
    '.pal-o{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;cursor:pointer;color:#C9D6E3;font-size:.9375rem}' +
    '.pal-o svg{flex:none;color:#6B7E96}' +
    '.pal-o .pal-x{margin-left:auto;font:500 .6875rem "Geist Mono",ui-monospace,monospace;color:#6B7E96}' +
    '.pal-o[aria-selected="true"]{background:rgba(34,211,238,.10);color:#fff;box-shadow:inset 2px 0 0 #22D3EE}' +
    '.pal-o[aria-selected="true"] svg{color:#22D3EE}' +
    '.pal-empty{padding:22px 12px;color:#6B7E96;text-align:center}' +
    '.pal-foot{display:flex;gap:16px;padding:10px 18px;border-top:1px solid #16273F;color:#6B7E96;font:500 .6875rem "Geist Mono",ui-monospace,monospace}' +
    '.pal-foot kbd{color:#C9D6E3}' +
    '@media (max-width:640px){.pal-box{margin-top:10px}.pal-foot{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function svg(name, size) {
    return '<svg aria-hidden="true" width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICON[name] + '</svg>';
  }
  var SEARCH = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var keyLabel = isMac ? '⌘K' : 'Ctrl K';

  // Dialog
  var dlg = document.createElement('dialog');
  dlg.className = 'pal';
  dlg.setAttribute('aria-label', 'Jump to');
  dlg.innerHTML =
    '<div class="pal-box">' +
      '<div class="pal-in">' + SEARCH +
        '<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" aria-label="Search the site" placeholder="Jump to anything…" autocomplete="off" spellcheck="false">' +
        '<kbd>Esc</kbd>' +
      '</div>' +
      '<ul class="pal-list" id="pal-list" role="listbox" aria-label="Results"></ul>' +
      '<div class="pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>' + keyLabel + '</kbd> to toggle</span></div>' +
    '</div>';
  document.body.appendChild(dlg);
  var input = dlg.querySelector('input'), list = dlg.querySelector('.pal-list');
  var shown = [], active = 0, lastFocus = null;

  function score(item, q) {
    if (!q) return 1;
    var hay = (item.t + ' ' + item.k + ' ' + item.g).toLowerCase(), title = item.t.toLowerCase();
    var words = q.toLowerCase().split(/\s+/).filter(Boolean), s = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (hay.indexOf(w) === -1) return 0;
      s += title.indexOf(w) === 0 ? 4 : (title.indexOf(' ' + w) !== -1 ? 3 : (title.indexOf(w) !== -1 ? 2 : 1));
    }
    return s;
  }

  function render() {
    var q = input.value.trim();
    shown = ITEMS.map(function (it, idx) { return { it: it, s: score(it, q), idx: idx }; })
      .filter(function (x) { return x.s > 0; });
    if (q) shown.sort(function (a, b) { return b.s - a.s || a.idx - b.idx; });
    active = 0;
    if (!shown.length) {
      list.innerHTML = '<li class="pal-empty" role="presentation">No matches. Try “resume”, “terraform”, or “status”.</li>';
      input.removeAttribute('aria-activedescendant');
      return;
    }
    var html = '', lastG = null;
    shown.forEach(function (x, n) {
      if (!q && x.it.g !== lastG) { html += '<li class="pal-g" role="presentation">' + x.it.g + '</li>'; lastG = x.it.g; }
      var hint = x.it.copy ? 'copy' : (x.it.ext ? 'opens new tab' : '');
      html += '<li class="pal-o" role="option" id="pal-o-' + n + '" data-n="' + n + '" aria-selected="' + (n === 0) + '">' +
        svg(x.it.i) + '<span>' + x.it.t + '</span>' + (hint ? '<span class="pal-x">' + hint + '</span>' : '') + '</li>';
    });
    list.innerHTML = html;
    input.setAttribute('aria-activedescendant', 'pal-o-0');
  }

  function move(d) {
    if (!shown.length) return;
    var prev = list.querySelector('[aria-selected="true"]');
    if (prev) prev.setAttribute('aria-selected', 'false');
    active = (active + d + shown.length) % shown.length;
    var el = document.getElementById('pal-o-' + active);
    el.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView({ block: 'nearest' });
  }

  function choose(n, newTab) {
    var x = shown[n]; if (!x) return;
    var it = x.it;
    if (it.copy) {
      var done = function () { input.value = ''; input.placeholder = 'Copied ' + it.copy; render(); };
      if (navigator.clipboard) navigator.clipboard.writeText(it.copy).then(done, done); else done();
      return;
    }
    if (it.ev && window.goatcounter && window.goatcounter.count) {
      try { window.goatcounter.count({ path: it.ev, title: 'Resume download', event: true }); } catch (e) { /* analytics is optional */ }
    }
    close();
    if (it.ext || newTab) { window.open(it.h, '_blank', 'noopener'); return; }
    if (it.h.charAt(0) === '#') {
      var target = document.querySelector(it.h);
      if (target) { target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); history.replaceState(null, '', it.h); return; }
    }
    window.location.href = it.h;
  }

  function open() {
    if (dlg.open) return;
    lastFocus = document.activeElement;
    input.value = ''; input.placeholder = 'Jump to anything…';
    render(); dlg.showModal(); input.focus();
  }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', function () { if (lastFocus && lastFocus.focus) lastFocus.focus(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });

  input.addEventListener('input', render);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(active, e.ctrlKey || e.metaKey); }
  });
  list.addEventListener('click', function (e) {
    var o = e.target.closest('.pal-o'); if (o) choose(+o.getAttribute('data-n'), e.ctrlKey || e.metaKey);
  });
  list.addEventListener('mousemove', function (e) {
    var o = e.target.closest('.pal-o'); if (!o) return;
    var n = +o.getAttribute('data-n'); if (n !== active) move(n - active);
  });

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault(); if (dlg.open) close(); else open();
    } else if (e.key === '/' && !dlg.open && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') && !(document.activeElement && document.activeElement.isContentEditable)) {
      e.preventDefault(); open();
    }
  });

  // Header buttons: a labeled one for desktop, an icon one for phones
  function button(cls, inner) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pal-btn ' + cls;
    b.setAttribute('aria-label', 'Search the site (' + keyLabel + ')');
    b.setAttribute('aria-haspopup', 'dialog');
    b.innerHTML = inner;
    b.addEventListener('click', open);
    return b;
  }
  var desk = button('pal-btn-d', SEARCH + '<span>Search</span><kbd>' + keyLabel + '</kbd>');
  var resumeBtn = document.querySelector('header .nav-links a.btn-s');
  var simpleNav = document.querySelector('header.top nav');
  if (resumeBtn) {
    resumeBtn.parentNode.insertBefore(desk, resumeBtn);
    var menuBtn = document.getElementById('rg-menu-btn');
    if (menuBtn) menuBtn.parentNode.insertBefore(button('pal-btn-m', SEARCH), menuBtn);
  } else if (simpleNav) {
    desk.classList.remove('pal-btn-d');
    desk.style.marginLeft = '8px';
    simpleNav.appendChild(desk);
  }
})();
