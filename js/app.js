// js/app.js —— 界面逻辑（传统脚本，依赖 window.FS）

(function () {
  var FS = window.FS;

  function $(id) { return document.getElementById(id); }

  var state = {
    mode: 'solar',
    y: 0, m: 0, d: 0, h: 12,
    fenzhen: FS.FENZHEN_LIST[0],
    matter: '分针',
    range: 'month',
    prec: 'rough',
    typeName: '二门',
    matter2: '立门',
    running: false,
    stopFlag: false,
    tempRows: [],      // 临时添加的对照行
    fuzhuYears: []     // 福主年庚（累积的年柱）
  };

  /* ---------- 下拉初始化 ---------- */
  function fillSelect(sel, from, to, fmt) {
    var frag = document.createDocumentFragment();
    for (var v = from; v <= to; v++) {
      var o = document.createElement('option');
      o.value = String(v);
      o.textContent = fmt ? fmt(v) : String(v);
      frag.appendChild(o);
    }
    sel.appendChild(frag);
  }

  function fillFromArray(sel, arr, selected) {
    for (var i = 0; i < arr.length; i++) {
      var o = document.createElement('option');
      o.value = arr[i];
      o.textContent = arr[i];
      if (arr[i] === selected) o.selected = true;
      sel.appendChild(o);
    }
  }

  function initSelects() {
    fillSelect($('selYear'), 1900, 2100, function (v) { return v + ' 年'; });
    fillSelect($('selMonth'), 1, 12, function (v) { return v + ' 月'; });
    fillSelect($('selHour'), 0, 23, function (v) {
      return (v < 10 ? '0' + v : String(v)) + ' 时';
    });

    fillFromArray($('selFenzhen'), FS.FENZHEN_LIST, FS.FENZHEN_LIST[0]);
    fillFromArray($('selMatter'), FS.MATTERS, '分针');
    fillFromArray($('selType'), FS.BUILD_TYPES, '二门');
    fillFromArray($('selMatter2'), FS.GEN_MATTERS, '立门');
  }

  function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }

  function rebuildDays(keep) {
    var sel = $('selDay');
    var max = daysInMonth(state.y, state.m);
    var d = Math.min(Number(keep) || 1, max);
    sel.innerHTML = '';
    fillSelect(sel, 1, max, function (v) { return v + ' 日'; });
    sel.value = String(d);
    state.d = d;
  }

  function syncSelects() {
    $('selYear').value = String(state.y);
    $('selMonth').value = String(state.m);
    rebuildDays(state.d);
    $('selHour').value = String(state.h);
  }

  /* ---------- 当前信息 ---------- */
  function currentInfo() {
    return FS.describe(state.y, state.m, state.d, state.h);
  }

  function renderCurrent() {
    if (!FS.isReady()) {
      $('lineSolar').textContent = '历法库未加载';
      return;
    }
    var info;
    try {
      info = currentInfo();
    } catch (e) {
      $('lineSolar').textContent = '日期无效：' + e.message;
      return;
    }
    $('lineSolar').textContent = info.solarLine.replace(/\s+$/, '');
    $('lineLunar').textContent = info.lunarLine.replace(/\s+$/, '');
    $('siZhu').textContent = info.siZhuPanel;
    $('pengZu').textContent = info.pengZuLine;

    $('dayTip').textContent = state.h >= 23
      ? '注意：23 点属农历次日（原版同此约定）'
      : '';
  }

  /* ---------- 分针断语 ---------- */
  function renderFenzhen() {
    var box = $('fenzhenNote');
    var name = state.fenzhen;

    if (name === FS.FENZHEN_LIST[0]) {
      box.classList.remove('show');
      box.textContent = '';
      return;
    }

    var notes = FS.notesOf(name);
    var trio = FS.juMembersOf(name);
    var text;

    if (!notes.length) {
      text = '「' + name + '」在源码里没有对应的规则分支（原工程缺陷：下拉列表的写法'
        + '与规则判断的写法差了一个字序，永远匹配不上）。\n'
        + '按 A 模式要求原样保留：此时不显示断语，三合局会沿用上一次选择的残留值。';
    } else {
      text = '三合局：' + (trio ? trio.join('') : '—') + '\n' + notes.join('\n');
    }
    box.textContent = text;
    box.classList.add('show');
  }

  /* ---------- 临时添加 ---------- */
  function renderTempTable() {
    var wrap = $('tempWrap');
    var tbody = $('tempTable').querySelector('tbody');
    tbody.innerHTML = '';

    if (!state.tempRows.length) {
      wrap.hidden = true;
      $('btnClearTemp').disabled = true;
      return;
    }

    for (var i = 0; i < state.tempRows.length; i++) {
      var tr = document.createElement('tr');
      var cells = state.tempRows[i];
      for (var j = 0; j < cells.length; j++) {
        var td = document.createElement('td');
        td.textContent = cells[j];
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    wrap.hidden = false;
    $('btnClearTemp').disabled = false;
  }

  function addTempRow() {
    var info = currentInfo();
    var ec = info.ec, lu = info.lunar;

    // 五行缺什么（源码 2626-2656）
    var wx = ec.getYearWuXing() + ec.getMonthWuXing() + ec.getDayWuXing() + ec.getTimeWuXing();
    var all = ['金', '木', '水', '火', '土'];
    var missing = all.filter(function (c) { return wx.indexOf(c) < 0; }).join('');
    var wxText = missing ? ('缺:' + missing) : '五行无缺';

    var row = [
      state.y + '\n' + ec.getYear() + '\n' + ec.getYearWuXing() + '\n' + lu.getYearNaYin(),
      state.m + '\n' + ec.getMonth() + '\n' + ec.getMonthWuXing() + '\n' + lu.getMonthNaYin(),
      state.d + '\n' + ec.getDay() + '\n' + ec.getDayWuXing() + '\n' + lu.getDayNaYin(),
      state.h + '\n' + ec.getTime() + '\n' + ec.getTimeWuXing() + '\n' + lu.getTimeNaYin(),
      lu.getYearShengXiao() + '\n' + wxText
    ];

    state.tempRows.push(row);
    state.fuzhuYears.push(ec.getYear()); // 累积福主年庚（源码 2675-2676）
    renderTempTable();
  }

  function clearTempRows() {
    state.tempRows = [];
    state.fuzhuYears = [];
    renderTempTable();
  }

  /* ---------- 生成日子文本 ---------- */
  function genDayText() {
    var info = currentInfo();
    var lu = info.lunar;
    var solar = (function () {
      var s = info.solar;
      return s.getYear() + '年' + s.getMonth() + '月' + s.getDay() + '日' +
        state.h + '点18分，星期' + s.getWeekInChinese();
    })();
    var lunarText = '农历' + lu.getYearInChinese() + '年' +
      lu.getMonthInChinese() + '月' + lu.getDayInChinese() + '日' + lu.getTime() + '时';

    var text = FS.buildDayText({
      typeName: state.typeName,
      matter: state.matter2,
      fenzhen: state.fenzhen,
      lunarText: lunarText,
      solarText: solar,
      geKe: FS.geKeText(info.ec),
      fuzhu: state.fuzhuYears.join('\n'),
      ownerName: ($('ownerName').value || '').trim()
    });

    var box = $('dayText');
    box.textContent = text;
    box.hidden = false;
    $('btnClearText').disabled = false;
  }

  function clearDayText() {
    var box = $('dayText');
    box.textContent = '';
    box.hidden = true;
    $('btnClearText').disabled = true;
  }

  /* ---------- 年庚推年份 ---------- */
  // 年庚对照表由 core.js 提供（FS.buildYearMap）

  function yearSearch() {
    var input = ($('yearGanZhi').value || '').trim();
    var list = $('yearResults');
    list.innerHTML = '';
    if (!input) return;

    var map = FS.buildYearMap();
    var hit = 0;
    for (var i = 0; i < map.length; i++) {
      if (map[i].gz !== input) continue;
      hit++;
      var li = document.createElement('li');
      li.textContent = map[i].year + ' 年';
      li.style.cursor = 'pointer';
      (function (yy) {
        li.addEventListener('click', function () {
          state.y = yy;
          state.m = 1; state.d = 1;
          syncSelects();
          renderCurrent();
        });
      })(map[i].year);
      list.appendChild(li);
    }

    $('btnYearClear').disabled = hit === 0;
    if (!hit) {
      var li0 = document.createElement('li');
      li0.textContent = '没找到「' + input + '」对应的年份（需输入两个字的年柱，如 甲子）';
      li0.style.color = '#e0a458';
      list.appendChild(li0);
    }
  }

  function yearClear() {
    $('yearGanZhi').value = '';
    $('yearResults').innerHTML = '';
    $('btnYearClear').disabled = true;
  }

  /* ---------- 节气表 ---------- */
  function toggleJieQi() {
    var wrap = $('jieQiWrap');
    var btn = $('btnJieQi');

    if (!wrap.hidden) {
      wrap.hidden = true;
      btn.textContent = '显示节气表';
      $('jieQiTable').querySelector('tbody').innerHTML = '';
      return;
    }

    var list;
    try {
      list = FS.jieQiList(state.y, state.m, state.d);
    } catch (e) {
      $('summary').textContent = '节气表生成失败：' + e.message;
      return;
    }

    var tbody = $('jieQiTable').querySelector('tbody');
    tbody.innerHTML = '';
    // 三组「日期/节气」一行（源码 783-815）
    for (var i = 0; i < list.length; i += 3) {
      var tr = document.createElement('tr');
      for (var j = 0; j < 3; j++) {
        var it = list[i + j];
        var tdD = document.createElement('td');
        var tdN = document.createElement('td');
        tdD.textContent = it ? it.date : '';
        tdN.textContent = it ? it.name : '';
        tr.appendChild(tdD);
        tr.appendChild(tdN);
      }
      tbody.appendChild(tr);
    }

    wrap.hidden = false;
    btn.textContent = '隐藏节气表';
  }

  /* ---------- 搜索 ---------- */
  function clearResults() {
    $('results').innerHTML = '';
    $('summary').textContent = '';
  }

  function pushResult(label) {
    var li = document.createElement('li');
    li.textContent = label;
    $('results').appendChild(li);
  }

  function startSolar() {
    if (state.mode === 'lunar') {
      var L = FS.lib();
      var s = L.Lunar.fromYmd(state.y, state.m, state.d).getSolar();
      return [s.getYear(), s.getMonth(), s.getDay()];
    }
    return [state.y, state.m, state.d];
  }

  function runSearch() {
    if (state.running || !FS.isReady()) return;

    var start;
    try {
      start = startSolar();
    } catch (e) {
      $('summary').textContent = '起始日期无效：' + e.message;
      return;
    }

    clearResults();
    state.running = true;
    state.stopFlag = false;
    $('btnSearch').disabled = true;
    $('btnClearResults').disabled = true;

    setTimeout(function () {
      var days = FS.RANGE_DAYS[state.range];
      var hits = [];
      try {
        hits = FS.search({
          y: start[0], m: start[1], d: start[2],
          hour: state.h,
          fenzhen: state.fenzhen,
          matter: state.matter,
          prec: state.prec,
          days: days,
          shouldStop: function () { return state.stopFlag; }
        });
      } catch (e) {
        state.running = false;
        $('btnSearch').disabled = false;
        $('summary').textContent = '搜索出错：' + e.message;
        return;
      }

      for (var i = 0; i < hits.length; i++) pushResult(hits[i].label);
      if (hits.warnings && hits.warnings.length) {
        var w = document.createElement('li');
        w.textContent = '⚠ ' + hits.warnings.join('；');
        w.style.color = '#e0a458';
        $('results').appendChild(w);
      }

      state.running = false;
      $('btnSearch').disabled = false;
      $('btnClearResults').disabled = hits.length === 0;
      $('summary').textContent =
        FS.RANGE_LABEL[state.range] +
        hits.length + ' 个日子合适 ' + state.matter +
        (state.fenzhen === FS.FENZHEN_LIST[0] && state.matter === '分针'
          ? ' · 未选分针，按原版不会命中任何日子' : '');
    }, 0);
  }

  /* ---------- 事件 ---------- */
  function setActive(container, el) {
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) kids[i].classList.toggle('active', kids[i] === el);
  }

  function bindEvents() {
    $('modeSeg').addEventListener('click', function (e) {
      var btn = e.target.closest('.seg-btn');
      if (!btn) return;
      setActive($('modeSeg'), btn);
      state.mode = btn.dataset.mode;
      if (state.mode === 'today') {
        var now = new Date();
        state.y = now.getFullYear();
        state.m = now.getMonth() + 1;
        state.d = now.getDate();
        state.h = now.getHours();
        syncSelects();
      }
      renderCurrent();
    });

    $('rangeSeg').addEventListener('click', function (e) {
      var btn = e.target.closest('.seg-btn');
      if (!btn) return;
      setActive($('rangeSeg'), btn);
      state.range = btn.dataset.range;
    });

    $('precSeg').addEventListener('click', function (e) {
      var btn = e.target.closest('.seg-btn');
      if (!btn) return;
      setActive($('precSeg'), btn);
      state.prec = btn.dataset.prec;
      $('precHint').textContent = state.prec === 'exact'
        ? '精准模式（原版源码）：立门/动土/进宅/拆卸/安葬/开业/修造/作灶 = 三合局 + 日宜 双条件；'
          + '分针与结婚在原版里没有分支，必定 0 条。'
        : '大概模式（原版源码）：分针只查三合局；其余事项只查日宜，不查三合局。';
    });

    $('selYear').addEventListener('change', function (e) {
      state.y = Number(e.target.value); rebuildDays(state.d); renderCurrent();
    });
    $('selMonth').addEventListener('change', function (e) {
      state.m = Number(e.target.value); rebuildDays(state.d); renderCurrent();
    });
    $('selDay').addEventListener('change', function (e) {
      state.d = Number(e.target.value); renderCurrent();
    });
    $('selHour').addEventListener('change', function (e) {
      state.h = Number(e.target.value); renderCurrent();
    });

    $('selFenzhen').addEventListener('change', function (e) {
      state.fenzhen = e.target.value; renderFenzhen(); handleFenzhenChanged();
    });
    $('selMatter').addEventListener('change', function (e) { state.matter = e.target.value; });
    $('selType').addEventListener('change', function (e) { state.typeName = e.target.value; });
    $('selMatter2').addEventListener('change', function (e) { state.matter2 = e.target.value; });

    $('btnAddTemp').addEventListener('click', addTempRow);
    $('btnClearTemp').addEventListener('click', clearTempRows);
    $('btnJieQi').addEventListener('click', toggleJieQi);
    $('btnGenText').addEventListener('click', genDayText);
    $('btnClearText').addEventListener('click', clearDayText);
    $('btnYearSearch').addEventListener('click', yearSearch);
    $('btnYearClear').addEventListener('click', yearClear);
    $('yearGanZhi').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') yearSearch();
    });

    $('btnSearch').addEventListener('click', runSearch);
    $('btnClearResults').addEventListener('click', function () {
      clearResults();
      $('btnClearResults').disabled = true;
    });
  }

  // 原版里改分针会重算断语并刷新界面（rg_n198 → rg_n172）
  function handleFenzhenChanged() {
    renderFenzhen();
  }

  /* ---------- 启动 ---------- */
  function applyQueryParams() {
    var q = new URLSearchParams(location.search);
    if (!q.toString()) return;

    var y = Number(q.get('y')), m = Number(q.get('m')),
        d = Number(q.get('d')), h = Number(q.get('h'));

    if (y >= 1900 && y <= 2100) state.y = y;
    if (m >= 1 && m <= 12) state.m = m;
    if (d >= 1 && d <= 31) state.d = Math.min(d, daysInMonth(state.y, state.m));
    if (h >= 0 && h <= 23) state.h = h;

    var fz = q.get('fz');
    if (fz && FS.FENZHEN_LIST.indexOf(fz) >= 0) state.fenzhen = fz;

    var matter = q.get('matter');
    if (matter && $('selMatter').querySelector('option[value="' + matter + '"]')) state.matter = matter;

    var range = q.get('range');
    if (range && FS.RANGE_DAYS[range]) state.range = range;

    var prec = q.get('prec');
    if (prec === 'exact' || prec === 'rough') state.prec = prec;

    syncSelects();
    $('selFenzhen').value = state.fenzhen;
    $('selMatter').value = state.matter;
    $('selType').value = state.typeName;
    $('selMatter2').value = state.matter2;

    setActive($('rangeSeg'), $('rangeSeg').querySelector('[data-range="' + state.range + '"]'));
    setActive($('precSeg'), $('precSeg').querySelector('[data-prec="' + state.prec + '"]'));
  }

  function boot() {
    initSelects();
    var now = new Date();
    state.y = now.getFullYear();
    state.m = now.getMonth() + 1;
    state.d = now.getDate();
    state.h = now.getHours();
    syncSelects();
    bindEvents();
    applyQueryParams();
    renderCurrent();
    renderFenzhen();

    if (new URLSearchParams(location.search).has('run')) {
      setTimeout(runSearch, 30);
    }
  }

  if (FS.isReady()) {
    boot();
  } else {
    $('lineSolar').textContent = '正在加载历法库…';
    window.addEventListener('load', function () { if (FS.isReady()) boot(); });
  }

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
