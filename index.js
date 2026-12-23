// THE COMPANY Companion — 리썰 컴퍼니 봇 'THE COMPANY' 전용 보조 확장
// 1) 직전 상태창(⟦STATUS …⟧)을 읽어 '확정 수치'로 매 턴 다시 짚어 준다 → 숫자 꼬임 방지
// 2) 매 생성마다 진짜 난수로 판정 주사위(d20·d100)를 굴려 넣는다 → 공정한 판정
// 3) 화면 오른쪽 아래 📡 버튼으로 레이더 패널(할당량·크루·인벤토리·주사위)을 연다
// 4) 입력창 위에 행동 버튼 바를 띄운다(퀵리플라이 없이, 누르면 바로 답)
// 6) 경로 화면의 위성 줄을 누르면 바로 그 위성으로 출발
// 5) 카드 속 정규식이 아직 허용 안 됐으면, 한 줄 상태창(⟦…⟧)을 확장이 대신 카드 모양으로 그려 준다

(() => {
  // 글꼴은 화면이 뜬 뒤 따로 받는다. CSS @import로 넣으면 다 받을 때까지 실리태번 로딩이 멈춘다.
  if (!document.getElementById('lolo-font-galmuri')) {
      const font = document.createElement('link');
      font.id = 'lolo-font-galmuri';
      font.rel = 'stylesheet';
      font.href = 'https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css';
      document.head.appendChild(font);
  }
  const MODULE = 'the_company_companion';
  const BOT_NAME = 'THE COMPANY';
  const DEFAULTS = { enabled: true, inject: true, dice: true, panel: true, bar: true, draw: true, qrInit: false };
  const CREW = [
    { n: '레이', e: 'Ray', c: '#5cff9d' },
    { n: '사일러스', e: 'Silas', c: '#b8c4cc' },
    { n: '핀', e: 'Finn', c: '#ffc94a' },
    { n: '노아', e: 'Noah', c: '#a9c7ff' },
  ];

  const ctx = () => SillyTavern.getContext();
  const settings = () => {
    const all = ctx().extensionSettings;
    all[MODULE] = Object.assign({}, DEFAULTS, all[MODULE] || {});
    return all[MODULE];
  };

  const F = '([^|⟧]*?)';
  const S = '\\s*\\|\\s*';
  const crewPart = CREW.map(c => `(?:${c.n}|${c.e}) (\\S+) ([^|⟧]*?) ♥([^|⟧]*?)`).join(S);
  const STATUS_RE = new RegExp(
    `⟦STATUS Q(\\d+) D-(\\d+) ${F}${S}${F}${S}${F}${S}📍${F}${S}◈${F}${S}📋${F}${S}` +
    `(?:할당량|Quota) ([^|⟧/]*?)/([^|⟧]*?) \\(([^)]*)%\\)${S}(?:함선|Ship) ₡${F}${S}(?:크레딧|Credits) ${F}${S}HP ${F}${S}${F}${S}(?:공포|Fear) ${F}${S}⚖${F}lb${S}` +
    `🎒${F}${S}⚙${F}${S}${crewPart}${S}⚠${F}${S}☠${F}⟧`);

  let state = null;      // 마지막으로 읽은 상태
  let rawLine = '';      // 마지막 상태창 원문
  let lastDice = null;   // { d20, d100 }

  function isEn() {
    const c = ctx(); const ch = c.characters?.[c.characterId];
    const tags = ch?.data?.tags || ch?.tags || [];
    return (Array.isArray(tags) && tags.includes('English')) || /-en$/.test(ch?.data?.character_version || '');
  }

  function isActive() {
    const c = ctx();
    return settings().enabled && typeof c.name2 === 'string' && c.name2.trim().toUpperCase() === BOT_NAME;
  }

  function parse(line) {
    const m = line.match(STATUS_RE);
    if (!m) return null;
    const crew = CREW.map((c, i) => ({ name: isEn() ? c.e : c.n, color: c.c, hp: m[20 + i * 3], loc: (m[21 + i * 3] || '').replace(/^@\d\s*/, ''), aff: m[22 + i * 3] }));
    return {
      q: m[1], d: m[2], time: m[3], moon: m[4], weather: m[5], loc: (m[6] || '').replace(/^@\d\s*/, ''), clue: m[7], mission: m[8],
      sold: m[9], goal: m[10], pct: m[11], scrap: m[12], credits: m[13],
      hp: m[14], stamina: m[15], fear: m[16], weight: m[17],
      inv: m[18].split(',').map(s => s.trim()), util: m[19], crew, warn: m[32], death: m[33],
    };
  }

  function readLatest() {
    state = null; rawLine = '';
    const chat = ctx().chat || [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const msg = chat[i];
      if (!msg || msg.is_user || typeof msg.mes !== 'string') continue;
      const hit = msg.mes.match(/⟦STATUS [^⟧]*⟧/g);
      if (!hit) continue;
      const line = hit[hit.length - 1];
      const parsed = parse(line);
      if (parsed) { state = parsed; rawLine = line; break; }
    }
  }

  function roll() {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    lastDice = { d20: (a[0] % 20) + 1, d100: (a[1] % 100) + 1 };
  }

  function buildPrompt() {
    const s = settings();
    const parts = [];
    if (s.inject && rawLine) {
      parts.push((isEn() ? '[Locked state · from the last status line] Write the new status line by adding or subtracting only what actually changed this turn. Never change numbers without a reason.\n' : '[확정 상태 · 직전 상태창 기준] 아래 값에서 이번 턴에 실제로 일어난 변화만 더하고 빼서 새 상태창을 쓸 것. 근거 없이 숫자를 바꾸지 말 것.\n') + rawLine);
    }
    if (s.dice && lastDice) {
      if (isEn()) parts.push(`[Judgment dice this turn] d20=${lastDice.d20}, d100=${lastDice.d100}. Use these for risky action outcomes, random events, Company tasks and revival checks (d20: 1–5 bad, 6–14 success at a cost, 15–20 good). Never show dice values in the narration.`);
      else parts.push(`[이번 턴 판정 주사위] d20=${lastDice.d20}, d100=${lastDice.d100}. 위험한 행동의 성패, 랜덤 이벤트·회사 의뢰 발생, 부활 판정이 필요하면 이 값을 따른다(d20: 1~5 나쁨, 6~14 대가 있는 성공, 15~20 좋음). 주사위 값은 서술에 드러내지 않는다.`);
    }
    return parts.join('\n\n');
  }

  function applyPrompt() {
    const c = ctx();
    const text = isActive() ? buildPrompt() : '';
    // position 1 = 채팅 안, depth 1, scan=false, role 0 = system
    c.setExtensionPrompt(MODULE, text, 1, 1, false, 0);
  }

  // ───── 패널 ─────
  let raf = 0, sweep = 0;
  const $ = (sel) => document.querySelector(sel);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function ensurePanel() {
    if ($('#tc-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'tc-fab'; fab.type = 'button'; fab.title = 'THE COMPANY 레이더'; fab.textContent = '📡';
    const panel = document.createElement('div');
    panel.id = 'tc-panel'; panel.hidden = true;
    panel.innerHTML = `
      <div class="tc-head"><b>◉ THE COMPANY</b><button type="button" id="tc-close" aria-label="닫기">✕</button></div>
      <canvas id="tc-radar" width="240" height="240"></canvas>
      <div id="tc-body"></div>
      <div class="tc-dice"><span id="tc-dice-text">🎲 —</span><button type="button" id="tc-reroll">다시 굴리기</button></div>`;
    document.body.append(fab, panel);
    fab.addEventListener('click', () => { panel.hidden = !panel.hidden; if (!panel.hidden) { render(); loop(); } else cancelAnimationFrame(raf); });
    panel.querySelector('#tc-close').addEventListener('click', () => { panel.hidden = true; cancelAnimationFrame(raf); });
    panel.querySelector('#tc-reroll').addEventListener('click', () => { roll(); applyPrompt(); render(); });
  }

  function hash(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  function dotPos(c) {
    const loc = String(c.loc);
    if (/터미널|함선|창가|옷장|화물칸|궤도|terminal|ship|window|closet|cargo|orbit/i.test(loc)) return { r: 0.12, a: hash(c.name) % 360 };
    const h = hash(loc + c.name);
    return { r: 0.35 + (h % 55) / 100, a: (h >> 8) % 360 };
  }

  function draw() {
    const cv = $('#tc-radar'); if (!cv) return;
    const g = cv.getContext('2d'); const W = cv.width, R = W / 2 - 6;
    g.clearRect(0, 0, W, W);
    g.fillStyle = '#06140b'; g.beginPath(); g.arc(W / 2, W / 2, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1f6b40'; g.lineWidth = 1;
    for (const f of [1, 0.66, 0.33]) { g.beginPath(); g.arc(W / 2, W / 2, R * f, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(6, W / 2); g.lineTo(W - 6, W / 2); g.moveTo(W / 2, 6); g.lineTo(W / 2, W - 6); g.stroke();
    const grd = g.createConicGradient ? g.createConicGradient(sweep, W / 2, W / 2) : null;
    if (grd) {
      grd.addColorStop(0, 'rgba(92,255,157,.35)'); grd.addColorStop(0.12, 'rgba(92,255,157,0)'); grd.addColorStop(1, 'rgba(92,255,157,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(W / 2, W / 2, R, 0, Math.PI * 2); g.fill();
    }
    g.font = 'bold 11px sans-serif';
    if (state) {
      for (const c of state.crew) {
        if (String(c.hp).includes('☠')) continue;
        const p = dotPos(c); const x = W / 2 + Math.cos(p.a * Math.PI / 180) * R * p.r; const y = W / 2 + Math.sin(p.a * Math.PI / 180) * R * p.r;
        g.fillStyle = c.color; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); g.fillText(c.name, x + 7, y + 4);
      }
      if (state.warn && !/없음|^none|nothing unusual/i.test(state.warn)) {
        const h = hash(state.warn); const a = (h % 360) * Math.PI / 180; const x = W / 2 + Math.cos(a) * R * 0.8, y = W / 2 + Math.sin(a) * R * 0.8;
        g.globalAlpha = 0.5 + 0.5 * Math.sin(Date.now() / 220); g.fillStyle = '#ff4b3a'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      }
    }
    g.fillStyle = '#5cff9d'; g.beginPath(); g.arc(W / 2, W / 2, 4, 0, Math.PI * 2); g.fill();
  }

  function loop() {
    cancelAnimationFrame(raf);
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => { sweep += 0.03; draw(); if (!$('#tc-panel')?.hidden && !reduce) raf = requestAnimationFrame(tick); };
    tick();
  }

  function render() {
    const body = $('#tc-body'); if (!body) return;
    $('#tc-dice-text').textContent = lastDice ? `🎲 d20 ${lastDice.d20} · d100 ${lastDice.d100}` : '🎲 —';
    if (!state) { body.innerHTML = `<p class="tc-dim">${isEn() ? 'No status line yet.' : '아직 상태창이 없어요.'}</p>`; return; }
    const s = state; const pct = Math.max(0, Math.min(100, parseInt(s.pct, 10) || 0));
    body.innerHTML = `
      <div class="tc-row tc-dim">Q${esc(s.q)} · D-${esc(s.d)} · ${esc(s.time)}</div>
      <div class="tc-row">${esc(s.moon)} · ${esc(s.weather)}</div>
      <div class="tc-row"><span>${isEn() ? 'Quota' : '할당량'} <b class="tc-o">${esc(s.sold)}</b>/${esc(s.goal)}</span><span class="tc-dim">₡${esc(s.credits)}</span></div>
      <div class="tc-bar"><i style="width:${pct}%"></i></div>
      <div class="tc-row"><span>${isEn() ? 'Me' : '나'} HP ${esc(s.hp)}</span><span class="tc-dim">${isEn() ? 'Fear' : '공포'} ${esc(s.fear)} · ⚖${esc(s.weight)}lb</span></div>
      <div class="tc-inv">${s.inv.map(x => `<span>${esc(x)}</span>`).join('')}<span class="tc-u">⚙ ${esc(s.util)}</span></div>
      ${s.crew.map(c => `<div class="tc-row tc-crew"><span><b style="color:${c.color}">${esc(c.name)}</b> <span class="tc-dim">${esc(c.loc)}</span></span><span>${String(c.hp).includes('☠') ? '☠' : 'HP ' + esc(c.hp)} · <span class="tc-h">♥${esc(c.aff)}</span></span></div>`).join('')}
      <div class="tc-row tc-dim">◈ ${isEn() ? 'Clues' : '단서'} ${esc(s.clue)} · 📋 ${esc(s.mission)}</div>
      <div class="tc-warn">⚠ ${esc(s.warn)}</div>`;
  }

  function showPanel(on) {
    const fab = $('#tc-fab'), panel = $('#tc-panel');
    if (fab) fab.hidden = !on;
    if (panel && !on) { panel.hidden = true; cancelAnimationFrame(raf); }
  }



  // ───── 정규식 대신 그리기 ─────
  function toRegex(str) {
    const m = String(str).match(/(\/?)(.+)\1([a-z]*)/i);
    try { return m ? new RegExp(m[2], m[3]) : new RegExp(str); } catch { return null; }
  }
  function scopedAllowed(ch) {
    const list = ctx().extensionSettings?.character_allowed_regex;
    return Array.isArray(list) && ch?.avatar && list.includes(ch.avatar);
  }
  function drawFallback() {
    const c = ctx();
    if (!isActive() || !settings().draw) return;
    const ch = c.characters?.[c.characterId];
    // 정규식이 제대로 돌았다면 화면에 ⟦…⟧가 남지 않으므로, 남아 있을 때만 대신 그린다
    const scripts = (ch?.data?.extensions?.regex_scripts || []).filter(r => !r.promptOnly);
    if (!scripts.length) return;
    document.querySelectorAll('#chat .mes .mes_text').forEach(el => {
      const raw = el.innerHTML;
      if (!raw.includes('⟦') && !(raw.includes('『') && !raw.includes('tc-radio'))) return;
      if (el.dataset.tcDrawn === el.innerHTML.length + '') return;
      let html = el.innerHTML;
      for (const r of scripts) {
        const re = toRegex(r.findRegex); if (!re) continue;
        if (/무전|Radio/.test(r.scriptName) && html.includes('tc-radio')) continue;
        html = html.replace(re, r.replaceString.replace(/\{\{user\}\}/g, c.name1 || '나'));
      }
      if (html !== el.innerHTML) { el.innerHTML = html; el.dataset.tcDrawn = html.length + ''; }
    });
  }

  // ───── 번역 켜도 상태창 유지 ─────
  // 번역 확장은 화면에 번역문(display_text)을 띄우는데, 그때 ⟦…⟧ 줄도 번역돼서 정규식이 못 알아본다.
  // 원문(msg.mes)의 ⟦…⟧ 줄을 카드 정규식으로 그려서 번역문 위아래에 다시 붙인다.
  function restoreTranslated() {
    const c = ctx();
    if (!isActive()) return;
    const ch = c.characters?.[c.characterId];
    const scripts = (ch?.data?.extensions?.regex_scripts || []).filter(r => !r.promptOnly && !/무전|Radio/.test(r.scriptName));
    if (!scripts.length) return;
    const render = (t) => {
      let h = t;
      for (const r of scripts) { const re = toRegex(r.findRegex); if (re) h = h.replace(re, r.replaceString.replace(/\{\{user\}\}/g, c.name1 || '')); }
      return h.includes('⟦') ? '' : h;
    };
    document.querySelectorAll('#chat .mes[mesid]').forEach(m => {
      const msg = c.chat?.[Number(m.getAttribute('mesid'))];
      if (!msg || msg.is_user || typeof msg.mes !== 'string' || !msg.extra?.display_text) return;
      const tags = msg.mes.match(/⟦[^⟧]*⟧/g); if (!tags) return;
      const el = m.querySelector('.mes_text'); if (!el || el.querySelector('.tc-restored, .tc-crt, .custom-tc-crt')) return;
      const body = el.innerHTML.replace(/[⟦\[]{1,2}\s*(?:STATUS|ROUTE|LANDING|GET|DROP|REPORT|RADAR|ENCOUNTER|ENDING|FINAL|상태|경로|착륙)[^⟧\]]*[⟧\]]{1,2}/gi, '').replace(/⟦[^⟧]*⟧/g, '');
      const top = tags.filter(t => t.startsWith('⟦LANDING')).map(render).join('');
      const bottom = tags.filter(t => !t.startsWith('⟦LANDING')).map(render).join('');
      el.innerHTML = (top ? `<div class="tc-restored">${top}</div>` : '') + body + (bottom ? `<div class="tc-restored">${bottom}</div>` : '');
    });
  }
  let restoreTimer = 0;
  function watchChat() {
    const chat = document.getElementById('chat');
    if (!chat || chat.dataset.tcWatch) return;
    chat.dataset.tcWatch = '1';
    new MutationObserver(() => { clearTimeout(restoreTimer); restoreTimer = setTimeout(restoreTranslated, 150); })
      .observe(chat, { childList: true, subtree: true, characterData: true });
  }

  // ───── 행동 버튼 바 ─────
  const ACTIONS = [
    ['🖥️ 터미널', '터미널 앞으로 가서 경로 선택 화면을 띄운다.'],
    ['🖐️ 줍기', '눈앞에 보이는 스크랩 중 제일 값나가 보이는 걸 줍는다.'],
    ['🔍 스캔', '스캐너를 켜서 주변을 스캔한다.'],
    ['🫥 숨기', '가장 가까운 엄폐물 뒤에 숨어 숨을 죽인다.'],
    ['🏃 도망', '뒤도 돌아보지 않고 가장 가까운 출구로 전력 질주한다.'],
    ['🚀 이륙', '레이에게 지금 이륙하자고 말한다.'],
  ];
  const ACTIONS_EN = [
    ['🖥️ Terminal', 'I go to the terminal and bring up the route screen.'],
    ['🖐️ Grab', 'I pick up the most valuable-looking scrap in front of me.'],
    ['🔍 Scan', 'I turn on the scanner and scan the area.'],
    ['🫥 Hide', 'I duck behind the nearest cover and hold my breath.'],
    ['🏃 Run', 'I sprint for the nearest exit without looking back.'],
    ['🚀 Take off', 'I tell Ray we need to take off right now.'],
  ];
  const MOONS_EN = [['41','Experimentation'],['220','Assurance'],['56','Vow'],['21','Offense'],['61','March'],['20','Adamance'],['85','Rend'],['7','Dine'],['8','Titan'],['68','Artifice'],['5','Embrion'],['71','Gordion']];
  const courseText = (no, nm) => isEn() ? `I set the course for ${no}-${nm}.` : `경로를 ${no}-${nm}(으)로 설정한다.`;
  const MOONS = [['41','익스페리멘테이션'],['220','어슈어런스'],['56','보우'],['21','오펜스'],['61','마치'],['20','아다만스'],['85','렌드'],['7','다인'],['8','타이탄'],['68','아티피스'],['5','엠브리온'],['71','고르디온']];
  let busy = false;

  async function sendAndReply(text) {
    if (busy) return;
    const c = ctx();
    const cmd = `/send ${text.replace(/\|/g, '｜')} | /trigger`;
    busy = true; document.querySelectorAll('#tc-bar button').forEach(b => b.disabled = true);
    try {
      if (typeof c.executeSlashCommandsWithOptions === 'function') await c.executeSlashCommandsWithOptions(cmd);
      else if (typeof c.executeSlashCommands === 'function') await c.executeSlashCommands(cmd);
      else console.warn('[THE COMPANY Companion] 슬래시 명령을 실행할 수 없어요.');
    } catch (e) { console.error('[THE COMPANY Companion]', e); }
    finally { busy = false; document.querySelectorAll('#tc-bar button').forEach(b => b.disabled = false); }
  }

  function ensureBar() {
    const lang = isEn() ? 'en' : 'ko';
    const old = $('#tc-bar');
    if (old && old.dataset.lang === lang) return;
    if (old) old.remove();
    const acts = lang === 'en' ? ACTIONS_EN : ACTIONS;
    const moons = lang === 'en' ? MOONS_EN : MOONS;
    const bar = document.createElement('div');
    bar.id = 'tc-bar'; bar.dataset.lang = lang;
    bar.innerHTML = acts.map(([l], i) => `<button type="button" data-i="${i}">${l}</button>`).join('') +
      `<button type="button" id="tc-moon-btn" aria-expanded="false">🌙 ${lang === 'en' ? 'Moons' : '위성'}</button>` +
      `<div id="tc-moons" hidden>${moons.map(([no, nm]) => `<button type="button" data-no="${no}" data-nm="${nm}">${no} ${nm}</button>`).join('')}</div>`;
    const form = document.getElementById('send_form');
    if (form) form.prepend(bar); else document.body.append(bar);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'tc-moon-btn') { const m = $('#tc-moons'); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); return; }
      if (b.dataset.no) { $('#tc-moons').hidden = true; $('#tc-moon-btn').setAttribute('aria-expanded', 'false'); sendAndReply(courseText(b.dataset.no, b.dataset.nm)); return; }
      if (b.dataset.i !== undefined) sendAndReply(acts[+b.dataset.i][1]);
    });
  }

  function bindMoonClicks() {
    const chat = document.getElementById('chat');
    if (!chat || chat.dataset.tcMoon) return;
    chat.dataset.tcMoon = '1';
    chat.addEventListener('click', (e) => {
      if (!isActive()) return;
      const row = e.target.closest('.tc-moon, .custom-tc-moon');
      if (!row) return;
      const spans = row.querySelectorAll(':scope > span');
      const no = row.dataset.no || (spans[0]?.textContent || '').trim();
      const nm = row.dataset.nm || (spans[1]?.firstChild?.textContent || '').trim();
      if (!no || !nm) return;
      e.preventDefault();
      row.style.background = 'rgba(92,255,157,.15)';
      sendAndReply(courseText(no, nm));
    });
  }

  function showBar(on) { const b = $('#tc-bar'); if (b) b.hidden = !on; }

  function refresh() {
    readLatest();
    const active = isActive();
    if (active && settings().panel) { ensurePanel(); showPanel(true); render(); } else showPanel(false);
    if (active && settings().bar) { ensureBar(); showBar(true); } else showBar(false);
    drawFallback();
    if (active) { bindMoonClicks(); watchChat(); restoreTranslated(); }
    applyPrompt();
  }

  // ───── 퀵리플라이 세트 만들기 (QR 목록에서 켜고 끌 수 있게) ─────
  const QR_ACT = 'THE COMPANY 행동', QR_MOON = 'THE COMPANY 위성';
  async function makeQrSets(force) {
    const api = globalThis.quickReplyApi;
    if (!api) return false;
    const s = settings();
    if (s.qrInit && !force) return true;
    const send = (t) => `/send ${t.replace(/\|/g, '｜')} | /trigger`;
    try {
      await api.createSet(QR_ACT, {});
      ACTIONS.forEach(([label], i) => api.createQuickReply(QR_ACT, label, { message: send(ACTIONS_EN[i][1]), title: ACTIONS_EN[i][1] }));
      await api.createSet(QR_MOON, {});
      MOONS.forEach(([no, nm], i) => api.createQuickReply(QR_MOON, `${no} ${nm}`, { message: send(`I set the course for ${no}-${MOONS_EN[i][1]}.`), title: `${nm}(으)로 이동` }));
      try { api.addGlobalSet(QR_ACT, true); } catch {}
      try { api.addGlobalSet(QR_MOON, true); } catch {}
      s.qrInit = true; s.bar = false;   // QR로 대신하니 자체 버튼 바는 끈다
      ctx().saveSettingsDebounced();
      showBar(false);
      const box = document.querySelector('#tc-settings input[data-k="bar"]'); if (box) box.checked = false;
      return true;
    } catch (e) { console.error('[THE COMPANY Companion] QR 세트 생성 실패', e); return false; }
  }

  // ───── 설정 화면 ─────
  function addSettings() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host || document.getElementById('tc-settings')) return;
    const s = settings();
    const box = document.createElement('div');
    box.id = 'tc-settings';
    box.innerHTML = `
      <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header"><b>THE COMPANY Companion</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
        <div class="inline-drawer-content">
          <label class="checkbox_label"><input type="checkbox" data-k="enabled"> 사용 (캐릭터 이름이 THE COMPANY일 때만 작동)</label>
          <label class="checkbox_label"><input type="checkbox" data-k="inject"> 직전 상태창을 확정 수치로 매 턴 다시 짚기</label>
          <label class="checkbox_label"><input type="checkbox" data-k="dice"> 판정 주사위 넣기</label>
          <label class="checkbox_label"><input type="checkbox" data-k="panel"> 📡 레이더 패널 버튼 보이기</label>
          <label class="checkbox_label"><input type="checkbox" data-k="bar"> 입력창 위 행동 버튼 바 보이기</label>
          <label class="checkbox_label"><input type="checkbox" data-k="draw"> 정규식을 허용 안 했을 때 상태창을 대신 그리기</label>
          <div class="tc-qr">
            <div class="menu_button tc-qr-btn" id="tc-qr-make" title="THE COMPANY 행동 / 위성 세트를 새로 만들어요"><i class="fa-solid fa-rotate"></i><span>퀵리플라이 세트 다시 만들기</span></div>
            <small class="tc-qr-hint">행동·위성 버튼은 퀵리플라이 세트(THE COMPANY 행동 / 위성)로 들어가요. 끄고 켜는 건 퀵리플라이 설정에서.</small>
          </div>
        </div>
      </div>`;
    host.append(box);
    box.querySelectorAll('input[data-k]').forEach(inp => {
      inp.checked = !!s[inp.dataset.k];
      inp.addEventListener('change', () => { settings()[inp.dataset.k] = inp.checked; ctx().saveSettingsDebounced(); refresh(); });
    });
    box.querySelector('#tc-qr-make')?.addEventListener('click', async () => {
      const ok = await makeQrSets(true);
      if (typeof toastr !== 'undefined') ok ? toastr.success('퀵리플라이 세트를 만들었어요.') : toastr.warning('퀵리플라이 확장이 꺼져 있어요.');
    });
  }

  function init() {
    const c = ctx();
    setTimeout(() => makeQrSets(false), 1500);
    const ev = c.event_types || c.eventTypes;
    addSettings();
    roll();
    for (const name of ['CHAT_CHANGED', 'MESSAGE_RECEIVED', 'MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED', 'MESSAGE_UPDATED', 'CHARACTER_MESSAGE_RENDERED', 'MORE_MESSAGES_LOADED']) {
      if (ev[name]) c.eventSource.on(ev[name], () => { setTimeout(refresh, 0); setTimeout(drawFallback, 120); });
    }
    if (ev.GENERATION_STARTED) {
      c.eventSource.on(ev.GENERATION_STARTED, (_type, _opts, dryRun) => {
        if (dryRun || !isActive()) return;
        if (settings().dice) roll();
        readLatest(); applyPrompt(); render();
      });
    }
    refresh();
  }

  const start = () => { try { init(); } catch (e) { console.error('[THE COMPANY Companion]', e); } };
  const c0 = SillyTavern.getContext();
  const ev0 = c0.event_types || c0.eventTypes;
  if (ev0 && ev0.APP_READY) c0.eventSource.once ? c0.eventSource.once(ev0.APP_READY, start) : c0.eventSource.on(ev0.APP_READY, start);
  else jQuery(start);
})();
