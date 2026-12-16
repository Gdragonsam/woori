/**
 * 우리 반 학급 운영 웹앱 v2 화면
 * index.html의 기존 화면 코드 뒤에 실려서, 메뉴 틀(navItems·shell·go)을 바꾸고 새 화면을 더합니다.
 * - 상위·하위 메뉴(시트 '메뉴이름'의 순서·이름·보이기)
 * - 학생: 마음 체크인·체크아웃, 내 마음 달력, 선생님께 할 말이 있어요, 알림장, 자리표(이름만), 미덕 카드 그림
 * - 교사: 홈 대시보드(오늘의 주의 학생), 감정체크, 제출현황, 진로탐험, 설정(일반·메뉴·안전)
 */

const MOOD_TXT = { 5: '아주 좋아요', 4: '좋아요', 3: '그저 그래요', 2: '안 좋아요', 1: '아주 안 좋아요' };
const MOOD_ICON = { 5: 'ti-mood-crazy-happy', 4: 'ti-mood-smile', 3: 'ti-mood-empty', 2: 'ti-mood-sad', 1: 'ti-mood-cry' };
const MOOD_COLOR = { 5: '#97C459', 4: '#C0DD97', 3: '#F1EFE8', 2: '#F5C4B3', 1: '#F09595' };
const CAREER_APP = { sFriend: 'friend', sMbti: 'mbti', sRiasec: 'riasec', sStrength: 'strength', sValue: 'value', sJob: 'job', sPortfolio: 'portfolio', tFriend: 't-friend', tCareerStatus: 't-career', tCareerPdf: 't-pdf' };

function speak(t) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t)); u.lang = 'ko-KR'; u.rate = .95; speechSynthesis.speak(u); }
  catch (e) { toast('이 기기에서는 읽어 주기를 쓸 수 없어요.'); }
}
function ti(name, extra) { return '<i class="ti ' + name + '" aria-hidden="true"' + (extra ? ' ' + extra : '') + '></i>'; }
function menuTree() { const u = S.user; return ((u && u.settings && u.settings.menuTree) || {})[u && u.role === 't' ? 't' : 's'] || []; }
function menuVisible(key) { return menuTree().some(t => t.key === key || t.subs.some(x => x.key === key)); }
async function refreshMe() { S.user = await call('me'); }
const GAS_MODE = !!(window.APP_CONFIG || {}).gas;   // 앱스 스크립트만으로 실행 중
function stopPoll() { if (S.poll) { clearInterval(S.poll); S.poll = null; } }

/* ════════════ 늦게 온 응답 막기 ════════════
 * 서버가 느릴 때 메뉴를 빨리 바꾸면, 앞 화면의 응답이 늦게 도착해 지금 화면을 덮거나
 * 사라진 칸에 글을 쓰려다 오류가 나요. 메뉴를 바꾸면 앞 화면의 응답은 버려요. */
S.navSeq = 0;
const _callV1 = call;
call = async function (action, p) {
  const seq = S.navSeq;
  const r = await _callV1(action, p);
  if (seq && seq !== S.navSeq) throw new Error('STALE');
  return r;
};
const _toastV1 = toast;
toast = function (m) { if (m === 'STALE') return; return _toastV1(m); };

/* ════════════ 메뉴 틀 ════════════ */
navItems = function () { return menuTree().map(t => [t.key, t.name]); };

shell = function (view) {
  const u = S.user, s = u.settings;
  $('#app').innerHTML = '<header class="top"><div class="in"><span class="brand">🏫 ' + esc(s.grade + '학년 ' + s.klass + '반') + '</span><span class="muted small">' + esc(u.name) + '</span><span style="flex:1"></span>' +
    (u.role === 's' ? '<button class="sm ghost" id="bSpeakAll" title="화면 읽어 주기">' + ti('ti-volume') + '</button>' : '') +
    '<button class="sm" id="bOut">로그아웃</button></div><nav class="tabs" id="nav"></nav><div id="subnav"></div></header><div id="bannerBox"></div><div class="wrap" id="main"></div>' +
    (u.role === 's' && s.msgOn ? '<button class="fab" id="fabMsg">' + ti('ti-message-heart') + ' 선생님께 할 말이 있어요</button>' : '');
  $('#bOut').onclick = () => { stopPoll(); logout(); };
  if ($('#fabMsg')) $('#fabMsg').onclick = () => openTeacherMsg();
  if ($('#bSpeakAll')) $('#bSpeakAll').onclick = () => speak(($('#main').innerText || '').slice(0, 600));
  go(view || (u.role === 't' ? 'tHome' : 'sHome'));
};

go = function (view, arg) {
  stopPoll();
  const seq = ++S.navSeq;
  if (view === 'sSend') view = 'sVirtue';
  const tr = menuTree();
  let top = tr.find(t => t.key === view || t.subs.some(x => x.key === view));
  if (!top) { top = tr[0]; view = top ? top.key : view; }
  if (top && top.key === view && top.subs.length) view = top.subs[0].key;
  S.view = view; S.top = top && top.key;
  $('#nav').innerHTML = tr.map(t => '<button data-v="' + t.key + '" class="' + (top && t.key === top.key ? 'on' : '') + '">' + esc(t.name) + '</button>').join('');
  $$('#nav button').forEach(b => b.onclick = () => go(b.dataset.v));
  $('#subnav').innerHTML = top && top.subs.length > 1 ? '<div class="sub">' + top.subs.map(x => '<button data-v="' + x.key + '" class="' + (x.key === view ? 'on' : '') + '">' + esc(x.name) + '</button>').join('') + '</div>' : '';
  $$('#subnav button').forEach(b => b.onclick = () => go(b.dataset.v));
  loading();
  const fn = VIEWS[view];
  if (!fn) { $('#main').innerHTML = '<div class="card">이 메뉴는 준비 중이에요.</div>'; return; }
  Promise.resolve(fn(arg)).catch(e => {
    if (e.message === 'LOGIN' || e.message === 'STALE' || seq !== S.navSeq) return;   // 이미 다른 메뉴로 옮겼으면 조용히
    $('#main').innerHTML = '<div class="card">⚠️ ' + esc(e.message) + '</div>';
  });
};

/* ════════════ 학생: 선생님께 할 말이 있어요 ════════════ */
function openTeacherMsg() {
  const st = { topic: '', urgency: '오늘 안에' };
  const topics = ['친구', '공부', '몸', '집', '기타', '말하고 싶지 않아요'];
  const urg = [['지금 바로', '지금 바로 이야기하고 싶어요'], ['오늘 안에', '오늘 안에'], ['천천히', '천천히 괜찮아요']];
  const m = modal('<h2>' + ti('ti-message-heart') + ' 선생님께 할 말이 있어요</h2>' +
    '<p class="muted small">선생님만 볼 수 있어요. 네가 위험하다고 느끼면 선생님이 다른 선생님과 함께 도울 수 있어요.</p>' +
    '<h3>무엇에 대한 이야기예요?</h3><div class="chips" id="mtTopic">' + topics.map(t => '<span class="chip" data-t="' + t + '">' + t + '</span>').join('') + '</div>' +
    '<h3 style="margin-top:14px">언제 이야기하고 싶어요?</h3><div class="chips" id="mtUrg">' + urg.map(([k, l]) => '<span class="chip ' + (k === st.urgency ? 'on' : '') + '" data-u="' + k + '">' + l + '</span>').join('') + '</div>' +
    '<h3 style="margin-top:14px">하고 싶은 말 <span class="muted small">(안 써도 돼요)</span></h3><textarea id="mtText" maxlength="500" placeholder="쓰지 않으면 \'선생님과 이야기하고 싶어요\'로 보내져요."></textarea>' +
    '<div class="row" style="justify-content:flex-end;margin-top:10px"><button data-close>닫기</button><button class="pri" id="mtGo">보내기</button></div>', { sticky: true });
  $$('#mtTopic .chip', m.el).forEach(c => c.onclick = () => { $$('#mtTopic .chip', m.el).forEach(x => x.classList.remove('on')); c.classList.add('on'); st.topic = c.dataset.t; });
  $$('#mtUrg .chip', m.el).forEach(c => c.onclick = () => { $$('#mtUrg .chip', m.el).forEach(x => x.classList.remove('on')); c.classList.add('on'); st.urgency = c.dataset.u; });
  $('#mtGo', m.el).onclick = async () => {
    $('#mtGo', m.el).disabled = true;
    try {
      await call('sendTeacherMsg', { topic: st.topic || '기타', urgency: st.urgency, text: $('#mtText', m.el).value });
      m.close();
      modal('<div class="center"><div style="font-size:48px">💌</div><h2>선생님께 보냈어요</h2><p class="muted">선생님이 읽으면 \'내가 보낸 말\'에서 알 수 있어요.</p><button class="pri" data-close>확인</button></div>');
    } catch (e) { toast(e.message); $('#mtGo', m.el).disabled = false; }
  };
}

