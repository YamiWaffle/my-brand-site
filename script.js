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

  /* ---- 聯絡表單 ---- */
  // 表單資料寫入 Google 試算表（Google Apps Script 網頁應用程式，程式碼在 google-apps-script/Code.gs）。
  // 部署後把網址（https://script.google.com/macros/s/……/exec）貼在下面。
  var SHEET_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyy74AR0ObvpoB8Dulv5eb94a9-Lmulyz2x6Xet7XgdYQVvLt9W9e2fP8HhxAldAXkObw/exec';
  // 送出失敗時，引導訪客改用 LinkedIn 聯絡
  var FALLBACK_URL = 'https://www.linkedin.com/in/james-chang-5a814413a/';

  var dialog = document.getElementById('contact-dialog');
  var contactBtn = document.querySelector('.contact-btn');
  var form = document.getElementById('contact-form');
  var statusEl = form.querySelector('.form-status');
  var submitBtn = form.querySelector('.submit-btn');
  var formView = dialog.querySelector('[data-view="form"]');
  var successView = dialog.querySelector('[data-view="success"]');
  var supportsDialog = typeof dialog.showModal === 'function';

  function openDialog() {
    setMenu(false);
    formView.hidden = false;
    successView.hidden = true;
    if (supportsDialog) dialog.showModal(); else dialog.setAttribute('open', '');
    root.classList.add('modal-open');
    window.setTimeout(function () { form.elements.name.focus(); }, 50);
  }
  function closeDialog() {
    if (supportsDialog && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
  }
  // 關閉後（含按 Esc）：解除背景鎖定、焦點回到「聯絡我」按鈕。未送出的內容會保留，再次開啟可繼續填寫。
  dialog.addEventListener('close', function () {
    root.classList.remove('modal-open');
    contactBtn.focus();
  });

  contactBtn.addEventListener('click', openDialog);
  dialog.querySelector('.dialog-close').addEventListener('click', closeDialog);
  dialog.querySelector('.dialog-done').addEventListener('click', closeDialog);

  // 點擊空白處（彈窗外的遮罩）關閉。按下與放開都在遮罩上才算，避免在輸入框內拖曳選字時誤關。
  var downOnBackdrop = false;
  dialog.addEventListener('pointerdown', function (e) { downOnBackdrop = e.target === dialog; });
  dialog.addEventListener('click', function (e) {
    if (e.target === dialog && downOnBackdrop) closeDialog();
    downOnBackdrop = false;
  });

  // 驗證
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  function setFieldError(input, msg) {
    var err = document.getElementById(input.id + '-err');
    if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    if (err) err.textContent = msg || '';
  }
  function validate() {
    var f = form.elements;
    var firstBad = null;
    var rules = [
      [f.name, f.name.value.trim() ? '' : '請填寫姓名'],
      [f.email, !f.email.value.trim() ? '請填寫 Email' : (EMAIL_RE.test(f.email.value.trim()) ? '' : 'Email 格式不正確')],
      [f.message, f.message.value.trim() ? '' : '請填寫訊息內容']
    ];
    rules.forEach(function (r) {
      setFieldError(r[0], r[1]);
      if (r[1] && !firstBad) firstBad = r[0];
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }
  // 使用者修正後即時清除錯誤提示
  ['name', 'email', 'message'].forEach(function (n) {
    form.elements[n].addEventListener('input', function () {
      if (this.getAttribute('aria-invalid') === 'true') setFieldError(this, '');
    });
  });

  function setStatus(html, isError) {
    statusEl.innerHTML = html;
    statusEl.classList.toggle('error', !!isError);
  }
  function showFailure() {
    setStatus('送出失敗，請稍後再試，或<a href="' + FALLBACK_URL + '" target="_blank" rel="noopener noreferrer">透過 LinkedIn 聯絡我</a>。', true);
  }
  function showSuccess() {
    form.reset();
    setStatus('');
    formView.hidden = true;
    successView.hidden = false;
    dialog.querySelector('.dialog-done').focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    setStatus('');
    if (!validate()) return;

    var f = form.elements;
    var data = {
      name: f.name.value.trim(),
      email: f.email.value.trim(),
      subject: f.subject.value.trim(),
      message: f.message.value.trim()
    };

    // 防機器人欄位被填寫：假裝成功，不實際送出
    if (f._honey.value) { showSuccess(); return; }

    if (!SHEET_ENDPOINT) {
      console.warn('[聯絡表單] 尚未設定 SHEET_ENDPOINT：請把 Google Apps Script 部署網址貼到 script.js。');
      showFailure();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = '送出中…';

    var controller = 'AbortController' in window ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (controller) controller.abort(); }, 15000);

    // 避開 CORS：Content-Type 用 text/plain（「簡單請求」，瀏覽器不發 OPTIONS 預檢；Apps Script 無法回應預檢）。
    // 不可改成 application/json，也不要加自訂標頭，否則會觸發預檢而被擋。
    // 內容仍是 JSON 字串，Apps Script 端用 e.postData.contents 解析。
    fetch(SHEET_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        subject: data.subject,
        message: data.message,
        page: window.location.href
      }),
      redirect: 'follow', // Apps Script 會 302 轉址到 googleusercontent.com 再回傳結果
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (!res.ok || json.ok !== true) throw new Error(json.error || ('HTTP ' + res.status));
        });
      })
      .then(showSuccess)
      .catch(showFailure)
      .then(function () {
        window.clearTimeout(timer);
        submitBtn.disabled = false;
        submitBtn.textContent = '送出';
      });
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
