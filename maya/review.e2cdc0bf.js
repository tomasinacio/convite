/* Maya's fill-in layer. Injected only into the review build (rsvp/review/build.sh); never in the guests' page.
   owner: Tomas | review date: 2027-02-15 | rollback: rm -r rsvp/review
   Loads first in <head>: takes the key from the address before rsvp.js can read it as a guest code. */
(function () {
  'use strict';
  var API = 'https://oracle-vm.tail652d1d.ts.net:10000/convite'.replace(/\/+$/, ''), LOGO = 'img/logos.b432278b.webp';
  var store = function (fn) { try { return fn(); } catch (_) { return null; } };

  /* ---- key ---- */
  var hash = location.hash.replace(/^#/, ''), key = '';
  if (hash) {
    try { key = decodeURIComponent(hash).trim(); } catch (_) { key = hash; }
    store(function () { sessionStorage.setItem('review-key', key); });
    store(function () { localStorage.setItem('review-key', key); });
    history.replaceState(null, '', location.pathname + location.search);
  } else key = store(function () { return sessionStorage.getItem('review-key') || localStorage.getItem('review-key'); }) || '';
  addEventListener('hashchange', function () { if (location.hash.length > 1 && !/^#p\d/.test(location.hash)) location.reload(); });

  /* ---- the RSVP preview: an invented household, answered here; the RSVP server is never contacted ---- */
  store(function () { sessionStorage.setItem('rsvp-code', 'PREVIEWPREVIEW00'); });
  var house = { you: { slot: 1, name: 'Ana Exemplo (FAKE)' }, answered_by: null, can_answer: true, family: { label: 'Família Exemplo (FAKE)' }, open: true, answered: false, message: '', revision: 1,
    people: [{ slot: 1, name: 'Ana Exemplo (FAKE)', is_extra: false, answer: null }, { slot: 2, name: 'Rui Exemplo (FAKE)', is_extra: false, answer: null }, { slot: 3, name: '', is_extra: true, answer: null }] };
  var realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    var url = String(input && input.url || input), m = /\/api\/(lookup|answer)(\?|$)/.exec(url);
    if (!m) return realFetch(input, init);
    if (m[1] === 'answer') {
      var b = JSON.parse((init && init.body) || '{}');
      house.answered = true; house.message = b.message || ''; house.revision++;
      (b.answers || []).forEach(function (a) { house.people.forEach(function (p) { if (p.slot === a.slot) p.answer = a; }); });
    }
    return Promise.resolve(new Response(JSON.stringify(house), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  };

  /* ---- the 18 questions (wording from rsvp/maya/make_doc.py) ---- */
  var TD = 'Tomás decides', OK = 'OK as it is';
  function part(id, q, o) { o = o || {}; o.id = id; o.q = q; return o; }
  var moments = [['story-met', 'Conhecemo-nos', '20··', 'Como tudo começou, em poucas linhas.'], ['story-date', 'O primeiro encontro', '20··', 'Onde foi, e o que ficou desse dia.'],
    ['story-proposal', 'O pedido', '20··', 'A pergunta, e o sim que já sabíamos.'], ['story-wedding', 'O casamento', 'A seguir (10.07.2027)', 'O próximo capítulo começa com todos vós.']];
  var rows = [['day-arrival', '15:00', 'Chegada dos convidados'], ['day-ceremony', '16:00', 'Cerimónia'], ['day-cocktail', '17:30', 'Cocktail'],
    ['day-dinner', '20:00', 'Jantar'], ['day-cake', '23:00', 'Corte do bolo'], ['day-party', 'Depois', 'Festa (until 04:00)']];
  var Q = [
    { at: 'hero', parts: [part('kicker', 'The sentence above your names (circled in pink on the first screen)', { now: 'Com alegria, convidamo-vos para o nosso casamento', ok: 1 })] },
    { at: 'story', parts: moments.map(function (m, i) { return part(m[0], 'Our story, moment ' + (i + 1) + ' of 4, “' + m[1] + '”: is it right, which year, and one short line?', { now: m[2] + ' · ' + m[3], ok: 1, year: 1, label: 'Your line' }); }) },
    { at: 'dress', parts: [part('dress', 'Dress code', { now: 'Traje formal. Escolham o vosso melhor, com sapatos para dançar: a festa vai noite fora.', ok: 1 })] },
    { at: 'gift', parts: [part('gift', 'Gift note (the IBAN is below it)', { now: 'A vossa presença é o melhor presente. Para quem desejar oferecer-nos algo, uma ajuda para começarmos a nossa vida a dois será recebida com muito carinho.', ok: 1 })] },
    { at: 'already', parts: [part('already-answered', 'What should someone see when their partner already answered for them?', { now: '“{name} já respondeu por vós.” with who is coming, then “Para mudar alguma coisa, falem com {name} ou connosco.” ({name} is the person who answered.)', ok: 1 })] },
    { at: 'thanks', parts: [part('thanks', 'The thank-you a guest sees after replying (send the preview form above to see it)', { now: 'Obrigado!', ok: 1, opts: ['Obrigados!', 'Agradecemos a vossa resposta.'], single: 1 })] },
    { at: 'hero', parts: [part('seal', 'The text on the wax seal you tapped', { now: 'Toca para abrir', ok: 1, opts: ['Toquem para abrir (like the rest of the page, which speaks to “vocês”)'], single: 1 })] },
    { at: 'hero', parts: [part('share', 'The line WhatsApp shows under the link when we send it', { now: 'just our names, the date and the place', ok: 1 })] },
    { at: 'reminder', parts: [part('reminder', 'The WhatsApp reminder for people who have not answered yet', { now: 'nothing written' })] },
    { at: 'day', parts: rows.map(function (r) { return part(r[0], 'The day: is “' + r[1] + ' ' + r[2] + '” right?', { now: r[1] + ' · ' + r[2], ok: 1, label: 'Change to' }); }) },
    { at: 'rsvp', parts: [part('rsvp-ask', 'What should the RSVP ask? Tap everything you want.', { now: 'each person says if they come and writes allergies; the household can leave a message. Replies until 30 April.', opts: ['Nothing more', 'Main course (meat, fish, vegetarian)', 'A song request', 'If they need transport', 'If they need help with a hotel'] })] },
    { at: 'faq', parts: [part('faq', 'Questions for guests: we keep parking, and partners and children. Add any?', { ok: 1, opts: ['Transport', 'Hotels nearby', 'Other'] })] },
    { at: 'delete', parts: [part('delete', 'We delete all guest answers after the wedding, on 31 August 2027. Fine?', { opts: ['Fine'], single: 1 })] },
    { at: 'end', parts: [part('logo', 'Our logo: which one?', { img: LOGO, opts: ['A, lemon wreath', 'B, olive and orange', 'C, blue tile lemons', '“&” between the names', '“e” between the names'] })] },
    { at: 'hero', parts: [part('swallows', 'The two small swallows in the sky of the first screen (circled in pink)', { opts: ['Keep', 'Remove'], single: 1 })] },
    { at: 'end', parts: [part('not-us', 'Anything that feels crowded, too pale or not “us”?', { opts: ['Nothing, all good'], single: 1 })] },
    { at: 'end', parts: [part('es-place', 'In Spanish, what do we call the place?', { opts: ['finca', 'quinta'], single: 1 })] },
    { at: 'end', parts: [part('proofread', 'Who could read the English and the Spanish once before we send it?')] }
  ];
  var PARTS = [];
  Q.forEach(function (q) { PARTS = PARTS.concat(q.parts); });

  /* ---- answers: local draft first, then the server ---- */
  var DK = 'review-draft', data = store(function () { return JSON.parse(localStorage.getItem(DK)); }) || {};
  var badKey = !/^[\x21-\x7e]{1,200}$/.test(key), loaded = false, rejected = {};
  var timers = {}, busy = {}, fails = 0, retryT = 0, els = {}, bar = null;
  function rec(id) { return data[id] || (data[id] = { text: '', choices: [], dirty: false, v: 0 }); }
  function keep() { store(function () { localStorage.setItem(DK, JSON.stringify(data)); }); }
  function has(r) { return !!r && (!!r.text.trim() || r.choices.length > 0); }
  function changed(id, now) {
    var r = rec(id); r.dirty = true; r.v++; delete rejected[id]; keep(); paint();
    clearTimeout(timers[id]); timers[id] = setTimeout(function () { delete timers[id]; send(id); }, now ? 0 : 800);
  }
  function request(opts) {
    var ac = window.AbortController ? new AbortController() : null, t = ac && setTimeout(function () { ac.abort(); }, 15000);
    opts.cache = 'no-store'; opts.credentials = 'omit'; opts.referrerPolicy = 'no-referrer';
    if (ac) opts.signal = ac.signal;
    opts.headers = opts.headers || {}; opts.headers['X-Review-Key'] = key;
    return realFetch(API + '/api/review', opts).then(function (r) {
      if (r.status === 401 || r.status === 403 || r.status === 404) { badKey = true; throw { key: 1 }; }
      if (!r.ok) throw { status: r.status };
      return r.json();
    }).finally(function () { clearTimeout(t); });
  }
  function send(id, leaving) {
    var r = data[id];
    if (!r || !r.dirty || badKey || rejected[id] || (busy[id] && !leaving)) return;
    var v = r.v, body = JSON.stringify({ id: id, text: r.text.slice(0, 2000), choices: r.choices });
    busy[id] = true; paint();
    request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body, keepalive: !!leaving }).then(function () {
      busy[id] = false; fails = 0;
      if (r.v === v) { r.dirty = false; keep(); } else if (!timers[id]) send(id);
      paint();
    }).catch(function (e) {
      busy[id] = false;
      if (e && (e.status === 400 || e.status === 413)) rejected[id] = true; else if (!(e && e.key)) later();
      paint();
    });
  }
  function later() {
    if (retryT) return;
    retryT = setTimeout(function () { retryT = 0; flush(); }, Math.min(30000, 1000 * Math.pow(2, fails++)));
  }
  function flush(leaving) {
    if (!loaded && !leaving) load();
    Object.keys(data).forEach(function (id) { if (data[id].dirty) { clearTimeout(timers[id]); delete timers[id]; send(id, leaving); } });
  }
  var loading = false;
  function load() {
    if (badKey || loaded || loading) return;
    loading = true;
    request({ method: 'GET' }).then(function (j) {
      var a = (j && j.answers) || {};
      loading = false; loaded = true; fails = 0;
      PARTS.forEach(function (p) {
        var s = a[p.id], r = data[p.id];
        if (r && r.dirty) return;
        if (s) { data[p.id] = { text: String(s.text || ''), choices: (s.choices || []).map(String), dirty: false, v: 0 }; }
        else if (has(r)) r.dirty = true;
      });
      keep(); fill(); paint(); flush();
    }).catch(function (e) { loading = false; if (!(e && e.key)) later(); paint(); });
  }
  addEventListener('online', function () { fails = 0; clearTimeout(retryT); retryT = 0; flush(); });
  addEventListener('pagehide', function () { flush(true); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(true); else flush(); });

  /* ---- boxes ---- */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var YEAR = 'Year: ';
  function box(p) {
    var b = el('div', 'rv-box'), tag = el('p', 'rv-tag'), h = el('p', 'rv-q', p.q), r, ui = { box: b, tag: tag, chips: [] };
    b.id = 'rv-' + p.id; b.tabIndex = -1; b.setAttribute('role', 'group'); h.id = b.id + '-q'; b.setAttribute('aria-labelledby', h.id);
    b.appendChild(tag); b.appendChild(h);
    if (p.now) { var n = el('p', 'rv-now'); n.appendChild(el('b', null, 'It says now: ')); n.appendChild(el('span', null, p.now)); b.appendChild(n); }
    if (p.img) { var im = el('img', 'rv-img'); im.src = p.img; im.alt = 'Logo options A, B and C, and the two ways of joining the names'; im.width = 900; im.height = Math.round(900 * 3.4091); b.appendChild(im); }
    function field(tagName, suffix, label) {
      var l = el('label', 'rv-l', label), f = el(tagName, 'rv-f');
      f.id = b.id + suffix; l.htmlFor = f.id; f.autocomplete = 'off'; b.appendChild(l); b.appendChild(f);
      f.addEventListener('blur', function () { if (timers[p.id]) { clearTimeout(timers[p.id]); delete timers[p.id]; send(p.id); } });
      return f;
    }
    function untick() { var r = rec(p.id); r.choices = r.choices.filter(function (c) { return c !== OK && c !== TD; }); }
    if (p.year) {
      ui.year = field('input', '-y', 'Year or date'); ui.year.type = 'text'; ui.year.maxLength = 60;
      ui.year.addEventListener('input', function () {
        untick(); r = rec(p.id);
        r.choices = r.choices.filter(function (c) { return c.indexOf(YEAR) !== 0; });
        if (this.value.trim()) r.choices.unshift(YEAR + this.value);
        press(p); changed(p.id);
      });
    }
    ui.text = field('textarea', '-t', p.label || 'Your answer'); ui.text.rows = 2; ui.text.maxLength = 2000;
    ui.text.addEventListener('input', function () { untick(); rec(p.id).text = this.value; press(p); changed(p.id); });
    var row = el('div', 'rv-chips');
    (p.opts || []).concat(p.ok ? [OK] : [], [TD]).forEach(function (o) {
      var c = el('button', 'rv-chip', o); c.type = 'button'; c.value = o;
      c.addEventListener('click', function () {
        var r = rec(p.id), on = r.choices.indexOf(o) < 0, special = o === OK || o === TD || o === 'Nothing more';
        if (!on) r.choices = r.choices.filter(function (x) { return x !== o; });
        else {
          r.choices = r.choices.filter(function (x) { return x.indexOf(YEAR) === 0 || (!special && !p.single && x !== OK && x !== TD && x !== 'Nothing more'); });
          r.choices.push(o);
        }
        press(p); changed(p.id, true);
      });
      ui.chips.push(c); row.appendChild(c);
    });
    b.appendChild(row);
    els[p.id] = ui;
    return b;
  }
  function press(p) {
    var r = data[p.id], ch = r ? r.choices : [];
    els[p.id].chips.forEach(function (c) { c.setAttribute('aria-pressed', ch.indexOf(c.value) >= 0 ? 'true' : 'false'); });
  }
  function fill() {
    PARTS.forEach(function (p) {
      var r = data[p.id], ui = els[p.id];
      if (!ui) return;
      if (document.activeElement !== ui.text) ui.text.value = r ? r.text : '';
      if (ui.year && document.activeElement !== ui.year) ui.year.value = ((r && r.choices.filter(function (c) { return c.indexOf(YEAR) === 0; })[0]) || YEAR).slice(YEAR.length);
      press(p);
    });
  }

  /* ---- bar and colours ---- */
  function paint() {
    if (!bar) return;
    var done = 0;
    PARTS.forEach(function (p) {
      var ui = els[p.id], d = has(data[p.id]);
      ui.box.classList.toggle('done', d);
      var t = d ? '✓ Answered (you can still change it)' : 'MAYA: fill this in';
      if (ui.tag.textContent !== t) ui.tag.textContent = t;
    });
    Q.forEach(function (q) { if (q.parts.every(function (p) { return has(data[p.id]); })) done++; });
    var dirty = Object.keys(data).filter(function (k) { return data[k].dirty; }), state;
    var sending = dirty.some(function (k) { return timers[k] || busy[k]; });
    if (badKey) state = 'Not saved online';
    else if (Object.keys(rejected).length) state = 'Not saved yet: one answer was refused, tell Tomás';
    else if (dirty.length) state = sending && !fails ? 'Saving…' : 'Not saved yet, will retry';
    else state = loaded ? 'Saved' : fails ? 'No connection yet, will retry' : 'Loading…';
    var all = done === Q.length;
    set(bar.count, done + ' of ' + Q.length + ' done');
    set(bar.state, state);
    set(bar.msg, badKey ? (key ? 'This link’s key is wrong' : 'This link has no key') + ', so Tomás cannot see your answers yet. They are kept on this phone. Ask Tomás for the link again and open it here.'
      : all ? (dirty.length || !loaded ? 'All answered. Keep this page open until it says Saved.' : 'All done, thank you! Tomás can see your answers.') : '');
    bar.msg.hidden = !bar.msg.textContent; bar.next.hidden = all;
    bar.root.classList.toggle('bad', badKey);
  }
  function set(e, t) { if (e.textContent !== t) e.textContent = t; }
  function next() {
    var open = PARTS.map(function (p) { return els[p.id].box; }).filter(function (b) { return !b.classList.contains('done'); });
    open.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    var to = open.filter(function (b) { return b.getBoundingClientRect().top > 40; })[0] || open[0];
    if (!to) return;
    to.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    to.focus({ preventScroll: true });
  }

  document.addEventListener('DOMContentLoaded', function () {
    store(function () { sessionStorage.removeItem('rsvp-code'); });   /* rsvp.js has it in memory; the real page must not inherit it */
    var page = document.getElementById('page');
    var q = function (s) { return document.querySelector(s); };
    var holder = function (cls, title, note) {
      var d = el('div', 'rv-holder ' + cls);
      if (title) d.appendChild(el('p', 'rv-h', title));
      if (note) d.appendChild(el('p', 'rv-note', note));
      return d;
    };
    var hero = holder('rv-hero', 'Questions about the first screen', 'Scroll up to see it: the pink dashed circles show what we mean.');
    q('.w-gap').after(hero);
    var end = holder('rv-end', 'Last questions');
    q('#rsvp-wrap').after(end);
    var panel = q('#panel');
    var prev = holder('rv-prev', null, 'PREVIEW of the reply form with invented people. Try it: nothing is sent.');
    panel.before(prev);
    var after = holder('rv-after'); panel.after(after);
    var story = document.querySelectorAll('.story > li'), sched = document.querySelectorAll('.sched > li');
    var at = {
      hero: function (b) { hero.appendChild(b); },
      story: function (b, i) { story[i].appendChild(b); },
      day: function (b, i) { sched[i].appendChild(b); },
      dress: function (b) { q('#i-dress .itext').after(b); },
      gift: function (b) { q('#i-gift .itext').after(b); },
      faq: function (b) { q('#i-faq .faq').after(b); },
      rsvp: function (b) { prev.appendChild(b); },
      thanks: function (b) { after.appendChild(b); },
      already: function (b) { after.appendChild(b); },
      reminder: function (b) { after.appendChild(b); },
      delete: function (b) { after.appendChild(b); },
      end: function (b) { end.appendChild(b); }
    };
    Q.forEach(function (x) { x.parts.forEach(function (p, i) { at[x.at](box(p), i); }); });

    var root = el('div', 'rv-bar'), line = el('div', 'rv-line'), txt = el('div', 'rv-txt');
    bar = { root: root, count: el('strong', 'rv-count'), state: el('span', 'rv-state'), msg: el('p', 'rv-msg'), next: el('button', 'rv-next', 'Next ↓') };
    bar.next.type = 'button'; bar.next.addEventListener('click', next);
    bar.state.setAttribute('role', 'status'); bar.msg.setAttribute('role', 'status');
    txt.appendChild(bar.count); txt.appendChild(bar.state); line.appendChild(txt); line.appendChild(bar.next);
    root.appendChild(bar.msg); root.appendChild(line); document.body.appendChild(root);

    /* pink circles on the things the first-screen questions are about */
    document.querySelectorAll('.kicker, .world .bird').forEach(function (e) { e.classList.add('rv-mark'); });

    fill(); paint(); load(); flush();
    function sync() { if (page.classList.contains('opened')) document.documentElement.classList.add('rv-on'); }
    new MutationObserver(sync).observe(page, { attributes: true, attributeFilter: ['class'] });
    sync();
  });
})();