/* ════════════ 학생: 홈 (오늘의 마음 카드) ════════════ */
const _sHome = VIEWS.sHome;
VIEWS.sHome = async () => {
  await _sHome();
  if (!menuVisible('sMood')) return;
  let m;
  try { m = await call('moodToday'); } catch (e) { return; }
  const card = document.createElement('div');
  card.className = 'card';
  const face = x => '<i class="ti ' + MOOD_ICON[x.mood] + '"></i>';
  let html = '<div class="row between"><h3 style="margin:0">' + ti('ti-heart') + ' 오늘 내 마음</h3><button class="speak" id="hmSpeak">' + ti('ti-volume') + ' 읽어 주기</button></div>';
  if (m.checkinOn && !m.in) html += '<p>아직 체크인을 안 했어요. 지금 기분은 어때요?</p><button class="pri" id="hmGo">체크인 하기</button>';
  else {
    html += '<div class="moodcard">' + (m.in ? '<div>' + face(m.in) + ' <b>아침</b> ' + esc(MOOD_TXT[m.in.mood]) + (m.in.words.length ? ' · ' + esc(m.in.words.join(', ')) : '') + '</div>' : '') +
      (m.out ? '<div>' + face(m.out) + ' <b>하교 전</b> ' + esc(MOOD_TXT[m.out.mood]) + '</div>' : '') + '</div>';
    if (m.checkoutOn && !m.out && m.now >= m.open) html += '<button class="pri" id="hmGo" style="margin-top:8px">체크아웃 하기</button>';
  }
  card.innerHTML = html;
  $('#main').prepend(card);
  if ($('#hmGo')) $('#hmGo').onclick = () => go('sMood');
  $('#hmSpeak').onclick = () => speak(card.innerText);
};

/* ════════════ 학생: 마음 체크인 · 체크아웃 ════════════ */
VIEWS.sMood = async (force) => {
  const m = await call('moodToday');
  let kind = force || (m.checkinOn && !m.in ? 'in' : (m.checkoutOn && !m.out && m.now >= m.open ? 'out' : ''));
  if (!kind) {
    const line = (lab, x) => x ? '<p style="font-size:17px">' + ti(MOOD_ICON[x.mood]) + ' <b>' + lab + '</b> ' + esc(MOOD_TXT[x.mood]) + (x.words.length ? ' · ' + esc(x.words.join(', ')) : '') + (x.note ? '<br><span class="muted">' + esc(x.note) + '</span>' : '') + '</p>' : '';
    $('#main').innerHTML = '<div class="card center"><div style="font-size:48px">🌈</div><h2>오늘 마음을 기록했어요</h2>' + line('체크인', m.in) + line('체크아웃', m.out) +
      (!m.out && m.checkoutOn ? '<p class="muted">체크아웃은 ' + esc(m.open) + '부터 할 수 있어요.</p>' : '') +
      '<div class="row" style="justify-content:center">' + (m.in ? '<button id="reIn">체크인 고치기</button>' : '') + (m.out ? '<button id="reOut">체크아웃 고치기</button>' : '') + '</div></div>';
    if ($('#reIn')) $('#reIn').onclick = () => VIEWS.sMood('in');
    if ($('#reOut')) $('#reOut').onclick = () => VIEWS.sMood('out');
    return;
  }
  const prev = kind === 'in' ? m.in : m.out;
  const st = { mood: prev ? prev.mood : 0, group: prev ? prev.group : '', words: prev ? prev.words.slice() : [], reason: prev ? prev.reason : '', note: prev ? prev.note : '', open: prev ? prev.group : '' };
  const title = kind === 'in' ? '체크인 · 아침 마음' : '체크아웃 · 오늘 하루 마음';
  const draw = () => {
    const order = st.mood >= 4 ? ['신남', '편안', '지침', '불편'] : (st.mood && st.mood <= 2 ? ['지침', '불편', '신남', '편안'] : null);
    const groups = order ? m.groups.slice().sort((a, b) => (order.indexOf(a.key) + 9) % 9 - (order.indexOf(b.key) + 9) % 9) : m.groups;
    $('#main').innerHTML = '<div class="card"><div class="row between"><h2 style="margin:0">' + ti('ti-heart') + ' ' + title + '</h2><button class="speak" id="mSpeak">' + ti('ti-volume') + ' 읽어 주기</button></div>' +
      (kind === 'in' && m.now > m.close ? '<p class="muted small">체크인 시간(' + esc(m.close) + ')이 지났지만 지금 해도 괜찮아요.</p>' : '') +
      '<h3 style="margin-top:12px">1. 지금 기분을 골라요</h3><div class="faces">' + [5, 4, 3, 2, 1].map(x => '<button data-m="' + x + '" class="' + (st.mood === x ? 'on' : '') + '">' + ti(MOOD_ICON[x]) + MOOD_TXT[x] + '</button>').join('') + '</div></div>' +
      (st.mood ? '<div class="card"><h3>2. 어떤 마음에 가까워요? <span class="muted small">단어는 2개까지, 몰라도 괜찮아요</span></h3><div class="mgroups">' + groups.map(g => '<div class="mgroup ' + (st.open === g.key ? 'on' : '') + '" data-g="' + esc(g.key) + '" style="background:' + esc(g.color) + '22"><b style="color:' + esc(g.color) + '">' + esc(g.name) + '</b>' +
        (st.open === g.key ? '<div class="mwords">' + g.words.map(w => '<span class="mword ' + (st.words.indexOf(w.w) >= 0 ? 'on' : '') + '" data-w="' + esc(w.w) + '" title="' + esc(w.mean) + '">' + esc(w.pic || '') + ' ' + esc(w.w) + '</span>').join('') + '<span class="mword" data-dunno="' + esc(g.key) + '">잘 모르겠어요</span></div>' : '<span class="muted small">' + esc(g.words.map(w => w.w).join(' · ')) + '</span>') + '</div>').join('') + '</div>' +
        (st.words.length ? '<p class="small">고른 마음: <b>' + esc(st.words.join(', ')) + '</b></p>' : (st.group ? '<p class="small">고른 무리: <b>' + esc((m.groups.find(g => g.key === st.group) || {}).name || '') + '</b></p>' : '')) + '</div>' +
        '<div class="card"><h3>3. ' + (kind === 'in' ? '왜 그런지 골라 볼까요?' : '오늘 좋았던 일이 있었나요?') + ' <span class="muted small">(안 해도 돼요)</span></h3>' +
        (kind === 'in' ? '<div class="chips" id="mReason">' + m.reasons.map(r => '<span class="chip ' + (st.reason === r ? 'on' : '') + '" data-r="' + r + '">' + r + '</span>').join('') + '</div>' : '') +
        '<div class="row" style="margin-top:10px"><input id="mNote" maxlength="100" style="flex:1;min-width:200px" placeholder="한 줄로 적어도 좋아요" value="' + esc(st.note) + '">' + (window.webkitSpeechRecognition || window.SpeechRecognition ? '<button id="mMic" title="말로 하기">' + ti('ti-microphone') + '</button>' : '') + '</div>' +
        '<button class="pri bigbtn" id="mSave" style="width:100%;padding:14px;margin-top:12px;font-size:17px">' + (kind === 'in' ? '체크인 했어요' : '체크아웃 했어요') + '</button></div>' : '');
    $$('.faces button').forEach(b => b.onclick = () => { st.mood = Number(b.dataset.m); draw(); });
    $$('.mgroup').forEach(b => b.onclick = e => { if (e.target.closest('.mword')) return; st.open = st.open === b.dataset.g ? '' : b.dataset.g; draw(); });
    $$('.mword[data-w]').forEach(b => b.onclick = () => {
      const w = b.dataset.w, k = st.words.indexOf(w);
      if (k >= 0) st.words.splice(k, 1); else if (st.words.length >= 2) return toast('2개까지 고를 수 있어요.'); else st.words.push(w);
      st.group = st.open; draw();
    });
    $$('.mword[data-dunno]').forEach(b => b.onclick = () => { st.group = b.dataset.dunno; st.words = []; st.open = ''; draw(); });
    $$('#mReason .chip').forEach(c => c.onclick = () => { st.reason = st.reason === c.dataset.r ? '' : c.dataset.r; draw(); });
    if ($('#mNote')) $('#mNote').oninput = e => st.note = e.target.value;
    $('#mSpeak').onclick = () => speak($('#main').innerText);
    if ($('#mMic')) $('#mMic').onclick = () => {
      try {
        const R = new (window.SpeechRecognition || window.webkitSpeechRecognition)(); R.lang = 'ko-KR';
        R.onresult = ev => { st.note = (st.note ? st.note + ' ' : '') + ev.results[0][0].transcript; $('#mNote').value = st.note; };
        R.start(); toast('말해 보세요…');
      } catch (e) { toast('이 기기에서는 말로 쓰기를 할 수 없어요.'); }
    };
    if ($('#mSave')) $('#mSave').onclick = async () => {
      $('#mSave').disabled = true;
      try {
        await call('saveCheck', { type: kind, mood: st.mood, group: st.group || st.open, words: st.words, reason: st.reason, note: st.note });
        const msg = st.mood >= 4 ? '좋은 마음을 친구들과 나눠 봐요!' : (st.mood === 3 ? '오늘도 천천히 함께해요.' : '말해 줘서 고마워요. 힘든 마음은 나누면 가벼워져요.');
        $('#main').innerHTML = '<div class="card center"><div style="font-size:52px">' + (st.mood >= 4 ? '🌞' : st.mood === 3 ? '🌤️' : '🫶') + '</div><h2>' + (kind === 'in' ? '체크인' : '체크아웃') + ' 했어요</h2><p>' + msg + '</p>' +
          (kind === 'out' && S.user.settings.msgOn ? '<h3>선생님께 할 말이 있나요?</h3><div class="row" style="justify-content:center"><button class="pri" id="mYes">있어요</button><button id="mNo">없어요</button></div>' : '<button class="pri" id="mNo">처음으로</button>') + '</div>';
        if ($('#mYes')) $('#mYes').onclick = () => openTeacherMsg();
        $('#mNo').onclick = () => go('sHome');
      } catch (e) { toast(e.message); $('#mSave').disabled = false; }
    };
  };
  draw();
};

