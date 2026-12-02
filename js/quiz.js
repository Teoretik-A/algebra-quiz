/* ============================================================
   Тренажёр «Алгебраические структуры» — движок задач.
   Задачи хранятся в <script id="ex-data" type="application/json">
   внутри страницы лекции. Типы: radio / checkbox / input / match.
   Прогресс решённых задач — в localStorage.
   ============================================================ */
(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html !== undefined) n.innerHTML = html;
    return n;
  }

  /* --- детерминированное перемешивание --- */
  function hashStr(s) {
    var h = 2166136261;
    s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededShuffle(arr, seed) {
    var r = mulberry32(seed), a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(r() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* --- нормализация ответов --- */
  function norm(s) {
    return String(s)
      .toLowerCase()
      .replace(/[−–—]/g, '-')
      .replace(/[«»"'“”]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function parseNum(s) {
    s = String(s).trim().replace(/[−–—]/g, '-').replace(/\s+/g, '').replace(',', '.');
    var m = s.match(/^(-?\d+)\/(\d+)$/);
    if (m) { var d = Number(m[2]); return d ? Number(m[1]) / d : null; }
    if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s);
    return null;
  }
  function eqNum(a, b) {
    var x = parseNum(a), y = parseNum(b);
    if (x === null || y === null) return false;
    return Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
  }
  function eqInput(user, accepted) {
    var u = norm(user);
    for (var i = 0; i < accepted.length; i++) {
      if (norm(accepted[i]) === u) return true;
      if (eqNum(user, accepted[i])) return true;
    }
    return false;
  }

  /* --- данные страницы --- */
  var dataNode = $('#ex-data');
  if (!dataNode) return;
  var data = JSON.parse(dataNode.textContent);
  var KEY = 'asq:state:v8:l' + data.num;

  function loadState() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  var state = loadState();
  if (!state.ok) state.ok = {};
  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ total: data.tasks.length, ok: state.ok }));
    } catch (e) {}
  }

  /* --- прогресс сверху --- */
  var TYPE_LABEL = {
    radio: 'один вариант',
    checkbox: 'несколько',
    input: 'свободный ответ',
    match: 'соотнесение'
  };
  var KEYS = 'АБВГДЕЖЗИК'.split('');

  var solvedCount = Object.keys(state.ok).length;
  var head = $('#tasks-head');
  var barFill, counter, finish;

  function refreshProgress() {
    solvedCount = Object.keys(state.ok).length;
    if (barFill) barFill.style.width = (100 * solvedCount / data.tasks.length) + '%';
    if (counter) counter.textContent = solvedCount + ' / ' + data.tasks.length;
    if (finish) finish.className = 'finish-banner' + (solvedCount === data.tasks.length ? ' show' : '');
  }

  if (head) {
    head.innerHTML = '';
    head.appendChild(el('span', 'counter mono', ''));
    var bar = el('div', 'progressbar');
    barFill = el('div');
    bar.appendChild(barFill);
    head.appendChild(bar);
    var reset = el('button', 'btn ghost danger', 'Сбросить прогресс');
    reset.addEventListener('click', function () {
      if (confirm('Сбросить прогресс этой лекции?')) {
        try { localStorage.removeItem(KEY); } catch (e) {}
        location.reload();
      }
    });
    head.appendChild(reset);
    counter = el('span', 'counter', '');
    head.appendChild(counter);
    finish = el('div', 'finish-banner', '🎉 Отлично! Все задачи лекции решены.');
    head.parentNode.insertBefore(finish, head.nextSibling);
    refreshProgress();
  }

  /* --- отрисовка задачи --- */
  function renderTask(task, num, root) {
    var card = el('article', 'task' + (state.ok[task.id] ? ' done ok' : ''));
    card.id = 'task-' + task.id;

    var headRow = el('div', 'task-head');
    headRow.appendChild(el('span', 'task-num', 'Задача ' + num));
    headRow.appendChild(el('span', 'badge', TYPE_LABEL[task.type] || task.type));
    card.appendChild(headRow);

    var q = el('div', 'task-q', task.q);
    card.appendChild(q);

    var body = el('div', 'task-body');
    card.appendChild(body);

    if (task.hint) {
      var det = el('details', 'hint');
      det.innerHTML = '<summary>💡 Подсказка</summary><div class="hint-body">' + task.hint + '</div>';
      card.appendChild(det);
    }

    var foot = el('div', 'task-foot');
    var tryMsg = el('span', 'task-try', '✗ Неверно, попробуй ещё раз');
    var checkBtn = el('button', 'btn primary', 'Проверить');
    var revealBtn = el('button', 'btn ghost', 'Показать ответ');
    if (task.type !== 'radio') foot.appendChild(checkBtn);
    foot.appendChild(revealBtn);
    foot.appendChild(tryMsg);
    card.appendChild(foot);

    var explain = el('div', 'task-explain');
    explain.innerHTML = '<b>Пояснение.</b> ' + task.explain;
    card.appendChild(explain);

    var order = buildBody(task, body);
    var restore = !!state.ok[task.id];
    root.appendChild(card);

    /* --- проверка --- */
    function check() {
      if (card.classList.contains('done')) return;
      var ok = false;
      if (task.type === 'radio') {
        var selR = $$('.opt', card).filter(function (r) { return $('input', r).checked; })[0];
        if (!selR) { wrong(); return; }
        ok = selR.dataset.correct === '1';
        if (ok) selR.classList.add('was-correct');
      } else if (task.type === 'checkbox') {
        var sel0 = $$('.opt', card).filter(function (r) { return $('input', r).checked; });
        if (!sel0.length) { wrong(); return; }
        ok = $$('.opt', card).every(function (r) {
          var c = $('input', r).checked;
          return (c && r.dataset.correct === '1') || (!c && r.dataset.correct === '0');
        });
        if (ok) $$('.opt', card).forEach(function (r) { if (r.dataset.correct === '1') r.classList.add('was-correct'); });
      } else if (task.type === 'input') {
        var inp = $('input[type=text]', card);
        if (!inp.value.trim()) { wrong(); return; }
        ok = eqInput(inp.value, task.accept);
        if (ok) inp.disabled = true;
      } else if (task.type === 'match') {
        var sels = $$('select', card);
        if (sels.some(function (s) { return !s.value; })) { wrong(); return; }
        ok = task.left.every(function (_, li) {
          var v = norm(task.right[Number(sels[li].value)]) === norm(task.sol[li]);
          sels[li].className = v ? 'ok' : 'bad';
          return v;
        });
      }
      if (ok) solve(); else wrong();
    }
    function wrong() {
      card.classList.add('wrong', 'shake');
      setTimeout(function () { card.classList.remove('shake'); }, 350);
    }
    function solve() {
      card.classList.remove('wrong');
      card.classList.add('done', 'ok', 'show-explain');
      state.ok[task.id] = 1;
      saveState();
      refreshProgress();
      disableInputs();
    }
    function disableInputs() {
      $$('.opt input, input[type=text], .task select', card).forEach(function (x) { x.disabled = true; });
    }
    function reveal() {
      card.classList.add('revealed', 'show-explain');
      if (task.type === 'radio' || task.type === 'checkbox') {
        $$('.opt', card).forEach(function (r) {
          var inp = $('input', r);
          inp.disabled = true;
          if (r.dataset.correct === '1') { inp.checked = true; r.classList.add('was-correct'); }
        });
      } else if (task.type === 'input') {
        var inp = $('input[type=text]', card);
        inp.value = task.accept[0];
        inp.disabled = true;
      } else if (task.type === 'match') {
        $$('select', card).forEach(function (sel, li) {
          sel.value = String(task.right.indexOf(task.sol[li]));
          sel.disabled = true;
        });
      }
    }

    checkBtn.addEventListener('click', check);
    revealBtn.addEventListener('click', reveal);

    function buildBody(task, body) {
      if (task.type === 'radio' || task.type === 'checkbox') {
        var idxs = seededShuffle(task.options.map(function (_, i) { return i; }), hashStr(data.num + ':' + task.id));
        var inputs = [];
        var groupName = 't-' + task.id + '-' + Math.random().toString(36).slice(2);
        idxs.forEach(function (oi, idx) {
          var o = task.options[oi];
          var row = el('label', 'opt');
          var inp = document.createElement('input');
          inp.type = task.type === 'radio' ? 'radio' : 'checkbox';
          inp.name = groupName;
          row.appendChild(inp);
          row.appendChild(el('span', 'key', KEYS[idx] || String(idx + 1)));
          row.appendChild(el('span', 'opt-text', o.t));
          row.dataset.correct = o.c ? '1' : '0';
          inputs.push(inp);
          inp.addEventListener('change', function () {
            if (card.classList.contains('done')) return;
            if (task.type === 'radio') check();
          });
          body.appendChild(row);
        });
        if (restore) {
          task.options.forEach(function (o, oi) { if (o.c) inputs[idxs.indexOf(oi)].checked = true; });
          disableInputs();
        }
        return idxs;
      }
      if (task.type === 'input') {
        var row = el('div', 'input-row');
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.placeholder = task.placeholder || 'Ответ…';
        inp.autocomplete = 'off';
        inp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); check(); }
        });
        row.appendChild(inp);
        body.appendChild(row);
        if (restore) { inp.value = ''; disableInputs(); }
        return inp;
      }
      if (task.type === 'match') {
        var grid = el('div', 'match-row');
        var order = seededShuffle(task.right.map(function (_, i) { return i; }), hashStr(data.num + ':m:' + task.id));
        var selects = [];
        task.left.forEach(function (leftItem) {
          grid.appendChild(el('div', 'match-left', leftItem));
          var sel = document.createElement('select');
          sel.innerHTML = '<option value="">— выбери —</option>' +
            order.map(function (ri) { return '<option value="' + ri + '">' + task.right[ri] + '</option>'; }).join('');
          grid.appendChild(sel);
          selects.push(sel);
        });
        body.appendChild(grid);
        if (restore) {
          $$('select', card).forEach(function (sel, li) {
            sel.value = String(task.right.indexOf(task.sol[li]));
            sel.className = 'ok';
          });
          disableInputs();
        }
        return selects;
      }
      return null;
    }
  }

  /* --- рендер всех --- */
  var root = $('#tasks');
  if (root) {
    data.tasks.forEach(function (t, i) { renderTask(t, i + 1, root); });
  }
})();
