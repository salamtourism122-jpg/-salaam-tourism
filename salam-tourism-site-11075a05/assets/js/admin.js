


(function () {
  'use strict';

  var API = '/api';
  var state = {
    bookings: [],
    threads: [],
    filter: '',
    threadId: null,
    lastSeen: { newBookings: 0, unread: 0 },
    timer: null
  };

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function api(path, opts) {
    opts = opts || {};
    var init = {
      method: opts.method || 'GET',
      headers: { 'Accept': 'application/json' },
      credentials: 'same-origin'
    };
    if (opts.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.body);
    }
    return fetch(API + path, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var e = new Error((data && (data.message || data.error)) || 'request failed');
          e.status = r.status;
          throw e;
        }
        return data;
      });
    });
  }
  function fmtDate(iso) {
    if (!iso) return '';
    try {
      var d = new Date(iso);
      return d.toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return iso; }
  }
  function fmtDay(v) {
    if (!v) return '';
    try {
      var d = new Date(v + 'T00:00:00');
      return d.toLocaleDateString('ar-EG', { day: '2-digit', month: 'long', year: 'numeric' });
    } catch (e) { return v; }
  }
  var STATUS = { new: 'جديد', confirmed: 'مؤكد', done: 'خلص', cancelled: 'ملغي' };

  
  function showLogin() {
    $('#loginView').hidden = false;
    $('#appView').hidden = true;
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }
  function showApp() {
    $('#loginView').hidden = true;
    $('#appView').hidden = false;
    loadBookings();
    loadThreads();
    poll();
    if (state.timer) clearInterval(state.timer);
    state.timer = setInterval(poll, 20000);
  }

  function login(password) {
    var btn = $('#loginBtn');
    var msg = $('#loginMsg');
    btn.disabled = true;
    msg.className = 'msg';
    msg.textContent = 'بندخل...';
    api('/auth/login', { method: 'POST', body: { password: password } })
      .then(function () {
        msg.textContent = '';
        $('#pw').value = '';
        showApp();
      })
      .catch(function (err) {
        msg.className = 'msg is-bad';
        if (err.status === 429) msg.textContent = 'محاولات كتير. استنى ربع ساعة وجرب تاني.';
        else if (err.status === 409) msg.textContent = err.message;
        else msg.textContent = 'الباسورد غلط.';
      })
      .then(function () { btn.disabled = false; });
  }

  
  function updateBadges(s) {
    var nb = s.new_bookings || 0;
    var um = s.unread_messages || 0;
    var total = nb + um;

    var bell = $('#bellDot');
    if (bell) { bell.hidden = total === 0; bell.textContent = total > 99 ? '99+' : String(total); }
    var tb = $('#tabBookings');
    if (tb) { tb.hidden = nb === 0; tb.textContent = nb; }
    var tm = $('#tabMessages');
    if (tm) { tm.hidden = um === 0; tm.textContent = um; }
    document.title = (total ? '(' + total + ') ' : '') + 'داشبورد — سلام للسياحة مصر';

    if (state.lastSeen.initialized) {
      var added = (nb > state.lastSeen.newBookings) || (um > state.lastSeen.unread);
      if (added && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification('سلام للسياحة', {
            body: 'عندك ' + nb + ' حجز جديد و' + um + ' رسالة مش مقروءة',
            tag: 'salam-owner',
            icon: '/icon-192.png'
          });
        } catch (e) {}
      }
    }
    state.lastSeen.initialized = true;
    state.lastSeen.newBookings = nb;
    state.lastSeen.unread = um;
  }

  function poll() {
    return api('/admin/summary')
      .then(function (s) {
        updateBadges(s);

        if (!$('#paneMessages').hidden) renderThreads(s.threads || []);
      })
      .catch(function (err) {
        if (err.status === 401) showLogin();
      });
  }

  
  function loadBookings() {
    var q = state.filter ? '?status=' + encodeURIComponent(state.filter) : '';
    return api('/admin/bookings' + q)
      .then(function (data) {
        state.bookings = data.bookings || [];
        renderBookings();
      })
      .catch(function (err) { if (err.status === 401) showLogin(); });
  }

  function renderBookings() {
    var box = $('#bookingList');
    var count = $('#bkCount');
    if (!box) return;
    box.innerHTML = '';
    var list = state.bookings;
    if (count) count.textContent = list.length ? '(' + list.length + ')' : '';
    if (!list.length) {
      box.appendChild(el('p', 'empty', 'مفيش حجوزات هنا لسه. أول ما حد يحجز من الموقع هيظهر هنا.'));
      return;
    }
    list.forEach(function (b) {
      var card = el('div', 'booking' + (b.status === 'new' ? ' is-new' : ''));

      var row = el('div', 'b-row');
      row.appendChild(el('span', 'b-name', b.name || 'بدون اسم'));
      row.appendChild(el('span', 'pill s-' + (b.status || 'new'), STATUS[b.status] || b.status || 'جديد'));
      row.appendChild(el('span', 'b-when', fmtDate(b.created_at)));
      card.appendChild(row);

      var meta = el('div', 'b-meta');
      if (b.phone) {
        var tel = el('a', 'pill', b.phone);
        tel.href = 'tel:' + b.phone;
        tel.dir = 'ltr';
        meta.appendChild(tel);
        var wa = el('a', 'pill', 'واتساب');
        wa.href = 'https://wa.me/' + b.phone.replace(/\D/g, '');
        wa.target = '_blank';
        wa.rel = 'noopener';
        meta.appendChild(wa);
      }
      if (b.date) meta.appendChild(el('span', 'pill', 'التاريخ: ' + fmtDay(b.date)));
      if (b.people) meta.appendChild(el('span', 'pill', 'أفراد: ' + b.people));
      if (b.service) meta.appendChild(el('span', 'pill', b.service));
      card.appendChild(meta);

      if (b.notes) card.appendChild(el('div', 'b-notes', b.notes));

      var actions = el('div', 'b-actions');
      [['confirmed', 'أكّد'], ['done', 'خلص'], ['cancelled', 'ألغي']].forEach(function (pair) {
        if (b.status === pair[0]) return;
        var btn = el('button', 'btn btn-ghost btn-sm', pair[1]);
        btn.type = 'button';
        btn.addEventListener('click', function () { setStatus(b.id, pair[0]); });
        actions.appendChild(btn);
      });
      actions.appendChild(el('span', 'spacer'));
      var del = el('button', 'btn btn-ghost btn-sm', 'مسح');
      del.type = 'button';
      del.style.color = 'var(--bad)';
      del.addEventListener('click', function () {
        if (!confirm('تمسح الحجز ده خالص؟')) return;
        api('/admin/bookings/' + b.id, { method: 'DELETE' }).then(loadBookings).catch(function () {});
      });
      actions.appendChild(del);
      card.appendChild(actions);

      box.appendChild(card);
    });
  }

  function setStatus(id, status) {
    api('/admin/bookings/' + id, { method: 'PATCH', body: { status: status } })
      .then(function () { loadBookings(); poll(); })
      .catch(function () {});
  }

  
  function loadThreads() {
    return api('/admin/threads')
      .then(function (data) { renderThreads(data.threads || []); })
      .catch(function (err) { if (err.status === 401) showLogin(); });
  }

  function renderThreads(threads) {
    state.threads = threads;
    var box = $('#threadList');
    var count = $('#msCount');
    if (!box) return;
    box.innerHTML = '';
    if (count) count.textContent = threads.length ? '(' + threads.length + ')' : '';
    if (!threads.length) {
      box.appendChild(el('p', 'empty', 'مفيش رسايل لسه.'));
      return;
    }
    threads.forEach(function (t) {
      var b = el('button', 'thread' + (t.id === state.threadId ? ' is-on' : ''));
      b.type = 'button';
      var top = el('div', 't-top');
      top.appendChild(el('span', 't-name', t.name || 'زائر'));
      if (t.unread_owner > 0) top.appendChild(el('span', 't-unread', t.unread_owner));
      top.appendChild(el('span', 't-time', fmtDate(t.last_at)));
      b.appendChild(top);
      b.appendChild(el('div', 't-prev', t.preview || ''));
      b.addEventListener('click', function () { openThread(t.id); });
      box.appendChild(b);
    });
  }

  function openThread(id) {
    state.threadId = id;
    $$('.thread').forEach(function (n) { n.classList.remove('is-on'); });
    api('/admin/threads/' + id)
      .then(function (data) {
        var t = data.thread || {};
        $('#convName').textContent = t.name || 'زائر';
        var phone = $('#convPhone');
        phone.innerHTML = '';
        if (t.phone) {
          var a = el('a', '', t.phone);
          a.href = 'tel:' + t.phone;
          a.dir = 'ltr';
          phone.appendChild(a);
        }
        var body = $('#convBody');
        body.innerHTML = '';
        (data.messages || []).forEach(function (m) {
          var bub = el('div', 'bub ' + (m.sender === 'owner' ? 'is-owner' : 'is-guest'));
          bub.appendChild(document.createTextNode(m.body));
          var t2 = document.createElement('time');
          t2.textContent = fmtDate(m.created_at);
          bub.appendChild(t2);
          body.appendChild(bub);
        });
        body.scrollTop = body.scrollHeight;
        $('#replyForm').hidden = false;
        $('#replyInput').focus();
        return api('/admin/threads/' + id + '/read', { method: 'POST' });
      })
      .then(function () { loadThreads(); poll(); })
      .catch(function () {});
  }

  function reply(text) {
    if (!state.threadId || !text) return;
    var input = $('#replyInput');
    input.value = '';
    api('/admin/threads/' + state.threadId + '/reply', { method: 'POST', body: { body: text } })
      .then(function (data) {
        var body = $('#convBody');
        var m = data.message;
        var bub = el('div', 'bub is-owner');
        bub.appendChild(document.createTextNode(m.body));
        var t = document.createElement('time');
        t.textContent = fmtDate(m.created_at);
        bub.appendChild(t);
        body.appendChild(bub);
        body.scrollTop = body.scrollHeight;
        loadThreads();
      })
      .catch(function () { input.value = text; });
  }

  
  function setTab(name) {
    $$('.tab').forEach(function (t) { t.classList.toggle('is-on', t.getAttribute('data-tab') === name); });
    ['bookings', 'messages', 'content', 'settings'].forEach(function (n) {
      var pane = $('#pane' + n.charAt(0).toUpperCase() + n.slice(1));
      if (pane) pane.hidden = n !== name;
    });
    if (name === 'messages') loadThreads();
    if (name === 'bookings') loadBookings();
  }

  
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    var host = location.hostname;
    if (location.protocol !== 'https:' && host !== 'localhost' && host !== '127.0.0.1') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  function setupInstall() {
    var btn = $('#installNav');
    var toast = $('#installToast');
    var text = $('#installText');
    var ib = $('#installBtn');
    var close = $('#installClose');
    if (!btn) return;

    function isStandalone() {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    }
    if (isStandalone()) { btn.hidden = true; return; }
    btn.hidden = false;

    var ua = navigator.userAgent;
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(ua);
    var isSafari = /^((?!chrome|android|crios|fxios|edgios).)*safari/i.test(ua);
    var isInApp = /Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|Snapchat|Twitter|musical_ly|TikTok|; wv\)/i.test(ua);

    var deferred = null;
    var timer = null;

    function steps() {
      if (isInApp) return 'أنت جوه متصفح تطبيق تاني. افتح الداشبورد في كروم أو سفاري، وبعدها اضغط «تثبيت» تاني.';
      if (isIOS) return isSafari
        ? 'اضغط زر المشاركة ⬆ تحت، وبعدها «إضافة إلى الشاشة الرئيسية».'
        : 'افتح الداشبورد في سفاري، وبعدها من زر المشاركة «إضافة إلى الشاشة الرئيسية».';
      if (isAndroid) return 'من قائمة كروم ⋮ فوق ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
      return 'من أيقونة التثبيت في شريط العنوان فوق، أو من قائمة المتصفح ⋮ ← «تثبيت التطبيق».';
    }

    function hideToast() {
      if (!toast) return;
      toast.classList.remove('is-in');
      window.setTimeout(function () { toast.hidden = true; }, 200);
    }

    function say(message) {
      if (!toast) return;
      if (text) text.textContent = message;
      if (ib) ib.hidden = !deferred;
      toast.hidden = false;
      requestAnimationFrame(function () { toast.classList.add('is-in'); });
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(hideToast, 12000);
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferred = e;
      btn.classList.add('is-ready');
      document.documentElement.setAttribute('data-install-prompt', 'ready');
    });

    window.addEventListener('appinstalled', function () {
      deferred = null;
      btn.hidden = true;
      hideToast();
    });

    function runPrompt() {
      if (!deferred) return false;
      var event = deferred;
      deferred = null;
      try {
        event.prompt();
        if (event.userChoice && event.userChoice.then) event.userChoice.then(function () {}, function () {});
        return true;
      } catch (err) {
        return false;
      }
    }

    btn.addEventListener('click', function () {
      if (runPrompt()) return;
      say(steps());
    });

    if (close) close.addEventListener('click', hideToast);
    if (ib) ib.addEventListener('click', function () {
      runPrompt();
      hideToast();
    });
  }

  function boot() {
    registerServiceWorker();
    setupInstall();

    var loginForm = $('#loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var pw = $('#pw').value;
        if (pw) login(pw);
      });
    }

    api('/auth/me')
      .then(function () { showApp(); })
      .catch(function () { showLogin(); });

    var logout = $('#logoutBtn');
    if (logout) logout.addEventListener('click', function () {
      api('/auth/logout', { method: 'POST' }).then(function () {
        state.threadId = null;
        showLogin();
      });
    });

    var bell = $('#bellBtn');
    if (bell) bell.addEventListener('click', function () {
      if (!('Notification' in window)) { alert('المتصفح ده مابيدعمش الإشعارات.'); return; }
      if (Notification.permission === 'granted') { alert('الإشعارات شغالة ✓'); return; }
      Notification.requestPermission().then(function (p) {
        if (p !== 'granted') alert('الإشعارات مرفوضة من إعدادات المتصفح.');
      });
    });

    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () { setTab(t.getAttribute('data-tab')); });
    });

    var filters = $('#bkFilters');
    if (filters) filters.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      state.filter = chip.getAttribute('data-status') || '';
      $$('.chip', filters).forEach(function (c) { c.classList.toggle('is-on', c === chip); });
      loadBookings();
    });

    var refresh = $('#refreshThreads');
    if (refresh) refresh.addEventListener('click', loadThreads);

    var replyForm = $('#replyForm');
    if (replyForm) replyForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('#replyInput').value.trim();
      if (v) reply(v);
    });

    var pwForm = $('#pwForm');
    if (pwForm) pwForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('#pwMsg');
      var cur = $('#pwCurrent').value;
      var next = $('#pwNext').value;
      msg.className = 'msg';
      msg.textContent = 'بنحفظ...';
      api('/auth/password', { method: 'POST', body: { current: cur, next: next } })
        .then(function () {
          msg.className = 'msg is-ok';
          msg.textContent = 'اتغيّر. ادخل بالباسورد الجديد.';
          setTimeout(showLogin, 1200);
        })
        .catch(function (err) {
          msg.className = 'msg is-bad';
          msg.textContent = err.status === 401 ? 'الباسورد الحالي غلط.' : (err.message || 'مش قادر أحفظ.');
        });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