/* ════════════ 학생: 내 마음 달력 ════════════ */
VIEWS.sMoodCal = async () => {
  const d = await call('myMood');
  const gc = {}; d.groups.forEach(g => gc[g.key] = g.color);
  const by = {}; d.days.forEach(x => by[x.date] = x);
  const start = mondayOf(d.from);
  const cells = [];
  for (let i = 0; i < 35; i++) { const dt = new Date(start + 'T12:00:00'); dt.setDate(dt.getDate() + i); const y = dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2); if (y > d.today && i % 7 === 0) break; cells.push(y); }
  const half = (x, lab) => x ? '<div class="half" style="background:' + (gc[x.group] ? gc[x.group] + '55' : MOOD_COLOR[x.mood]) + '">' + lab + ' ' + x.mood + '</div>' : '<div class="half" style="background:#f4f3ef"></div>';
  $('#main').innerHTML = '<div class="card"><h2>' + ti('ti-calendar-heart') + ' 내 마음 달력</h2><p class="muted small">칸 위는 아침, 아래는 하교 전 마음이에요. 색은 마음 무리, 숫자는 기분(5 아주 좋아요 ~ 1 아주 안 좋아요)이에요.</p>' +
    '<div class="mcal">' + ['월', '화', '수', '목', '금', '토', '일'].map(x => '<div class="h">' + x + '</div>').join('') +
    cells.map(y => '<div class="d ' + (y > d.today || y < d.from ? 'out' : '') + (y === d.today ? ' today' : '') + '" data-d="' + y + '"><span>' + Number(y.slice(8)) + '</span>' + (by[y] ? half(by[y].in, '아침') + half(by[y].out, '하교') : '') + '</div>').join('') + '</div>' +
    '<div class="legend" style="margin-top:8px">' + d.groups.map(g => '<span><i style="background:' + g.color + '"></i>' + esc(g.name) + '</span>').join('') + '</div><div id="mcalInfo" style="margin-top:10px"></div></div>';
  $$('.mcal .d[data-d]').forEach(c => c.onclick = () => {
    const x = by[c.dataset.d]; if (!x) return;
    const ln = (lab, v) => v ? '<p>' + ti(MOOD_ICON[v.mood]) + ' <b>' + lab + '</b> ' + MOOD_TXT[v.mood] + (v.words ? ' · ' + esc(v.words) : '') + (v.note ? '<br><span class="muted">' + esc(v.note) + '</span>' : '') + '</p>' : '';
    $('#mcalInfo').innerHTML = '<div class="tip-box"><b>' + md(x.date) + '</b>' + ln('아침', x.in) + ln('하교 전', x.out) + '</div>';
  });
};

/* ════════════ 학생: 내가 보낸 말 ════════════ */
VIEWS.sMyMsgs = async () => {
  const list = await call('myMsgs');
  const st = { '보냄': '<span class="pill">보냄</span>', '읽음': '<span class="pill blue">선생님이 읽었어요</span>', '답함': '<span class="pill ok">선생님이 답했어요</span>' };
  $('#main').innerHTML = '<div class="card"><div class="row between"><h2 style="margin:0">' + ti('ti-message-heart') + ' 내가 보낸 말</h2>' + (S.user.settings.msgOn ? '<button class="pri" id="mmNew">새로 보내기</button>' : '') + '</div></div>' +
    (list.length ? list.map(x => '<div class="card"><div class="row between"><span class="muted small">' + esc(x.t.slice(5, 16)) + ' · ' + esc(x.topic) + ' · ' + esc(x.urgency) + '</span>' + (st[x.state] || '') + '</div><p style="white-space:pre-wrap">' + esc(x.text) + '</p>' +
      (x.reply ? '<div class="tip-box"><b>선생님</b> ' + esc(x.reply) + '</div>' : '') + '</div>').join('') : '<div class="card muted center">아직 보낸 말이 없어요.</div>');
  if ($('#mmNew')) $('#mmNew').onclick = () => openTeacherMsg();
};

/* ════════════ 학생: 알림장 ════════════ */
VIEWS.sNotice = async () => {
  const list = await call('myNotices');
  if (!list.length) { $('#main').innerHTML = '<div class="card center muted">최근 2주 동안의 알림장이 없어요.</div>'; return; }
  $('#main').innerHTML = list.map((n, i) => '<div class="card"><div class="row between"><h2 style="margin:0">' + ti('ti-notebook') + ' ' + md(n.date) + ' 알림장</h2><span class="row"><span class="muted small">' + n.checks.length + '/' + n.items.length + ' 확인</span><button class="speak" data-sp="' + i + '">' + ti('ti-volume') + ' 읽어 주기</button></span></div>' +
    n.items.map(it => '<label style="display:flex;gap:8px;align-items:flex-start;margin:8px 0;font-size:16px"><input type="checkbox" data-n="' + esc(n.id) + '" data-no="' + it.no + '" ' + (n.checks.indexOf(Number(it.no)) >= 0 ? 'checked disabled' : '') + ' style="width:22px;height:22px">' +
      '<span>' + (it.type && it.type !== '안내' ? '<span class="pill blue">' + esc(it.type) + '</span> ' : '') + esc(it.text) + (it.due ? ' <span class="pill warn">' + md(it.due) + '까지</span>' : '') + '</span></label>').join('') + '</div>').join('');
  $$('[data-n]').forEach(c => c.onchange = async () => { if (!c.checked) return; c.disabled = true; try { await call('checkNotice', { id: c.dataset.n, no: Number(c.dataset.no) }); toast('확인했어요.'); } catch (e) { toast(e.message); c.checked = false; c.disabled = false; } });
  $$('[data-sp]').forEach(b => b.onclick = () => { const n = list[Number(b.dataset.sp)]; speak(md(n.date) + ' 알림장. ' + n.items.map(it => it.no + '번. ' + it.text).join('. ')); });
};

/* ════════════ 학생: 자리표 (책상 배치도에 이름만) ════════════ */
VIEWS.sSeat = async () => {
  const d = await call('seatView');
  $('#main').innerHTML = '<div class="card"><h2>' + ti('ti-armchair') + ' 우리 반 자리표</h2><p class="muted small">내 자리는 색으로 표시돼요.</p><div id="seatArea"></div></div>';
  renderLayout($('#seatArea'), d.layout, { names: d.names, me: d.me, readOnly: true, plain: true, dir: d.seatDir, order: d.seatOrder });
};

