// THE COMPANY Companion — 리썰 컴퍼니 봇 'THE COMPANY' 전용 보조 확장
// 1) 직전 상태창(⟦STATUS …⟧)을 읽어 '확정 수치'로 매 턴 다시 짚어 준다 → 숫자 꼬임 방지
// 2) 매 생성마다 진짜 난수로 판정 주사위(d20·d100)를 굴려 넣는다 → 공정한 판정
// 3) 화면 오른쪽 아래 📡 버튼으로 레이더 패널(할당량·크루·인벤토리·주사위)을 연다
// 4) 입력창 위에 행동 버튼 바를 띄운다(퀵리플라이 없이, 누르면 바로 답)
// 6) 경로 화면의 위성 줄을 누르면 바로 그 위성으로 출발
// 7) 패널에서 난이도·관계 깊이를 고르면 다음 답장부터 적용한다. 메모는 이 대화에만 저장되고 매 턴 함께 전해진다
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
  const DEFAULTS = { enabled: true, inject: true, dice: true, panel: true, bar: true, draw: true, games: true, qrInit: false };
  const CREW = [
    { n: '레이', e: 'Ray', c: '#5cff9d' },
    { n: '사일러스', e: 'Silas', c: '#b8c4cc' },
    { n: '핀', e: 'Finn', c: '#ffc94a' },
    { n: '노아', e: 'Noah', c: '#a9c7ff' },
    { n: '테오', e: 'Theo', c: '#ff9fb8', late: true }, // 첫 할당량 뒤에 합류해서 상태창에 없을 수도 있다
  ];

  const ctx = () => SillyTavern.getContext();
  const settings = () => {
    const all = ctx().extensionSettings;
    all[MODULE] = Object.assign({}, DEFAULTS, all[MODULE] || {});
    return all[MODULE];
  };

  // 칸마다 읽는 방법이 하나뿐이어야, 형식이 틀린 줄을 만나도 화면이 얼지 않는다
  const F = '((?:[^|⟧\\s]|\\s+(?=[^|⟧\\s]))*?)', L = '((?:[^|⟧♥\\s]|\\s+(?=[^|⟧♥\\s]))*?)';
  const S = '\\s*\\|\\s*(?!\\s)';
  const crewPart = CREW.map((c, i) => { const p = `(?:${c.n}|${c.e}) (\\S+) ${L}(?:\\s*♥\\s*(?!\\s)${F})?`; return c.late ? `(?:${S}${p})?` : (i ? S : '') + p; }).join('');
  const STATUS_RE = new RegExp(
    `⟦STATUS Q(\\d+) D-(\\d+) ${F}${S}${F}${S}${F}${S}📍${F}${S}◈${F}${S}📋${F}${S}` +
    `(?:할당량|Quota) ([^|⟧/]*?)/([^|⟧]*?)(?: \\(([^)]*)%\\))?${S}(?:함선|Ship) ₡?${F}${S}(?:크레딧|Credits) ${F}${S}HP ${F}${S}${F}${S}(?:공포|Fear) ${F}${S}⚖${F}lb${S}` +
    `🎒${F}${S}⚙${F}${S}${crewPart}${S}⚠${F}${S}☠${F}⟧`);

  let state = null;      // 마지막으로 읽은 상태
  let prev = null;       // 그 전 상태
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

  const MODES = [['인턴', '덜 죽고 고철이 넉넉해요'], ['정규', '기본. 방심하면 죽어요'], ['야근', '자주 죽고 경고도 틀려요']];
  const BONDS = [['하드 워크', '고철과 괴물이 먼저'], ['릴레이션십', '크루와의 일상, 마음이 가면 연애도']];
  const GAMING = [['미니게임 발생', '중요한 순간에 카드가 떠요'], ['주사위로 정하기', '카드 없이 바로 이어져요']];
  // 구역 번호(@2 등)는 봇이 어림잡아 적어 자주 틀린다. 글로 적은 위치와 어긋나면 글을 믿고, 글로 알 수 없을 때만 번호를 쓴다
  const DOOR = /비상구|비상문|정문|fire exit|main entrance|front door/i;
  function zoneByText(text, z) {
    const t = String(text || '').split(/[·,(]/)[0].trim();
    if (!t || /(으로|로|향해|가는|돌아가는)(\s|$)/.test(t)) return z; // '함선으로 이동'처럼 가는 중이면 글만으로는 모른다
    if (DOOR.test(t)) return /바깥|밖|외부|외벽|outside/i.test(t) ? 2 : /(비상구|비상문|정문|exit|entrance|door)\s*(앞|옆|곁|안쪽|안|문틈|문턱|문간|홀|로비|현관)?$/i.test(t) ? 3 : z;
    if (/함선|\bship\b/i.test(t)) return /밖|바깥|앞|옆|근처|주변|아래|지붕|outside/i.test(t) ? 2 : 1;
    if (/^(터미널|조종석|선실|침상|충전기)(\s*(앞|옆))?$/.test(t)) return 1;
    if (/실외|야외|바깥|숲|능선|착륙|절벽|협곡|벌판|눈밭|외벽|시설\s*(앞|밖|옆)|outside/i.test(t)) return 2;
    if (z < 3 && /시설\s*(\d+층|지하|안|내부)|복도|기계실|보일러실|계단실/.test(t)) return /지하|보일러실/.test(t) ? 5 : 4;
    return z;
  }
  const zoneOf = (loc) => { const m = String(loc || '').trim().match(/^(?:@(\d)\s*)?(.*)$/), z = m[1] === undefined ? null : +m[1]; return z === 0 ? 0 : zoneByText(m[2], z); };
  const clean = (loc) => String(loc || '').replace(/^@\d\s*/, '');

  function parse(line) {
    const m = line.match(STATUS_RE);
    if (!m) return null;
    const crew = CREW.map((c, i) => {
      const loc = m[21 + i * 3], hp = m[20 + i * 3], zone = zoneOf(loc); if (hp === undefined) return null;
      return { name: c.n, color: c.c, hp, loc: clean(loc), zone, aff: m[22 + i * 3], lost: zone === 0 || /^\?+$/.test(hp), dead: hp.includes('☠') };
    }).filter(Boolean);
    const [clock, ...tags] = m[3].split('·').map(t => t.trim());
    return {
      q: m[1], d: m[2], time: clock, mode: MODES.find(x => tags.includes(x[0]))?.[0] || (tags.includes('체험') ? '인턴' : '정규'), bond: tags.some(t => /릴레이션|깊게/.test(t)) ? '릴레이션십' : '하드 워크',
      moon: m[4], weather: m[5], loc: clean(m[6]), zone: zoneOf(m[6]), clue: m[7], mission: m[8],
      sold: m[9], goal: m[10], pct: m[11] ?? String(Math.floor(100 * parseFloat(String(m[9]).replace(/[^\d.]/g, '')) / (parseFloat(String(m[10]).replace(/[^\d.]/g, '')) || 1)) || 0), scrap: m[12], credits: m[13],
      hp: m[14], stamina: m[15], fear: m[16], weight: m[17],
      inv: m[18].split(/,(?!\d)/).map(s => s.trim()), util: m[19], crew, warn: m[20 + CREW.length * 3], death: m[21 + CREW.length * 3],
    };
  }

  // 직전 상태와 비교해 이번 턴에 바뀐 것만 뽑는다
  function changes(a, b) {
    if (!a || !b || a.q !== b.q) return [];
    const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
    const out = [];
    const add = (label, x, y, unit) => { const p = num(x), q = num(y); if (p !== null && q !== null && p !== q) out.push([`${label} ${q > p ? '+' : '−'}${unit || ''}${Math.abs(q - p)}`, q > p]); };
    add('체력', a.hp, b.hp); if (!(num(b.sold) > num(a.sold))) add('함선 고철', a.scrap, b.scrap, '₡'); add('할당량', a.sold, b.sold, '₡'); add('크레딧', a.credits, b.credits, '₡');
    b.crew.forEach((c, i) => { if (!a.crew[i]) return; add(`${c.name} 체력`, a.crew[i].hp, c.hp); add(`${c.name} ♥`, a.crew[i].aff, c.aff); if (c.dead && !a.crew[i].dead) out.push([`${c.name} 사망`, false]); });
    return out;
  }

  // 대화마다 따로 저장: { mode, bond } 바꾸기 예약, memo
  function chatStore() {
    const md = ctx().chatMetadata; if (!md) return {};
    if (!md[MODULE]) md[MODULE] = {};
    return md[MODULE];
  }
  function saveStore() { const c = ctx(); (c.saveMetadataDebounced || c.saveMetadata)?.call(c); }

  // 죽었다 깨어나며 잃은 기억 장부. 대화 전체의 ⟦LOST 이름 | 기억⟧에서 매번 다시 뽑으므로 스와이프·삭제·분기에도 맞는다
  let lost = [];
  function historyForTurn() {
    const chat = ctx().chat || [];
    return redo && chat.length && !chat.at(-1)?.is_user ? chat.slice(0,-1) : chat;
  }
  function readLost() {
    const seen = new Set(); lost = [];
    for (const msg of historyForTurn()) {
      if (!msg || msg.is_user || typeof msg.mes !== 'string') continue;
      for (const m of msg.mes.matchAll(/⟦LOST ([^|⟧]*?)\s*\|\s*([^⟧]*?)⟧/g)) { const key = `${m[1].trim()}|${m[2].trim()}`; if (!seen.has(key)) { seen.add(key); lost.push({ key, who: m[1].trim(), what: m[2].trim() }); } }
    }
  }

  // 분기마다 남는 선택 기록 ⟦RECORD Q3 | 한 문장⟧. 같은 분기는 마지막 것만 쓴다
  let kept = [];
  function readKept() {
    const m = new Map();
    for (const msg of historyForTurn()) if (msg && !msg.is_user && typeof msg.mes === 'string') for (const x of msg.mes.matchAll(/⟦RECORD Q?\s*(\d+)\s*\|\s*([^⟧]*?)⟧/g)) m.set(+x[1], x[2].trim());
    kept = [...m].sort((a, b) => a[0] - b[0]).slice(-12);
  }

  function readLatest() {
    readLost(); readKept();
    state = null; prev = null; rawLine = '';
    const chat = historyForTurn();
    for (let i = chat.length - 1; i >= 0; i--) {
      const msg = chat[i];
      if (!msg || msg.is_user || typeof msg.mes !== 'string') continue;
      const hit = msg.mes.match(/⟦STATUS [^⟧]*⟧/g);
      if (!hit) continue;
      const line = hit[hit.length - 1];
      const parsed = parse(line);
      if (!parsed) continue;
      if (!state) { state = parsed; rawLine = line; } else { prev = parsed; break; }
    }
  }

  // 미니게임(114KB)은 이 봇의 미니게임 카드가 화면에 있을 때만 불러온다
  let gamesLoad = null;
  const loadGames = () => gamesLoad ||= import('./games.js').catch(e => { gamesLoad = null; console.error('[THE COMPANY Companion]', e); });

  // 신호가 끊긴 사람(@0)은 마지막으로 알려진 곳에 물음표를 붙여 둔다. 글에 적힌 곳, 없으면 앞선 답장에서 있던 곳
  function lastSeen(c, id) {
    const t = String(c.loc || ''); if (/지하|보일러실/.test(t)) return 5;
    const z = zoneByText(t.replace(/마지막|무전|신호|목격|위치|두절|끊김|불명/g, ' ').trim(), 0); if (z) return z;
    const chat = ctx().chat || [];
    for (let i = id - 1, n = 0; i >= 0 && n < 30; i--) { const s = lastStatus(chat[i]); if (!s) continue; n++; const x = s.crew.find(y => y.name === c.name); if (x?.zone) return x.zone; }
    return 0;
  }

  // 상태창 위치 지도: 가로 점선을 세로로 세운다. 아래로 갈수록 깊은 곳이고, 이름은 자기 줄 옆에 나란히 놓인다
  function fixMap() {
    const STOPS = [['함선', '#5cff9d'], ['실외', '#b8f06a'], ['입구', '#ffd34a'], ['안쪽', '#ff9a3a'], ['깊은 곳', '#ff4b3a']];
    document.querySelectorAll('#chat .tc-crt:not([data-map]), #chat .custom-tc-crt:not([data-map])').forEach(box => {
      box.dataset.map = '1'; const id = Number(box.closest('.mes')?.getAttribute('mesid')), s = lastStatus((ctx().chat || [])[id]); if (!s) return;
      const grids = [...box.querySelectorAll('div')].filter(d => d.style.display === 'grid' && /repeat\(5/.test(d.style.gridTemplateColumns));
      const pins = grids.find(d => d.firstElementChild?.style.justifySelf === 'center'), stops = grids.find(d => d !== pins); if (!pins || !stops) return;
      const rows = [[], [], [], [], [], []];
      for (const c of [{ name: '나', color: '#ffffff', loc: s.loc, zone: s.zone, dead: String(s.hp).includes('☠'), me: true }, ...s.crew]) {
        const z = Number.isInteger(c.zone) && c.zone >= 0 && c.zone <= 5 ? c.zone : 0; const at = c.zone && !z ? 0 : z || lastSeen(c, id); rows[Number.isInteger(at) && at >= 0 && at <= 5 ? at : 0].push({ ...c, cls: c.dead ? 'dead' : z ? '' : 'lost' });
      }
      const who = (p) => `<span class="${p.cls}" style="color:${p.color}"><i style="background:${p.color}"></i>${esc(p.name)}${p.cls === 'lost' ? '?' : ''}</span>`;
      const line = (label, color, list) => `<div class="tc-lv${list.length ? '' : ' empty'}${list.some(p => p.me) ? ' me' : ''}" style="--z:${color}"><b>${label}</b><div>${list.sort((x, y) => (x.cls === 'dead') - (y.cls === 'dead')).map(who).join('')}</div></div>`;
      stops.removeAttribute('style'); stops.className = 'tc-depth';
      stops.innerHTML = STOPS.map(([label, color], i) => line(label, color, rows[i + 1])).join('') + (rows[0].length ? line('모름', '#8fa597', rows[0]) : '');
      pins.remove();
    });
  }

  // 답장의 상태창에도 이번 턴에 바뀐 것을 한 줄로 적는다
  const lastStatus = (msg) => { if (!msg || msg.is_user || typeof msg.mes !== 'string') return null; const h = msg.mes.match(/⟦STATUS [^⟧]*⟧/g); return h ? parse(h[h.length - 1]) : null; };
  function turnLine() {
    const chat = ctx().chat || [];
    document.querySelectorAll('#chat .tc-crt:not([data-turn]), #chat .custom-tc-crt:not([data-turn])').forEach(box => {
      box.dataset.turn = '1';
      const id = Number(box.closest('.mes')?.getAttribute('mesid')), now = lastStatus(chat[id]); if (!now) return;
      let before = null; for (let i = id - 1; i >= 0 && !before; i--) before = lastStatus(chat[i]);
      const ch = changes(before, now); if (!ch.length || !box.children[1]) return;
      const el = document.createElement('div'); el.className = 'tc-turn';
      for (const [t, up] of ch) { const x = document.createElement('span'); x.className = up ? 'up' : 'dn'; x.textContent = t; el.append(x); }
      box.children[1].after(el);
    });
  }

  const say = (t) => { if (typeof toastr !== 'undefined') toastr.info(t); };
  // 카드에서 게임 이름과 상황 한 줄을 읽는다. 다른 확장이 메시지를 다시 그리며 data-game을 지웠으면 글자에서 읽고, 앞에 붙인 그림은 건너뛴다
  const gameInfo = (card) => { const t = [...card.children].filter(x => x.tagName !== 'CANVAS').map(x => x.textContent.trim()); return [(card.dataset.game || t[0] || '').trim(), t[1] || '']; };
  // 이 카드 뒤로 이야기가 이어졌는지. 그림만 올라온 메시지나 숨긴 메시지는 이야기로 치지 않는다
  const movedOn = (id) => (ctx().chat || []).slice(id + 1).some(m => m && !m.is_system && (m.is_user || (!m.extra?.media?.length && !m.extra?.image && String(m.mes || '').trim())));
  async function playGame(card, name, note, dice) {
    const id = Number(card.closest('.mes')?.getAttribute('mesid'));
    if (movedOn(id)) return say('이미 지나간 순간이에요.');
    if (busy) return say('답장이 오는 중이에요. 끝나면 다시 눌러 주세요.');
    await loadGames(); const G = globalThis.TheCompanyGames;
    if (!G) return say('미니게임을 불러오지 못했어요. 새로고침하고 다시 눌러 주세요.');
    if (!G.act(name)) return say(`'${name}'은 모르는 미니게임이에요. 행동을 글로 써 주세요.`);
    if (dice) return sendAndReply(diceResult(name));
    if (G.live && !document.getElementById('tc-game-wrap')) G.close(); // 창만 사라지고 켜진 것으로 남은 게임 정리
    G.open(name, { note, mode: chatStore().mode || state?.mode || '정규', onDone: (r) => sendAndReply(r.text) });
  }

  // 답장 속 미니게임 카드에 그 장면의 도트 그림을 붙인다
  function decorate() {
    if (!globalThis.TheCompanyGames && document.querySelector('#chat .tc-game, #chat .custom-tc-game')) loadGames().then(() => { if (globalThis.TheCompanyGames) decorate(); });
    turnLine(); fixMap();
    // 수거 기록: 개수와 합계를 적고, 많으면 접어 둔다
    document.querySelectorAll('#chat .tc-haul:not([data-pic]), #chat .custom-tc-haul:not([data-pic])').forEach(box => {
      box.dataset.pic = '1'; const q = (c) => box.querySelector(`.${c}, .custom-${c}`), rows = [...box.querySelectorAll('.tc-hr, .custom-tc-hr')].map(r => ({ to: r.children[2]?.textContent.trim() || '', name: r.firstElementChild?.textContent.trim() || '', v: parseInt(String(r.lastElementChild?.textContent).replace(/[^\d]/g, ''), 10) || 0 }));
      const got = rows.filter(r => !r.name.startsWith('－')), many = rows.length > 6, t = q('tc-ht'), v = q('tc-hv'); if (!t || !v || !rows.length) return;
      const put = !got.length && ['판매', '함선에 실음'].find(k => rows.every(r => r.to.includes(k.slice(0, 2))));
      t.textContent = put ? put : !got.length ? '내려놓음' : !many ? '주운 고철' : `주운 고철 ${got.length}개`;
      const sum = (put ? rows : got).reduce((n, r) => n + r.v, 0); const show = () => { v.textContent = `${sum ? `₡${sum} ` : ''}${box.open ? '▴' : '▾'}`; }; if (many) box.open = false; show(); box.addEventListener('toggle', show);
    });
    if (globalThis.TheCompanyGames) document.querySelectorAll('#chat .tc-game:not([data-pic]), #chat .custom-tc-game:not([data-pic])').forEach(card => {
      card.dataset.pic = '1'; const [name, note] = gameInfo(card), pic = TheCompanyGames.thumb(name); if (pic) card.prepend(pic);
      const go = card.querySelector('.tc-game-go, .custom-tc-game-go'); if (!go) return;
      go.textContent = '미니게임 하기'; go.nextElementSibling?.remove();
      const two = document.createElement('div'); two.className = 'tc-game-two'; go.replaceWith(two);
      const dice = document.createElement('button'), play = document.createElement('button');
      play.type = dice.type = 'button'; play.className = 'tc-game-play'; play.textContent = '미니게임 하기'; dice.className = 'tc-game-dice'; dice.textContent = '주사위로 정하기'; two.append(play, dice);
      // 버튼에 직접 달아서, 다른 확장이나 테마가 바깥에서 누름을 가로채도 열리게
      for (const b of [play, dice]) b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); playGame(card, name, note, b === dice); });
    });
  }

  // 미니게임 대신 주사위 한 번으로 정한다. 기준은 봇의 판정 주사위와 같다
  function diceResult(name) {
    const a = new Uint32Array(2); crypto.getRandomValues(a);
    const d = (a[0] % 20) + 1, i = d >= 15 ? 0 : d >= 6 ? 1 : 2, n = a[1] % 3;
    const extra = { 벨: [`매입가를 ${15 + n * 5}% 올렸다`, `매입가를 ${5 + (n % 2) * 5}% 올렸다`, '카운터 너머의 무언가를 깨웠다'], 적재: [`고철 ${5 + n}개를 실었다`, `고철 ${2 + n}개만 실었다`, '빈손으로 이륙했다'] }[TheCompanyGames.key(name)]?.[i];
    return `${TheCompanyGames.act(name)} (미니게임 ${TheCompanyGames.label(name)}: ${['성공', '아슬아슬', '실패'][i]}, 주사위 ${d}${extra ? ', ' + extra : ''})`;
  }

  function roll() {
    const a = new Uint32Array(2);
    crypto.getRandomValues(a);
    lastDice = { d20: (a[0] % 20) + 1, d100: (a[1] % 100) + 1 };
  }

  // 새 구역에 들어갈 때 쓸 조우 판정을 미리 확정한다(위험도 + 난이도)
  const RISK = { 220: 15, 56: 20, 41: 25, 21: 25, 61: 25, 20: 25, 85: 35, 7: 45, 5: 45, 8: 55, 68: 55 };
  function encounterLine() {
    const no = parseInt(state?.moon, 10); const base = RISK[no];
    if (!base || !lastDice || /궤도|orbit/i.test(state.moon)) return '';
    const st = chatStore(); const mode = st.mode || state.mode;
    const p = base + ({ 인턴: -10, 야근: 15 }[mode] || 0);
    return ` Encounter check: ${lastDice.d100 <= p ? 'YES, if anyone enters a new area this turn something is there (signs first)' : 'NO new monster this turn'}. An encounter already under way continues either way.`;
  }

  // 미니게임 간격: 방금 떴으면 쉬게 하고, 위협이 코앞이면 바로, 조용해도 위험한 곳이면 한동안 안 떴을 때 일러 준다
  const GAME_KINDS = '호흡통제 (something is near: hide, keep still, wait for the right moment) · 긴급탈출 (dash, burst through a door, outrun) · 패스코드 (door code) · 근접전투 (strike or grapple) · 매입협상 (haggle at the sales desk) · 교신복구 (find Ray in static) · 화물적재 (load scrap) · 심폐소생 (restart a heart) · 원격유도 (steer a crewmate by radar)';
  function gamePace() {
    let since = 0, seen = false, met = false, first = true;
    const chat = ctx().chat || [];
    // 스와이프·재생성이면 곧 버려질 마지막 답장은 세지 않는다. 세면 그 답장의 카드 때문에 새 답장에서 카드가 막힌다
    let i = chat.length - 1; if (redo && chat[i] && !chat[i].is_user) i--;
    for (; i >= 0 && since < 12; i--) {
      const m = chat[i]; if (!m || m.is_user || m.is_system || typeof m.mes !== 'string') continue;
      if (first) { first = false; met = /⟦ENCOUNTER /.test(m.mes); }
      if (/⟦GAME /.test(m.mes)) { seen = true; break; }
      since++;
    }
    if (seen && since < 3) return '[Minigame pace] There was one very recently: write no ⟦GAME …⟧ line in this reply.';
    // 구역 번호(@2 등)를 빼먹은 상태창이면 장소 이름으로 본다
    const out = !!state && !/궤도|orbit/i.test(state.moon) && (state.zone !== null ? state.zone > 1 : !/함선|\bship\b/i.test(state.loc));
    const warned = !!state?.warn && !/^(없음|none|—|-)/i.test(state.warn.trim());
    if (met || (out && warned)) return `[Minigame due now] A threat is close and no minigame has come up lately. Unless this reply only winds the danger down, carry the scene to the instant where {{user}}'s nerve, speed or timing decides it, stop before the result, and write ⟦GAME kind | one short Korean line⟧ on its own line just before the status line. {{user}}'s own attempt (hiding, waiting for the moment, running, opening a door, fighting) is such an instant: do not resolve it in prose. Pick the closest kind, spelled exactly: ${GAME_KINDS}.`;
    if (out && since >= 3) return `[Minigame pace] There has been none for a while. If this reply reaches a moment of hiding, sprinting, a locked door, a fight, a lost radio signal, loading, a stopped heart, guiding someone by radar or haggling, stop there and write the matching ⟦GAME kind | one short Korean line⟧ before the status line. Kinds, spelled exactly: ${GAME_KINDS}. If nothing fits, do not force it.`;
    return '';
  }

  function buildPrompt() {
    const s = settings();
    const parts = [];
    if (s.inject && rawLine) {
      parts.push((isEn() ? '[Locked state · from the last status line] Write the new status line by adding or subtracting only what actually changed this turn. Never change numbers without a reason. In the zone marks, right beside a main entrance or fire exit is @3, not @4.\n' : '[확정 상태 · 직전 상태창 기준] 아래 값에서 이번 턴에 실제로 일어난 변화만 더하고 빼서 새 상태창을 쓸 것. 근거 없이 숫자를 바꾸지 말 것.\n') + rawLine);
    }
    if (s.dice && lastDice) {
      if (isEn()) parts.push(`[Judgment dice this turn] d20=${lastDice.d20}, d100=${lastDice.d100}. Use these for risky action outcomes, random events, Company tasks and revival checks (d20: 1–5 bad, 6–14 success at a cost, 15–20 good). Never show dice values in the narration.${encounterLine()}`);
      else parts.push(`[이번 턴 판정 주사위] d20=${lastDice.d20}, d100=${lastDice.d100}. 위험한 행동의 성패, 랜덤 이벤트·회사 의뢰 발생, 부활 판정이 필요하면 이 값을 따른다(d20: 1~5 나쁨, 6~14 대가 있는 성공, 15~20 좋음). 주사위 값은 서술에 드러내지 않는다.`);
    }
    const st = chatStore();
    if (st.mode || st.bond) {
      const m = st.mode || state?.mode || '정규', b = st.bond || state?.bond || '하드 워크';
      parts.push(`[Contract settings changed by the player] difficulty = ${m}, closeness = ${b}. From this reply on, write the time field of the status line as "HH:MM · ${m}${b === '하드 워크' ? '' : ` · ${b}`}" and play by that contract. Mention it in at most one dry in-world line.`);
    }
    const gone = lost.filter(x => !(st.gone || []).includes(x.key));
    if (gone.length) parts.push(`[Memories lost on waking · permanent. The person named does NOT have this memory, however long ago it was lost. The feeling that came from it remains, unexplained. Everyone else still remembers. Never let them recall it on their own.]\n${gone.map(x => `- ${x.who}: ${x.what}${(st.told || []).includes(x.key) ? ' (has since been told about it; knows it only as a story)' : ''}`).join('\n')}`);
    if (!s.games && isEn()) parts.push('[Minigames are off] Never write a ⟦GAME …⟧ line. Settle those moments with the judgment dice and keep the scene moving.');
    if (st.memo?.trim()) parts.push(`[Things that happened and must stay true, noted by the player]\n${st.memo.trim()}`);
    return parts.join('\n\n');
  }

  // 대필(유저 차례를 AI가 대신 쓰기) 규칙. 카드의 'GM은 유저를 쓰지 않는다'가 대필에서는 거꾸로 작용하므로 뒤집어 준다
  const GHOST = `For that request only, the GM role is suspended and this replaces every rule that says never to write {{user}} or to end with a status line.
- Write only {{user}}: their actions, words, senses and thoughts, in the voice of {{user}}'s persona.
- Never write new dialogue, actions, reactions or decisions for Ray, Silas, Finn, Noah, Theo, monsters or anyone else. {{user}} may react to what already happened.
- Answer what was last said or done to {{user}} first. Do not skip ahead, move the crew, invent events or settle the outcome of an action; stop where others would respond.
- One beat, 1 to 3 short paragraphs unless another length is asked for. Separate sentences, no run-on chain of actions. Put dialogue on its own line.
- No ⟦…⟧ lines, dice, choices or minigames. Keep the language, person and tense the request asks for.`;

  // 'reply' = 봇 답장 만드는 중, 'ghost' = 실리태번 기본 대필, 'idle' = 그 밖(대필 스크립트·요약 등은 신호 없이 요청을 보낸다)
  let phase = 'idle';
  let redo = false; // 마지막 답장을 버리고 다시 쓰는 중(스와이프·재생성)

  function applyPrompt() {
    const c = ctx();
    const on = isActive();
    const ghost = !on || phase === 'reply' ? '' : phase === 'ghost' ? `[Write {{user}}'s turn]\n${GHOST}`
      : `[Only if this request asks you to write {{user}}'s next message or turn for them (impersonation, ghostwriting, 대필). Otherwise ignore this note.]\n${GHOST}`;
    c.setExtensionPrompt(MODULE + '-ghost', ghost, 1, 0, false, 0);
    // 상태창·주사위·미니게임 지시는 봇 답장에만 넣는다. 대필에 섞이면 AI가 진행자처럼 크루까지 써 버린다
    if (!on || phase !== 'reply') { for (const k of ['', '-pace', '-kept']) c.setExtensionPrompt(MODULE + k, '', 1, 1, false, 0); return; }
    const text = buildPrompt();
    // position 1 = 채팅 안, depth 1, scan=false, role 0 = system
    // scan=true: 여기서 고른 난이도·관계에 맞는 로어북 항목이 바로 그 답장부터 켜진다
    c.setExtensionPrompt(MODULE, text, 1, 1, true, 0);
    // 로어북 열쇠말로 읽히면 안 되므로 따로, scan=false
    c.setExtensionPrompt(MODULE + '-pace', settings().games && isEn() ? gamePace() : '', 1, 1, false, 0);
    c.setExtensionPrompt(MODULE + '-kept', kept.length ? `[Records of earlier quotas: what {{user}} chose. These are facts; let their consequences show when it fits]\n${kept.map(k => `- Q${k[0]}: ${k[1]}`).join('\n')}` : '', 1, 1, false, 0);
  }

  // ───── 패널 ─────
  let raf = 0, sweep = 0;
  const $ = (sel) => document.querySelector(sel);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // 끌어서 옮기기. 화면 크기가 기기마다 달라서 자리는 이 기기(브라우저)에만 저장한다
  const POS_KEY = 'tc-companion-pos';
  const readPos = () => { try { return JSON.parse(localStorage.getItem(POS_KEY)) || {}; } catch { return {}; } };
  const writePos = (p) => { try { localStorage.setItem(POS_KEY, JSON.stringify(p)); } catch { /* 저장이 막힌 브라우저면 이번에만 옮겨진다 */ } };
  let pos = readPos();
  function place(el, key) {
    const p = pos[key]; el.classList.toggle('tc-placed', !!p);
    if (!p) { el.style.left = el.style.top = ''; return; }
    if (el.hidden) return;
    // 위쪽 메뉴 줄 밑으로 들어가면 다시 잡을 수 없으니 그 아래까지만
    const bar = $('#top-bar')?.getBoundingClientRect(), top = bar && bar.height && bar.top < 10 && bar.bottom < innerHeight / 3 ? bar.bottom : 0;
    const fit = (v, min, max) => Math.round(Math.max(min + 6, Math.min(v, max - 6)));
    const x = fit(p.x, 0, innerWidth - el.offsetWidth), y = fit(p.y, top, innerHeight - el.offsetHeight);
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    // 테마 때문에 기준점이 화면 왼쪽 위가 아니면 그만큼 바로잡는다
    const b = el.getBoundingClientRect(), dx = Math.round(x - b.left), dy = Math.round(y - b.top);
    if (dx || dy) { el.style.left = `${x + dx}px`; el.style.top = `${y + dy}px`; }
  }
  const placeAll = () => { for (const [sel, key] of [['#tc-fab', 'fab'], ['#tc-panel', 'panel']]) { const el = $(sel); if (el) place(el, key); } };
  function draggable(el, handle, key) {
    let from = null, moved = false;
    handle.addEventListener('pointerdown', (e) => {
      if (e.button || (handle !== el && e.target.closest('button'))) return;
      const b = el.getBoundingClientRect(); from = { id: e.pointerId, x: e.clientX, y: e.clientY, l: b.left, t: b.top }; moved = false;
    });
    handle.addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!moved) { if (Math.hypot(dx, dy) < 6) return; moved = true; handle.setPointerCapture(e.pointerId); el.classList.add('tc-dragging'); }
      pos[key] = { x: from.l + dx, y: from.t + dy }; place(el, key);
    });
    const end = (e) => {
      if (!from || e.pointerId !== from.id) return; from = null; if (!moved) return;
      el.classList.remove('tc-dragging'); const b = el.getBoundingClientRect(); pos[key] = { x: Math.round(b.left), y: Math.round(b.top) }; writePos(pos);
      setTimeout(() => { moved = false; }, 0);
    };
    handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
    // 끌고 놓은 것이 누른 것으로 처리되지 않게
    handle.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
  }

  function ensurePanel() {
    if ($('#tc-fab')) return;
    const fab = document.createElement('button');
    fab.id = 'tc-fab'; fab.type = 'button'; fab.title = 'THE COMPANY 함선 패널'; fab.setAttribute('aria-label', fab.title); fab.textContent = '📡';
    const panel = document.createElement('div');
    panel.id = 'tc-panel'; panel.hidden = true;
    const seg = (key, list) => `<div class="tc-seg" data-key="${key}">${list.map(([v, d]) => `<button type="button" data-v="${v}"><b>${v}</b><small>${d}</small></button>`).join('')}</div>`;
    panel.innerHTML = `
      <div class="tc-head" title="끌어서 옮기기"><i class="tc-grip" aria-hidden="true"></i><b>THE COMPANY</b><span id="tc-when"></span><button type="button" id="tc-close" aria-label="닫기">✕</button></div>
      <div id="tc-body"></div>
      <details id="tc-radar-box"><summary>레이더</summary><canvas id="tc-radar" width="480" height="480"></canvas></details>
      <details id="tc-set"><summary>난이도 · 관계 <span id="tc-set-now"></span></summary>
        <div class="tc-lab">난이도</div>${seg('mode', MODES)}
        <div class="tc-lab">크루와의 관계</div>${seg('bond', BONDS)}
        <p id="tc-set-note" class="tc-dim"></p>
        <div class="tc-lab">위험한 순간</div><div class="tc-seg" id="tc-gaming">${GAMING.map(([v, d], i) => `<button type="button" data-on="${i ? 0 : 1}"><b>${v}</b><small>${d}</small></button>`).join('')}</div>
      </details>
      <details id="tc-lost-box"><summary>잃어버린 기억 <span id="tc-lost-n"></span></summary><div id="tc-lost"></div></details>
      <details id="tc-memo-box"><summary>잊으면 안 되는 일 <span id="tc-kept-n"></span></summary><div id="tc-kept"></div>
        <textarea id="tc-memo" rows="4" placeholder="예: 핀이 나 대신 다쳤다. 레이가 커피 약속을 했다."></textarea>
        <p class="tc-dim">이 대화에만 저장되고, 매 턴 봇에게 같이 전해져요.</p>
      </details>
      <details id="tc-about"><summary>이 확장이 하는 일</summary>
        <b>봇에게 매 턴 전해요</b><ul><li>방금 상태창의 숫자 (돈, 체력, 가방이 안 꼬이게)</li><li>진짜 주사위 값과 괴물이 나올지 여부</li><li>고른 난이도와 관계, 잃어버린 기억, 적어 둔 메모</li></ul>
        <b>화면에서 해요</b><ul><li>미니게임을 하고 결과를 이야기에 보내기</li><li>주운 고철 묶어 보여 주기, 행동 버튼, 이 패널</li></ul>
        <p class="tc-dim">이야기, 말투, 규칙, 상태창 모양은 봇카드가 맡아요. 둘을 꼭 같이 써 주세요.</p></details>
      <div class="tc-dice"><span id="tc-dice-text">🎲 —</span><button type="button" id="tc-reroll">다시 굴리기</button></div>`;
    document.body.append(fab, panel);
    draggable(fab, fab, 'fab'); draggable(panel, panel.querySelector('.tc-head'), 'panel');
    window.addEventListener('resize', placeAll);
    if (window.ResizeObserver) new ResizeObserver(() => { if (!panel.classList.contains('tc-dragging')) place(panel, 'panel'); }).observe(panel);
    const close = () => { panel.hidden = true; cancelAnimationFrame(raf); };
    fab.addEventListener('click', () => { if (!panel.hidden) return close(); panel.hidden = false; render(); place(panel, 'panel'); loop(); });
    panel.querySelector('#tc-close').addEventListener('click', close);
    panel.querySelector('#tc-radar-box').addEventListener('toggle', loop);
    panel.querySelectorAll('details').forEach(d => d.addEventListener('toggle', () => { if (d.open) panel.querySelectorAll('details[open]').forEach(o => { if (o !== d) o.open = false; }); }));
    panel.querySelector('#tc-reroll').addEventListener('click', () => { roll(); applyPrompt(); render(); });
    panel.querySelector('#tc-gaming').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; settings().games = b.dataset.on === '1'; ctx().saveSettingsDebounced(); applyPrompt(); render(); syncSettings(); });
    panel.querySelectorAll('.tc-seg[data-key]').forEach(box => box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const st = chatStore(), key = box.dataset.key, now = state?.[key] || (key === 'mode' ? '정규' : '하드 워크');
      if (b.dataset.v === now) delete st[key]; else st[key] = b.dataset.v;
      saveStore(); applyPrompt(); render();
    }));
    panel.querySelector('#tc-lost').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const x = lost[+b.dataset.i], st = chatStore(), k = b.dataset.k;
      const list = st[k] || []; st[k] = list.includes(x.key) ? list.filter(v => v !== x.key) : [...list, x.key];
      saveStore(); applyPrompt(); render();
    });
    panel.querySelector('#tc-memo').addEventListener('input', (e) => { chatStore().memo = e.target.value; saveStore(); applyPrompt(); });
  }


  function draw() {
    const cv = $('#tc-radar'); if (!cv) return;
    const g = cv.getContext('2d'); const W = 240, R = W / 2 - 6;
    g.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    g.clearRect(0, 0, W, W);
    g.fillStyle = '#06140b'; g.beginPath(); g.arc(W / 2, W / 2, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1f6b40'; g.lineWidth = 1;
    for (const f of [1, 0.83, 0.64, 0.45, 0.24]) { g.beginPath(); g.arc(W / 2, W / 2, R * f, 0, Math.PI * 2); g.stroke(); }
    const grd = g.createConicGradient ? g.createConicGradient(sweep, W / 2, W / 2) : null;
    if (grd) {
      grd.addColorStop(0, 'rgba(92,255,157,0)'); grd.addColorStop(0.88, 'rgba(92,255,157,0)'); grd.addColorStop(1, 'rgba(92,255,157,.35)');
      g.fillStyle = grd; g.beginPath(); g.arc(W / 2, W / 2, R, 0, Math.PI * 2); g.fill();
    }
    g.font = '11px Galmuri11, sans-serif'; g.fillStyle = '#3fae6c'; g.textAlign = 'center'; g.fillText('함선', W / 2, W / 2 + 3); g.fillText('깊은 곳', W / 2, 18);
    if (!state) return;
    const label = (x, y, color, name, right) => {
      g.fillStyle = color; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      g.textAlign = right ? 'left' : 'right'; g.fillText(name, x + (right ? 8 : -8), y + 4);
    };
    // 같은 구역에 여럿이면 자리를 나눠서 이름이 안 겹치게 한다
    const all = state.crew.filter(c => !c.dead && !c.lost).map(c => [c.zone || 2, c.color, c.name]); if (state.zone) all.push([state.zone, '#ffffff', '나']);
    for (const z of new Set(all.map(a => a[0]))) {
      const L = all.filter(a => a[0] === z);
      L.forEach((a, k) => {
        if (z === 1) { const left = k % 2, row = Math.floor(k / 2) - (Math.ceil(L.length / 2) - 1) / 2; label(W / 2 + (left ? -20 : 20), W / 2 + row * 16, a[1], a[2], !left); return; }
        const t = (z * 47 + 20 + k * 360 / L.length) * Math.PI / 180, r = R * [0, 0, 0.36, 0.55, 0.74, 0.92][z]; const x = W / 2 + Math.cos(t) * r; label(x, W / 2 + Math.sin(t) * r, a[1], a[2], x < W / 2);
      });
    }
  }

  function loop() {
    cancelAnimationFrame(raf);
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = () => {
      const on = !$('#tc-panel')?.hidden && $('#tc-radar-box')?.open; if (!on) return;
      sweep += 0.03; draw(); if (!reduce) raf = requestAnimationFrame(tick);
    };
    tick();
  }

  const stage = (n) => n >= 90 ? '각별함' : n >= 70 ? '애착' : n >= 50 ? '신뢰' : n >= 30 ? '익숙함' : '서먹함';

  function render() {
    const body = $('#tc-body'); if (!body) return;
    const st = chatStore();
    // 고른 설정이 상태창에 반영됐으면 예약을 지운다
    if (state && ((st.mode && st.mode === state.mode) || (st.bond && st.bond === state.bond))) {
      if (st.mode === state.mode) delete st.mode;
      if (st.bond === state.bond) delete st.bond;
      saveStore();
    }
    const mode = st.mode || state?.mode || '정규', bond = st.bond || state?.bond || '하드 워크';
    document.querySelectorAll('#tc-gaming button').forEach(b => { const on = (b.dataset.on === '1') === settings().games; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    document.querySelectorAll('#tc-panel .tc-seg[data-key] button').forEach(b => {
      const on = b.dataset.v === (b.parentElement.dataset.key === 'mode' ? mode : bond);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    $('#tc-set-now').textContent = `${mode} · ${bond}`;
    $('#tc-set-note').textContent = st.mode || st.bond ? '다음 답장부터 적용돼요.' : '누르면 다음 답장부터 바뀌어요.';
    const alive = lost.map((x, i) => ({ ...x, i })).filter(x => !(st.gone || []).includes(x.key));
    $('#tc-lost-n').textContent = alive.length ? `${alive.length}개` : '없음';
    $('#tc-lost').innerHTML = alive.length ? alive.map(x => { const told = (st.told || []).includes(x.key); return `<div class="tc-mem"><b>${esc(x.who)}</b><p>${esc(x.what)}</p><div><button type="button" data-k="told" data-i="${x.i}" class="${told ? 'on' : ''}" aria-pressed="${told}">얘기해 줬음</button><button type="button" data-k="gone" data-i="${x.i}">지우기</button></div></div>`; }).join('') + '<p class="tc-dim">여기 있는 동안은 대화가 길어져도 봇이 안 잊어요.</p>' : '<p class="tc-dim">누군가 죽었다 깨어나면 여기에 적혀요.</p>';
    $('#tc-kept-n').textContent = kept.length ? `기록 ${kept.length}개` : '';
    $('#tc-kept').innerHTML = kept.map(k => `<p><b>${k[0]}분기</b> ${esc(k[1])}</p>`).join('');
    const memo = $('#tc-memo'); if (document.activeElement !== memo) memo.value = st.memo || '';
    $('#tc-dice-text').textContent = lastDice ? `🎲 d20 ${lastDice.d20} · d100 ${lastDice.d100}` : '🎲 —';
    if (!state) { $('#tc-when').textContent = ''; body.innerHTML = '<p class="tc-dim">아직 상태창이 없어요. 첫 답장이 오면 채워져요.</p>'; return; }
    const s = state; const pct = Math.max(0, Math.min(100, parseInt(s.pct, 10) || 0));
    const hpNum = parseInt(s.hp, 10); const hpPct = Number.isFinite(hpNum) ? Math.max(0, Math.min(100, hpNum)) : 0;
    const quiet = !s.warn || /^없음|^none/i.test(s.warn);
    const ch = changes(prev, s);
    $('#tc-when').textContent = `Q${s.q} · D-${s.d} · ${s.time}`;
    body.innerHTML = `
      <div class="tc-row tc-place"><span>${esc(s.moon)}</span><span class="tc-dim">${esc(s.weather)}</span></div>
      ${ch.length ? `<div class="tc-diff">${ch.map(([t, up]) => `<span class="${up ? 'up' : 'dn'}">${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="tc-meter"><div class="tc-row"><span>할당량</span><span><b class="tc-o">₡${esc(s.sold)}</b> / ₡${esc(s.goal)}</span></div><div class="tc-bar"><i style="width:${pct}%"></i></div>
        <div class="tc-row tc-dim"><span>함선 고철 ₡${esc(s.scrap)}</span><span>가진 돈 ₡${esc(s.credits)}</span></div></div>
      <div class="tc-meter"><div class="tc-row"><span>나 <span class="tc-dim">${esc(s.loc)}</span></span><b>${String(s.hp).includes('☠') ? '사망' : '체력 ' + esc(s.hp)}</b></div><div class="tc-bar tc-g"><i style="width:${hpPct}%"></i></div>
        <div class="tc-row tc-dim"><span>${esc(s.stamina)} · 공포 ${esc(s.fear)}</span><span>${esc(s.weight)}lb</span></div>
        <div class="tc-inv">${s.inv.filter(x => !/^[—-]?$/.test(x)).map(x => `<span>${esc(x)}</span>`).join('')}${(n => n ? `<span class="no">빈칸 ${n}</span>` : '')(s.inv.filter(x => /^[—-]?$/.test(x)).length)}${/^(없음|none|—|-)?$/i.test(String(s.util || '').trim()) ? '' : `<span class="tc-u">${esc(s.util)}</span>`}</div></div>
      ${s.crew.map(c => { const n = parseInt(c.aff, 10); const has = Number.isFinite(n) && !c.dead; return `<div class="tc-crew${c.lost ? ' lost' : ''}${c.dead ? ' dead' : ''}">
        <div class="tc-row"><span><b style="color:${c.color}">${esc(c.name)}</b> <span class="tc-dim">${esc(c.loc)}</span></span><span>${c.dead ? '사망' : c.lost ? '신호 없음' : '체력 ' + esc(c.hp)}${has ? ` <span class="tc-h">${stage(n)} ${n}</span>` : ''}</span></div>
        ${has ? `<div class="tc-bar tc-p"><i style="width:${Math.max(0, Math.min(100, n))}%"></i></div>` : ''}</div>`; }).join('')}
      <div class="tc-row tc-dim"><span>단서 ${esc(s.clue)}</span><span>의뢰 ${esc(s.mission)}</span></div>
      ${quiet ? '' : `<div class="tc-warn">${esc(s.warn)}</div>`}`;
  }

  function showPanel(on) {
    const fab = $('#tc-fab'), panel = $('#tc-panel');
    if (fab) { fab.hidden = !on; place(fab, 'fab'); }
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
      const body = el.innerHTML.replace(/[⟦\[]{1,2}\s*(?:STATUS|ROUTE|LANDING|GET|DROP|REPORT|RADAR|ENCOUNTER|ENDING|FINAL|CONTRACT|GAME|LOST|RECORD|상태|경로|착륙)[^⟧\]]*[⟧\]]{1,2}/gi, '').replace(/⟦[^⟧]*⟧/g, '');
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
    new MutationObserver(() => { clearTimeout(restoreTimer); restoreTimer = setTimeout(() => { restoreTranslated(); decorate(); }, 150); })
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
    ['☕ 곁에 앉기', '지금 가까이 있는 크루 옆에 가서 말없이 앉는다.'],
  ];
  const ACTIONS_EN = [
    ['🖥️ Terminal', 'I go to the terminal and bring up the route screen.'],
    ['🖐️ Grab', 'I pick up the most valuable-looking scrap in front of me.'],
    ['🔍 Scan', 'I turn on the scanner and scan the area.'],
    ['🫥 Hide', 'I duck behind the nearest cover and hold my breath.'],
    ['🏃 Run', 'I sprint for the nearest exit without looking back.'],
    ['🚀 Take off', 'I tell Ray we need to take off right now.'],
    ['☕ Sit with', 'I go and sit down beside whoever is nearest, without saying anything.'],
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
    bar.innerHTML = ACTIONS.map(([l], i) => `<button type="button" data-i="${i}">${l}</button>`).join('') +
      `<button type="button" id="tc-moon-btn" aria-expanded="false">🌙 위성</button>` +
      `<div id="tc-moons" hidden>${moons.map(([no, nm]) => `<button type="button" data-no="${no}" data-nm="${nm}">${no} ${MOONS.find(x => x[0] === no)[1]}</button>`).join('')}</div>`;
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
      const game = e.target.closest('.tc-game, .custom-tc-game');
      if (game) { playGame(game, ...gameInfo(game), !!e.target.closest('.tc-game-dice')); return; }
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
    applyPrompt(); syncSettings();
  }

  // ───── 퀵리플라이 세트 만들기 (QR 목록에서 켜고 끌 수 있게) ─────
  const QR_ACT = 'THE COMPANY 행동', QR_MOON = 'THE COMPANY 위성';
  // Only the exact set created by this running extension can be resumed.
  // A persisted name is a warning after reload, never proof of ownership.
  const qrJobs = new Map();
  let qrBusy = false;
  const qrRows = set => set?.qrList?.map(({ id, label, message, title }) => ({ id, label, message, title }));
  const matchesQr = (item, expected) => item && expected && item.label === expected.label &&
    item.message === expected.message && item.title === expected.title;
  async function makeQrSets(force) {
    const api = globalThis.quickReplyApi;
    if (!force || qrBusy || typeof api?.listSets !== 'function') return false;
    qrBusy = true;
    const send = t => `/send ${t.replace(/\|/g, '｜')} | /trigger`;
    const plans = [
      [QR_ACT, ACTIONS.map(([label], i) => ({ label, message: send(ACTIONS_EN[i][1]), title: ACTIONS_EN[i][1] }))],
      [QR_MOON, MOONS.map(([no, nm], i) => ({ label: `${no} ${nm}`, message: send(`I set the course for ${no}-${MOONS_EN[i][1]}.`), title: `${nm}(으)로 이동` }))],
    ];
    const exists = name => api.listSets().some(x => (x?.name ?? x) === name);
    const active = (name,job) => api.getSetByName?.(name) === job.set &&
      JSON.stringify(qrRows(job.set)) === job.snapshot;
    const mark = () => {
      const s = settings();
      s.qrPending = [...new Set([...(s.qrPending ?? []), ...qrJobs.keys()])];
      s.qrInit = false;
      ctx().saveSettingsDebounced();
    };
    const readDisk = async () => {
      const res = await fetch('/api/settings/get', {method:'POST', headers:ctx().getRequestHeaders(), body:'{}', cache:'no-store'});
      if (!res.ok) throw Error('QR storage unavailable');
      const disk = (await res.json()).quickReplyPresets;
      if (!Array.isArray(disk)) throw Error('Missing QR storage');
      return disk;
    };
    // Never adopt a set found by name after an asynchronous failure.
    const reconcile = async (name,job) => {
      const copies = (await readDisk()).filter(x => x?.name === name);
      const current = api.getSetByName?.(name);
      if (!job.set) return !current && !exists(name) && !copies.length ? 'absent' : 'blocked';
      if (current !== job.set || !active(name,job) || job.snapshot !== '[]' ||
          JSON.stringify(current) !== job.empty) return 'blocked';
      // The server may have committed the first write before the connection failed.
      if (copies.length && (copies.length !== 1 || JSON.stringify(copies[0]) !== job.empty)) return 'blocked';
      return 'resume';
    };
    try {
      for (const [name, plan] of plans) {
        let job = qrJobs.get(name);
        if (job?.initial) {
          const status = await reconcile(name,job);
          if (status === 'blocked') return false;
          if (status === 'absent') { qrJobs.delete(name); job = null; }
          else job.initial = false;
        }
        if (!job && exists(name)) {
          if (settings().qrPending?.includes(name)) return false;
          continue; // user-owned, including empty sets
        }
        if (!job) {
          if (typeof api.getSetByName === 'function') {
            const disk = await readDisk();
            if (disk.some(x=>x?.name===name) || exists(name) || api.getSetByName(name)) return false;
          }
          job = { initial:true, set:null, snapshot:'[]' };
          qrJobs.set(name,job);
          mark();
          try {
            // ST 1.20.1 registers the new object synchronously, then awaits its first save.
            const creating = api.createSet(name,{});
            const registered = api.getSetByName?.(name);
            if (Array.isArray(registered?.qrList) && !registered.qrList.length) {
              job.set = registered;
              job.empty = JSON.stringify(registered);
            }
            const created = await creating;
            if (created !== job.set || !job.set || !active(name,job)) return false;
            job.initial = false;
          } catch (error) {
            // Keep the job pending even if the read also fails. Retry rechecks both sides.
            await reconcile(name,job);
            throw error;
          }
        }
        if (!active(name,job)) return false;
        const list = job.set.qrList;
        if (list.length > plan.length || !list.every((row,i)=>matchesQr(row,plan[i]))) return false;
        while (list.length < plan.length) {
          const i = list.length, { label, message, title } = plan[i];
          if (!active(name,job)) return false;
          try {
            await api.createQuickReply(name,label,{message,title});
          } finally {
            // A provider can insert the row before reporting an error.
            if (list.length === i+1 && matchesQr(list[i],plan[i]) &&
                JSON.stringify(qrRows(job.set).slice(0,i)) === job.snapshot) {
              job.snapshot = JSON.stringify(qrRows(job.set));
            }
          }
          if (list.length !== i+1 || !active(name,job)) return false;
        }
        if (typeof job.set.save !== 'function' || await job.set.save() === false || !active(name,job)) return false;
      }
      if (!qrJobs.size) return false;
      // QuickReplySet.save may resolve on an HTTP error. Verify the saved definitions independently.
      const disk = await readDisk();
      if (settings().qrPending?.some(name => !qrJobs.has(name))) return false;
      for (const [name,job] of qrJobs) {
        const copies = disk.filter(x => x?.name === name);
        if (job.initial || !active(name,job) || copies.length !== 1 || JSON.stringify(qrRows(copies[0])) !== job.snapshot) return false;
      }
      const s = settings();
      delete s.qrPending;
      s.qrInit = true;
      ctx().saveSettingsDebounced();
      qrJobs.clear();
      syncSettings();
      return true;
    } catch (e) { console.error('[THE COMPANY Companion] QR 세트 생성 실패', e); return false; }
    finally { qrBusy = false; }
  }

  // ───── 설정 화면 ─────
  const OPTIONS = [
    ['봇에게 전하기', [
      ['inject', '숫자 기억', '돈, 체력, 가방을 매 턴 짚어 줘요.|끄면 숫자가 점점 틀어질 수 있어요.', 1],
      ['dice', '판정 주사위', '성패와 괴물 등장을 주사위로 정해요.|끄면 AI가 알아서 정해요.', 1],
      ['games', '미니게임', '위험한 순간에 게임 카드가 떠요.|끄면 카드 없이 주사위로 정해요.']]],
    ['화면에 보이기', [
      ['panel', '📡 함선 패널', '크루, 레이더, 난이도, 메모를 봐요.|끄면 📡 버튼이 사라져요.'],
      ['bar', '행동 버튼', '입력창 위에 줍기, 숨기 버튼을 둬요.|퀵리플라이를 쓰면 꺼도 돼요.'],
      ['draw', '상태창 대신 그리기', '상태창이 글자로 깨지면 고쳐 그려요.|평소엔 아무 일도 안 해요.', 1]]],
  ];
  function addSettings() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host || document.getElementById('tc-settings')) return;
    const box = document.createElement('div');
    box.id = 'tc-settings';
    // 문장마다 한 줄씩. 좁은 화면에서도 말이 중간에 끊기지 않게
    const lines = (t) => t.split('|').map(x => `<span>${x}</span>`).join('');
    const row = ([k, name, note, rec]) => `<label class="tc-opt"><span><b>${name}${rec ? '<em>켜 두기 추천</em>' : ''}</b><small>${lines(note)}</small></span><input type="checkbox" role="switch" data-k="${k}"><i class="tc-sw" aria-hidden="true"></i></label>`;
    box.innerHTML = `
      <div class="inline-drawer">
        <div class="inline-drawer-toggle inline-drawer-header">
          <span class="tc-name"><b>THE COMPANY</b><small id="tc-now"></small></span>
          <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content">
          <div class="tc-sheet">
            <p class="tc-intro">${lines('THE COMPANY 봇과 같이 쓰는 확장이에요.|숫자 기억, 주사위, 미니게임을 맡아요.|잘 모르겠으면 그대로 두면 돼요.')}</p>
            ${row(['enabled', '확장 사용', 'THE COMPANY 봇에서만 움직여요.'])}
            <div class="tc-opts">${OPTIONS.map(([t, list]) => `<div class="tc-group"><h4>${t}</h4>${list.map(row).join('')}</div>`).join('')}</div>
            <p>${lines('패널은 윗줄을 잡고 끌면 옮겨져요.|📡 버튼도 끌어서 옮길 수 있어요.')}</p>
          </div>
        </div>
      </div>`;
    host.append(box);
    const qr = document.createElement('button');
    qr.style.cssText = 'width:100%;white-space:normal;overflow-wrap:anywhere;height:auto';
    qr.type = 'button'; qr.className = 'menu_button'; qr.textContent = 'QR 만들기 · 중단된 작업 재시도';
    qr.onclick = async () => {
      qr.disabled = true;
      try { qr.textContent = await makeQrSets(true) ? 'QR 목록에서 사용할 세트를 켜 주세요' : '기존 세트 또는 저장 미확인 · QR 목록 확인 후 재시도'; }
      finally { qr.disabled = false; }
    };
    box.querySelector('.tc-sheet').append(qr);
    box.querySelectorAll('input[data-k]').forEach(inp => {
      inp.addEventListener('change', () => { settings()[inp.dataset.k] = inp.checked; ctx().saveSettingsDebounced(); refresh(); });
    });
    syncSettings();
  }
  // 📡 패널에서 바꾼 것도 설정 칸에 바로 보이게
  function syncSettings() {
    const box = document.getElementById('tc-settings'); if (!box) return;
    const s = settings();
    box.querySelectorAll('input[data-k]').forEach(i => { i.checked = !!s[i.dataset.k]; if (i.dataset.k !== 'enabled') i.disabled = !s.enabled; });
    box.classList.toggle('off', !s.enabled);
    const now = box.querySelector('#tc-now'), on = isActive();
    now.textContent = !s.enabled ? '꺼 뒀어요' : on ? '이 대화에서 작동 중' : '봇과 대화하면 켜져요'; now.classList.toggle('on', on);
  }

  function init() {
    const c = ctx();

    const ev = c.event_types || c.eventTypes;
    addSettings();
    roll();
    for (const name of ['CHAT_CHANGED', 'MESSAGE_RECEIVED', 'MESSAGE_EDITED', 'MESSAGE_DELETED', 'MESSAGE_SWIPED', 'MESSAGE_UPDATED', 'CHARACTER_MESSAGE_RENDERED', 'MORE_MESSAGES_LOADED']) {
      if (ev[name]) c.eventSource.on(ev[name], () => { if (name === 'CHAT_CHANGED') redo = false; setTimeout(refresh, 0); setTimeout(drawFallback, 120); setTimeout(decorate, 160); });
    }
    if (ev.GENERATION_STARTED) {
      c.eventSource.on(ev.GENERATION_STARTED, (type, _opts, dryRun) => {
        if (dryRun) return;
        phase = type === 'impersonate' ? 'ghost' : type === 'quiet' ? 'idle' : 'reply';
        redo = type === 'swipe' || type === 'regenerate';
        if (!isActive()) return;
        if (settings().dice && phase === 'reply') roll();
        readLatest(); applyPrompt(); render();
      });
      for (const name of ['GENERATION_ENDED', 'GENERATION_STOPPED']) if (ev[name]) c.eventSource.on(ev[name], () => { phase = 'idle'; redo = false; readLatest(); applyPrompt(); });
    }
    refresh();
  }

  const start = () => { try { init(); } catch (e) { console.error('[THE COMPANY Companion]', e); } };
  const c0 = SillyTavern.getContext();
  const ev0 = c0.event_types || c0.eventTypes;
  if (ev0 && ev0.APP_READY) c0.eventSource.once ? c0.eventSource.once(ev0.APP_READY, start) : c0.eventSource.on(ev0.APP_READY, start);
  else jQuery(start);
})();
