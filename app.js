/* Церковний додаток: міні-додаток Telegram і вебдодаток на головному екрані */
(function () {
  'use strict';
  var API = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
  var tg = window.Telegram && window.Telegram.WebApp;
  var inTelegram = !!(tg && tg.initData);
  // Додаток відкрито всередині Telegram (навіть якщо Telegram не передав, хто користувач)
  var inTgShell = inTelegram || !!(tg && tg.platform && tg.platform !== 'unknown');
  var state = { data: null, me: null, songKey: {}, songSize: 17, chords: true };
  var $view = document.getElementById('view');

  // ---------- оформлення ----------
  function applyTheme() {
    var mode = 'auto';
    try { mode = JSON.parse(localStorage.getItem('theme') || '"auto"'); } catch (e) { }
    var dark = mode === 'dark' ? true : mode === 'light' ? false :
      (inTgShell ? tg.colorScheme === 'dark' : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var tb = document.getElementById('themeBtn'); if (tb) tb.textContent = dark ? '☀️' : '🌙';
    if (inTgShell) { try { tg.setBackgroundColor(dark ? '#121a1b' : '#f5f3ef'); } catch (e) { } }
  }
  window.matchMedia && matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  if (inTgShell) {
    tg.ready(); tg.expand();
    try { tg.setHeaderColor('#1f4f59'); tg.setBackgroundColor(getComputedStyle(document.body).backgroundColor); } catch (e) { }
    tg.onEvent('themeChanged', applyTheme);
  }
  applyTheme();

  // ---------- сховище ----------
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  state.songSize = lsGet('songSize', 17);
  state.chords = lsGet('chords', true);
  var webId = lsGet('webId', null);
  if (!webId) { webId = Math.random().toString(36).slice(2) + Date.now().toString(36); lsSet('webId', webId); }

  // ---------- допоміжні ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function linkify(s) { return nl2br(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" data-ext>$1</a>'); }
  function toast(t) { var el = document.getElementById('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { el.classList.remove('show'); }, 2600); }
  function haptic() { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred('light'); } catch (e) { } }
  function openExt(url) {
    if (!url) return;
    if (inTgShell) {
      if (/^https:\/\/t\.me\//.test(url)) tg.openTelegramLink(url); else tg.openLink(url);
    } else window.open(url, '_blank', 'noopener');
  }
  document.addEventListener('click', function (e) {
    var hb = e.target.closest('[data-hide]');
    if (hb) {
      if (hb.getAttribute('data-hide') === 'install') { window._hideInstall = true; lsSet('hideInstall', true); }
      else window._hideTgNote = true;
      var bn = hb.closest('.banner'); if (bn) bn.remove();
      return;
    }
    var a = e.target.closest('a[data-ext]');
    if (a) { e.preventDefault(); openExt(a.getAttribute('href')); }
  });
  var TZ = 'Europe/Kiev';
  function nowParts() {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false });
    var o = {}; f.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday);
    return { wd: wd, min: Number(o.hour) % 24 * 60 + Number(o.minute), date: o.day + '.' + o.month + '.' + o.year };
  }
  function parseDate(s) { var m = String(s || '').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null; }
  var WD = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'п’ятниця', 'субота'];
  function dayLabel(dateStr) {
    var d = parseDate(dateStr); if (!d) return dateStr || '';
    var n = nowParts(); var today = parseDate(n.date);
    var diff = Math.round((d - today) / 86400000);
    var wd = WD[d.getDay()];
    if (diff === 0) return 'сьогодні';
    if (diff === 1) return 'завтра';
    return wd + ', ' + dateStr.slice(0, 5);
  }
  function ytId(url) {
    var m = String(url || '').match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
    return m ? m[1] : '';
  }
  function ytEmbed(url) {
    var id = ytId(url); if (!id) return '';
    return '<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/' + id + '?rel=0&playsinline=1" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>' +
      '<a class="muted" href="https://www.youtube.com/watch?v=' + id + '" data-ext>Відкрити в YouTube</a>';
  }

  // ---------- сервер ----------
  function post(body) {
    body.initData = inTelegram ? tg.initData : '';
    body.webId = webId;
    body.name = lsGet('webName', '');
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); });
  }
  function loadData(force) {
    var cached = lsGet('data', null);
    if (cached && !state.data) { state.data = cached; render(); }
    if (!API) { if (!state.data) $view.innerHTML = '<div class="card">Не вказано адресу сервера в config.js</div>'; return Promise.resolve(); }
    document.getElementById('sync').textContent = '⟳';
    return fetch(API + '?action=data' + (force ? '&t=' + Date.now() : ''))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) throw new Error(d.error || 'помилка');
        state.data = d; lsSet('data', d);
        document.getElementById('sync').textContent = '';
        render();
      })
      .catch(function () {
        document.getElementById('sync').textContent = state.data ? 'офлайн' : '';
        if (!state.data) $view.innerHTML = '<div class="card">Немає зв’язку з сервером. Перевірте інтернет і спробуйте ще раз.<div class="btns"><button class="btn" onclick="location.reload()">Оновити</button></div></div>';
      });
  }
  function loadMe() {
    if (!API) return Promise.resolve();
    return post({ action: 'me' }).then(function (m) { if (m && m.ok) { state.me = m; lsSet('me', m); render(); } }).catch(function () { state.me = lsGet('me', null); });
  }

  // ---------- маршрутизація ----------
  var TITLES = {
    home: '', sermons: 'Проповіді', songs: 'Пісні', schedule: 'Розклад', more: 'Ще', videos: 'Відео з піснями',
    groups: 'Домашні групи', events: 'Події', services: 'Графік служінь', prayers: 'Молитовні потреби', contacts: 'Контакти',
    reading: 'Читання Біблії', donate: 'Пожертви', about: 'Про церкву', settings: 'Налаштування', news: 'Новини', socials: 'Ми в мережі', guests: 'Я тут уперше'
  };
  var TAB_OF = { videos: 'more', groups: 'schedule', events: 'schedule', services: 'more', prayers: 'more', contacts: 'more', reading: 'more', donate: 'more', about: 'more', settings: 'more', news: 'home', socials: 'more', guests: 'more' };
  function route() {
    var h = (location.hash || '#home').slice(1).split('/');
    return { page: h[0] || 'home', arg: decodeURIComponent(h.slice(1).join('/') || '') };
  }
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });
  var themeBtn = document.getElementById('themeBtn');
  themeBtn.onclick = function () {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    lsSet('theme', dark ? 'light' : 'dark'); applyTheme(); if (route().page === 'settings') render();
  };
  applyTheme();
  var backBtn = document.getElementById('back');
  backBtn.onclick = function () { history.length > 1 ? history.back() : (location.hash = '#home'); };
  if (inTgShell) tg.BackButton.onClick(function () { history.back(); });

  function render() {
    var r = route();
    var d = state.data;
    var top = ['home', 'sermons', 'songs', 'schedule', 'more'].indexOf(r.page) >= 0 && !r.arg;
    backBtn.style.display = top ? 'none' : 'block';
    document.getElementById('mark').style.display = top ? 'block' : 'none';
    if (inTgShell) { top ? tg.BackButton.hide() : tg.BackButton.show(); }
    var tab = TAB_OF[r.page] || r.page;
    [].forEach.call(document.querySelectorAll('nav.tabs a'), function (a) { a.classList.toggle('on', a.getAttribute('data-tab') === tab); });
    var name = d && d.church && d.church.name || 'Перехрестя';
    document.getElementById('title').textContent = TITLES[r.page] || name;
    document.title = 'Crossroad · ' + name;
    if (!d) return;
    var fn = PAGES[r.page] || PAGES.home;
    $view.innerHTML = fn(d, r.arg);
    if (AFTER[r.page]) AFTER[r.page](d, r.arg);
  }

  // ---------- сторінки ----------
  var PAGES = {}, AFTER = {};

  function myAnswer(kind, id, date) {
    var m = state.me; if (!m || !m.answers) return '';
    var a = m.answers.filter(function (x) { return x.kind === kind && x.id === id && x.date === date; })[0];
    return a ? a.answer : '';
  }
  function rsvpButtons(kind, id, date, time) {
    var a = myAnswer(kind === 'event' ? 'подія' : 'група', id, date);
    var k = esc(kind), i = esc(id), dt = esc(date), tm = esc(time || '');
    return '<div class="btns">' +
      '<button class="btn sm ' + (a === 'буду' ? '' : 'light') + '" data-rsvp="yes" data-kind="' + k + '" data-id="' + i + '" data-date="' + dt + '" data-time="' + tm + '">' + (a === 'буду' ? '✓ ' : '') + 'Я буду</button>' +
      '<button class="btn sm ' + (a === 'не буду' ? '' : 'light') + '" data-rsvp="no" data-kind="' + k + '" data-id="' + i + '" data-date="' + dt + '" data-time="' + tm + '">' + (a === 'не буду' ? '✓ ' : '') + 'Я не буду</button></div>' +
      (a === 'буду' && inTelegram ? '<div class="muted" style="margin-top:6px">Нагадаю в Telegram за день і за дві години.</div>' : '');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rsvp]'); if (!b) return;
    if (!inTelegram && !lsGet('webName', '')) { var n = prompt('Як вас звати?'); if (!n) return; lsSet('webName', n.trim()); }
    haptic(); b.disabled = true;
    var body = { action: 'rsvp', kind: b.dataset.kind, id: b.dataset.id, date: b.dataset.date, time: b.dataset.time, answer: b.dataset.rsvp };
    post(body).then(function (res) {
      if (!res.ok) throw new Error(res.error);
      state.me = state.me || { answers: [] };
      state.me.answers = (state.me.answers || []).filter(function (x) { return !(x.id === body.id && x.date === body.date); });
      state.me.answers.push({ kind: body.kind === 'event' ? 'подія' : 'група', id: body.id, date: body.date, answer: res.answer });
      toast(res.answer === 'буду' ? 'Чекаємо на вас!' : 'Дякуємо, що повідомили');
      render();
    }).catch(function (er) { toast('Не вдалося зберегти: ' + (er.message || 'помилка')); b.disabled = false; });
  });

  function nextService(d) {
    var list = d.schedule.filter(function (s) { return s.next; }).sort(function (a, b) { return (parseDate(a.next) - parseDate(b.next)) || (a.time > b.time ? 1 : -1); });
    return list[0];
  }

  PAGES.home = function (d) {
    var h = '';
    if (inTgShell && !inTelegram && !window._hideTgNote) {
      h += '<div class="banner"><b>Додаток не знає, хто ви.</b> Його відкрито кнопкою з клавіатури бота, а через неї Telegram не передає ваше ім’я. Закрийте додаток і відкрийте його кнопкою «Додаток» ліворуч від поля введення або надішліть боту /start і натисніть «Відкрити додаток» під повідомленням.' +
        '<div class="btns"><button class="btn sm ghost" data-hide="tg">Зрозуміло</button></div></div>';
    }
    if (!inTgShell && !window.matchMedia('(display-mode: standalone)').matches && !window._hideInstall && !lsGet('hideInstall', false)) {
      var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      h += '<div class="banner"><b>Додайте додаток на головний екран.</b> ' +
        (ios ? 'Натисніть «Поділитися» внизу Safari, потім «На початковий екран».' : (window._installEvt ? '' : 'Відкрийте меню браузера і виберіть «Додати на головний екран».')) +
        '<div class="btns">' + (window._installEvt ? '<button class="btn sm accent" id="installBtn">Встановити</button>' : '') + '<button class="btn sm ghost" data-hide="install">Зрозуміло</button></div></div>';
    }
    var s = nextService(d);
    if (s) {
      h += '<div class="card hero"><span class="pill">Найближче</span><h3 style="margin-top:8px">' + esc(s.title) + '</h3>' +
        '<div>' + esc(dayLabel(s.next)) + ' о ' + esc(s.time) + '</div>' +
        (s.place || d.church.address ? '<div class="muted">📍 ' + esc(s.place || d.church.address) + '</div>' : '') +
        (d.church.map ? '<div class="btns"><a class="btn sm light" href="' + esc(d.church.map) + '" data-ext>Як дістатися</a></div>' : '') + '</div>';
    }
    var mine = state.me && state.me.services ? state.me.services.filter(function (x) { return x.mine; }) : [];
    if (mine.length) {
      var m0 = mine[0];
      h += '<div class="card"><span class="pill accent">Ваше служіння</span><h3 style="margin-top:8px">' + esc(m0.type) + ': ' + esc(m0.position) + '</h3><div class="muted">' + esc(dayLabel(m0.date)) + (m0.time ? ' о ' + esc(m0.time) : '') + '</div>' +
        '<div class="btns"><a class="btn sm light" href="#services">Відкрити графік</a></div></div>';
    }
    var myGroup = state.me && state.me.group ? d.groups.filter(function (g) { return g.id === state.me.group; })[0] : null;
    if (myGroup && myGroup.next) {
      h += '<div class="card"><span class="pill">Ваша домашня група</span><h3 style="margin-top:8px">' + esc(myGroup.title) + '</h3><div class="muted">' + esc(dayLabel(myGroup.next)) + ' о ' + esc(myGroup.time) + '</div>' + rsvpButtons('group', myGroup.id, myGroup.next, myGroup.time) + '</div>';
    }
    if (d.sermons[0]) {
      var sm = d.sermons[0];
      h += '<div class="label">Остання проповідь</div><a class="card" style="display:block;text-decoration:none;color:inherit" href="#sermons/0"><h3>' + esc(sm.title) + '</h3><div class="muted">' + esc([sm.preacher, sm.date].filter(Boolean).join(', ')) + '</div></a>';
    }
    var sunday = d.songs.filter(function (x) { return x.sunday; }).sort(function (a, b) { return a.order - b.order; });
    if (sunday.length) {
      h += '<div class="label">Пісні на неділю</div><div class="card list">' + sunday.map(function (x) {
        return '<a class="item" href="#songs/' + encodeURIComponent(x.id) + '"><div class="ico">🎵</div><div class="grow">' + esc(x.title) + (x.key ? ' <span class="muted">· ' + esc(x.key) + '</span>' : '') + '</div><span class="chev">›</span></a>';
      }).join('') + '</div>';
    }
    if (d.events.length) {
      h += '<div class="label">Події</div>' + d.events.slice(0, 2).map(eventCard).join('');
    }
    if (d.birthdays && d.birthdays.length) {
      var soon = d.birthdays.filter(function (b) { return b.inDays <= 7; });
      if (soon.length) h += '<div class="label">Дні народження</div><div class="card">' + soon.map(function (b) { return '🎂 ' + esc(b.name) + ' <span class="muted">· ' + (b.inDays === 0 ? 'сьогодні' : b.inDays === 1 ? 'завтра' : esc(b.date)) + '</span>'; }).join('<br>') + '</div>';
    }
    if (d.news.length) {
      h += '<div class="label">Новини</div>' + d.news.slice(0, 3).map(newsCard).join('') + '<a class="btn ghost sm" href="#news">Усі новини</a>';
    }
    h += '<div class="label">Швидкий доступ</div><div class="grid">' +
      tile('#prayers', '🙏', 'Молитовні потреби') + tile('#groups', '🏠', 'Домашні групи') +
      tile('#videos', '▶️', 'Відео з піснями') + tile('#contacts', '☎️', 'Контакти') + '</div>';
    return h;
  };
  AFTER.home = function () {
    var ib = document.getElementById('installBtn'); if (ib) ib.onclick = function () { window._installEvt.prompt(); window._installEvt = null; };
  };
  function tile(href, ico, t) { return '<a class="tile" href="' + href + '"><div class="ico">' + ico + '</div><b>' + esc(t) + '</b></a>'; }
  function pic(url) {
    if (!url) return '';
    var big = String(url).replace(/sz=w\d+/, 'sz=w2000');
    return '<a class="pic" href="' + esc(big) + '" data-ext><img src="' + esc(url) + '" alt="" loading="lazy" onerror="this.parentNode.remove()"></a>';
  }
  function newsCard(n) { return '<div class="card">' + pic(n.img) + '<div class="muted">' + esc(n.date) + '</div><div class="news clamp">' + linkify(n.text) + '</div>' + (n.url ? '<div class="btns"><a class="btn sm light" href="' + esc(n.url) + '" data-ext>Відкрити пост</a></div>' : '') + '</div>'; }
  function eventCard(e) {
    return '<div class="card">' + pic(e.img) + '<h3>' + esc(e.title) + '</h3><div>' + esc(dayLabel(e.date)) + (e.time ? ' о ' + esc(e.time) : '') + '</div>' +
      (e.place ? '<div class="muted">📍 ' + esc(e.place) + '</div>' : '') + (e.note ? '<div style="margin-top:6px">' + linkify(e.note) + '</div>' : '') +
      (e.rsvp ? rsvpButtons('event', e.id, e.date, e.time) : '') + '</div>';
  }

  PAGES.news = function (d) { return d.news.length ? d.news.map(newsCard).join('') : '<div class="empty">Новин поки немає</div>'; };

  // --- Проповіді ---
  PAGES.sermons = function (d, arg) {
    if (arg !== '') {
      var s = d.sermons[Number(arg)]; if (!s) return '<div class="empty">Проповідь не знайдено</div>';
      var th = String(s.theses || '').split('\n').filter(Boolean);
      return '<div class="card"><h3>' + esc(s.title) + '</h3><div class="muted">' + esc([s.preacher, s.date].filter(Boolean).join(', ')) + '</div>' +
        (s.refs ? '<div style="margin-top:6px"><span class="pill">' + esc(s.refs) + '</span></div>' : '') +
        '<div class="btns">' +
        (s.pdfMobile ? '<a class="btn" href="' + esc(s.pdfMobile) + '" data-ext>📱 PDF для телефона</a>' : '') +
        (s.pdf ? '<a class="btn light" href="' + esc(s.pdf) + '" data-ext>🖨 PDF для друку</a>' : '') +
        (s.text ? '<a class="btn light" href="' + esc(s.text) + '" data-ext>Повний текст</a>' : '') +
        '</div></div>' +
        (s.hasShort ? '<div class="label">Коротко</div><div class="card post" id="short">' + (shortCache()[s.id] ? renderShort(shortCache()[s.id]) : '<div class="muted">Завантаження…</div>') + '</div>' : '') +
        (th.length ? '<div class="label">Що винести з проповіді</div><div class="card"><ol class="theses">' + th.map(function (t) { return '<li>' + esc(t.replace(/^\d+[.)]\s*/, '')) + '</li>'; }).join('') + '</ol></div>' : '');
    }
    if (!d.sermons.length) return '<div class="empty">Проповідей поки немає</div>';
    return '<input class="search" id="q" placeholder="Пошук за назвою, темою, місцем Писання">' +
      '<div class="card list" id="list">' + d.sermons.map(function (s, i) {
        return '<a class="item" href="#sermons/' + i + '" data-s="' + esc((s.title + ' ' + s.preacher + ' ' + s.refs + ' ' + s.theses).toLowerCase()) + '"><div class="ico">📖</div><div class="grow"><div>' + esc(s.title) + '</div><div class="muted">' + esc([s.preacher, s.date].filter(Boolean).join(', ')) + '</div></div><span class="chev">›</span></a>';
      }).join('') + '</div>';
  };
  function shortCache() { return lsGet('shorts', {}); }
  function renderShort(text) {
    var html = '', inList = false;
    String(text || '').split('\n').forEach(function (l) {
      var s = l.trim();
      var li = /^(▪️|•|-)\s*/.test(s);
      if (inList && !li) { html += '</ul>'; inList = false; }
      if (!s) return;
      if (s.indexOf('## ') === 0) html += '<h4>' + esc(s.slice(3)) + '</h4>';
      else if (li) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + esc(s.replace(/^(▪️|•|-)\s*/, '')) + '</li>'; }
      else html += '<p>' + esc(s) + '</p>';
    });
    if (inList) html += '</ul>';
    return html;
  }
  AFTER.sermons = function (d, arg) {
    searchable();
    if (arg === '') return;
    var s = d.sermons[Number(arg)];
    if (!s || !s.hasShort || !API) return;
    fetch(API + '?action=sermon&id=' + encodeURIComponent(s.id)).then(function (r) { return r.json(); }).then(function (res) {
      if (!res.ok) return;
      var c = shortCache(); c[s.id] = res.short; lsSet('shorts', c);
      var el = document.getElementById('short'); if (el && route().page === 'sermons' && route().arg === arg) el.innerHTML = renderShort(res.short);
    }).catch(function () { var el = document.getElementById('short'); if (el && !shortCache()[s.id]) el.innerHTML = '<div class="muted">Немає зв’язку. Спробуйте пізніше.</div>'; });
  };
  function searchable() {
    var q = document.getElementById('q'); if (!q) return;
    q.oninput = function () {
      var v = q.value.trim().toLowerCase();
      [].forEach.call(document.querySelectorAll('#list .item'), function (it) { it.style.display = !v || it.dataset.s.indexOf(v) >= 0 ? '' : 'none'; });
    };
  }

  // --- Пісні ---
  var SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  function noteIdx(n) { var i = SHARP.indexOf(n); return i >= 0 ? i : FLAT.indexOf(n); }
  function transposeNote(n, st, useFlat) { var i = noteIdx(n); if (i < 0) return n; var j = (i + st + 120) % 12; return (useFlat ? FLAT : SHARP)[j]; }
  function transposeChord(ch, st) {
    if (!st) return ch;
    return ch.replace(/([A-H])(#|b)?/g, function (m, r, acc, off, str) {
      if (r === 'H') r = 'B';
      var prev = str[off - 1];
      if (off > 0 && prev && /[a-z]/i.test(prev) && prev !== '/') return m;
      return transposeNote(r + (acc || ''), st, acc === 'b');
    });
  }
  function renderSong(text, st) {
    return String(text || '').split(/\r?\n/).map(function (line) {
      if (!line.trim()) return '<div class="gap"></div>';
      if (/^\s*(приспів|куплет|бридж|кода|вступ|програш|chorus|verse|bridge)\b.*:?\s*$/i.test(line)) return '<div class="sect">' + esc(line.trim()) + '</div>';
      var parts = line.split(/\[([^\]]+)\]/);
      if (parts.length === 1) return '<div class="ln"><span class="seg"><span class="ch"></span><span>' + esc(line) + '</span></span></div>';
      var html = '<div class="ln">';
      if (parts[0]) html += '<span class="seg"><span class="ch"></span><span>' + esc(parts[0]) + '</span></span>';
      for (var i = 1; i < parts.length; i += 2) {
        var lyr = parts[i + 1] || '';
        html += '<span class="seg"><span class="ch">' + esc(transposeChord(parts[i], st)) + '</span><span>' + (esc(lyr) || '&nbsp;') + '</span></span>';
      }
      return html + '</div>';
    }).join('');
  }
  PAGES.songs = function (d, arg) {
    if (arg) {
      var s = d.songs.filter(function (x) { return x.id === arg; })[0];
      if (!s) return '<div class="empty">Пісню не знайдено</div>';
      var st = state.songKey[s.id] || 0;
      var hasChords = /\[[^\]]+\]/.test(s.text || '');
      return '<div class="card"><h3>' + esc(s.title) + '</h3>' + (s.author ? '<div class="muted">' + esc(s.author) + '</div>' : '') +
        (s.youtube ? ytEmbed(s.youtube) : '') +
        '<div class="song-tools">' +
        (hasChords ? '<button class="btn sm light" data-tr="-1">♭ −</button><span class="pill">' + esc(s.key ? transposeChord(s.key, st) : (st > 0 ? '+' + st : st)) + '</span><button class="btn sm light" data-tr="1">♯ +</button>' +
          '<button class="btn sm light" id="tch">' + (state.chords ? 'Сховати акорди' : 'Показати акорди') + '</button>' : '') +
        '<button class="btn sm light" data-sz="-1">A−</button><button class="btn sm light" data-sz="1">A+</button></div>' +
        '<div class="song' + (state.chords ? '' : ' nochords') + '" style="--song-size:' + state.songSize + 'px">' + renderSong(s.text, st) + '</div></div>';
    }
    var sunday = d.songs.filter(function (x) { return x.sunday; }).sort(function (a, b) { return a.order - b.order; });
    var all = d.songs.slice().sort(function (a, b) { return a.title.localeCompare(b.title, 'uk'); });
    function item(x) { return '<a class="item" href="#songs/' + encodeURIComponent(x.id) + '" data-s="' + esc((x.title + ' ' + x.author + ' ' + x.text).toLowerCase()) + '"><div class="ico">' + (x.youtube ? '▶️' : '🎵') + '</div><div class="grow"><div>' + esc(x.title) + '</div>' + (x.author ? '<div class="muted">' + esc(x.author) + '</div>' : '') + '</div><span class="chev">›</span></a>'; }
    return (sunday.length ? '<div class="label">На неділю</div><div class="card list">' + sunday.map(item).join('') + '</div>' : '') +
      '<div class="label">Усі пісні</div><input class="search" id="q" placeholder="Пошук за назвою або словами">' +
      (all.length ? '<div class="card list" id="list">' + all.map(item).join('') + '</div>' : '<div class="empty">Пісень поки немає</div>');
  };
  AFTER.songs = function (d, arg) {
    searchable();
    [].forEach.call(document.querySelectorAll('[data-tr]'), function (b) { b.onclick = function () { state.songKey[arg] = (state.songKey[arg] || 0) + Number(b.dataset.tr); render(); }; });
    [].forEach.call(document.querySelectorAll('[data-sz]'), function (b) { b.onclick = function () { state.songSize = Math.max(13, Math.min(28, state.songSize + Number(b.dataset.sz) * 2)); lsSet('songSize', state.songSize); render(); }; });
    var t = document.getElementById('tch'); if (t) t.onclick = function () { state.chords = !state.chords; lsSet('chords', state.chords); render(); };
  };

  // --- Відео ---
  PAGES.videos = function (d) {
    if (!d.videos.length) return '<div class="empty">Відео поки немає</div>';
    return d.videos.map(function (v) { return '<div class="card"><h3>' + esc(v.title) + '</h3>' + (v.note ? '<div class="muted">' + esc(v.note) + '</div>' : '') + ytEmbed(v.url) + '</div>'; }).join('');
  };

  // --- Розклад ---
  PAGES.schedule = function (d) {
    var h = '<div class="label">Регулярно</div>';
    h += d.schedule.length ? '<div class="card list">' + d.schedule.map(function (s) {
      return '<div class="item" style="cursor:default"><div class="ico">' + (s.type === 'молитовне' ? '🙏' : s.type === 'домашня група' ? '🏠' : '⛪️') + '</div><div class="grow"><div>' + esc(s.title) + '</div><div class="muted">' + esc(s.date ? s.date : s.day) + ' о ' + esc(s.time) + (s.next && !s.date ? ' · найближче ' + esc(dayLabel(s.next)) : '') + (s.place ? ' · ' + esc(s.place) : '') + '</div>' + (s.note ? '<div class="muted">' + esc(s.note) + '</div>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">Розклад ще не заповнено</div>';
    h += '<div class="grid" style="margin-top:12px">' + tile('#groups', '🏠', 'Домашні групи') + tile('#events', '📅', 'Події') + '</div>';
    if (d.events.length) h += '<div class="label">Найближчі події</div>' + d.events.map(eventCard).join('');
    return h;
  };
  PAGES.events = function (d) { return d.events.length ? d.events.map(eventCard).join('') : '<div class="empty">Найближчих подій немає</div>'; };
  PAGES.groups = function (d) {
    if (!d.groups.length) return '<div class="empty">Домашніх груп поки немає</div>';
    return d.groups.map(function (g) {
      return '<div class="card"><h3>' + esc(g.title) + '</h3><div>' + esc(g.day) + ' о ' + esc(g.time) + (g.next ? ' · найближча ' + esc(dayLabel(g.next)) : '') + '</div>' +
        (g.address ? '<div class="muted">📍 ' + esc(g.address) + '</div>' : '') + (g.leader ? '<div class="muted">Веде: ' + esc(g.leader) + '</div>' : '') +
        '<div class="btns">' + (g.map ? '<a class="btn sm light" href="' + esc(g.map) + '" data-ext>Маршрут</a>' : '') + (g.leaderContact ? '<a class="btn sm light" href="' + (/^\+?\d/.test(g.leaderContact) ? 'tel:' + esc(g.leaderContact.replace(/\s/g, '')) : 'https://t.me/' + esc(g.leaderContact.replace(/^@/, ''))) + '" data-ext>Зв’язатися</a>' : '') + '</div>' +
        (g.next ? rsvpButtons('group', g.id, g.next, g.time) : '') + '</div>';
    }).join('');
  };

  // --- Ще ---
  PAGES.more = function (d) {
    var items = [
      ['#videos', '▶️', 'Відео з піснями'], ['#prayers', '🙏', 'Молитовні потреби'], ['#services', '🙌', 'Графік служінь'],
      ['#groups', '🏠', 'Домашні групи'], ['#events', '📅', 'Події'], ['#reading', '📚', 'Читання Біблії'],
      ['#contacts', '☎️', 'Контакти'], ['#donate', '💛', 'Пожертви'], ['#news', '📰', 'Новини'], ['#socials', '🌐', 'Ми в мережі'],
      ['#guests', '👋', 'Я тут уперше'], ['#about', '⛪️', 'Про церкву'], ['#settings', '⚙️', 'Налаштування']
    ];
    return '<div class="card list">' + items.map(function (i) { return '<a class="item" href="' + i[0] + '"><div class="ico">' + i[1] + '</div><div class="grow">' + i[2] + '</div><span class="chev">›</span></a>'; }).join('') + '</div>';
  };

  // --- Молитовні потреби ---
  PAGES.prayers = function (d) {
    var h = '<div class="card"><h3>Попросити про молитву</h3><div class="field"><textarea id="ptext" placeholder="Ваша молитовна потреба"></textarea></div>' +
      '<div class="field"><label>Хто бачить</label><select id="pvis"><option value="усі">Уся церква</option><option value="пастор">Тільки пастор</option></select></div>' +
      (!inTelegram ? '<div class="field"><label>Ваше ім’я</label><input id="pname" value="' + esc(lsGet('webName', '')) + '"></div>' : '') +
      '<button class="btn" id="psend">Надіслати</button></div>';
    var list = d.prayers || [];
    h += '<div class="label">Молимося разом</div>';
    h += list.length ? list.map(function (p) {
      var prayed = lsGet('prayed', {})[p.id];
      return '<div class="card"><div class="row"><b class="grow">' + esc(p.name || 'Хтось із церкви') + '</b><span class="muted">' + esc(p.date) + '</span></div>' +
        '<div style="margin:6px 0">' + nl2br(p.text) + '</div>' +
        (p.status === 'Бог відповів' ? '<span class="pill ok">Бог відповів 🙌</span>' :
          '<div class="row"><button class="btn sm ' + (prayed ? '' : 'light') + '" data-pray="' + esc(p.id) + '">' + (prayed ? '✓ Я молюся' : '🙏 Я молюся') + '</button><span class="muted">моляться: ' + p.count + '</span></div>') + '</div>';
    }).join('') : '<div class="empty">Відкритих потреб немає</div>';
    return h;
  };
  AFTER.prayers = function () {
    var b = document.getElementById('psend');
    if (b) b.onclick = function () {
      var t = document.getElementById('ptext').value.trim(); if (!t) return toast('Напишіть потребу');
      var pn = document.getElementById('pname'); if (pn) { if (!pn.value.trim()) return toast('Вкажіть ім’я'); lsSet('webName', pn.value.trim()); }
      b.disabled = true;
      post({ action: 'prayer_add', text: t, visibility: document.getElementById('pvis').value }).then(function (r) {
        if (!r.ok) throw new Error(r.error); toast('Дякуємо! Потребу прийнято'); document.getElementById('ptext').value = ''; b.disabled = false; loadData(true);
      }).catch(function (e) { toast('Помилка: ' + e.message); b.disabled = false; });
    };
    [].forEach.call(document.querySelectorAll('[data-pray]'), function (btn) {
      btn.onclick = function () {
        haptic(); var id = btn.dataset.pray; var pr = lsGet('prayed', {}); if (pr[id]) return;
        pr[id] = 1; lsSet('prayed', pr); btn.textContent = '✓ Я молюся'; btn.classList.remove('light');
        post({ action: 'pray', id: id }).catch(function () { });
      };
    });
  };

  // --- Графік служінь ---
  PAGES.services = function (d) {
    if (!inTelegram) return '<div class="card">Графік служінь доступний у додатку всередині Telegram, бо там бот знає, хто ви, і може надсилати нагадування.</div>';
    var m = state.me; if (!m) return '<div class="loading">Завантаження…</div>';
    var h = '';
    var list = m.services || [];
    if (!list.length) h += '<div class="empty">На найближчий час служінь у графіку немає</div>';
    var byDate = {};
    list.forEach(function (s) { (byDate[s.date] = byDate[s.date] || []).push(s); });
    Object.keys(byDate).forEach(function (dt) {
      h += '<div class="label">' + esc(dayLabel(dt)) + '</div><div class="card list">' + byDate[dt].map(function (s) {
        var open = s.status === 'потрібна заміна' || !s.name;
        var st = s.status === 'підтверджено' ? '<span class="pill ok">підтверджено</span>' : open ? '<span class="pill accent">потрібна людина</span>' : '<span class="pill">призначено</span>';
        var btns = '';
        if (s.mine && s.status !== 'потрібна заміна') btns = '<div class="btns">' + (s.status !== 'підтверджено' ? '<button class="btn sm" data-svc="ok" data-row="' + s.row + '">Підтверджую</button>' : '') + '<button class="btn sm light" data-svc="swap" data-row="' + s.row + '">Потрібна заміна</button></div>';
        else if (open && !s.mine) btns = '<div class="btns"><button class="btn sm accent" data-svc="take" data-row="' + s.row + '">Я можу</button></div>';
        return '<div class="item" style="cursor:default;align-items:flex-start"><div class="ico">' + (s.mine ? '⭐️' : '🙌') + '</div><div class="grow"><div>' + esc(s.type) + ': <b>' + esc(s.position) + '</b></div><div class="muted">' + (s.time ? esc(s.time) + ' · ' : '') + esc(s.name || 'ще ніхто') + '</div>' + st + btns + '</div></div>';
      }).join('') + '</div>';
    });
    if (m.admin) {
      var types = Object.keys(d.serviceTypes || {});
      h += '<div class="label">Додати місце в графік (адмін)</div><div class="card">' +
        '<div class="field"><label>Дата</label><input id="rd" placeholder="21.12.2026"></div><div class="field"><label>Час</label><input id="rt" placeholder="10:00"></div>' +
        '<div class="field"><label>Вид служіння</label><select id="rtype">' + types.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Позиція</label><select id="rpos"></select></div><button class="btn" id="radd">Додати</button>' +
        '<div class="muted" style="margin-top:8px">Нові види служіння і позиції додаються в таблиці на аркуші «Служіння». Призначати людей зручніше в таблиці на аркуші «Графік служінь».</div></div>';
    }
    return h;
  };
  AFTER.services = function (d) {
    [].forEach.call(document.querySelectorAll('[data-svc]'), function (b) {
      b.onclick = function () {
        b.disabled = true; haptic();
        post({ action: 'service', row: b.dataset.row, answer: b.dataset.svc }).then(function (r) {
          if (!r.ok) throw new Error(r.error);
          toast(b.dataset.svc === 'swap' ? 'Координатор отримав запит на заміну' : 'Дякуємо!'); loadMe();
        }).catch(function (e) { toast(e.message); b.disabled = false; });
      };
    });
    var rt = document.getElementById('rtype');
    if (rt) {
      var fill = function () { document.getElementById('rpos').innerHTML = (d.serviceTypes[rt.value] || []).map(function (p) { return '<option>' + esc(p) + '</option>'; }).join(''); };
      rt.onchange = fill; fill();
      document.getElementById('radd').onclick = function () {
        var body = { action: 'roster_add', date: document.getElementById('rd').value.trim(), time: document.getElementById('rt').value.trim(), type: rt.value, position: document.getElementById('rpos').value };
        if (!/^\d{1,2}\.\d{1,2}\.\d{4}$/.test(body.date)) return toast('Дата у форматі 21.12.2026');
        post(body).then(function (r) { if (!r.ok) throw new Error(r.error); toast('Додано'); loadMe(); }).catch(function (e) { toast(e.message); });
      };
    }
  };

  // --- Контакти ---
  var DSHORT = { 'нд': 0, 'пн': 1, 'вт': 2, 'ср': 3, 'чт': 4, 'пт': 5, 'сб': 6 };
  function daysSet(spec) {
    spec = String(spec || 'пн-нд').toLowerCase().replace(/\s/g, '');
    var set = {};
    spec.split(',').forEach(function (part) {
      var r = part.split('-');
      if (r.length === 2 && r[0] in DSHORT && r[1] in DSHORT) {
        var a = DSHORT[r[0]], b = DSHORT[r[1]];
        var order = [1, 2, 3, 4, 5, 6, 0];
        var ia = order.indexOf(a), ib = order.indexOf(b);
        for (var i = ia; i <= ib; i++) set[order[i]] = 1;
      } else if (part in DSHORT) set[DSHORT[part]] = 1;
    });
    return set;
  }
  function toMin(t) { var m = String(t || '').match(/(\d{1,2})[:.](\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
  function available(c) {
    var n = nowParts();
    var days = daysSet(c.days);
    var a = toMin(c.from), b = toMin(c.to);
    if (!days[n.wd]) return { ok: false, why: 'Можна звертатися: ' + (c.days || 'пн-нд') + (c.from ? ', ' + c.from + '–' + c.to : '') };
    if (a != null && b != null && (n.min < a || n.min >= b)) return { ok: false, why: 'Можна звертатися з ' + c.from + ' до ' + c.to };
    return { ok: true };
  }
  PAGES.contacts = function (d) {
    if (!d.contacts.length) return '<div class="empty">Контакти ще не додано</div>';
    return d.contacts.map(function (c) {
      var av = available(c);
      return '<div class="card"><h3>' + esc(c.name) + '</h3><div class="muted">' + esc(c.role) + '</div>' +
        '<div class="btns">' + (c.phone ? '<a class="btn sm' + (av.ok ? '' : ' disabled') + '" href="tel:' + esc(c.phone.replace(/\s/g, '')) + '">📞 Подзвонити</a>' : '') +
        (c.tg ? '<a class="btn sm light' + (av.ok ? '' : ' disabled') + '" href="https://t.me/' + esc(c.tg) + '" data-ext>✈️ Написати в Telegram</a>' : '') + '</div>' +
        (av.ok ? '' : '<div class="muted" style="margin-top:6px">' + esc(av.why) + '</div>') + '</div>';
    }).join('');
  };

  // --- Читання Біблії ---
  PAGES.reading = function (d) {
    var r = d.reading || {};
    if (!r.title) return '<div class="card">План читання ще не обрано. Коли адмін його вкаже, тут з’явиться кнопка, щоб приєднатися.</div>';
    return '<div class="card"><span class="pill">Читаємо разом</span><h3 style="margin-top:8px">' + esc(r.title) + '</h3>' + (r.note ? '<div class="muted">' + nl2br(r.note) + '</div>' : '') +
      '<div style="margin-top:10px">Читаємо в додатку YouVersion через «Плани з друзями». Обговорення кожного дня теж там.</div>' +
      (r.url ? '<div class="btns"><a class="btn" href="' + esc(r.url) + '" data-ext>Приєднатися в YouVersion</a></div>' : '') + '</div>';
  };

  // --- Пожертви ---
  PAGES.donate = function (d) {
    var c = d.church;
    if (!c.donate && !c.jar) return '<div class="card">Реквізити ще не додано.</div>';
    return '<div class="card"><h3>Підтримати служіння</h3>' + (c.donate ? '<div style="white-space:pre-wrap;margin:8px 0" id="req">' + esc(c.donate) + '</div><button class="btn sm light" id="copy">Скопіювати реквізити</button>' : '') +
      (c.jar ? '<div class="btns"><a class="btn accent" href="' + esc(c.jar) + '" data-ext>Поповнити банку</a></div>' : '') + '</div>';
  };
  AFTER.donate = function (d) {
    var b = document.getElementById('copy'); if (b) b.onclick = function () { navigator.clipboard.writeText(d.church.donate).then(function () { toast('Скопійовано'); }); };
  };

  PAGES.about = function (d) {
    var c = d.church;
    return '<div class="card"><h3>' + esc(c.name) + '</h3><div style="margin-top:6px">' + nl2br(c.about) + '</div>' +
      (c.address ? '<div class="muted" style="margin-top:8px">📍 ' + esc(c.address) + '</div>' : '') +
      (c.map ? '<div class="btns"><a class="btn sm light" href="' + esc(c.map) + '" data-ext>Як дістатися</a></div>' : '') + '</div>';
  };
  PAGES.guests = function (d) {
    var c = d.church; var s = nextService(d);
    return '<div class="card"><h3>Раді вас бачити!</h3><div style="margin-top:6px">' + nl2br(c.guests) + '</div>' +
      (s ? '<div style="margin-top:10px"><b>Найближче:</b> ' + esc(s.title) + ', ' + esc(dayLabel(s.next)) + ' о ' + esc(s.time) + '</div>' : '') +
      (c.address ? '<div class="muted">📍 ' + esc(c.address) + '</div>' : '') + '</div>' +
      '<div class="card"><h3>Хочу познайомитися</h3><div class="muted">Пастор отримає ваше повідомлення і зв’яжеться з вами.</div>' +
      (!inTelegram ? '<div class="field"><label>Ім’я</label><input id="gname" value="' + esc(lsGet('webName', '')) + '"></div><div class="field"><label>Телефон або Telegram</label><input id="gcontact"></div>' : '') +
      '<div class="field"><label>Повідомлення (необов’язково)</label><textarea id="gmsg" style="min-height:70px"></textarea></div><button class="btn" id="gsend">Надіслати</button></div>';
  };
  AFTER.guests = function () {
    var b = document.getElementById('gsend'); if (!b) return;
    b.onclick = function () {
      var gn = document.getElementById('gname');
      if (gn) { if (!gn.value.trim()) return toast('Вкажіть ім’я'); lsSet('webName', gn.value.trim()); }
      var gc = document.getElementById('gcontact');
      b.disabled = true;
      post({ action: 'guest', message: document.getElementById('gmsg').value, contact: gc ? gc.value : '' }).then(function (r) {
        if (!r.ok) throw new Error(r.error); toast('Дякуємо! Пастор зв’яжеться з вами');
      }).catch(function (e) { toast(e.message); b.disabled = false; });
    };
  };
  PAGES.socials = function (d) {
    var list = d.socials.slice();
    if (d.church.channel) list.unshift({ title: 'Telegram-канал', url: d.church.channel });
    if (d.church.group) list.unshift({ title: 'Група в Telegram', url: d.church.group });
    var seen = {};
    list = list.filter(function (s) { if (seen[s.url]) return false; seen[s.url] = 1; return true; });
    if (!list.length) return '<div class="empty">Посилань поки немає</div>';
    return '<div class="card list">' + list.map(function (s) { return '<a class="item" href="' + esc(s.url) + '" data-ext><div class="ico">🌐</div><div class="grow">' + esc(s.title) + '</div><span class="chev">›</span></a>'; }).join('') + '</div>';
  };

  // --- Налаштування ---
  var PREFS = [['sermons', 'Нові проповіді'], ['songs', 'Нові пісні'], ['videos', 'Відео з піснями'], ['events', 'Події та анонси'], ['schedule', 'Розклад і нагадування про неділю'], ['birthdays', 'Дні народження'], ['news', 'Новини церкви']];
  function themeCard() {
    var m = lsGet('theme', 'auto');
    function opt(v, t) { return '<button class="btn sm ' + (m === v ? '' : 'light') + '" data-theme-set="' + v + '">' + t + '</button>'; }
    return '<div class="card"><h3>Оформлення</h3><div class="btns">' + opt('auto', 'Як у системі') + opt('light', '☀️ Світла') + opt('dark', '🌙 Темна') + '</div></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-theme-set]'); if (!b) return;
    lsSet('theme', b.dataset.themeSet); applyTheme(); render();
  });
  PAGES.settings = function (d) {
    return themeCard() + settingsBody(d);
  };
  function settingsBody(d) {
    if (!inTelegram) {
      return '<div class="card"><h3>Ваше ім’я</h3><div class="muted">Потрібне, щоб відповідати «Я буду» і надсилати молитовні потреби.</div><div class="field"><input id="wname" value="' + esc(lsGet('webName', '')) + '"></div><button class="btn" id="wsave">Зберегти</button></div>' +
        '<div class="card"><h3>Сповіщення</h3><div>Сповіщення про нові проповіді, пісні й події та нагадування надсилає бот церкви в Telegram.</div>' +
        (d.church.bot ? '<div class="btns"><a class="btn" href="https://t.me/' + esc(d.church.bot) + '" data-ext>Відкрити бота</a></div>' : '') + '</div>';
    }
    var m = state.me; if (!m || !m.prefs) return '<div class="loading">Завантаження…</div>';
    return '<div class="card"><h3>Сповіщення в Telegram</h3>' + PREFS.map(function (p) {
      return '<label class="switch"><span>' + p[1] + '</span><input type="checkbox" data-pref="' + p[0] + '"' + (m.prefs[p[0]] ? ' checked' : '') + '></label>';
    }).join('') + '</div>' +
      '<div class="card"><h3>Моя домашня група</h3><div class="muted">Бот питатиме, чи будете ви на зустрічі, і нагадає про неї.</div><div class="field"><select id="sgroup"><option value="">Не обрано</option>' +
      d.groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (m.group === g.id ? ' selected' : '') + '>' + esc(g.title) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="card"><h3>День народження</h3><div class="field"><label>Дата (день.місяць)</label><input id="sbday" placeholder="25.03" value="' + esc(m.birthday || '') + '"></div>' +
      '<label class="switch"><span>Нагадувати церкві про мій день народження</span><input type="checkbox" id="sshow"' + (m.showBirthday ? ' checked' : '') + '></label>' +
      '<button class="btn" id="ssave" style="margin-top:10px">Зберегти</button></div>';
  }
  AFTER.settings = function () {
    var ws = document.getElementById('wsave');
    if (ws) ws.onclick = function () { lsSet('webName', document.getElementById('wname').value.trim()); toast('Збережено'); };
    [].forEach.call(document.querySelectorAll('[data-pref]'), function (c) {
      c.onchange = function () { var p = {}; p[c.dataset.pref] = c.checked; post({ action: 'prefs', prefs: p }).then(function () { state.me.prefs[c.dataset.pref] = c.checked; toast('Збережено'); }); };
    });
    var sg = document.getElementById('sgroup');
    if (sg) sg.onchange = function () { post({ action: 'prefs', group: sg.value }).then(function () { state.me.group = sg.value; toast('Збережено'); }); };
    var ss = document.getElementById('ssave');
    if (ss) ss.onclick = function () {
      var bd = document.getElementById('sbday').value.trim();
      if (bd && !/^\d{1,2}\.\d{1,2}$/.test(bd)) return toast('Формат дати: 25.03');
      var show = document.getElementById('sshow').checked;
      post({ action: 'prefs', birthday: bd, showBirthday: show }).then(function (r) { if (!r.ok) throw new Error(r.error); state.me.birthday = bd; state.me.showBirthday = show; toast('Збережено'); }).catch(function (e) { toast(e.message); });
    };
  };

  // ---------- запуск ----------
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window._installEvt = e; if (route().page === 'home') render(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) loadData(); });
  loadData().then(loadMe);
})();