/* ════════════ 학생: 미덕 통장 (점수 규칙 토글) ════════════ */
const _sVirtue = VIEWS.sVirtue;
VIEWS.sVirtue = async (tab) => {
  await _sVirtue(tab);
  const first = $('#main > .card');
  if (!first || $('#vRules')) return;
  const open = store.get('v_rules') === '1';
  const box = document.createElement('div');
  box.innerHTML = '<button id="vRules" class="ghost" style="width:100%;text-align:left;margin:-4px 0 10px;display:flex;gap:6px;align-items:center">' + ti('ti-help-circle') + ' 점수는 어떻게 쌓일까요? <span style="margin-left:auto">' + ti(open ? 'ti-chevron-up' : 'ti-chevron-down') + '</span></button>' +
    (open ? '<div class="card rules" style="margin-top:-4px"><table style="width:100%;border-collapse:collapse">' +
      [['내가 빛낸 미덕 적기 (하루 1번)', '+1'], ['친구 미덕 인정하기 (하루 3번): 친구는 빛낸 미덕', '+1'], ['친구 미덕 인정하기: 나는 찾은 미덕', '+1'], [ti('ti-diamond', 'style="color:#378ADD"') + ' 내가 처음 찾아낸 미덕이면 찾은 점수', '+2'], ['선생님이 인정해 준 미덕', '+1'], ['서로 다른 미덕 5개를 빛낼 때마다', '+5'], ['서로 다른 친구 5명의 미덕을 찾을 때마다', '+5']]
        .map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') +
      '</table><p class="muted small" style="margin:8px 0 0">진열장: 미덕마다 10점씩 쌓이면 씨앗 → 새싹 → 잎 → 꽃 → 열매로 자라요.' + (S.user.settings.couponOn ? '<br>쿠폰을 받는 점수는 쿠폰함에서 볼 수 있어요.' : '') + (S.user.settings.approvalOn ? '<br>선생님이 확인한 뒤에 점수가 들어가요.' : '') + '</p></div>' : '');
  first.after(box);
  $('#vRules').onclick = () => { store.set('v_rules', open ? '0' : '1'); VIEWS.sVirtue(tab); };
};

/* ════════════ 미덕 카드: 원본 그림 바로 보기 ════════════ */
const CARD_MEM = {};
const _showCardText = showCard;
showCard = async function (name) {
  const m = modal('<div class="cardimg" id="cimg"><div class="loading">카드를 불러오는 중…</div></div><div class="row" style="justify-content:center;margin-top:10px"><button id="cvSpeak">' + ti('ti-volume') + ' 다짐 읽어 주기</button><button id="cvBig">' + ti('ti-zoom-in') + ' 크게 보기</button><button data-close>닫기</button></div>');
  let data = CARD_MEM[name];
  if (!data) { try { const r = await call('cardImage', { virtue: name }); data = r && r.data; } catch (e) { data = null; } }
  if (!data) { m.close(); return _showCardText(name); }
  CARD_MEM[name] = data;
  $('#cimg', m.el).innerHTML = '<img src="' + data + '" alt="' + esc(name) + ' 미덕 카드">';
  $('#cvSpeak', m.el).onclick = async () => { const v = (await virtues()).find(x => x['미덕'] === name); speak(name + '. ' + String((v && v['다짐']) || '').replace(/\n/g, '. ')); };
  $('#cvBig', m.el).onclick = () => {
    const ov = document.createElement('div'); ov.className = 'qrzoom';
    ov.innerHTML = '<img src="' + data + '" style="max-width:96vw;max-height:92vh" alt=""><p>화면을 누르면 닫혀요</p>';
    ov.onclick = () => ov.remove(); document.body.appendChild(ov);
  };
};

/* ════════════ 진로탐험 (학생·교사): 같은 화면 안에서 실행 ════════════ */
async function careerFrame(view) {
  const app = CAREER_APP[view];
  const who = S.user.role === 't' ? 'teacher' : S.user.id;
  let tok = null;
  try { tok = JSON.parse(store.get('career_tok') || 'null'); } catch (e) { tok = null; }
  let q = 'embed=1&app=' + encodeURIComponent(app) + '&who=' + encodeURIComponent(who);
  if (GAS_MODE) {
    /* 앱스 스크립트 화면: 같은 웹앱의 진로 화면(?page=career)을 틀 안에 띄워요. 연결 표는 매번 새로 */
    const link = await call('careerLink');
    const src = link.api + '?page=career&' + q + '&go=' + encodeURIComponent(link.go);
    $('#main').innerHTML = '<div class="row" style="justify-content:flex-end;margin:-6px 0 6px"><button class="sm ghost" id="crNewWin">' + ti('ti-external-link') + ' 새 창으로 열기</button></div><iframe class="careerframe" id="careerFrame" src="' + esc(src) + '" title="진로탐험" allow="clipboard-write"></iframe>';
    $('#crNewWin').onclick = async () => {
      const w = window.open('', '_blank');
      try { const l2 = await call('careerLink'); const u = l2.api + '?page=career&' + q + '&go=' + encodeURIComponent(l2.go); if (w) w.location.href = u; else toast('팝업이 막혔어요.'); } catch (e) { if (w) w.close(); toast(e.message); }
    };
    return;
  }
  if (!tok || tok.who !== who || tok.exp < Date.now() + 60000) {
    const link = await call('careerLink');
    q += '&go=' + encodeURIComponent(link.go) + '&api=' + encodeURIComponent(link.api);
  }
  $('#main').innerHTML = '<iframe class="careerframe" id="careerFrame" src="career.html?' + q + '" title="진로탐험"></iframe>';
}
window.addEventListener('message', e => {
  if (!e.data || !$('#careerFrame')) return;
  if (!GAS_MODE && e.origin !== location.origin) return;
  if (e.data.type === 'career-relogin') { store.del('career_tok'); if (CAREER_APP[S.view]) careerFrame(S.view); }
  if (e.data.type === 'career-height' && $('#careerFrame')) $('#careerFrame').style.height = Math.max(500, e.data.h) + 'px';
});
Object.keys(CAREER_APP).forEach(k => VIEWS[k] = () => careerFrame(k));

VIEWS.tCareerOn = async () => {
  const rows = (await call('tMenus')).filter(r => r['구분'] === '학생' && r['상위메뉴'] === 'sGCareer').sort((a, b) => Number(a['순서']) - Number(b['순서']));
  $('#main').innerHTML = '<div class="card"><h2>' + ti('ti-toggle-right') + ' 진로탐험 활동 켜기·끄기</h2><p class="muted small">켠 활동만 학생의 진로탐험 메뉴에 나타나요. 모두 끄면 진로탐험 메뉴가 사라져요. 친구 지도는 [친구 지도 분석 › 조사 회차]에서 회차도 진행중이어야 학생이 답할 수 있어요.</p>' +
    rows.map(r => '<label style="display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--line);font-size:16px"><input type="checkbox" data-k="' + esc(r['메뉴키']) + '" ' + (String(r['보이기']).toUpperCase() !== 'N' ? 'checked' : '') + ' style="width:22px;height:22px"> ' + esc(r['바꿀이름'] || r['기본이름']) + '</label>').join('') +
    '<div class="row" style="margin-top:10px"><button id="coAll">전체 켜기</button><button id="coNone">전체 끄기</button><span style="flex:1"></span><button class="pri" id="coSave">저장</button></div></div>';
  $('#coAll').onclick = () => $$('[data-k]').forEach(c => c.checked = true);
  $('#coNone').onclick = () => $$('[data-k]').forEach(c => c.checked = false);
  $('#coSave').onclick = async () => {
    await act('tSaveMenus', { rows: $$('[data-k]').map(c => ({ key: c.dataset.k, show: c.checked })) }, '저장했어요. 학생은 새로고침하면 바뀐 메뉴가 보여요.');
    await refreshMe(); go('tCareerOn');
  };
};

