(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var header = document.querySelector('.site-header');
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  var navLinks = nav.querySelectorAll('a');
  var toTop = document.querySelector('.to-top');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.getElementById('year').textContent = new Date().getFullYear();

  /* ---- 深色／淺色切換 ---- */
  var root = document.documentElement;
  var themeBtn = document.querySelector('.theme-toggle');
  var themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, save) {
    root.setAttribute('data-theme', theme);
    var next = theme === 'dark' ? '淺色' : '深色';
    themeBtn.setAttribute('aria-label', '切換為' + next + '配色');
    themeBtn.setAttribute('title', '切換為' + next + '配色');
    if (themeMeta) themeMeta.setAttribute('content', theme === 'dark' ? '#0d1117' : '#f7f8fa');
    if (save) { try { localStorage.setItem('theme', theme); } catch (e) {} }
  }
  applyTheme(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark', false);
  themeBtn.addEventListener('click', function () {
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
  });

  /* ---- 背景音樂開關（預設關閉，瀏覽器不允許未經操作自動播放） ---- */
  var audio = document.getElementById('bgm');
  var musicBtn = document.querySelector('.music-toggle');
  var pausedByHidden = false;

  function setMusicUI(playing) {
    musicBtn.setAttribute('aria-pressed', String(playing));
    var label = playing ? '暫停背景音樂' : '播放背景音樂';
    if (!playing && musicBtn.classList.contains('error')) label = '音樂載入失敗，點擊重試';
    musicBtn.setAttribute('aria-label', label);
    musicBtn.setAttribute('title', label);
  }
  audio.volume = 0.5;
  audio.addEventListener('playing', function () {
    musicBtn.classList.remove('loading', 'error');
    setMusicUI(true);
  });
  audio.addEventListener('pause', function () { setMusicUI(false); });
  audio.addEventListener('error', function () {
    musicBtn.classList.remove('loading');
    musicBtn.classList.add('error');
    setMusicUI(false);
  });

  musicBtn.addEventListener('click', function () {
    pausedByHidden = false;
    if (audio.paused) {
      musicBtn.classList.add('loading');
      musicBtn.classList.remove('error');
      var p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () { musicBtn.classList.remove('loading'); setMusicUI(false); });
      }
    } else {
      audio.pause();
    }
  });

  /* 切到其他分頁時暫停，回來後繼續 */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && !audio.paused) {
      pausedByHidden = true;
      audio.pause();
    } else if (!document.hidden && pausedByHidden) {
      pausedByHidden = false;
      audio.play().catch(function () {});
    }
  });

  /* ---- 行動版選單開關 ---- */
  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '關閉選單' : '開啟選單');
  }
  toggle.addEventListener('click', function () {
    setMenu(toggle.getAttribute('aria-expanded') !== 'true');
  });
  Array.prototype.forEach.call(navLinks, function (link) {
    link.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });
  document.addEventListener('click', function (e) {
    if (nav.classList.contains('open') && !nav.contains(e.target) && !toggle.contains(e.target)) {
      setMenu(false);
    }
  });
  window.addEventListener('resize', function () {
    if (window.innerWidth >= 960) setMenu(false);
  });

  /* ---- 捲動：header 樣式、回頂按鈕 ---- */
  var ticking = false;
  function onScroll() {
    var y = window.pageYOffset;
    header.classList.toggle('scrolled', y > 10);
    toTop.classList.toggle('show', y > 600);
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { window.requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();

  toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---- 數字計數動畫 ---- */
  function countUp(el) {
    var target = parseInt(el.getAttribute('data-target'), 10);
    if (reduceMotion) { el.textContent = target; return; }
    var start = null;
    var duration = 1200;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))); // easeOutCubic
      if (p < 1) window.requestAnimationFrame(step);
    }
    el.textContent = '0';
    window.requestAnimationFrame(step);
  }

  var reveals = document.querySelectorAll('.reveal');

  if (!('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(reveals, function (el) { el.classList.add('visible'); });
    return;
  }

  /* ---- 進場動畫 ---- */
  var revealObserver = new IntersectionObserver(function (entries, obs) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      Array.prototype.forEach.call(entry.target.querySelectorAll('.count'), countUp);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });

  var heroIndex = 0;
  Array.prototype.forEach.call(reveals, function (el) {
    if (el.closest('.hero')) el.style.transitionDelay = (heroIndex++ * 0.1) + 's';
    revealObserver.observe(el);
  });

  /* ---- 導覽列：高亮目前所在區塊 ---- */
  var sectionObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      Array.prototype.forEach.call(navLinks, function (a) {
        var active = a.getAttribute('href') === '#' + entry.target.id;
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });

  ['hero', 'about', 'experience', 'skills'].forEach(function (id) {
    var s = document.getElementById(id);
    if (s) sectionObserver.observe(s);
  });
})();
