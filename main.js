(() => {
  // Motion plays by default; the footer switch turns it off and remembers the choice
  const reduce = document.documentElement.classList.contains('calm');
  const mt = document.querySelector('.motion-toggle');
  if (mt) {
    mt.textContent = reduce ? 'Play motion' : 'Pause motion';
    mt.setAttribute('aria-pressed', String(reduce));
    mt.addEventListener('click', () => {
      try { localStorage.setItem('mv-motion', reduce ? 'on' : 'off'); } catch (e) {}
      location.reload();
    });
  }
  const fine = matchMedia('(pointer: fine)').matches;
  // Phones and tablets: keep the entrances, drop the scroll-scrubbed parallax and pinning
  const lite = matchMedia('(max-width: 1080px), (pointer: coarse)').matches;
  document.documentElement.classList.toggle('lite', lite);
  // Run a callback only while an element is on screen
  const whileVisible = (el, on, off) => {
    if (!el) return;
    new IntersectionObserver(([e]) => (e.isIntersecting ? on() : off()), { rootMargin: '100px 0px' }).observe(el);
  };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- ticket builder: real 2026 gate prices ---------- */
  const PRICES = {
    family: { both: 110, fri: 68, sat: 60 },
    adult:  { both: 50,  fri: 30, sat: 30 },
    child:  { both: 20,  fri: 12, sat: 10 },
    ride:   { both: 30,  fri: 30, sat: 30 },
  };
  const form = $('#builder');
  if (form) {
    const count = { family: 0, adult: 2, child: 1, ride: 0 };
    const totalEl = $('#total');
    const tip = $('#tip');
    const money = n => '$' + n.toLocaleString('en-AU');
    let shown = 0;
    const render = () => {
      const d = form.querySelector('input[name="day"]:checked').value;
      let sum = 0;
      for (const k in count) sum += count[k] * PRICES[k][d];
      $$('.row', form).forEach(r => { r.querySelector('output').textContent = count[r.dataset.k]; });
      if (window.gsap && !reduce && shown !== sum) {
        const o = { v: shown };
        gsap.to(o, { v: sum, duration: .45, ease: 'power2.out', onUpdate: () => { totalEl.textContent = money(Math.round(o.v)); } });
        gsap.fromTo(totalEl, { scale: 1.08 }, { scale: 1, duration: .4, ease: 'back.out(3)' });
      } else totalEl.textContent = money(sum);
      shown = sum;
      const swapped = 2 * PRICES.adult[d] + Math.min(count.child, 3) * PRICES.child[d];
      if (count.adult >= 2 && count.child >= 1 && PRICES.family[d] < swapped) {
        tip.textContent = `Swap two adults and up to three kids for a family pass and save ${money(swapped - PRICES.family[d])}.`;
      } else if (count.family + count.adult + count.child === 0) {
        tip.textContent = 'Under 4s get in free.';
      } else tip.textContent = '';
    };
    form.addEventListener('click', e => {
      const b = e.target.closest('button[data-d]');
      if (!b) return;
      const k = b.closest('.row').dataset.k;
      count[k] = Math.max(0, Math.min(20, count[k] + Number(b.dataset.d)));
      render();
    });
    form.addEventListener('change', render);
    render();
  }

  /* ---------- hero mosaic: each tile wipes up its next photo on its own clock (runs with or without GSAP) ---------- */
  let heroOn = true;
  whileVisible($('.hero'), () => { heroOn = true; }, () => { heroOn = false; });
  $$('.hero__media .htile').forEach((tile, t) => {
    const imgs = $$('img', tile), label = $('.htile__cap', tile);
    if (imgs.length < 2 || reduce) return;
    let cur = 0;
    const next = () => {
      if (!heroOn || document.hidden) return;
      const n = (cur + 1) % imgs.length;
      imgs.forEach(im => im.classList.remove('was'));
      imgs[cur].classList.replace('is-on', 'was');
      void imgs[n].offsetWidth;
      imgs[n].classList.add('is-on');
      label.classList.add('swap');
      setTimeout(() => { label.textContent = imgs[n].dataset.cap; void label.offsetWidth; label.classList.remove('swap'); }, 500);
      cur = n;
    };
    // staggered so only one tile changes at a time
    setTimeout(() => { next(); setInterval(next, 6000); }, 2600 + t * 2000);
  });

  /* ---------- enter: the picture follows the open section ---------- */
  const stack = $$('.enter__stack img');
  const cap = $('#enter-cap');
  const showPic = n => {
    stack.forEach((im, j) => im.classList.toggle('is-on', j === n));
    if (cap && stack[n]) cap.textContent = stack[n].dataset.cap;
  };
  $$('.bars details').forEach(d => {
    d.addEventListener('toggle', () => {
      if (d.open) {
        $$('.bars details').forEach(o => { if (o !== d) o.open = false; });
        showPic(Number(d.dataset.pic));
      }
    });
    d.querySelector('summary').addEventListener('mouseenter', () => fine && showPic(Number(d.dataset.pic)));
  });

  /* ---------- colour by chapter: header takes the ground and ink beneath it ---------- */
  const bar = $('#bar');
  const chapters = $$('main > section, footer');
  const dark = new Set(['program', 'foot', 'sponsors', 'ribbon', 'opener']);
  const groundOf = el => {
    for (const c of el.classList) if (dark.has(c)) return '#0a0a0a';
    const bg = getComputedStyle(el).backgroundColor;
    return bg === 'rgba(0, 0, 0, 0)' ? '#ffffff' : bg;
  };
  const setBar = el => {
    const light = el.dataset.ink === 'light';
    bar.style.setProperty('--hb', groundOf(el));
    bar.style.setProperty('--hi', light ? '#ffffff' : '#0a0a0a');
    const onRed = el.classList.contains('field-red');
    const onBlue = el.classList.contains('field-blue');
    bar.style.setProperty('--hb-btn', onRed ? '#0a0a0a' : onBlue ? '#f2401f' : '#2f5bff');
    bar.style.setProperty('--hb-btn-ink', onBlue ? '#0a0a0a' : '#ffffff');
  };
  const progress = $('.bar__progress');
  let lastY = scrollY, current = null, ticking = false;
  const update = () => {
    ticking = false;
    const y = bar.offsetHeight / 2;
    for (const el of chapters) {
      const r = el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { if (el !== current) { current = el; setBar(el); } break; }
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    // tuck the bar away while reading down, bring it back on the way up
    if (!reduce) bar.classList.toggle('is-hidden', scrollY > lastY && scrollY > innerHeight * 0.8 && !bar.contains(document.activeElement));
    lastY = scrollY;
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  update();

  /* ---------- contact: a picture follows the pointer over each row ---------- */
  const peek = $('#peek');
  if (peek && fine && !reduce) {
    const contact = $('.contact');
    let px = 0, py = 0, tx = 0, ty = 0, raf = 0;
    const loop = () => {
      px += (tx - px) * 0.16; py += (ty - py) * 0.16;
      peek.style.translate = `${px}px ${py}px`;
      raf = Math.abs(tx - px) + Math.abs(ty - py) > 0.5 ? requestAnimationFrame(loop) : 0;
    };
    contact.addEventListener('pointermove', e => {
      const r = contact.getBoundingClientRect();
      tx = e.clientX - r.left - peek.offsetWidth * 0.5;
      ty = e.clientY - r.top - peek.offsetHeight * 1.1;
      if (!raf) raf = requestAnimationFrame(loop);
    });
    $$('.addr__row').forEach(row => {
      row.addEventListener('pointerenter', () => { if (peek.getAttribute('src') !== row.dataset.peek) peek.src = row.dataset.peek; peek.classList.add('is-on'); });
      row.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
    });
  }

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduce) {
    $$('.magnet').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.25}px ${(e.clientY - r.top - r.height / 2) * 0.35}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = '0 0'; });
    });
  }

  /* ---------- sponsor marquee: CSS loop paused off screen ---------- */
  const trackEl = $('.track');
  whileVisible($('.band'), () => trackEl.classList.remove('is-off'), () => trackEl.classList.add('is-off'));

  /* ---------- sponsor logo rows: doubled so they loop, paused off screen ---------- */
  if (!reduce) $$('.logos').forEach(ul => {
    [...ul.children].forEach(li => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelector('img').alt = ''; ul.appendChild(c); });
    whileVisible(ul, () => ul.classList.remove('is-off'), () => ul.classList.add('is-off'));
  });

  /* ---------- ribbon: duplicate the row so it can loop ---------- */
  const row = $('.ribbon__row');
  if (row && !reduce) [...row.children].forEach(im => { const c = im.cloneNode(); c.alt = ''; c.setAttribute('aria-hidden', 'true'); row.appendChild(c); });

  /* ---------- split headings into words and letters ---------- */
  const split = el => {
    const words = el.textContent.split(/(\s+)/);
    const h = el.closest('h1, h2, h3');
    if (h && !h.hasAttribute('aria-label')) h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    el.innerHTML = words.map(w => /^\s+$/.test(w) ? w : `<span class="wd" aria-hidden="true">${[...w].map(c => `<span class="ch">${c}</span>`).join('')}</span>`).join('');
    return $$('.ch', el);
  };

  /* ---------- the motion layer ---------- */
  const go = () => {
    if (!window.gsap || !window.ScrollTrigger || reduce) {
      $$('.scene').forEach(sc => sc.classList.add('is-rest'));
      $('.logo-rows')?.classList.add('is-in');
      $$('.story mark').forEach(m => m.classList.remove('pre'));
      return;
    }
    gsap.registerPlugin(ScrollTrigger);
    // the mobile address bar showing and hiding should not re-measure every trigger
    ScrollTrigger.config({ ignoreMobileResize: true });
    const E = 'power3.out';
    // scroll-linked drift: desktop only
    const drift = (target, vars, trigger) => { if (!lite) gsap.to(target, { ...vars, ease: 'none', scrollTrigger: { start: 'top top', end: 'bottom top', scrub: true, ...trigger } }); };

    // Hero: letters rise, the photo panel wipes open
    const heroChars = $$('.hero__title .split').map(split).flat();
    const tl = gsap.timeline({ defaults: { ease: E } });
    tl.from(heroChars, { yPercent: 70, rotate: 8, opacity: 0, duration: .8, stagger: .025 })
      .from('.hero__when', { y: 30, opacity: 0, duration: .7 }, '-=.5')
      .from('.hero__foot > *', { y: 24, opacity: 0, duration: .6, stagger: .1 }, '-=.45')
      .from('.hero__media .htile', { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.1, stagger: .14, ease: 'expo.inOut' }, .1)
      .from('.hero__media .htile img.is-on', { scale: 1.3, duration: 1.6, stagger: .14, ease: 'expo.out' }, .3)
      .from('.htile__cap', { xPercent: -110, opacity: 0, duration: .5, stagger: .1 }, 1.1);
    drift('.htile--b', { y: -36 }, { trigger: '.hero' });
    drift('.htile--c', { y: 36 }, { trigger: '.hero' });
    drift('.hero__title', { yPercent: -30 }, { trigger: '.hero' });

    // Ribbon: drifts on its own, speeds up with the scroll
    const ribbon = $('.ribbon__row');
    if (ribbon) {
      const loop = gsap.to(ribbon, { xPercent: -50, duration: lite ? 45 : 60, ease: 'none', repeat: -1, paused: true });
      ScrollTrigger.create({
        trigger: '.ribbon', start: 'top bottom', end: 'bottom top',
        onToggle: s => (s.isActive ? loop.play() : loop.pause()),
        onUpdate: lite ? undefined : s => { gsap.to(loop, { timeScale: 1 + Math.min(Math.abs(s.getVelocity()) / 300, 6), duration: .2, overwrite: true }); gsap.to(loop, { timeScale: 1, duration: 1.2, delay: .2 }); },
      });
      gsap.from('.ribbon__row img', { yPercent: 30, opacity: 0, duration: .8, stagger: .05, ease: E, scrollTrigger: { trigger: '.ribbon', start: 'top 85%' } });
    }

    // Generic: letters of section headings
    $$('.stair .split, .tickets__h .split, .giant .split, .society h2 .split').forEach(el => {
      const chars = split(el);
      gsap.from(chars, { yPercent: 80, opacity: 0, rotate: 6, duration: .7, stagger: .02, ease: E, scrollTrigger: { trigger: el, start: 'top 88%' } });
    });

    // Fade-and-rise for blocks, staggered by section
    const rise = (sel, trigger, opts = {}) => {
      const els = $$(sel);
      if (!els.length) return;
      gsap.from(els, { y: 40, opacity: 0, duration: .8, stagger: .08, ease: E, ...opts, scrollTrigger: { trigger: trigger || els[0], start: 'top 85%' } });
    };
    rise('.intro__lead, .intro__note', '.intro__text');
    rise('.valley__intro p', '.valley');
    rise('.program__copy', '.program');
    rise('.builder, .prices', '.tickets__grid');
    rise('.enter__lead, .bars details', '.enter__col', { y: 24, stagger: .05 });
    rise('.grounds__foot > *', '.grounds__foot');
    rise('.story', '.society');
    rise('.sponsors__head > *', '.sponsors__text');
    gsap.from('.names li', { x: -24, opacity: 0, duration: .6, stagger: .04, ease: E, scrollTrigger: { trigger: '.names', start: 'top 85%' } });
    rise('.foot__mark, .foot__nav li, .foot__blocks, .foot__legal', '.foot__menu', { y: 30, stagger: .05 });

    // Pictures wipe open
    $$('.tickets__pic, .prices__pic, .enter__pic, .foot__pic').forEach(f => {
      gsap.fromTo(f, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: f, start: 'top 85%' } });
    });
    gsap.from('.price', { scale: 0, rotate: -12, duration: .9, ease: 'back.out(2)', scrollTrigger: { trigger: '.tickets__h', start: 'top 75%' } });

    // Intro: photos drift at different speeds and settle their zoom
    if (!lite) $$('.par').forEach(f => {
      gsap.to(f, { yPercent: Number(f.dataset.speed) * 100, ease: 'none', scrollTrigger: { trigger: '.intro', start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.to(f.querySelector('img'), { scale: 1, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'bottom center', scrub: true } });
    });
    else gsap.from('.intro__pics figure', { y: 40, opacity: 0, duration: .8, stagger: .12, ease: E, scrollTrigger: { trigger: '.intro__pics', start: 'top 88%' } });

    // The valley: pinned, scrolls sideways on wider screens
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1081px) and (pointer: fine)', () => {
      const track = $('.valley__track');
      const dist = () => track.scrollWidth - innerWidth;
      $('.valley').classList.add('is-live');
      const h = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.valley', start: 'top top', end: () => '+=' + dist(), pin: '.valley__pin', scrub: true, invalidateOnRefresh: true } });
      $$('.vcard').forEach(c => {
        gsap.fromTo(c.querySelector('.vcard__img img'), { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: c, containerAnimation: h, start: 'left right', end: 'right left', scrub: true } });
        gsap.from(c, { y: 80, rotate: 2, opacity: 0, duration: .8, ease: E, scrollTrigger: { trigger: c, containerAnimation: h, start: 'left 92%' } });
      });
      const vChars = split($('.valley__intro h2'));
      gsap.from(vChars, { yPercent: 80, opacity: 0, duration: .7, stagger: .015, ease: E, scrollTrigger: { trigger: '.valley', start: 'top 70%' } });
    });
    mm.add('(max-width: 680px)', () => {
      $$('.vcard').forEach(c => gsap.from(c, { y: 50, opacity: 0, duration: .8, ease: E, scrollTrigger: { trigger: c, start: 'top 88%' } }));
    });
    mm.add('(min-width: 681px) and (max-width: 1080px), (min-width: 681px) and (pointer: coarse)', () => {
      gsap.from('.valley__intro, .vcard', { x: 60, opacity: 0, duration: .8, stagger: .08, ease: E, scrollTrigger: { trigger: '.valley', start: 'top 75%' } });
    });

    // Program: the grounds photo settles, the slips are dealt up from the bottom
    if (!lite) gsap.fromTo('.program__bg', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.program', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    mm.add('(min-width: 681px)', () => {
      gsap.from('.slip', { y: 60, clipPath: 'inset(100% 0% 0% 0%)', duration: 1, stagger: .09, ease: 'expo.out', scrollTrigger: { trigger: '.program', start: 'top 70%' } });
    });
    mm.add('(max-width: 680px)', () => {
      gsap.from('.slip', { y: 40, opacity: 0, duration: .7, stagger: .06, ease: E, scrollTrigger: { trigger: '.slips', start: 'top 85%' } });
    });

    // Grounds tiles: drop onto the grid
    gsap.from('.tile', { scale: .82, rotate: () => gsap.utils.random(-6, 6), opacity: 0, duration: .7, ease: 'back.out(1.6)', stagger: { each: .05, from: 'start' }, scrollTrigger: { trigger: '.tiles', start: 'top 80%' } });

    // Society: highlighter marks fill in as the story is read
    $$('.story mark').forEach((m, i) => {
      ScrollTrigger.create({ trigger: m, start: 'top 80%', onEnter: () => setTimeout(() => m.classList.remove('pre'), i * 90) });
    });

    // The painting opens to the whole screen
    $('.opener').classList.add('is-live');
    const op = gsap.timeline(lite
      ? { defaults: { duration: 1.1, ease: 'expo.out' }, scrollTrigger: { trigger: '.opener', start: 'top 75%' } }
      : { scrollTrigger: { trigger: '.opener', start: 'top 85%', end: 'bottom 60%', scrub: .6 } });
    op.fromTo('.opener__frame', { clipPath: 'inset(18% 26% 18% 26%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none' })
      .fromTo('.opener__frame img', { scale: 1.25 }, { scale: 1, ease: 'none' }, 0)
      .from('.opener__h', { yPercent: 120, opacity: 0, ease: 'power2.out', duration: .35 }, .6);

    // Sponsor band leans with the scroll
    if (!lite) gsap.fromTo('.track', { skewX: 0 }, { skewX: -8, ease: 'none', scrollTrigger: { trigger: '.band', start: 'top bottom', end: 'bottom top', scrub: true } });
    // logo rows sweep in from opposite sides, then keep sliding on their own
    // (a CSS transition on transform, so it never fights the rows' own CSS loop on translate)
    ScrollTrigger.create({ trigger: '.logo-rows', start: 'top 90%', once: true, onEnter: () => $('.logo-rows').classList.add('is-in') });

    // Contact rows slide in from the left, one after another
    gsap.from('.addr__row', { xPercent: -8, opacity: 0, duration: .8, stagger: .08, ease: E, scrollTrigger: { trigger: '.addr', start: 'top 80%' } });

    // Footer fireworks: slow push in
    if (!lite) gsap.fromTo('.foot__pic img', { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });

    addEventListener('load', () => ScrollTrigger.refresh());
  };

  // Highlights start empty only when the script can fill them
  if (!reduce) $$('.story mark').forEach(m => m.classList.add('pre'));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  // If GSAP never arrives (offline), never leave the highlights empty
  setTimeout(() => { if (!window.gsap) { $$('.story mark').forEach(m => m.classList.remove('pre')); $('.logo-rows')?.classList.add('is-in'); } }, 3000);
})();