/* ════════════ 교사: 홈 대시보드 ════════════ */
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.value = .08; o.start(); setTimeout(() => { o.stop(); c.close(); }, 350); } catch (e) { } }
VIEWS.tHome = async () => {
  const d = await call('tDashboard');
  S.seenUrgent = S.seenUrgent || {};
  const fresh = d.urgentUnread.filter(x => !S.seenUrgent[x.id]);
  fresh.forEach(x => S.seenUrgent[x.id] = 1);
  const gc = {}; d.groups.forEach(g => gc[g.key] = g);
  const lvName = { now: '바로 확인', look: '살펴보기', miss: '미체크인' };
  const att = d.attention.filter(a => a.level !== 'miss'), miss = d.attention.filter(a => a.level === 'miss');
  const total = d.checkinCount || 0;
  const n = d.notice;
  $('#bannerBox').innerHTML = d.urgentUnread.length ? '<div class="banner" id="urgBar">' + ti('ti-alert-triangle') + " '지금 바로' 이야기하고 싶은 학생: " + esc(d.urgentUnread.map(x => x.name).join(', ')) + ' — 눌러서 보기</div>' : '';
  if ($('#urgBar')) $('#urgBar').onclick = () => go('tMsgs');
  if (fresh.length && S.homeLoaded) beep();
  S.homeLoaded = true;
  $('#main').innerHTML =
    '<div class="metrics">' +
    '<div class="metric" data-go="tMoodToday"><span>마음 체크인</span><b>' + d.checkinCount + ' / ' + d.studentCount + '</b></div>' +
    '<div class="metric" data-go="tMsgs"><span>선생님께 온 말</span><b style="' + (d.unread ? 'color:var(--bad)' : '') + '">' + (d.unread ? d.unread + ' 안 읽음' : '없음') + '</b></div>' +
    '<div class="metric" data-go="tNotice"><span>알림장 확인</span><b>' + (n ? n.checked + ' / ' + d.studentCount : '—') + '</b></div>' +
    '<div class="metric" data-go="tSubmit"><span>오늘 마감 과제</span><b>' + (d.submit.dueTodayMissing ? d.submit.dueTodayMissing + '명 미제출' : '없음') + '</b></div></div>' +
    '<div class="card"><div class="row between"><h3 style="margin:0">' + ti('ti-alert-circle') + ' 오늘의 주의 학생 · ' + att.length + '명</h3><span class="muted small">' + esc(d.now) + ' 기준 · ' + d.pollSec + '초마다 새로 확인</span></div>' +
    (att.length ? att.map(a => '<div class="att ' + (a.done ? 'done' : '') + '"><span class="lv ' + a.level + '">' + lvName[a.level] + '</span><b>' + a.no + '번 ' + esc(a.name) + '</b><span class="muted">' + esc(a.reasons.join(' · ')) + '</span><span style="flex:1"></span>' +
      (a.done ? '<span class="pill">' + esc(a.done.action) + '</span>' : '<button class="sm" data-att="' + esc(a.id) + '">확인함</button>') +
      (a.level === 'now' && !a.done && (d.crisisLink || d.crisisNote) ? '<div class="crisis">' + ti('ti-lifebuoy') + ' ' + esc(d.crisisNote || '학교 위기 대응 절차를 확인해 주세요.') + (d.crisisLink ? ' <a href="' + esc(d.crisisLink) + '" target="_blank" rel="noopener">절차 열기</a>' : '') + '</div>' : '') + '</div>').join('') : '<p class="muted">지금 살펴볼 학생이 없어요.</p>') +
    (miss.length ? '<div class="att"><span class="lv miss">미체크인</span><span>' + esc(miss.map(a => a.no + '번 ' + a.name).join(', ')) + '</span><span class="muted small">' + esc(d.times.close) + ' 마감 지남</span></div>' : '') +
    '<p class="muted small" style="margin:8px 0 0">주의 표시는 관찰을 돕는 참고 자료예요. 학생을 판정하지 않아요. 학생 화면에는 나타나지 않아요.</p></div>' +
    '<div class="grid g2">' +
    '<div class="card"><div class="row between"><h3 style="margin:0">' + ti('ti-notebook') + ' 오늘 알림장</h3><a href="#" data-go="tNotice">알림장</a></div>' +
    (n ? '<ol style="margin:8px 0 6px;padding-left:20px">' + n.items.map(it => '<li>' + esc(it.text) + '</li>').join('') + '</ol><div class="row small"><span>확인 ' + n.checked + '/' + d.studentCount + '</span><div class="bar2"><i style="width:' + Math.round(n.checked / Math.max(1, d.studentCount) * 100) + '%"></i></div></div><p class="muted small" style="margin:4px 0 0">' + (n.published ? '공개됨' : esc(n.publishAt.slice(11, 16)) + ' 공개 예정') + (d.noticeDraft ? ' · ' + md(d.noticeDraft.date) + ' 초안 있음' : '') + '</p>' : '<p class="muted">오늘 알림장이 없어요.</p>') + '</div>' +
    '<div class="card"><div class="row between"><h3 style="margin:0">' + ti('ti-clipboard-check') + ' 제출현황</h3><a href="#" data-go="tSubmit">제출현황</a></div>' +
    (d.submit.active.length ? d.submit.active.map(x => '<div class="row small" style="margin:6px 0"><span style="width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (x.kind === 'doc' ? '📮 ' : '') + esc(x.title) + '</span><div class="bar2"><i style="width:' + Math.round(x.done / Math.max(1, x.total) * 100) + '%"></i></div><span>' + x.done + '/' + x.total + '</span></div>').join('') : '<p class="muted">진행 중인 과제·서류가 없어요.</p>') +
    (d.submit.lateMany ? '<p class="muted small" style="margin:4px 0 0">밀린 과제·서류가 많은 학생 ' + d.submit.lateMany + '명</p>' : '') + '</div></div>' +
    '<div class="card"><h3>' + ti('ti-users') + ' 학생 현황</h3>' +
    (total ? '<div class="small muted">오늘 마음 무리 (체크인 ' + total + '명)</div><div class="stack">' + d.groups.map(g => d.groupCount[g.key] ? '<i style="width:' + (d.groupCount[g.key] / total * 100) + '%;background:' + g.color + '"></i>' : '').join('') + '</div><div class="legend">' + d.groups.map(g => '<span><i style="background:' + g.color + '"></i>' + esc(g.name) + ' ' + (d.groupCount[g.key] || 0) + '</span>').join('') + '</div>' : '<p class="muted small">아직 체크인한 학생이 없어요.</p>') +
    '<p class="small" style="margin:10px 0 0;line-height:1.9">' +
    (d.virtue.on ? '<b>미덕</b> ' + (d.virtue.week ? '이번 주 ' + esc(d.virtue.week) + ' · ' : '') + '승인 대기 ' + d.virtue.pending + ' · 쿠폰 요청 ' + d.virtue.couponReq + ' &nbsp;|&nbsp; ' : '') +
    '<b>자리</b> ' + (d.seat.autoRotate ? '다음 자동 이동 ' + md(d.seat.next) : '자동 이동 꺼짐') +
    (d.career && !d.career.error ? (d.career.round ? ' &nbsp;|&nbsp; <b>친구 지도</b> ' + esc(d.career.round.name) + ' ' + d.career.round.submitted + '/' + d.career.round.total : '') + ' &nbsp;|&nbsp; <b>진로탐험</b> 성격 ' + (d.career.done.mbti || 0) + ' · 흥미 ' + (d.career.done.riasec || 0) + ' · 강점 ' + (d.career.done.strength || 0) + ' · 가치 ' + (d.career.done.value || 0) : '') +
    (d.career && d.career.error ? ' &nbsp;|&nbsp; <span class="muted">' + esc(d.career.error) + '</span>' : '') + '</p></div>';
  $$('[data-go]').forEach(b => b.onclick = e => { e.preventDefault(); go(b.dataset.go); });
  $$('[data-att]').forEach(b => b.onclick = () => {
    const a = d.attention.find(x => x.id === b.dataset.att);
    const m = modal('<h3>' + esc(a.no + '번 ' + a.name) + '</h3><p class="muted">' + esc(a.reasons.join(' · ')) + '</p><textarea id="atMemo" placeholder="메모 (안 써도 돼요)" maxlength="300"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button data-close>취소</button><button data-a="확인함">확인함</button><button class="pri" data-a="상담함">상담함</button></div>');
    $$('[data-a]', m.el).forEach(x => x.onclick = async () => { await act('tAttentionDone', { sid: a.id, level: a.level, reasons: a.reasons, action: x.dataset.a, memo: $('#atMemo', m.el).value }, '기록했어요.'); m.close(); VIEWS.tHome(); });
  });
  stopPoll();
  S.poll = setInterval(() => { if (S.view === 'tHome' && !document.hidden && !$('.modal-bg')) VIEWS.tHome().catch(() => { }); }, (d.pollSec || 60) * 1000);
};

/* ════════════ 교사: 감정체크 ════════════ */
function moodCell(x, gc) { return x ? '<span title="' + esc(MOOD_TXT[x.mood]) + '">' + ti(MOOD_ICON[x.mood]) + '</span> ' + (x.group && gc[x.group] ? '<span class="pill" style="background:' + gc[x.group].color + '33">' + esc(gc[x.group].name.replace(' 마음', '')) + '</span> ' : '') + esc(x.words || '') + (x.reason ? ' <span class="muted small">· ' + esc(x.reason) + '</span>' : '') + (x.note ? '<div class="small" style="white-space:normal;max-width:260px">' + (x.risk ? '⚠️ ' : '') + esc(x.note) + '</div>' : '') + (x.late ? ' <span class="pill warn">늦음</span>' : '') : '<span class="muted">—</span>'; }
VIEWS.tMoodToday = async () => {
  const d0 = await call('tMood', {});
  const d = Object.assign({}, d0, { rows: d0.rows.filter(r => r.date === d0.today) });
  const gc = {}; d.groups.forEach(g => gc[g.key] = g);
  const by = {}; d.rows.forEach(r => (by[r.id] = by[r.id] || {})[r.kind === '체크인' ? 'in' : 'out'] = r);
  $('#main').innerHTML = '<div class="card"><div class="row between"><h2 style="margin:0">' + ti('ti-heart') + ' 오늘의 마음 · ' + md(d.today) + '</h2><button id="mtRe">' + ti('ti-refresh') + ' 새로고침</button></div>' +
    '<div class="scroll" style="margin-top:10px"><table class="t"><thead><tr><th>번호</th><th>이름</th><th>체크인</th><th>체크아웃</th></tr></thead><tbody>' +
    d.students.map(s => '<tr><td>' + s.no + '</td><td><b>' + esc(s.name) + '</b></td><td>' + moodCell(by[s.id] && by[s.id].in, gc) + '</td><td>' + moodCell(by[s.id] && by[s.id].out, gc) + '</td></tr>').join('') + '</tbody></table></div></div>';
  $('#mtRe').onclick = () => VIEWS.tMoodToday();
};
VIEWS.tMoodCal = async (mode) => {
  mode = mode || 'mood';
  const d = await call('tMood', {});
  const gc = {}; d.groups.forEach(g => gc[g.key] = g);
  const days = [];
  for (let x = d.from; x <= d.to; x = (() => { const t = new Date(x + 'T12:00:00'); t.setDate(t.getDate() + 1); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); })()) { const wd = new Date(x + 'T12:00:00').getDay(); if (wd && wd !== 6) days.push(x); }
  const by = {}; d.rows.filter(r => r.kind === '체크인').forEach(r => by[r.id + '|' + r.date] = r);
  const color = r => mode === 'group' ? (gc[r.group] ? gc[r.group].color + '88' : '#eee') : MOOD_COLOR[r.mood];
  $('#main').innerHTML = '<div class="card"><div class="row between"><h2 style="margin:0">' + ti('ti-calendar-heart') + ' 학급 마음 달력 (최근 4주 · 체크인)</h2><div class="subtabs" style="margin:0"><button data-m="mood" class="' + (mode === 'mood' ? 'on' : '') + '">기분 점수 색</button><button data-m="group" class="' + (mode === 'group' ? 'on' : '') + '">마음 무리 색</button></div></div>' +
    '<div class="scroll" style="margin-top:10px"><table class="mtx"><thead><tr><th>이름</th>' + days.map(x => '<th>' + md(x) + '</th>').join('') + '</tr></thead><tbody>' +
    d.students.map(s => '<tr><td style="text-align:left"><b>' + s.no + ' ' + esc(s.name) + '</b></td>' + days.map(x => { const r = by[s.id + '|' + x]; return r ? '<td class="c" data-c="' + esc(s.id + '|' + x) + '" style="background:' + color(r) + '">' + r.mood + '</td>' : '<td></td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>' +
    '<div class="legend" style="margin-top:8px">' + (mode === 'group' ? d.groups.map(g => '<span><i style="background:' + g.color + '"></i>' + esc(g.name) + '</span>').join('') : [5, 4, 3, 2, 1].map(x => '<span><i style="background:' + MOOD_COLOR[x] + '"></i>' + x + ' ' + MOOD_TXT[x] + '</span>').join('')) + '</div></div>';
  $$('[data-m]').forEach(b => b.onclick = () => VIEWS.tMoodCal(b.dataset.m));
  $$('[data-c]').forEach(c => c.onclick = () => {
    const [id, dt] = c.dataset.c.split('|'), s = d.students.find(x => x.id === id);
    const o = d.rows.find(r => r.id === id && r.date === dt && r.kind === '체크아웃');
    modal('<h3>' + esc(s.no + '번 ' + s.name) + ' · ' + md(dt) + '</h3><p><b>체크인</b> ' + moodCell(by[c.dataset.c], gc) + '</p><p><b>체크아웃</b> ' + moodCell(o, gc) + '</p><div class="row" style="justify-content:flex-end"><button data-close>닫기</button></div>');
  });
};
VIEWS.tMsgs = async (tab) => {
  tab = tab || '보냄';
  const list = await call('tMsgs');
  const cnt = k => list.filter(x => x.state === k).length;
  const rank = { '지금 바로': 0, '오늘 안에': 1, '천천히': 2 };
  const show = list.filter(x => x.state === tab).sort((a, b) => tab === '보냄' ? rank[a.urgency] - rank[b.urgency] : 0);
  $('#main').innerHTML = '<div class="subtabs">' + [['보냄', '안 읽음'], ['읽음', '읽음'], ['답함', '답함']].map(([k, l]) => '<button data-t="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + l + ' ' + cnt(k) + '</button>').join('') + '</div>' +
    (show.length ? show.map(x => '<div class="card"><div class="row between"><b>' + esc(x.name) + '</b><span class="muted small">' + esc(x.t.slice(5, 16)) + ' · ' + esc(x.topic) + ' · <span class="' + (x.urgency === '지금 바로' ? 'lv now' : '') + '">' + esc(x.urgency) + '</span>' + (x.risk ? ' · <span class="lv now">위험 단어</span>' : '') + '</span></div><p style="white-space:pre-wrap;font-size:16px">' + esc(x.text) + '</p>' +
      (x.reply ? '<div class="tip-box">답장: ' + esc(x.reply) + '</div>' : '') +
      '<div class="row" style="justify-content:flex-end">' + (x.state === '보냄' ? '<button data-read="' + esc(x.id) + '">읽음 표시</button>' : '') + '<button class="pri" data-rep="' + esc(x.id) + '">답장</button></div></div>').join('') : '<div class="card muted center">없어요.</div>');
  $$('[data-t]').forEach(b => b.onclick = () => VIEWS.tMsgs(b.dataset.t));
  $$('[data-read]').forEach(b => b.onclick = async () => { await act('tReadMsg', { id: b.dataset.read }); VIEWS.tMsgs(tab); });
  $$('[data-rep]').forEach(b => b.onclick = () => {
    const m = modal('<h3>답장</h3><p class="muted small">학생의 \'내가 보낸 말\'에 보여요. 짧게 써 주세요.</p><div class="chips" style="margin-bottom:8px">' + ['이따 이야기해요', '쉬는 시간에 선생님께 와요', '말해 줘서 고마워요'].map(t => '<span class="chip" data-q="' + t + '">' + t + '</span>').join('') + '</div><textarea id="rpTx" maxlength="200"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button data-close>취소</button><button class="pri" id="rpGo">보내기</button></div>');
    $$('[data-q]', m.el).forEach(c => c.onclick = () => $('#rpTx', m.el).value = c.dataset.q);
    $('#rpGo', m.el).onclick = async () => { await act('tReplyMsg', { id: b.dataset.rep, text: $('#rpTx', m.el).value }, '답장했어요.'); m.close(); VIEWS.tMsgs(tab); };
  });
};
VIEWS.tAttn = async () => {
  const list = await call('tAttentionLog');
  $('#main').innerHTML = '<div class="card"><h2>' + ti('ti-notes') + ' 주의 기록</h2><p class="muted small">홈의 오늘의 주의 학생에서 [확인함]·[상담함]을 누른 기록이에요.</p><div class="scroll"><table class="t"><thead><tr><th>날짜</th><th>학생</th><th>단계</th><th>사유</th><th>처리</th><th>메모</th></tr></thead><tbody>' +
    (list.length ? list.map(r => '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.name) + '</td><td>' + esc({ now: '바로 확인', look: '살펴보기', miss: '미체크인' }[r.level] || r.level) + '</td><td class="small">' + esc(r.reasons) + '</td><td>' + esc(r.action) + '</td><td class="small">' + esc(r.memo) + '</td></tr>').join('') : '<tr><td colspan="6" class="muted">기록이 없어요.</td></tr>') + '</tbody></table></div></div>';
};

/* ════════════ 교사: 제출현황 › 한눈에 ════════════ */
VIEWS.tSubmit = async () => {
  const d = await call('tSubmitOverview');
  const act2 = d.items.filter(i => i.active);
  const sym = v => v === '미제출' || v === '미회수' ? '○' : (v === '늦음' || v === '확인필요' ? '◐' : '●');
  $('#main').innerHTML = '<div class="card"><h2>' + ti('ti-clipboard-check') + ' 제출현황 한눈에</h2>' +
    (act2.length ? act2.map(i => { const miss = Object.keys(i.states).filter(k => i.states[k] === '미제출' || i.states[k] === '미회수').map(k => (d.students.find(s => s.id === k) || {}).name).filter(Boolean);
      return '<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="row"><b>' + (i.kind === 'doc' ? '📮 ' : '📘 ') + esc(i.title) + '</b><span class="muted small">' + (i.due ? md(i.due) + '까지 · ' + dday(i.due, d.today) : '') + '</span><span style="flex:1"></span><div class="bar2" style="max-width:200px"><i style="width:' + Math.round(i.done / Math.max(1, i.total) * 100) + '%"></i></div><span>' + i.done + '/' + i.total + '</span></div>' + (miss.length ? '<div class="small muted">아직: ' + esc(miss.join(', ')) + '</div>' : '') + '</div>'; }).join('') : '<p class="muted">진행 중인 과제·서류가 없어요.</p>') + '</div>' +
    '<div class="card"><h3>학생 × 항목 (● 제출 · ◐ 늦음·확인 필요 · ○ 아직)</h3><div class="scroll"><table class="mtx"><thead><tr><th>학생</th>' + act2.map(i => '<th title="' + esc(i.title) + '">' + esc(i.title.slice(0, 6)) + '</th>').join('') + '<th>밀림</th></tr></thead><tbody>' +
    d.students.map(s => '<tr><td style="text-align:left">' + s.no + ' ' + esc(s.name) + '</td>' + act2.map(i => '<td>' + (i.states[s.id] ? sym(i.states[s.id]) : '') + '</td>').join('') + '<td>' + (d.late[s.id] ? '<b style="color:var(--bad)">' + d.late[s.id] + '</b>' : '') + '</td></tr>').join('') + '</tbody></table></div><p class="muted small">체크는 [과제 체크]·[서류 체크]에서 해요.</p></div>';
};

/* ════════════ 교사: 모둠 편성 (미러링 안내 + 지난 편성 자리로 보내기) ════════════ */
const _tGroups = VIEWS.tGroups;
VIEWS.tGroups = async (tab) => {
  await _tGroups(tab);
  const box = document.createElement('div');
  box.className = 'card noprint';
  box.style.background = 'var(--warn-soft)';
  box.innerHTML = '<div class="row between"><span>' + ti('ti-device-desktop-off') + ' 전자칠판에 화면을 <b>복제(미러링)</b> 중이면 편성 조건이 학생에게 보여요. <b>화면 확장</b>으로 바꾼 뒤 작업하고, 뽑기는 새 창으로 띄워 주세요.</span><button class="sm" id="gToSeat">지난 편성을 자리로 보내기</button></div>' +
    '<p class="small muted" style="margin:6px 0 0">뽑기 화면에서 공개하면 자리표에 자동으로 반영돼요' + (S.user.settings.groupToSeat ? '' : ' (지금은 설정에서 꺼져 있어요)') + '.</p>';
  $('#main').prepend(box);
  $('#gToSeat').onclick = async () => {
    const hist = await call('tGroupHistory');
    if (!hist.length) return toast('편성 기록이 없어요.');
    const m = modal('<h3>어떤 편성을 자리로 보낼까요?</h3><select id="gsSel" style="width:100%">' + hist.map(h => '<option value="' + esc(h.id) + '">' + esc(h.date + ' ' + (h.time || '')) + (h.open === 'Y' ? ' (공개됨)' : ' (미공개)') + '</option>').join('') + '</select>' +
      '<div class="row" style="margin:10px 0"><label><input type="radio" name="gsMode" value="keep" checked> 지금 책상 배치 유지</label><label><input type="radio" name="gsMode" value="new"> 새로 만들기</label><button class="sm" id="gsPrev">미리보기</button></div><div id="gsArea"></div>' +
      '<div class="row" style="justify-content:flex-end;margin-top:10px"><button data-close>취소</button><button class="pri" id="gsGo">자리표로 저장</button></div>', { wide: true });
    const mode = () => ($('input[name=gsMode]:checked', m.el) || {}).value || 'keep';
    const prev = async () => { const r = await call('tGroupsToSeatPreview', { id: $('#gsSel', m.el).value, mode: mode() }); renderLayout($('#gsArea', m.el), r.layout, { names: r.names, readOnly: true }); };
    $('#gsPrev', m.el).onclick = prev;
    $('#gsGo', m.el).onclick = async () => { await act('tGroupsToSeat', { id: $('#gsSel', m.el).value, mode: mode() }, '자리표에 저장했어요. 이전 자리표는 주별 저장 기록에서 되돌릴 수 있어요.'); m.close(); };
    prev().catch(() => { });
  };
};

/* ════════════ 교사: 설정 › 일반 (v2 항목 더하기) ════════════ */
const _tSettings = VIEWS.tSettings;
VIEWS.tSettings = async () => {
  await _tSettings();
  const [d, ct] = await Promise.all([call('tSettings'), call('tCheckTimes')]);
  const s = d.settings, times = ct.times || {};
  const box = document.createElement('div');
  box.className = 'card';
  const yn = (k, l) => '<label style="display:flex;margin:8px 0"><input type="checkbox" data-v2yn="' + k + '" ' + (s[k] !== 'N' ? 'checked' : '') + '> <b>' + l + '</b></label>';
  const tx = (k, l, w, help) => '<label style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;align-items:center">' + l + ' <input data-v2tx="' + k + '" value="' + esc(s[k] || '') + '" style="width:' + (w || 320) + 'px">' + (help ? '<span class="muted small">' + help + '</span>' : '') + '</label>';
  box.innerHTML = '<h2>' + ti('ti-adjustments') + ' v2 설정 · 감정체크 · 연결</h2>' +
    yn('checkinOn', '마음 체크인 쓰기') + yn('checkoutOn', '마음 체크아웃 쓰기') + yn('msgOn', "'선생님께 할 말이 있어요' 쓰기") + yn('groupToSeat', '모둠을 공개하면 자리표에 자동 반영') +
    '<h3 style="margin-top:14px">학년별 체크 시각 <span class="muted small">(이 학급은 ' + esc(ct.grade) + '학년 줄을 써요)</span></h3><table class="t" style="max-width:420px"><thead><tr><th>학년</th><th>체크인 마감</th><th>체크아웃 시작</th></tr></thead><tbody>' +
    [1, 2, 3, 4, 5, 6].map(g => { const v = times[g] || ['09:50', '13:30']; return '<tr><td>' + g + '학년</td><td><input type="time" data-tg="' + g + '" data-i="0" value="' + esc(v[0]) + '"></td><td><input type="time" data-tg="' + g + '" data-i="1" value="' + esc(v[1]) + '"></td></tr>'; }).join('') + '</tbody></table>' +
    tx('studentTokenDays', '학생 로그인 유지(일)', 60, '1인 1기기면 7일, 기기를 돌려 쓰면 1일 권장') +
    '<h3 style="margin-top:14px">주소·연결</h3>' +
    tx('webUrl', '화면(깃허브) 주소', 360, '예: https://아이디.github.io/woori/') +
    tx('careerApiUrl', '친구·진로 탐험 웹앱 주소', 360, '시트 한 개로 설치했으면 비워 둬요 (같은 프로젝트라 자동 연결)') +
    tx('careerLinkKey', '진로탐험 연동키', 260, '자동으로 만들어져요. 시트 두 개로 따로 쓸 때만 친구·진로 [설정]에도 똑같이') + '<button class="sm" id="v2Key">연동키 새로 만들기</button>' +
    tx('careerSheetId', '친구·진로 스프레드시트 주소', 360, '시트 한 개로 설치했으면 비워 둬요') +
    '<div class="row" style="justify-content:flex-end"><button class="pri" id="v2Save">v2 설정 저장</button></div>';
  $('#main').appendChild(box);
  $('#v2Key').onclick = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let k = ''; for (let i = 0; i < 24; i++) k += c[Math.floor(Math.random() * c.length)]; $('[data-v2tx=careerLinkKey]').value = k; toast('새 연동키를 만들었어요. 저장한 뒤 친구·진로 앱 설정에도 똑같이 넣어 주세요.'); };
  $('#v2Save').onclick = async () => {
    const st = {};
    $$('[data-v2yn]').forEach(c => st[c.dataset.v2yn] = c.checked ? 'Y' : 'N');
    $$('[data-v2tx]').forEach(c => st[c.dataset.v2tx] = c.value.trim());
    const t = {};
    $$('[data-tg]').forEach(c => { (t[c.dataset.tg] = t[c.dataset.tg] || [])[Number(c.dataset.i)] = c.value; });
    await act('tSaveSettings', { settings: st });
    await act('tSaveCheckTimes', { times: t }, '저장했어요.');
    await refreshMe(); go('tSettings');
  };
};

/* ════════════ 교사: 설정 › 메뉴 ════════════ */
VIEWS.tMenu = async (kind) => {
  kind = kind || '교사';
  const rows = await call('tMenus');
  const mine = rows.filter(r => r['구분'] === kind && r['메뉴키']);
  const fixed = { sHome: 1, tHome: 1, tGSet: 1, tSettings: 1, tMenu: 1 };
  const isG = k => /^[st]G/.test(k);
  const tops = mine.filter(r => !r['상위메뉴'] || !mine.some(x => x['메뉴키'] === r['상위메뉴'] && isG(x['메뉴키']))).sort((a, b) => Number(a['순서']) - Number(b['순서']));
  const subsOf = k => mine.filter(r => r['상위메뉴'] === k).sort((a, b) => Number(a['순서']) - Number(b['순서']));
  const row = (r, lvl) => '<div class="mrow ' + (lvl ? 'lvl' : '') + '" data-k="' + esc(r['메뉴키']) + '" data-p="' + esc(lvl ? r['상위메뉴'] : '') + '"><button class="sm" data-up>' + ti('ti-arrow-up') + '</button><button class="sm" data-dn>' + ti('ti-arrow-down') + '</button>' +
    '<input type="text" value="' + esc(r['바꿀이름']) + '" placeholder="' + esc(r['기본이름']) + '"><label><input type="checkbox" ' + (String(r['보이기']).toUpperCase() !== 'N' ? 'checked' : '') + (fixed[r['메뉴키']] ? ' disabled' : '') + '> 보이기</label><span class="muted small">' + esc(r['메뉴키']) + '</span></div>';
  $('#main').innerHTML = '<div class="subtabs">' + ['교사', '학생'].map(k => '<button data-kd="' + k + '" class="' + (k === kind ? 'on' : '') + '">' + k + ' 메뉴</button>').join('') + '</div>' +
    '<div class="card menued"><p class="muted small">↑↓로 순서를 바꾸고, 이름을 비우면 기본 이름을 써요. 체크를 끄면 메뉴가 숨겨져요(' + (kind === '학생' ? '학생 화면에서 사라지고 서버도 막아요' : '홈·설정·메뉴는 숨길 수 없어요') + '). 시트 \'메뉴이름\'에서 고쳐도 같아요.</p><div id="mtree">' +
    tops.map(t => row(t, 0) + (isG(t['메뉴키']) ? subsOf(t['메뉴키']).map(x => row(x, 1)).join('') : '')).join('') + '</div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="pri" id="mSave">저장</button></div></div>';
  $$('[data-kd]').forEach(b => b.onclick = () => VIEWS.tMenu(b.dataset.kd));
  const move = (el, dir) => {
    const same = $$('#mtree .mrow').filter(x => x.dataset.p === el.dataset.p);
    const i = same.indexOf(el), j = i + dir;
    if (j < 0 || j >= same.length) return;
    const other = same[j];
    const block = x => { const out = [x]; if (!x.dataset.p) { let n = x.nextElementSibling; while (n && n.dataset.p === x.dataset.k) { out.push(n); n = n.nextElementSibling; } } return out; };
    const a = block(el), b = block(other);
    if (dir < 0) b[0].before(...a); else b[b.length - 1].after(...a);
  };
  $$('#mtree .mrow').forEach(r => { $('[data-up]', r).onclick = () => move(r, -1); $('[data-dn]', r).onclick = () => move(r, 1); });
  $('#mSave').onclick = async () => {
    const cnt = {}, out = [];
    $$('#mtree .mrow').forEach(r => { const p = r.dataset.p || '_'; cnt[p] = (cnt[p] || 0) + 1; out.push({ key: r.dataset.k, name: $('input[type=text]', r).value, show: $('input[type=checkbox]', r).checked, order: cnt[p] }); });
    await act('tSaveMenus', { rows: out }, '메뉴를 저장했어요.');
    await refreshMe(); go('tMenu', kind);
  };
};

/* ════════════ 교사: 설정 › 안전 ════════════ */
VIEWS.tSafety = async () => {
  const d = await call('tSafety');
  const r = d.rules;
  const num = (k, l) => '<label style="display:flex;gap:6px;margin:6px 0;align-items:center"><input type="number" min="0" max="10" data-rk="' + k + '" value="' + esc(r[k]) + '" style="width:64px"> ' + l + '</label>';
  $('#main').innerHTML = '<div class="card"><h2>' + ti('ti-shield-heart') + ' 안전 · 위험 단어와 위기 대응</h2><p class="muted small">학생이 쓴 한 줄이나 \'선생님께\' 메시지에 이 단어가 들어 있으면 홈의 오늘의 주의 학생에 \'바로 확인\'으로 올라와요. 띄어쓰기는 무시하고 찾아요. 학교 상담 교사와 함께 검토해 주세요.</p>' +
    '<h3>위험 단어 <span class="muted small">(한 줄에 하나)</span></h3><textarea id="sfW" style="min-height:160px">' + esc(d.words.filter(w => String(w['사용']).toUpperCase() !== 'N').map(w => w['단어']).join('\n')) + '</textarea>' +
    '<h3 style="margin-top:12px">학교 위기 대응 절차</h3><label class="field"><span>절차 문서 링크</span><input id="sfL" value="' + esc(d.crisisLink) + '" placeholder="https://…"></label><label class="field"><span>함께 보일 한 줄 안내</span><input id="sfN" maxlength="200" value="' + esc(d.crisisNote) + '" placeholder="예: 상담 선생님(내선 123) → 교감 선생님 순서로 연락"></label>' +
    '<h3 style="margin-top:12px">주의 학생 기준</h3>' + num('moodLow', '기분이 이 점수 이하이면 바로 확인') + num('lowStreak', '일 연속') + num('lowStreakMax', '점 이하이면 바로 확인 (위 칸과 함께)') + num('drop', '단계 이상 하루 사이 떨어지면 살펴보기') + num('lowOf5', '번 이상 최근 5번 중 2점 이하이면 살펴보기') + num('lateTasks', '개 이상 밀린 과제·서류면 살펴보기') + num('missStreak', '일 연속 체크인을 안 하면 살펴보기') + num('heavyGroupStreak', '일 연속 지침·불편 마음이면 살펴보기 (0이면 끔)') +
    '<label style="display:flex;gap:6px;margin:6px 0"><input type="checkbox" id="sfF" ' + (r.friendWorry ? 'checked' : '') + "> 친구 지도 '관심 필요'도 살펴보기에 넣기</label>" +
    '<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="pri" id="sfSave">저장</button></div></div>' +
    '<div class="card"><h3>학년도 말 정리</h3><p class="muted small">마음 체크·선생님께·주의 기록을 모두 지워요. 되돌릴 수 없어요.</p><button class="bad" id="sfClear">올해 마음 기록 지우기</button></div>';
  $('#sfSave').onclick = async () => {
    const rules = {}; $$('[data-rk]').forEach(c => rules[c.dataset.rk] = Number(c.value) || 0); rules.friendWorry = $('#sfF').checked;
    await act('tSaveSafety', { words: $('#sfW').value.split('\n').map(x => ({ word: x.trim() })).filter(x => x.word), crisisLink: $('#sfL').value, crisisNote: $('#sfN').value, rules: rules }, '저장했어요.');
  };
  $('#sfClear').onclick = () => {
    const m = modal('<h3>정말 지울까요?</h3><p>교사 비밀번호를 넣어 주세요.</p><input id="clPw" type="password" style="width:100%"><div class="row" style="justify-content:flex-end;margin-top:10px"><button data-close>취소</button><button class="bad" id="clGo">지우기</button></div>');
    $('#clGo', m.el).onclick = async () => { await act('tClearMood', { pw: $('#clPw', m.el).value }, '지웠어요.'); m.close(); };
  };
};

/* ════════════ 시작 ════════════ */
(function start() {
  const cfg = window.APP_CONFIG || {};
  const p = new URLSearchParams(location.search);
  if (!GAS_MODE && !cfg.classApi && p.get('view') !== 'notice') {
    $('#app').innerHTML = '<div class="login card"><h2>아직 연결되지 않았어요</h2><p>config.js에 학급 운영 웹앱 주소가 없어요. <a href="setup.html">설치 도우미</a>에서 만들어 주세요.</p></div>';
    return;
  }
  boot();
})();
