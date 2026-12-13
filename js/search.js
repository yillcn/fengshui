// js/search.js
// 搜索内核（已按「作者本意」修复原工程的缺陷，不再与旧安卓版逐字一致）
//
// 相对旧安卓版的四处改动：
//   1. 三合局判定恢复成 3×3
//      原版：rg_n219 被覆盖、rg_n222 恒为 0，只剩「月支∈{局首,局尾} 且 日支∈{局首,局尾}」
//      现在：月支、日支 都要落在完整的三合局内（亥卯未 / 申子辰 / 巳酉丑 / 寅午戌）
//      —— 三合局中间那个字（旺神）终于能用了
//   2. 「精准 / 大概」语义理顺
//      原版：精准模式下分针和结婚没有任何分支（必然 0 条），另有 8 项是双条件
//      现在：分针 = 只看三合局；其他事项 大概 = 只看日宜；其他事项 精准 = 三合局 + 日宜
//   3. 规则名笔误更正：源码把「辰戌巽乾」写成了「戌辰巽乾」，已按正确名字生成规则
//   4. 进位时「当月天数」改用候选日所在年
//      原版取的是搜索发生时的系统年份，跨年遇到闰年 2 月会漏掉或跳过 2 月 29 日

(function () {
  var FS = (window.FS = window.FS || {});

  // 事项列表（源码 rg_n61 的 10 项，下标 0-9）
  FS.MATTERS = ['分针', '立门', '动土', '进宅', '拆卸', '安葬', '开业', '修造', '作灶', '结婚'];

  // 事项 → 日宜关键词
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

  // 搜索范围 → 天数（半年 183 是原版的取值，保留）
  FS.RANGE_DAYS = { month: 30, half: 183, year: 365 };

  FS.RANGE_LABEL = {
    month: '一个月内共有 ',
    half: '半年内共有 ',
    year: '一年内共有 '
  };

  // 「寻找文本」：原版用 indexOf > 0，这里保留同样写法
  function HAS(s, sub) {
    if (!s || !sub) return false;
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

    var trio = FS.juMembersOf(opt.fenzhen); // [局首, 局次, 局尾]，无规则返回 null
    var yiKeyword = YI_KEYWORD[matter] || null;
    var isFenzhen = (matter === '分针');

    var useTrio = isFenzhen || (prec === 'exact');
    var useYi = !isFenzhen && !!yiKeyword;

    var hits = [];
    var warnings = [];
    if (!useTrio && !useYi) return hits;

    var yy = opt.y, mm = opt.m, dd = opt.d;

    for (var i = 0; i < days; i++) {
      if (opt.shouldStop && opt.shouldStop()) break;

      // 进位判断在「使用前」；当月天数按候选日所在年取（已修复）
      var len = daysInMonth(yy, mm);
      if (dd === len + 1) { dd = 1; mm += 1; }
      if (mm === 13) { mm = 1; yy += 1; }

      var solar, lunar, ec;
      try {
        solar = Solar.fromYmd(yy, mm, dd);
        var sl = solar.getLunar();
        lunar = Lunar.fromYmdHms(sl.getYear(), sl.getMonth(), sl.getDay(), opt.hour, 1, 1);
        ec = EightChar.fromLunar(lunar);
      } catch (e) {
        warnings.push(yy + '-' + mm + '-' + dd + ' 日期非法，已跳过');
        dd += 1;
        continue;
      }

      var hit = true;

      if (useTrio) {
        if (!trio) {
          hit = false; // 未选分针 / 该分针无规则
        } else {
          // 三合局 3×3（已修复）：月支、日支 都要落在局内
          var mz = ec.getMonth();
          var dz = ec.getDay();
          var inJu = function (pillar) {
            return HAS(pillar, trio[0]) || HAS(pillar, trio[1]) || HAS(pillar, trio[2]);
          };
          hit = inJu(mz) && inJu(dz);
        }
      }

      if (hit && useYi) {
        hit = HAS(FS.asJavaList(lunar.getDayYi()), yiKeyword);
      }

      if (hit) {
        hits.push({
          y: yy, m: mm, d: dd,
          label: FS.resultLabel(yy, mm, dd, ec)
        });
      }

      dd += 1;
    }

    hits.warnings = warnings;
    return hits;
  };
})();
