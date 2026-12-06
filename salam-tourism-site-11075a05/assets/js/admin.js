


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
      if (b.service) {
        String(b.service).split('·').forEach(function (name) {
          var one = name.trim();
          if (one) meta.appendChild(el('span', 'pill', one));
        });
      }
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
    ['bookings', 'messages', 'stories', 'content', 'settings'].forEach(function (n) {
      var pane = $('#pane' + n.charAt(0).toUpperCase() + n.slice(1));
      if (pane) pane.hidden = n !== name;
    });
    if (name === 'messages') loadThreads();
    if (name === 'stories') loadStories();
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

  var STORY_MAX_PHOTO = 5 * 1024 * 1024;
  var STORY_MAX_VIDEO = 25 * 1024 * 1024;
  var STORY_MAX_SECONDS = 60;
  var STORY_MAX_ITEMS = 5;
  var STORY_TRIM_SOURCE_MAX = 400 * 1024 * 1024;

  function toArabic(n) {
    return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; });
  }
  function timeAgo(value) {
    if (!value) return '';
    var t = new Date(value).getTime();
    if (!t) return '';
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return m === 1 ? 'من دقيقة' : 'من ' + toArabic(m) + ' دقيقة';
    var h = Math.round(m / 60);
    if (h < 24) return h === 1 ? 'من ساعة' : (h === 2 ? 'من ساعتين' : 'من ' + toArabic(h) + ' ساعات');
    var d = Math.round(h / 24);
    return d === 1 ? 'من يوم' : 'من ' + toArabic(d) + ' أيام';
  }
  function storyMsg(text, kind) {
    var box = $('#storyMsg');
    if (!box) return;
    box.textContent = text || '';
    box.className = 'msg' + (kind ? ' is-' + kind : '');
  }
  function setProgress(value) {
    var bar = $('#storyProg');
    if (!bar) return;
    if (value === null) { bar.hidden = true; bar.firstChild.style.width = '0'; return; }
    bar.hidden = false;
    bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, value)) * 100) + '%';
  }
  function storyError(err) {
    var code = String((err && err.message) || '');
    if (code === 'too_large' || code === 'photo_large') return 'الملف كبير. الصورة لحد 5 ميجا والفيديو لحد 25 ميجا.';
    if (code === 'video_large') return 'الفيديو أكبر من 25 ميجا. قصّره أو صغّره وجرب تاني.';
    if (code === 'video_long' || code === 'duration_invalid') return 'الفيديو أطول من 60 ثانية.';
    if (code === 'type_invalid') return 'الصيغة دي مش مدعومة. صور JPG أو PNG، فيديو MP4.';
    if (code === 'kv_not_bound') return 'التخزين (KV) مش متظبط على Cloudflare.';
    if (code === 'image_invalid') return 'مش قادر أقرا الصورة دي. جرب صورة تانية.';
    if (code === 'video_invalid') return 'مش قادر أقرا الفيديو ده. جرب فيديو تاني.';
    if (code === 'video_huge') return 'الفيديو الأصلي أكبر من 400 ميجا. قصّره من الموبايل الأول.';
    if (code === 'unauthorized') return 'الجلسة انتهت. ادخل تاني.';
    return 'مش قادر أنشر. جرب تاني.';
  }

  function compressPhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1080 / img.naturalWidth, 1920 / img.naturalHeight);
        var w = Math.max(1, Math.round(img.naturalWidth * scale));
        var h = Math.max(1, Math.round(img.naturalHeight * scale));
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        function encode(quality) {
          canvas.toBlob(function (blob) {
            if (!blob) { reject(new Error('image_invalid')); return; }
            if (blob.size > STORY_MAX_PHOTO && quality > 0.5) { encode(0.55); return; }
            resolve(blob);
          }, 'image/jpeg', quality);
        }
        encode(0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image_invalid')); };
      img.src = url;
    });
  }

  function videoInfo(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = function () { var d = v.duration || 0; URL.revokeObjectURL(url); resolve(d); };
      v.onerror = function () { URL.revokeObjectURL(url); resolve(0); };
      v.src = url;
    });
  }

  function prepareFile(file) {
    var type = String(file.type || '').toLowerCase();
    if (type.indexOf('video/') === 0) {
      return videoInfo(file).then(function (d) {
        if (!d) return Promise.reject(new Error('video_invalid'));
        if (d > STORY_MAX_SECONDS + 0.5) {
          if (file.size > STORY_TRIM_SOURCE_MAX) return Promise.reject(new Error('video_huge'));
          return { trim: true, file: file, duration: d };
        }
        if (file.size > STORY_MAX_VIDEO) return Promise.reject(new Error('video_large'));
        return { blob: file, kind: 'video', duration: Math.round(d * 10) / 10 };
      });
    }
    if (type.indexOf('image/') !== 0) return Promise.reject(new Error('type_invalid'));
    return compressPhoto(file).then(function (blob) {
      if (blob.size > STORY_MAX_PHOTO) return Promise.reject(new Error('photo_large'));
      return { blob: blob, kind: 'photo', duration: 0 };
    });
  }

  function uploadMedia(blob, kind, duration, onProgress) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', API + '/admin/stories/media');
      xhr.setRequestHeader('X-Story-Kind', kind);
      xhr.setRequestHeader('X-Story-Duration', String(duration || 0));
      xhr.upload.onprogress = function (e) {
        if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
      };
      xhr.onload = function () {
        var data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch (e) {}
        if (xhr.status >= 200 && xhr.status < 300 && data.id) resolve(data.id);
        else if (xhr.status === 401) { showLogin(); reject(new Error('unauthorized')); }
        else reject(new Error(data.error || data.message || 'upload_failed'));
      };
      xhr.onerror = function () { reject(new Error('network')); };
      xhr.send(blob);
    });
  }

  function pickStories(files) {
    var list = Array.prototype.slice.call(files || []);
    if (list.length > STORY_MAX_ITEMS) {
      list = list.slice(0, STORY_MAX_ITEMS);
      storyMsg('أقصى حاجة ' + toArabic(STORY_MAX_ITEMS) + ' ملفات في الستوري الواحد.', 'bad');
    } else {
      storyMsg('');
    }
    state.storyFiles = list;
    var box = $('#storyPicked');
    if (!box) return;
    box.innerHTML = '';
    box.hidden = !list.length;
    list.forEach(function (file) {
      var cell = el('div', 'picked');
      var type = String(file.type || '');
      if (type.indexOf('video/') === 0) {
        var v = document.createElement('video');
        v.src = URL.createObjectURL(file);
        v.muted = true;
        v.preload = 'metadata';
        v.setAttribute('playsinline', '');
        v.addEventListener('loadedmetadata', function () { try { v.currentTime = 0.1; } catch (e) {} });
        cell.appendChild(v);
        cell.appendChild(el('span', 'k', 'فيديو'));
      } else {
        var img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        img.alt = '';
        cell.appendChild(img);
        cell.appendChild(el('span', 'k', 'صورة'));
      }
      box.appendChild(cell);
    });
  }

  function publishStory() {
    var files = state.storyFiles || [];
    var btn = $('#storyPublish');
    if (!files.length) { storyMsg('اختار صورة أو فيديو الأول.', 'bad'); return; }
    var caption = ($('#storyCaption').value || '').trim();
    var link = ($('#storyLink').value || '').trim();
    btn.disabled = true;
    setProgress(0);
    storyMsg('بنجهز الملفات...');
    var ids = [];
    var chain = Promise.resolve();
    files.forEach(function (file, index) {
      chain = chain.then(function () {
        return prepareFile(file).then(function (prepared) {
          if (!prepared.trim) return prepared;
          storyMsg('الفيديو أطول من ٦٠ ثانية — اختار الجزء اللي ينزل.');
          return openTrimmer(prepared.file, prepared.duration).then(function (out) {
            if (!out) return Promise.reject(new Error('trim_cancelled'));
            if (out.blob.size > STORY_MAX_VIDEO) return Promise.reject(new Error('video_large'));
            return out;
          });
        }).then(function (prepared) {
          storyMsg('بنرفع ' + toArabic(index + 1) + ' من ' + toArabic(files.length) + '...');
          return uploadMedia(prepared.blob, prepared.kind, prepared.duration, function (p) {
            setProgress((index + p) / files.length);
          });
        }).then(function (id) { ids.push(id); });
      });
    });
    chain
      .then(function () {
        storyMsg('بننشر...');
        return api('/admin/stories', { method: 'POST', body: { caption: caption, link: link, items: ids } });
      })
      .then(function () {
        $('#storyCaption').value = '';
        $('#storyLink').value = '';
        $('#storyFile').value = '';
        state.storyFiles = [];
        pickStories([]);
        setProgress(1);
        storyMsg('اتنشر ✓ بيظهر على الموقع على طول.', 'ok');
        loadStories();
        window.setTimeout(function () { setProgress(null); }, 1200);
      })
      .catch(function (err) {
        setProgress(null);
        if (err && err.message === 'trim_cancelled') { storyMsg('اتلغى الاقتطاع، مفيش حاجة اتنشرت.'); return; }
        storyMsg(storyError(err), 'bad');
      })
      .then(function () { btn.disabled = false; });
  }

  function loadStories() {
    return api('/admin/stories')
      .then(function (data) { renderStories(data.stories || []); })
      .catch(function (err) { if (err.status === 401) showLogin(); });
  }

  function renderStories(list) {
    var box = $('#storyList');
    if (!box) return;
    box.innerHTML = '';
    var count = $('#stCount');
    if (count) count.textContent = list.length ? '(' + toArabic(list.length) + ' منشور)' : '';
    if (!list.length) {
      box.appendChild(el('p', 'empty', 'مفيش ستوري منشور دلوقتي. اللي تنشره بيختفي لوحده بعد 24 ساعة.'));
      return;
    }
    list.forEach(function (story) {
      var item = story.items && story.items[0];
      var row = el('div', 'story-item');
      if (item) {
        if (item.kind === 'video') {
          var v = document.createElement('video');
          v.src = item.url + '#t=0.5';
          v.muted = true;
          v.preload = 'metadata';
          v.setAttribute('playsinline', '');
          v.addEventListener('loadedmetadata', function () { try { v.currentTime = 0.1; } catch (e) {} });
          row.appendChild(v);
        } else {
          var img = document.createElement('img');
          img.src = item.url;
          img.alt = '';
          img.loading = 'lazy';
          row.appendChild(img);
        }
      }
      var body = el('span', 'si-body');
      body.appendChild(el('span', 'si-cap', story.caption || 'بدون كلام'));
      var parts = [timeAgo(story.created_at), toArabic(story.views || 0) + ' مشاهدة'];
      if (story.items && story.items.length > 1) parts.push(toArabic(story.items.length) + ' مقاطع');
      else if (item) parts.push(item.kind === 'video' ? 'فيديو' : 'صورة');
      body.appendChild(el('span', 'si-meta', parts.join(' · ')));
      row.appendChild(body);

      var del = el('button', 'si-del');
      del.type = 'button';
      del.setAttribute('aria-label', 'مسح');
      del.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M6 7h12l-1 13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 7Zm3-3h6l1 2h4v2H4V6h4l1-2Z"/></svg>';
      del.addEventListener('click', function () {
        if (!confirm('تمسح الستوري ده؟')) return;
        api('/admin/stories/' + story.id, { method: 'DELETE' })
          .then(loadStories)
          .catch(function (err) { storyMsg(storyError(err), 'bad'); });
      });
      row.appendChild(del);
      box.appendChild(row);
    });
  }

  var trim = { open: false, file: null, url: null, duration: 0, start: 0, end: 60, resolve: null, busy: false };

  function fmtClock(sec) {
    var s = Math.max(0, Math.round(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' + r : String(r));
  }
  function trimMsg(text, kind) {
    var box = $('#trimMsg');
    if (!box) return;
    box.textContent = text || '';
    box.className = 'msg' + (kind ? ' is-' + kind : '');
  }
  function setTrimProgress(value) {
    var bar = $('#trimProg');
    if (!bar) return;
    if (value === null) { bar.hidden = true; bar.firstChild.style.width = '0'; return; }
    bar.hidden = false;
    bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, value)) * 100) + '%';
  }
  function pickVideoMime() {
    if (!window.MediaRecorder) return '';
    var list = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
    }
    return '';
  }
  function layoutTrim() {
    var win = $('#trimWindow');
    if (!win || !trim.duration) return;
    var span = Math.max(0.1, trim.end - trim.start);
    win.style.width = (span / trim.duration * 100) + '%';
    win.style.left = (trim.start / trim.duration * 100) + '%';
    var a = $('#trimStart');
    var b = $('#trimEnd');
    var t = $('#trimTotal');
    if (a) a.textContent = fmtClock(trim.start);
    if (b) b.textContent = fmtClock(trim.end);
    if (t) t.textContent = 'المجموع ' + fmtClock(trim.duration);
  }
  function setTrimStart(value) {
    var max = Math.max(0, trim.duration - STORY_MAX_SECONDS);
    trim.start = Math.max(0, Math.min(max, value));
    trim.end = Math.min(trim.duration, trim.start + STORY_MAX_SECONDS);
    layoutTrim();
  }
  function bindTrimDrag() {
    var bar = $('#trimBar');
    var win = $('#trimWindow');
    if (!bar || !win) return;
    var drag = null;
    win.addEventListener('pointerdown', function (e) {
      if (trim.busy) return;
      drag = { x: e.clientX, start: trim.start, w: bar.getBoundingClientRect().width || 1 };
      try { win.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    win.addEventListener('pointermove', function (e) {
      if (!drag) return;
      setTrimStart(drag.start + ((e.clientX - drag.x) / drag.w) * trim.duration);
    });
    win.addEventListener('pointerup', function () { drag = null; });
    win.addEventListener('pointercancel', function () { drag = null; });
    bar.addEventListener('click', function (e) {
      if (trim.busy || e.target === win) return;
      var r = bar.getBoundingClientRect();
      setTrimStart(((e.clientX - r.left) / (r.width || 1)) * trim.duration - STORY_MAX_SECONDS / 2);
    });
  }
  function openTrimmer(file, duration) {
    return new Promise(function (resolve) {
      var modal = $('#trimModal');
      var video = $('#trimVideo');
      if (!modal || !video) { resolve(null); return; }
      if (trim.url) URL.revokeObjectURL(trim.url);
      trim.open = true;
      trim.file = file;
      trim.duration = duration;
      trim.resolve = resolve;
      trim.busy = false;
      trim.url = URL.createObjectURL(file);
      video.src = trim.url;
      modal.hidden = false;
      setTrimStart(0);
      setTrimProgress(null);
      trimMsg('');
      var ok = $('#trimOk');
      if (ok) ok.disabled = false;
    });
  }
  function closeTrimmer(result) {
    var modal = $('#trimModal');
    var video = $('#trimVideo');
    if (modal) modal.hidden = true;
    if (video) { try { video.pause(); } catch (e) {} video.removeAttribute('src'); video.load(); }
    if (trim.url) { URL.revokeObjectURL(trim.url); trim.url = null; }
    trim.open = false;
    trim.busy = false;
    var done = trim.resolve;
    trim.resolve = null;
    if (done) done(result || null);
  }
  function previewTrim() {
    var video = $('#trimVideo');
    if (!video || trim.busy) return;
    video.pause();
    video.currentTime = trim.start;
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }
  function processTrim() {
    var video = $('#trimVideo');
    if (!video || trim.busy) return;
    var mime = pickVideoMime();
    if (!mime) { trimMsg('المتصفح ده مش قادر يقتطع الفيديو. جرّب من كروم.', 'bad'); return; }
    trim.busy = true;
    var ok = $('#trimOk');
    if (ok) ok.disabled = true;
    var start = trim.start;
    var end = trim.end;
    var span = Math.max(0.5, end - start);
    video.pause();
    trimMsg('بنعالج المقطع...');
    setTrimProgress(0);

    var w = video.videoWidth || 720;
    var h = video.videoHeight || 1280;
    var scale = Math.min(1, 1080 / w, 1920 / h);
    var cw = Math.max(2, Math.round(w * scale));
    var ch = Math.max(2, Math.round(h * scale));
    var canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext('2d');
    var stream = canvas.captureStream(30);
    try {
      var media = video.captureStream ? video.captureStream() : (video.mozCaptureStream ? video.mozCaptureStream() : null);
      if (media) media.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
    } catch (e) {}
    var bits = Math.min(4000000, Math.floor((23 * 1024 * 1024 * 8) / span));
    var rec;
    try {
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bits });
    } catch (e) {
      trim.busy = false;
      if (ok) ok.disabled = false;
      setTrimProgress(null);
      trimMsg('المتصفح ده مش قادر يقتطع الفيديو. جرّب من كروم.', 'bad');
      return;
    }
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    var stopped = new Promise(function (res) { rec.onstop = res; });
    var finished = false;

    function finish() {
      if (finished) return;
      finished = true;
      video.pause();
      try { rec.stop(); } catch (e) {}
      stopped.then(function () {
        var blob = new Blob(chunks, { type: mime.split(';')[0] });
        setTrimProgress(1);
        trimMsg('خلصنا. بنرفع...', 'ok');
        window.setTimeout(function () {
          closeTrimmer({ blob: blob, kind: 'video', duration: Math.round(span * 10) / 10 });
        }, 250);
      });
    }

    video.currentTime = start;
    var seeked = new Promise(function (res) {
      video.addEventListener('seeked', res, { once: true });
      window.setTimeout(res, 1500);
    });
    seeked.then(function () {
      if (!trim.open) return;
      rec.start(500);
      var playing = video.play();
      if (playing && playing.catch) playing.catch(function () {});
      var step = function () {
        if (!trim.open || finished) return;
        if (video.currentTime >= end || video.ended) { finish(); return; }
        try { ctx.drawImage(video, 0, 0, cw, ch); } catch (e) {}
        var pct = Math.min(1, (video.currentTime - start) / span);
        setTrimProgress(pct);
        trimMsg('بنعالج المقطع... ' + Math.round(pct * 100) + '%');
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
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

    var storyFile = $('#storyFile');
    if (storyFile) storyFile.addEventListener('change', function () { pickStories(storyFile.files); });
    var storyPublish = $('#storyPublish');
    if (storyPublish) storyPublish.addEventListener('click', publishStory);
    var storyRefresh = $('#stRefresh');
    if (storyRefresh) storyRefresh.addEventListener('click', loadStories);

    bindTrimDrag();
    var trimOk = $('#trimOk');
    if (trimOk) trimOk.addEventListener('click', processTrim);
    var trimCancel = $('#trimCancel');
    if (trimCancel) trimCancel.addEventListener('click', function () { if (!trim.busy) closeTrimmer(null); });
    var trimPlay = $('#trimPlay');
    if (trimPlay) trimPlay.addEventListener('click', previewTrim);
    var trimVideo = $('#trimVideo');
    if (trimVideo) trimVideo.addEventListener('timeupdate', function () {
      if (!trim.busy && trim.open && trimVideo.currentTime >= trim.end - 0.05) trimVideo.pause();
    });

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
