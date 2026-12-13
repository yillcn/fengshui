// js/core.js
// 历法封装层。行为对齐原安卓工程的 lunar 1.7.5（JS 版同源同版本，算法一致）。
// 传统脚本：暴露到 window.FS，不依赖任何模块系统（保证 iOS WKWebView 里也能跑）。

(function () {
  var FS = (window.FS = window.FS || {});
  var _lib = null;

  FS.lib = function () {
    if (_lib) return _lib;
    if (typeof window !== 'undefined' && window.Solar && window.Lunar) {
      _lib = { Solar: window.Solar, Lunar: window.Lunar, EightChar: window.EightChar };
      return _lib;
    }
    throw new Error('lunar.js 未加载：先在页面里引入 vendor/lunar.js');
  };

  FS.isReady = function () {
    return typeof window !== 'undefined' && !!window.Solar;
  };

  // Java 的 String.valueOf(List) 是 "[a, b, c]" 带方括号。
  // 原工程用 String.valueOf(lunar.getDayYi(1)) 直接拼进界面，
  // 所以安卓版界面上本来就带方括号。这里保持一致。
  FS.asJavaList = function (arr) {
    return '[' + (arr || []).join(', ') + ']';
  };

  var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  var NL = '\n';

  // 生成日子文本用的两个下拉（源码 857-879）
  FS.BUILD_TYPES = ['福地', '吉宅', '新造大厦', '二门'];          // 默认「二门」
  FS.GEN_MATTERS = ['立门', '动土', '进宅', '拆卸', '安葬', '开业', '作灶', '结婚', '修造']; // 默认「立门」

  function nz(s) {
    return s == null ? '' : String(s);
  }

  function buildSiZhuPanel(lunar, ec) {
    var sep = NL + NL;
    var line1 =
      '四柱:' + ec.getYear() + '年-' + ec.getMonth() + '月-' + ec.getDay() + '日-' + ec.getTime() + '时' + sep +
      '生肖:' + '年' + lunar.getYearShengXiao() + '-月' + lunar.getMonthShengXiao() + '-日' + lunar.getDayShengXiao() + sep +
      '五行:' + '年' + ec.getYearWuXing() + '-月' + ec.getMonthWuXing() + '-日' + ec.getDayWuXing() + '-时' + ec.getTimeWuXing() + sep +
      '纳音:' + lunar.getYearNaYin() + '-' + lunar.getMonthNaYin() + '-' + lunar.getDayNaYin() + '-' + lunar.getTimeNaYin() + sep +
      '年支藏干:' + ec.getYearHideGan().join(',') + sep +
      '日吉喜位:' + lunar.getDayPositionXi() + '-' + lunar.getDayPositionXiDesc() + sep +
      '时吉喜位:' + lunar.getTimePositionXi() + '-' + lunar.getTimePositionXiDesc() + sep +
      '日财位:' + lunar.getDayPositionCai() + '-' + lunar.getDayPositionCaiDesc() + sep +
      '时财位:' + lunar.getTimePositionCai() + '-' + lunar.getTimePositionCaiDesc() + sep +
      '日阳贵位:' + lunar.getDayPositionYangGui() + '-' + lunar.getDayPositionYangGuiDesc() + sep +
      '时阳贵位:' + lunar.getTimePositionYangGui() + '-' + lunar.getTimePositionYangGuiDesc() + sep +
      '日阴贵位:' + lunar.getDayPositionYinGui() + '-' + lunar.getDayPositionYinGuiDesc() + sep +
      '时阴贵位:' + lunar.getTimePositionYinGui() + '-' + lunar.getTimePositionYinGuiDesc() + sep +
      '日冲:' + lunar.getDayChongDesc() + sep +
      '时冲:' + lunar.getTimeChongDesc();

    var line2 =
      '日宜:' + FS.asJavaList(lunar.getDayYi()) + sep +
      '日忌:' + FS.asJavaList(lunar.getDayJi()) + sep +
      '时宜:' + FS.asJavaList(lunar.getTimeYi()) + sep +
      '时忌:' + FS.asJavaList(lunar.getTimeJi());

    return line1 + NL + NL + line2;
  }

  // 取「某公历年月日 + 某小时」的完整信息
  FS.describe = function (y, m, d, hour) {
    var L = FS.lib();
    var Solar = L.Solar, Lunar = L.Lunar, EightChar = L.EightChar;

    var solar = Solar.fromYmd(y, m, d);
    var sl = solar.getLunar();
    // 原工程写法：先公历转农历，再用农历数值 + 选定小时重建 Lunar
    var lunar = Lunar.fromYmdHms(sl.getYear(), sl.getMonth(), sl.getDay(), hour, 1, 1);
    var ec = EightChar.fromLunar(lunar);
    var shichen = lunar.getTime(); // 时辰地支，如「子」

    return {
      y: y, m: m, d: d, hour: hour,
      solar: solar,
      lunar: lunar,
      ec: ec,
      ganZhi: {
        year: ec.getYear(),
        month: ec.getMonth(),
        day: ec.getDay(),
        time: ec.getTime()
      },
      // 阳历行（对齐源码行 713 的拼装顺序）
      solarLine:
        '阳历: ' + y + '年 ' + m + '月 ' + d + '日 星期' + WEEK[solar.getWeek()] + ' ' + hour + '时' +
        ' ' + nz(sl.getCurrentJieQi()) +
        ' ' + nz(solar.getFestivals().join(',')) +
        ' ' + nz(solar.getOtherFestivals().join(',')),
      // 农历行（对齐源码行 714）
      lunarLine:
        '农历: ' + lunar.getYearInChinese() + '年 ' + lunar.getMonthInChinese() + '月 ' +
        lunar.getDayInChinese() + '日 ' + shichen + '时' +
        ' ' + nz(lunar.getCurrentJieQi()) +
        ' ' + nz(lunar.getFestivals().join(',')) +
        ' ' + nz(lunar.getOtherFestivals().join(',')),
      // 四柱面板（对齐源码行 1279-1280）
      siZhuPanel: buildSiZhuPanel(lunar, ec),
      // 彭祖百忌（源码行 1281：getPengZuGan + 换行 + getPengZuZhi）
      pengZuGan: lunar.getPengZuGan(),
      pengZuZhi: lunar.getPengZuZhi(),
      pengZuLine: lunar.getPengZuGan() + NL + lunar.getPengZuZhi(),
      dayYi: FS.asJavaList(lunar.getDayYi()),
      dayJi: FS.asJavaList(lunar.getDayJi()),
      timeYi: FS.asJavaList(lunar.getTimeYi()),
      timeJi: FS.asJavaList(lunar.getTimeJi())
    };
  };

  // 搜索结果列表项里的日期文案（对齐源码行 1617 的拼装）
  FS.resultLabel = function (solarY, solarM, solarD, ec) {
    return solarY + '年-' + solarM + '月-' + solarD + '日' +
      '/' + ec.getYear() + '年' + ec.getMonth() + '月' + ec.getDay() + '日';
  };

  // 取文本右边 n 个字符（对应源码的 rg_n39790(s, n)）
  FS.right = function (s, n) {
    return s.length <= n ? s : s.slice(s.length - n);
  };

  // 「格课」块（源码行 1278）
  FS.geKeText = function (ec) {
    return '格课:' + NL + ec.getYear() + NL + ec.getMonth() + NL + ec.getDay() + NL + ec.getTime();
  };

  /**
   * 生成日子文本（源码行 2524-2587 的 rg_n75 分支）
   * @param {object} o
   * @param {string} o.typeName   福地 / 吉宅 / 新造大厦 / 二门
   * @param {string} o.matter     事项（立门/动土/...）
   * @param {string} o.fenzhen    分针名，占位符表示未选
   * @param {string} o.lunarText  「农历X年X月X日X时」
   * @param {string} o.solarText  「公历Y年M月D日H点18分，星期X」
   * @param {string} o.geKe      格课块
   * @param {string} o.fuzhu      福主年庚（多条用换行）
   * @param {string} o.ownerName  主家姓名
   */
  FS.buildDayText = function (o) {
    var title = '';
    if (o.fenzhen && o.fenzhen !== '选择分针') {
      // rg_n232 = 类型 + "坐" + 分针[0] + "向" + 取右3(分针)[0] + "兼" + 取右2(分针) + "分针吉课:"
      title = o.typeName + '坐' + o.fenzhen.substring(0, 1) +
        '向' + FS.right(o.fenzhen, 3).substring(0, 1) +
        '兼' + FS.right(o.fenzhen, 2) +
        '分针吉课:';
    }

    // rg_n233 = 择用于 + 农历 + 事项 + 上上大吉 + 换行 + （即 公历）
    var line2 = '择用于' + o.lunarText + o.matter + '上上大吉' + NL + '（即' + o.solarText + '）';

    var s = '';
    if (title) s += title + NL + NL;
    s += line2 + NL + NL;
    if (o.fuzhu) s += '福主:' + NL + o.fuzhu + NL + NL;
    s += o.geKe + NL + NL;
    if (o.ownerName) s += o.ownerName + '吉课' + NL;
    s += '请高明先生更正' + NL + '知名不具';
    return s;
  };

  // 节气表（源码 758-816）：
  // 取当前日期的节气表 → 把内部代号换成中文 → 只保留「距今 0~364 天」的节气
  FS.JIEQI_REPLACE = {
    DA_XUE: '大雪', DONG_ZHI: '冬至', XIAO_HAN: '小寒', DA_HAN: '大寒',
    LI_CHUN: '立春', YU_SHUI: '雨水', JING_ZHE: '惊蛰'
  };

  FS.jieQiList = function (y, m, d) {
    var L = FS.lib();
    var lunar = L.Solar.fromYmd(y, m, d).getLunar();
    var table = lunar.getJieQiTable();
    var now = Date.now();
    var out = [];

    Object.keys(table).forEach(function (key) {
      var name = FS.JIEQI_REPLACE[key] || key;
      var v = table[key];
      var s;
      if (v && typeof v.toYmdHms === 'function') s = v.toYmdHms();
      else s = String(v);
      var t = Date.parse(s.replace(' ', 'T'));
      if (isNaN(t)) return;
      var days = Math.floor((t - now) / 86400000);
      if (days >= 0 && days < 365) out.push({ date: s, name: name });
    });

    out.sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0); });
    return out;
  };

  // 年庚推年份用的对照表（源码 819-829）：
  // 从 1941 年到"当前年份"，逐年取 5 月 5 日的年柱，避开立春边界。
  var _yearMap = null;
  FS.buildYearMap = function () {
    if (_yearMap) return _yearMap;
    var L = FS.lib();
    _yearMap = [];
    var cur = new Date().getFullYear();
    for (var y = 1941; y <= cur; y++) {
      var gz = L.Solar.fromYmd(y, 5, 5).getLunar().getEightChar().getYear();
      _yearMap.push({ gz: gz, year: y });
    }
    return _yearMap;
  };
})();
