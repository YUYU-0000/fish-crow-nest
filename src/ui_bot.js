// 本地 Discord 机器人管理主页，频道权限页，主动追问页和缓存消耗页。
(() => {
  const desk = window.desk;
  const ui = Nest.ui;
  const $ = (id) => document.getElementById(id);

  const bBot = $('bBot');
  const bot = $('bot');
  const botCh = $('botCh');
  const botPro = $('botPro');
  const botUse = $('botUse');

  const botHead = $('botHead'), bToggle = $('bToggle'), botGrid = $('botGrid');
  const bPrev = $('bPrev'), bNext = $('bNext'), bRefresh = $('bRefresh');
  const botChList = $('botChList'), bcPrev = $('bcPrev'), bcNext = $('bcNext'), bcDef = $('bcDef'), bcBack = $('bcBack');
  const bpNext = $('bpNext'), bpTogPro = $('bpTogPro'), bpTogFu = $('bpTogFu'), bpList = $('bpList');
  const bpPrev = $('bpPrev'), bpNextPg = $('bpNextPg'), bpRefresh = $('bpRefresh'), bpBack = $('bpBack');
  const buSummary = $('buSummary'), buAvg = $('buAvg'), buList = $('buList');
  const buPrev = $('buPrev'), buNext = $('buNext'), buRefresh = $('buRefresh'), buBack = $('buBack');

  const MOD_PER_PAGE = 4;
  const CH_PER_PAGE = 4;
  const BP_PER_PAGE = 3;
  const BU_PER_PAGE = 3;

  let lastBot = null;
  let modPage = 0;
  let chPage = 0;
  let bpPage = 0;
  let buPage = 0;
  let botBusyRestart = false;
  let botBusyToggle = false;
  let botToggleAction = '';

  ui.registerGroup(bBot, [bot, botCh, botPro, botUse]);
  ui.bindLeaveClear(botGrid);
  ui.bindLeaveClear(bpList);
  ui.bindLeaveClear(buList);

  function fmtClock(iso) {
    const ms = iso ? Date.parse(iso) : NaN;
    if (!Number.isFinite(ms)) return '';
    const d = new Date(ms);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const dayStart = (dt) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    const diffDays = Math.round((dayStart(d) - dayStart(now)) / 86400000);
    if (diffDays === 0) return `${hh}:${mm}`;
    if (diffDays === 1) return `明天 ${hh}:${mm}`;
    if (diffDays === -1) return `昨天 ${hh}:${mm}`;
    return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
  }

  function fmtTokens(n) {
    const v = Math.max(0, Number(n) || 0);
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}m`;
    if (v >= 10000) return `${(v / 1000).toFixed(0)}k`;
    if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
    return String(Math.round(v));
  }

  function usageHitClass(hitPct, isNewWindow) {
    if (isNewWindow && hitPct < 20) return '';
    if (hitPct >= 60) return 'gold';
    if (hitPct >= 20) return 'sky';
    return 'alert';
  }

  function modeBadgeInfo(ch) {
    if (ch.mode === 'reply') return { label: '对话', cls: 'on' };
    if (ch.mode === 'mention') return { label: '仅@', cls: 'sky' };
    if (ch.mode === 'story') return { label: '故事', cls: 'on' };
    if (ch.mode === 'meme') return { label: '收图', cls: 'on' };
    return { label: '不响', cls: 'dim' };
  }

  function nextModeFor(ch) {
    if (ch.special === 'story' || ch.special === 'meme') {
      return ch.mode === 'ignore' ? ch.special : 'ignore';
    }
    if (ch.mode === 'reply') return 'mention';
    if (ch.mode === 'mention') return 'ignore';
    return 'reply';
  }

  // 统一算主动与追问的当前排期，供主页卡片，主动页顶栏和提示文案共用。
  function describeSchedule(st) {
    const c = (st && st.counts) || { reply: 0, mention: 0, ignore: 0 };
    const configured = !!(st && st.configured);
    const sc = st && st.schedule;
    const chFallback = `对话 ${c.reply}  仅@ ${c.mention}  不响 ${c.ignore}`;
    if (!st || !st.running || !sc) {
      return {
        tileText: chFallback,
        tileSubCls: '',
        tileAlert: false,
        headText: configured ? '机器人停着' : '未绑定目录',
        headCls: 'dim',
      };
    }

    const now = Date.now();
    const fuOn = sc.followupEnabled !== false;
    const proOn = sc.proactiveEnabled !== false;
    const evMs = sc.lastEventAt ? Date.parse(sc.lastEventAt) : NaN;
    const fuMs = sc.followupFireAt ? Date.parse(sc.followupFireAt) : NaN;
    const prMs = sc.proactiveNextAt ? Date.parse(sc.proactiveNextAt) : NaN;
    const lastErr =
      (fuOn && sc.lastEventKind === 'followup-error') ||
      (proOn && sc.lastEventKind === 'proactive-error');
    const recentErr = lastErr && Number.isFinite(evMs) && now - evMs < 30 * 60000;

    if (fuOn && sc.activeCheck === 'followup') {
      return { tileText: '正在检查追问', tileSubCls: 'sky', tileAlert: false, headText: '正在检查追问', headCls: 'sky' };
    }
    if (proOn && sc.activeCheck === 'proactive') {
      return { tileText: '正在主动检查', tileSubCls: 'sky', tileAlert: false, headText: '正在主动检查', headCls: 'sky' };
    }

    const fuActive = fuOn && Number.isFinite(fuMs) && fuMs > now - 15000;
    const pauseUntilActive =
      (sc.pauseMode === 'until-time' || sc.pauseMode === 'until-reset') &&
      sc.pausedUntil &&
      Date.parse(sc.pausedUntil) > now;
    const prActive = proOn && Number.isFinite(prMs) && prMs > now - 15000;

    let headText = '';
    let headCls = 'dim';
    if (fuActive) {
      const tag = sc.followupSource === 'manual' ? '自主追问' : '短追问';
      headText = `${fmtClock(sc.followupFireAt)} ${tag}`;
      headCls = recentErr ? 'alert' : 'gold';
    } else if (!proOn && !fuOn) {
      headText = '主动和追问都关着';
    } else if (!proOn) {
      headText = '主动已关  追问开着';
    } else if (sc.pauseMode === 'until-reply') {
      headText = '暂停  等回复后再排';
      headCls = 'sky';
    } else if (pauseUntilActive) {
      headText = `暂停至 ${fmtClock(sc.pausedUntil)}`;
      headCls = 'sky';
    } else if (prActive) {
      headText = `${fmtClock(sc.proactiveNextAt)} 主动检查`;
      headCls = recentErr ? 'alert' : 'gold';
    } else if (sc.proactiveSent >= 2) {
      headText = `已主动 ${sc.proactiveSent} 次等回复`;
    } else {
      headText = fuOn ? '等待对话后预约' : '追问已关  主动开着';
    }

    if (recentErr) {
      const prefix = sc.lastEventKind === 'followup-error' ? '追问出错' : '主动出错';
      return {
        tileText: sc.lastEventDetail ? `${prefix} ${sc.lastEventDetail}` : prefix,
        tileSubCls: 'alert',
        tileAlert: true,
        headText,
        headCls,
      };
    }
    if (fuActive) {
      const tag = sc.followupSource === 'manual' ? '自主追问' : '下次追问';
      return { tileText: `${tag} ${fmtClock(sc.followupFireAt)}`, tileSubCls: 'sky', tileAlert: false, headText, headCls };
    }
    if (!proOn && !fuOn) return { tileText: '主动和追问已关', tileSubCls: '', tileAlert: false, headText, headCls };
    if (!proOn) return { tileText: '主动已关 仅开追问', tileSubCls: '', tileAlert: false, headText, headCls };
    if (sc.pauseMode === 'until-reply') return { tileText: '主动暂停 等回复', tileSubCls: '', tileAlert: false, headText, headCls };
    if (pauseUntilActive) return { tileText: `暂停至 ${fmtClock(sc.pausedUntil)}`, tileSubCls: '', tileAlert: false, headText, headCls };
    if (prActive) {
      const recentSkip =
        (sc.lastEventKind === 'proactive-skip' || sc.lastEventKind === 'followup-skip') &&
        Number.isFinite(evMs) &&
        now - evMs < 10 * 60000;
      return {
        tileText: recentSkip
          ? `刚跳过 下次 ${fmtClock(sc.proactiveNextAt)}`
          : `下次主动 ${fmtClock(sc.proactiveNextAt)}`,
        tileSubCls: 'sky',
        tileAlert: false,
        headText,
        headCls,
      };
    }
    if (sc.proactiveSent >= 2) return { tileText: `已主动 ${sc.proactiveSent} 次 等回复`, tileSubCls: '', tileAlert: false, headText, headCls };
    return { tileText: fuOn ? '等待对话后预约' : '追问已关 仅开主动', tileSubCls: '', tileAlert: false, headText, headCls };
  }

  function botBoxTip(st) {
    if (!st || !st.configured) return '还没选本机机器人目录，点下面选好就能用。';
    const c = st.counts || { reply: 0, mention: 0, ignore: 0 };
    const chSummary = `频道对话 ${c.reply} 个，仅@ ${c.mention} 个，不响 ${c.ignore} 个。`;
    const sc = st.schedule;
    if (!st.running || !sc) return `机器人停着，${chSummary}`;

    const now = Date.now();
    const proOn = sc.proactiveEnabled !== false;
    const fuOn = sc.followupEnabled !== false;
    const fuMs = sc.followupFireAt ? Date.parse(sc.followupFireAt) : NaN;
    if (fuOn && Number.isFinite(fuMs) && fuMs > now - 15000) {
      const kind = sc.followupSource === 'manual' ? '自主追发' : '聊天短追问';
      const where = sc.followupChannel ? `#${sc.followupChannel} ` : '';
      return `排着 ${where}${kind}，到点看要不要开口，已追 ${sc.followupSent} 次。${chSummary}`;
    }
    const prMs = sc.proactiveNextAt ? Date.parse(sc.proactiveNextAt) : NaN;
    if (proOn && Number.isFinite(prMs) && prMs > now - 15000) {
      return `排着主动检查，到点看要不要找你，已主动未回 ${sc.proactiveSent} 次。${chSummary}`;
    }
    if (!proOn && !fuOn) return `主动和追问现在都关着，${chSummary}`;
    if (!proOn) return `主动关着，追问开着，${chSummary}`;
    if (!fuOn) return `追问关着，主动开着，${chSummary}`;
    if (sc.pauseMode) return `主动先收着，等你回话再恢复，${chSummary}`;
    return `聊完新一句就会自己排下次时间，${chSummary}`;
  }

  function botProNextTip(st) {
    const sc = st && st.schedule;
    if (!st || !st.configured) return '还没选机器人目录，选好才能开关主动和追问。';
    const proOn = !sc || sc.proactiveEnabled !== false;
    const fuOn = !sc || sc.followupEnabled !== false;
    return `主动现在${proOn ? '开着' : '关着'}，追问${fuOn ? '开着' : '关着'}，点右边两个键分开管。`;
  }

  function botUsageHeadTip(st) {
    const u = st && st.usage;
    if (!u || (!u.windowTurns && !u.overallTurns)) {
      return '还没记到用量，在 Discord 聊一句就会记下来。';
    }
    const winPart = u.windowTurns
      ? `本窗 ${u.windowTurns} 轮均命中 ${u.avgHitPct}%，累计 ${fmtTokens(u.windowTotal)}，`
      : '';
    return `${winPart}全部历史 ${u.overallTurns} 轮总均命中 ${u.overallAvgHitPct}%，总输入 ${fmtTokens(u.overallInput)}，总命中 ${fmtTokens(u.overallCacheRead)}，总耗 ${fmtTokens(u.overallTotal)}。`;
  }

  ui.registerTips({
    botBox: () => botBoxTip(lastBot),
    bToggle: () => (lastBot && lastBot.running
      ? '先把机器人停下来，不占后台也不再回消息。'
      : '在后台把机器人拉起来，等几秒就上线。'),
    bPrev: '上一页。',
    bNext: '下一页。',
    bRefresh: '马上重查一遍状态。',
    bpNext: () => botProNextTip(lastBot),
    bpTogPro: () => (lastBot && lastBot.schedule && lastBot.schedule.proactiveEnabled === false
      ? '久没聊主动找你现在关着，点一下打开，不影响短追问。'
      : '亮着时久没聊我会主动找你，点一下关掉，跟 Discord 里 /主动 同步。'),
    bpTogFu: () => (lastBot && lastBot.schedule && lastBot.schedule.followupEnabled === false
      ? '聊一半没声时的短追问现在关着，点一下打开，不影响主动找你。'
      : '亮着时你聊一半没声了我会隔会儿追一句，点一下关掉。'),
    bpPrev: '上一页。',
    bpNextPg: '下一页。',
    bpRefresh: '马上刷一遍记录。',
    bpBack: '回机器人主页。',
    buHeadRow: () => botUsageHeadTip(lastBot),
    buPrev: '上一页。',
    buNext: '下一页。',
    buRefresh: '马上刷一遍消耗。',
    buBack: '回机器人主页。',
    bcPrev: '上一页。',
    bcNext: '下一页。',
    bcDef: () => (lastBot && lastBot.defaultMode === 'mention'
      ? '新频道默认只 @ 才回，点这换默认。'
      : lastBot && lastBot.defaultMode === 'reply'
        ? '新频道默认直接回，点这换默认。'
        : '新频道默认先不响，点这换默认。'),
    bcBack: '回机器人主页。',
  });

  function formatProactiveEvent(ev) {
    const tag = ev.kind.startsWith('followup-') ? '追问' : '主动';
    if (ev.kind.endsWith('-sent')) return { text: `${tag} 已发消息`, cls: 'gold' };
    if (ev.kind.endsWith('-skip')) return { text: `${tag} 正常跳过，没打扰`, cls: 'sky' };
    const reason = ev.detail ? `，${ev.detail}` : '';
    return { text: `${tag} 出错${reason}`, cls: 'alert' };
  }

  function applyBotResult(r, fallbackMsg = '') {
    if (!r) return;
    if (!r.ok && (r.msg || fallbackMsg)) ui.showNote(`${r.msg || fallbackMsg}，点这里关掉。`);
    if (r.state) renderBotState(r.state);
  }

  function renderBotChannels() {
    const all = (lastBot && lastBot.channels) || [];
    const paged = ui.paginate(all, chPage, CH_PER_PAGE, bcPrev, bcNext);
    chPage = paged.page;
    if (!all.length) {
      botChList.replaceChildren(
        Object.assign(document.createElement('div'), {
          className: 'logRow empty',
          textContent: lastBot && lastBot.configured ? '还没读到频道，先启动机器人一次' : '先点路径选好本地机器人目录',
        }),
      );
    } else {
      botChList.replaceChildren(...paged.slice.map((ch) => {
        const row = document.createElement('div');
        row.className = 'chRow';
        const name = document.createElement('span');
        name.className = 'chName';
        name.textContent = `#${ch.name}`;
        const btn = document.createElement('button');
        const info = modeBadgeInfo(ch);
        btn.className = `chMode ${info.cls}`;
        btn.textContent = info.label;
        btn.onclick = async () => {
          const nextMode = nextModeFor(ch);
          if (desk && desk.botSetChannel) {
            applyBotResult(await desk.botSetChannel(ch.id, ch.name, nextMode), '切换没成功');
          } else {
            ch.mode = nextMode;
            renderBotState(lastBot);
          }
        };
        row.append(name, btn);
        return row;
      }));
    }
    const defMode = (lastBot && lastBot.defaultMode) || 'ignore';
    bcDef.textContent = defMode === 'mention' ? '新频@' : defMode === 'reply' ? '新频回' : '新频静';
    bcDef.classList.toggle('on', defMode !== 'ignore');
    ui.refreshTip();
  }

  function renderBotProactive() {
    const st = lastBot;
    const sc = st && st.schedule;
    const configured = !!(st && st.configured);
    const proOn = !sc || sc.proactiveEnabled !== false;
    const fuOn = !sc || sc.followupEnabled !== false;

    bpTogPro.disabled = !configured;
    bpTogFu.disabled = !configured;
    bpTogPro.classList.toggle('on', configured && proOn);
    bpTogFu.classList.toggle('on', configured && fuOn);

    const sched = describeSchedule(st);
    bpNext.textContent = sched.headText;
    bpNext.className = `cfgVal ${sched.headCls}`;

    const hist = sc && Array.isArray(sc.history) ? [...sc.history].reverse() : [];
    const paged = ui.paginate(hist, bpPage, BP_PER_PAGE, bpPrev, bpNextPg);
    bpPage = paged.page;
    if (!hist.length) {
      bpList.replaceChildren(
        Object.assign(document.createElement('div'), {
          className: 'logRow empty',
          textContent: '还没到点触发过，触发后会记这里',
        }),
      );
    } else {
      ui.clearTipIfNotHovered(bpList);
      bpList.replaceChildren(...paged.slice.map((ev) => {
        const row = document.createElement('div');
        row.className = 'bpRow';
        const tm = document.createElement('span');
        tm.className = 'bpTime';
        const clock = fmtClock(ev.at) || '--:--';
        tm.textContent = clock;
        const info = formatProactiveEvent(ev);
        const desc = document.createElement('span');
        desc.className = `bpDesc ${info.cls}`;
        desc.textContent = info.text;
        const where = ev.channelName ? ` #${ev.channelName}` : '';
        ui.bindHoverTip(row, `${clock}${where}，${info.text}。`);
        row.append(tm, desc);
        return row;
      }));
    }
    ui.refreshTip();
  }

  function renderBotUsage() {
    const u = lastBot && lastBot.usage;
    if (!u || (!u.windowTurns && !u.overallTurns)) {
      buSummary.textContent = '等待新对话记录';
      ui.setTag(buAvg, '--', 'dim');
    } else {
      buSummary.textContent = u.windowTurns
        ? `本窗${u.avgHitPct}%  总均${u.overallAvgHitPct}%`
        : `总均${u.overallAvgHitPct}%  共${u.overallTurns}轮`;
      const cls = usageHitClass(u.overallAvgHitPct, u.overallTurns <= 1);
      ui.setTag(buAvg, `耗${fmtTokens(u.windowTurns ? u.windowTotal : u.overallTotal)}`, cls || 'dim');
    }

    const hist = u && Array.isArray(u.history) ? [...u.history].reverse() : [];
    const paged = ui.paginate(hist, buPage, BU_PER_PAGE, buPrev, buNext);
    buPage = paged.page;
    if (!hist.length) {
      buList.replaceChildren(
        Object.assign(document.createElement('div'), {
          className: 'logRow empty',
          textContent: '在 Discord 聊一句后，这里会记下每轮缓存命中和 token 消耗',
        }),
      );
    } else {
      ui.clearTipIfNotHovered(buList);
      buList.replaceChildren(...paged.slice.map((ev) => {
        const row = document.createElement('div');
        row.className = 'bpRow';
        const tm = document.createElement('span');
        tm.className = 'bpTime';
        tm.textContent = fmtClock(ev.at) || '--:--';
        const desc = document.createElement('span');
        const cls = usageHitClass(ev.hitPct, ev.isNewWindow);
        desc.className = 'bpDesc' + (cls ? ` ${cls}` : '');
        const hitText = ev.isNewWindow && ev.hitPct < 20 ? '首轮建缓存' : `命中${ev.hitPct}%`;
        desc.textContent = `${ev.kind} ${hitText}  耗${fmtTokens(ev.totalTokens)}`;
        const thinkPart = ev.thinkingTokens > 0 ? `，思考 ${fmtTokens(ev.thinkingTokens)}` : '';
        ui.bindHoverTip(row, `${ev.kind}${ev.channelName ? ` #${ev.channelName}` : ''}，输入 ${fmtTokens(ev.inputTokens)}，命中 ${fmtTokens(ev.cacheReadTokens)}，输出 ${fmtTokens(ev.outputTokens)}${thinkPart}，总耗 ${fmtTokens(ev.totalTokens)}。`);
        row.append(tm, desc);
        return row;
      }));
    }
    ui.refreshTip();
  }

  async function doBotRestart() {
    if (!desk || !desk.botRestart || botBusyRestart || botBusyToggle) return;
    botBusyRestart = true;
    if (lastBot) renderBotState(lastBot); else renderBotGrid();
    try {
      applyBotResult(await desk.botRestart());
    } finally {
      botBusyRestart = false;
      if (lastBot) renderBotState(lastBot); else renderBotGrid();
    }
  }

  async function doBotPickDir() {
    if (!desk || !desk.botPickDir) return;
    const r = await desk.botPickDir();
    if (!r || r.canceled) return;
    applyBotResult(r);
  }

  function fetchBotState() {
    if (desk && desk.getBotState) desk.getBotState().then(renderBotState).catch(() => {});
  }

  function openBotSub(panelEl, resetAndRender) {
    ui.showPanel(panelEl);
    resetAndRender();
    fetchBotState();
  }

  // 功能卡片按四格一页排开，单页奇数项自动拉满两列。
  function buildBotModules(st) {
    const cfg = !!(st && st.configured);
    const c = (st && st.counts) || { reply: 0, mention: 0, ignore: 0 };
    const sched = describeSchedule(st);
    const u = st && st.usage;
    const lt = u && u.lastTurn;
    const hitCls = lt ? usageHitClass(lt.hitPct, lt.isNewWindow) : '';
    const useSub = !cfg
      ? '先选目录'
      : lt
        ? (lt.isNewWindow && lt.hitPct < 20
            ? `首轮  总均${u.overallAvgHitPct}%`
            : `上轮${lt.hitPct}% 总均${u.overallAvgHitPct}%`)
        : (u && u.overallTurns ? `总均${u.overallAvgHitPct}%` : '等待新对话');

    const list = [
      {
        icon: 'botCh',
        title: '频道权限',
        sub: cfg ? `对话${c.reply} 仅@${c.mention}` : '先选目录',
        titleCls: '',
        subCls: '',
        disabled: !cfg,
        tip: '管每个文字频道回不回话，点一下切，改完立刻生效。',
        click: () => openBotSub(botCh, () => { chPage = 0; renderBotChannels(); }),
      },
      {
        icon: 'botPro',
        title: '主动追问',
        sub: cfg ? sched.tileText : '先选目录',
        titleCls: sched.tileAlert ? 'alert' : cfg ? 'gold' : '',
        subCls: sched.tileAlert ? 'alert' : '',
        disabled: !cfg,
        tip: '分开开关主动找你和聊一半追问，也能看下次时间和记录。',
        click: () => openBotSub(botPro, () => { bpPage = 0; renderBotProactive(); }),
      },
      {
        icon: 'botUse',
        title: '缓存消耗',
        sub: useSub,
        titleCls: hitCls === 'alert' ? 'alert' : lt ? 'gold' : '',
        subCls: hitCls === 'alert' ? 'alert' : '',
        disabled: !cfg,
        tip: '看每轮缓存命中和 token 消耗，掉缓存会变红提醒。',
        click: () => openBotSub(botUse, () => { buPage = 0; renderBotUsage(); }),
      },
      {
        icon: 'botRestart',
        title: botBusyRestart ? '正在重启' : '重启服务',
        sub: botBusyRestart ? '稍等几秒上线' : '不丢聊天缓存',
        titleCls: '',
        subCls: '',
        disabled: !cfg || botBusyRestart || botBusyToggle,
        tip: '关了再拉起来，不重开聊天窗也不丢缓存。',
        click: doBotRestart,
      },
    ];
    if (!cfg) {
      list.unshift({
        icon: 'nSetup',
        title: '选择目录',
        sub: '自动未找到，点此选档',
        titleCls: 'gold',
        subCls: '',
        disabled: false,
        tip: '没自动找到机器人文件夹，点这手动选一下。',
        click: doBotPickDir,
      });
    }
    return list;
  }

  function renderBotGrid() {
    const all = buildBotModules(lastBot);
    const paged = ui.paginate(all, modPage, MOD_PER_PAGE, bPrev, bNext);
    modPage = paged.page;
    const oddLast = paged.slice.length % 2 === 1;
    ui.clearTipIfNotHovered(botGrid);
    botGrid.replaceChildren(...paged.slice.map((m, idx) => {
      const btn = document.createElement('button');
      btn.className = 'botTile' + (m.icon ? ' hasIcon' : '') + (oddLast && idx === paged.slice.length - 1 ? ' wide' : '');
      btn.disabled = !!m.disabled;
      const t = document.createElement('span');
      const s = document.createElement('span');
      ui.setTile(t, s, m);
      if (m.icon) {
        const cv = document.createElement('canvas');
        cv.className = 'btIcon';
        cv.width = 9;
        cv.height = 9;
        ui.drawTileIcon(cv, m.icon);
        const textWrap = document.createElement('span');
        textWrap.className = 'btText';
        textWrap.append(t, s);
        btn.append(cv, textWrap);
      } else {
        btn.append(t, s);
      }
      btn.onclick = () => { ui.clearCustomTip(); m.click(); };
      ui.bindHoverTip(btn, m.tip);
      return btn;
    }));
    ui.refreshTip();
  }

  function renderBotState(st) {
    if (!st) return;
    lastBot = st;
    if (!st.configured) {
      botHead.className = 'botStatus drift';
      botHead.textContent = '未绑定机器人';
      bToggle.textContent = '启动';
      bToggle.classList.remove('on', 'warn');
      bToggle.disabled = true;
    } else {
      botHead.className = 'botStatus' + (st.running ? '' : ' drift');
      botHead.textContent = st.running
        ? (st.botTag ? `运行中  ${st.botTag}` : '机器人运行中')
        : '机器人已停止';
      bToggle.disabled = botBusyToggle || botBusyRestart;
      bToggle.textContent = botBusyToggle
        ? botToggleAction
        : botBusyRestart
          ? '重启'
          : (st.running ? '停止' : '启动');
      bToggle.classList.toggle('warn', !botBusyToggle && !botBusyRestart && !!st.running);
      bToggle.classList.toggle('on', !botBusyToggle && !botBusyRestart && !st.running);
    }
    renderBotGrid();
    if (!botCh.hidden) renderBotChannels();
    if (!botPro.hidden) renderBotProactive();
    if (!botUse.hidden) renderBotUsage();
    ui.refreshTip();
  }

  function backToBotHome() {
    ui.showPanel(bot);
    renderBotGrid();
  }

  function refreshBot(fallbackRender) {
    if (desk && desk.botRefresh) desk.botRefresh().then(renderBotState).catch(() => {});
    else fallbackRender();
  }

  bBot.onclick = () => {
    if (!ui.toggleHome(bot, [botCh, botPro, botUse])) return;
    renderBotGrid();
    if (desk && desk.botRefresh) desk.botRefresh().then(renderBotState).catch(() => {});
  };
  bPrev.onclick = () => { modPage--; renderBotGrid(); };
  bNext.onclick = () => { modPage++; renderBotGrid(); };
  bRefresh.onclick = () => refreshBot(renderBotGrid);

  bcBack.onclick = backToBotHome;
  bpBack.onclick = backToBotHome;
  buBack.onclick = backToBotHome;
  bcPrev.onclick = () => { chPage--; renderBotChannels(); };
  bcNext.onclick = () => { chPage++; renderBotChannels(); };
  bpPrev.onclick = () => { bpPage--; renderBotProactive(); };
  bpNextPg.onclick = () => { bpPage++; renderBotProactive(); };
  buPrev.onclick = () => { buPage--; renderBotUsage(); };
  buNext.onclick = () => { buPage++; renderBotUsage(); };
  bpRefresh.onclick = () => refreshBot(renderBotProactive);
  buRefresh.onclick = () => refreshBot(renderBotUsage);

  bToggle.onclick = async () => {
    if (!desk || bToggle.disabled || botBusyToggle || botBusyRestart) return;
    const stopping = !!(lastBot && lastBot.running);
    botBusyToggle = true;
    botToggleAction = stopping ? '停着' : '起着';
    if (lastBot) renderBotState(lastBot);
    try {
      applyBotResult(stopping ? await desk.botStop() : await desk.botStart());
    } finally {
      botBusyToggle = false;
      botToggleAction = '';
      if (lastBot) renderBotState(lastBot);
    }
  };

  bcDef.onclick = async () => {
    if (!lastBot) return;
    const cur = lastBot.defaultMode || 'ignore';
    const next = cur === 'ignore' ? 'mention' : cur === 'mention' ? 'reply' : 'ignore';
    if (desk && desk.botSetDefault) applyBotResult(await desk.botSetDefault(next));
    else { lastBot.defaultMode = next; renderBotState(lastBot); }
  };

  bpTogPro.onclick = async () => {
    if (!lastBot || !lastBot.configured) return;
    const cur = !lastBot.schedule || lastBot.schedule.proactiveEnabled !== false;
    if (desk && desk.botSetSchedule) applyBotResult(await desk.botSetSchedule({ proactiveEnabled: !cur }));
    else if (lastBot.schedule) { lastBot.schedule.proactiveEnabled = !cur; renderBotState(lastBot); }
  };

  bpTogFu.onclick = async () => {
    if (!lastBot || !lastBot.configured) return;
    const cur = !lastBot.schedule || lastBot.schedule.followupEnabled !== false;
    if (desk && desk.botSetSchedule) applyBotResult(await desk.botSetSchedule({ followupEnabled: !cur }));
    else if (lastBot.schedule) { lastBot.schedule.followupEnabled = !cur; renderBotState(lastBot); }
  };

  if (desk) {
    if (desk.onBotState) desk.onBotState(renderBotState);
    fetchBotState();
  } else {
    renderBotState({
      configured: true,
      running: true,
      botTag: 'demo#0001',
      defaultMode: 'ignore',
      channels: [
        { id: '1', name: 'chat', special: '', mode: 'reply' },
        { id: '2', name: 'notes', special: '', mode: 'mention' },
        { id: '3', name: 'quiet', special: '', mode: 'ignore' },
      ],
      counts: { reply: 1, mention: 1, ignore: 1, special: 0 },
      schedule: { proactiveEnabled: true, followupEnabled: true, history: [] },
    });
  }
})();
