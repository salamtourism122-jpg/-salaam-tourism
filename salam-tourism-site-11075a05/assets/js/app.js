




(function () {
  'use strict';

  var API = '/api';

  
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pick(obj, path) {
    var v = obj;
    path.split('.').forEach(function (k) { v = v == null ? null : v[k]; });
    return v;
  }
  function isObject(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(base, extra) {
    if (!isObject(extra)) return extra === undefined ? base : extra;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(extra).forEach(function (k) {
      out[k] = isObject(extra[k]) && isObject(out[k]) ? merge(out[k], extra[k]) : extra[k];
    });
    return out;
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
          var err = new Error(data && data.error ? data.error : 'request failed');
          err.status = r.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }
  function fmtTime(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    } catch (e) { return ''; }
  }

  
  var ICONS = {
    shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v6c0 4.2 2.9 7.7 7 9 4.1-1.3 7-4.8 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    car: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15.5 5.6 10A3 3 0 0 1 8.5 8h7a3 3 0 0 1 2.9 2L20 15.5"/><path d="M3.5 15.5h17v3.5a1 1 0 0 1-1 1H19a1 1 0 0 1-1-1v-.5H6v.5a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1v-3.5Z"/><path d="M6.5 18h.01M17.5 18h.01"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s6.5-5.4 6.5-10a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.6" r="2.4"/></svg>',
    family: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-2.9 2.8-4.5 5.5-4.5S13.9 16.1 14.5 19"/><circle cx="17" cy="10" r="2.4"/><path d="M15.6 14.6c2.4.2 4.2 1.7 4.9 4.4"/></svg>',
    hotel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V7.5L12 4l8 3.5V20"/><path d="M9 20v-5h6v5"/><path d="M4 20h16"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5V20H4v-8.5Z"/><path d="M9.5 20v-5h5v5"/></svg>',
    visa: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="3.5" width="15" height="17" rx="2"/><circle cx="12" cy="11" r="2.6"/><path d="M8.5 17.5h7"/></svg>',
    pyramid: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 19h19"/><path d="M7.5 19 12 7l4.5 12"/><path d="M13.5 15.5h5"/></svg>',
    compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m15.4 8.6-2.1 5-5 2.1 2.1-5 5-2.1Z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8c1.2 2.4 3.2 4.4 5.6 5.6l1.9-1.9c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.5.6.6 0 1 .4 1 1V19c0 .6-.4 1-1 1C10.6 20 4 13.4 4 5.4c0-.6.4-1 1-1h3.1c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.5.1.4 0 .8-.2 1l-1.9 1.9Z"/></svg>',
    location: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s6.5-5.4 6.5-10a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.6" r="2.4" fill="#0a0a0b"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path fill="none" stroke="currentColor" stroke-width="1.6" d="M12 7.5V12l3 2"/></svg>'
  };

  
  function render(C) {
    if (!C) return;

    $$('[data-bind]').forEach(function (target) {
      var value = pick(C, target.getAttribute('data-bind'));
      if (value == null || value === '') return;
      target.textContent = value;
    });

    var wa = C.contact && C.contact.whatsapp ? 'https://wa.me/' + C.contact.whatsapp : null;
    var tel = C.contact && C.contact.phone_link ? 'tel:' + C.contact.phone_link : null;
    if (wa) $$('[data-link="wa"]').forEach(function (a) { a.setAttribute('href', wa); });
    if (tel) $$('[data-link="tel"]').forEach(function (a) { a.setAttribute('href', tel); });

    var mark = $('.brand-mark');
    if (mark && C.brand && C.brand.logo) {
      mark.innerHTML = '';
      var logo = el('img');
      logo.src = C.brand.logo;
      logo.alt = (C.brand.name || '') + ' logo';
      mark.appendChild(logo);
      mark.classList.add('has-logo');
    }

    var heroMedia = $('.hero-media');
    if (heroMedia && C.hero && C.hero.image) heroMedia.style.backgroundImage = 'url("' + C.hero.image + '")';

    if (C.seo) {
      if (C.seo.title) document.title = C.seo.title;
      var desc = $('meta[name="description"]');
      if (desc && C.seo.description) desc.setAttribute('content', C.seo.description);
    }

    var points = $('#heroPoints');
    if (points && C.hero && C.hero.points) {
      points.innerHTML = '';
      C.hero.points.forEach(function (t) { points.appendChild(el('li', null, t)); });
    }

    var services = $('#servicesGrid');
    if (services && C.services && C.services.items) {
      services.innerHTML = '';
      C.services.items.forEach(function (item) {
        var card = el('article', 'card reveal');
        var ib = el('span', 'icon');
        ib.innerHTML = ICONS[item.icon] || ICONS.pin;
        card.appendChild(ib);
        card.appendChild(el('h3', null, item.title));
        card.appendChild(el('p', null, item.text));
        services.appendChild(card);
      });
    }

    var prices = $('#pricesGrid');
    if (prices && C.prices) {
      prices.innerHTML = '';
      var list = C.prices.items || [];
      var priceSection = $('#prices');
      if (!list.length) {
        if (priceSection) priceSection.hidden = true;
        $$('a[href="#prices"]').forEach(function (a) { a.hidden = true; });
      } else {
        if (priceSection) priceSection.hidden = false;
        $$('a[href="#prices"]').forEach(function (a) { a.hidden = false; });
        list.forEach(function (item) {
          var card = el('article', 'price reveal');
          var main = el('div', 'price-main');
          main.appendChild(el('h3', null, item.title));
          if (item.detail) main.appendChild(el('p', null, item.detail));
          card.appendChild(main);
          card.appendChild(el('span', 'price-value', item.price || 'حسب الطلب'));
          prices.appendChild(card);
        });
      }
    }

    var dests = $('#destGrid');
    if (dests && C.destinations && C.destinations.items) {
      dests.innerHTML = '';
      C.destinations.items.forEach(function (item) {
        var card = el('article', 'dest reveal');
        var head = el('div', 'dest-head');
        var ib = el('span', 'dest-icon');
        ib.innerHTML = ICONS[item.icon] || ICONS.compass;
        head.appendChild(ib);
        head.appendChild(el('h3', null, item.title));
        card.appendChild(head);
        var chips = el('ul', 'chips');
        (item.chips || []).forEach(function (c) { chips.appendChild(el('li', null, c)); });
        card.appendChild(chips);
        dests.appendChild(card);
      });
    }

    var stays = $('#stayGrid');
    if (stays && C.stays && C.stays.items) {
      stays.innerHTML = '';
      C.stays.items.forEach(function (item, i) {
        var fig = el('figure', 'stay');
        fig.setAttribute('data-slot', 'stay' + (i + 1));
        var img = el('img');
        img.src = item.image || ('assets/img/stay' + (i + 1) + '.jpg');
        img.alt = item.alt || item.title || '';
        img.loading = 'lazy';
        fig.appendChild(img);
        var empty = el('div', 'stay-empty');
        empty.setAttribute('aria-hidden', 'true');
        empty.appendChild(el('span', 'stay-plus', '+'));
        fig.appendChild(empty);
        fig.appendChild(el('figcaption', null, item.title));
        stays.appendChild(fig);
      });
    }

    var ticks = $('#whyTicks');
    if (ticks && C.why && C.why.ticks) {
      ticks.innerHTML = '';
      C.why.ticks.forEach(function (t) { ticks.appendChild(el('li', null, t)); });
    }

    var facts = $('#contactFacts');
    if (facts && C.contact) {
      facts.innerHTML = '';
      [
        { icon: 'phone', label: 'الهاتف', value: C.contact.phone_display, ltr: true },
        { icon: 'location', label: 'المكان', value: C.contact.address },
        { icon: 'calendar', label: 'الحجز', value: C.contact.booking }
      ].forEach(function (r) {
        if (!r.value) return;
        var li = el('li');
        var ib = el('span', 'cf-icon');
        ib.innerHTML = ICONS[r.icon];
        li.appendChild(ib);
        var wrap = el('span');
        wrap.appendChild(el('strong', null, r.label));
        var val = el('span', null, r.value);
        if (r.ltr) val.setAttribute('dir', 'ltr');
        wrap.appendChild(val);
        li.appendChild(wrap);
        facts.appendChild(li);
      });
    }

    settleStays();
    observeReveals();
  }

  
  function settleStays() {
    $$('.stay').forEach(function (fig) {
      var img = fig.querySelector('img');
      if (!img) return;
      var settle = function () {
        var ok = img.complete && img.naturalWidth > 0;
        fig.classList.toggle('is-empty', !ok);
      };
      img.addEventListener('load', settle);
      img.addEventListener('error', settle);
      settle();
    });
  }

  var revealObserver = null;
  function observeReveals() {
    var items = $$('.reveal');
    if (!items.length) return;
    if (revealObserver) revealObserver.disconnect();
    if ('IntersectionObserver' in window) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      items.forEach(function (n) { revealObserver.observe(n); });
    } else {
      items.forEach(function (n) { n.classList.add('is-visible'); });
    }
    window.setTimeout(function () {
      items.forEach(function (n) { n.classList.add('is-visible'); });
    }, 1400);
  }

  


  var BASE = {
  "brand": {
    "name": "سلام للسياحة مصر",
    "line1": "سلام للسياحة",
    "line2": "مصر",
    "mark": "س",
    "tagline": "راحة بالك هدفنا",
    "logo": ""
  },
  "contact": {
    "phone_display": "011 2526 3770",
    "phone_link": "+201125263770",
    "whatsapp": "201125263770",
    "address": "القاهرة، مصر",
    "booking": "مسبق ومرن، في أي وقت"
  },
  "seo": {
    "title": "سلام للسياحة مصر — راحة بالك هدفنا",
    "description": "سلام للسياحة مصر: تنقلات داخل وخارج القاهرة، سائق خاص ومرشد، سيارات حديثة، حجز فنادق وشقق وفيلات، ورحلات عائلية وجماعية."
  },
  "hero": {
    "badge": "ثقة واحترافية في كل رحلة",
    "title": "راحة بالك",
    "highlight": "هدفنا",
    "subtitle": "سواق خاص ومرشد، عربيات حديثة، وتنقلات داخل القاهرة وخارجها. احجز في أي وقت، وإحنا نرتّب الباقي.",
    "image": "assets/img/hero.jpg",
    "points": [
      "سائق خاص ومرشد",
      "سيارات حديثة",
      "حجز مسبق ومرن"
    ],
    "cta": "احجز واتساب"
  },
  "services": {
    "kicker": "خدماتنا",
    "heading": "كل اللي تحتاجه الرحلة في مكان واحد",
    "intro": "من أول ما توصل لحد آخر يوم، إحنا معاك خطوة بخطوة.",
    "items": [
      {
        "icon": "shield",
        "title": "سائق خاص ومرشد",
        "text": "خبرة وأمان في كل مشوار."
      },
      {
        "icon": "clock",
        "title": "حجز مسبق ومرن",
        "text": "في أي وقت تحتاجنا."
      },
      {
        "icon": "car",
        "title": "سيارات حديثة",
        "text": "مريحة ونظيفة."
      },
      {
        "icon": "pin",
        "title": "رحلات داخل وخارج القاهرة",
        "text": "برامج على مقاسك."
      },
      {
        "icon": "family",
        "title": "رحلات عائلية وجماعية",
        "text": "بأفضل الأسعار."
      },
      {
        "icon": "hotel",
        "title": "حجز فنادق القاهرة",
        "text": "فنادق مختارة في القاهرة."
      },
      {
        "icon": "home",
        "title": "حجز شقق وفيلات",
        "text": "إقامة خاصة براحتك."
      },
      {
        "icon": "visa",
        "title": "تأشيرات ومواصلات",
        "text": "إجراءاتك من غير وجع دماغ."
      }
    ]
  },
  "prices": {
    "kicker": "الأسعار",
    "heading": "أسعار واضحة من غير مفاجآت",
    "intro": "كل سعر بيتحدد على حسب الرحلة وعدد الأيام والأشخاص.",
    "items": []
  },
  "destinations": {
    "kicker": "وجهاتنا",
    "heading": "من الأهرامات للساحل",
    "intro": "دي أمثلة على الوجهات اللي بنظّمها. قولنا عايز تروح فين وإحنا نرتّب الباقي.",
    "items": [
      {
        "icon": "pyramid",
        "title": "داخل القاهرة",
        "chips": [
          "الأهرامات وأبو الهول",
          "المتحف المصري الكبير",
          "خان الخليلي",
          "قلعة صلاح الدين"
        ]
      },
      {
        "icon": "compass",
        "title": "خارج القاهرة",
        "chips": [
          "الإسكندرية",
          "الفيوم",
          "عين السخنة",
          "الساحل الشمالي"
        ]
      }
    ]
  },
  "stays": {
    "kicker": "الإقامة",
    "heading": "استمتع بإقامة فاخرة وتنقل راقي في القاهرة",
    "intro": "شقق وفيلات مختارة، وعربية معاك من المطار لحد باب المكان.",
    "note": "الصور الحقيقية للشقق والفيلا هتتحط قريبًا. المدير يقدر يرفعها من لوحة التحكم.",
    "items": [
      {
        "title": "شقة فاخرة",
        "image": "assets/img/stay1.jpg",
        "alt": "شقة فاخرة"
      },
      {
        "title": "فيلا بمسبح خاص",
        "image": "assets/img/stay2.jpg",
        "alt": "فيلا بمسبح خاص"
      },
      {
        "title": "إقامة عائلية",
        "image": "assets/img/stay3.jpg",
        "alt": "إقامة عائلية"
      },
      {
        "title": "إطلالة الأهرامات",
        "image": "assets/img/stay4.jpg",
        "alt": "إطلالة الأهرامات"
      }
    ]
  },
  "why": {
    "kicker": "ليه إحنا",
    "heading": "ثقة واحترافية في كل رحلة",
    "intro": "مش مجرد توصيلة. بنجهّز لك اليوم كله: السواق، المرشد، العربية، والإقامة.",
    "ticks": [
      "سائق خاص ومرشد بخبرة وأمان",
      "سيارات حديثة مريحة ونظيفة",
      "حجز مسبق ومرن في أي وقت",
      "رحلات عائلية وجماعية بأفضل الأسعار"
    ],
    "badge_title": "ثقة واحترافية",
    "badge_sub": "في كل رحلة"
  },
  "contact_section": {
    "kicker": "تواصل",
    "heading": "للحجز والاستفسار",
    "intro": "كلّمنا على واتساب أو اتصل بينا، ونرتّب لك الرحلة من أول مكالمة.",
    "cta": "احجز واتساب"
  },
  "footer": {
    "line": "ثقة واحترافية في كل رحلة",
    "copyright": "© 2026 سلام للسياحة مصر"
  }
};

  function loadContent() {
    return api('/content')
      .then(function (overrides) {
        if (overrides && Object.keys(overrides).length) return merge(BASE, overrides);
        return BASE;
      })
      .catch(function () { return BASE; });
  }

  
  function bootPage() {
    var header = $('.site-header');
    var onScroll = function () {
      if (!header) return;
      header.classList.toggle('is-stuck', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    var toggle = $('#navToggle');
    var nav = $('#nav');
    if (toggle && nav) {
      toggle.addEventListener('click', function () {
        var open = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      nav.addEventListener('click', function (e) {
        if (e.target.tagName === 'A') {
          nav.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
        }
      });
    }

    settleStays();
    observeReveals();

    loadContent().then(function (content) {
      if (content) render(content);
    });
  }

  
  function bootBooking() {
    var modal = $('#bookingModal');
    var form = $('#bookingForm');
    var msg = $('#bkMsg');
    var submit = $('#bkSubmit');
    if (!modal || !form) return;

    var lastFocus = null;

    function open() {
      lastFocus = document.activeElement;
      modal.hidden = false;
      document.body.style.overflow = 'hidden';
      var first = form.querySelector('input[name="name"]');
      if (first) window.setTimeout(function () { first.focus(); }, 60);
    }
    function close() {
      modal.hidden = true;
      document.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    $$('[data-open="booking"]').forEach(function (b) { b.addEventListener('click', open); });
    $$('[data-close="booking"]').forEach(function (b) { b.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) close();
    });

    var dateInput = form.querySelector('input[name="date"]');
    if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);

    $$('.sk-chip', form).forEach(function (chip) {
      var box = chip.querySelector('input');
      if (!box) return;
      chip.classList.toggle('is-on', box.checked);
      box.addEventListener('change', function () { chip.classList.toggle('is-on', box.checked); });
    });

    function setMsg(text, kind) {
      if (!msg) return;
      msg.textContent = text;
      msg.className = 'sk-note' + (kind ? ' is-' + kind : '');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {
        name: (form.name.value || '').trim(),
        phone: (form.phone.value || '').trim(),
        date: (form.date.value || '').trim(),
        people: (form.people.value || '').trim(),
        service: $$('input[name="service"]:checked', form).map(function (n) { return n.value; }).join(' · '),
        notes: (form.notes.value || '').trim()
      };
      if (data.name.length < 2) return setMsg('اكتب اسمك الأول.', 'bad');
      if (data.phone.replace(/\D/g, '').length < 8) return setMsg('اكتب رقم موبايل صحيح.', 'bad');
      if (!data.service) return setMsg('اختار خدمة واحدة على الأقل.', 'bad');

      submit.disabled = true;
      setMsg('بنبعت الحجز...');
      api('/bookings', { method: 'POST', body: data })
        .then(function () {
          form.reset();
          if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);
          setMsg('وصل الحجز ✓ هنكلمك على ' + data.phone + ' في أقرب وقت.', 'ok');
        })
        .catch(function (err) {
          var wa = 'https://wa.me/201125263770?text=' + encodeURIComponent(
            'حجز جديد: ' + data.name + ' — ' + data.phone + ' — ' + data.service + ' — ' + data.date
          );
          if (msg) {
            msg.className = 'sk-note is-bad';
            msg.innerHTML = '';
            msg.appendChild(document.createTextNode('النت قطع والإرسال مافيش. '));
            var a = document.createElement('a');
            a.href = wa;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = 'ابعت نفس الحجز على واتساب';
            a.style.color = 'var(--yellow)';
            msg.appendChild(a);
          }
        })
        .then(function () { submit.disabled = false; });
    });
  }

  
  function bootChat() {
    var panel = $('#chatPanel');
    var btn = $('#chatBtn');
    var body = $('#chatBody');
    var msgs = $('#chatMsgs');
    var intro = $('#chatIntro');
    var form = $('#chatForm');
    var input = $('#chatInput');
    var nameInput = $('#chatName');
    var phoneInput = $('#chatPhone');
    var status = $('#chatStatus');
    if (!panel || !btn || !form) return;

    var KEY = 'salam.chat.v1';
    var store = null;
    try { store = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { store = null; }
    if (!store || typeof store !== 'object') store = { threadId: null, token: null, name: '', phone: '' };
    function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }

    var lastId = 0;
    var poll = null;
    var open = false;
    var seenOwner = 0;

    function bubble(m) {
      var isOwner = m.sender === 'owner';
      var b = el('div', 'sk-msg ' + (isOwner ? 'is-owner' : 'is-guest'));
      b.appendChild(document.createTextNode(m.body));
      if (m.created_at) {
        var t = document.createElement('time');
        t.textContent = (isOwner ? 'سلام للسياحة · ' : '') + fmtTime(m.created_at);
        b.appendChild(t);
      }
      msgs.appendChild(b);
      body.scrollTop = body.scrollHeight;
    }

    function addAll(list) {
      (list || []).forEach(function (m) {
        if (m.id && m.id <= lastId) return;
        if (m.id) lastId = Math.max(lastId, m.id);
        if (m.sender === 'owner') seenOwner += 1;
        bubble(m);
      });
    }

    function setStatus(text) { if (status) status.textContent = text; }

    function refresh() {
      if (!store.threadId || !store.token) return Promise.resolve();
      return api('/chat/messages?threadId=' + encodeURIComponent(store.threadId) +
        '&token=' + encodeURIComponent(store.token) + '&after=' + lastId)
        .then(function (data) {
          addAll(data.messages);
          setStatus('متاحين نرد عليك');
        })
        .catch(function () { setStatus('النت ضعيف... بنحاول تاني'); });
    }

    function startPolling() {
      if (poll) return;
      poll = window.setInterval(function () { if (open) refresh(); }, 8000);
    }

    function openPanel() {
      open = true;
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      if (store.name && nameInput) nameInput.value = store.name;
      if (store.phone && phoneInput) phoneInput.value = store.phone;
      if (store.threadId) {
        if (intro) intro.hidden = true;
        refresh();
      }
      startPolling();
      window.setTimeout(function () { input.focus(); }, 80);
      body.scrollTop = body.scrollHeight;
    }
    function closePanel() {
      open = false;
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }

    btn.addEventListener('click', function () { open ? closePanel() : openPanel(); });
    var closeBtn = $('#chatClose');
    if (closeBtn) closeBtn.addEventListener('click', closePanel);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = (input.value || '').trim();
      if (!text) return;
      var name = (nameInput && nameInput.value || store.name || '').trim();
      var phone = (phoneInput && phoneInput.value || store.phone || '').trim();
      if (!store.threadId && name.length < 2) {
        setStatus('اكتب اسمك الأول');
        if (nameInput) nameInput.focus();
        return;
      }
      input.value = '';
      var sendBtn = form.querySelector('button');
      if (sendBtn) sendBtn.disabled = true;
      api('/chat/send', {
        method: 'POST',
        body: { threadId: store.threadId, token: store.token, name: name, phone: phone, body: text }
      })
        .then(function (data) {
          if (data.threadId) store.threadId = data.threadId;
          if (data.token) store.token = data.token;
          store.name = name;
          store.phone = phone;
          save();
          if (intro) intro.hidden = true;
          addAll(data.messages || (data.message ? [data.message] : []));
          setStatus('اتبعتت ✓');
        })
        .catch(function () {
          setStatus('مش قادر أبعت. جرّب تاني.');
          input.value = text;
        })
        .then(function () { if (sendBtn) sendBtn.disabled = false; });
    });

    if (store.threadId) refresh();
  }

  
  var STORY_PHOTO_MS = 5000;
  var STORY_SEEN_KEY = 'salam_stories_seen';
  var stories = [];
  var storyChips = [];
  var viewer = { open: false, s: 0, i: 0, raf: 0, started: 0, duration: STORY_PHOTO_MS, video: null, advancing: false };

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
    return d === 1 ? 'من يوم' : (d === 2 ? 'من يومين' : 'من ' + toArabic(d) + ' أيام');
  }
  function seenMap() {
    try { return JSON.parse(localStorage.getItem(STORY_SEEN_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function markSeen(id) {
    var m = seenMap();
    m[id] = 1;
    try { localStorage.setItem(STORY_SEEN_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function storyLabel(story) {
    var t = String(story.caption || '').split('\n')[0].trim();
    if (!t) return 'ستوري';
    return t.length > 16 ? t.slice(0, 16) + '…' : t;
  }
  function storyThumb(story) {
    var first = story.items && story.items[0];
    if (!first) return null;
    if (first.kind === 'video') {
      var v = document.createElement('video');
      v.src = first.url + '#t=0.5';
      v.muted = true;
      v.preload = 'metadata';
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      v.addEventListener('loadedmetadata', function () { try { v.currentTime = 0.1; } catch (e) {} });
      return v;
    }
    var img = document.createElement('img');
    img.src = first.url;
    img.alt = '';
    img.loading = 'lazy';
    return img;
  }
  function renderStoriesRow() {
    var bar = $('#storiesBar');
    var track = $('#storiesTrack');
    if (!bar || !track) return;
    track.innerHTML = '';
    storyChips = [];
    if (!stories.length) { bar.hidden = true; return; }
    var seen = seenMap();
    stories.forEach(function (story, i) {
      var btn = el('button', 'story-chip');
      btn.type = 'button';
      var ring = el('span', 'story-ring' + (seen[story.id] ? ' is-seen' : ''));
      var thumb = storyThumb(story);
      if (thumb) ring.appendChild(thumb);
      btn.appendChild(ring);
      btn.appendChild(el('span', 'story-label', storyLabel(story)));
      btn.addEventListener('click', function () { openStory(i); });
      storyChips.push(ring);
      track.appendChild(btn);
    });
    bar.hidden = false;
  }
  function loadStories() {
    return api('/stories')
      .then(function (data) {
        stories = (data && data.stories) || [];
        renderStoriesRow();
      })
      .catch(function () {});
  }

  function buildBars(story, active) {
    var box = $('#svBars');
    if (!box) return;
    box.innerHTML = '';
    story.items.forEach(function (item, i) {
      var slot = document.createElement('i');
      var fill = document.createElement('b');
      fill.style.width = i < active ? '100%' : '0%';
      slot.appendChild(fill);
      box.appendChild(slot);
    });
  }
  function barFill(i) {
    var box = $('#svBars');
    var slot = box && box.children[i];
    return slot ? slot.firstChild : null;
  }
  function stopTimer() {
    if (viewer.raf) { cancelAnimationFrame(viewer.raf); viewer.raf = 0; }
  }
  function startTimer() {
    stopTimer();
    viewer.started = Date.now();
    var fill = barFill(viewer.i);
    function tick() {
      if (!viewer.open) return;
      var pct = Math.min(1, (Date.now() - viewer.started) / viewer.duration);
      if (fill) fill.style.width = (pct * 100) + '%';
      if (pct >= 1) { nextItem(); return; }
      viewer.raf = requestAnimationFrame(tick);
    }
    viewer.raf = requestAnimationFrame(tick);
  }

  function showItem() {
    var story = stories[viewer.s];
    if (!story || !story.items[viewer.i]) return closeStory();
    var item = story.items[viewer.i];
    var stage = $('#svStage');
    if (!stage) return;
    stopTimer();
    if (viewer.video) { try { viewer.video.pause(); } catch (e) {} viewer.video = null; }
    stage.innerHTML = '';
    viewer.advancing = false;

    buildBars(story, viewer.i);
    var time = $('#svTime');
    if (time) time.textContent = timeAgo(story.created_at);

    var cap = $('#svCaption');
    if (cap) { cap.textContent = story.caption || ''; cap.hidden = !story.caption; }

    var meta = $('#svMeta');
    if (meta) {
      meta.innerHTML = '';
      var photos = 0;
      story.items.forEach(function (it) { if (it.kind !== 'video') photos += 1; });
      var videos = story.items.length - photos;
      var kindText;
      if (!videos) kindText = photos === 1 ? 'صورة' : toArabic(photos) + ' صور';
      else if (!photos) kindText = videos === 1 ? 'فيديو' : toArabic(videos) + ' فيديو';
      else kindText = toArabic(story.items.length) + ' مقاطع';
      meta.appendChild(el('span', null, toArabic(story.views) + ' مشاهدة'));
      meta.appendChild(el('span', null, '·'));
      meta.appendChild(el('span', null, kindText));
    }

    var cta = $('#svCta');
    if (cta) {
      if (story.link) {
        var href = String(story.link).trim();
        if (!/^https?:\/\//i.test(href)) href = 'https://' + href;
        cta.href = href;
        cta.hidden = false;
      } else {
        cta.hidden = true;
        cta.removeAttribute('href');
      }
    }

    if (item.kind === 'video') {
      var video = document.createElement('video');
      video.className = 'sv-media';
      video.src = item.url;
      video.preload = 'auto';
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.addEventListener('loadedmetadata', function () {
        if (video.duration && isFinite(video.duration)) viewer.duration = Math.max(1000, video.duration * 1000);
      });
      video.addEventListener('timeupdate', function () {
        var fill = barFill(viewer.i);
        if (fill && viewer.duration) fill.style.width = Math.min(1, (video.currentTime * 1000) / viewer.duration) * 100 + '%';
      });
      video.addEventListener('ended', nextItem);
      stage.appendChild(video);
      viewer.video = video;
      viewer.duration = Math.max(1000, (item.duration || 5) * 1000);
      var play = video.play();
      if (play && play.catch) play.catch(function () { video.muted = true; video.play().catch(function () {}); });
    } else {
      var img = document.createElement('img');
      img.className = 'sv-media';
      img.src = item.url;
      img.alt = '';
      stage.appendChild(img);
      viewer.duration = STORY_PHOTO_MS;
    }
    startTimer();
  }

  function nextItem() {
    if (!viewer.open || viewer.advancing) return;
    viewer.advancing = true;
    var story = stories[viewer.s];
    if (story && viewer.i + 1 < story.items.length) {
      viewer.i += 1;
      showItem();
      return;
    }
    if (viewer.s + 1 < stories.length) {
      viewer.s += 1;
      viewer.i = 0;
      showItem();
      return;
    }
    closeStory();
  }

  function prevItem() {
    if (!viewer.open || viewer.advancing) return;
    viewer.advancing = true;
    if (viewer.i > 0) { viewer.i -= 1; showItem(); return; }
    if (viewer.s > 0) { viewer.s -= 1; viewer.i = 0; showItem(); return; }
    viewer.i = 0;
    showItem();
  }

  function openStory(index) {
    var box = $('#storyViewer');
    if (!box || !stories[index]) return;
    viewer.open = true;
    viewer.s = index;
    viewer.i = 0;
    viewer.advancing = false;
    box.hidden = false;
    document.body.style.overflow = 'hidden';
    var story = stories[index];
    markSeen(story.id);
    if (storyChips[index]) storyChips[index].classList.add('is-seen');
    api('/stories/view', { method: 'POST', body: { id: story.id } }).catch(function () {});
    showItem();
  }

  function closeStory() {
    var box = $('#storyViewer');
    viewer.open = false;
    viewer.advancing = false;
    stopTimer();
    if (viewer.video) { try { viewer.video.pause(); } catch (e) {} viewer.video = null; }
    var stage = $('#svStage');
    if (stage) stage.innerHTML = '';
    if (box) box.hidden = true;
    document.body.style.overflow = '';
  }

  function bootStories() {
    if (!$('#storiesBar')) return;
    loadStories();

    var close = $('#svClose');
    if (close) close.addEventListener('click', closeStory);
    var prev = $('#svPrev');
    if (prev) prev.addEventListener('click', function (e) { e.stopPropagation(); prevItem(); });
    var next = $('#svNext');
    if (next) next.addEventListener('click', function (e) { e.stopPropagation(); nextItem(); });
    document.addEventListener('keydown', function (e) {
      if (!viewer.open) return;
      if (e.key === 'Escape') closeStory();
      if (e.key === 'ArrowLeft') nextItem();
      if (e.key === 'ArrowRight') prevItem();
    });
    document.addEventListener('visibilitychange', function () {
      if (!viewer.open) return;
      if (document.hidden) stopTimer();
      else if (viewer.raf === 0) startTimer();
    });
  }

  function boot() {
    bootPage();
    bootBooking();
    bootChat();
    bootStories();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
