// js/search.js
// 搜索内核：严格复刻原工程 rg_n209() 的实际生效行为（A 模式）。
// 规格来源：SPEC-search.md（由 specdigger 逐行反译，含行号取证）
//
// 三个必须知道的原工程缺陷（均已原样保留）：
//   1. rg_n219 在同一判定块内被赋值两次（月支 → 日支），导致「日支=局次字」判断失效
//   2. rg_n222 声明为 0 后永不复值，8 处 if (rg_n222 > 0) 恒假
//      → 三合局判定实际只剩 2×2 格：月支∈{局首,局尾} 且 日支∈{局首,局尾}
//   3. 进位时「当月天数」取的是**搜索发生时的系统年份**，不是候选日所在年
//      → 跨年遇到闰年 2 月会漏掉/跳过 2 月 29 日

(function () {
  var FS = (window.FS = window.FS || {});

  // 事项列表（源码 rg_n61 的 10 项，下标 0-9）
  FS.MATTERS = ['分针', '立门', '动土', '进宅', '拆卸', '安葬', '开业', '修造', '作灶', '结婚'];

  // 事项 → 日宜关键词（源码 1686-1775 的大概分支、1787-2359 的精准分支）
  var YI_KEYWORD = {
    '结婚': '嫁娶',
    '开业': '开市',
    '立门': '安门',
    '安葬': '安葬',
    '动土': '动土',
    '拆卸': '拆卸',
    '进宅': '入宅',
    '作灶': '作灶',
    '修造': '修造'
  };

  // 精准模式下有判定分支的事项（分针、结婚 在精准模式无分支 → 恒 0）
  var EXACT_MATTERS = ['立门', '动土', '进宅', '拆卸', '安葬', '开业', '修造', '作灶'];

  // 搜索范围 → 天数（源码 661 / 1361 / 1367 硬编码，半年是 183）
  FS.RANGE_DAYS = { month: 30, half: 183, year: 365 };

  // 结果汇总前缀（源码 662 / 1362 / 1368 的 rg_n123）
  FS.RANGE_LABEL = {
    month: '一个月内共有 ',
    half: '半年内共有 ',
    year: '一年内共有 '
  };

  // 源码里的「寻找文本」是 indexOf(s, sub, 0) > 0 —— 严格大于 0，不是 >= 0。
  // 干支串第 1 位必是地支，日宜串恒以 '[' 开头，所以实际等价；
  // 这里仍照抄 > 0，避免以后误改。
  function HAS(s, sub) {
    if (!s || !sub) return false; // findText 对空串返回 -1
    return s.indexOf(sub) > 0;
  }

  function daysInMonth(y, m) {
    return new Date(y, m, 0).getDate();
  }

  /**
   * @param {object} opt
   * @param {number} opt.y 起始公历年
   * @param {number} opt.m 起始公历月
   * @param {number} opt.d 起始公历日
   * @param {number} opt.hour 时辰（0-23）
   * @param {string} opt.fenzhen 分针名
   * @param {string} opt.matter 事项（FS.MATTERS 之一）
   * @param {number} opt.days 搜索天数
   * @param {'exact'|'rough'} [opt.prec] 精准 / 大概
   * @param {function} [opt.shouldStop]
   */
  FS.search = function (opt) {
    var L = FS.lib();
    var Solar = L.Solar, Lunar = L.Lunar, EightChar = L.EightChar;

    var prec = opt.prec === 'exact' ? 'exact' : 'rough';
    var matter = opt.matter;
    var days = opt.days;
    var trio = FS.juMembersOf(opt.fenzhen);
    var c1 = trio ? trio[0] : null;
    var c3 = trio ? trio[2] : null;

    var yiKeyword = YI_KEYWORD[matter] || null;
    var useTrio = false;
    var useYi = false;

    if (prec === 'rough') {
      // 大概分支：分针只查三合局；其余 9 项只查日宜
      if (matter === '分针') useTrio = true;
      else if (yiKeyword) useYi = true;
    } else {
      // 精准分支：8 个事项 = 三合局 + 日宜；分针 / 结婚 无分支
      if (EXACT_MATTERS.indexOf(matter) >= 0) { useTrio = true; useYi = true; }
    }

    var hits = [];
    var warnings = [];
    if (!useTrio && !useYi) return hits; // 该模式/事项组合在原版里没有任何分支

    // 原版的「当月天数」取的是搜索发生时的系统年份，不是候选日所在年。
    // 这是缺陷 3：跨年进入闰年 2 月时会漏算 2 月 29 日。
    var sysYear = new Date().getFullYear();

    var yy = opt.y, mm = opt.m, dd = opt.d;

    for (var i = 0; i < days; i++) {
      if (opt.shouldStop && opt.shouldStop()) break;

      // 进位判断在「使用前」（源码 1581-1593）
      var len = daysInMonth(sysYear, mm);
      if (dd === len + 1) { dd = 1; mm += 1; }
      if (mm === 13) { mm = 1; yy += 1; }

      var solar, lunar, ec;
      try {
        solar = Solar.fromYmd(yy, mm, dd);
        var sl = solar.getLunar();
        lunar = Lunar.fromYmdHms(sl.getYear(), sl.getMonth(), sl.getDay(), opt.hour, 1, 1);
        ec = EightChar.fromLunar(lunar);
      } catch (e) {
        // 缺陷 3 的另一半：原版此处会直接抛异常把整次搜索打断。
        // 这里改为跳过该日并记录，行为更保守（不静默改结果，也不崩）。
        warnings.push(yy + '-' + mm + '-' + dd + ' 日期非法，原版会崩溃，这里跳过');
        dd += 1;
        continue;
      }

      var hit;
      if (useTrio) {
        // 三合局 2×2：月支∈{局首,局尾} 且 日支∈{局首,局尾}
        var mOk = HAS(ec.getMonth(), c1) || HAS(ec.getMonth(), c3);
        var dOk = HAS(ec.getDay(), c1) || HAS(ec.getDay(), c3);
        hit = mOk && dOk;
      }
      if (useYi) {
        var yiHit = HAS(FS.asJavaList(lunar.getDayYi()), yiKeyword);
        hit = useTrio ? (hit && yiHit) : yiHit;
      }

      if (hit) {
        hits.push({
          y: yy, m: mm, d: dd,
          label: FS.resultLabel(yy, mm, dd, ec)
        });
      }

      dd += 1; // 源码在循环体最末尾自增（2434）
    }

    hits.warnings = warnings;
    return hits;
  };
})();
