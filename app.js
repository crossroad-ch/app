/* Церковний додаток: міні-додаток Telegram і вебдодаток на головному екрані */
(function () {
  'use strict';
  var API = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || '';
  var tg = window.Telegram && window.Telegram.WebApp;
  var inTelegram = !!(tg && tg.initData);
  // Додаток відкрито всередині Telegram (навіть якщо Telegram не передав, хто користувач)
  var inTgShell = inTelegram || !!(tg && tg.platform && tg.platform !== 'unknown');
  var APP_VERSION = '22 від 16.12.2026';
function specialKind(v) { if (v === true) return 'свято'; v = String(v || '').toLowerCase(); return v.indexOf('важлив') >= 0 ? 'важлива' : (v && v !== 'ні' && v !== 'false') ? 'свято' : ''; }
  var state = { data: null, me: null, sunEdit: false, sunDraft: [], sunOld: [], sunQ: '', sunNote: '', editing: null, editField: 'text', editNote: '', drafts: {}, songKey: {}, songSize: 17, chords: true, simple: false, inst: 'guitar', capo: {}, names: 'letters', tools: false, stage: false, smooth: true, bassStrings: 4 };
  var $view = document.getElementById('view');

  // ---------- оформлення ----------
  function applyTheme() {
    var mode = 'auto';
    try { mode = JSON.parse(localStorage.getItem('theme') || '"auto"'); } catch (e) { }
    var dark = mode === 'dark' ? true : mode === 'light' ? false :
      (inTgShell ? tg.colorScheme === 'dark' : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var tb = document.getElementById('themeBtn'); if (tb) tb.textContent = dark ? '☀️' : '🌙';
    if (inTgShell) { try { tg.setBackgroundColor(dark ? '#1B1314' : '#F6EADB'); } catch (e) { } }
  }
  window.matchMedia && matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  if (inTgShell) {
    tg.ready(); tg.expand();
    try { tg.setHeaderColor('#7B2028'); tg.setBackgroundColor(getComputedStyle(document.body).backgroundColor); } catch (e) { }
    tg.onEvent('themeChanged', applyTheme);
  }
  applyTheme();

  // ---------- сховище ----------
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  state.songSize = lsGet('songSize', 17);
  state.chords = lsGet('chords', true);
  state.simple = lsGet('simpleChords', false);
  state.inst = lsGet('inst', 'guitar');
  state.names = lsGet('chordNames', 'letters');
  state.smooth = lsGet('smoothBass', true);
  state.bassStrings = lsGet('bassStrings', 4);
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
  function rsvpButtons(kind, id, date, time, remind) {
    var a = myAnswer(kind === 'event' ? 'подія' : 'група', id, date);
    var k = esc(kind), i = esc(id), dt = esc(date), tm = esc(time || '');
    var yes = remind ? '🔔 Нагадати мені' : 'Я буду', no = remind ? 'Не цікаво' : 'Я не буду';
    return '<div class="btns">' +
      '<button class="btn sm ' + (a === 'буду' ? '' : 'light') + '" data-rsvp="yes" data-kind="' + k + '" data-id="' + i + '" data-date="' + dt + '" data-time="' + tm + '">' + (a === 'буду' ? '✓ ' : '') + yes + '</button>' +
      '<button class="btn sm ' + (a === 'не буду' ? '' : 'light') + '" data-rsvp="no" data-kind="' + k + '" data-id="' + i + '" data-date="' + dt + '" data-time="' + tm + '">' + (a === 'не буду' ? '✓ ' : '') + no + '</button></div>' +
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
    var sk = specialKind(e.special);
    return '<div class="card' + (sk === 'важлива' ? ' special' : sk === 'свято' ? ' important' : '') + '">' + pic(e.img) + (sk === 'свято' ? '<span class="feast imp">✨ Свято</span>' : sk === 'важлива' ? '<span class="feast">⭐ Важлива подія</span>' : '') + '<h3>' + esc(e.title) + '</h3><div>' + esc(dayLabel(e.date)) + (e.time ? ' о ' + esc(e.time) : '') + '</div>' +
      (e.place ? '<div class="muted">📍 ' + esc(e.place) + '</div>' : '') + (e.note ? '<div style="margin-top:6px">' + linkify(e.note) + '</div>' : '') +
      (e.rsvp ? rsvpButtons('event', e.id, e.date, e.time, e.out) : '') + '</div>';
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
  // Назви нот як прийнято в нас: H означає сі, B означає сі-бемоль (Bb теж читаємо як сі-бемоль).
  var SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];
  var FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'B', 'H'];
  // Для транспонування акордів без знаків: звичніші назви тональностей
  var MIX = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'B', 'H'];
  function noteIdx(n) { if (n === 'Bb') return 10; var i = SHARP.indexOf(n); return i >= 0 ? i : FLAT.indexOf(n); }
  function transposeNote(n, st, table) { var i = noteIdx(n); if (i < 0) return n; var j = (i + st + 120) % 12; return (table || MIX)[j]; }
  function transposeChord(ch, st) {
    if (!st) return ch;
    return ch.replace(/([A-H])(#|b)?/g, function (m, r, acc, off, str) {
      var prev = str[off - 1];
      if (off > 0 && prev && /[a-z]/i.test(prev) && prev !== '/') return m;
      return transposeNote(r + (acc || ''), st, acc === '#' ? SHARP : (acc === 'b' || r === 'B') ? FLAT : MIX);
    });
  }
  // Розбір акорду: корінь, якість, басова нота. H читаємо як B (сі).
  function parseChord(ch) {
    var m = String(ch || '').trim().replace('6/9', '69').match(/^([A-H])(#|b)?([^/]*)(?:\/([A-H])(#|b)?)?$/);
    if (!m) return null;
    var root = m[1] + (m[2] || '');
    return { rootText: root, root: root, pc: noteIdx(root), q: (m[3] || '').replace(/[()\s]/g, ''), bass: m[4] ? m[4] + (m[5] || '') : '' };
  }
  var Q_ALIAS = { '': 'major', 'M': 'major', 'maj': 'major', 'm': 'minor', 'mi': 'minor', 'min': 'minor', '-': 'minor',
    'sus': 'sus4', 'sus4': 'sus4', 'sus2': 'sus2', '2': 'sus2', '4': 'sus4', 'add2': 'add9', 'add9': 'add9', 'madd9': 'madd9', 'madd2': 'madd9', 'm2': 'madd9',
    'maj7': 'maj7', 'M7': 'maj7', 'Maj7': 'maj7', 'ma7': 'maj7', 'j7': 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', 'maj9': 'maj9', 'M9': 'maj9',
    'm7': 'm7', 'mi7': 'm7', 'min7': 'm7', '-7': 'm7', 'm9': 'm9', 'm11': 'm11', 'm6': 'm6', 'mmaj7': 'mmaj7', 'mM7': 'mmaj7', 'mMaj7': 'mmaj7',
    'dim': 'dim', '°': 'dim', 'o': 'dim', 'dim7': 'dim7', '°7': 'dim7', 'o7': 'dim7', 'm7b5': 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5',
    'aug': 'aug', '+': 'aug', '#5': 'aug', 'aug7': 'aug7', '+7': 'aug7', '7#5': 'aug7', '7+': 'aug7',
    '5': '5', '6': '6', '69': '69', '7': '7', '9': '9', '11': '11', '13': '13', '7sus': '7sus4', '7sus4': '7sus4', '7b5': '7b5', '7b9': '7b9', '7#9': '7#9', 'add11': 'sus4' };
  var INTERVALS = { major: [0, 4, 7], minor: [0, 3, 7], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10],
    '5': [0, 7], '6': [0, 4, 7, 9], '69': [0, 4, 7, 9, 14], '7': [0, 4, 7, 10], '7b5': [0, 4, 6, 10], aug7: [0, 4, 8, 10], '9': [0, 4, 7, 10, 14],
    '7b9': [0, 4, 7, 10, 13], '7#9': [0, 4, 7, 10, 15], '11': [0, 4, 7, 10, 14, 17], '13': [0, 4, 7, 10, 14, 21], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14],
    m6: [0, 3, 7, 9], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10], m9: [0, 3, 7, 10, 14], m11: [0, 3, 7, 10, 14, 17], mmaj7: [0, 3, 7, 11], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14] };
  function chordKind(q) { return Q_ALIAS.hasOwnProperty(q) ? Q_ALIAS[q] : null; }
  function simpleKind(k) {
    if (/^(minor|m6|m7|m9|m11|mmaj7|madd9|m7b5)$/.test(k)) return 'minor';
    if (k === 'dim' || k === 'dim7') return 'dim';
    if (k === 'aug' || k === 'aug7') return 'aug';
    return 'major';
  }
  /** Простий варіант акорду: Am7 → Am, Cmaj7 → C, Gsus4 → G, D/F# → D. */
  function simplifyChord(ch) {
    var p = parseChord(ch);
    if (!p) return ch;
    var k = chordKind(p.q);
    if (!k) k = /^m(?!aj)/.test(p.q) ? 'minor' : 'major';
    var sk = simpleKind(k);
    return p.rootText + (sk === 'minor' ? 'm' : sk === 'major' ? '' : sk);
  }
  function songChord(c, st) { return transposeChord(state.simple ? simplifyChord(c) : c, st); }
  // Ступені акордів відносно тоніки: римські (I, ii, V7) або нешвільські числа (1, 2m, 5/7)
  var ROMAN = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
  var NUMS = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
  function degreeName(ch, tonicPc, mode) {
    var p = parseChord(ch);
    if (!p || p.pc < 0 || tonicPc < 0) return ch;
    var d = (p.pc - tonicPc + 12) % 12, k = chordKind(p.q) || (/^m(?!aj)/.test(p.q) ? 'minor' : 'major');
    var minorish = simpleKind(k) === 'minor', dim = simpleKind(k) === 'dim';
    var rest = p.q.replace(/^(m(?!aj)|mi(?!n)|min|-)/, '');
    if (k === 'minor') rest = '';
    var bass = p.bass ? '/' + (mode === 'roman' ? NUMS : NUMS)[(noteIdx(p.bass) - tonicPc + 12) % 12] : '';
    if (mode === 'roman') {
      var r = ROMAN[d];
      if (minorish || dim) r = r.toLowerCase();
      if (dim && rest.indexOf('dim') === 0) rest = '°' + rest.slice(3);
      return r + rest + bass;
    }
    var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', 'b': '♭', '#': '♯' };
    rest = (dim && rest.indexOf('dim') === 0 ? '°' + rest.slice(3) : rest).replace(/[0-9b#]/g, function (x) { return SUP[x]; });
    return NUMS[d] + (minorish ? 'm' : '') + rest + bass;
  }
  // Басова партія. Плавний бас: з нот акорду (прима, терція, квінта) береться найближча до попередньої,
  // щоб бас ішов кроками, а не стрибками: C → G/B → Am. Прима лишається, якщо до неї не далі тону.
  function pcDist(a, b) { var d = Math.abs(a - b) % 12; return Math.min(d, 12 - d); }
  function noteName(pc, flats) { return (flats ? FLAT : SHARP)[(pc + 12) % 12]; }
  function bassLine(chords) {
    var prev = -1;
    return chords.map(function (ch) {
      var p = parseChord(ch);
      if (!p || p.pc < 0) return null;
      var flats = /b/.test(p.root) || p.root === 'F' || p.root === 'B';
      var pc = p.pc;
      if (p.bass) pc = noteIdx(p.bass);
      else if (state.smooth && prev >= 0) {
        var k = chordKind(p.q) || (/^m(?!aj)/.test(p.q) ? 'minor' : 'major');
        var iv = INTERVALS[k] || INTERVALS.major;
        var third = iv.length > 2 ? (p.pc + iv[1]) % 12 : -1, fifth = (p.pc + iv[iv.length > 2 ? 2 : 1]) % 12;
        if (pcDist(prev, p.pc) <= 2) pc = p.pc;
        else if (third >= 0 && pcDist(prev, third) <= 2) pc = third;
        else if (pcDist(prev, fifth) <= 1) pc = fifth;
      }
      prev = pc;
      return { pc: pc, name: p.bass ? p.bass : noteName(pc, flats), chord: ch, inv: pc !== p.pc };
    });
  }
  // Що показати в тексті: з капо гітаристу показуємо аплікатури, зі ступенями — номер ступеня, басисту — басову ноту
  function showChord(c, ctx) {
    var real = songChord(c, ctx.st);
    var shape = ctx.capo ? transposeChord(real, -ctx.capo) : real;
    var label = state.names === 'letters' ? shape : degreeName(real, ctx.tonic, state.names);
    var html = esc(label);
    if (ctx.bass) {
      var b = ctx.bass[ctx.i++];
      if (b) { html = '<b class="bn">' + esc(b.name) + '</b>'; shape = b.name + '|' + real; }
    }
    return { real: real, shape: shape, label: label, html: html };
  }
  // Структура пісні: блоки з заголовками (Куплет, Приспів, Бридж…). Повтор приспіву згортається.
  var SECT_RE = /^\s*(передприспів|приспів|куплет|бридж|кода|вступ|програш|закінчення|інтро|chorus|verse|bridge|intro|outro|pre-?chorus|tag)(?=[\s\d:.(×x]|$).*$/i;
  function sectClass(h) {
    var w = h.trim().toLowerCase();
    if (/^(приспів|передприспів|chorus|pre-?chorus)/.test(w)) return 's-chorus';
    if (/^(куплет|verse)/.test(w)) return 's-verse';
    if (/^(бридж|bridge)/.test(w)) return 's-bridge';
    return 's-other';
  }
  function sectKey(h) { return h.trim().toLowerCase().replace(/[\s\d:.()×x]+$/g, '').replace(/\s+\d+$/, ''); }
  /** Блоки пісні в порядку виконання. Порожній заголовок, що вже був раніше з текстом, означає повтор того тексту. */
  function songBlocks(text) {
    var blocks = [], cur = { head: '', lines: [] };
    String(text || '').split(/\r?\n/).forEach(function (line) {
      if (SECT_RE.test(line)) { blocks.push(cur); cur = { head: line.trim(), lines: [] }; }
      else cur.lines.push(line);
    });
    blocks.push(cur);
    var seen = {};
    return blocks.filter(function (b) { return b.head || b.lines.some(function (l) { return l.trim(); }); }).map(function (b) {
      var body = b.lines.join('\n').trim(), key = b.head ? sectKey(b.head) : '', plain = body.replace(/\u0001\d+\]/g, ']');
      var out = { head: b.head, cls: b.head ? sectClass(b.head) : '', lines: b.lines, repeat: false };
      if (key) {
        if (!body && seen[key]) { out.lines = seen[key].body.split('\n'); out.repeat = true; }
        else if (body && seen[key] && seen[key].plain === plain) out.repeat = true;
        else if (body && !seen[key]) seen[key] = { body: body, plain: plain };
      }
      return out;
    });
  }
  function songSeq(text) {
    var seq = [];
    songBlocks(text).forEach(function (b) { b.lines.forEach(function (l) { l.replace(/\[([^\]]+)\]/g, function (m, c) { seq.push(c); return m; }); }); });
    return seq;
  }
  function renderLine(line, ctx) {
    if (!line.trim()) return '<div class="gap"></div>';
    var parts = line.split(/\[([^\]]+)\]/);
    if (parts.length === 1) return '<div class="ln"><span class="seg"><span class="ch"></span><span>' + esc(line) + '</span></span></div>';
    // Склади одного слова між акордами тримаємо разом, щоб слово не розривалося при перенесенні рядка
    var segs = [];
    if (parts[0]) segs.push({ h: '<span class="seg"><span class="ch"></span><span>' + esc(parts[0]) + '</span></span>', lyr: parts[0] });
    for (var i = 1; i < parts.length; i += 2) {
      var pk = parts[i].split('\u0001'), lyr = parts[i + 1] || '', c = showChord(pk[0], ctx);
      segs.push({ h: '<span class="seg"><span class="ch" data-c="' + esc(c.shape) + '" data-real="' + esc(c.real) + '"' + (pk[1] ? ' data-k="' + pk[1] + '"' : '') + '>' + c.html + '</span><span>' + (esc(lyr) || '&nbsp;') + '</span></span>', lyr: lyr });
    }
    var html = '<div class="ln">', open = false;
    segs.forEach(function (g, k) {
      var joinNext = k < segs.length - 1 && g.lyr && !/\s$/.test(g.lyr) && !/^\s/.test(segs[k + 1].lyr || ' ');
      if (joinNext && !open) { html += '<span class="wd">'; open = true; }
      html += g.h;
      if (!joinNext && open) { html += '</span>'; open = false; }
    });
    if (open) html += '</span>';
    return html + '</div>';
  }
  /** Кожен акорд позначаємо його порядковим номером у тексті, щоб знати, який саме акорд виправляють. */
  function markChords(text) { var k = 0; return String(text || '').replace(/\[([^\]\u0001]+)\]/g, function (m, c) { return '[' + c + '\u0001' + (k++) + ']'; }); }
  function renderSong(text, ctx) {
    return songBlocks(markChords(text)).map(function (b) {
      var body = b.lines.map(function (l) { return renderLine(l, ctx); }).join('');
      var head = b.head ? '<div class="sect ' + b.cls + '">' + esc(b.head.replace(/:\s*$/, '')) + '</div>' : '';
      if (b.repeat) return '<details class="rep"><summary><span class="sect ' + b.cls + '">' + esc(b.head.replace(/:\s*$/, '')) + '</span> <span class="muted">повтор, натисніть, щоб розгорнути</span></summary>' + body + '</details>';
      return '<div class="blk">' + head + body + '</div>';
    }).join('');
  }
  function songChordsList(text, ctx) {
    var seen = {}, out = [];
    songSeq(text).forEach(function (c) { c = showChord(c, ctx).shape; if (!seen[c]) { seen[c] = 1; out.push(c); } });
    return out;
  }
  /** Скільки «важких» акордів (баре або не з першої позиції) буде з цим капо. */
  function capoCost(text, st, capo) {
    var cost = 0, seen = {};
    String(text || '').replace(/\[([^\]]+)\]/g, function (m, c) {
      var sh = transposeChord(songChord(c, st), -capo);
      if (seen[sh]) return m; seen[sh] = 1;
      var g = guitarFor(sh);
      if (!g) { cost += 3; return m; }
      var pos = g.pos[0], rest = pos.slice(12).split('.');
      if (Number(rest[1]) > 1 || rest[2]) cost += 2;
      return m;
    });
    return cost;
  }
  function bestCapo(text, st) {
    if (!GUITAR) return -1;
    // Висока позиція капо незручна, тому радимо її лише за помітної переваги
    var base = capoCost(text, st, 0), best = 0, bc = base;
    for (var c = 1; c <= 7; c++) { var v = capoCost(text, st, c) + c * 0.25; if (v < bc) { bc = v; best = c; } }
    return base - bc >= 1 ? best : 0;
  }

  // --- Схеми акордів: гітара (база chords-db, MIT) і клавіатура ---
  var GUITAR = null, guitarWait = [];
  function loadGuitar(cb) {
    if (GUITAR) return cb();
    guitarWait.push(cb);
    if (guitarWait.length > 1) return;
    fetch('chords-guitar.json').then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (j) {
      GUITAR = j || {}; var w = guitarWait; guitarWait = []; w.forEach(function (f) { f(); });
    });
  }
  var DB_KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  var DB_BASS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  /** Аплікатури для гітари: { pos: [...], note: '' } */
  function guitarFor(ch) {
    var p = parseChord(ch);
    if (!p || p.pc < 0 || !GUITAR) return null;
    var byKey = GUITAR[DB_KEYS[p.pc]] || {};
    var k = chordKind(p.q) || (/^m(?!aj)/.test(p.q) ? 'minor' : 'major');
    var note = '';
    if (p.bass && (k === 'major' || k === 'minor')) {
      var sl = byKey[(k === 'minor' ? 'm' : '') + '/' + DB_BASS[noteIdx(p.bass)]];
      if (sl) return { pos: sl.split(' '), note: '' };
    }
    if (p.bass) note = 'Бас: ' + p.bass;
    var str = byKey[k];
    if (!str) { str = byKey[simpleKind(k) === 'minor' ? 'minor' : simpleKind(k)] || byKey.major; note = (note ? note + '. ' : '') + 'Показано спрощений акорд'; }
    return str ? { pos: str.split(' '), note: note } : null;
  }
  function guitarSVG(pos) {
    var fr = pos.slice(0, 6), fi = pos.slice(6, 12), rest = pos.slice(12).split('.');
    var base = Number(rest[1]) || 1, barres = (rest[2] || '').split('').map(Number);
    var X0 = 18, DX = 14, Y0 = 26, DY = 18, FRETS = 5, h = '';
    h += '<svg viewBox="0 0 110 128" class="gd" aria-hidden="true">';
    for (var j = 0; j <= FRETS; j++) h += '<line x1="' + X0 + '" y1="' + (Y0 + j * DY) + '" x2="' + (X0 + 5 * DX) + '" y2="' + (Y0 + j * DY) + '" stroke="currentColor" stroke-width="' + (j === 0 && base === 1 ? 4 : 1) + '"/>';
    for (var i = 0; i < 6; i++) h += '<line x1="' + (X0 + i * DX) + '" y1="' + Y0 + '" x2="' + (X0 + i * DX) + '" y2="' + (Y0 + FRETS * DY) + '" stroke="currentColor" stroke-width="1"/>';
    if (base > 1) h += '<text x="' + (X0 + 5 * DX + 6) + '" y="' + (Y0 + DY * 0.65) + '" font-size="11" fill="currentColor">' + base + 'fr</text>';
    barres.forEach(function (b) {
      if (!b) return;
      var idx = []; for (var i = 0; i < 6; i++) if (Number(fr[i]) === b) idx.push(i);
      if (idx.length < 2) return;
      var a = idx[0], z = 5; for (var k = 5; k >= a; k--) if (fr[k] !== 'x' && Number(fr[k]) >= b) { z = k; break; }
      h += '<rect x="' + (X0 + a * DX - 6) + '" y="' + (Y0 + (b - 0.5) * DY - 6) + '" width="' + ((z - a) * DX + 12) + '" height="12" rx="6" class="gdot"/>';
    });
    for (var s = 0; s < 6; s++) {
      var x = X0 + s * DX, f = fr[s];
      if (f === 'x') h += '<text x="' + x + '" y="' + (Y0 - 7) + '" font-size="11" text-anchor="middle" fill="currentColor">×</text>';
      else if (f === '0') h += '<circle cx="' + x + '" cy="' + (Y0 - 11) + '" r="4" fill="none" stroke="currentColor" stroke-width="1.3"/>';
      else {
        var y = Y0 + (Number(f) - 0.5) * DY;
        h += '<circle cx="' + x + '" cy="' + y + '" r="6" class="gdot"/>';
        if (fi[s] !== '0') h += '<text x="' + x + '" y="' + (y + 3.8) + '" font-size="9" text-anchor="middle" class="gfn">' + fi[s] + '</text>';
      }
    }
    return h + '</svg>';
  }
  function chordNotes(ch) {
    var p = parseChord(ch);
    if (!p || p.pc < 0) return null;
    var k = chordKind(p.q) || (/^m(?!aj)/.test(p.q) ? 'minor' : 'major');
    var iv = INTERVALS[k] || INTERVALS[simpleKind(k)] || INTERVALS.major;
    var flats = /b/.test(p.root) || p.root === 'F' || p.root === 'B';
    var bassPc = p.bass ? noteIdx(p.bass) : -1;
    var lift = bassPc >= 0 ? 12 : 0;
    var keys = iv.map(function (x) { return p.pc + x + lift; });
    // Мала терція, мала септима, знижені ступені пишемо через бемоль: C7 → B, а не A#
    var FLAT_IV = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 };
    var names = iv.map(function (x) { var n = (p.pc + x) % 12; return (flats || FLAT_IV[x % 12] ? FLAT : SHARP)[n]; });
    if (bassPc >= 0) names.unshift(p.bass);
    return { keys: keys, bass: bassPc, names: names };
  }
  function pianoSVG(n) {
    var maxKey = Math.max.apply(null, n.keys), octs = Math.max(2, Math.ceil((maxKey + 1) / 12));
    var W = 12, WH = 54, BW = 8, BH = 33, white = [0, 2, 4, 5, 7, 9, 11], blackAfter = { 0: 1, 2: 3, 5: 6, 7: 8, 9: 10 };
    var on = {}; n.keys.forEach(function (k) { on[k] = 1; });
    var h = '<svg viewBox="0 0 ' + (octs * 7 * W + 2) + ' ' + (WH + 2) + '" class="pd" aria-hidden="true">';
    for (var o = 0; o < octs; o++) white.forEach(function (pc, i) {
      var k = o * 12 + pc, cls = on[k] ? 'pk on' : (k === n.bass ? 'pk bass' : 'pk');
      h += '<rect x="' + (1 + (o * 7 + i) * W) + '" y="1" width="' + W + '" height="' + WH + '" rx="2" class="' + cls + '"/>';
    });
    for (o = 0; o < octs; o++) white.forEach(function (pc, i) {
      if (!blackAfter.hasOwnProperty(pc)) return;
      var k = o * 12 + blackAfter[pc], cls = on[k] ? 'pb on' : (k === n.bass ? 'pb bass' : 'pb');
      h += '<rect x="' + (1 + (o * 7 + i + 1) * W - BW / 2) + '" y="1" width="' + BW + '" height="' + BH + '" rx="1.5" class="' + cls + '"/>';
    });
    return h + '</svg>';
  }
  var BASS_TUNING = { 4: [4, 9, 2, 7], 5: [11, 4, 9, 2, 7], 6: [11, 4, 9, 2, 7, 0] };
  var BASS_NAMES = { 4: 'E A D G', 5: 'H E A D G', 6: 'H E A D G C' };
  /** Гриф баса: лади 0–7, позначено всі місця з потрібною нотою. Найнижча струна внизу, як у табулатурі. */
  function bassSVG(pc) {
    var tun = BASS_TUNING[state.bassStrings] || BASS_TUNING[4], n = tun.length;
    var X0 = 16, DX = 17, Y0 = 8, DY = 11, FR = 7, H = Y0 * 2 + (n - 1) * DY;
    var h = '<svg viewBox="0 0 ' + (X0 + FR * DX + 6) + ' ' + (H + 12) + '" class="bd" aria-hidden="true">';
    for (var f = 0; f <= FR; f++) h += '<line x1="' + (X0 + f * DX) + '" y1="' + Y0 + '" x2="' + (X0 + f * DX) + '" y2="' + (Y0 + (n - 1) * DY) + '" stroke="currentColor" stroke-width="' + (f === 0 ? 3 : 1) + '"/>';
    [3, 5, 7].forEach(function (f) { h += '<text x="' + (X0 + (f - 0.5) * DX) + '" y="' + (H + 9) + '" font-size="8" text-anchor="middle" fill="currentColor" opacity=".6">' + f + '</text>'; });
    for (var i = 0; i < n; i++) {
      var y = Y0 + (n - 1 - i) * DY;
      h += '<line x1="' + X0 + '" y1="' + y + '" x2="' + (X0 + FR * DX) + '" y2="' + y + '" stroke="currentColor" stroke-width="' + (i < 2 ? 1.6 : 1.2) + '"/>';
      h += '<text x="3" y="' + (y + 3) + '" font-size="8" fill="currentColor" opacity=".6">' + SHARP[tun[i]] + '</text>';
      for (f = 0; f <= FR; f++) {
        if ((tun[i] + f) % 12 !== pc) continue;
        var x = f === 0 ? X0 - 5 : X0 + (f - 0.5) * DX;
        h += f === 0 ? '<circle cx="' + x + '" cy="' + y + '" r="3.4" fill="none" stroke="var(--deep)" stroke-width="1.6"/>' : '<circle cx="' + x + '" cy="' + y + '" r="4.4" class="gdot"/>';
      }
    }
    return h + '</svg>';
  }
  function playBtn(spec, ch) { return '<button class="ib playch" data-play="' + esc(spec) + '" aria-label="Послухати ' + esc(ch) + '">🔊</button>'; }
  /** Рядок над схемою: назва акорду, поруч кнопка звуку (і, у віконці, кнопка «Змінити»). */
  function chHead(title, play, extra) { return '<div class="chh"><b>' + title + '</b><span class="chb">' + (play || '') + (extra || '') + '</span></div>'; }
  function chordCard(ch, posIdx, extra) {
    if (state.inst === 'bass') {
      var parts = String(ch).split('|'), chord = parts[1] || parts[0], pb = parseChord(chord);
      var note = parts[1] ? parts[0] : (pb ? (pb.bass || pb.root) : '');
      var npc = noteIdx(note);
      return '<div class="chc">' + chHead(esc(note), npc >= 0 ? playBtn(note + '|bass', note) : '', extra) +
        (npc >= 0 ? bassSVG(npc) : '<div class="muted sm">Невідома нота</div>') + '</div>';
    }
    if (state.inst === 'piano') {
      var n = chordNotes(ch);
      return '<div class="chc">' + chHead(esc(ch), n ? playBtn(ch + '|piano', ch) : '', extra) + (n ? pianoSVG(n) + '<div class="muted sm">' + esc(n.names.join(' · ')) + '</div>' : '<div class="muted sm">Невідомий акорд</div>') + '</div>';
    }
    var g = guitarFor(ch);
    if (!GUITAR) return '<div class="chc">' + chHead(esc(ch), '', extra) + '<div class="muted sm">Завантаження…</div></div>';
    if (!g) return '<div class="chc">' + chHead(esc(ch), '', extra) + '<div class="muted sm">Схеми немає</div></div>';
    var i = Math.min(posIdx || 0, g.pos.length - 1);
    return '<div class="chc">' + chHead(esc(ch), playBtn(ch + '|guitar|' + i, ch), extra) + guitarSVG(g.pos[i]) + (g.note ? '<div class="muted sm">' + esc(g.note) + '</div>' : '') +
      (posIdx !== undefined && g.pos.length > 1 ? '<div class="chnav"><button data-pv="-1" aria-label="Попередня аплікатура">‹</button><span>' + (i + 1) + ' з ' + g.pos.length + '</span><button data-pv="1" aria-label="Наступна аплікатура">›</button></div>' : '') + '</div>';
  }
  var pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } }
  function openPop(el) {
    closePop();
    var ch = el.getAttribute(state.inst === 'piano' ? 'data-real' : 'data-c') || el.getAttribute('data-c'), idx = 0;
    if (state.inst !== 'bass' && ch.indexOf('|') >= 0) ch = ch.split('|')[1];
    pop = document.createElement('div');
    pop.className = 'chpop';
    var k = el.getAttribute('data-k');
    function fill() { pop.innerHTML = chordCard(ch, idx, k !== null && canEditSong() ? '<button class="ib" data-edk="' + k + '" aria-label="Змінити акорд">✏️</button>' : ''); }
    function place() {
      var r = el.getBoundingClientRect(), w = pop.offsetWidth, hgt = pop.offsetHeight;
      var left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      var top = r.bottom + 6; if (top + hgt > window.innerHeight - 70) top = Math.max(8, r.top - hgt - 6);
      pop.style.left = left + 'px'; pop.style.top = top + 'px';
    }
    fill();
    document.body.appendChild(pop);
    place();
    pop.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pv]');
      if (b) { var g = guitarFor(ch); if (g) idx = (idx + Number(b.dataset.pv) + g.pos.length) % g.pos.length; fill(); place(); }
      var pl = e.target.closest('[data-play]'); if (pl) playChord(pl.dataset.play);
      var ed = e.target.closest('[data-edk]'); if (ed) { closePop(); editChord(Number(ed.dataset.edk)); }
      e.stopPropagation();
    });
    if (state.inst === 'guitar' && !GUITAR) loadGuitar(function () { if (pop) { fill(); place(); } });
  }
  document.addEventListener('click', function (e) {
    var pl0 = e.target.closest && e.target.closest('.chgrid [data-play]');
    if (pl0) { playChord(pl0.dataset.play); return; }
    var c = e.target.closest && e.target.closest('.song .ch[data-c]');
    if (c) { e.preventDefault(); openPop(c); return; }
    if (pop && !e.target.closest('.chpop')) closePop();
  });
  window.addEventListener('scroll', closePop, { passive: true });
  window.addEventListener('hashchange', function () { closePop(); closeSheet(); });

  // ---------- виправлення пісень (адміни і музиканти, лише в Telegram) ----------
  function canEditSong() { return inTelegram && !!(state.me && state.me.songEdit); }
  var LOOK = { 'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'М': 'M', 'а': 'a', 'с': 'c', 'е': 'e', 'о': 'o', 'р': 'p', 'х': 'x', 'і': 'i', 'у': 'y', 'т': 'm', 'м': 'm', 'ѕ': 's', 'ј': 'j' };
  var CHORD_OK = /^[A-H](#|b)?(m|min|mi|maj|M|dim|aug|sus|add|°|ø|\+|-|Δ|\d|\(|\)|#|b)*(\/[A-H](#|b)?)?$/;
  function fixChord(c) {
    c = String(c || '').trim().replace(/[А-Яа-яЁёІіЇїЄєҐґѕј]/g, function (x) { return LOOK[x] || x; });
    return { c: c, ok: CHORD_OK.test(c.replace('6/9', '69')) };
  }
  function checkSongText(t) {
    var bad = {};
    var out = String(t || '').replace(/\[([^\]]*)\]/g, function (m, c) { var f = fixChord(c); if (!f.ok) bad[f.c || '[]'] = 1; return '[' + f.c + ']'; });
    return { text: out, bad: Object.keys(bad) };
  }
  function chordAt(text, k) { var i = 0, r = null; String(text).replace(/\[([^\]]+)\]/g, function (m, c) { if (i++ === k) r = c; return m; }); return r; }
  /** Замінює k-тий акорд (або всі такі самі) на новий. Порожній новий акорд прибирає його. */
  function replaceChord(text, k, oldC, newC, all) {
    var i = 0;
    return String(text).replace(/\[([^\]]+)\]/g, function (m, c) {
      var hit = all ? c === oldC : i === k; i++;
      return hit ? (newC ? '[' + newC + ']' : '') : m;
    });
  }
  function saveSong(id, field, oldText, newText, done) {
    toast('Зберігаю…');
    post({ action: 'song_edit', id: id, field: field, old: oldText, text: newText }).then(function (res) {
      if (res && res.ok) {
        var s = state.data.songs.filter(function (x) { return x.id === id; })[0];
        if (s) { s[field] = res.text; lsSet('data', state.data); }
        toast(res.same ? 'Змін немає' : 'Збережено. Зміну бачать усі.');
        done(true, res);
      } else {
        if (res && res.conflict) {
          var s2 = state.data.songs.filter(function (x) { return x.id === id; })[0];
          if (s2) { s2[field] = res.current; lsSet('data', state.data); }
        }
        done(false, res || {});
      }
    }).catch(function () { done(false, { error: 'Немає зв’язку з сервером. Спробуйте ще раз.' }); });
  }
  function closeSheet() { var x = document.querySelector('.edsheet'); if (x) x.remove(); }
  function editChord(k) {
    if (!curSong) return;
    var raw = chordAt(curSong.raw, k); if (raw === null) return;
    var st = curSong.st, id = curSong.id, field = curSong.field, base = curSong.raw;
    var count = (base.match(/\[([^\]]+)\]/g) || []).filter(function (m) { return m.slice(1, -1) === raw; }).length;
    closeSheet();
    var el = document.createElement('div');
    el.className = 'edsheet';
    el.innerHTML = '<div class="eds-in" role="dialog" aria-label="Змінити акорд"><b>Змінити акорд ' + esc(transposeChord(raw, st)) + '</b>' +
      (curSong.autoSimple ? '<div class="muted sm">Ви бачите спрощені акорди, а виправляєте повний акорд з таблиці.</div>' : '') +
      (field === 'textSimple' ? '<div class="muted sm">Виправляєте варіант з простими акордами.</div>' : '') +
      '<input id="edc" value="' + esc(transposeChord(raw, st)) + '" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Новий акорд">' +
      '<div class="muted sm" id="edhint"></div>' +
      (count > 1 ? '<label class="edall"><input type="checkbox" id="edall"> Замінити всі ' + esc(transposeChord(raw, st)) + ' у пісні (' + count + ')</label>' : '') +
      '<div class="btns"><button class="btn" id="edsave">Зберегти</button><button class="btn light" id="eddel">Прибрати акорд</button><button class="btn light" id="edx">Скасувати</button></div>' +
      '<div class="muted sm">Зміна одразу піде в таблицю, і її побачать усі.</div></div>';
    document.body.appendChild(el);
    var inp = el.querySelector('#edc'), hint = el.querySelector('#edhint'), save = el.querySelector('#edsave');
    function target() { var f = fixChord(inp.value); return { ok: f.ok, c: f.ok ? transposeChord(f.c, -st) : f.c, shown: f.c }; }
    function upd() {
      var t = target();
      save.disabled = !t.ok;
      hint.textContent = !inp.value.trim() ? 'Введіть акорд, наприклад Am7 або D/F#.' : !t.ok ? 'Не схоже на акорд. Приклади: Am, F#m7, Cadd9, D/F#.' :
        st ? 'Пісня зараз в іншій тональності. У таблицю запишеться ' + t.c + (curSong.key ? ' (тональність ' + curSong.key + ')' : '') + '.' : '';
    }
    upd(); inp.oninput = upd;
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { } }, 50);
    function go(newC) {
      var all = !!(el.querySelector('#edall') && el.querySelector('#edall').checked);
      var next = replaceChord(base, k, raw, newC, all);
      save.disabled = true;
      saveSong(id, field, base, next, function (ok, res) {
        if (ok) { closeSheet(); render(); return; }
        save.disabled = false;
        hint.textContent = res.error || 'Не вдалося зберегти.';
        if (res.conflict) { closeSheet(); render(); toast('Пісню змінив хтось інший. Показую новий варіант, спробуйте ще раз.'); }
      });
    }
    save.onclick = function () { var t = target(); if (t.ok) go(t.c); };
    el.querySelector('#eddel').onclick = function () { go(''); };
    el.querySelector('#edx').onclick = closeSheet;
    el.onclick = function (e) { if (e.target === el) closeSheet(); };
    inp.onkeydown = function (e) { if (e.key === 'Enter') save.click(); if (e.key === 'Escape') closeSheet(); };
  }
  function draftKey(id, f) { return id + '|' + f; }
  function songEditor(s) {
    var f = state.editField || 'text', dk = draftKey(s.id, f);
    var val = state.drafts.hasOwnProperty(dk) ? state.drafts[dk] : (s[f] || '');
    return '<div class="card"><h3>✏️ ' + esc(s.title) + '</h3>' +
      '<div class="sw" role="group" aria-label="Що редагувати"><button data-ef="text" class="' + (f === 'text' ? 'on' : '') + '">Повні акорди</button><button data-ef="textSimple" class="' + (f === 'textSimple' ? 'on' : '') + '">Прості акорди</button></div>' +
      '<div class="muted sm">Акорди в квадратних дужках перед складом: [Am]Господь мій [F]пастир. Назву розділу пишемо окремим рядком, наприклад «Куплет 1:» або «Приспів:». ' +
      (s.key ? 'Акорди тут у тональності ' + esc(s.key) + ', як у таблиці.' : 'Акорди тут такі, як у таблиці, без транспонування.') + '</div>' +
      (f === 'textSimple' && !s.textSimple ? '<div class="muted sm">Простого варіанта ще немає, додаток спрощує акорди сам. Заповнюйте, лише якщо автоматичне спрощення не підходить.</div>' : '') +
      (state.editNote ? '<div class="capo-note">' + esc(state.editNote) + '</div>' : '') +
      '<textarea id="edtext" class="edtext" rows="16" spellcheck="false" autocapitalize="off">' + esc(val) + '</textarea>' +
      '<div class="muted sm" id="edbad"></div>' +
      '<div class="btns"><button class="btn" id="edtsave">Зберегти</button><button class="btn light" id="edtx">Скасувати</button></div>' +
      '<div class="label">Як це виглядатиме</div><div class="song" id="edprev" style="--song-size:' + state.songSize + 'px"></div></div>';
  }
  function songEditorAfter(s) {
    var f = state.editField || 'text', dk = draftKey(s.id, f);
    var ta = document.getElementById('edtext'), bad = document.getElementById('edbad'), prev = document.getElementById('edprev'), save = document.getElementById('edtsave'), tmr = 0;
    function upd() {
      var chk = checkSongText(ta.value);
      bad.textContent = chk.bad.length ? 'Не схожі на акорди: ' + chk.bad.slice(0, 8).join(', ') + '. Виправте перед збереженням.' : '';
      save.disabled = !!chk.bad.length || (f === 'text' && !ta.value.trim());
      var keep = state.simple; state.simple = false;
      try { prev.innerHTML = renderSong(chk.text, { st: 0, capo: 0, tonic: -1 }); } finally { state.simple = keep; }
    }
    upd();
    ta.oninput = function () { state.drafts[dk] = ta.value; clearTimeout(tmr); tmr = setTimeout(upd, 250); };
    [].forEach.call(document.querySelectorAll('[data-ef]'), function (b) { b.onclick = function () { state.drafts[dk] = ta.value; state.editField = b.dataset.ef; state.editNote = ''; render(); }; });
    document.getElementById('edtx').onclick = function () {
      if (state.drafts.hasOwnProperty(dk) && state.drafts[dk] !== (s[f] || '') && !confirmLeave()) return;
      delete state.drafts[draftKey(s.id, 'text')]; delete state.drafts[draftKey(s.id, 'textSimple')];
      state.editing = null; state.editNote = ''; render();
    };
    save.onclick = function () {
      var chk = checkSongText(ta.value);
      if (chk.bad.length) return;
      save.disabled = true;
      saveSong(s.id, f, s[f] || '', chk.text, function (ok, res) {
        if (ok) {
          delete state.drafts[draftKey(s.id, 'text')]; delete state.drafts[draftKey(s.id, 'textSimple')];
          state.editing = null; state.editNote = ''; render(); return;
        }
        save.disabled = false;
        if (res.conflict) { state.editNote = 'Поки ви редагували, пісню змінив хтось інший. Ваш варіант лишився в полі. Перевірте, чи не стираєте чужу правку, і збережіть ще раз.'; render(); }
        else bad.textContent = res.error || 'Не вдалося зберегти.';
      });
    };
  }
  function confirmLeave() {
    // Без діалогів браузера: друге натискання «Скасувати» протягом 4 секунд підтверджує вихід
    if (confirmLeave.t && Date.now() - confirmLeave.t < 4000) { confirmLeave.t = 0; return true; }
    confirmLeave.t = Date.now(); toast('Зміни не збережено. Натисніть «Скасувати» ще раз, щоб вийти.'); return false;
  }

  // ---------- партії інструментів ----------
  var INST_PART = { guitar: 'гітара', piano: 'клавішні', bass: 'бас' };
  var PART_ICON = { 'ноти pdf': '📄', 'midi': '🎹', 'аудіо': '🎧' };
  function driveDl(id) { return 'https://drive.google.com/uc?export=download&id=' + encodeURIComponent(id); }
  function partItem(p) {
    var t = String(p.type || '').toLowerCase(), h = '<div class="part"><span class="pico">' + (PART_ICON[t] || '📁') + '</span><div class="grow"><div>' + esc(p.name || p.type) + '</div><div class="muted sm">' + esc(p.type || '') + '</div>';
    if (t === 'аудіо' && p.file) h += '<audio controls preload="none" src="' + esc(driveDl(p.file)) + '"></audio>';
    if (t === 'midi') h += '<div class="midibar" id="mb-' + esc(p.id) + '"></div>';
    h += '</div><div class="pbtns">';
    if (t === 'ноти pdf') h += '<a class="btn sm light" href="' + esc(p.url) + '" data-ext>Відкрити</a>';
    else if (t === 'midi') h += '<button class="btn sm light" data-midi="' + esc(p.id) + '">▶︎ Слухати</button>';
    if (t !== 'ноти pdf' && p.file) h += '<a class="ib" href="' + esc(driveDl(p.file)) + '" data-ext aria-label="Завантажити">⬇️</a>';
    if (canEditSong()) h += '<button class="ib" data-pdel="' + esc(p.id) + '" aria-label="Видалити партію">🗑</button>';
    return h + '</div></div>';
  }
  function partsBlock(d, s) {
    var all = (d.parts || []).filter(function (p) { return p.song === s.id; });
    if (!all.length) return canEditSong() ? '<div class="muted sm parts-hint">Партій до цієї пісні ще немає. Щоб додати ноти, MIDI чи аудіо для інструмента, надішліть файл боту.</div>' : '';
    var mine = INST_PART[state.inst], cur = all.filter(function (p) { return String(p.inst).toLowerCase() === mine; }), rest = all.filter(function (p) { return String(p.inst).toLowerCase() !== mine; });
    var groups = {};
    rest.forEach(function (p) { (groups[p.inst] = groups[p.inst] || []).push(p); });
    var h = '<div class="parts"><div class="label">🎼 Партії</div>';
    h += cur.length ? '<div class="pgrp"><b>' + esc(cur[0].inst) + '</b>' + cur.map(partItem).join('') + '</div>' : '<div class="muted sm">Для інструмента «' + esc(mine.charAt(0).toUpperCase() + mine.slice(1)) + '» партій немає.</div>';
    if (rest.length) h += '<details class="pmore"><summary>Партії інших інструментів (' + rest.length + ')</summary>' +
      Object.keys(groups).map(function (k) { return '<div class="pgrp"><b>' + esc(k) + '</b>' + groups[k].map(partItem).join('') + '</div>'; }).join('') + '</details>';
    return h + '</div>';
  }

  // --- Програвач MIDI: розбір файлу і простий синтезатор на Web Audio ---
  function parseMidi(buf) {
    var d = new DataView(buf), p = 0;
    function u32() { var v = d.getUint32(p); p += 4; return v; }
    function u16() { var v = d.getUint16(p); p += 2; return v; }
    function vlq() { var v = 0, b; do { b = d.getUint8(p++); v = (v << 7) | (b & 127); } while (b & 128); return v; }
    function tag() { var s = String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3)); p += 4; return s; }
    if (tag() !== 'MThd') throw new Error('Це не MIDI');
    var hl = u32(), hs = p; u16(); var ntr = u16(), div = u16(); p = hs + hl;
    if (div & 0x8000) div = 480;
    var ev = [];
    for (var t = 0; t < ntr && p < d.byteLength; t++) {
      if (tag() !== 'MTrk') break;
      var len = u32(), end = p + len, tick = 0, run = 0, seq = 0;
      while (p < end) {
        tick += vlq();
        var st = d.getUint8(p);
        if (st === 0xFF) { p++; var ty = d.getUint8(p++), ml = vlq(); if (ty === 0x51 && ml === 3) ev.push({ k: tick, s: seq++, tempo: (d.getUint8(p) << 16) | (d.getUint8(p + 1) << 8) | d.getUint8(p + 2) }); p += ml; continue; }
        if (st === 0xF0 || st === 0xF7) { p++; p += vlq(); continue; }
        if (st & 0x80) { run = st; p++; }
        var type = run & 0xF0, ch = run & 15;
        if (type === 0xC0 || type === 0xD0) { var a1 = d.getUint8(p++); if (type === 0xC0) ev.push({ k: tick, s: seq++, ch: ch, prog: a1 }); continue; }
        var n = d.getUint8(p++), v = d.getUint8(p++);
        if (type === 0x90 && v > 0) ev.push({ k: tick, s: seq++, ch: ch, on: n, v: v });
        else if (type === 0x80 || type === 0x90) ev.push({ k: tick, s: seq++, ch: ch, off: n });
      }
      p = end;
    }
    ev.sort(function (a, b) { return a.k - b.k || (a.tempo !== undefined ? -1 : 0) - (b.tempo !== undefined ? -1 : 0) || (a.off !== undefined ? -1 : 0) - (b.off !== undefined ? -1 : 0); });
    var tempo = 500000, lastK = 0, sec = 0, prog = {}, open = {}, notes = [];
    ev.forEach(function (e) {
      sec += (e.k - lastK) * tempo / div / 1e6; lastK = e.k;
      if (e.tempo !== undefined) tempo = e.tempo;
      else if (e.prog !== undefined) prog[e.ch] = e.prog;
      else if (e.on !== undefined) (open[e.ch * 128 + e.on] = open[e.ch * 128 + e.on] || []).push({ t: sec, n: e.on, v: e.v / 127, ch: e.ch, pr: prog[e.ch] || 0 });
      else if (e.off !== undefined) { var o = (open[e.ch * 128 + e.off] || []).shift(); if (o) { o.d = Math.max(0.05, sec - o.t); notes.push(o); } }
    });
    Object.keys(open).forEach(function (k) { open[k].forEach(function (o) { o.d = 0.5; notes.push(o); }); });
    notes.sort(function (a, b) { return a.t - b.t; });
    var total = notes.reduce(function (m, x) { return Math.max(m, x.t + x.d); }, 0);
    return { notes: notes, total: total };
  }
  function midiNote(ac, out, x, when, dur) {
    if (x.ch === 9) { // ударні: шум або низький удар
      if (x.n === 35 || x.n === 36) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.frequency.setValueAtTime(120, when); o.frequency.exponentialRampToValueAtTime(40, when + 0.15);
        g.gain.setValueAtTime(0.9 * x.v, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.25);
        o.connect(g); g.connect(out); o.start(when); o.stop(when + 0.3); return;
      }
      var len = Math.floor(ac.sampleRate * 0.2), b = ac.createBuffer(1, len, ac.sampleRate), dd = b.getChannelData(0);
      var short = x.n >= 42 && x.n !== 38 && x.n !== 40;
      for (var i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, short ? 12 : 4);
      var src = ac.createBufferSource(), gn = ac.createGain(), f = ac.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = short ? 6000 : 1200;
      src.buffer = b; gn.gain.value = 0.5 * x.v; src.connect(f); f.connect(gn); gn.connect(out); src.start(when); return;
    }
    var hz = midiHz(x.n);
    if ((x.pr >= 32 && x.pr <= 39) || (x.pr >= 24 && x.pr <= 31)) { pluck(ac, hz, when, Math.min(4, dur + 0.4), 0.7 * x.v, 0.996, out); return; }
    var g2 = ac.createGain(), end = when + dur;
    g2.gain.setValueAtTime(0.0001, when); g2.gain.exponentialRampToValueAtTime(0.25 * x.v, when + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.12 * x.v, when + Math.min(dur, 0.4)); g2.gain.setValueAtTime(0.12 * x.v, end); g2.gain.exponentialRampToValueAtTime(0.0001, end + 0.2);
    g2.connect(out);
    [['triangle', 1, 1], ['sine', 2, 0.35]].forEach(function (w) { var o2 = ac.createOscillator(), wg = ac.createGain(); o2.type = w[0]; o2.frequency.value = hz * w[1]; wg.gain.value = w[2]; o2.connect(wg); wg.connect(g2); o2.start(when); o2.stop(end + 0.25); });
  }
  var midiP = { id: null, timer: 0, out: null, rate: 1, cache: {} };
  function midiStop() {
    clearInterval(midiP.timer);
    if (midiP.out) { try { midiP.out.disconnect(); } catch (e) { } }
    midiP.out = null; var id = midiP.id; midiP.id = null;
    if (id) midiUi(id);
  }
  function midiUi(id, text) {
    var b = document.querySelector('[data-midi="' + id + '"]'), bar = document.getElementById('mb-' + id);
    var on = midiP.id === id;
    if (b) b.textContent = on ? '⏹ Стоп' : '▶︎ Слухати';
    if (bar) bar.innerHTML = on ? '<span class="muted sm">' + (text || '') + '</span> <select data-mrate aria-label="Швидкість">' + [0.5, 0.75, 1].map(function (r) { return '<option value="' + r + '"' + (midiP.rate === r ? ' selected' : '') + '>' + String(r).replace('.', ',') + '×</option>'; }).join('') + '</select>' : '';
    var sel = bar && bar.querySelector('[data-mrate]');
    if (sel) sel.onchange = function () { midiP.rate = Number(sel.value); var keep = id; midiStop(); midiStart(keep); };
  }
  function midiStart(id) {
    var ac = actx(); if (!ac) { toast('Цей браузер не відтворює звук'); return; }
    midiStop();
    midiP.id = id; midiUi(id, 'Завантаження…');
    var got = midiP.cache[id] ? Promise.resolve(midiP.cache[id]) : fetch(API + '?action=part&id=' + encodeURIComponent(id)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'Файл недоступний');
      var bin = atob(j.b64), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var m = parseMidi(u.buffer); midiP.cache[id] = m; return m;
    });
    got.then(function (m) {
      if (midiP.id !== id) return;
      if (!m.notes.length) { toast('У цьому MIDI немає нот'); midiStop(); return; }
      var out = ac.createGain(); out.gain.value = 0.7; out.connect(ac.destination); midiP.out = out;
      var rate = midiP.rate, t0 = ac.currentTime + 0.15, i = 0, total = m.total / rate;
      function pump() {
        if (midiP.out !== out) return;
        var horizon = ac.currentTime + 1.2;
        while (i < m.notes.length && t0 + m.notes[i].t / rate < horizon) { var x = m.notes[i++]; midiNote(ac, out, x, t0 + x.t / rate, x.d / rate); }
        var now = Math.max(0, ac.currentTime - t0);
        if (now > total + 0.5) { midiStop(); return; }
        var lbl = document.querySelector('#mb-' + id + ' .muted');
        if (lbl) lbl.textContent = fmtT(now) + ' / ' + fmtT(total);
      }
      midiUi(id, '0:00 / ' + fmtT(total));
      pump(); midiP.timer = setInterval(pump, 250);
    }).catch(function (e) { toast('Не вдалося відкрити MIDI: ' + (e && e.message || 'помилка')); midiStop(); });
  }
  function partsAfter() {
    [].forEach.call(document.querySelectorAll('[data-midi]'), function (b) { b.onclick = function () { if (midiP.id === b.dataset.midi) midiStop(); else midiStart(b.dataset.midi); }; });
    [].forEach.call(document.querySelectorAll('[data-pdel]'), function (b) {
      b.onclick = function () {
        if (!(b._t && Date.now() - b._t < 4000)) { b._t = Date.now(); toast('Натисніть 🗑 ще раз, щоб видалити цю партію'); return; }
        b.disabled = true;
        post({ action: 'part_delete', id: b.dataset.pdel }).then(function (r) {
          if (r && r.ok) { state.data.parts = (state.data.parts || []).filter(function (p) { return p.id !== b.dataset.pdel; }); lsSet('data', state.data); toast('Партію видалено'); render(); }
          else { b.disabled = false; toast(r && r.error || 'Не вдалося видалити'); }
        }).catch(function () { b.disabled = false; toast('Немає зв’язку з сервером'); });
      };
    });
    if (midiP.id) midiUi(midiP.id);
  }

  // ---------- зміна списку пісень на неділю (адміни й музиканти) ----------
  function nextSundayLabel() { var d = new Date(); d.setDate(d.getDate() + (7 - d.getDay()) % 7); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function normQ(t) { return String(t || '').toLowerCase().replace(/\[[^\]]*\]/g, '').replace(/[’'ʼ`]/g, '').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); }
  function songSearchLocal(d, q) {
    var words = normQ(q).split(' ').filter(Boolean); if (!words.length) return [];
    var nq = words.join(' ');
    return d.songs.map(function (x) {
      var t = normQ(x.title), all = t + ' ' + normQ(x.author) + ' ' + normQ(x.text);
      var sc = t.indexOf(nq) === 0 ? 4 : t.indexOf(nq) >= 0 ? 3 : words.every(function (w) { return t.indexOf(w) >= 0; }) ? 2 : words.every(function (w) { return all.indexOf(w) >= 0; }) ? 1 : 0;
      return { x: x, s: sc };
    }).filter(function (o) { return o.s; }).sort(function (a, b) { return b.s - a.s || a.x.title.localeCompare(b.x.title, 'uk'); }).map(function (o) { return o.x; });
  }
  function sunEditor(d) {
    var byId = {}; d.songs.forEach(function (x) { byId[x.id] = x; });
    var sel = state.sunDraft.filter(function (id) { return byId[id]; });
    var q = state.sunQ || '', found = q ? songSearchLocal(d, q).slice(0, 10) : [];
    function last(x) { return x.lastSunday ? '<span class="muted sm"> · було ' + esc(String(x.lastSunday).slice(0, 5)) + '</span>' : ''; }
    return '<div class="card"><h3>Пісні на неділю ' + nextSundayLabel() + '</h3>' +
      (state.sunNote ? '<div class="capo-note">' + esc(state.sunNote) + '</div>' : '') +
      (sel.length ? '<div class="list sunsel">' + sel.map(function (id, i) {
        return '<div class="item"><div class="ico">' + (i + 1) + '</div><div class="grow">' + esc(byId[id].title) + '</div>' +
          (i > 0 ? '<button class="ib" data-sup="' + esc(id) + '" aria-label="Вище">⬆️</button>' : '') + '<button class="ib" data-sdel="' + esc(id) + '" aria-label="Прибрати">❌</button></div>';
      }).join('') + '</div>' : '<div class="muted">Поки нічого не вибрано.</div>') +
      '<div class="label">Додати пісню</div><input class="search" id="sunq" placeholder="Кілька букв назви або слова з тексту" value="' + esc(q) + '" autocomplete="off">' +
      (q ? (found.length ? '<div class="list">' + found.map(function (x) {
        var on = sel.indexOf(x.id) >= 0;
        return '<div class="item"><div class="grow">' + esc(x.title) + last(x) + '</div>' + (on ? '<span class="pill">✅ у списку</span>' : '<button class="ib" data-sadd="' + esc(x.id) + '" aria-label="Додати">➕</button>') + '</div>';
      }).join('') + '</div>' : '<div class="muted sm">Нічого не знайдено. Спробуйте інші слова.</div>') : '') +
      '<div class="btns"><button class="btn" id="sunsave">💾 Зберегти</button><button class="btn light" id="sunclear">🧹 Очистити</button><button class="btn light" id="suncancel">Скасувати</button></div>' +
      '<div class="muted sm">Пісні йдуть у тому порядку, в якому їх співатимуть. Зміна одразу піде в таблицю, і її побачать усі.</div></div>';
  }
  function sunEditorAfter(d) {
    function on(sel, fn) { [].forEach.call(document.querySelectorAll(sel), function (b) { b.onclick = function () { fn(b); }; }); }
    var q = document.getElementById('sunq'), t = 0;
    if (q) {
      q.oninput = function () { clearTimeout(t); t = setTimeout(function () { state.sunQ = q.value; render(); var q2 = document.getElementById('sunq'); if (q2) { q2.focus(); q2.setSelectionRange(q2.value.length, q2.value.length); } }, 300); };
    }
    on('[data-sadd]', function (b) { if (state.sunDraft.indexOf(b.dataset.sadd) < 0) state.sunDraft.push(b.dataset.sadd); render(); });
    on('[data-sdel]', function (b) { state.sunDraft = state.sunDraft.filter(function (x) { return x !== b.dataset.sdel; }); render(); });
    on('[data-sup]', function (b) { var i = state.sunDraft.indexOf(b.dataset.sup); if (i > 0) { state.sunDraft.splice(i, 1); state.sunDraft.splice(i - 1, 0, b.dataset.sup); } render(); });
    on('#sunclear', function () { state.sunDraft = []; render(); });
    on('#suncancel', function () { state.sunEdit = false; state.sunNote = ''; state.sunQ = ''; render(); });
    on('#sunsave', function (b) {
      b.disabled = true; toast('Зберігаю…');
      post({ action: 'sunday_set', ids: state.sunDraft, old: state.sunOld }).then(function (r) {
        if (r && r.ok) {
          var pos = {}; state.sunDraft.forEach(function (id, i) { pos[id] = i + 1; });
          d.songs.forEach(function (x) { x.sunday = !!pos[x.id]; x.order = pos[x.id] || 999; if (pos[x.id]) x.lastSunday = r.sunday; });
          lsSet('data', state.data); state.sunEdit = false; state.sunNote = ''; state.sunQ = '';
          toast(state.sunDraft.length ? 'Пісні на неділю збережено' : 'Список очищено'); render(); return;
        }
        b.disabled = false;
        if (r && r.conflict) { state.sunOld = r.current; state.sunNote = 'Поки ви редагували, список змінив хтось інший. Ваш варіант лишився, перевірте його і збережіть ще раз.'; render(); }
        else toast(r && r.error || 'Не вдалося зберегти');
      }).catch(function () { b.disabled = false; toast('Немає зв’язку з сервером'); });
    });
  }
  function sunEditStart(d) {
    var cur = sundayList(d).map(function (x) { return x.id; });
    state.sunEdit = true; state.sunDraft = cur.slice(); state.sunOld = cur; state.sunQ = ''; state.sunNote = ''; render(); window.scrollTo(0, 0);
  }

  function semis(fromKey, toKey) {
    var a = parseChord(fromKey), b = parseChord(toKey);
    if (!a || !b || a.pc < 0 || b.pc < 0) return 0;
    var x = (b.pc - a.pc + 12) % 12; return x > 6 ? x - 12 : x;
  }
  function sundayList(d) { return d.songs.filter(function (x) { return x.sunday; }).sort(function (a, b) { return a.order - b.order; }); }
  function songFromArg(d, arg) {
    var m = /^sun(\d+)$/.exec(arg || '');
    if (m) { var l = sundayList(d), i = Number(m[1]); return l[i] ? { s: l[i], sun: i, total: l.length } : null; }
    var s = d.songs.filter(function (x) { return x.id === arg; })[0];
    return s ? { s: s, sun: -1 } : null;
  }
  /** Зсув тональності: зміна в цьому сеансі → тональність на неділю (у режимі «Неділя») → моя збережена → 0. */
  function keyOffset(s, sunday) {
    if (state.songKey.hasOwnProperty(s.id)) return state.songKey[s.id];
    if (sunday && s.sundayKey && s.key) return semis(s.key, s.sundayKey);
    var my = lsGet('myKeys', {}) || {};
    return my.hasOwnProperty(s.id) ? my[s.id] : 0;
  }
  var curSong = null, sunFrom = '';
  window.addEventListener('hashchange', function (e) {
    var was = String(e.oldURL || '').split('#')[1] || '', now = location.hash.slice(1);
    if (/^songs\/sun/.test(now) && !/^songs\/sun/.test(was)) sunFrom = was === 'songs' ? 'list' : 'other';
  });
  var yt = { api: false, player: null, a: -1, b: -1, timer: 0, rate: 1 };
  PAGES.songs = function (d, arg) {
    if (arg) {
      var found = songFromArg(d, arg);
      if (!found) return '<div class="empty">Пісню не знайдено</div>';
      var s = found.s, sun = found.sun;
      var st = keyOffset(s, sun >= 0);
      var myKeys = lsGet('myKeys', {}) || {};
      curSong = { id: s.id, st: st, sun: sun, total: found.total, key: s.key || '' };
      var hasChords = /\[[^\]]+\]/.test(s.text || '');
      var rawChords = (String(s.text || '').match(/\[([^\]]+)\]/g) || []).map(function (m) { return m.slice(1, -1); });
      var canSimple = hasChords && (!!s.textSimple || rawChords.some(function (c) { return simplifyChord(c) !== c; }));
      var text = state.simple && canSimple && s.textSimple ? s.textSimple : s.text;
      curSong.field = text === s.text ? 'text' : 'textSimple'; curSong.raw = text || ''; curSong.autoSimple = state.simple && canSimple && !s.textSimple;
      if (state.editing === s.id) return songEditor(s);
      var guitarish = state.inst === 'guitar';
      var capo = guitarish ? (state.capo[s.id] || 0) : 0;
      var keyName = s.key ? songChord(s.key, st) : (rawChords[0] ? songChord(rawChords[0], st) : '');
      var tonic = keyName ? (parseChord(keyName) || { pc: -1 }).pc : -1;
      var ctx = { st: st, capo: capo, tonic: tonic };
      if (state.inst === 'bass' && hasChords) {
        ctx.bass = bassLine(songSeq(text).map(function (c) { return songChord(c, st); })); ctx.i = 0;
      }
      var list = hasChords ? songChordsList(text, { st: st, capo: capo, tonic: tonic, bass: ctx.bass, i: 0 }) : [];
      if (hasChords && state.chords && guitarish && !GUITAR) loadGuitar(render);
      var best = hasChords && guitarish ? bestCapo(text, st) : -1;
      var h = (sun >= 0 ? '<div class="sunnav"><a class="btn sm light" data-sun="' + (sun - 1) + '" href="#songs/sun' + (sun - 1) + '"' + (sun > 0 ? '' : ' aria-disabled="true" tabindex="-1"') + '>‹ Попередня</a><span>Неділя: ' + (sun + 1) + ' з ' + found.total + '</span><a class="btn sm light" data-sun="' + (sun + 1) + '" href="#songs/sun' + (sun + 1) + '"' + (sun < found.total - 1 ? '' : ' aria-disabled="true" tabindex="-1"') + '>Наступна ›</a><a class="btn sm light" id="sunx" href="#songs">✕ Вийти</a></div>' : '') +
        '<div class="card"><h3>' + esc(s.title) + '</h3>' + (s.author ? '<div class="muted">' + esc(s.author) + '</div>' : '') +
        (sun >= 0 && s.sundayKey ? '<div class="pill accent">Тональність на неділю: ' + esc(s.sundayKey) + '</div>' : '') +
        (s.youtube && ytId(s.youtube) ? '<div class="video"><div id="ytp" data-id="' + esc(ytId(s.youtube)) + '"></div></div>' +
          '<div class="yt-tools"><label class="muted sm">Швидкість <select id="ytrate">' + [0.5, 0.75, 1].map(function (r) { return '<option value="' + r + '"' + (yt.rate === r ? ' selected' : '') + '>' + String(r).replace('.', ',') + '×</option>'; }).join('') + '</select></label>' +
          '<button class="btn sm light" id="ytloop">🔁 Повтор фрагмента</button></div>' +
          '<div id="ytloopbox" class="tools-panel" style="display:none"><div class="tp-row"><button class="btn sm light" data-loop="a"></button><button class="btn sm light" data-loop="b"></button><button class="btn sm light" data-loop="off">✕ Вимкнути</button></div>' +
          '<div class="muted sm" id="ythint"></div></div>' : '') +
        '<div class="song-tools">' +
        (hasChords ? '<span class="grp"><button class="btn sm light" data-tr="-1" aria-label="Тональність нижче">♭</button><span class="pill">' + esc(keyName || (st > 0 ? '+' + st : String(st))) + '</span><button class="btn sm light" data-tr="1" aria-label="Тональність вище">♯</button></span>' : '') +
        '<button class="btn sm light" id="tscroll">' + (scroller.on ? '⏸ Прокрутка' : '▶︎ Прокрутка') + '</button>' +
        '<button class="btn sm light" id="ttools" aria-expanded="' + state.tools + '">' + (state.tools ? '✕ Закрити' : '☰ Ще') + '</button></div>';
      if (state.tools) {
        h += '<div class="tools-panel">' +
          (hasChords ? '<div class="tp-h">Акорди</div>' +
            '<div class="tp-row"><span class="tp-l">Показувати</span><div class="sw" role="group"><button id="tch" data-on="1" class="' + (state.chords ? 'on' : '') + '">Так</button><button id="tch0" class="' + (state.chords ? '' : 'on') + '">Ні</button></div></div>' +
            '<div class="tp-row"><span class="tp-l">Назви</span><div class="sw" role="group"><button data-names="letters" class="' + (state.names === 'letters' ? 'on' : '') + '">C Am</button><button data-names="roman" class="' + (state.names === 'roman' ? 'on' : '') + '">I vi</button><button data-names="nashville" class="' + (state.names === 'nashville' ? 'on' : '') + '">1 6m</button></div></div>' +
            (state.names !== 'letters' && !s.key ? '<div class="muted sm">Тональність пісні не вказано в таблиці, тому за тоніку взято перший акорд.</div>' : '') +
            '<div class="tp-h">Тональність</div>' +
            '<div class="tp-row"><span class="tp-l">Моя</span>' + (myKeys.hasOwnProperty(s.id) && myKeys[s.id] === st ? '<span class="pill">збережено: ' + esc(keyName || String(st)) + '</span><button class="btn sm light" id="mykeyoff">Скинути</button>' : '<button class="btn sm light" id="mykey">⭐ Запам’ятати ' + esc(keyName || '') + '</button>') + '</div>' +
            (guitarish ? '<div class="tp-row"><span class="tp-l">Капо</span><select id="capo">' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (c) { return '<option value="' + c + '"' + (c === capo ? ' selected' : '') + '>' + (c ? c + ' лад' : 'без капо') + '</option>'; }).join('') + '</select>' +
              (best > 0 && best !== capo ? '<button class="btn sm light" id="bestcapo">Найлегше: капо ' + best + '</button>' : '') + '</div>' : '') : '') +
          '<div class="tp-h">Текст</div>' +
          '<div class="tp-row"><span class="tp-l">Розмір літер</span><button class="btn sm light" data-sz="-1" aria-label="Менший шрифт">A−</button><button class="btn sm light" data-sz="1" aria-label="Більший шрифт">A+</button></div>' +
          '<div class="tp-h">Для гри</div>' +
          '<div class="tp-row"><button class="btn sm light" id="tmetro">🥁 ' + (metro.on ? metro.bpm : 'Метроном') + '</button><button class="btn sm light" id="ttuner">🎚 Тюнер</button><button class="btn sm light" id="tstage">🎤 Сцена</button></div>' +
          '<div class="tp-h">Інше</div>' +
          '<div class="tp-row"><button class="btn sm light" id="tprint">🖨 Друк або PDF</button>' + (canEditSong() ? '<button class="btn sm light" id="tedit">✏️ Редагувати пісню</button>' : '') + '</div>' +
          '</div>';
      }
      if (capo) h += '<div class="capo-note">Капо на ' + capo + ' ладу. Над текстом аплікатури, звучить у ' + esc(keyName) + '.</div>';
      h += (canSimple && state.chords ? '<div class="sw" role="group" aria-label="Варіант акордів"><button data-simple="0" class="' + (state.simple ? '' : 'on') + '">Повні акорди</button><button data-simple="1" class="' + (state.simple ? 'on' : '') + '">Прості акорди</button></div>' : '') +
        '<div class="song' + (state.chords ? '' : ' nochords') + '" style="--song-size:' + state.songSize + 'px">' + renderSong(text, ctx) + '</div>' +
        partsBlock(d, s) +
        (list.length && state.chords ? '<div class="chords-bar"><div class="sw" role="group" aria-label="Інструмент"><button data-inst="guitar" class="' + (state.inst === 'guitar' ? 'on' : '') + '">🎸 Гітара</button><button data-inst="piano" class="' + (state.inst === 'piano' ? 'on' : '') + '">🎹 Піаніно</button><button data-inst="bass" class="' + (state.inst === 'bass' ? 'on' : '') + '">🎸 Бас</button></div>' +
          (state.inst === 'bass' ? '<div class="tools-panel">' +
            '<div class="tp-row"><span class="tp-l">Басова партія</span><div class="sw" role="group"><button data-smooth="0" class="' + (state.smooth ? '' : 'on') + '">Від основи</button><button data-smooth="1" class="' + (state.smooth ? 'on' : '') + '">Плавний бас</button></div></div>' +
            '<div class="tp-row"><span class="tp-l">Бас</span><div class="sw" role="group">' + [4, 5, 6].map(function (n) { return '<button data-strings="' + n + '" class="' + (state.bassStrings === n ? 'on' : '') + '">' + n + ' струн</button>'; }).join('') + '</div><span class="muted sm">' + BASS_NAMES[state.bassStrings] + '</span></div>' +
            '<div class="muted sm">Над текстом нота для баса. ' + (state.smooth ? 'У плавному басі нота береться з акорду так, щоб бас ішов кроками.' : 'Грається основа акорду або нота після косої риски.') + ' Натисніть на ноту в тексті, щоб побачити, де вона на грифі.</div></div>' :
          '<div class="muted sm">Акорди пісні' + (capo ? ' (аплікатури з капо)' : '') + '. Натисніть на акорд у тексті, щоб побачити схему поруч.</div>' +
          '<div class="chgrid">' + list.map(function (c) { return chordCard(c); }).join('') + '</div>') + '</div>' : '') +
        '</div>';
      return h;
    }
    var sunday = sundayList(d);
    var all = d.songs.slice().sort(function (a, b) { return a.title.localeCompare(b.title, 'uk'); });
    var themes = {}, keys = {};
    all.forEach(function (x) { String(x.theme || '').split(',').forEach(function (t) { t = t.trim().toLowerCase(); if (t) themes[t] = 1; }); if (x.key) keys[x.key] = 1; });
    function item(x) { return '<a class="item" href="#songs/' + encodeURIComponent(x.id) + '" data-s="' + esc((x.title + ' ' + x.author + ' ' + x.text).toLowerCase()) + '" data-theme="' + esc(String(x.theme || '').toLowerCase()) + '" data-key="' + esc(x.key || '') + '" data-bpm="' + (x.bpm || 0) + '"><div class="ico">' + (x.youtube ? '▶️' : '🎵') + '</div><div class="grow"><div>' + esc(x.title) + '</div>' + (x.author ? '<div class="muted">' + esc(x.author) + '</div>' : '') + '</div><span class="chev">›</span></a>'; }
    function opts(o) { return Object.keys(o).sort(function (a, b) { return a.localeCompare(b, 'uk'); }).map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + '</option>'; }).join(''); }
    if (state.sunEdit && canEditSong()) return sunEditor(d);
    return (sunday.length ? '<div class="label">На неділю <a class="btn sm light lbtn" href="#songs/sun0">▶︎ Режим «Неділя»</a>' + (canEditSong() ? '<button class="btn sm light lbtn" id="sunedit">✏️ Змінити</button>' : '') + '</div><div class="card list">' + sunday.map(item).join('') + '</div>' :
      (canEditSong() ? '<div class="card"><div class="muted sm">Пісні на неділю ще не вибрано, тому режиму «Неділя» поки немає.</div><div class="btns"><button class="btn sm" id="sunedit">➕ Вибрати пісні на неділю</button></div></div>' :
        (state.me && state.me.admin ? '<div class="card muted sm">Пісні на неділю ще не вибрано. Їх вибирають у боті командою /sunday.</div>' : ''))) +
      '<div class="label">Усі пісні <button class="btn sm light lbtn" id="ttuner">🎚 Тюнер</button></div><input class="search" id="q" placeholder="Пошук за назвою або словами">' +
      '<div class="filters"><select id="fTheme" aria-label="Тема"><option value="">Тема</option>' + opts(themes) + '</select>' +
      '<select id="fKey" aria-label="Тональність"><option value="">Тональність</option>' + opts(keys) + '</select>' +
      '<select id="fTempo" aria-label="Темп"><option value="">Темп</option><option value="slow">Повільні (до 80)</option><option value="mid">Середні (80–110)</option><option value="fast">Швидкі (від 110)</option></select></div>' +
      (all.length ? '<div class="card list" id="list">' + all.map(item).join('') + '</div>' : '<div class="empty">Пісень поки немає</div>');
  };
  AFTER.songs = function (d, arg) {
    searchable();
    var fs = arg ? songFromArg(d, arg) : null, song = fs ? fs.s : null;
    if (!song && state.sunEdit && canEditSong()) { sunEditorAfter(d); return; }
    songFilters(d);
    var se = document.getElementById('sunedit'); if (se) se.onclick = function () { sunEditStart(d); };
    var tb = document.getElementById('ttuner'); if (tb) tb.onclick = function () { tuner.open(); };
    if (!song) { scroller.stop(); metro.stop(); stageOff(); closeSheet(); midiStop(); return; }
    if (midiP.id && !(d.parts || []).some(function (p) { return p.id === midiP.id && p.song === song.id; })) midiStop();
    if (state.editing === song.id) { scroller.stop(); stageOff(); songEditorAfter(song); return; }
    if (state.editing && state.editing !== song.id) { state.editing = null; state.editNote = ''; }
    metro.song = song.id;
    if (!metro.on && metro.forSong !== song.id) { metro.bpm = song.bpm || lsGet('bpm', 90); metro.forSong = song.id; }
    function on(sel, fn) { [].forEach.call(document.querySelectorAll(sel), function (b) { b.onclick = function (e) { fn(b, e); }; }); }
    on('[data-tr]', function (b) { state.songKey[song.id] = curSong.st + Number(b.dataset.tr); render(); });
    on('#mykey', function () { var m = lsGet('myKeys', {}) || {}; m[song.id] = curSong.st; lsSet('myKeys', m); render(); });
    on('#mykeyoff', function () { var m = lsGet('myKeys', {}) || {}; delete m[song.id]; lsSet('myKeys', m); delete state.songKey[song.id]; render(); });
    on('#tprint', function () { window.print(); });
    on('#tedit', function () { closePop(); state.editing = song.id; state.editField = curSong.field; state.editNote = ''; render(); window.scrollTo(0, 0); });
    var yr = document.getElementById('ytrate');
    if (yr) yr.onchange = function () { yt.rate = Number(yr.value); if (yt.player && yt.player.setPlaybackRate) yt.player.setPlaybackRate(yt.rate); };
    on('[data-loop]', function (b) {
      var ready = yt.player && yt.player.getCurrentTime && yt.player.getPlayerState && yt.player.getPlayerState() !== -1;
      if (b.dataset.loop === 'off') { yt.a = yt.b = -1; ytTools(); return; }
      if (!ready) { toast('Спершу увімкніть відео'); return; }
      var t = yt.player.getCurrentTime();
      if (b.dataset.loop === 'a') { yt.a = t; if (yt.b >= 0 && yt.b <= t) yt.b = -1; }
      else {
        if (yt.a < 0) yt.a = 0;
        if (t <= yt.a + 0.5) { toast('Кінець має бути пізніше за початок'); return; }
        yt.b = t; yt.player.seekTo(yt.a, true);
      }
      ytTools();
    });
    on('#ytloop', function () { yt.box = !yt.box; ytTools(); });
    ytTools();
    ytInit();
    partsAfter();
    if (fs.sun >= 0) swipeNav(fs.sun, fs.total);
    // Перехід між піснями неділі не додається в історію, тому «Назад» і «✕ Вийти» одразу ведуть до списку
    on('[data-sun]', function (b, e) { e.preventDefault(); if (b.getAttribute('aria-disabled')) return; location.replace('#songs/sun' + b.dataset.sun); });
    on('#sunx', function (b, e) { e.preventDefault(); stageOff(); if (sunFrom === 'list') history.back(); else location.replace('#songs'); });
    on('[data-sz]', function (b) { state.songSize = Math.max(13, Math.min(34, state.songSize + Number(b.dataset.sz) * 2)); lsSet('songSize', state.songSize); render(); });
    on('[data-simple]', function (b) { state.simple = b.dataset.simple === '1'; lsSet('simpleChords', state.simple); render(); });
    on('[data-inst]', function (b) { state.inst = b.dataset.inst; lsSet('inst', state.inst); render(); });
    on('[data-smooth]', function (b) { state.smooth = b.dataset.smooth === '1'; lsSet('smoothBass', state.smooth); render(); });
    on('[data-strings]', function (b) { state.bassStrings = Number(b.dataset.strings); lsSet('bassStrings', state.bassStrings); render(); });
    on('[data-names]', function (b) { state.names = b.dataset.names; lsSet('chordNames', state.names); render(); });
    on('#tch', function () { state.chords = true; lsSet('chords', true); render(); });
    on('#tch0', function () { state.chords = false; lsSet('chords', false); render(); });
    on('#ttools', function () { state.tools = !state.tools; render(); });
    on('#tscroll', function () { scroller.toggle(); render(); });
    on('#tstage', function () { stageOn(); });
    on('#tmetro', function () { metro.panel = !metro.panel; metro.draw(); });
    on('#bestcapo', function (b) { state.capo[song.id] = Number(b.textContent.replace(/\D/g, '')); render(); });
    var cs = document.getElementById('capo'); if (cs) cs.onchange = function () { state.capo[song.id] = Number(cs.value); render(); };
    metro.draw();
    scroller.draw();
  };

  function songFilters(d) {
    var q = document.getElementById('q'); if (!q) return;
    var f1 = document.getElementById('fTheme'), f2 = document.getElementById('fKey'), f3 = document.getElementById('fTempo');
    function apply() {
      var v = q.value.trim().toLowerCase(), th = f1.value, k = f2.value, tp = f3.value, shown = 0;
      [].forEach.call(document.querySelectorAll('#list .item'), function (it) {
        var bpm = Number(it.dataset.bpm) || 0;
        var ok = (!v || it.dataset.s.indexOf(v) >= 0) && (!th || ('|' + it.dataset.theme.split(',').map(function (x) { return x.trim(); }).join('|') + '|').indexOf('|' + th + '|') >= 0) &&
          (!k || it.dataset.key === k) && (!tp || (bpm && (tp === 'slow' ? bpm < 80 : tp === 'mid' ? bpm >= 80 && bpm <= 110 : bpm > 110)));
        it.style.display = ok ? '' : 'none'; if (ok) shown++;
      });
      var em = document.getElementById('fEmpty');
      if (!shown && !em) { em = document.createElement('div'); em.id = 'fEmpty'; em.className = 'empty'; em.textContent = 'Нічого не знайдено'; var l = document.getElementById('list'); if (l) l.parentNode.insertBefore(em, l.nextSibling); }
      if (shown && em) em.remove();
    }
    q.oninput = apply; f1.onchange = apply; f2.onchange = apply; f3.onchange = apply;
  }
  function fmtT(t) { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function ytTools() {
    var a = document.querySelector('[data-loop="a"]'), b = document.querySelector('[data-loop="b"]'), off = document.querySelector('[data-loop="off"]'), hint = document.getElementById('ythint');
    if (!a) return;
    var box = document.getElementById('ytloopbox'), lb = document.getElementById('ytloop'), active = yt.a >= 0 || yt.b >= 0;
    box.style.display = yt.box || active ? '' : 'none';
    lb.classList.toggle('on', active);
    lb.textContent = active && yt.b >= 0 ? '🔁 Повтор ' + fmtT(yt.a) + '–' + fmtT(yt.b) : '🔁 Повтор фрагмента';
    a.textContent = yt.a >= 0 ? 'Початок ' + fmtT(yt.a) : '⏮ Початок';
    b.textContent = yt.b >= 0 ? 'Кінець ' + fmtT(yt.b) : 'Кінець ⏭';
    a.classList.toggle('on', yt.a >= 0); b.classList.toggle('on', yt.b >= 0);
    off.style.display = yt.a >= 0 || yt.b >= 0 ? '' : 'none';
    hint.textContent = yt.a >= 0 && yt.b >= 0 ? 'Відео повторює фрагмент ' + fmtT(yt.a) + '–' + fmtT(yt.b) + ' по колу.' :
      yt.a >= 0 ? 'Тепер натисніть «Кінець», коли відео дійде до кінця потрібного місця.' :
      'Щоб вивчити складне місце: увімкніть відео, натисніть «Початок» там, де воно починається, і «Кінець» там, де закінчується.';
  }
  /** Програвач YouTube з керуванням швидкістю і повтором фрагмента (YouTube IFrame API). */
  function ytInit() {
    var el = document.getElementById('ytp');
    clearInterval(yt.timer);
    if (!el) { yt.player = null; return; }
    function make() {
      if (yt.vid !== el.dataset.id) { yt.a = yt.b = -1; yt.rate = 1; yt.vid = el.dataset.id; }
      yt.player = new YT.Player('ytp', { videoId: el.dataset.id, host: 'https://www.youtube-nocookie.com', playerVars: { playsinline: 1, rel: 0 },
        events: { onReady: function (e) { if (yt.rate !== 1) e.target.setPlaybackRate(yt.rate); } } });
      yt.timer = setInterval(function () {
        if (!yt.player || !yt.player.getCurrentTime || yt.a < 0 || yt.b < 0) return;
        if (yt.player.getCurrentTime() >= yt.b) yt.player.seekTo(yt.a, true);
      }, 200);
    }
    if (window.YT && window.YT.Player) return make();
    window.onYouTubeIframeAPIReady = function () { if (document.getElementById('ytp')) make(); };
    if (!yt.api) { yt.api = true; var sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(sc); }
  }
  function swipeNav(i, total) {
    var v = document.getElementById('view'), x0 = 0, y0 = 0;
    v.ontouchstart = function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    v.ontouchend = function (e) {
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) < 70 || Math.abs(dy) > 50 || state.stage) return;
      var n = dx < 0 ? i + 1 : i - 1;
      if (n >= 0 && n < total) location.replace('#songs/sun' + n);
    };
  }
  window.addEventListener('hashchange', function () { var v = document.getElementById('view'); if (v && !/^#songs\/sun/.test(location.hash)) { v.ontouchstart = v.ontouchend = null; } });

  // --- Звук акорду: гітара і бас щипком (алгоритм Карплуса — Стронга), піаніно синтезом ---
  var audioCtx = null;
  function actx() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.resume) audioCtx.resume();
    return audioCtx;
  }
  function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function pluck(ac, freq, when, dur, gain, decay, out) {
    var sr = ac.sampleRate, len = Math.floor(sr * dur), buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
    var N = Math.max(2, Math.round(sr / freq)), ring = new Float32Array(N), idx = 0, i;
    for (i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    for (i = 0; i < len; i++) {
      var a = ring[idx], b = ring[(idx + 1) % N];
      d[i] = a;
      ring[idx] = (a + b) * 0.5 * decay;
      idx = (idx + 1) % N;
    }
    var src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buf; g.gain.value = gain;
    src.connect(g); g.connect(out || ac.destination); src.start(when);
  }
  function pianoNote(ac, freq, when, gain) {
    [1, 2, 3, 4].forEach(function (h, k) {
      var o = ac.createOscillator(), g = ac.createGain();
      o.type = k ? 'sine' : 'triangle'; o.frequency.value = freq * h;
      g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain / (h * h), when + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 2.2 / h);
      o.connect(g); g.connect(ac.destination); o.start(when); o.stop(when + 2.4);
    });
  }
  var OPEN = [40, 45, 50, 55, 59, 64];
  /** spec: «акорд|guitar|номер аплікатури», «акорд|piano» або «нота|bass». */
  function playChord(spec) {
    var ac = actx(); if (!ac) return;
    var p = String(spec).split('|'), ch = p[0], kind = p[1] || state.inst, t = ac.currentTime + 0.03;
    if (kind === 'bass') {
      var pc = noteIdx(ch); if (pc < 0) return;
      pluck(ac, midiHz(28 + ((pc - 4 + 12) % 12)), t, 2.2, 0.9, 0.996);
      return;
    }
    if (kind === 'guitar') {
      var g = guitarFor(ch);
      if (g) {
        var pos = g.pos[Number(p[2]) || 0], fr = pos.slice(0, 6), base = Number(pos.slice(12).split('.')[1]) || 1, k = 0;
        for (var s = 0; s < 6; s++) {
          if (fr[s] === 'x') continue;
          var f = Number(fr[s]);
          pluck(ac, midiHz(OPEN[s] + (f === 0 ? 0 : f + base - 1)), t + k * 0.035, 2.4, 0.45, 0.996); k++;
        }
        return;
      }
    }
    var n = chordNotes(ch); if (!n) return;
    if (n.bass >= 0) pianoNote(ac, midiHz(48 + n.bass), t, 0.25);
    n.keys.forEach(function (key) { pianoNote(ac, midiHz(48 + key), t, 0.18); });
  }

  // --- Тюнер: висота звуку з мікрофона методом автокореляції ---
  var tuner = {
    stream: null, an: null, raf: 0, el: null, hist: [],
    open: function () {
      var self = this;
      if (self.el) return;
      self.el = document.createElement('div');
      self.el.className = 'tuner-wrap';
      self.el.innerHTML = '<div class="tuner" role="dialog" aria-label="Тюнер"><div class="tn-note">–</div><div class="tn-cents"><div class="tn-scale"></div><div class="tn-needle"></div></div>' +
        '<div class="tn-info muted">Дозвольте мікрофон і зіграйте одну струну</div><div class="tn-btns"><button class="btn sm" data-tn="close">Закрити</button></div></div>';
      document.body.appendChild(self.el);
      self.el.onclick = function (e) { if (e.target === self.el || e.target.closest('[data-tn="close"]')) self.close(); };
      var ac = actx();
      if (!ac || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { self.fail(); return; }
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
        if (!self.el) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
        self.stream = st;
        var src = ac.createMediaStreamSource(st);
        self.an = ac.createAnalyser(); self.an.fftSize = 8192;
        src.connect(self.an);
        var buf = new Float32Array(self.an.fftSize), last = 0;
        function loop(ts) {
          if (!self.an) return;
          if (ts - last > 80) { last = ts; self.an.getFloatTimeDomainData(buf); self.show(detectPitch(buf, ac.sampleRate)); }
          self.raf = requestAnimationFrame(loop);
        }
        self.raf = requestAnimationFrame(loop);
      }).catch(function () { self.fail(); });
    },
    fail: function () {
      if (!this.el) return;
      this.el.querySelector('.tn-info').innerHTML = 'Немає доступу до мікрофона. Дозвольте мікрофон для цієї сторінки. Якщо додаток відкрито в Telegram, відкрийте його в браузері: <a href="' + esc(location.href.split('#')[0]) + '#songs" data-ext>відкрити в браузері</a>.';
    },
    show: function (hz) {
      if (!this.el || !hz) return;
      this.hist.push(hz); if (this.hist.length > 5) this.hist.shift();
      var sorted = this.hist.slice().sort(function (a, b) { return a - b; }), f = sorted[Math.floor(sorted.length / 2)];
      var midi = 69 + 12 * Math.log(f / 440) / Math.LN2, near = Math.round(midi), cents = Math.round((midi - near) * 100);
      this.el.querySelector('.tn-note').textContent = MIX[(near % 12 + 12) % 12] + (Math.floor(near / 12) - 1);
      var needle = this.el.querySelector('.tn-needle');
      needle.style.left = (50 + cents) + '%';
      needle.className = 'tn-needle' + (Math.abs(cents) <= 5 ? ' ok' : '');
      this.el.querySelector('.tn-info').textContent = f.toFixed(1) + ' Гц · ' + (cents > 0 ? '+' : '') + cents + ' центів · ' +
        (Math.abs(cents) <= 5 ? 'точно' : cents < 0 ? 'низько, підтягніть' : 'високо, відпустіть');
    },
    close: function () {
      cancelAnimationFrame(this.raf); this.an = null; this.hist = [];
      if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
      this.stream = null;
      if (this.el) this.el.remove();
      this.el = null;
    }
  };
  /** Частота основного тону, Гц, або 0. Діапазон 28–1000 Гц: від низької сі п’ятиструнного баса до верхів гітари. */
  function detectPitch(buf, sr) {
    // Нормалізована автокореляція (метод Маклауда): точніша на низьких нотах.
    // Спершу вдвічі зменшуємо частоту дискретизації, щоб розрахунок не навантажував телефон.
    if (sr > 30000) {
      var half = new Float32Array(buf.length >> 1);
      for (var j = 0; j < half.length; j++) half[j] = (buf[2 * j] + buf[2 * j + 1]) / 2;
      buf = half; sr = sr / 2;
    }
    var n = buf.length, rms = 0, i, lag;
    for (i = 0; i < n; i++) rms += buf[i] * buf[i];
    if (Math.sqrt(rms / n) < 0.01) return 0;
    var minLag = Math.floor(sr / 1000), maxLag = Math.min(Math.floor(sr / 28), Math.floor(n / 2));
    var size = n - maxLag, peak = 0, bestLag = 0;
    var nsdf = new Float32Array(maxLag + 2);
    for (lag = minLag; lag <= maxLag + 1; lag++) {
      var acf = 0, m = 0;
      for (i = 0; i < size; i++) { var x = buf[i], y = buf[i + lag]; acf += x * y; m += x * x + y * y; }
      nsdf[lag] = m ? 2 * acf / m : 0;
      if (lag <= maxLag && nsdf[lag] > peak) peak = nsdf[lag];
    }
    if (peak < 0.6) return 0;
    // Перший пік, близький до найвищого: так тюнер не плутає ноту з октавою нижче
    for (lag = minLag + 1; lag <= maxLag; lag++) {
      if (nsdf[lag] > 0.93 * peak && nsdf[lag] >= nsdf[lag - 1] && nsdf[lag] >= nsdf[lag + 1]) { bestLag = lag; break; }
    }
    if (!bestLag) return 0;
    var a = nsdf[bestLag - 1], b = nsdf[bestLag], c = nsdf[bestLag + 1], den = a - 2 * b + c;
    return sr / (bestLag + (den ? (a - c) / (2 * den) : 0));
  }
  window.addEventListener('hashchange', function () { if (tuner.el) tuner.close(); });

  // --- Автопрокрутка ---
  var scroller = {
    on: false, speed: lsGet('scrollSpeed', 3), raf: 0, last: 0, acc: 0,
    toggle: function () { this.on ? this.stop() : this.start(); },
    start: function () {
      var self = this; self.on = true; self.last = 0; self.acc = 0;
      function step(t) {
        if (!self.on) return;
        if (self.last) {
          self.acc += (t - self.last) / 1000 * self.speed * 9;
          var px = Math.floor(self.acc);
          if (px >= 1) { window.scrollBy(0, px); self.acc -= px; }
          if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) { self.stop(); self.draw(); return; }
        }
        self.last = t; self.raf = requestAnimationFrame(step);
      }
      self.raf = requestAnimationFrame(step);
      self.draw();
    },
    stop: function () { this.on = false; cancelAnimationFrame(this.raf); this.draw(); },
    draw: function () {
      var bar = document.getElementById('scrollbar');
      if (!this.on) { if (bar) bar.remove(); var b = document.getElementById('tscroll'); if (b) b.textContent = '▶︎ Прокрутка'; return; }
      if (!bar) { bar = document.createElement('div'); bar.id = 'scrollbar'; bar.className = 'floatbar'; document.body.appendChild(bar); }
      bar.innerHTML = '<button data-sc="pause" aria-label="Зупинити прокрутку">⏸</button><button data-sc="-1" aria-label="Повільніше">−</button><span>Швидкість ' + this.speed + '</span><button data-sc="1" aria-label="Швидше">+</button>';
      var self = this;
      bar.onclick = function (e) {
        var b = e.target.closest('[data-sc]'); if (!b) return;
        if (b.dataset.sc === 'pause') { self.stop(); var t = document.getElementById('tscroll'); if (t) t.textContent = '▶︎ Прокрутка'; return; }
        self.speed = Math.max(1, Math.min(10, self.speed + Number(b.dataset.sc))); lsSet('scrollSpeed', self.speed); self.draw();
      };
    }
  };

  // --- Сцена: великий шрифт, темний екран, екран не гасне ---
  var wakeLock = null;
  function stageOn() {
    state.stage = true;
    document.documentElement.classList.add('stage');
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; }).catch(function () { }); } catch (e) { }
    try { if (tg && tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) { }
    var x = document.getElementById('stagex');
    if (!x) { x = document.createElement('button'); x.id = 'stagex'; x.className = 'stagex'; x.textContent = '✕ Вийти зі сцени'; x.onclick = stageOff; document.body.appendChild(x); }
  }
  function stageOff() {
    if (!state.stage) return;
    state.stage = false;
    document.documentElement.classList.remove('stage');
    try { if (wakeLock) wakeLock.release(); } catch (e) { }
    wakeLock = null;
    try { if (tg && tg.enableVerticalSwipes) tg.enableVerticalSwipes(); } catch (e) { }
    var x = document.getElementById('stagex'); if (x) x.remove();
  }
  document.addEventListener('visibilitychange', function () {
    if (state.stage && document.visibilityState === 'visible' && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { wakeLock = l; }).catch(function () { });
  });

  // --- Метроном (Web Audio) ---
  var metro = {
    on: false, panel: false, bpm: 90, beats: lsGet('beats', 4), beat: 0, next: 0, timer: 0, ctx: null, taps: [], forSong: '', song: '',
    sound: function (time, accent) {
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.value = accent ? 1500 : 1000;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(accent ? 0.6 : 0.35, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(time); o.stop(time + 0.07);
      var self = this, b = this.beat;
      setTimeout(function () { var dots = document.querySelectorAll('#metrobar .mdot'); [].forEach.call(dots, function (d, i) { d.classList.toggle('on', i === b); }); }, Math.max(0, (time - this.ctx.currentTime) * 1000));
    },
    start: function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.resume) this.ctx.resume();
      this.on = true; this.beat = 0; this.next = this.ctx.currentTime + 0.06;
      var self = this;
      this.timer = setInterval(function () {
        while (self.next < self.ctx.currentTime + 0.12) {
          self.sound(self.next, self.beat === 0);
          self.next += 60 / self.bpm;
          self.beat = (self.beat + 1) % self.beats;
        }
      }, 25);
    },
    stop: function () { this.on = false; clearInterval(this.timer); this.panel = false; this.draw(); },
    tap: function () {
      var t = Date.now();
      this.taps = this.taps.filter(function (x) { return t - x < 3000; }); this.taps.push(t);
      if (this.taps.length >= 2) {
        var iv = (this.taps[this.taps.length - 1] - this.taps[0]) / (this.taps.length - 1);
        this.bpm = Math.max(30, Math.min(240, Math.round(60000 / iv)));
      }
    },
    draw: function () {
      var bar = document.getElementById('metrobar'), btn = document.getElementById('tmetro');
      if (btn) btn.textContent = '🥁 ' + (this.on ? this.bpm : 'Метроном');
      if (!this.panel && !this.on) { if (bar) bar.remove(); return; }
      if (!bar) { bar = document.createElement('div'); bar.id = 'metrobar'; bar.className = 'floatbar metro'; document.body.appendChild(bar); }
      var dots = ''; for (var i = 0; i < this.beats; i++) dots += '<span class="mdot' + (i === 0 ? ' acc' : '') + '"></span>';
      bar.innerHTML = '<button data-m="play" aria-label="' + (this.on ? 'Зупинити' : 'Запустити') + '">' + (this.on ? '⏸' : '▶︎') + '</button>' +
        '<button data-m="-5" aria-label="Повільніше на 5">−</button><b>' + this.bpm + '</b><button data-m="5" aria-label="Швидше на 5">+</button>' +
        '<button data-m="tap">Тап</button><select data-m="beats" aria-label="Розмір">' + [2, 3, 4, 6].map(function (n) { return '<option value="' + n + '"' + (n === metro.beats ? ' selected' : '') + '>' + n + '/' + (n === 6 ? 8 : 4) + '</option>'; }).join('') + '</select>' +
        '<span class="mdots">' + dots + '</span><button data-m="close" aria-label="Закрити метроном">✕</button>';
      var self = this;
      bar.onclick = function (e) {
        var b = e.target.closest('button[data-m]'); if (!b) return;
        var m = b.dataset.m;
        if (m === 'play') { self.on ? self.stop() : self.start(); self.panel = true; }
        else if (m === 'tap') self.tap();
        else if (m === 'close') { self.stop(); return; }
        else self.bpm = Math.max(30, Math.min(240, self.bpm + Number(m)));
        lsSet('bpm', self.bpm);
        self.draw();
      };
      var sel = bar.querySelector('select'); sel.onchange = function () { self.beats = Number(sel.value); lsSet('beats', self.beats); self.beat = 0; self.draw(); };
    }
  };
  window.addEventListener('hashchange', function () {
    if (!/^#songs\/./.test(location.hash)) { scroller.stop(); metro.stop(); stageOff(); }
  });

  // --- Відео ---
  PAGES.videos = function (d) {
    if (!d.videos.length) return '<div class="empty">Відео поки немає</div>';
    return d.videos.map(function (v) { return '<div class="card"><h3>' + esc(v.title) + '</h3>' + (v.note ? '<div class="muted">' + esc(v.note) + '</div>' : '') + ytEmbed(v.url) + '</div>'; }).join('');
  };

  // --- Розклад ---
  PAGES.schedule = function (d) {
    var h = '<div class="label">Регулярно</div>';
    h += d.schedule.length ? '<div class="card list">' + d.schedule.map(function (s) {
      return '<div class="item" style="cursor:default"><div class="ico">' + (s.type === 'молитовне' ? '🙏' : s.type === 'домашня група' ? '🏠' : '⛪️') + '</div><div class="grow"><div>' + esc(s.title) + (specialKind(s.special) === 'свято' ? ' ✨' : specialKind(s.special) === 'важлива' ? ' ⭐' : '') + '</div><div class="muted">' + esc(s.date ? s.date : s.day) + ' о ' + esc(s.time) + (s.next && !s.date ? ' · найближче ' + esc(dayLabel(s.next)) : '') + (s.place ? ' · ' + esc(s.place) : '') + '</div>' + (s.note ? '<div class="muted">' + esc(s.note) + '</div>' : '') + '</div></div>';
    }).join('') + '</div>' : '<div class="empty">Розклад ще не заповнено</div>';
    h += '<div class="grid" style="margin-top:12px">' + tile('#groups', '🏠', 'Домашні групи') + tile('#events', '📅', 'Події') + '</div>';
    if (d.events.length) h += eventsGrouped(d.events, 'Найближчі події');
    return h;
  };
  function eventsGrouped(list, plainLabel) {
    var ours = list.filter(function (e) { return !e.out; }), outs = list.filter(function (e) { return e.out; });
    if (!outs.length) return (plainLabel ? '<div class="label">' + plainLabel + '</div>' : '') + ours.map(eventCard).join('');
    return (ours.length ? '<div class="label">⛪ У нашій церкві</div>' + ours.map(eventCard).join('') : '') +
      '<div class="label">🎟 Варто відвідати</div>' + (state.me && state.me.prefs && !state.me.prefs.outside ? '<div class="muted sm" style="margin:-4px 4px 8px">Щоб отримувати запрошення на такі події в Telegram, увімкніть «Концерти й заходи поза церквою» в <a href="#settings">налаштуваннях сповіщень</a>.</div>' : '') + outs.map(eventCard).join('');
  }
  PAGES.events = function (d) { return d.events.length ? eventsGrouped(d.events) : '<div class="empty">Найближчих подій немає</div>'; };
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
    return '<div class="card list">' + items.map(function (i) { return '<a class="item" href="' + i[0] + '"><div class="ico">' + i[1] + '</div><div class="grow">' + i[2] + '</div><span class="chev">›</span></a>'; }).join('') + '</div>' +
      '<div class="muted sm" style="text-align:center;margin:10px 0">Версія додатка ' + APP_VERSION + '</div>';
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
  var PREFS = [['sermons', 'Нові проповіді'], ['songs', 'Нові пісні'], ['videos', 'Відео з піснями'], ['events', 'Події та анонси'], ['schedule', 'Розклад і нагадування про неділю'], ['birthdays', 'Дні народження'], ['news', 'Новини церкви'], ['outside', 'Концерти й заходи поза церквою']];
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
