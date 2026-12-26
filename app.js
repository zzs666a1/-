'use strict';
/* 脑洞单词卡 Web 版前端
   释义/例句走服务端代理自动联网获取，谐音、故事、构词拆解、语义联想网、
   艾宾浩斯复习日历与多维练习均由本文件生成；记忆盒、配额、推送与串记逻辑
   与原 C++ 核心保持一致。 */

(function () {
  // ======================= 常量 =======================
  const STORE_KEY = 'brainword.web.v1';
  const BOX_INTERVAL = [0, 1, 2, 4, 7, 15];
  const QUIZ_MODES = ['spell', 'choice', 'cloze', 'passage'];
  const EXAMS = { cet4: '四级', cet6: '六级', kaoyan: '考研', ielts: '雅思', toefl: '托福' };

  const GENRES = ['娱乐圈', '宫廷', '职场', '校园', '直播带货', '悬疑反转', '重生复仇', '恋爱觉醒'];

  const ARTICLES = [
    {
      title: '《热搜榜奇妙夜》',
      name: '热搜夜',
      open: '半夜十二点，热搜榜突然开始自己更新。',
      lines: [
        '第一条爆了：#顶流深夜背诵 %W%#，评论区全在问什么意思。',
        '紧接着，#某导演把 %W% 写进新片名# 冲上第二。',
        '第三条更离谱：#保洁阿姨用 %W% 造句#，点赞破百万。',
        '第四条是辟谣：#工作室否认与 %W% 有关#，越描越黑。',
        '第五条画风突变：#小学生课本里的 %W%#，家长群吵翻。',
      ],
      end: '天亮时，热搜恢复正常，只有词典 App 的下载量，悄悄涨了一个零。',
    },
    {
      title: '《尚书房最后一夜》',
      name: '尚书房',
      open: '尚书房今夜灯火通明，皇帝要亲自抽查年终奏折。',
      lines: [
        '第一本奏折来自户部，通篇只讲一件事：%W%，皇帝皱了皱眉。',
        '第二本是御史台的，标题赫然写着「论 %W%」，皇帝揉了揉太阳穴。',
        '第三本来自边关，八百里加急，拆开只有一行：%W%，皇帝猛地坐直了。',
        '第四本是皇后的手谕，娟秀小楷写着 %W%，皇帝忽然笑了。',
        '第五本从冷宫递出来，纸页发黄，只有 %W% 一词，皇帝沉默了。',
      ],
      end: '五更天，皇帝合上最后一本奏折，对掌印太监说：「今夜这些词，朕一辈子也忘不了。」',
    },
    {
      title: '《周一例会纪要》',
      name: '例会',
      open: '周一例会，老板要求每人用一件事汇报上周。',
      lines: [
        '产品总监第一个发言，PPT 首页只有 %W%，台下掌声雷动。',
        '运营经理不甘示弱，说上周增长全靠 %W%，财务当场查了三次账。',
        '实习生最后一个上台，小声说出 %W%，老板直接宣布给他转正。',
        '轮到保洁阿姨发言，她说卫生间标语换成了 %W%，全公司都安静了。',
        '保安大叔补了一句，他夜巡时背的就是 %W%，老板带头鼓了掌。',
      ],
      end: '散会后，行政把会议纪要群发全员，标题是：《关于本周关键词的学习通知》。',
    },
    {
      title: '《深夜自习室监控》',
      name: '自习室',
      open: '凌晨一点，自习室监控拍到最后一盏灯还亮着。',
      lines: [
        '镜头里，考研女孩把写着 %W% 的便利贴贴满整面墙。',
        '第二天的监控里，有人在她桌上放了一杯热豆浆，便签写着 %W%。',
        '周三的录像里，她对着窗户小声背 %W%，背了整整四十七遍。',
        '周五的录像里，她合上书，笑了一下，用红笔划掉 %W%。',
        '最后一天的监控里，那个座位空了，只剩一张纸条：%W%，谢谢。',
      ],
      end: '管理员把这段录像剪成了 12 秒，配文：「所有的熬，都算数。」',
    },
    {
      title: '《跨年夜的最后一条弹幕》',
      name: '跨年夜',
      open: '跨年直播还剩三十秒，弹幕突然慢了下来。',
      lines: [
        '主播念出第一条被点赞最多的愿望：%W%。',
        '第二条来自一个高三学生：%W%，希望明年用不上这个词。',
        '第三条没有署名，只有一句 %W%，评论区安静了三秒。',
        '第四条是主播自己发的：%W%，她说这是今年的关键词。',
        '倒计时最后五秒，屏幕上只剩一条弹幕：%W%。',
      ],
      end: '零点整，直播间关闭，那句话还挂在服务器的日志里。',
    },
  ];

  // ======================= 顺手的小工具 =======================
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const clamp = (s, n) => (Array.from(String(s || '')).length > n ? Array.from(s).slice(0, n).join('') : String(s || ''));
  const DAY_MS = 86400000;

  function todayDays() {
    const d = new Date();
    return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
  }
  function dayStr(days) {
    if (days == null || !isFinite(days)) return '';
    const d = new Date(days * DAY_MS);
    const p = (n) => String(n).padStart(2, '0');
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }
  function parseDay(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
    if (!m) return 0;
    return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS);
  }
  function hashStr(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h >>> 0;
  }
  function shortMean(mean) {
    const s = String(mean || '');
    const cut = s.search(/[，；;,]/);
    return clamp(cut >= 0 ? s.slice(0, cut) : s, 12);
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2000);
  }

  // ======================= 谐音引擎 =======================
  const CV = {
    b: ['巴', '贝', '比', '波', '布'],
    p: ['帕', '佩', '皮', '坡', '普'],
    m: ['马', '梅', '米', '莫', '姆'],
    f: ['法', '菲', '菲', '佛', '夫'],
    d: ['达', '德', '迪', '多', '杜'],
    t: ['塔', '特', '提', '托', '图'],
    n: ['那', '内', '尼', '诺', '努'],
    l: ['拉', '勒', '利', '洛', '鲁'],
    g: ['嘎', '格', '吉', '戈', '古'],
    k: ['卡', '克', '奇', '科', '库'],
    h: ['哈', '赫', '希', '霍', '胡'],
    j: ['加', '杰', '吉', '乔', '朱'],
    z: ['扎', '泽', '兹', '佐', '祖'],
    c: ['卡', '策', '西', '科', '库'],
    s: ['萨', '塞', '西', '索', '苏'],
    r: ['拉', '热', '里', '若', '如'],
    v: ['瓦', '维', '维', '沃', '乌'],
    w: ['瓦', '韦', '威', '沃', '乌'],
    y: ['亚', '耶', '伊', '约', '于'],
  };
  const SINGLE = {
    b: '布', c: '克', d: '德', f: '夫', g: '格', h: '赫', j: '吉', k: '克', l: '勒', m: '姆',
    n: '恩', p: '普', q: '库', r: '尔', s: '丝', t: '特', v: '夫', w: '乌', x: '克斯', z: '兹',
  };
  const DIGRAPH = {
    tion: '申', sion: '申', sh: '什', ch: '吃', th: '斯', ph: '夫', ck: '克', ng: '恩',
    er: '尔', or: '尔', ar: '阿', ee: '伊', ea: '伊', oo: '乌', ou: '奥', ow: '奥',
    ai: '爱', ay: '埃', ey: '伊', ir: '尔', ur: '尔', qu: '库',
  };
  const VOWEL = { a: '阿', e: '埃', i: '伊', o: '奥', u: '乌', y: '伊' };
  const VOWEL_IDX = { a: 0, e: 1, i: 2, o: 3, u: 4, y: 2 };
  const isVowelCh = (c) => 'aeiouy'.indexOf(c) >= 0;

  function homophone(word) {
    const s = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    let out = '';
    let i = 0;
    let guard = 0;
    while (i < s.length && out.length < 30 && guard++ < 40) {
      const three = s.substr(i, 3);
      const two = s.substr(i, 2);
      const c = s[i];
      const v = s[i + 1] || '';
      if (DIGRAPH[three]) { out += DIGRAPH[three]; i += 3; continue; }
      if (v && isVowelCh(v) && CV[c]) { out += CV[c][VOWEL_IDX[v]]; i += 2; continue; }
      if (DIGRAPH[two]) { out += DIGRAPH[two]; i += 2; continue; }
      if (isVowelCh(c)) { out += VOWEL[c] || ''; i += 1; continue; }
      out += SINGLE[c] || '';
      i += 1;
    }
    return out;
  }

  function homophoneHook(homo, mean, word) {
    if (!homo) return '';
    let first = String(mean || '');
    const cut = first.search(/[；，;,]/);
    if (cut >= 0) first = first.slice(0, cut);
    const tpl = [
      '嘴里念着「%H%」，心里锁死一个意思：%M%。',
      '「%H%」一出口，就想起「%M%」这个画面。',
      '把「%H%」当暗号，听到就条件反射：%M%。',
    ];
    return tpl[hashStr(word) % 3].replace(/%H%/g, homo).replace(/%M%/g, first);
  }

  // ======================= 联想小故事 =======================
  function genreStory(idx, word, mean) {
    const W = word + '（' + mean + '）';
    switch (((idx % GENRES.length) + GENRES.length) % GENRES.length) {
      case 0:
        return '颁奖礼上，主持人问她成功的秘诀。她对着镜头，缓缓开口：「' + mean + '。」台下粉丝一脸懵，黑粉却连夜做起了阅读理解。第二天，' + word + ' 登上热搜第一，词典 App 下载量暴涨。经纪人看着后台数据哭笑不得：「十年热搜白买了，不如一个 ' + W + '。」';
      case 1:
        return '皇帝登基以来最头疼的，就是这位整天把「' + mean + '」挂在嘴边的言官。早朝他谏，午膳他谏，连御花园赏花他也要谏。终于，皇帝拍案而起：「来人，把 ' + W + ' 给他刻在府门上，让他看个够！」言官叩首：「谢主隆恩，臣正愁没处练字。」';
      case 2:
        return '周会上，老板让大家用一句话概括本季度。轮到实习生，他推了推眼镜：「' + mean + '。」会议室安静了三秒，老板眼眶竟然红了：「三年了，终于有人懂我。」散会后，全公司都在查 ' + word + ' 是什么意思。只有保洁阿姨路过时嘀咕：「这不就是 ' + mean + ' 嘛，我天天见。」';
      case 3:
        return '考场上，学霸盯着最后一道大题，忽然笑了。他在草稿纸上写下一行字：「' + mean + '。」阅卷老师路过瞥见，手一抖，红笔掉在地上：「此子竟已悟到这一层。」成绩公布，全校第一。学渣凑过来偷看笔记，扉页上赫然写着：' + W + '，背就完了。';
      case 4:
        return '直播间里，主播举着新品喊得声嘶力竭：「家人们，这款产品的核心就是 ' + mean + '！」弹幕齐刷刷飘过「说人话」。主播深吸一口气，掏出词典翻到 ' + word + ' 那一页：「来，跟我读，' + W + '。」当晚，这款词典卖断了货，厂家连夜给主播发锦旗。';
      case 5:
        return '侦探走进密室，死者手里攥着一张纸条，上面只写着：' + word + '。众人面面相觑，只有助手脸色大变：「这是 ' + mean + ' 的意思！凶手是在挑衅！」侦探摇摇头，把纸条翻过来——背面是外卖满减二维码。他叹了口气：「不，这只是死者背单词背到一半。」';
      case 6:
        return '重生回十八岁，她做的第一件事，就是在日记本上写下 ' + W + '。前世她就是因为不懂「' + mean + '」，被闺蜜和渣男联手坑到家破人亡。这一世，她把这个词贴在床头，每天看一遍。三年后，仇人破产，她站在落地窗前轻笑：「谢谢你教我的，' + mean + '。」';
      default:
        return '恋爱三年，她为他洗衣做饭、辞职陪读，直到在他手机里看到那句「' + mean + '」。她盯着屏幕看了很久，忽然清醒了。第二天，她搬出出租屋，把 ' + word + ' 设成了手机壁纸。闺蜜问她为什么，她晃了晃手机：「' + W + '，每天看一遍，防止再犯。」';
    }
  }

  // ======================= 状态 =======================
  function defaultState() {
    return {
      v: 1,
      plan: { exam: 'cet4', target: 800, dailyNew: 20, deadline: dayStr(todayDays() + 30) },
      cards: {},
      today: { day: 0, words: [], theme: 0 },
      articleTheme: -1,
      seeded: false,
      quiz: { spell: [0, 0], choice: [0, 0], cloze: [0, 0], passage: [0, 0] },
      studyDays: [],
    };
  }

  let state = defaultState();
  let lex = [];              // 当前词表 [{w,ph,pos,mean}]
  let lexMap = new Map();
  let lexExam = '';
  let MEM = { prefixes: [], roots: [], suffixes: [], pairs: [] }; // 构词 + 语义关系
  const lexCache = new Map();
  const enrichTried = new Set();
  let enrichQueue = [];
  let enrichBusy = false;
  let currentView = 'today';
  let currentSheetWord = '';
  let lastFetchWord = '';
  let modeName = 'morph';
  let modeWord = '';
  let quizMode = 'spell';
  let quizCurrent = null;
  let quizAnswered = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return;
      state = Object.assign(defaultState(), obj);
      state.plan = Object.assign(defaultState().plan, obj.plan || {});
      state.cards = obj.cards || {};
      state.today = Object.assign({ day: 0, words: [], theme: 0 }, obj.today || {});
      state.quiz = Object.assign(defaultState().quiz, obj.quiz || {});
      state.studyDays = Array.isArray(obj.studyDays) ? obj.studyDays : [];
    } catch (e) {
      console.warn('读取本地数据失败', e);
    }
  }
  function markStudyDay() {
    const d = dayStr(todayDays());
    if (state.studyDays.indexOf(d) < 0) {
      state.studyDays.push(d);
      if (state.studyDays.length > 400) state.studyDays = state.studyDays.slice(-400);
      save();
    }
  }
  function streakDays() {
    const set = new Set(state.studyDays || []);
    let t = todayDays();
    if (!set.has(dayStr(t))) t -= 1; // 今天还没学，从昨天往前数
    let n = 0;
    while (set.has(dayStr(t - n)) && n < 400) n++;
    return n;
  }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
      } catch (e) {
        toast('本地存储写入失败，可能是空间已满');
      }
    }, 120);
  }

  // ======================= 词表 =======================
  async function ensureLexicon(exam) {
    if (exam === lexExam) return true;
    if (lexCache.has(exam)) {
      lex = lexCache.get(exam);
      lexMap = new Map();
      for (const e of lex) lexMap.set(e.w, e);
      lexExam = exam;
      return true;
    }
    const rows = (window.__BW_DATA__ && window.__BW_DATA__['lex_' + exam]) || [];
    const list = rows.map((r) => ({ w: String(r[0]).toLowerCase(), ph: r[1] || '', pos: r[2] || '', mean: r[3] || '' }));
    lexCache.set(exam, list);
    lex = list;
    lexMap = new Map();
    for (const e of lex) lexMap.set(e.w, e);
    lexExam = exam;
    return list.length > 0;
  }

  // 静态版：跨考试词表的并集索引，供批量导入补全
  let allLexMap = null;
  function allLexiconMap() {
    if (allLexMap) return allLexMap;
    allLexMap = new Map();
    const data = window.__BW_DATA__ || {};
    for (const exam of ['cet4', 'cet6', 'kaoyan', 'ielts', 'toefl']) {
      for (const r of (data['lex_' + exam] || [])) {
        const w = String(r[0]).toLowerCase();
        if (!allLexMap.has(w)) allLexMap.set(w, r);
      }
    }
    return allLexMap;
  }

  // ======================= 卡片与计划 =======================
  const findCard = (w) => state.cards[String(w || '').toLowerCase()] || null;

  function upsertCard(word) {
    const key = String(word || '').trim().toLowerCase();
    let c = state.cards[key];
    if (c) return c;
    c = {
      w: key, pos: '', mean: '', ph: '', homo: '', hook: '', story: '', ex: '', exZh: '',
      src: 0, tpl: 0, box: 0, seen: 0, hit: 0, due: 0, exam: '', net: 0,
    };
    const e = lexMap.get(key);
    if (e) {
      c.mean = e.mean;
      c.ph = e.ph;
      c.pos = e.pos;
      c.exam = state.plan.exam;
    }
    state.cards[key] = c;
    return c;
  }

  function fillAuto(c) {
    if (!c.mean) return;
    if (!c.homo) c.homo = homophone(c.w);
    if (!c.hook) c.hook = homophoneHook(c.homo, c.mean, c.w);
    if (!c.story) {
      c.tpl = hashStr(c.w) % GENRES.length;
      c.story = genreStory(c.tpl, c.w, shortMean(c.mean));
    }
    if (!c.ex) {
      if (hashStr(c.w) % 2 === 0) {
        c.ex = '"' + c.w + '" is my word of the day.';
        c.exZh = '「' + c.w + '」（' + clamp(c.mean, 24) + '）是我的今日单词。';
      } else {
        c.ex = 'She wrote "' + c.w + '" in her notebook.';
        c.exZh = '她在笔记本上写下「' + c.w + '」（' + clamp(c.mean, 24) + '）。';
      }
    }
    if (!c.exZh) c.exZh = clamp(c.mean, 30);
  }

  const learnedCount = () => Object.values(state.cards).filter((c) => c.box >= 1).length;

  function daysLeft() {
    const left = parseDay(state.plan.deadline) - todayDays() + 1;
    return left < 1 ? 1 : left;
  }

  function quotaForToday() {
    const remaining = Math.max(0, state.plan.target - learnedCount());
    const dleft = daysLeft();
    let q = state.plan.dailyNew;
    if (dleft > 0) q = Math.min(q, Math.ceil(remaining / dleft));
    return Math.max(0, q);
  }

  function poolCandidates(limit) {
    const out = [];
    if (limit <= 0) return out;
    // 自建卡里还没学过的优先
    for (const c of Object.values(state.cards)) {
      if (c.src === 2 && c.seen === 0 && c.mean) {
        out.push(c.w);
        if (out.length >= limit) return out;
      }
    }
    const lenClass = (n) => (n >= 4 && n <= 7 ? 0 : n <= 3 ? 1 : n <= 9 ? 2 : 3);
    const cands = [];
    for (let i = 0; i < lex.length; i++) {
      const e = lex[i];
      if (state.cards[e.w]) continue;
      cands.push({ i, e });
    }
    cands.sort((a, b) => {
      const ca = lenClass(a.e.w.length);
      const cb = lenClass(b.e.w.length);
      if (ca !== cb) return ca - cb;
      const ba = Math.floor(a.i / 60);
      const bb = Math.floor(b.i / 60);
      if (ba !== bb) return ba - bb;
      if (a.e.w.length !== b.e.w.length) return a.e.w.length - b.e.w.length;
      return a.i - b.i;
    });
    for (const c of cands) {
      out.push(c.e.w);
      if (out.length >= limit) break;
    }
    return out;
  }

  function reviewList(limit) {
    const t = todayDays();
    const list = Object.values(state.cards).filter((c) => c.box > 0 && c.due <= t && c.mean);
    list.sort((a, b) => (a.due !== b.due ? a.due - b.due : a.box - b.box));
    return list.slice(0, limit);
  }

  function ensureToday(force) {
    const t = todayDays();
    if (!force && state.today.day === t && state.today.words.length) return;
    if (!force && state.today.day === t && quotaForToday() === 0) return;
    state.today = { day: t, words: [], theme: 0 };
    const words = [];
    for (const w of poolCandidates(quotaForToday())) {
      const c = upsertCard(w);
      if (c.src !== 2) c.src = 0;
      c.exam = state.plan.exam;
      fillAuto(c);
      words.push(c.w);
    }
    state.today.words = words;
    state.today.theme = hashStr(dayStr(t) + (words[0] || '')) % ARTICLES.length;
    state.articleTheme = -1;
    save();
  }

  function seedCurated() {
    if (state.seeded || !CURATED.length) return;
    let seeded = false;
    for (const s of CURATED) {
      const key = s.w.toLowerCase();
      if (state.cards[key]) continue;
      state.cards[key] = {
        w: key, pos: s.pos, mean: s.mean, ph: s.ph, homo: s.homo, hook: s.hook, story: s.story,
        ex: s.ex, exZh: s.exZh, src: 1, tpl: 0, box: 0, seen: 0, hit: 0, due: 0, exam: '', net: 1,
      };
      seeded = true;
    }
    state.seeded = true;
    if (seeded) save();
  }

  function grade(word, quality) {
    const c = findCard(word);
    if (!c) return;
    c.seen++;
    if (quality >= 2) {
      c.hit++;
      if (c.box < 5) c.box++;
    } else if (c.box > 0) {
      c.box--;
    }
    c.due = todayDays() + BOX_INTERVAL[c.box];
    save();
    renderToday();
    renderMe();
    const el = document.querySelector('.wcard[data-w="' + CSS.escape(word) + '"]');
    if (el) {
      el.classList.remove('known', 'fuzzy');
      if (quality >= 2) el.classList.add('known');
      else if (quality === 1) el.classList.add('fuzzy');
    }
    toast(quality >= 2 ? '记住了，' + BOX_INTERVAL[c.box] + ' 天后再见' : '没关系，很快会再推给你');
  }

  // ======================= 记忆法一：词根词缀拆解 =======================
  function normWord(w) {
    return String(w || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  }
  function rootFamily(root, exclude, limit) {
    const out = [];
    const seen = new Set([exclude]);
    const rootL = String(root || '').toLowerCase();
    if (rootL.length < 3) return out;
    const pool = [];
    for (const e of lex) pool.push({ w: e.w, mean: e.mean });
    for (const c of Object.values(state.cards)) if (c.mean) pool.push({ w: c.w, mean: c.mean });
    for (const item of pool) {
      if (seen.has(item.w)) continue;
      if (item.w.indexOf(rootL) >= 0 && item.w.length <= rootL.length + 6) {
        seen.add(item.w);
        out.push(item);
        if (out.length >= (limit || 8)) break;
      }
    }
    return out;
  }
  function morphCore(core) {
    const pre = MEM.prefixes
      .filter((p) => core.indexOf(p.p) === 0 && core.length - p.p.length >= 2)
      .sort((a, b) => b.p.length - a.p.length)[0];
    if (!pre) return null;
    const rest = core.slice(pre.p.length);
    const root = MEM.roots
      .filter((r) => rest === r.r || (rest.length <= r.r.length + 2 && rest.indexOf(r.r) >= 0))
      .sort((a, b) => b.r.length - a.r.length)[0];
    if (!root) return null;
    return {
      parts: [
        { text: pre.p, kind: 'pre', gloss: pre.g },
        { text: rest, kind: 'root', gloss: root.g, root: root.r },
      ],
    };
  }
  function morphParts(word) {
    const s = normWord(word);
    if (s.length < 3) return null;
    const pre = MEM.prefixes
      .filter((p) => s.indexOf(p.p) === 0 && s.length - p.p.length >= 3)
      .sort((a, b) => b.p.length - a.p.length)[0] || null;
    const suf = MEM.suffixes
      .filter((x) => s.lastIndexOf(x.s) === s.length - x.s.length && s.length - x.s.length >= (pre ? 2 : 3))
      .sort((a, b) => b.s.length - a.s.length)[0] || null;
    const start = pre ? pre.p.length : 0;
    const end = suf ? s.length - suf.s.length : s.length;
    const core = s.slice(start, end);
    const parts = [];
    if (pre) parts.push({ text: pre.p, kind: 'pre', gloss: pre.g });
    const inner = core.length >= 5 ? morphCore(core) : null;
    if (inner) {
      parts.push.apply(parts, inner.parts);
    } else if (core.length >= 2) {
      const root = MEM.roots
        .filter((r) => core.indexOf(r.r) >= 0)
        .sort((a, b) => b.r.length - a.r.length)[0] || null;
      parts.push({
        text: core,
        kind: root ? 'root' : 'stem',
        gloss: root ? root.g : '词干',
        root: root ? root.r : '',
      });
    }
    if (suf) parts.push({ text: suf.s, kind: 'suf', gloss: suf.g });
    const roots = parts.filter((p) => p.root).map((p) => p.root);
    return { parts, roots, core, prefix: pre, suffix: suf };
  }

  function renderMorphMode() {
    const w = normWord(modeWord);
    const c = w ? (findCard(w) || lexMap.get(w)) : null;
    if (!w || !c || !c.mean) {
      return '<div class="mode-panel"><h3>🧬 词根词缀拆解</h3><p class="panel-desc">输入一个有释义的单词，或点上方词卡，按「前缀 + 词根 + 后缀」拆解构词逻辑，并找出同根词家族。</p><div class="empty">先输入单词开始分析，例如 unable、predictable、transport</div></div>';
    }
    const m = morphParts(w);
    if (!m || m.parts.length < 2) {
      const demos = ['unable', 'predictable', 'transport', 'unhappy', 'careless', 'rewrite'];
      return '<div class="mode-panel"><h3>🧬 词根词缀拆解</h3>' +
        '<div class="mode-wordline"><b>' + esc(w) + '</b><span class="mean">' + esc(c.mean) + '</span></div>' +
        '<div class="empty">这个词暂无可拆的常见词缀或词根，适合用谐音与故事记忆。</div>' +
        '<div class="family-title">试试这些可拆解的词</div><div class="family-list">' +
        demos.map((d) => '<button class="family-chip" data-net-w="' + d + '" type="button"><b>' + d + '</b></button>').join('') +
        '</div></div>';
    }
    const chain = m.parts.map((p, i) =>
      (i ? '<span class="mpart plus">+</span>' : '') +
      '<div class="mpart ' + p.kind + '"><b>' + esc(p.text) + '</b><span>' + esc(p.gloss) + '</span></div>'
    ).join('');
    const meaningParts = m.parts.filter((p) => p.kind !== 'stem').map((p) => p.gloss);
    const formula = '构词等式：' + m.parts.map((p) => '「' + p.text + '」' + p.gloss).join(' ＋ ') +
      ' → 合起来理解「' + esc(c.mean) + '」。';
    const tip = m.parts.some((p) => p.kind === 'stem')
      ? '提示：词干不在内置常见词根表中，建议结合谐音「' + esc(homophone(w)) + '」一起记。'
      : '先记住词根的核心义，再叠加前后缀，同类词可以一次成串记忆。';
    let html =
      '<div class="mode-panel">' +
      '<h3>🧬 构词拆解</h3>' +
      '<div class="mode-wordline"><b>' + esc(w) + '</b>' +
      (c.ph ? '<span class="ph">' + esc(c.ph) + '</span>' : '') +
      '<span class="mean">' + (c.pos ? '<span class="pos" style="color:var(--red);font-weight:800">' + esc(c.pos) + '</span> ' : '') + esc(c.mean) + '</span></div>' +
      '<div class="morph-chain">' + chain + '</div>' +
      '<div class="morph-formula">' + formula + '<br>' + esc(tip) + '</div>' +
      '<div class="cal-actions"><button class="btn" data-mode-act="speak" type="button">🔊 朗读</button>' +
      '<button class="btn" data-mode-act="open" type="button">打开记忆卡</button></div>';
    const families = [];
    const seen = new Set([w]);
    for (const r of m.roots.slice(0, 2)) {
      for (const f of rootFamily(r, w, 8)) {
        if (seen.has(f.w)) continue;
        seen.add(f.w);
        families.push({ w: f.w, mean: f.mean, via: r });
      }
    }
    if (families.length) {
      html += '<div class="family-title">同根词家族 · ' + esc(m.roots.slice(0, 2).join(' / ')) + '（' + families.length + '）</div><div class="family-list">' +
        families.map((f) => '<button class="family-chip" data-net-w="' + esc(f.w) + '" type="button"><b>' + esc(f.w) + '</b><span>' + esc(shortMean(f.mean)) + '</span></button>').join('') +
        '</div>';
    }
    return html + '</div>';
  }

  // ======================= 记忆法二：近反义词联想网 =======================
  function cnBigrams(mean) {
    const s = String(mean || '').replace(/[^\u4e00-\u9fa5]/g, '');
    const out = new Set();
    for (let i = 0; i + 1 < s.length; i++) out.add(s.slice(i, i + 2));
    return out;
  }
  function semanticNet(word) {
    const w = normWord(word);
    const c = w ? (findCard(w) || lexMap.get(w)) : null;
    if (!w || !c || !c.mean) return null;
    const groups = { syn: [], ant: [], root: [], rel: [] };
    const seen = new Set([w]);
    for (const p of MEM.pairs) {
      let other = null;
      if (p.a === w) other = p.b;
      else if (p.b === w) other = p.a;
      if (!other || seen.has(other)) continue;
      const oc = findCard(other) || lexMap.get(other);
      groups[p.rel === 'ant' ? 'ant' : 'syn'].push({ w: other, mean: oc ? oc.mean : '', score: 1 });
      seen.add(other);
    }
    const m = morphParts(w);
    if (m && m.roots.length) {
      for (const r of m.roots.slice(0, 2)) {
        for (const f of rootFamily(r, w, 6)) {
          if (seen.has(f.w)) continue;
          groups.root.push({ w: f.w, mean: f.mean, score: 1 });
          seen.add(f.w);
        }
      }
    }
    const base = cnBigrams(c.mean);
    if (base.size) {
      const cand = [];
      for (const e of lex) {
        if (seen.has(e.w) || !e.mean) continue;
        const bg = cnBigrams(e.mean);
        if (!bg.size) continue;
        let hit = 0;
        for (const g of bg) if (base.has(g)) hit++;
        const score = hit / Math.min(base.size, bg.size);
        if (hit >= 1 && score >= 0.34) cand.push({ w: e.w, mean: e.mean, score });
      }
      cand.sort((a, b) => b.score - a.score);
      for (const item of cand.slice(0, 6)) {
        groups.rel.push(item);
        seen.add(item.w);
      }
    }
    return { card: c, groups, morph: m, total: groups.syn.length + groups.ant.length + groups.root.length + groups.rel.length };
  }

  function netSvg(groups, centerWord) {
    const nodes = [];
    const push = (arr, kind, max) => arr.slice(0, max).forEach((x) => nodes.push({ w: x.w, kind }));
    push(groups.syn, 'syn', 5);
    push(groups.ant, 'ant', 4);
    push(groups.root, 'root', 4);
    push(groups.rel, 'rel', 3);
    if (!nodes.length) return '';
    const N = Math.min(nodes.length, 12);
    const cx = 180, cy = 152, R = 102;
    const color = { syn: '#ff5a5f', ant: '#3f83d8', root: '#2fb785', rel: '#8b6ad6' };
    let svg = '<svg viewBox="0 0 360 300" role="img" aria-label="语义联想网">';
    svg += '<circle cx="' + cx + '" cy="' + cy + '" r="42" fill="#fff0f0" stroke="#ffd2d2" stroke-width="2"/>';
    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / N;
      const x = Math.round(cx + Math.cos(a) * R);
      const y = Math.round(cy + Math.sin(a) * R * 0.82);
      svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x + '" y2="' + y + '" stroke="' + color[n.kind] + '" stroke-opacity=".38" stroke-width="1.5"/>';
      svg += '<g class="node" data-net-w="' + esc(n.w) + '">' +
        '<circle cx="' + x + '" cy="' + y + '" r="22" fill="#fff" stroke="' + color[n.kind] + '" stroke-width="2"/>' +
        '<text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + color[n.kind] + '">' + esc(clamp(n.w, 9)) + '</text></g>';
    }
    svg += '<circle cx="' + cx + '" cy="' + cy + '" r="34" fill="#ff5a5f"/>' +
      '<text x="' + cx + '" y="' + (cy + 5) + '" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">' + esc(clamp(centerWord, 10)) + '</text>';
    return svg + '</svg>';
  }

  function renderNetMode() {
    const net = semanticNet(modeWord);
    if (!net) {
      return '<div class="mode-panel"><h3>🕸️ 近反义词联想网</h3><p class="panel-desc">以当前词为中心，显式近反义词 + 同根词 + 词义相似度共同织成一张语义网；点任意节点即可跳转分析。</p><div class="empty">先输入单词，或点上方词卡</div></div>';
    }
    const g = net.groups;
    const svg = netSvg(g, net.card.w);
    const labels = { syn: '近义词', ant: '反义词', root: '同根词', rel: '同义域 / 语义相近' };
    let html =
      '<div class="mode-panel"><h3>🕸️ 语义联想网</h3>' +
      '<div class="mode-wordline"><b>' + esc(net.card.w) + '</b><span class="mean">' + esc(net.card.mean) + '</span></div>' +
      '<div class="net-summary">' +
      '<div class="syn"><b>' + (g.syn.length + g.rel.length) + '</b><span>近义 / 同域</span></div>' +
      '<div class="ant"><b>' + g.ant.length + '</b><span>反义对照</span></div>' +
      '<div class="root"><b>' + g.root.length + '</b><span>同根家族</span></div></div>';
    if (svg) html += '<div class="net-svg-wrap">' + svg + '</div>';
    else html += '<div class="empty">暂无足够关联词，试试其他高频词</div>';
    for (const key of ['syn', 'ant', 'root', 'rel']) {
      if (!g[key].length) continue;
      html += '<div class="net-group ' + key + '"><h4><i></i>' + labels[key] + '（' + g[key].length + '）</h4><div class="net-list">' +
        g[key].map((x) => '<button class="net-node ' + key + '" data-net-w="' + esc(x.w) + '" type="button">' +
          esc(x.w) + (x.mean ? '<small>' + esc(shortMean(x.mean)) + '</small>' : '') + '</button>').join('') +
        '</div></div>';
    }
    html += '<div class="cal-actions"><button class="btn" data-mode-act="collect" type="button">把关联词加入词库一起记</button></div></div>';
    return html;
  }

  // ======================= 记忆法三：艾宾浩斯复习日历 =======================
  function calendarData() {
    const t = todayDays();
    const cards = Object.values(state.cards).filter((c) => c.mean);
    const byDay = new Map();
    for (const c of cards) {
      if (c.box <= 0 || !c.due || c.due < t - 30 || c.due > t + 40) continue;
      if (!byDay.has(c.due)) byDay.set(c.due, []);
      byDay.get(c.due).push(c);
    }
    const cells = [];
    for (let i = 0; i < 21; i++) {
      const d = t + i;
      cells.push({ day: d, items: byDay.get(d) || [] });
    }
    const boxes = [0, 0, 0, 0, 0, 0];
    let seen = 0, hit = 0;
    for (const c of cards) {
      boxes[Math.max(0, Math.min(5, c.box || 0))]++;
      seen += c.seen || 0;
      hit += c.hit || 0;
    }
    return {
      cells,
      boxes,
      acc: seen ? Math.round((hit / seen) * 100) : 0,
      dueToday: reviewList(200),
      total: cards.length,
      learned: learnedCount(),
    };
  }

  function curveSvg() {
    // 对比：完全不复习的遗忘曲线 vs 按记忆盒间隔 1/2/4/7/15 天复习
    const W = 320, H = 118, L = 26, B = 22;
    const x = (d) => L + (d / 30) * (W - L - 10);
    const y = (r) => H - B - r * (H - B - 12);
    const pointsNo = [], pointsYes = [];
    let lastReview = 0, strength = 2.6;
    const reviews = [1, 2, 4, 7, 15];
    for (let d = 0; d <= 30; d++) {
      if (reviews.indexOf(d) >= 0) { lastReview = d; strength += 1.4; }
      const rNo = Math.exp(-d / 2.8);
      const rYes = Math.exp(-(d - lastReview) / strength);
      pointsNo.push(x(d).toFixed(1) + ',' + y(rNo).toFixed(1));
      pointsYes.push(x(d).toFixed(1) + ',' + y(Math.min(1, rYes)).toFixed(1));
    }
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="艾宾浩斯遗忘曲线对比">';
    s += '<line x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - 8) + '" y2="' + (H - B) + '" stroke="#e8d8d0"/>';
    s += '<line x1="' + L + '" y1="12" x2="' + L + '" y2="' + (H - B) + '" stroke="#e8d8d0"/>';
    s += '<text x="4" y="18" font-size="9" fill="#9a8b84">100%</text>';
    s += '<text x="8" y="' + (H - B) + '" font-size="9" fill="#9a8b84">0</text>';
    s += '<text x="' + (W - 34) + '" y="' + (H - 5) + '" font-size="9" fill="#9a8b84">30天</text>';
    s += '<polyline fill="none" stroke="#c9c0bb" stroke-width="2" stroke-dasharray="4 3" points="' + pointsNo.join(' ') + '"/>';
    s += '<polyline fill="none" stroke="#ff5a5f" stroke-width="2.6" points="' + pointsYes.join(' ') + '"/>';
    for (const d of reviews) {
      s += '<circle cx="' + x(d).toFixed(1) + '" cy="' + y(1).toFixed(1) + '" r="3" fill="#ff5a5f"/>';
    }
    s += '<text x="34" y="22" font-size="9" fill="#ff5a5f">按记忆盒复习</text>';
    s += '<text x="188" y="54" font-size="9" fill="#9a8b84">不复习</text>';
    return s + '</svg>';
  }

  let calSelectedDay = 0;
  function renderCalendarMode() {
    const d = calendarData();
    const today = todayDays();
    if (!calSelectedDay) calSelectedDay = today;
    let html =
      '<div class="mode-panel"><h3>📈 艾宾浩斯复习日历</h3>' +
      '<p class="panel-desc">记忆盒 0–5 对应间隔 0 / 1 / 2 / 4 / 7 / 15 天。点日历格子查看当天到期的词，提前复习也计入记忆盒。</p>' +
      '<div class="cal-summary">' +
      '<div><b>' + d.dueToday.length + '</b><span>今日待复习</span></div>' +
      '<div><b>' + d.acc + '%</b><span>回忆正确率</span></div>' +
      '<div><b>' + d.learned + '</b><span>已进入记忆盒</span></div></div>' +
      '<div class="cal-head"><b>未来 21 天到期分布</b><span>点格子看词表</span></div><div class="heatmap">';
    for (const cell of d.cells) {
      const n = cell.items.length;
      const lv = n >= 8 ? 'l3' : n >= 4 ? 'l2' : n >= 1 ? 'l1' : '';
      const dt = new Date(cell.day * DAY_MS);
      const label = (dt.getUTCMonth() + 1) + '/' + dt.getUTCDate();
      html += '<button class="hm-cell ' + lv + (cell.day === today ? ' today' : '') + '" data-cal-day="' + cell.day + '" type="button">' +
        '<span>' + label + '</span><b>' + (n || '·') + '</b></button>';
    }
    html += '</div><div class="hm-legend">少 <i></i><i style="background:#ffe9e5"></i><i style="background:#ffc9bf"></i><i style="background:#ff8e84"></i> 多</div>';
    const sel = d.cells.find((c) => c.day === calSelectedDay);
    const selDate = sel ? dayStr(sel.day) : dayStr(today);
    html += '<div class="cal-detail"><b style="font-size:12.5px">' + (sel ? (sel.day === today ? '今天' : selDate) : selDate) + ' 到期 ' + ((sel && sel.items.length) || 0) + ' 词</b><div class="cal-detail-list">';
    if (sel && sel.items.length) {
      html += sel.items.slice(0, 24).map((c) =>
        '<button class="net-node root" data-net-w="' + esc(c.w) + '" type="button">' + esc(c.w) + '<small>盒' + c.box + '</small></button>'
      ).join('');
    } else {
      html += '<span style="font-size:12px;color:var(--ink3)">这一天没有到期词，可以安心休息或去「练习」提前巩固。</span>';
    }
    html += '</div></div>';
    html += '<div class="curve-wrap">' + curveSvg() + '</div>';
    html += '<div class="family-title">记忆盒分布（盒 0 为新词，盒 5 间隔 15 天）</div><div class="box-chart">';
    const maxBox = Math.max(1, ...d.boxes);
    for (let i = 0; i < 6; i++) {
      const h = Math.round((d.boxes[i] / maxBox) * 52);
      html += '<div class="box-bar"><b>' + d.boxes[i] + '</b><i style="height:' + Math.max(3, h) + 'px"></i><span>盒' + i + '</span></div>';
    }
    html += '</div><div class="cal-actions">' +
      '<button class="btn btn-primary" data-mode-act="review-now" type="button">立即复习今日 ' + d.dueToday.length + ' 词</button>' +
      '<button class="btn" data-mode-act="go-practice" type="button">去主动回忆练习</button></div></div>';
    return html;
  }

  function renderModes() {
    $('modesHeroStats').innerHTML =
      '<div><b>' + Object.keys(state.cards).length + '</b>词库卡片</div>' +
      '<div><b>' + (MEM.roots.length || 0) + '</b>常用词根</div>' +
      '<div><b>' + (MEM.pairs.length || 0) + '</b>近反义关系</div>' +
      '<div><b>🔥 ' + streakDays() + '</b>连续学习</div>';
    $('modePicker').hidden = modeName === 'cal';
    $('modeQuick').hidden = modeName === 'cal';
    document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === modeName));
    if (modeName !== 'cal' && !modeWord) {
      const candidates = state.today.words.concat(Object.keys(state.cards).reverse(), lex.slice(0, 400).map((e) => e.w));
      let pick = candidates.find((w) => {
        const m = morphParts(w);
        return m && m.parts.length >= 2 && (findCard(w) || lexMap.get(w));
      }) || candidates[0] || '';
      modeWord = pick;
      $('modeWord').value = pick;
    }
    if (modeName !== 'cal') {
      const quick = [];
      const seen = new Set();
      for (const w of state.today.words.concat(reviewList(6).map((c) => c.w), Object.keys(state.cards).reverse())) {
        if (seen.has(w)) continue;
        seen.add(w);
        quick.push(w);
        if (quick.length >= 10) break;
      }
      $('modeQuick').innerHTML = quick.map((w) =>
        '<button class="qchip' + (w === modeWord ? ' active' : '') + '" data-net-w="' + esc(w) + '" type="button">' + esc(w) + '</button>'
      ).join('');
    }
    $('modeBody').innerHTML = modeName === 'morph' ? renderMorphMode()
      : modeName === 'net' ? renderNetMode()
      : renderCalendarMode();
  }

  // ======================= 练习：四种主动回忆方式 =======================
  function quizPool() {
    const out = [];
    const seen = new Set();
    const add = (w) => {
      const c = findCard(w);
      if (c && c.mean && !seen.has(c.w)) { seen.add(c.w); out.push(c); }
    };
    for (const w of state.today.words) add(w);
    for (const c of reviewList(40)) add(c.w);
    for (const c of Object.values(state.cards).filter((x) => x.box > 0 && x.mean).reverse()) add(c.w);
    if (out.length < 6) {
      for (const e of lex) { add(e.w); if (out.length >= 12) break; }
    }
    return out;
  }
  function renderQuizStats() {
    const q = state.quiz || defaultState().quiz;
    let total = 0, correct = 0;
    for (const k of QUIZ_MODES) {
      const v = q[k] || [0, 0];
      correct += v[0];
      total += v[1];
    }
    const rate = total ? Math.round((correct / total) * 100) : 0;
    const cur = q[quizMode] || [0, 0];
    $('quizStats').innerHTML =
      '<div><b>' + total + '</b><span>累计作答</span></div>' +
      '<div><b>' + rate + '%</b><span>总正确率</span></div>' +
      '<div><b>' + (cur[1] ? Math.round((cur[0] / cur[1]) * 100) : 0) + '%</b><span>本模式正确率</span></div>';
  }
  function nextQuiz() {
    const pool = quizPool();
    if (!pool.length) {
      quizCurrent = null;
      $('quizBox').innerHTML = '<div class="empty">词库还是空的，先去「今天」学几张卡吧。</div>';
      return;
    }
    quizAnswered = false;
    const c = pool[Math.floor(Math.random() * Math.min(pool.length, 30))];
    let data = { card: c, mode: quizMode };
    if (quizMode === 'choice') {
      const wrong = [];
      for (const x of pool) {
        if (x.w !== c.w && shortMean(x.mean) !== shortMean(c.mean)) wrong.push(shortMean(x.mean));
        if (wrong.length >= 12) break;
      }
      for (const e of lex) {
        if (wrong.length >= 12) break;
        const sm = shortMean(e.mean);
        if (sm && e.w !== c.w && sm !== shortMean(c.mean) && wrong.indexOf(sm) < 0) wrong.push(sm);
      }
      const picks = [];
      while (picks.length < 3 && wrong.length) {
        picks.push(wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0]);
      }
      const opts = picks.concat([shortMean(c.mean)]).sort(() => Math.random() - 0.5);
      data.options = opts;
      data.answer = shortMean(c.mean);
    } else if (quizMode === 'cloze') {
      const ex = c.ex || '';
      const re = new RegExp('\\b' + c.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
      data.hasEx = re.test(ex);
      data.sentence = data.hasEx ? esc(ex).replace(re, '<span class="blank">____</span>') : '';
    } else if (quizMode === 'passage') {
      const art = currentArticle();
      if (!art) {
        quizMode = 'cloze';
        document.querySelectorAll('.mode-chip').forEach((b) => b.classList.toggle('active', b.dataset.mode === quizMode));
        return nextQuiz();
      }
      const idx = Math.floor(Math.random() * art.words.length);
      const word = art.words[idx] || c.w;
      const target = findCard(word) || c;
      data.card = target;
      const para = art.paras.find((p) => p.indexOf('[[' + word + '|') >= 0) || art.paras[1];
      const re = new RegExp('\\[\\[' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\|[^\\]]*\\]\\]');
      data.passage = renderParagraph(para).replace(
        new RegExp('<b class="hl" data-hl="' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '">[^<]*</b>'),
        '<span class="blank">____</span>'
      );
      if (data.passage === renderParagraph(para)) data.passage = renderParagraph(para.replace(re, '<span class="blank">____</span>'));
    }
    quizCurrent = data;
    renderQuiz();
  }
  function renderQuiz() {
    renderQuizStats();
    const d = quizCurrent;
    if (!d) return;
    const c = d.card;
    if (quizMode === 'choice') {
      $('quizBox').innerHTML =
        '<div class="quiz-kicker">释义选择 · 看词回想意思</div>' +
        '<div class="quiz-prompt">' + esc(c.w) + '</div>' +
        (c.ph ? '<div class="quiz-hint">' + esc(c.ph) + '</div>' : '') +
        '<div class="quiz-options">' + d.options.map((o, i) =>
          '<button class="quiz-opt" data-opt="' + esc(o) + '" type="button">' + (i + 1) + '. ' + esc(o) + '</button>'
        ).join('') + '</div>' + (quizAnswered ? quizFeedbackHTML() : '');
      return;
    }
    let kicker = '', prompt = '', hint = '', placeholder = '';
    if (quizMode === 'spell') {
      kicker = '拼写听写 · 看义写词';
      prompt = esc(c.mean);
      hint = (c.pos ? '词性：' + esc(c.pos) + ' · ' : '') + '首字母 ' + esc(c.w.slice(0, 1)) + ' · ' + c.w.length + ' 个字母' +
        (c.ph ? ' · ' + esc(c.ph) : '');
      placeholder = '输入英文单词';
    } else if (quizMode === 'cloze' && d.hasEx) {
      kicker = '例句挖空 · 在语境中补全';
      prompt = d.sentence;
      hint = c.exZh ? esc(c.exZh) : ('中文提示：' + esc(shortMean(c.mean)));
      placeholder = '填入空缺的单词';
    } else if (quizMode === 'passage') {
      kicker = '篇目填空 · 回到故事里找词';
      prompt = '<div class="quiz-passage"><p>' + d.passage + '</p></div>';
      hint = '中文提示：' + esc(shortMean(c.mean));
      placeholder = '填入空缺的单词';
    } else {
      kicker = '拼写听写 · 看义写词';
      prompt = esc(c.mean);
      hint = '例句暂缺，按释义和首字母拼写：' + esc(c.w.slice(0, 1));
      placeholder = '输入英文单词';
    }
    $('quizBox').innerHTML =
      '<div class="quiz-kicker">' + kicker + '</div>' +
      '<div class="quiz-prompt">' + prompt + '</div>' +
      '<div class="quiz-hint">' + hint + '</div>' +
      (quizAnswered
        ? quizFeedbackHTML()
        : '<div class="quiz-input-row"><input id="quizInput" type="text" autocomplete="off" spellcheck="false" placeholder="' + placeholder + '">' +
          '<button class="btn btn-primary" id="btnQuizSubmit" type="button">提交</button></div>');
    if (!quizAnswered) $('quizInput').focus();
  }
  function quizFeedbackHTML() {
    return (quizCurrent.feedback || '') +
      '<div class="cal-actions"><button class="btn btn-primary" id="btnQuizNext" type="button">下一题 →</button>' +
      '<button class="btn" data-quiz-act="speak" type="button">🔊 听发音</button></div>';
  }
  function answerQuiz(value) {
    if (!quizCurrent || quizAnswered) return;
    const c = quizCurrent.card;
    const ok = quizMode === 'choice'
      ? String(value) === quizCurrent.answer
      : normWord(value) === c.w;
    quizAnswered = true;
    const q = state.quiz || defaultState().quiz;
    if (!q[quizMode]) q[quizMode] = [0, 0];
    q[quizMode][1]++;
    if (ok) q[quizMode][0]++;
    grade(c.w, ok ? 3 : 0);
    markStudyDay();
    const answerText = quizMode === 'choice' ? quizCurrent.answer : c.w;
    quizCurrent.feedback = '<div class="quiz-feedback ' + (ok ? 'ok' : 'no') + '">' +
      (ok ? '✅ 答对了！' : '❌ 再记一下：') +
      '<b>' + esc(c.w) + '</b> ' + esc(c.mean || '') +
      (c.homo ? ' · 谐音「' + esc(c.homo) + '」' : '') + '</div>';
    save();
    renderQuiz();
  }

  // ======================= 篇目串联 =======================
  function articleItems(words) {
    const items = [];
    for (const w of words) {
      const c = findCard(w);
      if (!c || !c.mean) continue;
      items.push({ w: c.w, mean: shortMean(c.mean) });
      if (items.length >= 6) break;
    }
    return items;
  }

  function buildArticle(theme, items) {
    const tpl = ARTICLES[theme] || ARTICLES[0];
    const paras = [tpl.open];
    for (let i = 0; i < items.length; i++) {
      const line = tpl.lines[i % 5];
      paras.push(line.replace(/%W%/g, '[[' + items[i].w + '|' + items[i].mean + ']]'));
    }
    paras.push(tpl.end);
    return { title: tpl.title, name: tpl.name, paras, words: items.map((i) => i.w) };
  }

  function todayArticleWords() {
    let words = state.today.words.slice();
    if (words.length < 3) {
      for (const c of reviewList(10)) {
        if (words.length >= 4) break;
        if (words.indexOf(c.w) < 0) words.push(c.w);
      }
    }
    // 配额用完或词池见底时，用词库里现成的卡兜底，保证串记页永远有内容
    if (words.length < 2) {
      for (const c of Object.values(state.cards)) {
        if (words.length >= 4) break;
        if (c.mean && words.indexOf(c.w) < 0) words.push(c.w);
      }
    }
    return words;
  }

  function currentArticle() {
    const items = articleItems(todayArticleWords());
    if (items.length < 2) return null;
    let theme = state.articleTheme;
    if (theme < 0 || theme >= ARTICLES.length) {
      theme = hashStr(dayStr(todayDays()) + items[0].w) % ARTICLES.length;
      state.articleTheme = theme;
    }
    return buildArticle(theme, items);
  }

  // ======================= 在线释义（服务端代理，绕开跨域） =======================
  function mergeOnline(c, r) {
    if (!r || !r.ok) return false;
    let changed = false;
    if (!c.mean && r.mean) { c.mean = r.mean; changed = true; }
    if (!c.ph && r.ph) { c.ph = r.ph; changed = true; }
    if (!c.pos && r.pos) { c.pos = r.pos; changed = true; }
    if (!c.ex && r.ex) { c.ex = r.ex; c.exZh = r.exZh || c.exZh; changed = true; }
    // 有道给的是真人例句，自动卡和自建卡都可以覆盖模板例句
    if (r.source === 'youdao' && c.src !== 1) {
      if (r.ph) c.ph = r.ph;
      if (r.ex) { c.ex = r.ex; if (r.exZh) c.exZh = r.exZh; }
      changed = true;
    }
    if (changed && c.mean) fillAuto(c);
    return changed;
  }

  // 静态版：仅从本地打包词表查词，不发起任何网络请求
  async function lookupWord(word) {
    const q = String(word || '').trim().toLowerCase();
    const e = lexMap.get(q);
    if (!e) return { ok: false, word: q, reason: 'no-entry' };
    return { ok: true, word: q, ph: e.ph, pos: e.pos, mean: e.mean, ex: '', exZh: '', source: 'lexicon' };
  }

  function queueEnrich(word) {
    // 本地词表在 upsertCard 时已填充，无需联网补全
  }

  async function pumpEnrich() {
    if (enrichBusy || !enrichQueue.length) return;
    enrichBusy = true;
    while (enrichQueue.length) {
      const w = enrichQueue.shift();
      const c = findCard(w);
      if (!c) continue;
      try {
        const r = await lookupWord(w);
        if (r && r.ok) {
          const changed = mergeOnline(c, r);
          c.net = 1;
          save();
          if (changed && currentView === 'today' && !document.querySelector('.wcard.known,.wcard.fuzzy')) {
            renderToday();
          }
          if (currentSheetWord === w) openSheet(w);
        }
      } catch (e) {
        /* 网络失败不打扰用户，下次进页面再试 */
      }
      await new Promise((r) => setTimeout(r, 220));
    }
    enrichBusy = false;
  }

  // ======================= 渲染：通用卡片 =======================
  function badgeOf(c) {
    if (c.src === 1) return '<span class="w-badge">精选</span>';
    if (c.src === 2) return '<span class="w-badge mine">自建</span>';
    return '<span class="w-badge">新词</span>';
  }

  function highlightWord(text, word) {
    const safe = esc(text);
    const w = esc(word);
    if (!w) return safe;
    const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'i');
    return safe.replace(re, '<b class="hl">$1</b>');
  }

  function cardHTML(c, opts) {
    opts = opts || {};
    const blocks = [];
    if (c.homo || c.hook) {
      blocks.push(
        '<div class="w-block"><div class="lbl">谐音联想</div><div class="txt">' +
        (c.homo ? '「' + esc(c.homo) + '」' : '') +
        (c.hook ? '<br>' + esc(c.hook) : '') +
        '</div></div>'
      );
    }
    if (c.story) {
      blocks.push(
        '<div class="w-block"><div class="lbl">故事记忆 · ' + esc(GENRES[c.tpl % GENRES.length] || '联想') + '</div><div class="txt">' +
        highlightWord(c.story, c.w) + '</div></div>'
      );
    }
    const ex = c.ex
      ? '<div class="w-ex"><div class="en">' + highlightWord(c.ex, c.w) + '</div>' +
        (c.exZh ? '<div class="zh">' + esc(c.exZh) + '</div>' : '') + '</div>'
      : '';
    const boxChip = c.box > 0 ? '<span class="w-badge">盒 ' + c.box + '</span>' : '';
    return (
      '<article class="wcard" data-w="' + esc(c.w) + '">' +
      '<div class="w-top"><div><div class="w-word">' + esc(c.w) + '</div>' +
      (c.ph ? '<div class="w-ph">' + esc(c.ph) + '</div>' : '') +
      '</div><div style="display:flex;gap:6px;flex:none">' + (opts.review ? '<span class="w-badge rev">复习</span>' : badgeOf(c)) + boxChip + '</div></div>' +
      '<div class="w-mean">' + (c.pos ? '<span class="pos">' + esc(c.pos) + '</span>' : '') + esc(c.mean || '释义获取中…') + '</div>' +
      blocks.join('') + ex +
      '<div class="w-actions">' +
      '<button class="btn mini" data-act="speak" type="button">🔊</button>' +
      '<button class="btn mini" data-act="story" type="button">换故事</button>' +
      '<button class="btn ok" data-act="grade" data-q="3" type="button">认识</button>' +
      '<button class="btn mid" data-act="grade" data-q="1" type="button">模糊</button>' +
      '<button class="btn no" data-act="grade" data-q="0" type="button">忘了</button>' +
      '</div></article>'
    );
  }

  function skeleton(n) {
    let s = '';
    for (let i = 0; i < n; i++) s += '<div class="empty">正在加载今日单词…</div>';
    return s;
  }

  // ======================= 渲染：今天 =======================
  function renderToday() {
    const plan = state.plan;
    const learned = learnedCount();
    $('examTag').textContent = EXAMS[plan.exam] || '自定义';
    $('planSub').textContent = '目标 ' + plan.target + ' 词 · 截止 ' + plan.deadline;
    $('mLearned').textContent = learned;
    $('mTarget').textContent = plan.target;
    $('mQuota').textContent = quotaForToday();
    $('mLeft').textContent = daysLeft();
    $('mDue').textContent = reviewList(100000).length;
    const pct = Math.max(0, Math.min(100, Math.round((learned / Math.max(1, plan.target)) * 100)));
    $('planRing').style.setProperty('--p', pct);
    $('ringVal').textContent = pct + '%';
    $('streakChip').textContent = '🔥 ' + streakDays() + ' 天';

    const newWords = state.today.words.map(findCard).filter(Boolean);
    $('newCount').textContent = newWords.length;
    const list = $('newList');
    if (!lex.length && !newWords.length) {
      list.innerHTML = '<div class="empty">考试词表加载失败，刷新页面重试；已保存的卡片仍可在词库里看。</div>';
    } else if (!newWords.length) {
      list.innerHTML = '<div class="empty">今天的推送已完成，去串记页读读故事吧。</div>';
    } else {
      list.innerHTML = newWords.map((c) => cardHTML(c)).join('');
      newWords.slice(0, 8).forEach((c) => { if (!c.net) queueEnrich(c.w); });
    }

    const reviews = reviewList(40);
    $('dueCount').textContent = reviews.length;
    $('reviewHead').hidden = reviews.length === 0;
    $('reviewList').innerHTML = reviews.map((c) => cardHTML(c, { review: true })).join('');
  }

  // ======================= 渲染：串记 =======================
  function renderParagraph(text) {
    // 文本里的 [[word|mean]] 是目标词标记，转成可点的高亮
    let html = '';
    const re = /\[\[([^\]|]+)\|([^\]]*)\]\]/g;
    let last = 0;
    let m;
    while ((m = re.exec(text))) {
      html += esc(text.slice(last, m.index));
      html += '<b class="hl" data-hl="' + esc(m[1]) + '">' + esc(m[1]) + '</b>';
      last = m.index + m[0].length;
    }
    html += esc(text.slice(last));
    return html;
  }

  function renderArticle() {
    const wrap = $('articleWrap');
    const art = currentArticle();
    if (!art) {
      wrap.innerHTML = '<div class="empty">今天还没有足够的词来编故事：先在「今天」里学几张卡，或把目标词量调大一点。</div>';
      return;
    }
    const paras = art.paras.map((p) => '<p>' + renderParagraph(p) + '</p>').join('');
    wrap.innerHTML =
      '<div class="article-paper" id="articlePaper">' +
      '<h3>' + esc(art.title) + '</h3>' +
      '<div class="meta">' + esc(art.name) + ' · 今日 ' + art.words.length + ' 个词</div>' +
      paras +
      '</div>';
  }

  // ======================= 渲染：词库 =======================
  function bankCards(query) {
    const q = String(query || '').trim().toLowerCase();
    const all = Object.values(state.cards).reverse();
    if (!q) return all;
    return all.filter((c) => {
      const hay = (c.w + ' ' + c.mean + ' ' + c.homo + ' ' + c.story + ' ' + c.ex + ' ' + (c.exZh || '')).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function renderBank() {
    const list = bankCards($('bankSearch').value).slice(0, 300);
    $('bankTotal').textContent = Object.keys(state.cards).length;
    $('bankEmpty').hidden = list.length !== 0;
    $('bankList').innerHTML = list
      .map((c) => {
        const box = c.box > 0 ? '<span class="bi-box">盒' + c.box + '</span>' : '';
        return '<button class="bank-item" data-w="' + esc(c.w) + '" type="button">' +
          '<span class="bi-w">' + esc(c.w) + '</span>' +
          '<span class="bi-m">' + esc(c.mean || '待联网获取') + '</span>' + box + '</button>';
      })
      .join('');
  }

  // ======================= 渲染：我的 =======================
  function renderMe() {
    $('sBank').textContent = Object.keys(state.cards).length;
    $('sLearned').textContent = learnedCount();
    $('sDue').textContent = reviewList(100000).length;
    $('sPool').textContent = Math.max(0, lex.length - Object.keys(state.cards).length);
  }

  function populatePlanForm() {
    $('fExam').value = state.plan.exam;
    $('fTarget').value = state.plan.target;
    $('fDaily').value = state.plan.dailyNew;
    $('fDeadline').value = state.plan.deadline;
  }

  function renderAll() {
    renderToday();
    renderArticle();
    renderBank();
    renderMe();
  }

  // ======================= 卡片详情 =======================
  function openSheet(word) {
    const c = findCard(word);
    if (!c) return;
    currentSheetWord = c.w;
    const rows = [];
    rows.push('<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px">' +
      '<div style="min-width:0"><div class="w-word" style="font-size:26px">' + esc(c.w) + '</div>' +
      (c.ph ? '<div class="w-ph">' + esc(c.ph) + '</div>' : '') + '</div>' +
      '<button class="btn mini" data-act="close" type="button">关闭</button></div>');
    rows.push('<div class="w-mean" style="margin-top:8px">' + (c.pos ? '<span class="pos">' + esc(c.pos) + '</span>' : '') + esc(c.mean || '释义获取中…') + '</div>');
    if (c.homo) rows.push('<div class="w-block"><div class="lbl">谐音</div><div class="txt">「' + esc(c.homo) + '」</div></div>');
    if (c.hook) rows.push('<div class="w-block"><div class="lbl">联想钩子</div><div class="txt">' + esc(c.hook) + '</div></div>');
    if (c.story) rows.push('<div class="w-block"><div class="lbl">故事记忆 · ' + esc(GENRES[c.tpl % GENRES.length] || '联想') + '</div><div class="txt">' + highlightWord(c.story, c.w) + '</div></div>');
    if (c.ex) rows.push('<div class="w-ex"><div class="en">' + highlightWord(c.ex, c.w) + '</div>' + (c.exZh ? '<div class="zh">' + esc(c.exZh) + '</div>' : '') + '</div>');
    rows.push('<div class="w-actions" style="margin-top:14px">' +
      '<button class="btn" data-act="speak" data-sheet="1" type="button">🔊 朗读</button>' +
      '<button class="btn" data-act="edit" type="button">改一改</button>' +
      (c.src === 1 ? '' : '<button class="btn" data-act="del" type="button">删除</button>') +
      '</div>' +
      '<div class="sheet-tools">' +
      '<button class="btn" data-act="mode-morph" type="button">🧬 构词拆解</button>' +
      '<button class="btn" data-act="mode-net" type="button">🕸️ 语义联想网</button>' +
      '</div>');
    $('sheetBody').innerHTML = rows.join('');
    $('sheetMask').hidden = false;
    if (!c.net) queueEnrich(c.w);
  }

  function closeSheet() {
    $('sheetMask').hidden = true;
    currentSheetWord = '';
  }

  // ======================= 语音 =======================
  function speak(text, lang) {
    if (!('speechSynthesis' in window)) {
      toast('这个浏览器不支持朗读');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text || '').slice(0, 400));
      u.lang = lang || 'en-US';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch (e) {
      toast('朗读失败');
    }
  }

  // ======================= 交互绑定 =======================
  function switchView(name) {
    currentView = name;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'article') renderArticle();
    if (name === 'bank') renderBank();
    if (name === 'me') { populatePlanForm(); renderMe(); }
    if (name === 'modes') renderModes();
    if (name === 'practice') { renderQuizStats(); if (!quizCurrent) nextQuiz(); else renderQuiz(); }
  }
  function openMode(word, mode) {
    modeWord = normWord(word);
    if (mode) modeName = mode;
    $('modeWord').value = modeWord;
    closeSheet();
    switchView('modes');
  }

  function bindListEvents(container) {
    container.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button');
      if (!btn) return;
      const cardEl = btn.closest('[data-w]');
      const word = cardEl ? cardEl.dataset.w : '';
      const act = btn.dataset.act;
      if (act === 'speak') {
        speak(word);
        return;
      }
      if (act === 'story') {
        const c = findCard(word);
        if (!c) return;
        c.tpl = (c.tpl + 1) % GENRES.length;
        c.story = genreStory(c.tpl, c.w, shortMean(c.mean));
        save();
        renderToday();
        renderBank();
        toast('换成「' + GENRES[c.tpl] + '」题材');
        return;
      }
      if (act === 'grade') {
        ev.stopPropagation();
        grade(word, Number(btn.dataset.q || 0));
        return;
      }
    });
  }

  function bindEvents() {
    document.querySelectorAll('.tab').forEach((t) => {
      t.addEventListener('click', () => switchView(t.dataset.view));
    });
    $('btnEditPlan').addEventListener('click', () => switchView('me'));
    $('btnPlanShort').addEventListener('click', () => switchView('me'));

    bindListEvents($('newList'));
    bindListEvents($('reviewList'));

    // 词库列表：点开卡片
    $('bankList').addEventListener('click', (ev) => {
      const item = ev.target.closest('.bank-item');
      if (item) openSheet(item.dataset.w);
    });
    $('bankSearch').addEventListener('input', renderBank);
    $('btnRandom').addEventListener('click', () => {
      const all = Object.values(state.cards);
      if (!all.length) { toast('词库还是空的'); return; }
      openSheet(all[Math.floor(Math.random() * all.length)].w);
    });

    // 串记：高亮词可点
    $('articleWrap').addEventListener('click', (ev) => {
      const hl = ev.target.closest('[data-hl]');
      if (hl) openSheet(hl.dataset.hl);
    });
    $('btnNewArticle').addEventListener('click', () => {
      state.articleTheme = (Math.max(0, state.articleTheme) + 1) % ARTICLES.length;
      save();
      renderArticle();
      toast('换了个题材：' + ARTICLES[state.articleTheme].name);
    });
    $('btnReadArticle').addEventListener('click', () => {
      const art = currentArticle();
      if (!art) { toast('还没有可读的篇目'); return; }
      const plain = art.paras.join(' ').replace(/\[\[([^\]|]+)\|[^\]]*\]\]/g, '$1');
      speak(art.title + '。' + plain, 'zh-CN');
    });
    $('btnCopyArticle').addEventListener('click', async () => {
      const art = currentArticle();
      if (!art) { toast('还没有可复制的篇目'); return; }
      const plain = art.title + '\n\n' + art.paras.map((p) => p.replace(/\[\[([^\]|]+)\|[^\]]*\]\]/g, '$1')).join('\n\n');
      try {
        await navigator.clipboard.writeText(plain);
        toast('已复制，去发朋友圈吧');
      } catch (e) {
        toast('复制失败，长按文本手动选择');
      }
    });

    // 计划表单
    $('planForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const exam = $('fExam').value;
      const target = Math.max(20, Math.min(5000, Number($('fTarget').value) || 800));
      const daily = Math.max(5, Math.min(100, Number($('fDaily').value) || 20));
      const deadline = $('fDeadline').value || dayStr(todayDays() + 30);
      const changedExam = exam !== state.plan.exam;
      state.plan = { exam, target, dailyNew: daily, deadline };
      if (parseDay(deadline) <= todayDays()) state.plan.deadline = dayStr(todayDays() + 7);
      await ensureLexicon(exam);
      ensureToday(true);
      save();
      renderAll();
      toast('计划已更新：每天 ' + quotaForToday() + ' 个新词');
      if (changedExam) switchView('today');
    });

    // 自制卡片：联网补全
    $('btnFetch').addEventListener('click', async () => {
      const w = $('cWord').value.trim().toLowerCase();
      if (!w) { cardMsg('先填一个单词', true); return; }
      if (w !== lastFetchWord) {
        // 换词了，先清掉上一个词带过来的字段，避免张冠李戴
        ['cPos', 'cPh', 'cMean', 'cEx', 'cExZh'].forEach((id) => { $(id).value = ''; });
      }
      lastFetchWord = w;
      const btn = $('btnFetch');
      btn.disabled = true;
      btn.textContent = '获取中…';
      try {
        const r = await lookupWord(w);
        if (r && r.ok) {
          if (!$('cPos').value) $('cPos').value = r.pos || '';
          if (!$('cPh').value) $('cPh').value = r.ph || '';
          if (!$('cMean').value) $('cMean').value = r.mean || '';
          if (!$('cEx').value) $('cEx').value = r.ex || '';
          if (!$('cExZh').value) $('cExZh').value = r.exZh || '';
          cardMsg('已从 ' + (r.source === 'youdao' ? '有道词典' : r.source === 'dictionaryapi' ? 'dictionaryapi.dev' : r.source === 'mymemory' ? '在线翻译' : '内置词表') + ' 取到释义');
        } else {
          cardMsg('没查到这个词，检查拼写，或手动填写释义', true);
        }
      } catch (e) {
        cardMsg('联网失败，可手动填写释义后再保存', true);
      } finally {
        btn.disabled = false;
        btn.textContent = '联网补全';
      }
    });

    $('cardForm').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const w = $('cWord').value.trim().toLowerCase();
      if (!w) { cardMsg('单词不能为空', true); return; }
      const c = upsertCard(w);
      c.src = 2;
      const setIf = (k, id) => {
        const v = $(id).value.trim();
        if (v) c[k] = v;
      };
      setIf('pos', 'cPos');
      setIf('mean', 'cMean');
      setIf('ph', 'cPh');
      setIf('homo', 'cHomo');
      setIf('hook', 'cHook');
      setIf('story', 'cStory');
      setIf('ex', 'cEx');
      setIf('exZh', 'cExZh');
      if (!c.mean) { cardMsg('释义为空，先点「联网补全」或手动填写', true); return; }
      c.net = 1;
      fillAuto(c);
      save();
      cardMsg('已保存到词库');
      renderAll();
      switchView('bank');
      openSheet(w);
    });
    $('bulkForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const text = $('bulkText').value;
      if (!text.trim()) { bulkMsg('先粘贴一些单词或一段英文', true); return; }
      const btn = ev.target.querySelector('button');
      btn.disabled = true;
      btn.textContent = '导入中…';
      try {
        const tokens = extractWords(text);
        if (!tokens.length) { bulkMsg('没识别到有效单词', true); return; }
        const fresh = tokens.filter((w) => !state.cards[w]);
        let fromLocal = 0;
        const unknown = [];
        for (const w of fresh) {
          if (lexMap.has(w)) {
            const c = upsertCard(w);
            c.src = 2;
            fillAuto(c);
            fromLocal++;
          } else {
            unknown.push(w);
          }
        }
        let fromNet = 0;
        if (unknown.length) {
          const all = allLexiconMap();
          for (const w of unknown.slice(0, 20)) {
            const r = all.get(w);
            if (!r) continue;
            const c = upsertCard(w);
            c.src = 2;
            c.ph = c.ph || r[1] || '';
            c.pos = c.pos || r[2] || '';
            c.mean = c.mean || r[3] || '';
            fillAuto(c);
            fromNet++;
          }
        }
        save();
        renderAll();
        bulkMsg('导入 ' + (fromLocal + fromNet) + ' 个词（当前词表 ' + fromLocal + '，扩展词库 ' + fromNet + '），已存在 ' + (tokens.length - fresh.length) + ' 个');
        $('bulkText').value = '';
        switchView('bank');
      } catch (e) {
        bulkMsg('导入失败：' + (e && e.message ? e.message : '网络异常'), true);
      } finally {
        btn.disabled = false;
        btn.textContent = '抽取并导入';
      }
    });

    $('btnReset').addEventListener('click', () => {
      if (!window.confirm('清空所有学习进度？自建卡片会一并删除，精选卡保留。')) return;
      const keepCurated = {};
      for (const [k, c] of Object.entries(state.cards)) {
        if (c.src === 1) {
          c.box = 0; c.seen = 0; c.hit = 0; c.due = 0;
          keepCurated[k] = c;
        }
      }
      state.cards = keepCurated;
      state.today = { day: 0, words: [], theme: 0 };
      state.articleTheme = -1;
      save();
      ensureToday(true);
      renderAll();
      toast('已清空，今天会重新推送');
    });

    // 记忆法实验室
    $('btnOpenModes').addEventListener('click', () => switchView('modes'));
    $('modeSwitch').addEventListener('click', (ev) => {
      const btn = ev.target.closest('.mode-btn');
      if (!btn) return;
      modeName = btn.dataset.mode;
      renderModes();
    });
    const runModeWord = () => {
      const w = normWord($('modeWord').value);
      if (!w) { toast('先输入一个单词'); return; }
      modeWord = w;
      $('modeWord').value = w;
      if (modeName === 'cal') { modeName = 'morph'; }
      renderModes();
    };
    $('btnModeGo').addEventListener('click', runModeWord);
    $('modeWord').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') runModeWord(); });
    const bindModeBody = (container) => {
      container.addEventListener('click', (ev) => {
        const btn = ev.target.closest('button');
        if (!btn) return;
        const w = btn.dataset.netW;
        if (w) { modeWord = normWord(w); $('modeWord').value = modeWord; renderModes(); return; }
        const day = btn.dataset.calDay;
        if (day) { calSelectedDay = Number(day); renderModes(); return; }
        const act = btn.dataset.modeAct;
        if (act === 'speak') speak(modeWord);
        else if (act === 'open') openSheet(modeWord);
        else if (act === 'review-now') switchView('today');
        else if (act === 'go-practice') switchView('practice');
        else if (act === 'collect') {
          const net = semanticNet(modeWord);
          if (!net) return;
          let added = 0;
          for (const key of ['syn', 'ant', 'root', 'rel']) {
            for (const item of net.groups[key].slice(0, 4)) {
              if (findCard(item.w)) continue;
              const c = upsertCard(item.w);
              c.src = 2;
              c.net = 1;
              fillAuto(c);
              added++;
            }
          }
          save();
          renderAll();
          toast(added ? '已加入 ' + added + ' 个关联词到词库' : '关联词都已在词库里了');
        }
      });
    };
    bindModeBody($('modeQuick'));
    bindModeBody($('modeBody'));

    // 练习模式
    $('modeRow').addEventListener('click', (ev) => {
      const btn = ev.target.closest('.mode-chip');
      if (!btn) return;
      quizMode = btn.dataset.mode;
      quizCurrent = null;
      document.querySelectorAll('.mode-chip').forEach((b) => b.classList.toggle('active', b.dataset.mode === quizMode));
      nextQuiz();
    });
    $('quizBox').addEventListener('click', (ev) => {
      const btn = ev.target.closest('button');
      if (!btn) return;
      if (btn.id === 'btnQuizNext') { nextQuiz(); return; }
      if (btn.id === 'btnQuizSubmit') {
        const inp = $('quizInput');
        if (inp) answerQuiz(inp.value);
        return;
      }
      if (btn.dataset.quizAct === 'speak' && quizCurrent) { speak(quizCurrent.card.w); return; }
      if (btn.dataset.opt && quizCurrent && !quizAnswered) answerQuiz(btn.dataset.opt);
    });
    $('quizBox').addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && ev.target && ev.target.id === 'quizInput') {
        answerQuiz(ev.target.value);
      }
    });
    $('btnFillArticle').addEventListener('click', () => {
      quizMode = 'passage';
      quizCurrent = null;
      document.querySelectorAll('.mode-chip').forEach((b) => b.classList.toggle('active', b.dataset.mode === quizMode));
      switchView('practice');
    });

    // 详情面板事件
    $('sheetMask').addEventListener('click', (ev) => {
      if (ev.target === $('sheetMask')) { closeSheet(); return; }
      const btn = ev.target.closest('button');
      if (!btn) return;
      const act = btn.dataset.act;
      const c = findCard(currentSheetWord);
      if (!c) return;
      if (act === 'close') { closeSheet(); return; }
      if (act === 'mode-morph' || act === 'mode-net') {
        openMode(c.w, act === 'mode-morph' ? 'morph' : 'net');
        return;
      }
      if (act === 'speak') speak(c.w);
      if (act === 'del') {
        if (c.src === 1) { toast('精选卡不能删'); return; }
        delete state.cards[c.w];
        state.today.words = state.today.words.filter((w) => w !== c.w);
        save();
        closeSheet();
        renderAll();
        toast('已删除');
      }
      if (act === 'edit') {
        $('cWord').value = c.w;
        $('cPos').value = c.pos || '';
        $('cPh').value = c.ph || '';
        $('cMean').value = c.mean || '';
        $('cHomo').value = c.homo || '';
        $('cHook').value = c.hook || '';
        $('cStory').value = c.story || '';
        $('cEx').value = c.ex || '';
        $('cExZh').value = c.exZh || '';
        closeSheet();
        switchView('me');
        cardMsg('已载入「' + c.w + '」，改完点保存');
      }
    });
  }

  function cardMsg(msg, isErr) {
    const el = $('cardMsg');
    el.textContent = msg;
    el.classList.toggle('err', !!isErr);
  }
  function bulkMsg(msg, isErr) {
    const el = $('bulkMsg');
    el.textContent = msg;
    el.classList.toggle('err', !!isErr);
  }

  const STOPWORDS = new Set(('the a an and or but of to in on at for with from by is are was were be been being this that these those it its as if then than so not no you your my me we they he she his her their our i do does did have has had will would can could should may might must about into over under out up down off after before again more most very just also there here what which who whom whose when where why how all any both each few other some such only own same too s t don now').split(' '));

  function extractWords(text) {
    const all = String(text || '').toLowerCase().match(/[a-z][a-z'-]{1,24}/g) || [];
    const seen = new Set();
    const out = [];
    for (const raw of all) {
      const w = raw.replace(/^[-']+|[-']+$/g, '');
      if (w.length < 3) continue;
      if (STOPWORDS.has(w)) continue;
      if (seen.has(w)) continue;
      seen.add(w);
      out.push(w);
      if (out.length >= 40) break;
    }
    return out;
  }

  // ======================= 启动 =======================
  async function init() {
    loadState();
    seedCurated();
    bindEvents();
    populatePlanForm();
    await ensureLexicon(state.plan.exam);
    ensureToday();
    markStudyDay();
    renderAll();
    renderModes();
    nextQuiz();
    pumpEnrich();
  }

  // 静态版：精选卡片与记忆素材直接来自同目录 data.js，无需网络请求
  let CURATED = (window.__BW_DATA__ && window.__BW_DATA__.curated) || [];
  if (window.__BW_DATA__ && window.__BW_DATA__.memory) MEM = window.__BW_DATA__.memory;
  const bootPromise = Promise.resolve();

  bootPromise.then(init);
  window.addEventListener('beforeunload', () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  });
})();
