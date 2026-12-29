/* Pedestrian Cinematics prototype.
   Plain JavaScript, no build step, so the site opens straight from the folder (file://).
   Each page has a real address (/films/vengeance/); old #/ links are forwarded. Behaviour follows docs/Pedestrian_Cinematics_Design_Guide.md. */
(function () {
  'use strict';

  var D = window.PC_DATA;
  var main = document.getElementById('main');
  var header = document.getElementById('site-header');
  var curtain = document.getElementById('curtain');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STUDIO = 'Pedestrian Cinematics';
  var SECTION_NAMES = { films: 'Films', stills: 'Stills', '3d': '3D', sound: 'Sound', info: 'Info' };
  var SECTION_ITEMS = { films: D.films, stills: D.stills, '3d': D.threed, sound: D.sound };

  /* ---------- small helpers ---------- */
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.setAttribute('style', v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    (children || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  var ICON = {
    wave: '<svg class="wave-icon" viewBox="0 0 26 18" aria-hidden="true"><g stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><line x1="2" y1="7" x2="2" y2="11"/><line x1="6" y1="3" x2="6" y2="15"/><line x1="10" y1="1" x2="10" y2="17"/><line x1="14" y1="5" x2="14" y2="13"/><line x1="18" y1="2" x2="18" y2="16"/><line x1="22" y1="6" x2="22" y2="12"/></g></svg>',
    play: '<svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1.5v17L16.5 10z" fill="currentColor"/></svg>',
    pause: '<svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><rect x="1" y="1" width="4.5" height="16" fill="currentColor"/><rect x="10.5" y="1" width="4.5" height="16" fill="currentColor"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" stroke="currentColor" stroke-width="1.4"/></svg>',
    down: '<svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true"><path d="M2 2l8 8 8-8" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    left: '<svg width="14" height="24" viewBox="0 0 14 24" aria-hidden="true"><path d="M12 2L2 12l10 10" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    right: '<svg width="14" height="24" viewBox="0 0 14 24" aria-hidden="true"><path d="M2 2l10 10L2 22" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    prev: '<svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><path d="M2 1v14M16 1L5 8l11 7z" fill="currentColor" stroke="currentColor" stroke-width="1.2"/></svg>',
    next: '<svg width="18" height="16" viewBox="0 0 18 16" aria-hidden="true"><path d="M16 1v14M2 1l11 7-11 7z" fill="currentColor" stroke="currentColor" stroke-width="1.2"/></svg>'
  };
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function pad3(n) { return (n < 10 ? '00' : n < 100 ? '0' : '') + n; }
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + pad2(t % 60); }
  function store(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- routing ---------- */
  var ROOT = new URL(document.baseURI).pathname;
  function pathFor(route) {
    var clean = route.split('/').filter(Boolean).join('/');
    return ROOT + (clean ? clean + '/' : '');
  }
  // Links shared before the site had real addresses look like #/films/vengeance.
  function upgradeHash() {
    if (location.hash.indexOf('#/') !== 0) return false;
    history.replaceState(null, '', pathFor(location.hash.slice(2)));
    return true;
  }
  function parse() {
    var parts = location.pathname.slice(ROOT.length).replace(/index\.html$/, '').split('/').filter(Boolean);
    return { section: parts[0] || '', slug: parts[1] || '' };
  }
  var current = { section: null, cleanup: null, exhibition: null };
  var shownPath = null, firstLoad = true;

  function go() {
    var r = parse();
    shownPath = location.pathname;
    closeAllLayers(true);
    if (current.section === r.section && current.exhibition && r.slug && current.exhibition.scrollToSlug(r.slug)) return;
    var change = function () { render(r); };
    if (current.section === null || reduced) change();
    else {
      curtain.classList.add('is-down');
      setTimeout(function () { change(); requestAnimationFrame(function () { curtain.classList.remove('is-down'); }); }, 150);
    }
  }
  window.addEventListener('popstate', function () {
    if (upgradeHash() || location.pathname !== shownPath) go();
  });
  window.addEventListener('hashchange', function () { if (upgradeHash()) go(); });

  // Move between pages without reloading, so audio keeps playing.
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target) return;
    if (a.getAttribute('href') === '#main') { e.preventDefault(); main.focus(); return; }
    var url = new URL(a.href);
    if (url.origin !== location.origin || url.pathname.indexOf(ROOT) !== 0) return;
    e.preventDefault();
    if (url.pathname === location.pathname) return;
    history.pushState(null, '', url.pathname);
    go();
  });

  function render(r) {
    if (current.cleanup) current.cleanup();
    current = { section: r.section, cleanup: null, exhibition: null };
    main.innerHTML = '';
    document.querySelectorAll('.rail,.counter,.next').forEach(function (n) { n.remove(); });
    document.body.classList.toggle('is-info', r.section === 'info');
    setHeader(r.section);
    if (!r.section) return renderHome(r);
    if (r.section === 'info') return renderInfo();
    if (SECTION_ITEMS[r.section]) return renderExhibition(r.section, r.slug);
    renderNotFound();
  }

  function setHeader(section) {
    header.hidden = !section;
    header.classList.toggle('on-light', section === 'info');
    header.querySelectorAll('.site-nav a').forEach(function (a) {
      if (a.dataset.section === section) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    closeMenu();
    updateNowPlaying();
  }
  var menuBtn = document.getElementById('menu-toggle'), siteNav = document.getElementById('site-nav');
  function closeMenu() { siteNav.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); }
  menuBtn.addEventListener('click', function () {
    var open = !siteNav.classList.contains('is-open');
    siteNav.classList.toggle('is-open', open); menuBtn.setAttribute('aria-expanded', String(open));
  });

  /* ---------- Home: the cinematic portal ---------- */
  function renderHome() {
    document.title = STUDIO;
    var site = D.site;
    var credits = {
      films: 'I forgive you. / 2026', stills: D.stills[0] ? D.stills[0].title + ' / Stills' : 'Stills',
      '3d': D.threed[0] ? D.threed[0].title + ' / 3D' : '3D', sound: 'Light / Stills', info: 'Makai Nguyen'
    };
    var resting = h('img', { class: 'portal__layer', src: site.intro.resting, alt: '', 'aria-hidden': 'true' });
    var video = h('video', { class: 'portal__layer', src: site.intro.video, muted: true, playsinline: true, preload: 'auto', 'aria-hidden': 'true' });
    video.muted = true;
    // The resting scene: a seamless slow-motion loop of the embers shot. The still stays underneath
    // as the poster, and is all that shows when reduced motion is on.
    var loop = site.intro.loop && !reduced ? h('video', { class: 'portal__layer', src: site.intro.loop, muted: true, loop: true, playsinline: true, preload: 'auto', poster: site.intro.resting, 'aria-hidden': 'true' }) : null;
    if (loop) { loop.muted = true; loop.style.visibility = 'hidden'; }
    var previews = {};
    Object.keys(site.previews).forEach(function (k) {
      previews[k] = h('img', { class: 'portal__layer portal__preview', src: site.previews[k], alt: '', 'aria-hidden': 'true', loading: 'lazy' });
    });
    var nav = h('nav', { class: 'portal__nav', 'aria-label': 'Sections' }, ['films', 'stills', '3d', 'sound', 'info'].map(function (k) {
      return h('a', { href: pathFor(k), 'data-preview': k, text: SECTION_NAMES[k] });
    }));
    var credit = h('span', { class: 'portal__credit mono', 'data-when': 'revealed', text: site.intro.credit });
    var soundBtn = h('button', { class: 'portal__control', 'data-when': 'intro', html: ICON.wave + '<span>Experience with sound</span>' });
    var skipBtn = h('button', { class: 'portal__control', 'data-when': 'intro', text: 'Skip intro' });
    var replayBtn = h('button', { class: 'portal__control', 'data-when': 'revealed', html: ICON.wave + '<span>Replay with sound</span>' });
    var mark = h('a', { class: 'wordmark wordmark--compact portal__mark', href: ROOT, 'aria-label': STUDIO + ', home' }, [h('span', { text: 'Pedestrian' }), h('span', { text: 'Cinematics' })]);
    var skipIntro = store('pc_intro_seen_v1') || reduced;
    var portal = h('section', { class: 'portal', 'data-state': skipIntro ? 'revealed' : 'intro', 'aria-label': STUDIO }, [
      resting, loop, video
    ].filter(Boolean).concat(Object.keys(previews).map(function (k) { return previews[k]; })).concat([
      h('div', { class: 'portal__scrim' }),
      h('div', { class: 'portal__center' }, [
        h('h1', { class: 'wordmark wordmark--portal' }, [h('span', { text: 'Pedestrian' }), h('span', { text: 'Cinematics' })]),
        nav
      ]),
      h('div', { class: 'portal__foot' }, [h('div', {}, [soundBtn, credit]), h('div', {}, [skipBtn, replayBtn])]),
      mark
    ]));
    main.appendChild(portal);

    var state = 'intro', timer = null, audible = false;
    function showResting(on) {
      resting.style.visibility = on ? 'visible' : 'hidden';
      video.style.visibility = on ? 'hidden' : 'visible';
      if (!loop) return;
      if (!on) { loop.pause(); loop.style.visibility = 'hidden'; return; }
      loop.currentTime = 0;
      var p = loop.play();
      if (p && p.catch) p.catch(function () {});
    }
    // Swap to the loop only once it is actually playing, so the intro's last frame holds until then.
    if (loop) loop.addEventListener('playing', function () {
      if (state !== 'revealed') return;
      loop.style.visibility = 'visible'; video.style.visibility = 'hidden';
    });
    function reveal(useResting, slow) {
      clearTimeout(timer);
      if (useResting) { video.pause(); showResting(true); }
      portal.classList.toggle('is-slow', !!slow && !reduced);
      state = 'revealed'; portal.dataset.state = 'revealed'; audible = false;
      store('pc_intro_seen_v1', '1');
    }
    function startIntro(withSound) {
      clearTimeout(timer);
      if (withSound) audio.pause();
      state = 'intro'; portal.dataset.state = 'intro';
      hidePreviews();
      showResting(false);
      video.currentTime = 0;
      video.muted = !withSound; audible = !!withSound;
      soundBtn.innerHTML = ICON.wave + '<span>' + (withSound ? 'Mute' : 'Experience with sound') + '</span>';
      var p = video.play();
      if (p && p.catch) p.catch(function () { reveal(true); });
      timer = setTimeout(function () { if (video.paused || video.currentTime === 0) reveal(true); }, 2500);
    }
    video.addEventListener('playing', function () { clearTimeout(timer); });
    var REVEAL_AT = 7.72; // seconds into the intro: the glow after the blueberries, so everything settles before the embers shot at 10.51s
    // Checked every frame (timeupdate only fires about 4 times a second) so the reveal starts on time.
    var raf = 0;
    function watchEnd() {
      cancelAnimationFrame(raf);
      (function tick() {
        if (state !== 'intro') return;
        if (video.currentTime >= REVEAL_AT) { reveal(false, true); return; }
        raf = requestAnimationFrame(tick);
      })();
    }
    video.addEventListener('playing', watchEnd);
    video.addEventListener('ended', function () { if (state === 'intro') reveal(false, true); showResting(true); video.style.visibility = 'visible'; });
    video.addEventListener('error', function () { reveal(true); });
    soundBtn.addEventListener('click', function () {
      if (audible) { video.muted = !video.muted; soundBtn.querySelector('span').textContent = video.muted ? 'Unmute' : 'Mute'; }
      else startIntro(true);
    });
    skipBtn.addEventListener('click', function () { reveal(true); nav.querySelector('a').focus(); });
    replayBtn.addEventListener('click', function () { startIntro(true); });

    function hidePreviews() {
      Object.keys(previews).forEach(function (k) { previews[k].classList.remove('is-on'); });
      nav.querySelectorAll('a').forEach(function (a) { a.classList.remove('is-previewing'); });
      credit.textContent = site.intro.credit;
    }
    function preview(k) {
      if (state !== 'revealed') return;
      Object.keys(previews).forEach(function (p) { previews[p].classList.toggle('is-on', p === k); });
      nav.querySelectorAll('a').forEach(function (a) { a.classList.toggle('is-previewing', a.dataset.preview === k); });
      credit.textContent = credits[k];
    }
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('mouseenter', function () { preview(a.dataset.preview); });
      a.addEventListener('focus', function () { preview(a.dataset.preview); });
    });
    nav.addEventListener('mouseleave', hidePreviews);
    nav.addEventListener('focusout', function (e) { if (!nav.contains(e.relatedTarget)) hidePreviews(); });

    var seen = store('pc_intro_seen_v1');
    if (seen || reduced) { showResting(true); reveal(true); }
    else startIntro(false);

    current.cleanup = function () { clearTimeout(timer); cancelAnimationFrame(raf); video.pause(); if (loop) { loop.pause(); loop.removeAttribute('src'); loop.load(); } video.removeAttribute('src'); video.load(); };
  }

  /* ---------- Exhibitions (Films, Stills, 3D, Sound) ---------- */
  function renderExhibition(section, slug) {
    var items = SECTION_ITEMS[section];
    var start = 0;
    if (slug) {
      start = items.findIndex(function (it) { return it.slug === slug; });
      if (start < 0) return renderNotFound();
    }
    var settled = false, arriving = firstLoad;
    var ex = h('div', { class: 'ex' });
    main.appendChild(h('h1', { class: 'visually-hidden', text: SECTION_NAMES[section] }));
    main.appendChild(ex);
    var slides = items.map(function (it, i) {
      var s = buildSlide(section, it, i, items.length);
      ex.appendChild(s); return s;
    });

    var many = items.length > 1;
    var rail = h('div', { class: 'rail', role: 'group', 'aria-label': SECTION_NAMES[section] + ' navigation' });
    var counter = h('div', { class: 'counter mono', 'aria-hidden': 'true' });
    var nextBtn = h('button', { class: 'next', 'aria-label': 'Next', html: ICON.down, onclick: function () { scrollToIndex(active + 1); } });
    if (many) {
      items.forEach(function (it, i) {
        rail.appendChild(h('button', { 'aria-label': it.title, html: '<span></span>', onclick: function () { scrollToIndex(i); } }));
      });
      document.body.appendChild(rail); document.body.appendChild(counter); document.body.appendChild(nextBtn);
    }

    var active = -1;
    function setActive(i) {
      if (i === active || (!settled && i !== start)) return;
      var opening = !settled; settled = true;
      active = i;
      var it = items[i];
      rail.querySelectorAll('button').forEach(function (b, j) { b.setAttribute('aria-current', String(j === i)); });
      counter.textContent = pad2(i + 1) + ' / ' + pad2(items.length);
      nextBtn.hidden = i >= items.length - 1;
      // On arrival keep the page's own address and title; follow the visitor after that.
      if (opening) {
        if (!arriving) document.title = (slug ? it.title : SECTION_NAMES[section]) + ' | ' + STUDIO;
        return;
      }
      document.title = it.title + ' | ' + STUDIO;
      var target = pathFor(section + '/' + it.slug);
      if (location.pathname !== target) { history.replaceState(null, '', target); shownPath = target; }
    }
    function scrollToIndex(i, instant) {
      if (i < 0 || i >= slides.length) return;
      ex.scrollTo({ top: slides[i].offsetTop, behavior: instant || reduced ? 'auto' : 'smooth' });
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setActive(slides.indexOf(e.target)); });
    }, { root: ex, threshold: 0.6 });
    slides.forEach(function (s) { io.observe(s); });

    function onKey(e) {
      if (layers.length || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); scrollToIndex(active + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); scrollToIndex(active - 1); }
    }
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(function () { scrollToIndex(start, true); setActive(start); });

    current.exhibition = {
      scrollToSlug: function (s) { var i = items.findIndex(function (it) { return it.slug === s; }); if (i < 0) return false; scrollToIndex(i); return true; },
      scrollToIndex: scrollToIndex
    };
    current.cleanup = function () { io.disconnect(); document.removeEventListener('keydown', onKey); };
    if (section === 'sound') audio.sync();
  }

  // pos: crop focus (CSS object-position). posMobile: optional focus for tall phone screens.
  function artImage(src, cls, pos, alt, posMobile) {
    var img = h('img', { class: cls, src: src, alt: alt || '', loading: 'lazy', decoding: 'async' });
    if (pos) img.style.setProperty('--pos', pos);
    if (posMobile) img.style.setProperty('--pos-m', posMobile);
    return img;
  }

  function buildSlide(section, it, i) {
    var s = h('section', { class: 'slide', 'aria-label': it.title, 'data-slug': it.slug });
    var info = h('div', { class: 'slide__info' });

    if (section === 'films') {
      s.appendChild(artImage(it.cover, 'slide__art', it.coverPosition, 'Still from ' + it.title, it.coverPositionMobile));
      s.appendChild(h('div', { class: 'slide__scrim' }));
      if (it.video) s.appendChild(h('button', { class: 'watch', onclick: function () { openFilm(it, this); } }, [
        h('span', { class: 'watch__ring', html: ICON.play }), h('span', { text: 'Watch film' })
      ]));
      info.appendChild(h('h2', { class: 'slide__title slide__title--italic', text: it.title }));
      info.appendChild(h('p', { class: 'slide__meta mono', text: it.meta }));
      info.appendChild(exploreBtn('Explore project', function (b) { openFilmDrawer(it, b); }));
    }
    if (section === 'stills') {
      var stArt = artImage(it.cover, 'slide__art', it.coverPosition, it.title + ', cover photograph', it.coverPositionMobile);
      s.appendChild(stArt);
      s.appendChild(h('div', { class: 'slide__scrim' }));
      info.appendChild(h('h2', { class: 'slide__title', text: it.title }));
      info.appendChild(h('p', { class: 'slide__meta mono', text: it.meta }));
      var stBtn = exploreBtn('View collection', function (b) { openStillsDrawer(it, b); });
      info.appendChild(stBtn); linkArt(stArt, stBtn);
    }
    if (section === '3d') {
      var tdArt = artImage(it.cover, 'slide__art slide__art--contain', null, it.title + ', render');
      s.appendChild(tdArt);
      s.appendChild(h('div', { class: 'slide__scrim' }));
      info.appendChild(h('h2', { class: 'slide__title', text: it.title }));
      info.appendChild(h('p', { class: 'slide__meta mono', text: it.meta }));
      var tdBtn = exploreBtn('Explore character', function (b) { open3dDrawer(it, b); });
      if (it.teaser) {
        var tzBtn = h('button', { class: 'explore watch-inline' }, [
          h('span', { class: 'watch__ring', 'aria-hidden': 'true', html: ICON.play }), h('span', { text: 'Watch teaser' })
        ]);
        tzBtn.addEventListener('click', function () { openFilm(teaserItem(it), tzBtn); });
        info.appendChild(h('div', { class: 'slide__actions' }, [tzBtn, tdBtn]));
      } else info.appendChild(tdBtn);
      linkArt(tdArt, tdBtn);
    }
    if (section === 'sound') {
      if (it.background) s.appendChild(artImage(it.background, 'slide__art', null, ''));
      else s.appendChild(h('div', { class: 'fallback-art' }));
      s.appendChild(h('div', { class: 'slide__scrim', style: 'background:rgba(0,0,0,.42)' }));
      s.appendChild(buildRoom(it, i));
      info.appendChild(exploreBtn('Track details', function (b) { openSoundDrawer(it, b); }));
    }
    s.appendChild(info);
    return s;
  }

  /* Clicking the artwork opens the same layer as its link. For a contained
     image (3D) only the drawn render counts, not the dark space beside it. */
  function linkArt(img, btn) {
    img.classList.add('is-link');
    function onContent(e) {
      if (!img.classList.contains('slide__art--contain') || !img.naturalWidth) return true;
      var r = img.getBoundingClientRect(), k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
      var w = img.naturalWidth * k, hh = img.naturalHeight * k, x = r.left + (r.width - w) / 2, y = r.top + (r.height - hh) / 2;
      return e.clientX >= x && e.clientX <= x + w && e.clientY >= y && e.clientY <= y + hh;
    }
    img.addEventListener('mousemove', function (e) { img.classList.toggle('is-over', onContent(e)); });
    img.addEventListener('mouseleave', function () { img.classList.remove('is-over'); });
    img.addEventListener('click', function (e) { if (onContent(e)) btn.click(); });
  }

  function exploreBtn(label, fn) {
    var b = h('button', { class: 'explore' }, [h('span', { text: label }), h('span', { class: 'explore__plus', 'aria-hidden': 'true', text: '+' })]);
    b.addEventListener('click', function () { fn(b); });
    return b;
  }

  /* ---------- Sound: one shared audio controller ---------- */
  var audio = (function () {
    var el = new Audio(); el.preload = 'none';
    var slug = null;
    function track(s) { return D.sound.find(function (t) { return t.slug === s; }); }
    function sync() {
      document.querySelectorAll('.room').forEach(function (room) {
        var mine = room.dataset.slug === slug, playing = mine && !el.paused;
        var btn = room.querySelector('.room__play');
        btn.innerHTML = playing ? ICON.pause : ICON.play;
        btn.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + room.dataset.title);
        var t = track(room.dataset.slug);
        var cur = mine ? el.currentTime : 0, dur = (mine && el.duration) || t.duration;
        room.querySelector('.room__time').textContent = fmt(cur) + ' / ' + fmt(dur);
        var frac = dur ? cur / dur : 0, bars = room.querySelectorAll('.wave i');
        bars.forEach(function (b, k) { b.classList.toggle('is-played', mine && k / bars.length < frac); });
        room.querySelector('.wave').setAttribute('aria-valuenow', Math.round(frac * 100));
      });
      updateNowPlaying();
    }
    ['play', 'pause', 'timeupdate', 'ended', 'loadedmetadata'].forEach(function (ev) { el.addEventListener(ev, sync); });
    el.addEventListener('ended', function () { el.currentTime = 0; sync(); });
    return {
      el: el,
      get slug() { return slug; },
      toggle: function (s) {
        if (slug !== s) { var t = track(s); el.src = t.audio; slug = s; el.play(); }
        else if (el.paused) el.play(); else el.pause();
      },
      seek: function (s, frac) {
        if (slug !== s) { this.toggle(s); el.addEventListener('loadedmetadata', function once() { el.currentTime = frac * el.duration; el.removeEventListener('loadedmetadata', once); }); }
        else if (el.duration) el.currentTime = frac * el.duration;
      },
      pause: function () { el.pause(); },
      sync: sync,
      title: function () { var t = track(slug); return t ? t.title : ''; }
    };
  })();

  function buildRoom(it, i) {
    var bars = h('div', { class: 'wave', role: 'slider', tabindex: '0', 'aria-label': 'Seek ' + it.title, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' });
    it.peaks.forEach(function (p) { var b = document.createElement('i'); b.style.height = Math.max(3, p * 100) + '%'; bars.appendChild(b); });
    bars.addEventListener('click', function (e) { var r = bars.getBoundingClientRect(); audio.seek(it.slug, (e.clientX - r.left) / r.width); });
    bars.addEventListener('keydown', function (e) {
      if (audio.slug !== it.slug || !audio.el.duration) return;
      if (e.key === 'ArrowRight') { audio.el.currentTime += 5; e.preventDefault(); e.stopPropagation(); }
      if (e.key === 'ArrowLeft') { audio.el.currentTime -= 5; e.preventDefault(); e.stopPropagation(); }
    });
    var n = D.sound.length;
    var prev = h('button', { class: 'room__step', 'aria-label': 'Previous track', html: ICON.prev, disabled: i === 0, onclick: function () { current.exhibition.scrollToIndex(i - 1); } });
    var next = h('button', { class: 'room__step', 'aria-label': 'Next track', html: ICON.next, disabled: i === n - 1, onclick: function () { current.exhibition.scrollToIndex(i + 1); } });
    var play = h('button', { class: 'room__play', html: ICON.play, 'aria-label': 'Play ' + it.title, onclick: function () { audio.toggle(it.slug); } });
    return h('div', { class: 'room', 'data-slug': it.slug, 'data-title': it.title }, [
      h('h2', { class: 'room__title', text: it.title }),
      h('p', { class: 'room__meta mono', text: it.meta }),
      bars,
      h('div', { class: 'room__controls' }, [prev, play, h('span', { class: 'room__time mono', text: '0:00 / ' + fmt(it.duration) }), next])
    ]);
  }

  var np = document.getElementById('now-playing'), npToggle = document.getElementById('now-playing-toggle'), npTitle = document.getElementById('now-playing-title');
  function updateNowPlaying() {
    var show = audio && audio.slug && !audio.el.paused && current.section !== 'sound';
    np.hidden = !show;
    if (show) {
      npToggle.innerHTML = ICON.pause; npToggle.setAttribute('aria-label', 'Pause ' + audio.title());
      npTitle.textContent = audio.title(); npTitle.href = pathFor('sound/' + audio.slug);
    }
  }
  npToggle.addEventListener('click', function () { audio.pause(); });

  /* ---------- Layers: drawers and viewers ---------- */
  var layers = [];
  function trapFocus(container, e) {
    var f = container.querySelectorAll('a[href],button:not([disabled]),video,[tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function pushLayer(node, panel, trigger, onClose) {
    var entry = { node: node, panel: panel, trigger: trigger, onClose: onClose };
    layers.push(entry);
    main.inert = true; header.inert = true;
    layers.slice(0, -1).forEach(function (l) { l.node.inert = true; });
    document.body.appendChild(node);
    requestAnimationFrame(function () { node.classList.add('is-open'); var c = panel.querySelector('.close'); (c || panel).focus(); });
    return entry;
  }
  function popLayer(instant) {
    var l = layers.pop(); if (!l) return;
    if (l.onClose) l.onClose();
    l.node.classList.remove('is-open');
    var done = function () { l.node.remove(); };
    if (instant || reduced) done(); else setTimeout(done, 330);
    if (layers.length) { var top = layers[layers.length - 1]; top.node.inert = false; }
    else { main.inert = false; header.inert = false; }
    if (l.trigger && document.contains(l.trigger)) l.trigger.focus();
  }
  function closeAllLayers(instant) { while (layers.length) popLayer(instant); }
  document.addEventListener('keydown', function (e) {
    if (!layers.length) return;
    var top = layers[layers.length - 1];
    if (e.key === 'Escape') { e.preventDefault(); popLayer(); }
    else if (e.key === 'Tab') trapFocus(top.panel, e);
    else if (top.onKey) top.onKey(e);
  });

  var drawerCount = 0;
  function openDrawer(opts, trigger) {
    var id = 'drawer-title-' + (++drawerCount);
    var close = h('button', { class: 'close', 'aria-label': 'Close', html: ICON.close, onclick: function () { popLayer(); } });
    var body = h('div', { class: 'drawer__body' }, opts.modules.filter(Boolean));
    var panel = h('aside', { class: 'drawer' + (opts.wide ? ' drawer--wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id, tabindex: '-1' }, [
      h('div', { class: 'drawer__head' }, [
        h('div', {}, [
          h('p', { class: 'drawer__label mono', text: opts.label }),
          h('h2', { class: 'drawer__title' + (opts.italic ? ' drawer__title--italic' : ''), id: id, text: opts.title }),
          opts.date ? h('p', { class: 'drawer__date mono', text: opts.date }) : null
        ]),
        close
      ]),
      body
    ]);
    var scrim = h('div', { class: 'layer__scrim', onclick: function () { popLayer(); } });
    pushLayer(h('div', { class: 'layer' }, [scrim, panel]), panel, trigger);
  }

  function mod(label, content) { if (!content) return null; return h('section', { class: 'module' }, [label ? h('h3', { class: 'module__label mono', text: label }) : null, content]); }
  function descMod(it) {
    if (!it.description) return null;
    return mod(null, h('div', {}, [h('p', { text: it.description }), it.descriptionNote ? h('p', { class: 'note', text: it.descriptionNote }) : null]));
  }
  function creditsMod(list, label) {
    if (!list || !list.length) return null;
    var dl = h('dl', { class: 'credits' });
    list.forEach(function (c) { dl.appendChild(h('dt', { text: c[0] })); dl.appendChild(h('dd', { text: c[1] })); });
    return mod(label || 'Credits', dl);
  }
  function listMod(label, items) {
    if (!items || !items.length) return null;
    return mod(label, h('ul', { class: 'list' }, items.map(function (t) { return h('li', { text: t }); })));
  }
  function relatedMod(items) {
    if (!items || !items.length) return null;
    return mod('Related work', h('ul', { class: 'list related' }, items.map(function (r) {
      return h('li', {}, [h('a', { href: r.href, onclick: function () { closeAllLayers(true); } }, [r.label, h('span', { 'aria-hidden': 'true', text: '↗' })])]);
    })));
  }
  function sheet(items, cls, onOpen) {
    var wrap = h('div', { class: 'sheet ' + (cls || '') });
    items.forEach(function (p, i) {
      var r = (p.w && p.h) ? p.w / p.h : 16 / 9;
      var b = h('button', { style: '--r:' + r.toFixed(3), 'aria-label': 'Open image ' + (i + 1) + ' of ' + items.length }, [
        h('i', { 'aria-hidden': 'true' }), h('img', { src: p.thumb || p, alt: '', loading: 'lazy', decoding: 'async' })
      ]);
      b.addEventListener('click', function () { onOpen(i, b); });
      wrap.appendChild(b);
    });
    return wrap;
  }

  function openFilmDrawer(it, trigger) {
    openDrawer({ label: 'Films', title: it.title, italic: true, date: it.meta, modules: [
      descMod(it),
      creditsMod(it.credits),
      creditsMod(it.details, 'Details'),
      listMod('Recognition', it.recognition),
      relatedMod(it.related)
    ] }, trigger);
  }
  function openStillsDrawer(it, trigger) {
    openDrawer({ label: 'Stills', title: it.title, date: it.meta, wide: true, modules: [
      mod(null, sheet(it.photos, '', function (i, b) { openViewer(it.photos, i, it.title, b); })),
      descMod(it),
      creditsMod(it.credits)
    ] }, trigger);
  }
  /* A 3D character's teaser plays in the film player. */
  function teaserItem(it) {
    var t = it.teaser;
    return { title: it.title + ' / ' + t.title, video: t.video, poster: t.poster, videoNote: t.note, kind: 'teaser' };
  }
  function teaserMod(it) {
    if (!it.teaser) return null;
    var t = it.teaser;
    var b = h('button', { class: 'teaser-card', 'aria-label': 'Play ' + t.title + ', ' + t.duration }, [
      h('img', { src: t.thumb, alt: '', loading: 'lazy', decoding: 'async' }),
      h('span', { class: 'watch__ring', 'aria-hidden': 'true', html: ICON.play })
    ]);
    b.addEventListener('click', function () { openFilm(teaserItem(it), b); });
    return mod('Teaser', h('div', {}, [b, h('p', { class: 'teaser-card__meta mono', text: t.note + ' / ' + t.duration })]));
  }
  function open3dDrawer(it, trigger) {
    openDrawer({ label: '3D', title: it.title, date: it.meta, modules: [
      teaserMod(it),
      mod('Renders', sheet(it.renders, 'sheet--renders', function (i, b) { openViewer(it.renders, i, it.title, b); })),
      descMod(it),
      creditsMod(it.credits),
      relatedMod(it.related)
    ] }, trigger);
  }
  function openSoundDrawer(it, trigger) {
    openDrawer({ label: 'Sound', title: it.title, italic: it.slug === 'i-forgive-you', date: it.meta, modules: [
      descMod(it),
      creditsMod(it.credits),
      creditsMod([['Duration', fmt(it.duration)]], 'Details'),
      listMod('Recognition', it.recognition),
      relatedMod(it.related)
    ] }, trigger);
  }

  /* Photograph / render viewer */
  function openViewer(items, index, title, trigger) {
    var i = index;
    var img = h('img', { alt: '' });
    var count = h('span', { class: 'mono' });
    var prev = h('button', { class: 'viewer__arrow viewer__arrow--prev', 'aria-label': 'Previous image', html: ICON.left, onclick: function () { show(i - 1); } });
    var next = h('button', { class: 'viewer__arrow viewer__arrow--next', 'aria-label': 'Next image', html: ICON.right, onclick: function () { show(i + 1); } });
    var close = h('button', { class: 'close', 'aria-label': 'Close viewer', html: ICON.close, onclick: function () { popLayer(); } });
    var stage = h('div', { class: 'viewer__stage' }, [img, prev, next]);
    var panel = h('div', { class: 'viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': title + ' viewer', tabindex: '-1' }, [
      h('div', { class: 'viewer__top' }, [h('span', { class: 'mono', text: title }), close]),
      stage,
      h('div', { class: 'viewer__bottom' }, [count, h('span')])
    ]);
    function show(n) {
      if (n < 0 || n >= items.length) return;
      i = n;
      var it = items[i]; img.src = it.full || it;
      img.alt = title + ', image ' + (i + 1) + ' of ' + items.length;
      count.textContent = pad3(i + 1) + ' / ' + pad3(items.length);
      prev.hidden = i === 0; next.hidden = i === items.length - 1;
    }
    var x0 = null;
    stage.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
    });
    show(i);
    var entry = pushLayer(panel, panel, trigger);
    entry.onKey = function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1); }
    };
  }

  /* Film player */
  function openFilm(it, trigger) {
    audio.pause();
    var noun = it.kind === 'teaser' ? 'video' : 'film';
    var video = h('video', { src: it.video, controls: true, playsinline: true, preload: 'auto' });
    if (it.poster) video.setAttribute('poster', it.poster);
    var msg = h('p', { class: 'viewer__error', hidden: true, text: 'This ' + noun + ' did not load. Close the player and try again.' });
    var close = h('button', { class: 'close', 'aria-label': 'Close ' + noun, html: ICON.close, onclick: function () { popLayer(); } });
    var panel = h('div', { class: 'viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': it.title + ', ' + noun + ' player', tabindex: '-1' }, [
      h('div', { class: 'viewer__top' }, [h('span', { class: 'mono', text: it.title }), close]),
      h('div', { class: 'viewer__stage' }, [video, msg]),
      h('div', { class: 'viewer__bottom' }, [h('span', { class: 'mono', text: it.videoNote || '' }), h('span')])
    ]);
    video.addEventListener('error', function () { video.hidden = true; msg.hidden = false; });
    pushLayer(panel, panel, trigger, function () { video.pause(); video.removeAttribute('src'); video.load(); });
    var p = video.play(); if (p && p.catch) p.catch(function () {});
    video.addEventListener('play', function () { audio.pause(); });
  }

  /* ---------- Info ---------- */
  function renderInfo() {
    document.title = 'Info | ' + STUDIO;
    var I = D.info;
    var links = h('dd', { class: 'info__links' }, I.links.map(function (l) {
      return h('a', { href: l[1], target: '_blank', rel: 'noopener noreferrer' }, [l[0] + ' ', h('span', { 'aria-hidden': 'true', text: '↗' })]);
    }));
    main.appendChild(h('div', { class: 'info' }, [
      h('div', { class: 'info__text' }, [
        h('h1', { class: 'info__statement', text: I.statement || I.intro }),
        h('dl', { class: 'info__facts' }, [
          h('div', {}, [h('dt', { class: 'mono', text: 'Based in' }), h('dd', { text: I.location })]),
          h('div', {}, [h('dt', { class: 'mono', text: 'Contact' }), h('dd', {}, [h('a', { href: 'mailto:' + I.email, text: I.email })])]),
          h('div', {}, [h('dt', { class: 'mono', text: 'Elsewhere' }), links])
        ])
      ]),
      h('figure', { class: 'info__photo' }, [
        h('img', { src: I.portrait, alt: 'Makai Nguyen' }),
        h('figcaption', { class: 'mono', text: 'Makai Nguyen' })
      ])
    ]));
    main.scrollTop = 0; window.scrollTo(0, 0);
  }

  function renderNotFound() {
    document.title = 'Not found | ' + STUDIO;
    header.hidden = false;
    main.appendChild(h('div', { class: 'notfound' }, [h('div', {}, [
      h('h1', { class: 'slide__title', text: 'This page does not exist.' }),
      h('p', {}, [h('a', { href: ROOT, text: 'Return to the homepage' })])
    ])]));
  }

  upgradeHash();
  go();
  firstLoad = false;
})();
