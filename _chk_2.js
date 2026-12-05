
'use strict';
/* ============================== 版本 ============================== */
/* 版本号规则：每次更新第三位 +1（v0.4.0 → v0.4.1 → v0.4.2 …）。
   改这里一处，首页 / 设置 / 游戏内页脚 / 分享卡 / 网页标题会一起变。 */
const RF_VERSION = 'v0.4.1';
const RF_BUILD   = '2026-12-05';
/* ============================== 常量 ============================== */
const PERFECT_WINDOW = 0.100;   // 100ms
const PERFECT_PLUS_WINDOW = 0.050; // 50ms，Perfect 中的精准层
const GOOD_WINDOW    = 0.180;   // 180ms
const FLICK_MAX_MS   = 260;     // Flick 快速点按/滑动判定时限
const FLICK_MIN_DIST = 24;      // Flick 触屏判定为“滑动”的最小位移(px)
const APPROACH = { easy: 2.4, normal: 2.0, hard: 1.6 }; // 下落提前时间（秒）
/* 难度等级 1–14：简单 1–4 / 普通 6–10 / 困难 11–14（以实际曲谱密度为准，再落回本难度区间） */
const LEVEL_BAND  = { easy:[1,4], normal:[6,10], hard:[11,14] };
const LEVEL_NAME  = { easy:'简单', normal:'普通', hard:'困难' };
const LEVEL_TAG   = { easy:'E', normal:'N', hard:'D' };
const LEVEL_COLOR = { easy:'#5dff9b', normal:'#5de0ff', hard:'#ff5da2' };
/* 轨道数：4K = D F J K，6K = S D F J K L；数字键 1–6 通用。可运行时切换。 */
const MAX_LANES = 6;
const KEYMAPS = {
  4: {'d':0,'f':1,'j':2,'k':3, '1':0,'2':1,'3':2,'4':3},
  6: {'s':0,'d':1,'f':2,'j':3,'k':4,'l':5, '1':0,'2':1,'3':2,'4':3,'5':4,'6':5}
};
const LANE_KEY_LABELS = {
  4: ['D','F','J','K'],
  6: ['S','D','F','J','K','L']
};
let LANE_KEYS = KEYMAPS[4];
const LANE_COLORS = ['#5de0ff','#5dff9b','#ffd166','#ff5da2','#c58bff','#ff9d3f'];
let TAP_COLOR = '#5de0ff';
let FLICK_COLOR = '#ff9d3f';
let HOLD_COLOR = '#5dff9b';
const OFFSET_KEY = 'rhythmforge_offset_ms'; // 延迟偏移持久化键
const THEME_KEY = 'rhythmforge_theme';
const MUSIC_VOL_KEY = 'rhythmforge_music_vol';
const SFX_VOL_KEY = 'rhythmforge_sfx_vol';
const SPEED_KEY = 'rhythmforge_speed';
const HAPTIC_KEY = 'rhythmforge_haptic';
const ACC_KEY = 'rhythmforge_show_acc';
const LANES_KEY = 'rhythmforge_lanes';
const VIEW_KEY = 'rhythmforge_view';
const HSCORE_KEY = 'rhythmforge_hs_';   // 旧版每曲最高分（保留兼容）

/* 两套视觉主题：深海鲸歌 / 霓虹。canvas 与 CSS 共用同一组语义色。 */
const THEMES = {
  abyss: {
    bg:'#041018', bgTop:'#0a3040', bgBottom:'#020b12',
    laneA:'rgba(150,245,255,.06)', laneB:'rgba(150,245,255,.11)',
    laneLine:'rgba(140,240,255,.32)',
    judge:'#5ff2e4', judgeGlow:'rgba(95,242,228,',
    tap:'#7ff7ff', hold:'#8dffcf', flick:'#ffb07a',
    particles:['#5ff2e4','#8dffcf','#ffd98a','#ff9ec4'],
    perfect:'#5ff2e4', perfectPlus:'#f2ffff', good:'#ffd98a', miss:'#ff6b81',
    combo:'#5ff2e4', comboHot:'#ffd98a',
    rays:'rgba(95,242,228,'
  },
  neon: {
    bg:'#0b0d17', bgTop:'#141b36', bgBottom:'#070910',
    laneA:'rgba(255,255,255,.022)', laneB:'rgba(255,255,255,.045)',
    laneLine:'rgba(120,135,180,.14)',
    judge:'#5de0ff', judgeGlow:'rgba(93,224,255,',
    tap:'#5de0ff', hold:'#5dff9b', flick:'#ff9d3f',
    particles:['#5de0ff','#5dff9b','#ffd166','#ff5da2'],
    perfect:'#5de0ff', perfectPlus:'#ffffff', good:'#ffd166', miss:'#ff5da2',
    combo:'#5de0ff', comboHot:'#ffd166',
    rays:'rgba(93,224,255,'
  },
  /* 星空：梵高《星月夜》配色，深蓝夜空 + 漩涡 + 暖黄星月 */
  starry: {
    bg:'#0a1430', bgTop:'#16295c', bgBottom:'#060a1a',
    laneA:'rgba(255,236,168,.035)', laneB:'rgba(255,236,168,.075)',
    laneLine:'rgba(198,220,255,.20)',
    judge:'#ffd76e', judgeGlow:'rgba(255,215,110,',
    tap:'#ffe9a8', hold:'#9fe3ff', flick:'#ffb3c7',
    particles:['#ffd76e','#fff3c4','#9fe3ff','#c9b6ff'],
    perfect:'#ffe08a', perfectPlus:'#fffbe8', good:'#9fe3ff', miss:'#ff8fa8',
    combo:'#ffd76e', comboHot:'#fff3c4',
    rays:'rgba(255,215,110,'
  }
};
let uiTheme = 'abyss', theme = THEMES.abyss;
let musicVol = 0.9, sfxVol = 0.45, noteSpeedMul = 1, hapticOn = true, showAcc = true;
let playMode = 'normal';            // 'normal' | 'demo' | 'mirror'（横屏对称）
let laneCount = 4;                 // 4 | 6
let viewMode = '2d';              // '2d' | '3d'

/* ============================== 状态 ============================== */
let audioCtx = null, masterGain = null, sfxGain = null;
let audioBuffer = null, fileName = '', fileKey = '';
let worker = null;
let charts = null, meta = null, selectedDiff = 'normal';
let chart = null;
/* 同一首歌会同时缓存 4 键与 6 键两套自动谱面，切换轨道数时秒切不用重算 */
let chartSets = null;             // {4:{easy,normal,hard}, 6:{...}}
let chartOrigin = 'auto';         // 'auto' | 'edited' | 'shared'
let chartStamp = '';              // 当前谱面的稳定 ID（自定义谱面存档 / 分享用）
/* 流媒体来的音频会记住直链，这样导出的谱面二维码能在别的设备直接拉同一段音频 */
let audioUrl = '';
/* 流媒体曲目在 GD 音乐台的定位信息：直链会过期，扫码时用它重新解析 */
let curGdSource = '', curGdId = '';

let notes = [], score = 0, combo = 0, maxCombo = 0;
let counts = { perfectPlus:0, perfect:0, good:0, miss:0 };
const emptyLanes = () => new Array(MAX_LANES).fill(null);
const zeroLanes = () => new Array(MAX_LANES).fill(0);
let activeHold = emptyLanes(), holdFill = zeroLanes();
let activeFlick = emptyLanes(), flickPressMs = zeroLanes(), flickSwipe = zeroLanes();
let particles = [];
let holdSparkAt = zeroLanes();   // 每条轨上次冒火星的时间（按住反馈节流）
let ambient = [], mood = 'calm', coverImage = null;
let lyrics = [], lyricIndex = -1, lastCurText = '', lrcRaw = '', currentLibraryId = null;
let source = null, startCtxTime = 0, songTime = 0;
let started = false, ended = false, paused = false;
let quitEarly = false;                   // 中途结束：不把未玩到的音符算 Miss
let mode = 'song';                       // 'song' | 'tutorial'
let playStyle = 'normal';                // 准备页选择：'normal' | 'demo'
let demoRun = false;                     // 本局是否为演示模式
let currentBuiltinIndex = -1;            // 当前是否为内置曲（二维码分享用）
let currentSeed = 0;                     // 当前谱面的随机种子
let pendingChallenge = null;             // 从分享二维码载入的挑战数据
let tutorialDuration = 0, tutorialBeats = [], tutBeatIdx = 0;
let judgeElTimer = null;
let countdownTimer = null, countdownToken = 0;
let libraryDB = null, librarySongs = [], libraryReady = false, searchQuery = '', libraryOpenPromise = null;
let libFilterBand = 'all', libSortMode = 'recent';   // 我的库：难度区间筛选 / 排序
let navStack = ['import'];                          // 页面返回栈
let streamHistory = [];                             // 流媒体搜索历史
let streamRetry = null;                             // 失败重试回调

const $ = id => document.getElementById(id);
const screens = ['import','analyze','ready','insight','game','result','settings','editor','library','stream','builtin'];
function show(id){
  screens.forEach(s => $('screen-'+s).classList.toggle('active', s===id));
  if(id === 'import'){
    const sc = $('screen-import');
    if(sc) sc.scrollTop = 0;
    startHero();
  } else stopHero();
  if(id === 'library'){ navStack = ['import','library']; if(libraryReady) renderLibrarySongs(); }
  if(id === 'stream'){ navStack = ['import','stream']; }
  if(id === 'builtin'){ navStack = ['import','builtin']; }
}
/* 从子页面返回上一页（首页 / 我的库 / 流媒体 / 示例曲目之间） */
function goPage(id, push){
  if(push !== false && id !== 'import' && navStack[navStack.length-1] !== id) navStack.push(id);
  if(id === 'import') navStack = ['import'];
  if(id === 'library' && !libraryReady) initLibrary().then(()=>renderLibrarySongs());
  if(id === 'builtin') renderBuiltinSongs();
  show(id);
}
function pageBack(){
  navStack.pop();
  const prev = navStack[navStack.length-1] || 'import';
  if(prev === 'import') navStack = ['import'];
  goPage(prev, false);
}

/* ============================== 偏好与主题 ============================== */
function loadPrefs(){
  try{
    const t = localStorage.getItem(THEME_KEY);
    if(t === 'abyss' || t === 'neon' || t === 'starry') uiTheme = t;
    const mv = parseFloat(localStorage.getItem(MUSIC_VOL_KEY));
    if(isFinite(mv)) musicVol = Math.max(0, Math.min(1, mv));
    const sv = parseFloat(localStorage.getItem(SFX_VOL_KEY));
    if(isFinite(sv)) sfxVol = Math.max(0, Math.min(1, sv));
    const sp = parseFloat(localStorage.getItem(SPEED_KEY));
    if(isFinite(sp)) noteSpeedMul = Math.max(0.7, Math.min(1.6, sp));
    const h = localStorage.getItem(HAPTIC_KEY);
    if(h === '0' || h === '1') hapticOn = (h === '1');
    const sa = localStorage.getItem(ACC_KEY);
    if(sa === '0' || sa === '1') showAcc = (sa === '1');
    const ln = parseInt(localStorage.getItem(LANES_KEY), 10);
    if(ln === 4 || ln === 6) laneCount = ln;
    const vw = localStorage.getItem(VIEW_KEY);
    if(vw === '2d' || vw === '3d') viewMode = vw;
    LANE_KEYS = KEYMAPS[laneCount];
  }catch(e){}
}
function savePrefs(){
  try{
    localStorage.setItem(THEME_KEY, uiTheme);
    localStorage.setItem(MUSIC_VOL_KEY, String(musicVol));
    localStorage.setItem(SFX_VOL_KEY, String(sfxVol));
    localStorage.setItem(SPEED_KEY, String(noteSpeedMul));
    localStorage.setItem(HAPTIC_KEY, hapticOn ? '1' : '0');
    localStorage.setItem(ACC_KEY, showAcc ? '1' : '0');
    localStorage.setItem(LANES_KEY, String(laneCount));
    localStorage.setItem(VIEW_KEY, viewMode);
  }catch(e){}
}
function applyTheme(name){
  uiTheme = (name === 'neon' || name === 'starry') ? name : 'abyss';
  theme = THEMES[uiTheme];
  document.documentElement.dataset.theme = uiTheme;
  TAP_COLOR = theme.tap; HOLD_COLOR = theme.hold; FLICK_COLOR = theme.flick;
  document.querySelectorAll('[data-theme-btn]').forEach(b=>{
    b.classList.toggle('sel', b.dataset.themeBtn === uiTheme);
  });
  const hint = $('themeHint');
  if(hint){
    hint.innerHTML = uiTheme === 'starry'
      ? '参考梵高《星月夜》的夜空与漩涡，画面更浓、粒子更多，<b>低性能设备请慎选</b>。'
      : uiTheme === 'neon'
      ? '赛博霓虹：加粗描边、扫描线与青粉双色光晕，舞台感更强。'
      : '深海鲸歌：默认主题，冷色海水与鲸歌光斑，性能最轻。';
  }
  starryDirty = true;
  savePrefs();
  if(screenActive() === 'game') updateHUD();
  if(screenActive() === 'insight') renderInsight();
}
function applyVolumes(){
  if(masterGain) masterGain.gain.value = musicVol;
  if(sfxGain) sfxGain.gain.value = sfxVol;
}
function syncAudioUI(){
  const mv = $('musicVolVal'), sv = $('sfxVolVal');
  if(mv) mv.textContent = Math.round(musicVol*100) + '%';
  if(sv) sv.textContent = Math.round(sfxVol*100) + '%';
  const mi = $('musicVol'), si = $('sfxVol');
  if(mi) mi.value = String(Math.round(musicVol*100));
  if(si) si.value = String(Math.round(sfxVol*100));
}
function applySpeed(){
  const el = $('speedVal'); if(el) el.textContent = noteSpeedMul.toFixed(2) + '×';
  const sl = $('speedSlider'); if(sl) sl.value = String(noteSpeedMul);
  if(charts) updateDiffUI();
}
function syncHaptic(){
  const b = $('hapticToggle');
  if(b){ b.classList.toggle('on', hapticOn); b.setAttribute('aria-pressed', hapticOn ? 'true' : 'false'); }
}
function syncShowAcc(){
  const b = $('accToggle');
  if(b){ b.classList.toggle('on', showAcc); b.setAttribute('aria-pressed', showAcc ? 'true' : 'false'); }
  document.body.classList.toggle('hide-acc', !showAcc);
}
function vibrate(ms){
  if(!hapticOn) return false;
  try{
    if(navigator.vibrate){ navigator.vibrate(ms); return true; }
  }catch(e){}
  return false;
}

/* ============================== 难度等级（1–14） ==============================
   难度名固定三个区间：简单 1–4 / 普通 6–10 / 困难 11–14。
   等级由谱面真实密度决定（音符/秒 · 同时按下的和弦 · Hold/Flick 占比 · BPM），
   再夹回该难度的区间，保证「名字 + 数字」始终自洽。
     简单 = 1–4（原简单基准 1）
     普通 = 6–10（原普通基准 3–4）
     困难 = 11–14（原困难基准 7）
   ============================================================== */
function chartStats(chart){
  const arr = (chart && chart.notes) || [];
  const n = arr.length;
  let holds = 0, flicks = 0, chords = 0;
  const times = new Array(n);
  for(let i=0;i<n;i++){
    const x = arr[i];
    times[i] = x.time;
    if(x.type === 'hold') holds++;
    else if(x.type === 'flick') flicks++;
  }
  times.sort((a,b)=>a-b);
  for(let i=1;i<n;i++){ if(times[i] - times[i-1] < 0.045) chords++; }
  return { n, holds, flicks, chords, times };
}
function chartLevelInfo(chart, diffKey){
  const d = diffKey || selectedDiff || 'normal';
  const band = LEVEL_BAND[d] || [1,14];
  const st = chartStats(chart);
  const n = st.n;
  const dur = Math.max(8, (meta && meta.duration) || (audioBuffer && audioBuffer.duration) || 0);
  const bpm = (meta && meta.bpm) || 120;
  const nps = n / Math.max(1, dur);
  const chordRatio = st.chords / Math.max(1, n);
  const holdRatio = st.holds / Math.max(1, n);
  const flickRatio = st.flicks / Math.max(1, n);
  const tempo = Math.max(0.85, Math.min(1.22, bpm / 145));
  /* 基准：约 1.2 nps → Lv.3；2.5 nps → Lv.6；4 nps → Lv.9；5.5 nps → Lv.12 */
  let raw = 0.9 + nps * 2.2 * tempo * (1 + 0.50 * chordRatio)
          + chordRatio * 2.2 + flickRatio * 2.6 + holdRatio * 0.5;
  let level = Math.round(raw);
  if(!n) level = band[0];
  level = Math.max(band[0], Math.min(band[1], level));
  return {
    level, band, diff: d,
    name: LEVEL_NAME[d] || '普通',
    tag: LEVEL_TAG[d] || 'N',
    label: (LEVEL_TAG[d] || 'N') + level,
    color: LEVEL_COLOR[d] || '#5de0ff',
    nps: Math.round(nps * 10) / 10,
    notes: n, holds: st.holds, flicks: st.flicks, chords: st.chords
  };
}
function levelPillHTML(info){
  if(!info) return '';
  return '<span class="lv-pill" style="--lv:'+info.color+'">'+info.tag+info.level+
         '<small>'+info.name+'</small></span>';
}

/* ============================== 延迟设置 ============================== */
let timeOffset = 0;                    // 秒：正 = 音符更晚抵达判定线（延迟补偿）
let settingsReturn = 'import';         // 设置页返回目标：'import' | 'game'
const cal = { active:false, startCtx:0, taps:[], usedBeats:new Set(), timer:null };
const CAL_BEATS = 8, CAL_BEAT_S = 0.5; // 校准节拍器：8 拍 @ 120 BPM

function loadOffset(){
  try{
    const v = parseInt(localStorage.getItem(OFFSET_KEY) || '0', 10);
    timeOffset = (isFinite(v) ? Math.max(-300, Math.min(300, v)) : 0) / 1000;
  }catch(e){ timeOffset = 0; }
}
function saveOffset(){
  try{ localStorage.setItem(OFFSET_KEY, String(Math.round(timeOffset*1000))); }catch(e){}
}
function playT(){ return songTime - timeOffset; }
function fmtOffset(ms){ return (ms>0?'+':'') + ms + ' ms'; }
function syncOffsetUI(){
  const ms = Math.round(timeOffset*1000);
  const slider = $('offsetSlider');
  if(slider) slider.value = String(ms);
  const val = $('offsetVal');
  if(val) val.textContent = fmtOffset(ms);
  const po = $('pauseOffset');
  if(po) po.textContent = '当前延迟偏移 ' + fmtOffset(ms);
}
function setOffsetMs(ms){
  ms = Math.max(-300, Math.min(300, Math.round(ms/5)*5));
  timeOffset = ms/1000;
  syncOffsetUI();
  saveOffset();
}
function openSettings(from){
  settingsReturn = (from === 'game') ? 'game' : 'import';
  stopCalibration();
  syncOffsetUI();
  show('settings');
}
function closeSettings(){
  stopCalibration();
  if(settingsReturn === 'game'){
    show('game');
    // 校准可能恢复了 AudioContext；返回暂停态时重新挂起，避免音乐在暂停中继续播放
    if(paused && audioCtx && audioCtx.state === 'running'){ try{ audioCtx.suspend(); }catch(e){} }
  } else {
    show('import');
  }
}
function stopCalibration(){
  cal.active = false;
  if(cal.timer){ clearTimeout(cal.timer); cal.timer = null; }
  const box = $('calBox'); if(box) box.classList.remove('show');
  const btn = $('btnCalibrate');
  if(btn){ btn.disabled = false; btn.textContent = '🎯 自动校准'; }
}
function startCalibration(){
  if(cal.active) return;
  ensureAudioCtx();
  if(audioCtx.state === 'suspended') audioCtx.resume();
  cal.active = true;
  cal.taps = [];
  cal.usedBeats = new Set();
  cal.startCtx = audioCtx.currentTime + 0.6;
  for(let i=0;i<CAL_BEATS;i++) scheduleClick(cal.startCtx + i*CAL_BEAT_S, i%4===0 ? 990 : 775);
  $('calBox').classList.add('show');
  $('calStatus').textContent = '跟着节拍点击 TAP（或按空格键）';
  $('calCount').textContent = '0 / ' + CAL_BEATS;
  $('calDevs').textContent = '';
  const btn = $('btnCalibrate'); btn.disabled = true; btn.textContent = '校准中…';
  const totalMs = (0.6 + (CAL_BEATS-1)*CAL_BEAT_S + 1.3) * 1000;
  cal.timer = setTimeout(()=>{ if(cal.active) finishCalibration(); }, totalMs);
}
function calTap(){
  if(!cal.active || !audioCtx) return;
  const t = audioCtx.currentTime;
  let idx = -1, bestAbs = Infinity;
  for(let i=0;i<CAL_BEATS;i++){
    const d = t - (cal.startCtx + i*CAL_BEAT_S);
    if(Math.abs(d) < bestAbs){ bestAbs = Math.abs(d); idx = i; }
  }
  if(idx < 0 || bestAbs > 0.35) return;       // 离节拍太远，忽略
  if(cal.usedBeats.has(idx)) return;           // 同一拍只记一次
  cal.usedBeats.add(idx);
  const dev = t - (cal.startCtx + idx*CAL_BEAT_S);
  cal.taps.push(dev);
  $('calCount').textContent = cal.taps.length + ' / ' + CAL_BEATS;
  $('calDevs').textContent = cal.taps.map(d => (d>=0?'+':'') + Math.round(d*1000) + 'ms').join(' · ');
  if(cal.taps.length >= CAL_BEATS) finishCalibration();
}
function finishCalibration(){
  if(!cal.active) return;
  cal.active = false;
  if(cal.timer){ clearTimeout(cal.timer); cal.timer = null; }
  const btn = $('btnCalibrate'); btn.disabled = false; btn.textContent = '🎯 自动校准';
  if(cal.taps.length < 3){
    $('calStatus').textContent = '有效点击太少，校准已取消 — 请跟着「嗒」声再试一次';
    setTimeout(()=>{ $('calBox').classList.remove('show'); }, 2000);
    return;
  }
  const sorted = cal.taps.slice().sort((a,b)=>a-b);
  const m = sorted.length;
  const med = m % 2 ? sorted[(m-1)>>1] : (sorted[m/2-1] + sorted[m/2]) / 2;
  const ms = Math.round(med*1000);
  setOffsetMs(ms);
  const applied = Math.round(timeOffset*1000);
  $('calStatus').textContent = '校准完成：偏移 ' + fmtOffset(applied) + '，已应用';
  toast('已应用延迟偏移 ' + fmtOffset(applied));
  setTimeout(()=>{ $('calBox').classList.remove('show'); }, 1800);
}

/* ============================== 音频工具 ============================== */
function ensureAudioCtx(){
  if(!audioCtx){
    const AC = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AC();
    masterGain = audioCtx.createGain(); masterGain.gain.value = musicVol; masterGain.connect(audioCtx.destination);
    sfxGain = audioCtx.createGain(); sfxGain.gain.value = sfxVol; sfxGain.connect(audioCtx.destination);
  }
  return audioCtx;
}

/* 程序化合成打击音（无外部音频文件） */
function playHitSound(kind, plus){
  if(!audioCtx || paused) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  let base = kind === 'flick' ? 980 : 520;
  if(plus) base = kind === 'flick' ? 1180 : 700;
  o.frequency.setValueAtTime(base, t);
  o.frequency.exponentialRampToValueAtTime(base*0.45, t + 0.09);
  g.gain.setValueAtTime(plus ? 0.56 : 0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + (plus ? 0.13 : 0.11));
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + (plus ? 0.14 : 0.12));
}

function mixdownMono(buf){
  const n = buf.length, ch = buf.numberOfChannels;
  const out = new Float32Array(n);
  for(let c=0;c<ch;c++){
    const d = buf.getChannelData(c);
    for(let i=0;i<n;i++) out[i] += d[i];
  }
  if(ch>1){ const inv = 1/ch; for(let i=0;i<n;i++) out[i]*=inv; }
  return out;
}
function resample(mono, srcRate, dstRate){
  if(srcRate === dstRate) return mono;
  const ratio = srcRate/dstRate;
  const len = Math.floor(mono.length/ratio);
  const out = new Float32Array(len);
  for(let i=0;i<len;i++){
    const pos = i*ratio, i0 = pos|0, frac = pos - i0;
    const i1 = Math.min(i0+1, mono.length-1);
    out[i] = mono[i0]*(1-frac) + mono[i1]*frac;
  }
  return out;
}

/* ---------- 封面提取（ID3v2 APIC / MP4 covr，尽力而为） ---------- */
function u32be(b,o){ return ((b[o]<<24)>>>0)|(b[o+1]<<16)|(b[o+2]<<8)|b[o+3]; }
function syncsafe(b,o){ return ((b[o]&0x7f)<<21)|((b[o+1]&0x7f)<<14)|((b[o+2]&0x7f)<<7)|(b[o+3]&0x7f); }
function fourCC(b,o){ return String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]); }
function sniffMime(b,o){
  if(b[o]===0xff && b[o+1]===0xd8) return 'image/jpeg';
  if(b[o]===0x89 && b[o+1]===0x50 && b[o+2]===0x4e && b[o+3]===0x47) return 'image/png';
  if(b[o]===0x47 && b[o+1]===0x49 && b[o+2]===0x46) return 'image/gif';
  return 'image/jpeg';
}
function extractCoverArt(buf){
  const u8 = new Uint8Array(buf);
  // ID3v2 APIC（MP3）
  if(u8.length>10 && u8[0]===0x49 && u8[1]===0x44 && u8[2]===0x33){
    const ver=u8[3], flags=u8[5], size=syncsafe(u8,6);
    const end=Math.min(10+size, u8.length);
    let off=10;
    if(flags&0x40){ const es=(ver>=4)?syncsafe(u8,off):u32be(u8,off); off += (ver>=4)?es:(es+4); }
    while(off+10<=end){
      const id=fourCC(u8,off);
      const fsize=(ver>=4)?syncsafe(u8,off+4):u32be(u8,off+4);
      if(fsize<=0 || off+10+fsize>end) break;
      if(id==='APIC'){
        const ds=off+10, de=off+10+fsize, enc=u8[ds];
        let p=ds+1, ms=p;
        while(p<de && u8[p]!==0) p++;
        const mime=(p>ms)?String.fromCharCode.apply(null, Array.from(u8.subarray(ms,p))):'image/jpeg';
        p++; p++; // null + picture type
        if(enc===1||enc===2){ while(p+1<de && !(u8[p]===0&&u8[p+1]===0)) p+=2; p+=2; }
        else { while(p<de && u8[p]!==0) p++; p++; }
        if(p<de) return { mime:(mime.indexOf('/')>=0?mime:'image/jpeg'), data:u8.slice(p,de) };
      }
      off += 10+fsize;
    }
  }
  // MP4 covr（M4A）
  if(u8.length>12 && fourCC(u8,4)==='ftyp'){
    function walk(start,end){
      let o=start;
      while(o+8<=end){
        let sz=u32be(u8,o), hdr=8;
        const typ=fourCC(u8,o+4);
        if(sz===1) break;
        if(sz===0) sz=end-o;
        if(sz<8) break;
        if(typ==='moov'||typ==='udta'||typ==='meta'||typ==='ilst'){
          let cs=o+hdr; if(typ==='meta') cs+=4;
          const r=walk(cs, o+sz); if(r) return r;
        } else if(typ==='covr'){
          let d=o+hdr;
          while(d+8<=o+sz){
            const dsz=u32be(u8,d), dt=fourCC(u8,d+4);
            if(dt==='data' && dsz>=16){
              const is=d+16, ie=Math.min(d+dsz, o+sz);
              if(ie>is) return { mime:sniffMime(u8,is), data:u8.slice(is,ie) };
            }
            if(dsz<8) break; d+=dsz;
          }
        }
        o+=sz;
      }
      return null;
    }
    const r=walk(0, u8.length); if(r) return r;
  }
  return null;
}
function loadCoverArt(arrayBuf){
  const c=extractCoverArt(arrayBuf);
  if(!c) return;
  const blob=new Blob([c.data], {type:c.mime});
  const url=URL.createObjectURL(blob);
  const img=new Image();
  img.onload=()=>{ coverImage=img; };
  img.src=url;
}

/* ============================== Web Worker（分析+谱面生成） ============================== */
function buildWorker(){
  const src = '' +
'var ANALYSIS_SR=22050, FFT_SIZE=1024, HOP=512;\n' +
'var HOP_SEC=HOP/ANALYSIS_SR;\n' +
'var DIFF={\n' +
'  easy:{subdiv:1,holdProb:0.0,flick:false,minGap:0.46,fillProb:0,chordProb:0},\n' +
'  normal:{subdiv:2,holdProb:0.46,flick:false,minGap:0.16,fillProb:0.24,chordProb:0.22},\n' +
'  hard:{subdiv:4,holdProb:0.48,flick:true,minGap:0.085,fillProb:0.82,chordProb:0.34}\n' +
'};\n' +
'var __rngState=1;\n' +
'function seedRng(s){__rngState=(s>>>0)||1;}\n' +
'function rnd(){__rngState=(__rngState*1664525+1013904223)>>>0;return __rngState/4294967296;}\n' +
'function fft(re,im){\n' +
'  var n=re.length;\n' +
'  for(var i=1,j=0;i<n;i++){var bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){var t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}\n' +
'  for(var len=2;len<=n;len<<=1){\n' +
'    var ang=-2*Math.PI/len, wr=Math.cos(ang), wi=Math.sin(ang);\n' +
'    for(var i=0;i<n;i+=len){\n' +
'      var cr=1,ci=0;\n' +
'      for(var k=0;k<len/2;k++){\n' +
'        var ur=re[i+k],ui=im[i+k];\n' +
'        var vr=re[i+k+len/2]*cr-im[i+k+len/2]*ci;\n' +
'        var vi=re[i+k+len/2]*ci+im[i+k+len/2]*cr;\n' +
'        re[i+k]=ur+vr; im[i+k]=ui+vi;\n' +
'        re[i+k+len/2]=ur-vr; im[i+k+len/2]=ui-vi;\n' +
'        var nr=cr*wr-ci*wi; ci=cr*wi+ci*wr; cr=nr;\n' +
'      }\n' +
'    }\n' +
'  }\n' +
'}\n' +
'function movingAvg(a,w){var o=new Float32Array(a.length);var acc=0;for(var i=0;i<a.length;i++){acc+=a[i];if(i>=w)acc-=a[i-w];o[i]=acc/Math.min(i+1,w);}return o;}\n' +
'function percentile(a,p){var c=Array.prototype.slice.call(a).sort(function(x,y){return x-y;});var i=Math.round((c.length-1)*p);return c[i]||0;}\n' +
'function nearestOnset(onsets,time){\n' +
'  var lo=0,hi=onsets.length-1,ans=-1;\n' +
'  while(lo<=hi){var mid=(lo+hi)>>1;if(onsets[mid].time<=time){ans=mid;lo=mid+1;}else hi=mid-1;}\n' +
'  if(ans<0)return 0;\n' +
'  if(ans+1<onsets.length && Math.abs(onsets[ans+1].time-time)<Math.abs(onsets[ans].time-time))return ans+1;\n' +
'  return ans;\n' +
'}\n' +
'function analyze(mono){\n' +
'  var N=mono.length, nFrames=Math.floor((N-FFT_SIZE)/HOP)+1;\n' +
'  if(nFrames<16){self.postMessage({type:"error",message:"音频过短，无法分析"});return null;}\n' +
'  var duration=N/ANALYSIS_SR;\n' +
'  var onset=new Float32Array(nFrames), rms=new Float32Array(nFrames);\n' +
'  var bLow=new Float32Array(nFrames), bMid=new Float32Array(nFrames);\n' +
'  var bHigh=new Float32Array(nFrames), bUHF=new Float32Array(nFrames);\n' +
'  var prevMag=new Float32Array(FFT_SIZE/2+1), re=new Float32Array(FFT_SIZE), im=new Float32Array(FFT_SIZE);\n' +
'  var win=new Float32Array(FFT_SIZE);\n' +
'  for(var i=0;i<FFT_SIZE;i++)win[i]=0.5*(1-Math.cos(2*Math.PI*i/(FFT_SIZE-1)));\n' +
'  for(var f=0;f<nFrames;f++){\n' +
'    var st=f*HOP, en=0;\n' +
'    for(var i=0;i<FFT_SIZE;i++){var v=mono[st+i]*win[i];re[i]=v;im[i]=0;en+=v*v;}\n' +
'    rms[f]=Math.sqrt(en/FFT_SIZE);\n' +
'    fft(re,im);\n' +
'    var flux=0, bl=0, bm=0, bh=0, bu=0;\n' +
'    for(var k=0;k<=FFT_SIZE/2;k++){\n' +
'      var m=Math.sqrt(re[k]*re[k]+im[k]*im[k]);\n' +
'      var d=m-prevMag[k]; if(d>0)flux+=d; prevMag[k]=m;\n' +
'      if(k<=11)bl+=m; else if(k<=92)bm+=m; else if(k<=371)bh+=m; else bu+=m;\n' +
'    }\n' +
'    onset[f]=flux; bLow[f]=bl; bMid[f]=bm; bHigh[f]=bh; bUHF[f]=bu;\n' +
'    if((f&1023)===0)self.postMessage({type:"progress",frac:f/nFrames,stage:"频谱分析 / onset 检测"});\n' +
'  }\n' +
'  var oMean=0; for(var i2=0;i2<nFrames;i2++)oMean+=onset[i2]; oMean/=nFrames;\n' +
'  var oVar=0; for(var i3=0;i3<nFrames;i3++){var d2=onset[i3]-oMean;oVar+=d2*d2;} oVar/=nFrames;\n' +
'  var oStd=Math.sqrt(oVar), normScale=oMean+3*oStd;\n' +
'  var norm=new Float32Array(nFrames);\n' +
'  for(var i4=0;i4<nFrames;i4++)norm[i4]=Math.min(1,onset[i4]/(normScale||1));\n' +
'  var thr=oMean+1.2*oStd;\n' +
'  var onsets=[];\n' +
'  for(var t2=1;t2<nFrames-1;t2++){\n' +
'    if(onset[t2]>thr && onset[t2]>onset[t2-1] && onset[t2]>=onset[t2+1]){\n' +
'      var tot=bLow[t2]+bMid[t2]+bHigh[t2]+bUHF[t2];\n' +
'      onsets.push({time:t2*HOP_SEC,strength:norm[t2],highFrac:(bHigh[t2]+bUHF[t2])/(tot||1),frame:t2});\n' +
'    }\n' +
'  }\n' +
'  self.postMessage({type:"progress",frac:0.72,stage:"节拍(BPM)估计"});\n' +
'  // 自相关估计 BPM\n' +
'  var maxLag=Math.round(4.0/HOP_SEC);\n' +
'  var ac=new Float32Array(maxLag+1), cov0=0;\n' +
'  for(var i5=0;i5<nFrames;i5++){var d3=onset[i5]-oMean;cov0+=d3*d3;}\n' +
'  for(var lag=1;lag<=maxLag;lag++){\n' +
'    var s=0;\n' +
'    for(var t3=lag;t3<nFrames;t3++)s+=(onset[t3]-oMean)*(onset[t3-lag]-oMean);\n' +
'    ac[lag]=cov0>1e-9?s/cov0:0;\n' +
'  }\n' +
'  function comb(bpm){var tau=60/(bpm*HOP_SEC);var sc=0;for(var k=1;k<=4;k++){var idx=Math.round(k*tau);if(idx<ac.length)sc+=ac[idx];}return sc;}\n' +
'  function prior(bpm){if(bpm>=90&&bpm<=170)return 1.0;if(bpm>=70&&bpm<90)return 0.95;if(bpm>170&&bpm<=190)return 0.95;return 0.7;}\n' +
'  var bestBpm=120,bestScore=-1e9;\n' +
'  for(var bpm=60;bpm<=200;bpm+=0.5){var sc=comb(bpm)*prior(bpm);if(sc>bestScore){bestScore=sc;bestBpm=bpm;}}\n' +
'  var cands=[bestBpm]; if(bestBpm/2>=55)cands.push(bestBpm/2); if(bestBpm*2<=215)cands.push(bestBpm*2);\n' +
'  for(var ci=0;ci<cands.length;ci++){var c2=comb(cands[ci])*prior(cands[ci]);if(c2>bestScore){bestScore=c2;bestBpm=cands[ci];}}\n' +
'  // 相位 + 节拍网格\n' +
'  var periodF=60/(bestBpm*HOP_SEC), P=Math.round(periodF);\n' +
'  var bestPh=0,bestPhS=-1e9;\n' +
'  for(var ph=0;ph<P;ph++){var s2=0;for(var t4=ph;t4<nFrames;t4+=P)s2+=norm[t4];if(s2>bestPhS){bestPhS=s2;bestPh=ph;}}\n' +
'  var beats=[]; var prev=-1e9;\n' +
'  var snapWin=0.35*periodF*HOP_SEC, minSep=0.5*periodF*HOP_SEC;\n' +
'  for(var t5=bestPh;t5<nFrames;t5+=P){\n' +
'    var time=t5*HOP_SEC, bt=time;\n' +
'    if(onsets.length){var ni=nearestOnset(onsets,time);var o=onsets[ni];if(Math.abs(o.time-time)<snapWin)bt=o.time;}\n' +
'    if(bt-prev>=minSep){beats.push(bt);prev=bt;}\n' +
'  }\n' +
'  self.postMessage({type:"progress",frac:0.86,stage:"节拍跟踪"});\n' +
'  // RMS 平滑、安静阈值、Hold 阈值\n' +
'  var smoothRms=movingAvg(rms,5);\n' +
'  var quietThr=percentile(smoothRms,0.25);\n' +
'  var holdThr=Math.max(0.03,percentile(smoothRms,0.75)*0.55);\n' +
'  // 音频实际结束位置（尾部静音检测）+ 静音阈值\n' +
'  var p95Energy=percentile(smoothRms,0.95);\n' +
'  var silenceThr=Math.max(0.002,p95Energy*0.03);\n' +
'  var lastActive=0; for(var ia=nFrames-1;ia>=0;ia--){if(smoothRms[ia]>silenceThr){lastActive=ia;break;}}\n' +
'  var audioEnd=Math.min(duration,(lastActive+8)*HOP_SEC);\n' +
'  // 置信度\n' +
'  var onsetRate=onsets.length/duration;\n' +
'  var fallback=false, warnings=[];\n' +
'  if(onsets.length<Math.max(8,duration*0.4)){fallback=true;warnings.push("Onset 稀疏，已使用均匀节拍降级生成");}\n' +
'  if(bestScore<0.5){fallback=true;warnings.push("BPM 置信度低，采用默认 120 BPM 均匀节拍");bestBpm=120;periodF=60/(bestBpm*HOP_SEC);P=Math.round(periodF);beats=[];for(var t6=P;t6<nFrames;t6+=P)beats.push(t6*HOP_SEC);}\n' +
'  if(beats.length<4){fallback=true;warnings.push("节拍数量过少，使用均匀节拍");beats=[];for(var t7=P;t7<nFrames;t7+=P)beats.push(t7*HOP_SEC);}\n' +
'  self.postMessage({type:"progress",frac:0.96,stage:"生成谱面"});\n' +
'  // 曲风/情绪启发式估计：慢歌→雪/雨，快歌→火花，中速→星点\n' +
'  var meanHigh=0; for(var io=0;io<onsets.length;io++)meanHigh+=onsets[io].highFrac; meanHigh=onsets.length?meanHigh/onsets.length:0;\n' +
'  var mood="calm"; if(bestBpm<100)mood=meanHigh<0.4?"snow":"rain"; else if(bestBpm>=130||meanHigh>0.6)mood="energetic";\n' +
'  return {nFrames:nFrames,duration:duration,bpm:bestBpm,confidence:bestScore,fallback:fallback,meanHigh:meanHigh,\n' +
'    beats:beats,onsets:onsets,smoothRms:smoothRms,quietThr:quietThr,holdThr:holdThr,warnings:warnings,mood:mood,audioEnd:audioEnd,silenceThr:silenceThr};\n' +
'}\n' +
'function findOnsetNear(ana,time,tol){\n' +
'  if(!ana.onsets.length)return null;\n' +
'  var ni=nearestOnset(ana.onsets,time); var o=ana.onsets[ni];\n' +
'  return Math.abs(o.time-time)<=tol?o:null;\n' +
'}\n' +
'function findHold(ana,start){\n' +
'  var f0=Math.round(start/HOP_SEC), thr=ana.holdThr;\n' +
'  var minF=Math.round(0.30/HOP_SEC), maxF=Math.round(2.5/HOP_SEC);\n' +
'  var end=f0, dip=0, dipMax=Math.round(0.15/HOP_SEC);\n' +
'  for(var i=f0;i<f0+maxF && i<ana.nFrames;i++){\n' +
'    if(ana.smoothRms[i]>=thr){end=i;dip=0;}\n' +
'    else{dip++;if(dip>dipMax)break;}\n' +
'  }\n' +
'  var d=end-f0;\n' +
'  if(d<minF)return null;\n' +
'  return {duration:Math.min(d*HOP_SEC,2.5)};\n' +
'}\n' +
'function patternsFor(n){\n' +
'  var P=[],i;\n' +
'  var fwd=[];for(i=0;i<n;i++)fwd.push(i);P.push(fwd);\n' +
'  var bwd=[];for(i=n-1;i>=0;i--)bwd.push(i);P.push(bwd);\n' +
'  var odd=[];for(i=0;i<n;i+=2)odd.push(i);for(i=1;i<n;i+=2)odd.push(i);P.push(odd);\n' +
'  var even=[];for(i=1;i<n;i+=2)even.push(i);for(i=0;i<n;i+=2)even.push(i);P.push(even);\n' +
'  var zig=[],half=Math.floor(n/2);for(i=0;i<n;i++)zig.push(i<half?i*2:n-1-(i-half)*2);P.push(zig);\n' +
'  return P;\n' +
'}\n' +
'function generateChart(ana,diffKey,laneCount){\n' +
'  var cfg=DIFF[diffKey], notes=[];\n' +
'  var period=60/ana.bpm;\n' +
'  var laneLast=[], lastNoteTime=-10;\n' +
'  for(var li=0;li<laneCount;li++)laneLast.push(-10);\n' +
'  // 收集候选时间（节拍 + 细分，细分点需有 onset）\n' +
'  var cands=[];\n' +
'  for(var bi=0;bi<ana.beats.length;bi++){\n' +
'    var bt=ana.beats[bi];\n' +
'    for(var s=0;s<cfg.subdiv;s++){\n' +
'      var t=bt+(s/cfg.subdiv)*period;\n' +
'      if(s===0){cands.push({t:t,isBeat:true,sub:0});}\n' +
'      else{var p=findOnsetNear(ana,t,0.045);if(p)cands.push({t:p.time,isBeat:false,sub:s,peak:p});else if(cfg.fillProb>0){var ef=Math.round(t/HOP_SEC);if(ef>=0&&ef<ana.nFrames&&ana.smoothRms[ef]>ana.quietThr*1.6&&rnd()<cfg.fillProb)cands.push({t:t,isBeat:false,sub:s,peak:null});}}\n' +
'    }\n' +
'  }\n' +
'  cands.sort(function(a,b){return a.t-b.t;});\n' +
'  var PATTERNS=patternsFor(laneCount);\n' +
'  var SAME_LANE_GAP=0.08, patIdx=0, patPos=0, noteCount=0;\n' +
'  function sib(l){return l^1;}\n' +
'  function chooseLane(time){\n' +
'    var usable=[];\n' +
'    for(var l=0;l<laneCount;l++){if(laneLast[l]+SAME_LANE_GAP<=time && laneLast[sib(l)]<time)usable.push(l);}\n' +
'    if(usable.length===0)return -1;\n' +
'    for(var k=0;k<laneCount;k++){var cand=PATTERNS[patIdx][(patPos+k)%laneCount];if(usable.indexOf(cand)>=0){patPos=(patPos+1)%laneCount;return cand;}}\n' +
'    return usable[0];\n' +
'  }\n' +
'  function energyAt(t){var f=Math.round(t/HOP_SEC);if(f<0)f=0;if(f>=ana.nFrames)f=ana.nFrames-1;return ana.smoothRms[f];}\n' +
'  for(var ci=0;ci<cands.length;ci++){\n' +
'    var c=cands[ci], t=c.t;\n' +
'    if(t<0.8||t>ana.audioEnd-0.2)continue;\n' +
'    if(t-lastNoteTime<cfg.minGap)continue;\n' +
'    var energy=energyAt(t), quiet=energy<ana.quietThr;\n' +
'    if(energy<ana.silenceThr)continue;\n' +
'    var peak=c.peak||findOnsetNear(ana,t,0.06);\n' +
'    var type="tap", hold=null;\n' +
'    if(cfg.holdProb>0 && c.isBeat && !quiet){hold=findHold(ana,t); if(hold && rnd()<cfg.holdProb)type="hold";}\n' +
'    if(type!=="hold" && cfg.flick && peak && peak.highFrac>0.55)type="flick";\n' +
'    if(diffKey==="easy" && (!c.isBeat || (quiet && rnd()<0.6)))continue;\n' +
'    if(diffKey==="normal" && !c.isBeat && quiet)continue;\n' +
'    if(diffKey==="hard" && quiet && rnd()<0.2)continue;\n' +
'    var lane=chooseLane(t);\n' +
'    if(lane<0)continue;\n' +
'    var note={time:t,lane:lane,type:type,duration:0};\n' +
'    if(type==="hold"){note.duration=hold.duration;note.end=t+hold.duration;laneLast[lane]=note.end;}\n' +
'    else laneLast[lane]=t;\n' +
'    notes.push(note); lastNoteTime=t;\n' +
'    // 和弦：同一时刻再落一个音符（只为 Tap），提升难度与手感层次\n' +
'    if(cfg.chordProb>0 && type==="tap" && !quiet && rnd()<cfg.chordProb){\n' +
'      var second=-1;\n' +
'      for(var q=0;q<laneCount;q++){ if(q!==lane) { if(laneLast[q]+SAME_LANE_GAP<=t){ second=q; break; } } }\n' +
'      if(second>=0){ laneLast[second]=t; notes.push({time:t,lane:second,type:"tap",duration:0}); }\n' +
'    }\n' +
'    noteCount++; if(noteCount%10===0)patIdx=(patIdx+1)%PATTERNS.length;\n' +
'  }\n' +
'  return {notes:notes,bpm:ana.bpm};\n' +
'}\n' +
'self.onmessage=function(e){\n' +
'  var msg=e.data;\n' +
'  if(msg.type==="analyze"){\n' +
'    seedRng(msg.seed != null ? (msg.seed>>>0) : 1);\n' +
'    var ana=analyze(msg.mono);\n' +
'    if(!ana)return;\n' +
'    var lanes={};\n' +
'    [4,6].forEach(function(n){\n' +
'      var c={};\n' +
'      ["easy","normal","hard"].forEach(function(d){c[d]=generateChart(ana,d,n);});\n' +
'      lanes[n]=c;\n' +
'    });\n' +
'    self.postMessage({type:"done",lanes:lanes,meta:{bpm:ana.bpm,confidence:ana.confidence,fallback:ana.fallback,warnings:ana.warnings,duration:ana.duration,onsetCount:ana.onsets.length,beatCount:ana.beats.length,mood:ana.mood,smoothRms:ana.smoothRms,hopSec:HOP_SEC,meanHigh:ana.meanHigh}});\n' +
'  }\n' +
'};\n';
  const blob = new Blob([src], {type:'application/javascript'});
  return new Worker(URL.createObjectURL(blob));
}

/* ============================== 文件导入 / 分析 ============================== */
async function handleFile(file){
  try{
    if(!file){
      toast('未选择文件', true); return;
    }
    const ext = (file.name.split('.').pop()||'').toLowerCase();
    const okExt = ['mp3','wav','ogg','oga','m4a','aac','flac','webm','mp4','opus'];
    if(okExt.indexOf(ext) < 0 && file.type.indexOf('audio') < 0){
      toast('不是支持的音频文件（MP3/WAV/OGG/M4A/FLAC 等）', true); return;
    }
    ensureAudioCtx();
    lyrics = []; lyricIndex = -1; lastCurText = '';
    lrcRaw = ''; currentLibraryId = null; charts = null; meta = null; chartSets = null;
    currentBuiltinIndex = -1; pendingChallenge = null; audioUrl = ''; curGdSource = ''; curGdId = '';
    show('analyze');
    $('analyzeText').textContent = '解码音频…';
    $('analyzeBar').style.width = '3%';
    let buf;
    try{
      const arrayBuf = await file.arrayBuffer();
      coverImage = null;
      try{ loadCoverArt(arrayBuf); }catch(e){ coverImage = null; }
      buf = await audioCtx.decodeAudioData(arrayBuf);
    }catch(e){
      toast('无法解码该音频，可能不是有效音频文件', true);
      show('import'); return;
    }
    if(buf.duration < 5){
      toast('音频过短（<5 秒），请选择更长的音频', true);
      show('import'); return;
    }
    const songInfo = parseSongName(file.name);
    const key = file.name + '|' + file.size;
    startAnalysis(buf, file.name, key,
      {file, title:songInfo.title, artist:songInfo.artist, key});
  }catch(err){
    toast('导入失败：' + err.message, true);
    show('import');
  }
}
function hash32(str){
  let h = 2166136261;
  for(let i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/* ---------- 分享二维码：把内置曲 + 谱面 seed + 战绩压进 URL ---------- */
function b64urlEncodeUtf8(str){
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for(let i=0;i<bytes.length;i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64urlDecodeUtf8(s){
  let t = String(s || '').replace(/-/g,'+').replace(/_/g,'/');
  while(t.length % 4) t += '=';
  const bin = atob(t);
  const bytes = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}
function diffCode(d){ return d === 'easy' ? 'e' : d === 'hard' ? 'h' : 'n'; }
function diffFromCode(c){ return c === 'e' ? 'easy' : c === 'h' ? 'hard' : 'normal'; }
function buildSharePayload(){
  const total = counts.perfect + counts.good + counts.miss;
  const acc = total ? (counts.perfect + counts.good*0.6) / total * 100 : 100;
  const badge = computeRunBadge(false, quitEarly) || '';
  const p = {v:1, s:currentBuiltinIndex, d:diffCode(selectedDiff), z:currentSeed||0,
    sc:score, a:Math.round(acc*10), p:counts.perfect, pp:counts.perfectPlus,
    g:counts.good, m:counts.miss, c:maxCombo, b:badge,
    l:laneCount, w:viewMode};
  if(currentBuiltinIndex < 0) p.t = String(fileName || '').slice(0,36);
  /* 流媒体 / 直链曲目：把音频直链一起写进二维码，扫码端直接下载同一段音频 */
  if(/^https?:\/\//i.test(audioUrl || '')) p.u = audioUrl;
  /* 直链会过期，附上音乐台坐标，扫码端可重新解析 */
  if(curGdSource && curGdId){ p.gs = curGdSource; p.gid = String(curGdId); }
  return p;
}
function buildShareUrl(){
  const p = buildSharePayload();
  /* 本地文件既没有内置曲也没有直链：二维码只能落在站点首页 */
  if(currentBuiltinIndex < 0 && !p.u && !p.gid) return MUSIC_BASE;
  try{ return MUSIC_BASE + '#rf=' + b64urlEncodeUtf8(JSON.stringify(p)); }
  catch(e){ console.warn('分享链接生成失败', e); return MUSIC_BASE; }
}
function readShareChallenge(){
  const m = (location.hash || '').match(/(?:#|&)rf=([A-Za-z0-9_-]+)/);
  if(!m) return null;
  try{
    const p = JSON.parse(b64urlDecodeUtf8(m[1]));
    if(!p || (p.v !== 1 && p.v !== 2)) return null;
    if(p.d) p.d = diffFromCode(p.d);
    return p;
  }catch(e){ return null; }
}
function drawQRCode(g, text, x, y, size){
  try{
    const qr = qrcode(0, 'L');
    qr.addData(text, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    const cell = size / (n + 8);
    const pad = cell * 4;
    g.fillStyle = '#ffffff';
    g.fillRect(x, y, size, size);
    g.fillStyle = '#0a1018';
    for(let r=0;r<n;r++){
      for(let c=0;c<n;c++){
        if(qr.isDark(r,c)) g.fillRect(x + pad + c*cell, y + pad + r*cell, cell + 0.25, cell + 0.25);
      }
    }
    return true;
  }catch(e){ console.warn('二维码绘制失败', e); return false; }
}
function maybeLoadSharedChallenge(){
  const p = readShareChallenge();
  if(!p) return;
  if(p.l === 4 || p.l === 6){ laneCount = p.l; LANE_KEYS = KEYMAPS[laneCount]; }
  if(p.w === '2d' || p.w === '3d'){ viewMode = p.w; }
  if(Number.isInteger(p.s) && p.s >= 0 && p.s < BUILTIN_SONGS.length){
    loadBuiltinSong(p.s, p);
    return;
  }
  /* 流媒体 / 直链曲目：按二维码里的音频直链重新下载，再用同一个 seed 复现谱面。
     直链（网易云等）有时效，失败时用 GD 音乐台的 source + id 重新解析一次。 */
  const canGd = (p.gs && p.gid);
  if(/^https?:\/\//i.test(p.u || '') || canGd){
    if(p.d) selectedDiff = p.d;
    toast('正在按分享卡重新载入同一首曲目…');
    const key = 'shared|' + (p.u || (p.gs + '|' + p.gid));
    pendingSharedChart = null;
    ensureAudioCtx();
    /* 复用加载流程，seed 传进去保证谱面一致 */
    show('analyze');
    $('analyzeText').textContent = '下载分享音频…';
    $('analyzeBar').style.width = '4%';
    const grab = url => fetch(url, {mode:'cors'}).then(r=>{ if(!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
    let pchain = Promise.resolve('');
    if(/^https?:\/\//i.test(p.u || '')) pchain = grab(p.u).then(ab=> ab);
    pchain.catch(()=> null).then(async ab=>{
      if(!ab && canGd){
        toast('分享直链已失效，正在从音乐台重新获取…');
        const fresh = await gdAudio({ gd:{ source:p.gs, id:p.gid }, title:p.t || '' });
        if(!fresh) throw new Error('音频链接已失效，请手动导入这首曲目');
        ab = await grab(fresh);
        curGdSource = p.gs; curGdId = p.gid;
        audioUrl = fresh;
      }
      return audioCtx.decodeAudioData(ab);
    }).then(async buf=>{
      /* 顺带把歌词也取回来（二维码里放不下整段歌词） */
      if(canGd){
        try{
          const l = await gdLyric({ gd:{ source:p.gs, id:p.gid, lyricId:p.gid } });
          if(l){
            lrcRaw = l; lyrics = parseLRC(l); lyricIndex = -1; lastCurText = '';
            if($('lrcStatus')) $('lrcStatus').textContent = '歌词已加载：' + lyrics.length + ' 行';
          }
        }catch(e){}
      }
      startAnalysis(buf, p.t || '分享曲目', key, null, p.z);
    }).catch(err=>{
      toast('分享音频载入失败：' + (err.message || err), true);
      show('import');
    });
  }
}
function startAnalysis(buf, name, key, saveInfo, seedOverride){
  audioBuffer = buf;
  fileName = name.replace(/\.[^.]+$/, '');
  fileKey = key;
  currentSeed = (seedOverride != null && isFinite(seedOverride)) ? (Number(seedOverride) >>> 0) : hash32(key);
  $('analyzeText').textContent = '混音 / 重采样…';
  $('analyzeBar').style.width = '8%';
  // 解绑旧 worker
  if(worker){ worker.terminate(); }
  worker = buildWorker();
  worker.onmessage = async function(ev){
    const m = ev.data;
    if(m.type === 'progress'){
      $('analyzeBar').style.width = Math.round(8 + m.frac*88) + '%';
      $('analyzeText').textContent = m.stage + '  ' + Math.round(m.frac*100) + '%';
    } else if(m.type === 'done'){
      meta = m.meta;
      chartSets = m.lanes || (m.charts ? {4:m.charts} : null);
      if(chartSets && !chartSets[laneCount]){ laneCount = 4; LANE_KEYS = KEYMAPS[4]; }
      if(chartSets) charts = chartSets[laneCount] || chartSets[4];
      chartOrigin = 'auto';
      chartStamp = '';
      if(pendingSharedChart){
        applySharedChart(pendingSharedChart);
        pendingSharedChart = null;
        showReady();
      }else{
        showReady();
        withTimeout(restoreCustomCharts(), 4000, false).then(changed=>{
          if(!changed) return;
          charts = (chartSets && chartSets[laneCount]) || charts;
          showReady();
        }).catch(()=>{});
      }
      if(saveInfo) persistImportedSong(saveInfo).catch(e=>{
        console.warn('加入曲库失败', e);
        toast('保存到曲库失败：' + (e.message || '未知错误'), true);
      });
    } else if(m.type === 'error'){
      toast(m.message, true); show('import');
    }
  };
  worker.onerror = function(e){
    toast('分析过程出错：' + (e.message||'未知'), true);
    show('import');
  };
  // 主线程混音 + 重采样后转交 worker（避免 UI 冻结在分析循环）
  const mono = mixdownMono(buf);
  const rs = resample(mono, buf.sampleRate, 22050);
  worker.postMessage({type:'analyze', mono: rs, seed: currentSeed}, [rs.buffer]);
}

/* ---------- 内置曲目 ---------- */
const MUSIC_BASE = 'https://music.roka.ink/';
const BUILTIN_SONGS = [
  {title:"Things You Said", artist:"Cody Fry", file:"Cody Fry - Things You Said.mp3", lrc:"Cody Fry _ Abby Cates - Things You Said_EM.lrc", cover:"Things Tou Said.png", duration:225},
  {title:"Welcome Home", artist:"Radical Face", file:"Radical Face - Welcome Home.mp3", lrc:"Radical Face - Welcome Home_EM.lrc", cover:"Welcome Home.png", duration:237},
  {title:"我怀念的", artist:"孙燕姿", file:"孙燕姿 - 我怀念的.mp3", lrc:"孙燕姿 - 我怀念的_EG.lrc", cover:"我怀念的.png", duration:279},
  {title:"朋友的酒", artist:"希玥不月半", file:"希玥不月半 - 朋友的酒.mp3", lrc:"希玥不月半 - 朋友的酒 (DJ-夢ノ結唱)_EM.lrc", cover:"朋友的酒.png", duration:186},
  {title:"小幸运", artist:"田馥甄", file:"田馥甄 - 小幸运.mp3", lrc:"田馥甄 - 小幸运_EM.lrc", cover:"小幸运.png", duration:239}
];
function escapeHtml(s){ return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function renderBuiltinSongs(){
  const list = $('builtinList');
  if(!list) return;
  list.innerHTML = '';
  const q = searchQuery;
  const rows = [];
  BUILTIN_SONGS.forEach((s, i) => {
    if(!q || (s.title + ' ' + s.artist).toLowerCase().includes(q)) rows.push({s, i});
  });
  if(!rows.length){
    const d = document.createElement('div');
    d.className = 'song-empty';
    d.textContent = '没有匹配的示例曲目';
    list.appendChild(d);
    return;
  }
  rows.forEach(({s, i}) => {
    const b = document.createElement('button');
    b.className = 'song-card builtin-card';
    b.innerHTML =
      '<img class="card-cover" src="'+encodeURI(MUSIC_BASE + s.cover)+'" alt="" loading="lazy">' +
      '<div class="card-info">' +
        '<div class="card-title">'+escapeHtml(s.title)+'</div>' +
        '<div class="card-artist">'+escapeHtml(s.artist)+'</div>' +
        '<div class="card-meta">'+fmtTime(s.duration||0)+' · 4 / 6 键 · 2D / 3D · 歌词同步</div>' +
        '<div class="builtin-diffs">' +
          '<span class="lv-pill" style="--lv:'+LEVEL_COLOR.easy+'">E<small>1–4</small></span>' +
          '<span class="lv-pill" style="--lv:'+LEVEL_COLOR.normal+'">N<small>6–10</small></span>' +
          '<span class="lv-pill" style="--lv:'+LEVEL_COLOR.hard+'">D<small>11–14</small></span>' +
        '</div>' +
      '</div>' +
      '<div class="card-dur">开始 ▶</div>';
    b.addEventListener('click', ()=> loadBuiltinSong(i));
    list.appendChild(b);
  });
}
/* ---------- 本地曲库（IndexedDB） ---------- */
function parseSongName(name){
  const base = String(name || '').replace(/\.[^.]+$/, '').trim();
  const m = base.match(/^(.+?)\s+-\s+(.+)$/);
  return m ? {artist:m[1].trim(), title:m[2].trim()} : {artist:'本地导入', title:base || '未命名'};
}
function coverDataUrl(img){
  try{
    if(!img || !img.complete || !img.naturalWidth) return '';
    const max = 320;
    const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * sc));
    c.height = Math.max(1, Math.round(img.naturalHeight * sc));
    const g = c.getContext('2d');
    g.fillStyle = '#0b0d17'; g.fillRect(0,0,c.width,c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  }catch(e){ return ''; }
}
function openLibraryDB(){
  return new Promise((resolve, reject)=>{
    if(!('indexedDB' in window)){ reject(new Error('浏览器不支持 IndexedDB')); return; }
    let req;
    try{ req = indexedDB.open('rhythmforge_library', 2); }
    catch(e){ reject(e); return; }
    req.onupgradeneeded = ()=>{
      const db = req.result;
      if(!db.objectStoreNames.contains('songs')) db.createObjectStore('songs', {keyPath:'id'});
      if(!db.objectStoreNames.contains('tracks')) db.createObjectStore('tracks', {keyPath:'id'});
        if(!db.objectStoreNames.contains('charts')) db.createObjectStore('charts', {keyPath:'id'});
    };
    req.onsuccess = ()=> resolve(req.result);
    req.onerror = ()=> reject(req.error || new Error('曲库打开失败'));
    req.onblocked = ()=> reject(new Error('曲库被其他页面占用'));
  });
}
function idbReq(req){
  return new Promise((res, rej)=>{ req.onsuccess = ()=>res(req.result); req.onerror = ()=>rej(req.error); });
}
function txDone(tx){
  return new Promise((res, rej)=>{
    tx.oncomplete = ()=>res();
    tx.onerror = ()=>rej(tx.error || new Error('曲库事务失败'));
    tx.onabort = ()=>rej(tx.error || new Error('曲库事务中止'));
  });
}
async function libraryAll(){
  if(!libraryDB) return [];
  const tx = libraryDB.transaction('songs', 'readonly');
  return await idbReq(tx.objectStore('songs').getAll());
}
async function libraryTrack(id){
  if(!libraryDB) return null;
  const tx = libraryDB.transaction('tracks', 'readonly');
  return await idbReq(tx.objectStore('tracks').get(id));
}
async function libraryPut(metaRec, trackRec){
  if(!libraryDB) throw new Error('曲库未就绪');
  const tx = libraryDB.transaction(['songs','tracks'], 'readwrite');
  tx.objectStore('songs').put(metaRec);
  tx.objectStore('tracks').put(trackRec);
  await txDone(tx);
}
async function libraryRemove(id){
  if(!libraryDB) throw new Error('曲库未就绪');
  const tx = libraryDB.transaction(['songs','tracks'], 'readwrite');
  tx.objectStore('songs').delete(id);
  tx.objectStore('tracks').delete(id);
  await txDone(tx);
}
function initLibrary(){
  if(libraryDB) return Promise.resolve(libraryDB);
  if(libraryOpenPromise) return libraryOpenPromise;
  libraryOpenPromise = (async ()=>{
    try{
      libraryDB = await openLibraryDB();
      const rows = await libraryAll();
      librarySongs = rows.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
      libraryReady = true;
      renderLibrarySongs();
      return libraryDB;
    }catch(e){
      console.warn('本地曲库不可用', e);
      libraryReady = false;
      return null;
    }
  })();
  return libraryOpenPromise;
}
async function refreshLibrary(){
  if(!libraryDB) return;
  try{
    const rows = await libraryAll();
    librarySongs = rows.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    renderLibrarySongs();
  }catch(e){ console.warn('读取曲库失败', e); }
}
/* 曲目代表等级：优先当前所选难度的等级，没有就退到普通 */
function libSongLevel(s){
  const lv = s.levels || {};
  const pick = lv[selectedDiff] || lv.normal || lv.easy || lv.hard;
  if(pick && pick.level) return pick;
  /* 老数据没有 levels：用音符数粗估，保证不报错 */
  const n = s.notesCount || 0;
  const est = Math.max(1, Math.min(14, Math.round(2.6 + n / 90)));
  const band = est <= 4 ? 'easy' : est <= 10 ? 'normal' : 'hard';
  return {level:est, name:LEVEL_NAME[band], tag:LEVEL_TAG[band], band};
}
function libBandOf(level){ return level <= 6 ? 'low' : level <= 8 ? 'mid' : 'high'; }
function renderLibrarySongs(){
  const list = $('libList');
  if(!list) return;
  const emptyBox = $('libEmpty'), emptyText = $('libEmptyText'), emptyIco = $('libEmptyIco');
  const foot = $('libFoot');
  const q = searchQuery;
  const band = libFilterBand;
  const filtering = !!q || band !== 'all';
  list.innerHTML = '';
  const rows = librarySongs.filter(s=>{
    if(q){
      const hay = ((s.title||'')+' '+(s.artist||'')+' '+(s.lrcRaw||'')+' '+(s.mood||'')+' '+insightMoodText(s.mood)+' bpm '+Math.round(s.bpm||0)).toLowerCase();
      if(!hay.includes(q)) return false;
    }
    if(band !== 'all' && libBandOf(libSongLevel(s).level) !== band) return false;
    return true;
  });
  /* 排序 */
  const sortBy = libSortMode;
  const maxLv = s=>{ const l = s.levels || {}; return Math.max(l.easy?.level||0, l.normal?.level||0, l.hard?.level||0); };
  rows.sort((a,b)=>{
    if(sortBy === 'name') return String(a.title||'').localeCompare(String(b.title||''), 'zh-Hans-CN');
    if(sortBy === 'bpm') return (b.bpm||0) - (a.bpm||0);
    if(sortBy === 'level') return maxLv(b) - maxLv(a);
    return (b.createdAt||0) - (a.createdAt||0);
  });
  const showEmpty = !rows.length;
  if(emptyBox){
    emptyBox.style.display = showEmpty ? 'flex' : 'none';
    if(showEmpty && emptyText){
      if(!librarySongs.length){
        emptyIco.textContent = '🎧';
        emptyText.textContent = '我的库还是空的 · 先从流媒体搜索或本地导入一首吧';
      }else{
        emptyIco.textContent = '🔍';
        emptyText.textContent = '没找到「' + (q || '该难度区间') + '」相关的曲目';
      }
    }
  }
  if(foot) foot.style.display = (librarySongs.length && !filtering) || !librarySongs.length ? 'flex' : 'none';
  if(showEmpty) return;
  rows.forEach(s=>{
    const card = document.createElement('div');
    card.className = 'song-card lib-card';
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const cover = s.coverData
      ? '<img class="card-cover" src="'+escapeHtml(s.coverData)+'" alt="">'
      : '<div class="card-cover lib-cover">♪</div>';
    const li = libSongLevel(s);
    const bits = [];
    if(s.bpm) bits.push('BPM ' + Math.round(s.bpm));
    if(s.duration) bits.push(fmtTime(s.duration));
    if(s.source === 'stream') bits.push('流媒体');
    else if(s.source === 'local') bits.push('本地');
    if(libSortMode === 'level' && s.levels) bits.push('E' + (s.levels.easy?.level||'–') + ' / N' + (s.levels.normal?.level||'–') + ' / D' + (s.levels.hard?.level||'–'));
    const metaLine = bits.length ? '<div class="card-meta">'+bits.join(' · ')+'</div>' : '';
    card.innerHTML =
      cover +
      '<div class="card-info">' +
        '<div class="card-title">'+escapeHtml(s.title || '未命名')+'</div>' +
        '<div class="card-artist">'+escapeHtml(s.artist || '本地导入')+'</div>' +
        metaLine +
      '</div>' +
      '<div class="lib-side">' +
        '<span class="lv-pill" style="--lv:'+LEVEL_COLOR[li.band || 'normal']+'">'+li.tag+li.level+'<small>'+li.name+'</small></span>' +
        '<button class="lib-del" data-del="'+escapeHtml(s.id)+'" title="从曲库移除">✕</button>' +
      '</div>';
    card.addEventListener('click', ()=> loadLibrarySong(s.id));
    card.addEventListener('keydown', (ev)=>{
      if(ev.target !== card) return;
      if(ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); loadLibrarySong(s.id); }
    });
    const del = card.querySelector('.lib-del');
    del.addEventListener('click', async (ev)=>{
      ev.stopPropagation();
      if(!confirm('从曲库移除《' + (s.title || '未命名') + '》？')) return;
      try{
        await libraryRemove(s.id);
        if(currentLibraryId === s.id) currentLibraryId = null;
        await refreshLibrary();
        toast('已从曲库移除');
      }catch(e){ toast('移除失败：' + e.message, true); }
    });
    list.appendChild(card);
  });
}
async function loadLibrarySong(id){
  const rec = librarySongs.find(s=>s.id === id);
  if(!rec){ toast('曲库中没有这首曲子', true); return; }
  ensureAudioCtx();
  show('analyze');
  $('analyzeText').textContent = '从曲库读取…';
  $('analyzeBar').style.width = '4%';
  try{
    const track = await libraryTrack(id);
    if(!track || !track.audioBlob) throw new Error('曲库音频缺失');
    $('analyzeText').textContent = '解码音频…';
    $('analyzeBar').style.width = '30%';
    const ab = await track.audioBlob.arrayBuffer();
    const buf = await audioCtx.decodeAudioData(ab);
    if(!track.charts || !track.meta) throw new Error('谱面数据缺失');
    audioBuffer = buf;
    chartSets = track.chartSets || {4: track.charts};
    charts = chartSets[laneCount] || chartSets[4];
    if(!chartSets[laneCount]){ laneCount = 4; LANE_KEYS = KEYMAPS[4]; }
    chartOrigin = 'auto'; chartStamp = '';
    audioUrl = rec.audioUrl || '';
    curGdSource = rec.gdSource || '';
    curGdId = rec.gdId || '';
    meta = track.meta;
    fileKey = rec.key || ('library:' + id);
    fileName = (rec.artist && rec.artist !== '本地导入') ? (rec.artist + ' - ' + rec.title) : (rec.title || rec.fileName || '本地曲目');
    lrcRaw = rec.lrcRaw || '';
    lyrics = lrcRaw ? parseLRC(lrcRaw) : [];
    lyricIndex = -1; lastCurText = '';
    coverImage = null;
    if(rec.coverData){
      const img = new Image();
      img.onload = ()=>{ coverImage = img; };
      img.src = rec.coverData;
    }
    currentLibraryId = id;
    currentBuiltinIndex = -1;
    pendingChallenge = null;
    selectedDiff = rec.selectedDiff || 'normal';
    mode = 'song';
    $('analyzeBar').style.width = '100%';
    showReady();
  }catch(e){
    toast('曲库曲目加载失败：' + e.message, true);
    show('import');
  }
}
async function persistImportedSong(info){
  if(!charts || !meta) return;
  const snapshot = {
    charts, chartSets, meta,
    duration: audioBuffer ? audioBuffer.duration : 0,
    lrcRaw,
    coverData: coverDataUrl(coverImage),
    selectedDiff
  };
  if(!libraryDB) await initLibrary();
  if(!libraryDB){ toast('本地曲库不可用，本次仍可正常游玩', true); return; }
  const key = info.key || (info.file.name + '|' + info.file.size);
  const id = 'lib:' + hash32(key).toString(36);
  const old = librarySongs.find(s=>s.id === id);
  /* 预存三个难度的等级信息，我的库里不用重新分析就能显示 Lv. */
  const lvCharts = (snapshot.chartSets && (snapshot.chartSets[laneCount] || snapshot.chartSets[4])) || snapshot.charts;
  const levels = {};
  ['easy','normal','hard'].forEach(d=>{
    if(lvCharts && lvCharts[d]){
      const info2 = chartLevelInfo(lvCharts[d], d);
      levels[d] = {level:info2.level, name:info2.name, tag:info2.tag, notes:info2.notes};
    }
  });
  const metaRec = {
    id,
    title: info.title || '未命名',
    artist: info.artist || '本地导入',
    fileName: info.file.name,
    size: info.file.size,
    duration: snapshot.duration,
    bpm: snapshot.meta.bpm,
    mood: snapshot.meta.mood,
    lrcRaw: snapshot.lrcRaw,
    coverData: snapshot.coverData,
    notesCount: snapshot.charts.normal.notes.length,
    selectedDiff: snapshot.selectedDiff,
    source: info.source || 'local',
    audioUrl: info.audioUrl || '',
    gdSource: info.gdSource || '',
    gdId: info.gdId || '',
    levels: levels,
    createdAt: old ? old.createdAt : Date.now(),
    key: key
  };
  const trackRec = {id, audioBlob: info.file, charts: snapshot.charts, chartSets: snapshot.chartSets, meta: snapshot.meta, key: key, audioUrl: info.audioUrl || ''};
  try{
    await libraryPut(metaRec, trackRec);
    currentLibraryId = id;
    await refreshLibrary();
    toast('已加入我的曲库');
  }catch(e){
    console.warn('保存曲库失败', e);
    const msg = (e && e.name === 'QuotaExceededError') ? '空间不足，请先清理曲库' : (e.message || '未知错误');
    toast('保存到曲库失败：' + msg, true);
  }
}
function updateLibraryLrc(id, raw){
  if(!libraryDB || !id) return;
  try{
    const tx = libraryDB.transaction('songs', 'readwrite');
    const st = tx.objectStore('songs');
    const g = st.get(id);
    g.onsuccess = ()=>{
      const rec = g.result;
      if(rec){ rec.lrcRaw = raw; st.put(rec); }
    };
    tx.oncomplete = ()=>{
      const item = librarySongs.find(s=>s.id === id);
      if(item) item.lrcRaw = raw;
    };
    tx.onerror = ()=>{ console.warn('更新歌词失败', tx.error); };
  }catch(e){ console.warn('更新歌词失败', e); }
}

function loadBuiltinSong(i, challenge){
  const s = BUILTIN_SONGS[i];
  if(!s) return;
  ensureAudioCtx();
  currentBuiltinIndex = i;
  pendingChallenge = challenge || null;
  if(challenge && challenge.d) selectedDiff = diffFromCode(challenge.d);
  lyrics = []; lyricIndex = -1; lastCurText = '';
  lrcRaw = ''; currentLibraryId = null; charts = null; meta = null; chartSets = null;
  audioUrl = '';
  curGdSource = ''; curGdId = '';
  show('analyze');
  $('analyzeText').textContent = '加载示例曲目…';
  $('analyzeBar').style.width = '3%';
  // 歌词：从 music.roka.ink 在线获取（编码自动检测）
  const loadLrc = fetch(encodeURI(MUSIC_BASE + s.lrc)).then(r => { if(!r.ok) throw new Error('歌词 '+r.status); return r.arrayBuffer(); }).then(ab => {
    const text = decodeTextBuffer(ab);
    lrcRaw = text;
    const parsed = parseLRC(text);
    if(parsed.length) lyrics = parsed;
  }).catch(()=>{ lyrics = []; });
  // 音频：从 music.roka.ink 在线获取
  const loadAudio = fetch(encodeURI(MUSIC_BASE + s.file)).then(r => { if(!r.ok) throw new Error('音频 '+r.status); return r.arrayBuffer(); }).then(ab => {
    $('analyzeText').textContent = '解码音频…';
    $('analyzeBar').style.width = '6%';
    coverImage = null;
    try{ loadCoverArt(ab); }catch(e){ coverImage = null; }
    return audioCtx.decodeAudioData(ab).then(buf => {
      if(buf.duration < 5) throw new Error('音频过短');
      startAnalysis(buf, s.artist + ' - ' + s.title, s.file + '|' + Math.round(buf.duration),
        null, challenge ? challenge.z : undefined);
    });
  });
  Promise.allSettled([loadLrc, loadAudio]).then(res => {
    if(res[1].status === 'rejected'){
      toast('示例曲目在线加载失败（'+res[1].reason.message+'）。已切换到手动选择。', true);
      show('import');
      $('fileInput').click();
    }
  });
}

/* ============================== 准备页 ============================== */
function syncPlayStyleUI(){
  document.querySelectorAll('[data-play-mode]').forEach(b=>{
    b.classList.toggle('sel', b.dataset.playMode === playStyle);
  });
  const hint = $('modeHint');
  if(hint) hint.textContent = playStyle === 'demo' ? '全曲自动 AP+ · 不记录最高分' : '自己演奏 · 按判定计分';
  const label = playStyle === 'demo' ? '▶ 开始演示' : ((pendingChallenge && currentBuiltinIndex >= 0) ? '▶ 开始挑战' : '▶ 开始游戏');
  if($('btnStart')) $('btnStart').textContent = label;
  if($('btnInsightStart')) $('btnInsightStart').textContent = label;
}
function setPlayStyle(style){
  playStyle = style === 'demo' ? 'demo' : 'normal';
  syncPlayStyleUI();
}
/* ---------- 轨道数 / 视角（4 键 ↔ 6 键，2D ↔ 3D） ---------- */
function syncLaneUI(){
  document.querySelectorAll('[data-lanes]').forEach(b=> b.classList.toggle('sel', Number(b.dataset.lanes) === laneCount));
  document.querySelectorAll('[data-view]').forEach(b=> b.classList.toggle('sel', b.dataset.view === viewMode));
  const hint = $('laneHint');
  if(hint){
    hint.textContent = laneCount + ' 键 · ' + LANE_KEY_LABELS[laneCount].join(' ') + (viewMode === '3d' ? ' · 3D 透视下落' : ' · 2D 平面下落');
  }
  const edRow = $('editorRow');
  if(edRow) edRow.style.display = (charts && audioBuffer) ? 'flex' : 'none';
}
function chartMaxLane(c){
  if(!c || !c.notes) return 0;
  let m = 0;
  for(const n of c.notes) if(n.lane > m) m = n.lane;
  return m;
}
function applyLaneCount(n){
  n = (n === 6) ? 6 : 4;
  if(n === laneCount){ syncLaneUI(); return true; }
  if(n === 4 && chartMaxLane(charts && charts[selectedDiff]) >= 4){
    const alt = chartSets && chartSets[4];
    if(!alt || chartMaxLane(alt[selectedDiff]) >= 4){
      toast('这张谱面有 6 键音符，无法切回 4 键', true);
      syncLaneUI();
      return false;
    }
    charts = alt;
  } else if(n === 6 && chartSets && chartSets[6]){
    charts = chartSets[6];
  }
  laneCount = n; LANE_KEYS = KEYMAPS[n];
  savePrefs(); syncLaneUI(); updateDiffUI();
  return true;
}
function applyViewMode(v){
  viewMode = (v === '3d') ? '3d' : '2d';
  savePrefs(); syncLaneUI();
}
function showReady(){
  show('ready');
  mood = (meta && meta.mood) || 'calm'; ambient = [];
  $('lrcStatus').textContent = lyrics.length ? ('歌词已加载：'+lyrics.length+' 行') : '未上传歌词';
  $('readySong').textContent = fileName;
  const fbk = meta.fallback ? '（已启用均匀节拍降级）' : '';
  $('readyMeta').innerHTML =
    'BPM：<b>'+Math.round(meta.bpm)+'</b> · 时长：<b>'+fmtTime(meta.duration)+'</b> · ' +
    'Onset：<b>'+meta.onsetCount+'</b> · 节拍：<b>'+meta.beatCount+'</b>' +
    (meta.fallback ? '<br><span class="warn">⚠ '+meta.warnings.join('；')+'</span>' : '');
  const cb = $('challengeBanner');
  if(cb){
    if(pendingChallenge && pendingChallenge.s === currentBuiltinIndex){
      const target = Number(pendingChallenge.sc) || 0;
      const badge = pendingChallenge.b ? ' · <b>'+escapeHtml(pendingChallenge.b)+'</b>' : '';
      cb.innerHTML = '🎯 来自分享的挑战 · 目标 <b>'+target.toLocaleString()+'</b> 分'+badge+
        '<br><span class="dim">谱面已按分享者的 seed 复现，点开始即可挑战</span>';
      cb.style.display = 'block';
      $('readySong').textContent = '挑战 · ' + fileName;
    } else {
      cb.style.display = 'none';
      cb.innerHTML = '';
    }
  }
  syncPlayStyleUI();
  syncLaneUI();
  $('btnInsight').style.display = (meta && charts) ? 'flex' : 'none';
  updateDiffUI();
}
function updateDiffUI(){
  const DIFF_DESC = { easy:'每拍 · 仅 Tap', normal:'拍+反拍 · +Hold', hard:'16 分 · +Flick' };
  document.querySelectorAll('.diff-btn').forEach(b=>{
    const d = b.dataset.diff;
    b.classList.toggle('sel', d === selectedDiff);
    const li = (charts && charts[d]) ? chartLevelInfo(charts[d], d) : null;
    const nm = d.charAt(0).toUpperCase() + d.slice(1);
    b.innerHTML = '<span class="diff-name">' + nm + '</span>' +
      (li ? '<span class="diff-lv" style="--lv:' + li.color + '">Lv.' + li.level + '</span>' : '') +
      '<small style="color:var(--dim)">' + DIFF_DESC[d] + '</small>';
  });
  if(charts){
    const c = charts[selectedDiff];
    if(!c){ $('diffInfo').textContent = ''; return; }
    const nTap = c.notes.filter(n=>n.type==='tap').length;
    const nHold = c.notes.filter(n=>n.type==='hold').length;
    const nFlick = c.notes.filter(n=>n.type==='flick').length;
    const lv = chartLevelInfo(c, selectedDiff);
    const origin = chartOrigin === 'edited' ? ' · <span class="pill on">自定义</span>' : (chartOrigin === 'shared' ? ' · <span class="pill on">分享谱面</span>' : '');
    $('diffInfo').innerHTML = '当前谱面：' + levelPillHTML(lv) + ' <b>'+laneCount+' 键</b> · '+c.notes.length+' 个音符（Tap '+nTap+' / Hold '+nHold+' / Flick '+nFlick+'）· 密度 '+lv.nps.toFixed(1)+' 个/秒 · 下落 '+
      (APPROACH[selectedDiff]/noteSpeedMul).toFixed(2)+'s（'+noteSpeedMul.toFixed(2)+'×）'+origin;
  }
}
function fmtTime(s){ const m=Math.floor(s/60), r=Math.round(s%60); return m+':'+(r<10?'0':'')+r; }

/* ============================== 谱面解析卡 ============================== */
function hexA(hex, a){
  const h = String(hex || '#5ff2e4').replace('#','');
  const full = h.length === 3 ? h.split('').map(c=>c+c).join('') : h;
  const n = parseInt(full, 16);
  return 'rgba(' + ((n>>16)&255) + ',' + ((n>>8)&255) + ',' + (n&255) + ',' + a + ')';
}
function downsampleEnergy(src, bins){
  if(!src || !src.length) return [];
  bins = bins || 180;
  const n = src.length, out = [];
  for(let i=0;i<bins;i++){
    const a = Math.floor(i*n/bins), b = Math.max(a+1, Math.floor((i+1)*n/bins));
    let v = 0, c = 0;
    for(let j=a;j<b && j<n;j++){ v += src[j]; c++; }
    out.push(c ? v/c : 0);
  }
  const sorted = out.slice().sort((a,b)=>a-b);
  const p95 = sorted[Math.min(sorted.length-1, Math.floor(sorted.length*0.95))] || 0.0001;
  const div = Math.max(0.0001, p95*1.05);
  return out.map(v=>Math.min(1, v/div));
}
function buildInsightSections(energy, duration){
  if(!energy.length) return [];
  const bins = energy.length;
  const levels = energy.map(v => v>0.64 ? 'high' : (v>0.34 ? 'mid' : 'low'));
  const runs = [];
  let cur = {level:levels[0], start:0, end:1};
  for(let i=1;i<bins;i++){
    if(levels[i] === cur.level) cur.end = i+1;
    else { runs.push(cur); cur = {level:levels[i], start:i, end:i+1}; }
  }
  runs.push(cur);
  const minBins = Math.max(2, Math.round(bins*0.035));
  const merged = [];
  for(const r of runs){
    if(merged.length && (r.end-r.start) < minBins){ merged[merged.length-1].end = r.end; }
    else merged.push({level:r.level, start:r.start, end:r.end});
  }
  if(merged.length>1 && (merged[0].end-merged[0].start) < minBins){ merged[1].start = 0; merged.shift(); }
  if(merged.length>1 && (merged[merged.length-1].end-merged[merged.length-1].start) < minBins){
    merged[merged.length-2].end = bins; merged.pop();
  }
  const dur = Math.max(1, duration||1);
  const out = merged.map((r,i)=>({
    start: r.start/bins*dur,
    end: r.end/bins*dur,
    level: r.level,
    label: r.level==='high' ? '副歌' : r.level==='low' ? (i===0 ? '前奏' : (i===merged.length-1 ? '尾奏' : '间奏')) : '主歌'
  }));
  if(!out.some(s=>s.level==='high')){
    let best=null, bestV=-1;
    out.forEach(s=>{
      const a = Math.floor(s.start/dur*bins), b = Math.max(a+1, Math.floor(s.end/dur*bins));
      let v=0, c=0;
      for(let i=a;i<b && i<bins;i++){ v += energy[i]; c++; }
      const m = c ? v/c : 0;
      if(m > bestV){ bestV = m; best = s; }
    });
    if(best && bestV > 0.45){ best.level = 'high'; best.label = '高潮'; }
  }
  return out;
}
function findInsightPeak(energy, duration){
  if(!energy.length) return 0;
  let best=0, bestV=-1;
  for(let i=0;i<energy.length;i++){
    let v=0, c=0;
    for(let j=Math.max(0,i-2);j<=Math.min(energy.length-1,i+2);j++){ v += energy[j]; c++; }
    if(v/c > bestV){ bestV = v/c; best = i; }
  }
  return (best+0.5)/energy.length*Math.max(1,duration||1);
}
function insightMoodText(m){
  return ({snow:'清冷', rain:'抒情', energetic:'高能', calm:'舒缓'})[m] || '舒缓';
}
function buildInsightRead(c, sections, peak){
  const dur = Math.max(1, meta.duration||1);
  const bpm = Math.round(meta.bpm||0);
  const density = c.notes.length/dur;
  const bpmText = bpm>=150 ? '高速' : bpm>=120 ? '中快' : bpm>=95 ? '中速' : '慢速';
  const high = meta.meanHigh || 0;
  const highText = high>0.55 ? '高频细节偏多，副歌容易变密，戴耳机更容易抓拍点' : high<0.35 ? '低频和鼓点更突出，拍点相对清楚' : '高中低频比较均衡，听感层次清楚';
  const densityText = density>=3 ? '偏密' : density>=1.8 ? '适中偏密' : density>=1 ? '适中' : '偏疏';
  const highSecs = sections.filter(s=>s.level==='high');
  const chorus = highSecs.sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0];
  const endsAtEnd = chorus && chorus.end >= dur - 6;
  const structure = chorus
    ? (endsAtEnd
        ? '副歌/高潮从 '+fmtTime(chorus.start)+' 一直推到结尾，最后没有明显回落。'
        : '副歌约 '+fmtTime(chorus.start)+'–'+fmtTime(chorus.end)+'，前面是主歌铺陈，之后回到收束。')
    : '没有检测到明显的高能副歌，整体更像一条渐进的能量线。';
  const peakText = peak ? '能量峰值在 '+fmtTime(peak)+' 附近，可以先把这一段单独循环。' : '';
  const nHold = c.notes.filter(n=>n.type==='hold').length;
  const nFlick = c.notes.filter(n=>n.type==='flick').length;
  const tips = [];
  if(nHold) tips.push('有 '+nHold+' 个 Hold，长条尾判松开太早');
  if(nFlick) tips.push('有 '+nFlick+' 个 Flick，滑动距离要够');
  if(density>=3) tips.push('密度偏高，建议先用 0.9× 速度热身');
  if(meta.fallback) tips.push('节拍识别置信度一般，建议先在设置里做一次延迟校准');
  const conf = meta.fallback ? '节拍识别启用了降级方案，谱面以均匀拍为主。' : 'BPM 置信度 '+Math.min(100,Math.round((meta.confidence||0)*100))+'%。';
  return '<div class="read-block"><div class="read-label">听感</div><p>这是一首 <b>'+bpm+' BPM</b> 的曲子，氛围偏'+insightMoodText(meta.mood)+'，节奏'+bpmText+'。'+highText+'。'+conf+'</p></div>'+
    '<div class="read-block"><div class="read-label">结构</div><p>'+structure+(peakText ? ' '+peakText : '')+'</p></div>'+
    '<div class="read-block"><div class="read-label">手感</div><p>当前 '+selectedDiff.toUpperCase()+' 谱面共 <b>'+c.notes.length+'</b> 个音符，平均 <b>'+density.toFixed(1)+'</b> 个/秒（'+densityText+'）。'+(tips.length ? tips.join('；')+'。' : '')+'</p></div>';
}
function insightMetric(label, value){
  return '<div class="insight-metric"><b>'+value+'</b><span>'+label+'</span></div>';
}
function showInsight(){
  if(!meta || !charts){ toast('还没有谱面分析数据', true); return; }
  show('insight');
  const scr = $('screen-insight'); if(scr) scr.scrollTop = 0;
  requestAnimationFrame(renderInsight);
}
function renderInsight(){
  if(!meta || !charts || !$('screen-insight')) return;
  const c = charts[selectedDiff];
  if(!c) return;
  const energy = downsampleEnergy(meta.smoothRms, 180);
  const sections = buildInsightSections(energy, meta.duration||1);
  const peak = findInsightPeak(energy, meta.duration||1);
  $('insightTitle').textContent = fileName || '未命名';
  $('insightSub').innerHTML = 'BPM <b>'+Math.round(meta.bpm||0)+'</b> · 时长 <b>'+fmtTime(meta.duration||0)+'</b> · '+insightMoodText(meta.mood)+' · <b>'+selectedDiff.toUpperCase()+'</b>';
  const density = (c.notes.length/Math.max(1,meta.duration||1)).toFixed(1);
  $('insightMetrics').innerHTML =
    insightMetric('BPM', Math.round(meta.bpm||0)) +
    insightMetric('时长', fmtTime(meta.duration||0)) +
    insightMetric('音符', c.notes.length) +
    insightMetric('密度 / 秒', density);
  $('insightDiff').textContent = c.notes.length+' notes · '+selectedDiff.toUpperCase();
  $('insightPeak').textContent = energy.length ? ('峰值 '+fmtTime(peak)) : '数据不足';
  $('insightRead').innerHTML = buildInsightRead(c, sections, peak);
  drawInsightRoll(c, sections);
  drawInsightEnergy(energy, sections, peak);
}
function fitInsightCanvas(cv, cssH){
  const dpr = Math.min(2, devicePixelRatio||1);
  const w = Math.max(260, Math.round(cv.clientWidth || cv.parentElement.clientWidth || 320));
  cv.width = Math.round(w*dpr);
  cv.height = Math.round(cssH*dpr);
  cv.style.height = cssH+'px';
  const g = cv.getContext('2d');
  g.setTransform(dpr,0,0,dpr,0,0);
  return {g, w, h:cssH};
}
function drawInsightRoll(c, sections){
  const cv = $('insightRoll'); if(!cv) return;
  const cw = cv.clientWidth || cv.parentElement.clientWidth || 360;
  const {g,w,h} = fitInsightCanvas(cv, cw < 520 ? 156 : 176);
  const dur = Math.max(1, meta.duration||1);
  const padL = 8, padR = 8, top = 19, bottom = h-17;
  g.clearRect(0,0,w,h);
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0,0,w,h);
  sections.forEach(s=>{
    const x1 = padL + (s.start/dur)*(w-padL-padR);
    const x2 = padL + (Math.min(dur,s.end)/dur)*(w-padL-padR);
    g.fillStyle = s.level==='high' ? hexA(theme.judge,.16) : s.level==='mid' ? hexA(theme.judge,.055) : 'rgba(255,255,255,.012)';
    g.fillRect(x1, 0, Math.max(1, x2-x1), h);
    if(x2-x1 > 34){
      g.fillStyle = s.level==='high' ? theme.text : theme.dim;
      g.font = '9px ui-sans-serif, system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(s.label, (x1+x2)/2, 11);
    }
  });
  for(let i=0;i<=4;i++){
    const y = top + (bottom-top)*i/4;
    g.strokeStyle = theme.laneLine; g.globalAlpha = .5; g.lineWidth = 1;
    g.beginPath(); g.moveTo(padL,y); g.lineTo(w-padR,y); g.stroke();
  }
  g.globalAlpha = 1;
  for(let i=0;i<=4;i++){
    const x = padL + (w-padL-padR)*i/4;
    g.fillStyle = theme.dim;
    g.font = '9px ui-sans-serif, system-ui, sans-serif';
    g.textAlign = i===0 ? 'left' : i===4 ? 'right' : 'center';
    g.fillText(fmtTime(dur*i/4), x, h-4);
  }
  const laneH = (bottom-top)/4;
  g.globalAlpha = .9;
  c.notes.forEach(n=>{
    const x = padL + (Math.min(dur,n.time)/dur)*(w-padL-padR);
    const y = top + n.lane*laneH + laneH/2;
    g.fillStyle = n.type==='hold' ? theme.hold : n.type==='flick' ? theme.flick : theme.tap;
    g.fillRect(x, y-4, 2.5, 8);
    if(n.type==='hold'){
      const end = Math.min(dur, n.end || n.time + (n.duration||0));
      const x2 = padL + (end/dur)*(w-padL-padR);
      g.globalAlpha = .38;
      g.fillRect(x, y-2, Math.max(1, x2-x), 4);
      g.globalAlpha = .9;
    }
  });
  g.globalAlpha = 1;
  if(!c.notes.length){
    g.fillStyle = theme.dim; g.font = '12px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('当前难度没有音符', w/2, h/2);
  }
}
function drawInsightEnergy(energy, sections, peak){
  const cv = $('insightEnergy'); if(!cv) return;
  const cw = cv.clientWidth || cv.parentElement.clientWidth || 360;
  const {g,w,h} = fitInsightCanvas(cv, cw < 520 ? 100 : 112);
  const dur = Math.max(1, meta.duration||1);
  const padL = 10, padR = 10, top = 10, base = h-24;
  g.clearRect(0,0,w,h);
  g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0,0,w,h);
  sections.forEach(s=>{
    const x1 = padL + (s.start/dur)*(w-padL-padR);
    const x2 = padL + (Math.min(dur,s.end)/dur)*(w-padL-padR);
    g.fillStyle = s.level==='high' ? hexA(theme.judge,.13) : 'rgba(255,255,255,.014)';
    g.fillRect(x1, 0, Math.max(1, x2-x1), h);
    if(x2-x1 > 30 && s.level==='high'){
      g.fillStyle = theme.text; g.font = '9px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText(s.label, (x1+x2)/2, 10);
    }
  });
  for(let i=0;i<=2;i++){
    const y = top + (base-top)*i/2;
    g.strokeStyle = theme.laneLine; g.globalAlpha = .4; g.lineWidth = 1;
    g.beginPath(); g.moveTo(padL,y); g.lineTo(w-padR,y); g.stroke();
  }
  g.globalAlpha = 1;
  if(!energy.length){
    g.fillStyle = theme.dim; g.font = '12px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('能量数据不足', w/2, h/2);
    return;
  }
  const xAt = i => padL + (i/Math.max(1,energy.length-1))*(w-padL-padR);
  const yAt = v => base - v*(base-top);
  g.beginPath(); g.moveTo(padL, base);
  energy.forEach((v,i)=> g.lineTo(xAt(i), yAt(v)));
  g.lineTo(w-padR, base); g.closePath();
  const grad = g.createLinearGradient(0, top, 0, base);
  grad.addColorStop(0, hexA(theme.judge,.38));
  grad.addColorStop(1, hexA(theme.judge,.02));
  g.fillStyle = grad; g.fill();
  g.beginPath();
  energy.forEach((v,i)=> i ? g.lineTo(xAt(i), yAt(v)) : g.moveTo(xAt(i), yAt(v)));
  g.strokeStyle = theme.judge; g.lineWidth = 2; g.stroke();
  if(peak){
    const x = padL + (peak/dur)*(w-padL-padR);
    g.setLineDash([4,4]); g.strokeStyle = hexA(theme.text,.55); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, top); g.lineTo(x, base); g.stroke(); g.setLineDash([]);
    g.fillStyle = theme.text; g.font = '9px ui-sans-serif, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('峰值', x, top-1);
  }
  g.fillStyle = hexA(theme.text,.55); g.font = '10px ui-sans-serif, system-ui, sans-serif';
  g.textAlign = 'left'; g.fillText(fmtTime(0), padL, h-7);
  g.textAlign = 'center'; g.fillText(fmtTime(dur/2), w/2, h-7);
  g.textAlign = 'right'; g.fillText(fmtTime(dur), w-padR, h-7);
}

/* ============================== 游戏 ============================== */
function startGame(){
  if(!charts) return;
  chart = charts[selectedDiff];
  notes = chart.notes.map(n => ({time:n.time, lane:n.lane, type:n.type, duration:n.duration||0,
    end:n.end||n.time, state:'pending', judged:false, grade:null, headGrade:null}));
  notes.sort((a,b)=>a.time-b.time);
  score = 0; combo = 0; maxCombo = 0;
  counts = {perfectPlus:0, perfect:0, good:0, miss:0};
  mode = 'song';
  demoRun = playStyle === 'demo';
  $('tutorial-banner').textContent = '';
  $('tutorial-banner').style.display = 'none';
  ambient = [];
  lyricIndex = -1; lastCurText = '';
  $('lyrics').style.display = (lyrics.length > 0) ? 'block' : 'none';
  $('lyric-prev').textContent = ''; $('lyric-cur').textContent = ''; $('lyric-next').textContent = '';
  activeHold = emptyLanes(); holdFill = zeroLanes();
  activeFlick = emptyLanes(); flickPressMs = zeroLanes(); flickSwipe = zeroLanes();
  holdSparkAt = zeroLanes();
  particles = [];
  started = false; ended = false; paused = false;
  quitEarly = false;
  songTime = 0;
  const gameLv = chartLevelInfo(chart, selectedDiff);
  const hudLv = $('hud-level');
  if(hudLv){
    hudLv.innerHTML = gameLv.tag + gameLv.level + '<small>' + gameLv.name + ' · ' + selectedDiff.toUpperCase() + '</small>';
    hudLv.style.setProperty('--lv', gameLv.color);
  }
  show('game');
  resizeCanvas();
  updateHUD();
  $('pauseOverlay').classList.remove('show');
  $('btnPause').style.display = 'none';
  if(!gameRaf) gameRaf = requestAnimationFrame(loop);
  beginCountdown(()=>{
    if(audioCtx.state === 'suspended') audioCtx.resume();
    source = audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(masterGain);
    source.onended = function(){ ended = true; };
    source.start(0);
    startCtxTime = audioCtx.currentTime;
    started = true;
    $('btnPause').style.display = 'block';
  });
}

/* ---------- 3-2-1 倒计时：先数拍，再启动音频，保证起手公平 ---------- */
function stopCountdown(){
  countdownToken++;
  if(countdownTimer){ clearTimeout(countdownTimer); countdownTimer = null; }
  const el = $('countdown'); if(el) el.classList.remove('show');
}
function playCountTick(n){
  if(!audioCtx) return;
  const t = audioCtx.currentTime;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.value = n === 0 ? 1040 : 620;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(n === 0 ? 0.2 : 0.12, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g); g.connect(sfxGain);
  o.start(t); o.stop(t + 0.1);
}
function beginCountdown(done){
  stopCountdown();
  const token = countdownToken;
  const el = $('countdown'), num = $('countdownNum');
  if(!el || !num){ done(); return; }
  el.classList.add('show');
  let n = 3;
  function tick(){
    if(token !== countdownToken) return;
    num.textContent = String(n);
    num.classList.toggle('go', n === 0);
    try{
      num.animate([
        {transform:'scale(1.55)', opacity:0},
        {transform:'scale(1)', opacity:1},
        {transform:'scale(.92)', opacity:1}
      ], {duration:430, easing:'cubic-bezier(.2,.8,.2,1)'});
    }catch(e){}
    playCountTick(n);
    if(n === 0){
      countdownTimer = setTimeout(()=>{
        if(token !== countdownToken) return;
        stopCountdown();
        done();
      }, 430);
      return;
    }
    n--;
    countdownTimer = setTimeout(tick, 640);
  }
  tick();
}

function finalizeNote(note, grade){
  note.state = 'done'; note.judged = true; note.grade = grade;
  if(grade === 'perfectPlus'){ score += 1200; counts.perfectPlus++; counts.perfect++; combo++; }
  else if(grade === 'perfect'){ score += 1000; counts.perfect++; combo++; }
  else if(grade === 'good'){ score += 600; counts.good++; combo++; }
  else { counts.miss++; combo = 0; }
  if(combo > maxCombo) maxCombo = combo;
  if(grade !== 'miss' && !demoRun) playHitSound(note.type, grade === 'perfectPlus');
  if(hapticOn && !demoRun && navigator.vibrate){
    try{ navigator.vibrate(grade === 'miss' ? 24 : grade === 'perfectPlus' ? 12 : grade === 'perfect' ? 8 : 5); }catch(e){}
  }
  spawnFeedback(note.lane, grade, note.type);
  updateHUD();
}

function pressLane(lane, source){
  if(demoRun) return;
  if(!started || ended || paused) return;
  const t = playT();
  let best = null, bestT = Infinity;
  for(let i=0;i<notes.length;i++){
    const n = notes[i];
    if(n.lane !== lane || n.state !== 'pending') continue;
    if(n.time - t > GOOD_WINDOW) continue; // 太早
    if(t - n.time > GOOD_WINDOW) continue; // 太晚
    if(n.time < bestT){ bestT = n.time; best = n; }
  }
  if(!best) return;
  const delta = t - best.time;
  const abs = Math.abs(delta);
  const grade = abs <= PERFECT_PLUS_WINDOW ? 'perfectPlus' : abs <= PERFECT_WINDOW ? 'perfect' : 'good';
  if(best.type === 'hold'){
    best.state = 'hit';
    best.headGrade = grade;
    activeHold[lane] = best;
    holdFill[lane] = 0;
    const label = grade === 'perfectPlus' ? 'PERFECT+' : grade.toUpperCase();
    flashJudge(label, grade === 'perfectPlus' ? theme.perfectPlus : grade === 'perfect' ? theme.perfect : theme.good, grade === 'perfectPlus' ? 620 : 420);
  } else if(best.type === 'flick'){
    // Flick：按下判定时机，松手/滑动判定手势（快速点按或滑动）
    best.state = 'hit';
    best.headGrade = grade;
    best.flickSource = source || 'key';
    activeFlick[lane] = best;
    flickPressMs[lane] = performance.now();
    flickSwipe[lane] = 0;
    flashJudge('FLICK', '#ff9d3f', 300);
  } else {
    finalizeNote(best, grade);
  }
}
function releaseLane(lane){
  if(demoRun) return;
  const hold = activeHold[lane];
  if(hold){
    activeHold[lane] = null; holdFill[lane] = 0;
    if(hold.state !== 'hit') return;
    const held = Math.max(0, playT() - hold.time);
    const completion = Math.min(1, hold.duration>0 ? held/hold.duration : 0);
    let grade;
    if(completion < 0.25) grade = 'miss';
    else if((hold.headGrade === 'perfect' || hold.headGrade === 'perfectPlus') && completion >= 0.75) grade = hold.headGrade;
    else grade = 'good';
    finalizeNote(hold, grade);
    return;
  }
  const flick = activeFlick[lane];
  if(flick){
    activeFlick[lane] = null;
    finalizeFlick(lane, flick, false);
  }
}
function finalizeFlick(lane, flick, forced){
  if(flick.state !== 'hit') return;
  const heldMs = performance.now() - flickPressMs[lane];
  let gestureOk;
  if(flick.flickSource === 'touch'){
    gestureOk = flickSwipe[lane] >= FLICK_MIN_DIST || heldMs <= FLICK_MAX_MS;
  } else {
    gestureOk = heldMs <= FLICK_MAX_MS;
  }
  if(forced) gestureOk = false;
  const grade = gestureOk ? flick.headGrade : ((flick.headGrade === 'perfect' || flick.headGrade === 'perfectPlus') ? 'good' : flick.headGrade);
  finalizeNote(flick, grade);
}
function updateMisses(){
  const t = playT();
  for(let i=0;i<notes.length;i++){
    const n = notes[i];
    if(n.state !== 'pending') continue;
    if(n.type === 'hold' && activeHold[n.lane] === n) continue; // 正在按
    if(t > n.time + GOOD_WINDOW){
      finalizeNote(n, 'miss');
    }
  }
  // Flick 按下后长时间未松手 → 判定为 Good（手势过慢）
  for(let l=0;l<MAX_LANES;l++){
    const f = activeFlick[l];
    if(f && t > f.time + 0.7){ finalizeFlick(l, f, true); }
  }
}

/* ---------- 反馈 ---------- */
function spawnFeedback(lane, grade, type){
  const pf = playfield();
  const laneX = pf.x + lane * pf.lane + pf.lane/2;
  const y = judgeY() - 30;
  const color = grade==='perfectPlus' ? theme.perfectPlus : grade==='perfect' ? theme.perfect : grade==='good' ? theme.good : theme.miss;
  const txt = grade==='perfectPlus' ? 'PERFECT+' : grade.toUpperCase();
  flashJudge(txt, color, grade==='perfectPlus' ? 760 : 520);
  const n = grade==='miss' ? 4 : grade==='perfectPlus' ? 20 : 14;
  for(let i=0;i<n;i++){
    const a = Math.random()*Math.PI*2, sp = 120 + Math.random()*260;
    particles.push({x:laneX, y:y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 120,
      life:0.5, ttl:0.5, color, size:2+Math.random()*4});
  }
}
let judgeTimer = null;
function flashJudge(text, color, ms){
  const el = $('hud-judge');
  el.textContent = text;
  el.style.color = color;
  el.style.opacity = '1';
  el.style.transform = 'translate(-50%,-50%) scale(1.25)';
  if(judgeTimer) clearTimeout(judgeTimer);
  requestAnimationFrame(()=>{ el.style.transition='none'; el.style.transform='translate(-50%,-50%) scale(0.9)'; });
  judgeTimer = setTimeout(()=>{
    el.style.transition='transform .25s, opacity .25s';
    el.style.transform='translate(-50%,-50%) scale(1) translateY(-14px)';
    el.style.opacity='0';
  }, ms||520);
}

/* ---------- 绘制 ---------- */
const canvas = $('gameCanvas');
const ctx = canvas.getContext('2d');
let gameRaf = null;

function judgeY(){ return canvas.clientHeight - Math.max(84, canvas.clientHeight*0.15); }
function playfield(){
  const W = canvas.clientWidth;
  const w = Math.min(W, laneCount >= 6 ? 720 : 620);
  return { x:(W-w)/2, w, lane:w/laneCount };
}
function speedPx(){ const dist = judgeY() - 56; return dist * noteSpeedMul / APPROACH[selectedDiff]; }
const TOP_Y = 26;                 // 3D 透视的消失带（屏幕顶部）
const PERSP_K = 1.85;             // 透视强度：越大越"深"
/* 把「时间 → 屏幕坐标」抽象出来，2D 与 3D 共用同一套音符绘制逻辑 */
function makeView(pf, jy, tNow, sp){
  if(viewMode !== '3d'){
    return {
      d3:false,
      yAt: t => jy - (t - tNow) * sp,
      uAt: t => 0,
      laneX: (l) => pf.x + (l + 0.5) * pf.lane,
      laneW: () => pf.lane,
      laneEdge: (l) => pf.x + l * pf.lane
    };
  }
  const D = Math.max(1, jy - TOP_Y), cx = pf.x + pf.w / 2;
  const near = pf.lane;           // 判定线处的轨道宽度（= 2D 宽度）
  return {
    d3:true,
    uAt: t => Math.max(0, (t - tNow) * sp / D),
    yAt: t => {
      const u = Math.max(0, (t - tNow) * sp / D);
      return jy - (u * (1 + PERSP_K) / (1 + PERSP_K * u)) * D;
    },
    laneX: (l, u) => cx + (pf.x + (l + 0.5) * pf.lane - cx) / (1 + PERSP_K * Math.max(0, u)),
    laneW: (u) => near / (1 + PERSP_K * Math.max(0, u)),
    laneEdge: (l, u) => cx + (pf.x + l * pf.lane - cx) / (1 + PERSP_K * Math.max(0, u))
  };
}
/* 3D 轨道梯形（l 号轨在 u=0→1 之间的可见区域） */
function laneTrapezoid(view, l, jy, laneCount, topY){
  ctx.beginPath();
  ctx.moveTo(view.laneEdge(l, 0), jy);
  ctx.lineTo(view.laneEdge(l + 1, 0), jy);
  ctx.lineTo(view.laneEdge(l + 1, 1), topY);
  ctx.lineTo(view.laneEdge(l, 1), topY);
  ctx.closePath();
}
/* 3D 长条：判定线以上收成梯形，越过判定线的部分变成向下的「拖尾 + 进度」，
   保证按住时能看清还剩多少（2D 里靠判定线以下的矩形身体表达，3D 容易被裁掉）。 */
function drawHold3D(n, view){
  const tNow = playT(), H = canvas.clientHeight, jy = judgeY(), pf = playfield();
  const active = n.state === 'hit', col = HOLD_COLOR;
  const uH = view.uAt(n.time), uT = view.uAt(n.end || n.time);
  const wH = view.laneW(uH), wT = view.laneW(uT);
  const lH = view.laneEdge(n.lane, uH) + wH * 0.14, rH = view.laneEdge(n.lane, uH) + wH * 0.86;
  const lT = view.laneEdge(n.lane, uT) + wT * 0.14, rT = view.laneEdge(n.lane, uT) + wT * 0.86;
  const yH = view.yAt(n.time), yT = view.yAt(n.end || n.time);
  // —— 判定线以上：梯形身体 + 白色进度子梯形 ——
  if(yT < jy - 1 || yH < jy - 1){
    const yHb = Math.min(yH, jy), yTb = Math.min(yT, jy);
    ctx.beginPath();
    ctx.moveTo(lH, yHb); ctx.lineTo(rH, yHb); ctx.lineTo(rT, yTb); ctx.lineTo(lT, yTb);
    ctx.closePath();
    /* 半透明底 + 按住时更亮 */
    ctx.fillStyle = active ? col : col + '55';
    ctx.fill();
    if(active){
      const frac = Math.min(1, holdFill[n.lane] || 0);
      if(frac > 0.01){
        const uP = uH + (uT - uH) * frac, wP = view.laneW(uP);
        const lP = view.laneEdge(n.lane, uP) + wP * 0.14, rP = view.laneEdge(n.lane, uP) + wP * 0.86;
        const yP = Math.min(view.yAt(n.time + (n.duration || 0) * frac), jy);
        ctx.beginPath();
        ctx.moveTo(lH, yHb); ctx.lineTo(rH, yHb); ctx.lineTo(rP, yP); ctx.lineTo(lP, yP);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.fill();
      }
    }
    /* 头 / 尾块 */
    const hH = Math.max(8, wH * 0.34), hT = Math.max(6, wT * 0.26);
    if(yH >= TOP_Y - 6 && yH <= jy + hH){
      ctx.save();
      ctx.fillStyle = col;
      if(active){ ctx.shadowColor = col; ctx.shadowBlur = 18; }
      roundRect(lH, Math.min(yH, jy) - hH / 2, rH - lH, hH, hH * 0.3); ctx.fill();
      ctx.restore();
    }
    if(yT >= TOP_Y - 6 && yT <= jy + hT){
      ctx.globalAlpha = .9; ctx.fillStyle = col;
      roundRect(lT, Math.min(yT, jy) - hT / 2, rT - lT, hT, hT * 0.3); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // —— 判定线以下：按住拖尾（表明正在被按住 / 消耗进度） ——
  if(n.time <= tNow + 0.001){
    const lx = pf.x + n.lane * pf.lane + pf.lane * 0.14, bw = pf.lane * 0.72;
    const len = Math.max(0, H - jy - 6);
    const frac = active
      ? Math.min(1, holdFill[n.lane] || 0)
      : Math.min(1, Math.max(0, (tNow - n.time) / Math.max(0.001, n.duration || 0.001)));
    const tg = ctx.createLinearGradient(0, jy, 0, jy + len);
    tg.addColorStop(0, col + (active ? 'cc' : '77'));
    tg.addColorStop(1, 'rgba(93,255,155,0)');
    ctx.fillStyle = tg;
    roundRect(lx, jy, bw, len, 8); ctx.fill();
    if(frac > 0.01){
      ctx.fillStyle = 'rgba(255,255,255,' + (active ? 0.34 : 0.16) + ')';
      roundRect(lx, jy, bw, len * frac, 8); ctx.fill();
    }
    if(active){
      /* 判定线上的「按住中」光带，呼吸提示 HOLD 仍在生效 */
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 110);
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 14 + 12 * pulse;
      ctx.globalAlpha = 0.55 + 0.35 * pulse;
      ctx.fillStyle = col;
      roundRect(pf.x + n.lane * pf.lane + pf.lane * 0.10, jy - 5, pf.lane * 0.80, 10, 5);
      ctx.fill();
      ctx.restore();
    }
  }
}
function resizeCanvas(){
  const dpr = Math.min(2, window.devicePixelRatio||1);
  canvas.width = Math.floor(canvas.clientWidth*dpr);
  canvas.height = Math.floor(canvas.clientHeight*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
window.addEventListener('resize', resizeCanvas);

function draw(){
  const W = canvas.clientWidth, H = canvas.clientHeight;
  ctx.clearRect(0,0,W,H);
  const jy = judgeY(), sp = speedPx(), tNow = playT();
  const pf = playfield(), laneW = pf.lane;
  const view = makeView(pf, jy, tNow, sp);
  // 深海背景
  const bg = ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(0.55, theme.bg);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);
  if(uiTheme === 'abyss') drawCaustics(W,H);
  else if(uiTheme === 'starry') paintStarry(ctx, W, H, playT());
  else if(uiTheme === 'neon') drawNeonStage(W,H);
  updateAndDrawAmbient(W, H);
  if(coverImage && mode !== 'tutorial') drawCoverCard(W, H);
  // 宽屏：两侧压暗，把视线收进舞台
  if(pf.w < W - 1){
    const left = ctx.createLinearGradient(0,0,pf.x,0);
    left.addColorStop(0,'rgba(2,8,12,.82)'); left.addColorStop(1,'rgba(2,8,12,0)');
    ctx.fillStyle = left; ctx.fillRect(0,0,pf.x,H);
    const right = ctx.createLinearGradient(W,0,pf.x+pf.w,0);
    right.addColorStop(0,'rgba(2,8,12,.82)'); right.addColorStop(1,'rgba(2,8,12,0)');
    ctx.fillStyle = right; ctx.fillRect(pf.x+pf.w,0,W-(pf.x+pf.w),H);
  }
  // 舞台面板：比背景略亮，让四轨从深海里浮出来
  const stage = ctx.createLinearGradient(0,0,0,H);
  stage.addColorStop(0,'rgba(8,40,54,.08)');
  stage.addColorStop(0.55,'rgba(8,40,54,.20)');
  stage.addColorStop(1,'rgba(8,40,54,.34)');
  ctx.fillStyle = stage;
  if(view.d3){
    // 3D：舞台收敛到消失带
    ctx.beginPath();
    ctx.moveTo(pf.x, jy); ctx.lineTo(pf.x + pf.w, jy);
    ctx.lineTo(view.laneEdge(laneCount, 1), TOP_Y); ctx.lineTo(view.laneEdge(0, 1), TOP_Y);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(pf.x, jy, pf.w, H - jy);
    // 远处的雾/地平线
    const fog = ctx.createLinearGradient(0, TOP_Y, 0, jy * 0.6);
    fog.addColorStop(0, 'rgba(10,40,54,.55)');
    fog.addColorStop(1, 'rgba(10,40,54,0)');
    ctx.fillStyle = fog;
    ctx.beginPath();
    ctx.moveTo(view.laneEdge(0, 1) - 30, TOP_Y); ctx.lineTo(view.laneEdge(laneCount, 1) + 30, TOP_Y);
    ctx.lineTo(view.laneEdge(laneCount, 0.45), jy * 0.6); ctx.lineTo(view.laneEdge(0, 0.45), jy * 0.6);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(pf.x, 0, pf.w, H);
  }
  for(let l=0;l<laneCount;l++){
    ctx.fillStyle = (l%2) ? theme.laneA : theme.laneB;
    if(view.d3){ laneTrapezoid(view, l, jy, laneCount, TOP_Y); ctx.fill(); }
    else { ctx.fillRect(pf.x + l*laneW, 0, laneW, H); }
  }
  // 轨道线：上下淡出，判定线附近最亮，像一束从水面垂下的光
  const lineGrad = ctx.createLinearGradient(0,0,0,H);
  lineGrad.addColorStop(0, 'rgba(0,0,0,0)');
  lineGrad.addColorStop(0.45, theme.laneLine);
  lineGrad.addColorStop(0.92, theme.laneLine);
  lineGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = lineGrad; ctx.lineWidth = 1;
  for(let l=0;l<laneCount;l++){
    ctx.beginPath();
    if(view.d3){ ctx.moveTo(view.laneEdge(l, 0), jy); ctx.lineTo(view.laneEdge(l, 1), TOP_Y); }
    else { const x = pf.x + l*laneW; ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    ctx.stroke();
  }
  // 舞台纵向包边：宽屏时把四轨收成一束
  const edge = ctx.createLinearGradient(0,0,0,H);
  edge.addColorStop(0,'rgba(95,242,228,0)');
  edge.addColorStop(0.55,'rgba(95,242,228,.20)');
  edge.addColorStop(1,'rgba(95,242,228,.04)');
  ctx.strokeStyle = edge; ctx.lineWidth = 1.2;
  ctx.beginPath();
  if(view.d3){
    ctx.moveTo(view.laneEdge(laneCount, 0), jy); ctx.lineTo(view.laneEdge(laneCount, 1), TOP_Y);
    ctx.moveTo(view.laneEdge(0, 0), jy); ctx.lineTo(view.laneEdge(0, 1), TOP_Y);
  } else {
    ctx.moveTo(pf.x+pf.w-0.5, 0); ctx.lineTo(pf.x+pf.w-0.5, H);
    ctx.moveTo(pf.x+0.5, 0); ctx.lineTo(pf.x+0.5, H);
  }
  ctx.stroke();
  // 判定线
  ctx.save();
  const glow = ctx.createLinearGradient(0, jy-30, 0, jy+16);
  glow.addColorStop(0, theme.judgeGlow+'0)');
  glow.addColorStop(0.65, theme.judgeGlow+'.24)');
  glow.addColorStop(1, theme.judgeGlow+'.04)');
  ctx.fillStyle = glow; ctx.fillRect(pf.x, jy-30, pf.w, 46);
  ctx.strokeStyle = theme.judge;
  ctx.lineWidth = 2.4;
  ctx.shadowColor = theme.judge; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.moveTo(pf.x, jy); ctx.lineTo(pf.x+pf.w, jy); ctx.stroke();
  ctx.restore();

  // 音符
  for(let i=0;i<notes.length;i++){
    const n = notes[i];
    if(n.state === 'done') continue;
    const tHead = n.time, tTail = n.type==='hold' ? n.end : n.time;
    const yHead = view.d3 ? view.yAt(tHead) : jy - (tHead - tNow) * sp;
    const yTail = view.d3 ? view.yAt(tTail) : jy - (tTail - tNow) * sp;
    if(n.type === 'hold'){
      if(yHead < -60 || yTail > H + 60) continue; // 头部进入即显示，尾部离开才消失
    } else {
      if(yHead < -80 || yHead > H + 60) continue;
    }
    const uH = view.d3 ? view.uAt(tHead) : 0;
    const x = view.d3 ? view.laneEdge(n.lane, uH) + view.laneW(uH)*0.14 : pf.x + n.lane*laneW + laneW*0.14;
    const nw = view.d3 ? view.laneW(uH)*0.72 : laneW*0.72;
    const hs = view.d3 ? Math.max(0.28, view.laneW(uH) / laneW) : 1;
    let col = TAP_COLOR;
    if(n.type==='hold') col = HOLD_COLOR;
    else if(n.type==='flick') col = FLICK_COLOR;
    if(view.d3 && n.type === 'hold'){ drawHold3D(n, view); continue; }
    if(n.type === 'hold'){
      const yTop = Math.max(Math.min(yHead, yTail), -60);
      const yBot = Math.min(Math.max(yHead, yTail), H+60);
      if(yBot < -40 || yTop > H+40) continue;
      const active = n.state === 'hit';
      // 身体：按住时高亮，接近时半透明
      ctx.fillStyle = active ? col : col+'55';
      roundRect(x, yTop, nw, Math.max(0, yBot-yTop), 8); ctx.fill();
      // 按住进度填充（白色覆盖，自头部向上增长）
      if(active){
        const frac = Math.min(1, holdFill[n.lane]||0);
        const bodyH = yBot - yTop;
        if(bodyH > 4 && frac > 0.01){
          ctx.fillStyle = 'rgba(255,255,255,.6)';
          roundRect(x, yBot - bodyH*frac, nw, bodyH*frac, 8); ctx.fill();
        }
      }
      // 头
      if(yHead > -40 && yHead < H+40){
        ctx.save();
        ctx.fillStyle = col;
        if(active){ ctx.shadowColor = col; ctx.shadowBlur = 20; }
        roundRect(x, yHead-14, nw, 28, 8); ctx.fill();
        ctx.restore();
      }
      // 尾
      if(yTail > -40 && yTail < H+40){
        ctx.fillStyle = col; ctx.globalAlpha = .9;
        roundRect(x, yTail-10, nw, 20, 8); ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else {
      if(yHead < -40 || yHead > H+40) continue;
      const h = view.d3 ? Math.max(14, Math.min(nw*0.72, 60*hs)) : Math.max(44, Math.min(laneW*0.5, 60));
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = n.type==='flick' ? 16 : 8;
      ctx.fillStyle = col;
      roundRect(x, yHead - h/2, nw, h, h*0.34); ctx.fill();
      ctx.restore();
      // 中心线
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fillRect(x+nw*0.16, yHead-2, nw*0.68, 4);
      if(n.type==='flick'){
        ctx.fillStyle = '#fff';
        ctx.font = 'bold '+Math.round(h*0.5)+'px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('↥', x+nw/2, yHead+1);
      }
    }
  }
  // 粒子
  for(let i=particles.length-1;i>=0;i--){
    const p = particles[i];
    p.life -= 1/60; p.x += p.vx/60; p.y += p.vy/60; p.vy += 420/60;
    if(p.life<=0){ particles.splice(i,1); continue; }
    ctx.globalAlpha = Math.max(0, p.life/p.ttl);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI*2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 已按轨道的判定线高亮 + Hold 进度条
  for(let l=0;l<MAX_LANES;l++){
    if(activeHold[l]){
      const x = pf.x + l*laneW;
      const pulse = 0.16 + 0.10*Math.sin(performance.now()/130);
      ctx.fillStyle = theme.judgeGlow+pulse.toFixed(3)+')';
      ctx.fillRect(x, jy-30, laneW, 44);
      // Hold 完成度进度条
      const frac = Math.min(1, holdFill[l]||0);
      const bx = x + laneW*0.12, bw = laneW*0.76;
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      roundRect(bx, jy-48, bw, 10, 5); ctx.fill();
      ctx.fillStyle = HOLD_COLOR;
      roundRect(bx, jy-48, bw*frac, 10, 5); ctx.fill();
    }
  }
}

function roundRect(x,y,w,h,r){
  r = Math.min(r, w/2, h/2);
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r);
  ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);
  ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}

/* 深海光柱：低帧成本，只做氛围，不影响判定 */
/* ---------- 星空主题背景（梵高《星月夜》风格，静态层缓存 + 少量闪烁星点） ---------- */
let starryLayer = null, starryDirty = true, starryW = 0, starryH = 0, starryTwinkle = null;
function seededRnd(seed){ let s = (seed >>> 0) || 1; return function(){ s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function buildStarry(W, H){
  W = Math.max(2, Math.round(W)); H = Math.max(2, Math.round(H));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.width = Math.floor(W*dpr); cv.height = Math.floor(H*dpr);
  const g = cv.getContext('2d');
  g.setTransform(dpr,0,0,dpr,0,0);
  const rnd = seededRnd(20261129);
  /* 夜空 */
  const sky = g.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#0a1636'); sky.addColorStop(.38,'#153269');
  sky.addColorStop(.66,'#1d4a86'); sky.addColorStop(1,'#0a1730');
  g.fillStyle = sky; g.fillRect(0,0,W,H);
  /* 大漩涡：多层弧线，模仿厚涂笔触 */
  const swirls = [
    {cx:W*.64, cy:H*.30, R:Math.min(W,H)*.34, a0:-.6, turns:2.9, w:26, c:'rgba(126,176,244,.18)'},
    {cx:W*.32, cy:H*.20, R:Math.min(W,H)*.20, a0:.9,  turns:2.3, w:16, c:'rgba(158,206,255,.15)'},
    {cx:W*.50, cy:H*.46, R:Math.min(W,H)*.44, a0:-2.0,turns:1.9, w:30, c:'rgba(66,116,196,.16)'}
  ];
  swirls.forEach(s=>{
    for(let band=0; band<3; band++){
      g.beginPath();
      const steps = 150;
      for(let i=0;i<=steps;i++){
        const k = i/steps, ang = s.a0 + k*Math.PI*2*s.turns;
        const r = s.R*(0.55 + 0.45*k) + band*s.w*0.9;
        const x = s.cx + Math.cos(ang)*r, y = s.cy + Math.sin(ang)*r*0.62;
        if(i===0) g.moveTo(x,y); else g.lineTo(x,y);
      }
      g.strokeStyle = s.c; g.lineWidth = s.w*(1-band*0.26);
      g.lineCap = 'round'; g.stroke();
    }
  });
  /* 星星：黄白光团 + 同心环 */
  for(let i=0;i<30;i++){
    const x = rnd()*W, y = rnd()*H*0.66, r = 1.2 + rnd()*2.8;
    const halo = g.createRadialGradient(x,y,0,x,y,r*8);
    halo.addColorStop(0,'rgba(255,248,206,.95)');
    halo.addColorStop(.22,'rgba(255,226,138,.55)');
    halo.addColorStop(1,'rgba(255,214,110,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(x,y,r*8,0,Math.PI*2); g.fill();
    g.strokeStyle = 'rgba(255,238,170,.30)'; g.lineWidth = 1;
    for(let ring=1; ring<=2; ring++){
      g.beginPath(); g.arc(x,y,r*(2.4*ring),0,Math.PI*2); g.stroke();
    }
  }
  /* 月亮（右上） */
  const mx = W*0.82, my = H*0.16, mr = Math.min(W,H)*0.055;
  const moonHalo = g.createRadialGradient(mx,my,0,mx,my,mr*4.2);
  moonHalo.addColorStop(0,'rgba(255,240,176,.85)');
  moonHalo.addColorStop(.3,'rgba(255,224,130,.34)');
  moonHalo.addColorStop(1,'rgba(255,214,110,0)');
  g.fillStyle = moonHalo; g.beginPath(); g.arc(mx,my,mr*4.2,0,Math.PI*2); g.fill();
  for(let ring=0; ring<3; ring++){
    g.strokeStyle = 'rgba(255,226,140,' + (0.22 - ring*0.05).toFixed(2) + ')';
    g.lineWidth = 2.2 - ring*0.5;
    g.beginPath(); g.arc(mx,my,mr*(1.35+ring*0.55),0,Math.PI*2); g.stroke();
  }
  g.fillStyle = '#ffe58a';
  g.beginPath(); g.arc(mx,my,mr,0,Math.PI*2); g.fill();
  g.fillStyle = 'rgba(255,250,214,.9)';
  g.beginPath(); g.arc(mx-mr*0.2,my-mr*0.18,mr*0.72,0,Math.PI*2); g.fill();
  /* 柏树剪影（左侧，火焰状） */
  const cx0 = W*0.10, baseY = H*0.92, topY = H*0.16;
  g.beginPath();
  g.moveTo(cx0 - W*0.035, baseY);
  g.bezierCurveTo(cx0 - W*0.055, H*0.62, cx0 - W*0.020, H*0.40, cx0 - W*0.010, topY);
  g.bezierCurveTo(cx0 + W*0.008, H*0.34, cx0 + W*0.030, H*0.58, cx0 + W*0.040, baseY);
  g.closePath();
  g.fillStyle = 'rgba(12,26,32,.92)'; g.fill();
  g.strokeStyle = 'rgba(60,120,120,.35)'; g.lineWidth = 1.4; g.stroke();
  /* 远山 */
  const hill = g.createLinearGradient(0,H*0.78,0,H);
  hill.addColorStop(0,'rgba(18,44,78,.55)'); hill.addColorStop(1,'rgba(6,14,30,.92)');
  g.fillStyle = hill;
  g.beginPath();
  g.moveTo(0,H*0.86);
  g.bezierCurveTo(W*0.22,H*0.76, W*0.42,H*0.90, W*0.62,H*0.80);
  g.bezierCurveTo(W*0.80,H*0.72, W*0.92,H*0.84, W,H*0.78);
  g.lineTo(W,H); g.lineTo(0,H); g.closePath(); g.fill();
  starryLayer = cv; starryW = W; starryH = H; starryDirty = false;
  starryTwinkle = [];
  for(let i=0;i<28;i++) starryTwinkle.push({x:rnd()*W, y:rnd()*H*0.7, r:0.6+rnd()*1.7, ph:rnd()*6.283});
}
function paintStarry(g, W, H, t){
  if(!starryLayer || starryDirty || Math.abs(starryW - W) > 1 || Math.abs(starryH - H) > 1) buildStarry(W, H);
  if(!starryLayer) return;
  g.drawImage(starryLayer, 0, 0, W, H);
  g.save(); g.globalCompositeOperation = 'lighter';
  const arr = starryTwinkle || [];
  for(let i=0;i<arr.length;i++){
    const s = arr[i], a = 0.16 + 0.42*(0.5 + 0.5*Math.sin(t*1.7 + s.ph));
    g.globalAlpha = a; g.fillStyle = '#fff6cf';
    g.beginPath(); g.arc(s.x + Math.sin(t*0.5 + s.ph)*2.5, s.y, s.r, 0, 6.2832); g.fill();
  }
  g.restore(); g.globalAlpha = 1;
}
/* 霓虹主题：地平线网格 + 扫描线，强调「赛博剧场」 */
function drawNeonStage(W, H){
  const t = performance.now()/1000;
  ctx.save();
  const hz = ctx.createLinearGradient(0,0,0,H*0.8);
  hz.addColorStop(0,'rgba(255,93,162,.06)');
  hz.addColorStop(.6,'rgba(93,224,255,.05)');
  hz.addColorStop(1,'rgba(93,224,255,0)');
  ctx.fillStyle = hz; ctx.fillRect(0,0,W,H*0.8);
  ctx.globalAlpha = .16;
  ctx.strokeStyle = '#5de0ff'; ctx.lineWidth = 1;
  const y0 = H*0.9, gap = 26;
  for(let i=0;i<9;i++){
    const y = y0 + i*i*2.4;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for(let i=-6;i<=6;i++){
    const y = y0 + Math.abs(i)*10 + 40;
    ctx.beginPath(); ctx.moveTo(W/2 + i*W*0.10, y0); ctx.lineTo(W/2 + i*W*0.26, Math.min(H, y + 120)); ctx.stroke();
  }
  ctx.globalAlpha = .05; ctx.fillStyle = '#ff5da2';
  for(let i=0;i<H;i+=4){ ctx.fillRect(0, i, W, 1); }
  ctx.restore();
}
function drawCaustics(W,H){
  const t = performance.now()/1000;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for(let i=0;i<4;i++){
    const x = W*(0.1 + i*0.23) + Math.sin(t*0.16 + i*1.7)*W*0.045;
    const g = ctx.createLinearGradient(x, 0, x+W*0.2, H*0.95);
    g.addColorStop(0, theme.rays+'0.09)');
    g.addColorStop(0.45, theme.rays+'0.025)');
    g.addColorStop(1, theme.rays+'0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x+W*0.07, 0);
    ctx.lineTo(x+W*0.22, H*0.95);
    ctx.lineTo(x+W*0.12, H*0.95);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/* ---------- 背景氛围（曲风/情绪启发式） ---------- */
function updateAndDrawAmbient(W, H){
  if(ambient.length < 90 && Math.random() < 0.34){
    if(uiTheme === 'abyss'){
      if(mood === 'energetic' && Math.random() < 0.32){
        ambient.push({x:Math.random()*W, y:H+12, vx:(Math.random()-0.5)*20, vy:-(40+Math.random()*80), r:1.6+Math.random()*2.2, kind:'spark', c:theme.particles[Math.floor(Math.random()*theme.particles.length)]});
      } else {
        ambient.push({x:Math.random()*W, y:H+14, vx:(Math.random()-0.5)*16, vy:-(12+Math.random()*38), r:1.2+Math.random()*3.2, kind:'bubble', ph:Math.random()*6.28});
      }
    } else if(mood === 'snow'){
      ambient.push({x:Math.random()*W, y:-12, vx:(Math.random()-0.5)*24, vy:50+Math.random()*60, r:1.5+Math.random()*2.5, kind:'snow'});
    } else if(mood === 'rain'){
      ambient.push({x:Math.random()*W, y:-20, vx:-30, vy:650+Math.random()*350, r:1, kind:'rain'});
    } else if(mood === 'energetic'){
      ambient.push({x:Math.random()*W, y:H+12, vx:(Math.random()-0.5)*20, vy:-(50+Math.random()*90), r:2+Math.random()*3, kind:'spark', c:['#ffd166','#ff5da2','#5de0ff','#5dff9b'][Math.floor(Math.random()*4)]});
    } else {
      ambient.push({x:Math.random()*W, y:Math.random()*H, vx:(Math.random()-0.5)*8, vy:(Math.random()-0.5)*8, r:0.6+Math.random()*1.4, kind:'star'});
    }
  }
  for(let i=ambient.length-1;i>=0;i--){
    const p=ambient[i];
    p.x += p.vx/60; p.y += p.vy/60;
    if(p.kind==='snow') p.x += Math.sin(p.y*0.02)*0.5;
    if(p.kind==='bubble') p.x += Math.sin(performance.now()/1100 + p.ph)*0.3;
    if(p.y>H+25 || p.y<-25 || p.x<-25 || p.x>W+25){ ambient.splice(i,1); continue; }
    if(p.kind==='rain'){
      ctx.strokeStyle='rgba(160,200,255,.35)'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx*0.02, p.y+14); ctx.stroke();
    } else if(p.kind==='star'){
      const tw=0.35+0.25*Math.sin(performance.now()/400 + p.x);
      ctx.fillStyle='rgba(210,225,255,'+tw.toFixed(2)+')';
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
    } else if(p.kind==='spark'){
      ctx.fillStyle=p.c; ctx.globalAlpha=0.85;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
      ctx.globalAlpha=1;
    } else if(p.kind==='bubble'){
      const wob = Math.sin(performance.now()/900 + p.ph)*6;
      ctx.strokeStyle='rgba(170,250,255,.30)'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.arc(p.x+wob, p.y, p.r, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle='rgba(120,235,245,.07)'; ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.arc(p.x+wob-p.r*0.35, p.y-p.r*0.35, Math.max(.6,p.r*0.18), 0, Math.PI*2); ctx.fill();
    } else {
      ctx.fillStyle='rgba(255,255,255,.75)';
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
    }
  }
}
function drawCoverCard(W, H){
  if(!coverImage || !coverImage.width) return;
  const cw=Math.min(200, W*0.40), ch=cw;
  const cx=W/2-cw/2, cy=Math.max(70, H*0.10);
  ctx.save();
  ctx.globalAlpha=0.55;
  ctx.shadowColor='rgba(0,0,0,.7)'; ctx.shadowBlur=28;
  ctx.fillStyle='#0c1020';
  roundRect(cx-7, cy-7, cw+14, ch+14, 18); ctx.fill();
  ctx.shadowBlur=0;
  ctx.save();
  roundRect(cx, cy, cw, ch, 14); ctx.clip();
  ctx.drawImage(coverImage, cx, cy, cw, ch);
  ctx.restore();
  ctx.strokeStyle='rgba(255,255,255,.32)'; ctx.lineWidth=1.5;
  roundRect(cx, cy, cw, ch, 14); ctx.stroke();
  const lg=ctx.createLinearGradient(cx, cy, cx, cy+ch);
  lg.addColorStop(0,'rgba(255,255,255,.28)'); lg.addColorStop(0.35,'rgba(255,255,255,0)');
  ctx.fillStyle=lg; roundRect(cx, cy, cw, ch, 14); ctx.fill();
  ctx.restore();
}

/* ---------- 演示模式：逐帧自动打出全 AP+ ---------- */
function autoPlayStep(){
  const t = playT();
  for(let i=0;i<notes.length;i++){
    const n = notes[i];
    if(n.type === 'hold'){
      if(n.state === 'pending'){
        if(t + 0.02 < n.time) continue;
        n.state = 'hit'; n.headGrade = 'perfectPlus';
        activeHold[n.lane] = n; holdFill[n.lane] = 0;
        flashJudge('PERFECT+', theme.perfectPlus, 360);
      } else if(n.state === 'hit' && activeHold[n.lane] === n){
        if(t >= (n.end || n.time + n.duration) - 0.01){
          activeHold[n.lane] = null; holdFill[n.lane] = 1;
          finalizeNote(n, 'perfectPlus');
        }
      }
    } else if(n.state === 'pending' && t + 0.02 >= n.time){
      finalizeNote(n, 'perfectPlus');
    }
  }
}

/* ---------- 主循环 ---------- */
function loop(){
  if(started && !ended && !paused){
    songTime = audioCtx.currentTime - startCtxTime;
  }
  if(started && !ended){
    if(demoRun && !paused) autoPlayStep();
    updateMisses();
    // 更新 hold 进度
    const tPlay = playT();
    for(let l=0;l<MAX_LANES;l++){
      const h = activeHold[l];
      if(h && h.duration>0){
        holdFill[l] = Math.min(1, Math.max(0,(tPlay-h.time)/h.duration));
        /* 按住过程中持续冒小火星，2D / 3D 都有「正在按住」的即时反馈 */
        const nowMs = performance.now();
        if(nowMs - (holdSparkAt[l] || 0) > 115){
          holdSparkAt[l] = nowMs;
          const pfL = playfield();
          const sx = pfL.x + l*pfL.lane + pfL.lane*(0.28 + Math.random()*0.44);
          for(let k=0;k<2;k++){
            particles.push({ x:sx + (Math.random()-0.5)*10, y:judgeY() + Math.random()*5,
              vx:(Math.random()-0.5)*70, vy:-50 - Math.random()*90,
              life:0.38, ttl:0.38, color:HOLD_COLOR, size:1.4 + Math.random()*2.1 });
          }
        }
      }
    }
    if(mode === 'tutorial'){
      scheduleTutorialClicks();
      updateTutorialBanner();
      if(songTime > tutorialDuration){ ended = true; }
    } else {
      updateLyrics(songTime);
    }
  }
  draw();
  updateHUD();
  if(started){
    const total = mode === 'tutorial' ? tutorialDuration : (audioBuffer ? audioBuffer.duration : 1);
    $('song-progress').firstElementChild.style.width = Math.min(100, songTime/total*100) + '%';
  }
  if(ended){
    // 结束未完成的 Hold / Flick 与剩余音符
    for(let l=0;l<MAX_LANES;l++){
      if(activeHold[l]){
        if(demoRun){
          const h = activeHold[l]; activeHold[l] = null; holdFill[l] = 1;
          finalizeNote(h, 'perfectPlus');
        } else releaseLane(l);
      }
      if(activeFlick[l]) finalizeFlick(l, activeFlick[l], true);
    }
    for(let i=0;i<notes.length;i++){
      if(notes[i].state === 'pending') finalizeNote(notes[i], demoRun ? 'perfectPlus' : 'miss');
    }
    showResult();
    gameRaf = null;
    return;
  }
  gameRaf = requestAnimationFrame(loop);
}

function updateHUD(){
  $('hud-score').innerHTML = score + '<small>SCORE</small>';
  $('comboNum').textContent = combo;
  const total = counts.perfect + counts.good + counts.miss;
  const acc = total ? (counts.perfect + counts.good*0.6) / total * 100 : 100;
  $('hud-acc').textContent = 'ACC ' + acc.toFixed(1) + '%';
  $('comboNum').style.color = combo >= 30 ? theme.comboHot : theme.combo;
}

/* ---------- 歌词（LRC） ---------- */
function parseLRC(text){
  let offsetMs = 0;
  const om = text.match(/\[offset:\s*(-?\d+)\s*\]/i);
  if(om) offsetMs = parseInt(om[1],10);
  const out = [];
  const re = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  for(const raw of text.split(/\r?\n/)){
    const s = raw.trim();
    if(!s) continue;
    re.lastIndex = 0;
    const times = [];
    let m;
    while((m = re.exec(s)) !== null){
      const min = parseInt(m[1],10), sec = parseInt(m[2],10);
      let frac = 0;
      if(m[3]) frac = parseInt(m[3].padEnd(3,'0').slice(0,3),10)/1000;
      times.push(min*60 + sec + frac + offsetMs/1000);
    }
    if(times.length === 0) continue;
    const txt = s.replace(/\[[^\]]*\]/g, '').trim();
    if(!txt) continue;
    for(const t of times) out.push({time:t, text:txt});
  }
  out.sort((a,b)=>a.time-b.time);
  return out;
}
function decodeTextBuffer(buf){
  const u8 = new Uint8Array(buf);
  // BOM 检测
  if(u8.length >= 3 && u8[0]===0xEF && u8[1]===0xBB && u8[2]===0xBF) return new TextDecoder('utf-8').decode(u8.subarray(3));
  if(u8.length >= 2 && u8[0]===0xFF && u8[1]===0xFE) return new TextDecoder('utf-16le').decode(u8.subarray(2));
  if(u8.length >= 2 && u8[0]===0xFE && u8[1]===0xFF) return new TextDecoder('utf-16be').decode(u8.subarray(2));
  // 严格 UTF-8 解码；失败则按 GB18030（GBK/GB2312 超集）解码
  try{
    return new TextDecoder('utf-8', {fatal:true}).decode(u8);
  }catch(e){
    try{ return new TextDecoder('gb18030').decode(u8); }
    catch(e2){ return new TextDecoder('utf-8').decode(u8); }
  }
}
function handleLrcFile(file){
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const text = decodeTextBuffer(reader.result);
      const parsed = parseLRC(text);
      if(parsed.length === 0){
        toast('未能从该文件解析出歌词（请确认是标准 .lrc 格式）', true);
        return;
      }
      lyrics = parsed; lyricIndex = -1; lastCurText = '';
      lrcRaw = text;
      if(currentLibraryId) updateLibraryLrc(currentLibraryId, text);
      $('lrcStatus').textContent = '歌词已加载：'+parsed.length+' 行';
      toast('歌词加载成功：'+parsed.length+' 行');
    }catch(e){
      toast('歌词解析失败：'+e.message, true);
    }
  };
  reader.onerror = ()=>{ toast('读取歌词文件失败', true); };
  reader.readAsArrayBuffer(file);
}
function updateLyrics(t){
  if(!lyrics.length || mode !== 'song') return;
  while(lyricIndex + 1 < lyrics.length && lyrics[lyricIndex+1].time <= t) lyricIndex++;
  const prev = lyricIndex > 0 ? lyrics[lyricIndex-1].text : '';
  const cur  = lyricIndex >= 0 ? lyrics[lyricIndex].text : '';
  const next = lyricIndex + 1 < lyrics.length ? lyrics[lyricIndex+1].text : '';
  if(cur !== lastCurText){
    lastCurText = cur;
    $('lyric-prev').textContent = prev;
    $('lyric-cur').textContent = cur;
    $('lyric-next').textContent = next;
    if(cur) $('lyric-cur').animate([{opacity:.15, transform:'translateY(8px)'},{opacity:1, transform:'translateY(0)'}], {duration:340, easing:'ease-out'});
  }
}

/* ---------- 结算 ---------- */
function computeRunBadge(isTutorial, early){
  if(isTutorial || early) return '';
  const played = counts.perfect + counts.good + counts.miss;
  if(played <= 0 || played < notes.length) return '';
  if(counts.miss === 0 && counts.good === 0){
    return counts.perfectPlus === counts.perfect ? 'AP+' : 'AP';
  }
  return counts.miss === 0 ? 'FC' : '';
}
function badgeLabel(code){
  if(code === 'AP+') return 'AP+ · 全 Perfect+';
  if(code === 'AP') return 'AP · 全 Perfect';
  if(code === 'FC') return 'FC · Full Combo';
  return '';
}
function badgeTip(code){
  if(code === 'AP+') return 'AP+：全部音符都是 Perfect+（±50ms 内）';
  if(code === 'AP') return 'AP：全部音符都是 Perfect 或更好，没有 Good / Miss';
  return 'FC：0 Miss，连击不断';
}
function badgeShareLabel(code){
  if(code === 'AP+') return 'AP+ · ALL PERFECT+';
  if(code === 'AP') return 'AP · ALL PERFECT';
  if(code === 'FC') return 'FC · FULL COMBO';
  return '';
}
function showResult(){
  stopCountdown();
  if(source){ try{ source.stop(); }catch(e){} }
  started = false;
  const isTutorial = mode === 'tutorial';
  const played = counts.perfect + counts.good + counts.miss;
  const acc = played ? (counts.perfect + counts.good*0.6) / played * 100 : 0;
  const early = !isTutorial && quitEarly;
  $('resultScore').innerHTML = score + '<small> pts</small>';
  $('rPerfect').textContent = counts.perfect;
  $('rPlus').textContent = counts.perfectPlus ? '· P+ '+counts.perfectPlus : '';
  $('rGood').textContent = counts.good;
  $('rMiss').textContent = counts.miss;
  $('rCombo').textContent = maxCombo;
  $('rAcc').textContent = acc.toFixed(1) + '%';
  const lvEl = $('resultLv');
  if(lvEl){
    if(isTutorial){ lvEl.innerHTML = '<span class="lv-pill" style="--lv:#ffd166">教程<small>TUTORIAL</small></span>'; }
    else {
      const lv = chartLevelInfo(chart, selectedDiff);
      lvEl.innerHTML = levelPillHTML({ level:lv.level, tag:lv.tag, name:lv.name, color:lv.color }) +
        '<span class="dim" style="font-size:12px;color:var(--dim);margin-left:8px;align-self:center;">' +
        selectedDiff.toUpperCase() + ' · 密度 ' + lv.nps.toFixed(1) + '/秒</span>';
    }
  }
  let rank = 'C';
  if(acc >= 97 && counts.miss===0) rank = 'SS';
  else if(acc >= 95) rank = 'S';
  else if(acc >= 90) rank = 'A';
  else if(acc >= 80) rank = 'B';
  else if(acc >= 65) rank = 'C';
  $('resultRankBg').textContent = early ? '—' : rank;
  const badge = computeRunBadge(isTutorial, early);
  const badgeEl = $('resultBadge');
  if(badge){
    badgeEl.textContent = badgeLabel(badge);
    badgeEl.className = 'result-badge badge-' + (badge === 'AP+' ? 'app' : badge.toLowerCase());
    badgeEl.title = badgeTip(badge);
    badgeEl.style.display = 'flex';
  }else{
    badgeEl.style.display = 'none';
    badgeEl.textContent = '';
    badgeEl.className = 'result-badge';
    badgeEl.removeAttribute('title');
  }
  if(early){
    $('resultTitle').textContent = '提前结束';
    $('resultRank').innerHTML = '已游玩 <b>'+played+'</b> 音符 · 准确率 '+acc.toFixed(1)+'%';
    $('resultHigh').textContent = '提前结束不记录最高分';
    $('btnChangeDiff').style.display = '';
    $('btnShare').style.display = 'none';
    $('btnRetry').textContent = '↻ 重新游玩';
    $('btnNewSong').textContent = '导入新曲目';
  } else if(demoRun){
    $('resultTitle').textContent = '演示完成';
    $('resultRank').innerHTML = '评级 <b>'+rank+'</b> · '+selectedDiff.toUpperCase()+' · DEMO';
    $('resultHigh').textContent = '演示模式 · 不记录最高分';
    $('btnChangeDiff').style.display = '';
    $('btnShare').style.display = '';
    $('btnRetry').textContent = '↻ 再看一次演示';
    $('btnNewSong').textContent = '导入新曲目';
  } else if(isTutorial){
    $('resultTitle').textContent = '教程完成';
    $('resultRank').innerHTML = '准确率 <b>'+acc.toFixed(1)+'%</b>';
    $('resultHigh').textContent = '教程不记录最高分 · 去导入一首自己的歌吧';
    $('btnChangeDiff').style.display = 'none';
    $('btnShare').style.display = 'none';
    $('btnRetry').textContent = '↻ 再来一次教程';
    $('btnNewSong').textContent = '返回主菜单';
  } else {
    $('resultTitle').textContent = '结算';
    $('resultRank').innerHTML = '评级 <b>'+rank+'</b> · '+selectedDiff.toUpperCase();
    $('btnChangeDiff').style.display = '';
    $('btnShare').style.display = '';
    $('btnRetry').textContent = '↻ 重新游玩';
    $('btnNewSong').textContent = '导入新曲目';
    // 最高分
    let high = 0;
    try{
      const raw = localStorage.getItem('rhythmforge_hs_'+fileKey);
      const prev = raw ? JSON.parse(raw) : null;
      if(prev) high = prev.score||0;
      if(score > high){
        high = score;
        localStorage.setItem('rhythmforge_hs_'+fileKey, JSON.stringify({score, acc, combo:maxCombo, date:Date.now()}));
      }
    }catch(e){ /* 隐私模式等场景忽略 */ }
    $('resultHigh').textContent = '本曲最高分：' + (high>0? high : '—') + (score>=high && score>0 ? '（新纪录！）' : '');
  }
  show('result');
}

/* ---------- 分享战绩卡片 ---------- */
function computeRank(acc){
  if(acc >= 97 && counts.miss===0) return 'SS';
  if(acc >= 95) return 'S';
  if(acc >= 90) return 'A';
  if(acc >= 80) return 'B';
  if(acc >= 65) return 'C';
  return 'D';
}
function generateShareCard(){
  const total = counts.perfect + counts.good + counts.miss;
  const acc = total ? (counts.perfect + counts.good*0.6) / total * 100 : 100;
  const rank = computeRank(acc);
  const badge = computeRunBadge(false, quitEarly);
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 620;
  const g = c.getContext('2d');
  g.textBaseline = 'top';
  // 背景
  const bg = g.createLinearGradient(0,0,0,620);
  bg.addColorStop(0,'#1a2140'); bg.addColorStop(1,'#0b0d17');
  g.fillStyle = bg; g.fillRect(0,0,1080,620);
  g.fillStyle = 'rgba(93,224,255,.10)'; g.fillRect(0,0,1080,6);
  // 顶部标题
  g.textAlign = 'left';
  g.fillStyle = '#5de0ff'; g.font = 'bold 54px "Segoe UI", "PingFang SC", sans-serif';
  g.fillText('Rhythm Forge', 52, 40);
  g.fillStyle = 'rgba(232,236,255,.55)'; g.font = '22px "Segoe UI", "PingFang SC", sans-serif';
  g.fillText('自动谱面节奏游戏 · 导入音频即玩', 52, 112);
  // 歌曲信息
  g.fillStyle = '#e8ecff'; g.font = '26px "Segoe UI", "PingFang SC", sans-serif';
  g.fillText(String(fileName || '未命名曲目').slice(0, 42), 52, 165);
  g.fillStyle = 'rgba(143,151,184,.95)'; g.font = '20px "Segoe UI", "PingFang SC", sans-serif';
  const shareLv = chartLevelInfo(chart || (charts && charts[selectedDiff]), selectedDiff);
  g.fillText(selectedDiff.toUpperCase() + '  Lv.' + shareLv.level + '（' + shareLv.name + '）  ·  BPM ' + Math.round((meta&&meta.bpm)||120) + '  ·  ' + laneCount + ' 键  ·  ' + String(viewMode).toUpperCase() + (chartOrigin !== 'auto' ? '  ·  自定义谱面' : '') + (demoRun ? '  ·  DEMO' : ''), 52, 202);
  // 分隔线
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(52, 240); g.lineTo(1028, 240); g.stroke();
  // 大分数 + 评级
  g.fillStyle = '#e8ecff'; g.font = 'bold 120px "Segoe UI", sans-serif';
  g.fillText(String(score), 52, 262);
  g.fillStyle = '#5de0ff'; g.font = 'bold 96px "Segoe UI", sans-serif';
  g.textAlign = 'right';
  g.fillText(rank, 1028, 276);
  g.textAlign = 'left';
  if(badge){
    g.textAlign = 'right';
    g.fillStyle = badge === 'AP+' ? '#f2ffff' : badge === 'AP' ? '#ffd166' : '#5dff9b';
    g.font = 'bold 24px "Segoe UI", "PingFang SC", sans-serif';
    g.fillText(badgeShareLabel(badge), 1028, 374);
    g.textAlign = 'left';
  }
  // 数据行
  const stats = [
    ['Perfect+', counts.perfectPlus, '#ffd166'],
    ['Perfect', counts.perfect, '#5de0ff'],
    ['Good', counts.good, '#ffd166'],
    ['Miss', counts.miss, '#ff4d5e'],
    ['最大连击', maxCombo, '#e8ecff'],
    ['准确率', acc.toFixed(1)+'%', '#5dff9b'],
  ];
  let sx = 52;
  for(const [label, val, col] of stats){
    g.fillStyle = col; g.font = 'bold 38px "Segoe UI", sans-serif';
    g.fillText(String(val), sx, 430);
    g.fillStyle = 'rgba(143,151,184,.9)'; g.font = '18px "Segoe UI", "PingFang SC", sans-serif';
    g.fillText(label, sx, 486);
    sx += 138;
  }
  // 右下角二维码：内置曲写入「歌曲 index + seed + 战绩」；本地曲直接打开站点首页
  const shareUrl = buildShareUrl();
  const qx = 888, qy = 408, qs = 140;
  if(shareUrl && drawQRCode(g, shareUrl, qx, qy, qs)){
    g.fillStyle = 'rgba(232,236,255,.72)'; g.font = currentBuiltinIndex >= 0 ? '14px "Segoe UI", "PingFang SC", sans-serif' : '12px "Segoe UI", "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(currentBuiltinIndex >= 0 ? '扫码挑战这首歌' : '扫码打开 music.roka.ink', qx + qs/2, 558);
    g.textAlign = 'left';
  } else {
    g.save();
    g.textAlign = 'center';
    g.fillStyle = 'rgba(232,236,255,.65)'; g.font = '14px "Segoe UI", "PingFang SC", sans-serif';
    g.fillText('二维码生成失败', qx + qs/2, qy + qs/2);
    g.textAlign = 'left';
    g.restore();
  }
  // 左下角版权
  g.fillStyle = 'rgba(255,255,255,.32)'; g.font = '14px "Segoe UI", "PingFang SC", sans-serif';
  g.fillText('Rhythm Forge ' + RF_VERSION + ' · 萌ICP备20265009号 · © 2026 樱岛芦花. All Rights Reserved.', 52, 586);
  // 右下角网址
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '19px "Segoe UI", sans-serif';
  g.textAlign = 'right';
  g.fillText('https://music.roka.ink/', 1028, 578);
  g.textAlign = 'left';
  return c;
}
let shareDataUrl = '';
function dataUrlToFile(dataUrl, name){
  const idx = dataUrl.indexOf(',');
  const meta = dataUrl.slice(0, idx);
  const b64 = dataUrl.slice(idx + 1);
  const mime = (meta.match(/data:(.*?);base64/) || [])[1] || 'image/png';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name, {type:mime});
}
function showShareOverlay(){
  try{
    const c = generateShareCard();
    shareDataUrl = c.toDataURL('image/png');
    $('shareImg').src = shareDataUrl;
    $('shareNote').textContent = (demoRun ? '演示模式成绩，仅供演示参考。' : '') + (currentBuiltinIndex >= 0
      ? '扫码打开 music.roka.ink，自动载入同款曲目与谱面 seed，挑战这张卡片的成绩。'
      : '扫码直接打开 music.roka.ink；本地曲目不写入音频与挑战 token，跨设备请重新导入同一首音频。');
    $('shareOverlay').style.display = 'flex';
  }catch(e){
    toast('生成分享卡片失败：'+e.message, true);
  }
}
function downloadShareDataUrl(){
  const a = document.createElement('a');
  a.href = shareDataUrl;
  a.download = 'rhythm-forge-result.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  toast('已保存');
}
async function saveShareCard(){
  if(!shareDataUrl) return;
  try{
    const file = dataUrlToFile(shareDataUrl, 'rhythm-forge-result.png');
    if(navigator.share && navigator.canShare && navigator.canShare({files:[file]})){
      await navigator.share({files:[file], title:'Rhythm Forge 战绩'});
      toast('已保存');
    } else {
      downloadShareDataUrl();
    }
  }catch(e){
    if(e && e.name === 'AbortError') return;
    downloadShareDataUrl();
  }
}

/* ============================== 输入 ============================== */
document.addEventListener('keydown', e=>{
  if(paused || screenActive()==='game'){ 
    if(e.key==='Escape'){ togglePause(); return; }
  }
  if(screenActive()!=='game' || paused) return;
  const k = e.key.toLowerCase();
  if(k in LANE_KEYS && !e.repeat) pressLane(LANE_KEYS[k], 'key');
});
document.addEventListener('keyup', e=>{
  const k = e.key.toLowerCase();
  if(k in LANE_KEYS) releaseLane(LANE_KEYS[k]);
});

const pointers = new Map(); // pointerId -> {lane, sx, sy}
canvas.addEventListener('pointerdown', e=>{
  e.preventDefault();
  try{ canvas.setPointerCapture(e.pointerId); }catch(err){}
  if(!started || paused){ return; }
  const lane = laneFromX(e.clientX);
  if(lane < 0) return;
  pointers.set(e.pointerId, {lane, sx: e.clientX, sy: e.clientY});
  pressLane(lane, 'touch');
});
canvas.addEventListener('pointermove', e=>{
  const p = pointers.get(e.pointerId);
  if(!p) return;
  const d = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
  if(d > flickSwipe[p.lane]) flickSwipe[p.lane] = d;
});
canvas.addEventListener('pointerup', e=>{
  e.preventDefault();
  try{ canvas.releasePointerCapture(e.pointerId); }catch(err){}
  const p = pointers.get(e.pointerId);
  if(p){ releaseLane(p.lane); pointers.delete(e.pointerId); }
});
canvas.addEventListener('pointercancel', e=>{
  try{ canvas.releasePointerCapture(e.pointerId); }catch(err){}
  const p = pointers.get(e.pointerId);
  if(p){ releaseLane(p.lane); pointers.delete(e.pointerId); }
});
function laneFromX(clientX){
  const r = canvas.getBoundingClientRect();
  const x = clientX - r.left;
  const pf = playfield();
  if(x < pf.x || x > pf.x + pf.w) return -1;
  return Math.min(laneCount-1, Math.max(0, Math.floor((x - pf.x)/pf.lane)));
}

function screenActive(){
  for(const s of screens){ if($('screen-'+s).classList.contains('active')) return s; }
  return 'import';
}

/* ---------- 暂停 ---------- */
function togglePause(){
  if(screenActive()!=='game' || !started || ended) return;
  if(paused){
    audioCtx.resume();
    paused = false;
    $('pauseOverlay').classList.remove('show');
  } else {
    audioCtx.suspend();
    paused = true;
    $('pauseOverlay').classList.add('show');
  }
}

/* ============================== 新手教程 ============================== */
function buildTutorialChart(){
  const N = [];
  const tap   = (t,l)   => N.push({time:t, lane:l, type:'tap',   duration:0, end:t});
  const hold  = (t,l,d) => N.push({time:t, lane:l, type:'hold',  duration:d, end:t+d});
  const flick = (t,l)   => N.push({time:t, lane:l, type:'flick', duration:0, end:t});
  // ① TAP：阶梯式下落
  [0,1,2,3,2,1,0,1].forEach((l,i)=> tap(2.5 + i*0.5, l));
  // ② HOLD：左右手交替长按
  hold(8.0, 0, 0.9); hold(9.2, 2, 0.9); hold(10.4, 1, 0.9); hold(11.6, 3, 0.9);
  // ③ FLICK：快速点按/滑动
  [0,1,2,3,0,1,2,3].forEach((l,i)=> flick(14.0 + i*0.5, l));
  // ④ 综合练习
  tap(19.0,0); hold(19.5,2,0.9); tap(20.0,1); tap(20.5,3);
  hold(21.0,0,0.9); tap(21.5,2); flick(22.0,1); flick(22.5,3);
  tap(23.0,0); tap(23.5,2); flick(24.0,1); hold(24.5,3,1.0);
  return N;
}
const TUTORIAL_SECTIONS = [
  {t:0,  text:'🎵 新手教程 — 跟随节拍点击'},
  {t:2,  text:'① TAP：音符到达判定线时「按下 / 点击」'},
  {t:7,  text:'② HOLD：长条到达后「按住不放」直到结束'},
  {t:13, text:'③ FLICK：橙色音符「快速点按」或「滑动」'},
  {t:18, text:'综合练习！'}
];
function startTutorial(){
  ensureAudioCtx();
  mode = 'tutorial';
  demoRun = false;
  pendingChallenge = null;
  currentBuiltinIndex = -1;
  notes = buildTutorialChart().map(n => ({time:n.time, lane:n.lane + (laneCount === 6 ? 1 : 0), type:n.type, duration:n.duration||0,
    end:n.end||n.time, state:'pending', judged:false, grade:null, headGrade:null, flickSource:'key'}));
  notes.sort((a,b)=>a.time-b.time);
  tutorialDuration = 26.5;
  tutorialBeats = []; for(let t=0.5; t<tutorialDuration; t+=0.5) tutorialBeats.push(t);
  tutBeatIdx = 0;
  score = 0; combo = 0; maxCombo = 0;
  counts = {perfectPlus:0, perfect:0, good:0, miss:0};
  activeHold = emptyLanes(); holdFill = zeroLanes();
  activeFlick = emptyLanes(); flickPressMs = zeroLanes(); flickSwipe = zeroLanes();
  holdSparkAt = zeroLanes();
  particles = [];
  started = false; ended = false; paused = false;
  quitEarly = false;
  songTime = 0;
  const tutLv = $('hud-level');
  if(tutLv){ tutLv.innerHTML = '教程<small>TUTORIAL</small>'; tutLv.style.setProperty('--lv', '#ffd166'); }
  show('game'); resizeCanvas(); updateHUD();
  $('pauseOverlay').classList.remove('show');
  $('btnPause').style.display = 'none';
  mood = 'calm'; ambient = []; coverImage = null;
  lyricIndex = -1; lastCurText = '';
  $('lyrics').style.display = 'none';
  $('tutorial-banner').textContent = TUTORIAL_SECTIONS[0].text;
  $('tutorial-banner').style.display = 'block';
  if(!gameRaf) gameRaf = requestAnimationFrame(loop);
  beginCountdown(()=>{
    if(audioCtx.state === 'suspended') audioCtx.resume();
    startCtxTime = audioCtx.currentTime;
    started = true;
    $('btnPause').style.display = 'block';
  });
}
function scheduleClick(when, freq){
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = 'square'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.25, when + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
  o.connect(g); g.connect(sfxGain);
  o.start(when); o.stop(when + 0.07);
}
function scheduleTutorialClicks(){
  const lookahead = 0.18;
  while(tutBeatIdx < tutorialBeats.length && tutorialBeats[tutBeatIdx] <= songTime + lookahead){
    const bt = tutorialBeats[tutBeatIdx];
    scheduleClick(startCtxTime + bt, tutBeatIdx % 2 === 0 ? 880 : 660);
    tutBeatIdx++;
  }
}
function updateTutorialBanner(){
  let txt = TUTORIAL_SECTIONS[0].text;
  for(const s of TUTORIAL_SECTIONS){ if(songTime >= s.t) txt = s.text; else break; }
  const el = $('tutorial-banner');
  if(el.textContent !== txt) el.textContent = txt;
}

/* ============================== 首页深海 Hero ============================== */
const heroCanvas = $('heroCanvas');
const hctx = heroCanvas.getContext('2d');
let heroRaf = null, heroT = 0, heroScene = null, heroLast = 0;

function resizeHero(){
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth, h = window.innerHeight;
  heroCanvas.width = Math.floor(w*dpr);
  heroCanvas.height = Math.floor(h*dpr);
  heroCanvas.style.width = w + 'px';
  heroCanvas.style.height = h + 'px';
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function initHeroScene(){
  resizeHero();
  const W = window.innerWidth, H = window.innerHeight;
  heroScene = {
    bubbles: Array.from({length: 30}, ()=>({
      x: Math.random()*W, y: Math.random()*H, r: 1 + Math.random()*4.5,
      vy: -(8 + Math.random()*24), ph: Math.random()*6.28, a: .16 + Math.random()*.34
    })),
    whales: [
      {x: W*0.60, y: H*0.105, s: Math.min(1.5, W/370), v: 10, ph: .3, a: .30},
      {x: W*0.08, y: H*0.06, s: Math.min(0.55, W/900), v: 5, ph: 2.2, a: .12}
    ],
    stars: Array.from({length: 38}, ()=>({x: Math.random()*W, y: Math.random()*H, r: .5+Math.random()*1.4, ph: Math.random()*6.28}))
  };
}
function drawWhale(g, x, y, s, alpha){
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.globalAlpha = alpha;
  g.shadowColor = 'rgba(95,242,228,.28)';
  g.shadowBlur = 26;
  const body = g.createLinearGradient(-120, 0, 100, 0);
  body.addColorStop(0, 'rgba(8,34,46,.45)');
  body.addColorStop(.55, 'rgba(12,52,68,.9)');
  body.addColorStop(1, 'rgba(22,76,94,.96)');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(96, 2);
  g.bezierCurveTo(86, -22, 56, -34, 20, -34);
  g.bezierCurveTo(-12, -34, -48, -24, -76, -8);
  g.bezierCurveTo(-90, -26, -112, -34, -120, -30);
  g.bezierCurveTo(-108, -12, -104, -2, -100, 0);
  g.bezierCurveTo(-106, 4, -112, 18, -122, 28);
  g.bezierCurveTo(-110, 32, -92, 22, -76, 10);
  g.bezierCurveTo(-40, 24, 30, 32, 78, 18);
  g.bezierCurveTo(92, 14, 98, 8, 96, 2);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(120,250,255,.14)';
  g.lineWidth = 1.6;
  g.stroke();
  g.beginPath();
  g.moveTo(6, 16);
  g.quadraticCurveTo(28, 54, 54, 48);
  g.quadraticCurveTo(42, 28, 30, 18);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(120,250,255,.16)';
  g.lineWidth = 1.2;
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(190,255,255,.6)';
  g.beginPath(); g.arc(60, -6, 2.1, 0, Math.PI*2); g.fill();
  g.strokeStyle = 'rgba(120,250,255,.16)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(72, -20);
  g.bezierCurveTo(38, -34, 0, -30, -42, -16);
  g.stroke();
  g.restore();
}
function drawHero(dt){
  const W = window.innerWidth, H = window.innerHeight, g = hctx;
  const starryHero = uiTheme === 'starry';
  if(starryHero) paintStarry(g, W, H, heroT);
  const bg = g.createLinearGradient(0, 0, 0, H);
  if(uiTheme === 'abyss'){
    bg.addColorStop(0, '#072a3a');
    bg.addColorStop(0.42, '#04141f');
    bg.addColorStop(1, '#020a10');
  } else {
    bg.addColorStop(0, '#121a33');
    bg.addColorStop(0.5, '#0b0d17');
    bg.addColorStop(1, '#05060c');
  }
  if(!starryHero){ g.fillStyle = bg; g.fillRect(0, 0, W, H); }
  if(!starryHero){
  g.save();
  g.globalCompositeOperation = 'lighter';
  for(let i=0;i<5;i++){
    const x = W*(0.08 + i*0.2) + Math.sin(heroT*0.16 + i*1.4)*W*0.03;
    const gr = g.createLinearGradient(x, 0, x + W*0.16, H*0.9);
    gr.addColorStop(0, uiTheme === 'abyss' ? 'rgba(95,242,228,.10)' : 'rgba(93,224,255,.055)');
    gr.addColorStop(0.5, uiTheme === 'abyss' ? 'rgba(95,242,228,.022)' : 'rgba(93,224,255,.012)');
    gr.addColorStop(1, 'rgba(95,242,228,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + W*0.055, 0);
    g.lineTo(x + W*0.17, H*0.9);
    g.lineTo(x + W*0.1, H*0.9);
    g.closePath();
    g.fill();
  }
  g.restore();
  }
  if(uiTheme === 'neon' && heroScene){
    for(const s of heroScene.stars){
      const tw = .2 + .3*Math.sin(heroT*1.2 + s.ph);
      g.fillStyle = 'rgba(210,230,255,'+Math.max(0,tw).toFixed(2)+')';
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI*2); g.fill();
    }
  }
  if(uiTheme === 'abyss' && heroScene){
    for(const w of heroScene.whales){
      w.x += w.v*dt;
      if(w.x > W + 260) w.x = -260;
      drawWhale(g, w.x, w.y + Math.sin(heroT*0.35 + w.ph)*10, w.s, w.a);
    }
  }
  if(heroScene){
    for(const b of heroScene.bubbles){
      b.y += b.vy*dt;
      if(b.y < -20){ b.y = H + 20; b.x = Math.random()*W; }
      const wob = Math.sin(heroT*0.7 + b.ph)*5;
      g.strokeStyle = 'rgba(170,250,255,'+b.a.toFixed(2)+')';
      g.lineWidth = 1;
      g.beginPath(); g.arc(b.x + wob, b.y, b.r, 0, Math.PI*2); g.stroke();
      g.fillStyle = 'rgba(130,235,245,.05)'; g.fill();
      g.fillStyle = 'rgba(255,255,255,.42)';
      g.beginPath(); g.arc(b.x + wob - b.r*.35, b.y - b.r*.35, Math.max(.5, b.r*.18), 0, Math.PI*2); g.fill();
    }
  }
  const vg = g.createLinearGradient(0, H*0.45, 0, H);
  vg.addColorStop(0, 'rgba(2,8,12,0)');
  vg.addColorStop(1, 'rgba(2,8,12,.72)');
  g.fillStyle = vg; g.fillRect(0, H*0.45, W, H*0.55);
}
function heroLoop(ts){
  if(!heroLast) heroLast = ts;
  const dt = Math.min(.05, (ts - heroLast)/1000 || .016);
  heroT += dt;
  drawHero(dt);
  heroLast = ts;
  heroRaf = requestAnimationFrame(heroLoop);
}
function startHero(){
  if(heroRaf) return;
  if(!heroScene) initHeroScene(); else resizeHero();
  heroLast = 0;
  heroRaf = requestAnimationFrame(heroLoop);
}
function stopHero(){
  if(heroRaf){ cancelAnimationFrame(heroRaf); heroRaf = null; }
}
window.addEventListener('resize', ()=>{ if(screenActive()==='import') initHeroScene(); });

/* ============================== 事件绑定 ============================== */
function toast(msg, isErr){
  const t = $('toast');
  t.textContent = msg;
  t.className = isErr ? 'err show' : 'show';
  clearTimeout(t._tm);
  t._tm = setTimeout(()=>{ t.className = ''; }, 4000);
}

$('dropZone').addEventListener('click', ()=> $('fileInput').click());
$('fileInput').addEventListener('change', e=>{ if(e.target.files[0]) handleFile(e.target.files[0]); e.target.value=''; });
['dragenter','dragover'].forEach(ev=> $('dropZone').addEventListener(ev, e=>{ e.preventDefault(); $('dropZone').classList.add('drag'); }));
['dragleave','drop'].forEach(ev=> $('dropZone').addEventListener(ev, e=>{ e.preventDefault(); $('dropZone').classList.remove('drag'); }));
$('dropZone').addEventListener('drop', e=>{ const f = e.dataTransfer.files[0]; if(f) handleFile(f); });

document.querySelectorAll('.diff-btn').forEach(b=>{
  b.addEventListener('click', ()=>{ selectedDiff = b.dataset.diff; updateDiffUI(); });
});
document.querySelectorAll('[data-play-mode]').forEach(b=>{
  b.addEventListener('click', ()=> setPlayStyle(b.dataset.playMode));
});
$('btnStart').addEventListener('click', startGame);
$('btnInsight').addEventListener('click', showInsight);
$('btnInsightBack').addEventListener('click', ()=> show('ready'));
$('btnInsightReady').addEventListener('click', ()=> show('ready'));
$('btnInsightStart').addEventListener('click', startGame);
$('btnTutorial').addEventListener('click', startTutorial);
$('btnLrc').addEventListener('click', ()=> $('lrcInput').click());
$('lrcInput').addEventListener('change', e=>{ if(e.target.files[0]) handleLrcFile(e.target.files[0]); e.target.value=''; });
$('btnBackImport').addEventListener('click', ()=>{ show('import'); demoRun = false; setPlayStyle('normal'); });
$('btnPause').addEventListener('click', togglePause);
$('btnResume').addEventListener('click', togglePause);
$('btnQuit').addEventListener('click', ()=>{
  if(source){ try{ source.stop(); }catch(e){} }
  ended = true; paused = false;
  quitEarly = (mode === 'song');
  if(audioCtx.state === 'suspended') audioCtx.resume();
  for(let l=0;l<MAX_LANES;l++){ if(activeHold[l]) releaseLane(l); if(activeFlick[l]) finalizeFlick(l, activeFlick[l], true); }
  // 教程中途结束仍按全谱计算；歌曲中途结束只结算已玩到的音符
  if(mode === 'tutorial'){
    for(let i=0;i<notes.length;i++) if(notes[i].state==='pending') finalizeNote(notes[i], 'miss');
  }
  if(gameRaf){ cancelAnimationFrame(gameRaf); gameRaf = null; }
  showResult();
});
$('btnRetry').addEventListener('click', ()=>{ if(mode==='tutorial') startTutorial(); else startGame(); });
$('btnChangeDiff').addEventListener('click', showReady);
$('btnNewSong').addEventListener('click', ()=>{ show('import'); demoRun = false; setPlayStyle('normal'); });
$('btnShare').addEventListener('click', showShareOverlay);
$('shareSave').addEventListener('click', saveShareCard);
$('shareClose').addEventListener('click', ()=>{ $('shareOverlay').style.display = 'none'; });
$('shareOverlay').addEventListener('click', e => { if(e.target === $('shareOverlay')) $('shareOverlay').style.display = 'none'; });

/* ---------- 设置页 ---------- */
$('btnSettings').addEventListener('click', ()=> openSettings('import'));
$('btnPauseSettings').addEventListener('click', ()=> openSettings('game'));
$('btnSettingsBack').addEventListener('click', closeSettings);
$('offsetSlider').addEventListener('input', e=> setOffsetMs(parseInt(e.target.value,10)));
$('offsetMinus').addEventListener('click', ()=> setOffsetMs(Math.round(timeOffset*1000) - 5));
$('offsetPlus').addEventListener('click', ()=> setOffsetMs(Math.round(timeOffset*1000) + 5));
$('btnOffsetReset').addEventListener('click', ()=>{ setOffsetMs(0); toast('延迟偏移已重置为 0 ms'); });
$('btnCalibrate').addEventListener('click', startCalibration);
$('calTapBtn').addEventListener('click', calTap);
document.addEventListener('keydown', e=>{
  if(screenActive() !== 'settings') return;
  if(e.key === 'Escape'){ closeSettings(); }
  else if(e.code === 'Space'){ e.preventDefault(); calTap(); }
});

/* ---------- 偏好：音量 / 速度 / 主题 / 震动 ---------- */
$('musicVol').addEventListener('input', e=>{
  musicVol = parseInt(e.target.value,10)/100;
  applyVolumes();
  $('musicVolVal').textContent = e.target.value + '%';
  savePrefs();
});
$('sfxVol').addEventListener('input', e=>{
  sfxVol = parseInt(e.target.value,10)/100;
  applyVolumes();
  $('sfxVolVal').textContent = e.target.value + '%';
  savePrefs();
});
$('speedSlider').addEventListener('input', e=>{
  noteSpeedMul = parseFloat(e.target.value);
  applySpeed();
  savePrefs();
});
$('hapticToggle').addEventListener('click', ()=>{
  hapticOn = !hapticOn;
  syncHaptic();
  savePrefs();
  if(hapticOn){
    const ok = vibrate(38);
    toast(ok ? '命中震动已开启' : '已开启，但当前设备/浏览器不支持震动');
  } else {
    toast('命中震动已关闭');
  }
});
$('accToggle') && $('accToggle').addEventListener('click', ()=>{
  showAcc = !showAcc;
  syncShowAcc();
  savePrefs();
  toast(showAcc ? '游戏内将显示 ACC 率' : '游戏内已隐藏 ACC 率');
});
document.querySelectorAll('[data-theme-btn]').forEach(b=>{
  b.addEventListener('click', ()=> applyTheme(b.dataset.themeBtn));
});

$('songSearch') && 0;

/* ===================================================================== */
/* ===================== 二、谱面编辑器（钢琴卷） ====================== */
/* ===================================================================== */
const ED_RULER = 22;
const ED = {
  cw: 0, ch: 0, dpr: 1, rowH: 40, pxPerSec: 90,
  notes: [], tool: 'tap', snap: 4, viewStart: 0, playhead: 0,
  playing: false, src: null, playFrom: 0, playCtxStart: 0,
  undo: [], drag: null, sel: -1, hoverX: -1, hoverY: -1, hoverLane: -1
};
let edRaf = 0;
let pendingSharedChart = null;

function withTimeout(p, ms, fallback){
  return new Promise(res=>{
    let done = false;
    const t = setTimeout(()=>{ if(!done){ done = true; res(fallback); } }, ms);
    Promise.resolve(p).then(v=>{ if(!done){ done = true; clearTimeout(t); res(v); } },
      ()=>{ if(!done){ done = true; clearTimeout(t); res(fallback); } });
  });
}

function edCv(){ return $('edCanvas'); }
function edOpen(){ const s = $('screen-editor'); return !!(s && s.classList.contains('active')); }
function edDur(){ return (audioBuffer && audioBuffer.duration) ? audioBuffer.duration : 0; }
function edBeat(){ return 60 / ((meta && meta.bpm) || 120); }
function edUnit(){ return ED.snap ? edBeat() / ED.snap : 0; }
function edSnapT(t){
  const u = edUnit();
  const v = u ? Math.round(t / u) * u : t;
  return Math.max(0, Math.round(v * 1000) / 1000);
}
function edX(t){ return (t - ED.viewStart) * ED.pxPerSec; }
function edT(x){ return ED.viewStart + x / ED.pxPerSec; }
function edRowY(l){ return ED_RULER + l * ED.rowH; }
function edLaneOfY(y){ const l = Math.floor((y - ED_RULER) / ED.rowH); return (l < 0 || l >= laneCount) ? -1 : l; }

function edPushUndo(){
  try{ ED.undo.push(JSON.stringify(ED.notes)); }catch(e){}
  if(ED.undo.length > 80) ED.undo.shift();
}
function edUndoApply(){
  const s = ED.undo.pop();
  if(!s){ toast('没有可撤销的操作'); return; }
  try{ ED.notes = JSON.parse(s); }catch(e){ return; }
  ED.sel = -1;
  edUpdateStat();
  edDraw();
}
function edNoteEnd(n){ return (n.end != null) ? n.end : (n.time + (n.duration || 0)); }

function edUpdateStat(){
  const n = ED.notes.length;
  let holds = 0, flicks = 0;
  ED.notes.forEach(x=>{ if(x.type === 'hold') holds++; else if(x.type === 'flick') flicks++; });
  const bpm = Math.round((meta && meta.bpm) || 0);
  $('edStat').textContent = n + ' 音符 · ' + holds + ' 长按 · ' + flicks + ' 滑键 · ' + Math.round(edDur()) + 's · ' + bpm + ' BPM';
  /* 实时等级：编辑器里增删音符立刻重算，落在当前难度的 1–14 区间 */
  const lv = chartLevelInfo({ notes: ED.notes }, selectedDiff);
  const lvEl = $('edLevel');
  if(lvEl){
    lvEl.className = 'ed-level';
    lvEl.style.setProperty('--lv', lv.color);
    lvEl.innerHTML = 'Lv.' + lv.level + '<small>' + lv.tag + lv.level + ' · ' + lv.name + '</small>';
    lvEl.title = '密度 ' + lv.nps.toFixed(1) + ' 个/秒 · 和弦 ' + lv.chords + ' · 区间 ' + lv.band[0] + '–' + lv.band[1];
  }
  const c = $('edCanvas');
  if(c) c.style.cursor = ED.tool === 'erase' ? 'crosshair' : 'default';
}
function edUpdateLabels(){
  const snapName = ED.snap ? ('1/' + ED.snap) : '关';
  $('edSnapLabel').textContent = snapName;
  $('edZoomLabel').textContent = Math.round(ED.pxPerSec) + 'px/s';
  $('editorSub').textContent = (fileName || '未命名') + ' · ' + selectedDiff.toUpperCase() + ' · ' + laneCount + ' 键 · ' + (chartOrigin === 'edited' ? '自定义谱面' : chartOrigin === 'shared' ? '分享谱面' : '自动谱面');
  document.querySelectorAll('[data-tool]').forEach(b=> b.classList.toggle('sel', b.dataset.tool === ED.tool));
  document.querySelectorAll('[data-snap]').forEach(b=> b.classList.toggle('sel', String(ED.snap) === b.dataset.snap));
  $('edPlay').textContent = ED.playing ? '⏸ 停止' : '▶ 试听';
}

function edDraw(){
  const cv = edCv(); if(!cv) return;
  const g = cv.getContext('2d');
  if(!g) return;
  const W = ED.cw, H = ED.ch, rowH = ED.rowH;
  g.setTransform(ED.dpr, 0, 0, ED.dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  // 背景
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a1018');
  bg.addColorStop(1, '#070b12');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 轨道底色
  for(let l=0;l<laneCount;l++){
    g.fillStyle = (l % 2) ? 'rgba(255,255,255,.022)' : 'rgba(255,255,255,.045)';
    g.fillRect(0, edRowY(l), W, rowH);
  }
  // 拍线
  const beat = edBeat(), unit = edUnit();
  const stepBeat = beat * (ED.pxPerSec * beat < 14 ? 4 : 1);
  const t0 = ED.viewStart, t1 = ED.viewStart + W / ED.pxPerSec;
  g.lineWidth = 1;
  for(let t = Math.floor(t0 / stepBeat) * stepBeat; t <= t1; t += stepBeat){
    const x = edX(t);
    if(x < -1) continue;
    const whole = Math.abs((t / (beat * 4)) % 1) < 1e-6;
    g.strokeStyle = whole ? 'rgba(120,200,255,.20)' : 'rgba(120,200,255,.08)';
    g.beginPath(); g.moveTo(x, ED_RULER); g.lineTo(x, H); g.stroke();
  }
  // 次级网格（吸附单位）
  if(unit && ED.pxPerSec * unit >= 5){
    g.strokeStyle = 'rgba(255,255,255,.035)';
    for(let t = Math.floor(t0 / unit) * unit; t <= t1; t += unit){
      const x = edX(t); if(x < -1) continue;
      g.beginPath(); g.moveTo(x, ED_RULER); g.lineTo(x, H); g.stroke();
    }
  }
  // 轨分隔线
  g.strokeStyle = 'rgba(255,255,255,.07)';
  for(let l=0;l<=laneCount;l++){
    const y = edRowY(l);
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
  }
  // 标尺
  g.fillStyle = 'rgba(8,12,20,.92)';
  g.fillRect(0, 0, W, ED_RULER);
  g.strokeStyle = 'rgba(255,255,255,.10)';
  g.beginPath(); g.moveTo(0, ED_RULER); g.lineTo(W, ED_RULER); g.stroke();
  g.font = '10px ui-monospace,SFMono-Regular,Menlo,monospace';
  g.fillStyle = 'rgba(180,205,230,.75)';
  g.textBaseline = 'middle';
  const secStep = Math.max(1, Math.ceil(46 / ED.pxPerSec));
  for(let s = Math.floor(t0 / secStep) * secStep; s <= t1; s += secStep){
    const x = edX(s);
    if(x < 0) continue;
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.beginPath(); g.moveTo(x, ED_RULER - 6); g.lineTo(x, ED_RULER); g.stroke();
    g.fillText(s + 's', x + 3, ED_RULER / 2);
  }
  // 音符
  const accent = '#6ee7ff', accent2 = '#ff8ac7', good = '#7bffb2';
  ED.notes.forEach((n, i)=>{
    const y = edRowY(n.lane);
    const x = edX(n.time);
    if(x > W + 40 || edX(edNoteEnd(n)) < -40) return;
    const isSel = (i === ED.sel);
    if(n.type === 'hold'){
      const x2 = edX(edNoteEnd(n));
      const h = Math.max(8, rowH * 0.44);
      const yy = y + (rowH - h) / 2;
      g.fillStyle = 'rgba(255,138,199,.30)';
      g.beginPath();
      if(g.roundRect) g.roundRect(x, yy, Math.max(6, x2 - x), h, 4); else g.rect(x, yy, Math.max(6, x2 - x), h);
      g.fill();
      g.strokeStyle = accent2; g.lineWidth = isSel ? 2 : 1.4;
      g.stroke();
      g.fillStyle = accent2;
      g.fillRect(x - 1.5, y + 3, 5, rowH - 6);
      g.fillRect(x2 - 1.5, y + 3, 5, rowH - 6);
    }else{
      const h = Math.max(9, rowH * 0.56);
      const yy = y + (rowH - h) / 2;
      g.fillStyle = n.type === 'flick' ? 'rgba(123,255,178,.85)' : 'rgba(110,231,255,.85)';
      g.beginPath();
      if(g.roundRect) g.roundRect(x - 4, yy, 8, h, 3); else g.rect(x - 4, yy, 8, h);
      g.fill();
      if(n.type === 'flick'){
        g.strokeStyle = '#04121c'; g.lineWidth = 1.3;
        g.beginPath(); g.moveTo(x, yy + 3); g.lineTo(x, yy + h - 3); g.stroke();
      }
    }
  });
  // 悬停幽灵（新音符预览）
  if(ED.hoverLane >= 0 && ED.tool !== 'erase' && !ED.drag){
    const t = edSnapT(edT(ED.hoverX));
    const x = edX(t), y = edRowY(ED.hoverLane);
    g.strokeStyle = 'rgba(110,231,255,.55)';
    g.setLineDash([4, 4]);
    g.lineWidth = 1.2;
    g.beginPath();
    if(g.roundRect) g.roundRect(x - 4, y + rowH * 0.22, 8, rowH * 0.56, 3); else g.rect(x - 4, y + rowH * 0.22, 8, rowH * 0.56);
    g.stroke();
    g.setLineDash([]);
  }
  // 播放头
  const ph = ED.playhead;
  const px = edX(ph);
  if(px >= -1 && px <= W + 1){
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(px - 5, 0); g.lineTo(px + 5, 0); g.lineTo(px, 8); g.closePath(); g.fill();
  }
}

function edResize(){
  const cv = edCv(); if(!cv) return;
  const box = cv.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(280, Math.round(box.width));
  const h = Math.max(200, Math.round(box.height || 300));
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  ED.cw = w; ED.ch = h; ED.dpr = dpr;
  ED.rowH = Math.max(16, (h - ED_RULER) / laneCount);
  edDraw();
}

function edStop(){
  if(ED.src){ try{ ED.src.stop(); }catch(e){} try{ ED.src.disconnect(); }catch(e){} ED.src = null; }
  ED.playing = false;
  ED.playhead = Math.max(0, Math.min(edDur(), ED.playFrom ? (ED.playFrom + (audioCtx.currentTime - ED.playCtxStart)) : ED.playhead));
  edUpdateLabels();
  edDraw();
}
function edPlay(){
  if(!audioBuffer){ toast('没有音频', true); return; }
  ensureAudioCtx();
  if(ED.playing) edStop();
  const dur = edDur();
  let from = Math.max(0, Math.min(dur - 0.05, ED.playhead));
  const src = audioCtx.createBufferSource();
  src.buffer = audioBuffer;
  src.connect(masterGain);
  try{ src.start(0, from); }catch(e){ toast('播放失败：' + e.message, true); return; }
  ED.src = src;
  ED.playFrom = from;
  ED.playCtxStart = audioCtx.currentTime;
  ED.playing = true;
  edUpdateLabels();
}
function edTogglePlay(){
  if(ED.playing) edStop(); else edPlay();
}
function edLoop(){
  edRaf = 0;
  if(!edOpen()){ return; }
  if(ED.playing){
    ED.playhead = ED.playFrom + (audioCtx.currentTime - ED.playCtxStart);
    if(ED.playhead >= edDur() - 0.03){ ED.playhead = edDur(); edStop(); }
    const vis = ED.cw / ED.pxPerSec;
    if(ED.playhead > ED.viewStart + vis * 0.8) ED.viewStart = Math.max(0, ED.playhead - vis * 0.3);
  }
  edDraw();
  edRaf = requestAnimationFrame(edLoop);
}

function edAddNote(t, lane, type){
  const time = edSnapT(t);
  for(let i=0;i<ED.notes.length;i++){
    const n = ED.notes[i];
    if(n.lane === lane && Math.abs(n.time - time) < 1e-3){
      if(n.type === type) return;
    }
  }
  edPushUndo();
  const beat = edBeat();
  const dur = (type === 'hold') ? Math.max(0.12, Math.round(beat * 2 * 1000) / 1000) : 0;
  ED.notes.push({time, lane, type, duration:dur, end: time + dur});
  ED.notes.sort((a,b)=> a.time - b.time);
  edUpdateStat();
  edDraw();
}
function edDeleteAt(i){
  if(i < 0 || i >= ED.notes.length) return;
  edPushUndo();
  ED.notes.splice(i, 1);
  if(ED.sel === i) ED.sel = -1;
  edUpdateStat();
  edDraw();
}
function edHitTest(x, y){
  const lane = edLaneOfY(y);
  if(lane < 0) return null;
  for(let i = ED.notes.length - 1; i >= 0; i--){
    const n = ED.notes[i];
    if(n.lane !== lane) continue;
    const x0 = edX(n.time);
    if(n.type === 'hold'){
      const x1 = edX(edNoteEnd(n));
      if(Math.abs(x - x1) <= 8) return {i, n, mode:'tail'};
      if(Math.abs(x - x0) <= 7) return {i, n, mode:'head'};
      if(x > x0 && x < x1) return {i, n, mode:'body'};
    }else if(Math.abs(x - x0) <= 7){
      return {i, n, mode:'head'};
    }
  }
  return null;
}
function edPointerDown(e){
  if(!edOpen()) return;
  const r = edCv().getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if(y < ED_RULER){
    ED.playhead = Math.max(0, Math.min(edDur(), edT(x)));
    if(ED.playing){ edPlay(); }
    edDraw();
    return;
  }
  if(e.button === 2){ // 右键删除
    const hit = edHitTest(x, y);
    if(hit) edDeleteAt(hit.i);
    return;
  }
  const hit = edHitTest(x, y);
  if(ED.tool === 'erase'){
    if(hit) edDeleteAt(hit.i);
    return;
  }
  if(hit){
    ED.sel = hit.i;
    if(hit.mode === 'head' || hit.mode === 'body'){
      edPushUndo();
      ED.drag = {i:hit.i, mode:'move', grabT: edT(x) - hit.n.time};
    }else if(hit.mode === 'tail'){
      edPushUndo();
      ED.drag = {i:hit.i, mode:'tail'};
    }
    edDraw();
    return;
  }
  const lane = edLaneOfY(y);
  if(lane < 0) return;
  edAddNote(edT(x), lane, ED.tool);
}
function edPointerMove(e){
  if(!edOpen()) return;
  const r = edCv().getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  ED.hoverX = x; ED.hoverLane = edLaneOfY(y);
  if(ED.drag){
    const n = ED.notes[ED.drag.i];
    if(n){
      if(ED.drag.mode === 'move'){
        const lane = edLaneOfY(y);
        if(lane >= 0) n.lane = lane;
        n.time = edSnapT(edT(x) - ED.drag.grabT);
        if(n.type === 'hold'){
          const d = Math.max(edBeat() * 0.25, n.duration || 0.25);
          n.duration = d; n.end = n.time + d;
        }
        ED.notes.sort((a,b)=> a.time - b.time);
        ED.sel = ED.notes.indexOf(n);
      }else if(ED.drag.mode === 'tail'){
        const end = Math.max(n.time + Math.max(0.08, edBeat() * 0.25), edSnapT(edT(x)));
        n.end = end;
        n.duration = end - n.time;
      }
    }
    edDraw();
    return;
  }
  edDraw();
}
function edPointerUp(){
  if(!ED.drag) return;
  ED.drag = null;
  edUpdateStat();
  edDraw();
}
function edWheel(e){
  if(!edOpen()) return;
  e.preventDefault();
  const r = edCv().getBoundingClientRect();
  const x = e.clientX - r.left;
  if(e.shiftKey || e.ctrlKey || e.metaKey){
    const anchorT = edT(x);
    const factor = e.deltaY > 0 ? 0.86 : 1.16;
    ED.pxPerSec = Math.max(18, Math.min(600, ED.pxPerSec * factor));
    ED.viewStart = Math.max(0, anchorT - x / ED.pxPerSec);
  }else{
    const dx = (Math.abs(e.deltaX) > Math.abs(e.deltaY)) ? e.deltaX : 0;
    const dy = (Math.abs(e.deltaX) > Math.abs(e.deltaY)) ? 0 : e.deltaY;
    ED.viewStart = Math.max(0, ED.viewStart + (dy * 1.2 + dx) / ED.pxPerSec);
  }
  edUpdateLabels();
  edDraw();
}
function edZoom(factor){
  const vis = ED.cw / ED.pxPerSec;
  const centerT = ED.viewStart + vis / 2;
  ED.pxPerSec = Math.max(18, Math.min(600, ED.pxPerSec * factor));
  ED.viewStart = Math.max(0, centerT - (ED.cw / ED.pxPerSec) / 2);
  edUpdateLabels();
  edDraw();
}
function edFit(){
  const d = edDur();
  if(!d) return;
  ED.pxPerSec = Math.max(18, Math.min(600, (ED.cw - 24) / d));
  ED.viewStart = 0;
  edUpdateLabels();
  edDraw();
}

function edOpenEditor(){
  if(!charts || !charts[selectedDiff] || !audioBuffer){
    toast('先导入一首歌，再来编辑谱面', true);
    return;
  }
  edStop();
  ED.notes = charts[selectedDiff].notes.map(n=>({
    time:+n.time, lane:n.lane, type:n.type || 'tap',
    duration: n.duration || 0, end: (n.end != null ? n.end : n.time + (n.duration || 0))
  })).sort((a,b)=> a.time - b.time);
  ED.undo = []; ED.sel = -1; ED.drag = null;
  ED.playhead = 0; ED.viewStart = 0;
  ED.pxPerSec = 90;
  show('editor');
  edUpdateLabels();
  edUpdateStat();
  edResize();
  /* 打开时默认横向显示约 16 秒，手机上不至于一秒占满一屏 */
  ED.pxPerSec = Math.max(36, Math.min(160, (ED.cw || 800) / 16));
  edUpdateLabels();
  if(!edRaf) edRaf = requestAnimationFrame(edLoop);
}
function edBack(){
  edStop();
  if(ED.dirty){ ED.dirty = false; }
  show('ready');
}

/* ---------- 谱面序列化 / 编解码（导出、二维码、分享） ---------- */
function edCompact(){
  const notes = ED.notes.map(n=>{
    const t = Math.max(0, Math.round(n.time * 1000) / 10);   // 10ms 单位
    const l = Math.round(n.lane);
    if(n.type === 'hold') return [t, l, 1, Math.max(1, Math.round(((n.end != null ? n.end : n.time + n.duration) - n.time) * 100))];
    if(n.type === 'flick') return [t, l, 2];
    return [t, l];
  });
  return {
    v: 2, t: fileName || '未命名', d: selectedDiff, k: laneCount,
    b: Math.round(((meta && meta.bpm) || 120) * 100) / 100,
    s: (currentBuiltinIndex >= 0 ? currentBuiltinIndex : -1),
    u: (/^https?:\/\//i.test(audioUrl) ? audioUrl : ''),
    n: notes
  };
}
function compactToChart(obj){
  const notes = (obj.n || []).map(a=>{
    const time = a[0] / 100, lane = a[1];
    if(a[2] === 1){
      const dur = Math.max(0.05, (a[3] || 50) / 100);
      return {time, lane, type:'hold', duration:dur, end: time + dur};
    }
    if(a[2] === 2) return {time, lane, type:'flick', duration:0, end:time};
    return {time, lane, type:'tap', duration:0, end:time};
  }).sort((a,b)=> a.time - b.time);
  return {notes, bpm: obj.b || 120, name: obj.t || '分享谱面'};
}
function bytesToB64url(bytes){
  let s = '';
  const CH = 0x8000;
  for(let i=0;i<bytes.length;i+=CH){
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64urlToBytes(str){
  const s = String(str).replace(/-/g,'+').replace(/_/g,'/');
  const pad = s.length % 4 ? ('==='.slice(0, 4 - (s.length % 4))) : '';
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function edPackPayload(){
  const json = JSON.stringify(edCompact());
  let bytes = new TextEncoder().encode(json);
  let compressed = false;
  if(typeof CompressionStream === 'function'){
    try{
      const cs = new CompressionStream('deflate-raw');
      const blob = await new Response(new Blob([bytes]).stream().pipeThrough(cs)).blob();
      bytes = new Uint8Array(await blob.arrayBuffer());
      compressed = true;
    }catch(e){ compressed = false; }
  }
  return (compressed ? 'd' : 'j') + bytesToB64url(bytes);
}
async function unpackChartPayload(payload){
  const p = String(payload || '');
  if(p.length < 4) throw new Error('谱面数据无效');
  const mode = p[0];
  let bytes = b64urlToBytes(p.slice(1));
  if(mode === 'd'){
    if(typeof DecompressionStream !== 'function') throw new Error('当前浏览器不支持解压分享谱面');
    const ds = new DecompressionStream('deflate-raw');
    const blob = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).blob();
    bytes = new Uint8Array(await blob.arrayBuffer());
  }else if(mode !== 'j'){
    throw new Error('谱面格式未知');
  }
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  if(!obj || obj.v !== 2 || !Array.isArray(obj.n)) throw new Error('谱面数据无效');
  return obj;
}
function edChartUrl(payload){
  const base = (location.protocol === 'file:') ? MUSIC_BASE : location.href.split('#')[0];
  return base + '#rfc=' + payload;
}
function edExport(){
  const obj = edCompact();
  const name = ((fileName || 'chart').replace(/[\\/:*?"<>|]/g,'_')) + '-' + selectedDiff + '-' + laneCount + 'K.rfchart.json';
  const blob = new Blob([JSON.stringify(obj)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>{ try{ URL.revokeObjectURL(a.href); }catch(e){} a.remove(); }, 5000);
  toast('已导出谱面文件');
}
async function edShowQr(){
  let payload;
  try{ payload = await edPackPayload(); }
  catch(e){ toast('生成谱面数据失败：' + e.message, true); return; }
  const url = edChartUrl(payload);
  const cv = $('qrCanvas');
  const size = 340;
  cv.width = size; cv.height = size;
  cv.style.width = '100%'; cv.style.maxWidth = size + 'px'; cv.style.height = 'auto';
  const g = cv.getContext('2d');
  g.clearRect(0, 0, size, size);
  $('qrTitle').textContent = '扫码即玩 · ' + (fileName || '未命名');
  const note = $('qrNote');
  let ok = false;
  if(url.length > 2900){
    note.innerHTML = '谱面数据过大（' + url.length + ' 字符），超过二维码容量。<br>请改用「导出」谱面文件分享给其他设备。';
    g.fillStyle = '#0a1018'; g.fillRect(0, 0, size, size);
  }else{
    ok = drawQRCode(g, url, 0, 0, size);
    note.innerHTML = ok
      ? ('扫一扫在手机上直接开玩<br>' + selectedDiff.toUpperCase() + ' · ' + laneCount + ' 键 · ' + ED.notes.length + ' 音符 · ' + url.length + ' 字符')
      : '二维码生成失败，请改用「导出」文件';
  }
  $('qrCopy').dataset.url = ok ? url : '';
  $('qrOverlay').style.display = 'flex';
}
async function edImportFile(file){
  if(!file) return;
  try{
    const text = await file.text();
    const obj = JSON.parse(text);
    if(!obj || obj.v !== 2 || !Array.isArray(obj.n)) throw new Error('不是有效的谱面文件');
    const c = compactToChart(obj);
    edPushUndo();
    ED.notes = c.notes;
    ED.sel = -1;
    ED.dirty = true;
    edUpdateStat();
    edFit();
    toast('已导入谱面：' + c.notes.length + ' 个音符');
  }catch(e){
    toast('导入失败：' + e.message, true);
  }
}
async function edApplyAndSave(alsoBack){
  if(!ED.notes.length){ toast('谱面是空的', true); return false; }
  const chart = {
    notes: ED.notes.map(n=>({time:+n.time, lane:n.lane, type:n.type, duration:n.duration || 0, end: edNoteEnd(n)})),
    bpm: (meta && meta.bpm) || 120,
    edited: true
  };
  if(!chartSets) chartSets = {4:null, 6:null};
  if(!chartSets[laneCount]) chartSets[laneCount] = {};
  chartSets[laneCount][selectedDiff] = chart;
  if(!chartSets[laneCount].easy) chartSets[laneCount].easy = chart;
  charts = chartSets[laneCount];
  chartOrigin = 'edited';
  chartStamp = notesSignature(chart.notes);
  await storeCustomChart(songStampBase() + '|' + selectedDiff + '|' + laneCount, chart);
  edUpdateLabels();
  edUpdateStat();
  toast('谱面已保存（' + laneCount + ' 键 · ' + selectedDiff.toUpperCase() + '）');
  if(alsoBack) edBack();
  return true;
}
async function storeCustomChart(id, chart){
  if(!libraryDB) await initLibrary();
  if(!libraryDB) return false;
  try{
    const tx = libraryDB.transaction('charts', 'readwrite');
    tx.objectStore('charts').put({
      id, stamp: songStampBase(), diff: selectedDiff, lanes: laneCount,
      notes: chart.notes, bpm: chart.bpm, date: Date.now()
    });
    await txDone(tx);
    return true;
  }catch(e){ console.warn('保存自定义谱面失败', e); return false; }
}
async function restoreCustomCharts(){
  if(!chartSets) return false;
  if(!libraryDB) await initLibrary();
  if(!libraryDB) return false;
  let recs = [];
  try{
    const tx = libraryDB.transaction('charts','readonly');
    recs = await idbReq(tx.objectStore('charts').getAll());
  }catch(e){ return false; }
  const stamp = songStampBase();
  const mine = (recs || []).filter(r=> r.stamp === stamp);
  if(!mine.length) return false;
  let changed = false;
  mine.forEach(r=>{
    if(!chartSets[r.lanes] || !chartSets[r.lanes][r.diff]) return;
    chartSets[r.lanes][r.diff] = {notes: r.notes, bpm: r.bpm, edited:true};
    changed = true;
  });
  if(changed){
    charts = chartSets[laneCount] || charts;
    chartOrigin = 'edited';
    chartStamp = notesSignature((charts && charts[selectedDiff] && charts[selectedDiff].notes) || []);
  }
  return changed;
}
function applySharedChart(obj){
  if(!obj) return;
  const diff = ['easy','normal','hard'].indexOf(obj.d) >= 0 ? obj.d : selectedDiff;
  const lanes = (obj.k === 6) ? 6 : 4;
  const c = compactToChart(obj);
  laneCount = lanes;
  LANE_KEYS = KEYMAPS[laneCount];
  savePrefs();
  if(!chartSets) chartSets = {4:null, 6:null};
  if(!chartSets[laneCount]) chartSets[laneCount] = {};
  chartSets[laneCount][diff] = c;
  selectedDiff = diff;
  charts = chartSets[laneCount];
  chartOrigin = 'shared';
  chartStamp = notesSignature(c.notes);
  toast('已载入分享谱面：' + c.notes.length + ' 音符 · ' + lanes + ' 键');
}
async function maybeLoadSharedChart(){
  const m = location.hash.match(/rfc=([A-Za-z0-9\-_]+)/);
  if(!m) return;
  let obj;
  try{ obj = await unpackChartPayload(m[1]); }
  catch(e){ toast('分享谱面解析失败：' + e.message, true); return; }
  pendingSharedChart = obj;
  if(typeof obj.s === 'number' && obj.s >= 0 && obj.s < BUILTIN_SONGS.length){
    loadBuiltinSong(obj.s);
  }else if(obj.u && /^https?:\/\//i.test(obj.u)){
    /* 谱面里带了音频直链（例如 iTunes 试听）：别的设备也能直接拉同一段音频开玩 */
    toast('已读取分享谱面，正在下载同款音频…');
    loadAudioUrl(obj.u, obj.t || '分享谱面', 'shared|' + obj.u);
  }else{
    toast('已读取分享谱面，请选择对应的音频文件', false);
  }
}


/* ===================================================================== */
function songStampBase(){
  if(currentBuiltinIndex >= 0) return 'b' + currentBuiltinIndex;
  if(currentLibraryId) return 'l' + currentLibraryId;
  return 'f' + hash32(fileKey || fileName || 'unknown').toString(36);
}
function notesSignature(notesArr){
  const n = notesArr.length;
  if(!n) return '0';
  let s = '';
  const step = Math.max(1, Math.floor(n / 40));
  for(let i=0;i<n;i+=step) s += Math.round(notesArr[i].time*100) + '.' + notesArr[i].lane + ';';
  return hash32(s + '|' + n).toString(36);
}
/* ===================================================================== */
/* ===== 三、流媒体搜索（GD 音乐台整曲 + iTunes 试听 + 音频直链） ====== */
/* ===================================================================== */
let streamItems = [];
let pendingStreamLrc = '';

/* GD 音乐台：公有接口走 JSONP（api.php 不带 CORS 头，但支持 callback 包裹）。
   两个域名互为备份，偶发 503，所以按 host × 轮次重试。 */
const GD_HOSTS = ['https://music-api.gdstudio.xyz/api.php', 'https://music.gdstudio.org/api.php'];
const GD_LABEL = { netease:'网易云', tencent:'QQ 音乐', kugou:'酷狗', kuwo:'酷我', migu:'咪咕',
                   joox:'JOOX', tidal:'TIDAL', spotify:'Spotify', qobuz:'Qobuz', deezer:'Deezer',
                   ytmusic:'YouTube Music', apple:'Apple Music', bilibili:'哔哩哔哩', itunes:'iTunes' };

const CRC32_T = (()=>{
  const t = new Int32Array(256);
  for(let n=0;n<256;n++){ let c = n; for(let k=0;k<8;k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c; }
  return t;
})();
function crc32Hex(str){
  const bytes = new TextEncoder().encode(String(str));
  let c = -1;
  for(let i=0;i<bytes.length;i++) c = CRC32_T[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return ((c ^ -1) >>> 0).toString(16).toUpperCase().padStart(8, '0');
}
const gdEnc = s => encodeURIComponent(String(s));

function gdJsonpOnce(qs, host, timeoutMs){
  return new Promise((resolve, reject)=>{
    const cb = '__gd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const sc = document.createElement('script');
    let done = false, timer = 0;
    const fin = (ok, val)=>{
      if(done) return;
      done = true;
      clearTimeout(timer);
      try{ delete window[cb]; }catch(e){}
      if(sc.parentNode) sc.parentNode.removeChild(sc);
      ok ? resolve(val) : reject(val);
    };
    window[cb] = data => fin(true, data);
    sc.onerror = ()=>{ fin(false, new Error('接口不可达')); };
    sc.src = host + '?' + qs + '&callback=' + cb;
    document.head.appendChild(sc);
    timer = setTimeout(()=> fin(false, new Error('接口超时')), timeoutMs || 12000);
  });
}
async function gdApi(qs){
  let lastErr = null;
  for(let round=0; round<2; round++){
    for(const host of GD_HOSTS){
      try{ return await gdJsonpOnce(qs, host); }
      catch(e){ lastErr = e; }
    }
  }
  throw lastErr || new Error('GD 音乐台接口不可用');
}
async function gdSearch(q, source){
  const enc = gdEnc(q);
  const data = await gdApi('types=search&count=24&source=' + gdEnc(source) + '&pages=1&name=' + enc + '&s=' + crc32Hex(enc));
  const arr = Array.isArray(data) ? data : [];
  return arr.filter(t=> t && t.id).map(t=>({
    title: t.name || '未知曲目',
    artist: Array.isArray(t.artist) ? t.artist.join(' / ') : (t.artist || ''),
    album: t.album || '',
    ms: (t.extra_data && +t.extra_data.duration > 0) ? (+t.extra_data.duration * 1000) : 0,
    genre: GD_LABEL[t.source] || t.source || '',
    art: '',
    gd: { id: String(t.url_id || t.id), source: t.source || source, picId: t.pic_id || '', lyricId: t.lyric_id || '' }
  }));
}
async function gdAudio(it){
  const id = gdEnc(it.gd.id);
  for(const br of [320, 128]){
    try{
      const r = await gdApi('types=url&id=' + id + '&source=' + gdEnc(it.gd.source) + '&br=' + br + '&s=' + crc32Hex(id));
      if(r && r.url) return String(r.url);
    }catch(e){}
  }
  throw new Error('该曲目暂无可用音频，换一首或换音源试试');
}
const LRC_CREDIT = /^(作词|作曲|编曲|制作人|混音|母带|监制|出品|录音|吉他|贝斯|钢琴|和声|弦乐|统筹|发行|策划|词|曲)\s*[:：]/;
async function gdLyric(it){
  if(!it.gd.lyricId) return '';
  const id = gdEnc(it.gd.lyricId);
  try{
    const r = await gdApi('types=lyric&id=' + id + '&source=' + gdEnc(it.gd.source) + '&s=' + crc32Hex(id));
    const raw = String((r && r.lyric) || '');
    if(!raw) return '';
    return raw.split('\n').filter(line=>{
      const text = line.replace(/^(\[[^\]]*\])+/, '').trim();
      return text && !LRC_CREDIT.test(text);
    }).join('\n');
  }catch(e){ return ''; }
}
async function fillStreamArt(){
  const jobs = streamItems.map((it, i)=>({ it, i })).filter(x=> x.it.gd && x.it.gd.picId && !x.it.art).slice(0, 12);
  let cursor = 0;
  const worker = async ()=>{
    while(cursor < jobs.length){
      const job = jobs[cursor++];
      const id = gdEnc(job.it.gd.picId);
      try{
        const r = await gdApi('types=pic&id=' + id + '&source=' + gdEnc(job.it.gd.source) + '&size=300&s=' + crc32Hex(id));
        if(r && r.url){
          job.it.art = String(r.url);
          const row = document.querySelector('.st-item[data-idx="' + job.i + '"]');
          const img = row ? row.querySelector('.stream-art') : null;
          if(img) img.src = job.it.art;
        }
      }catch(e){ /* 封面是可选装饰，失败就留占位 */ }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

async function itunesSearch(q, country){
  const url = 'https://itunes.apple.com/search?media=music&entity=song&limit=24&country=' +
    encodeURIComponent(country || 'cn') + '&term=' + encodeURIComponent(q);
  const res = await fetch(url, {mode:'cors'});
  if(!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  return (data.results || []).map(r=>({
    title: r.trackName || '未知曲目',
    artist: r.artistName || '',
    album: r.collectionName || '',
    art: String(r.artworkUrl100 || '').replace('100x100', '200x200'),
    preview: r.previewUrl || '',
    ms: r.trackTimeMillis || 0,
    genre: r.primaryGenreName || ''
  })).filter(x=> !!x.preview);
}
function streamEmptyNote(){
  return '<div class="ed-tip">没有搜到曲目：换个关键词或音源再试，也可以直接用上面的音频直链。</div>';
}
/* ---------- 搜索历史 ---------- */
const STREAM_HISTORY_KEY = 'rhythmforge_stream_history';
function loadStreamHistory(){
  try{
    const raw = JSON.parse(localStorage.getItem(STREAM_HISTORY_KEY) || '[]');
    streamHistory = Array.isArray(raw) ? raw.filter(x=>typeof x === 'string').slice(0, 10) : [];
  }catch(e){ streamHistory = []; }
  renderStreamHistory();
}
function pushStreamHistory(q){
  const v = String(q || '').trim();
  if(!v) return;
  streamHistory = [v].concat(streamHistory.filter(x=>x !== v)).slice(0, 10);
  try{ localStorage.setItem(STREAM_HISTORY_KEY, JSON.stringify(streamHistory)); }catch(e){}
  renderStreamHistory();
}
function renderStreamHistory(){
  const box = $('stHistory');
  if(!box) return;
  box.innerHTML = '';
  if(!streamHistory.length) return;
  const lab = document.createElement('span');
  lab.className = 'st-meta';
  lab.style.fontSize = '11px';
  lab.textContent = '最近搜索';
  box.appendChild(lab);
  streamHistory.slice(0, 6).forEach(q=>{
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = q;
    chip.addEventListener('click', ()=>{
      $('stQuery').value = q;
      doStreamSearch();
    });
    box.appendChild(chip);
  });
}
/* ---------- 状态 / 骨架屏 ---------- */
function setStreamStatus(text, busy){
  const el = $('stStatus');
  if(!el) return;
  el.classList.toggle('busy', !!busy);
  el.textContent = text || '';
}
function streamSkeletons(){
  const list = $('stResults');
  if(!list) return;
  list.innerHTML = '';
  for(let i=0;i<4;i++){
    const d = document.createElement('div');
    d.className = 'st-skeleton';
    list.appendChild(d);
  }
}
function renderStreamResults(){
  const list = $('stResults');
  if(!list) return;
  if(!streamItems.length){ list.innerHTML = streamEmptyNote(); return; }
  const narrow = Math.min(window.innerWidth || 999, document.documentElement.clientWidth || 999) < 560;
  const isItunes = streamItems.every(x=> x.preview && !x.gd);
  list.innerHTML = '<div class="ed-tip">共 ' + streamItems.length + ' 首 · ' +
    (isItunes ? 'iTunes 只能取 30 秒试听片段' : '取整首歌后自动生成谱面（含歌词）') + '</div>';
  streamItems.forEach((it, i)=>{
    const meta = [it.artist, it.album, it.ms ? Math.round(it.ms/1000) + 's' : '', it.genre]
      .filter(Boolean).map(escapeHtml).join(' · ');
    const el = document.createElement('div');
    el.className = 'st-item';
    el.dataset.idx = i;
    el.innerHTML =
      '<div class="stream-artwrap">' +
        '<img class="stream-art" alt="" loading="lazy" src="' + (it.art ? escapeHtml(it.art) : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7') + '">' +
      '</div>' +
      '<div class="stream-meta">' +
        '<div class="st-title">' + escapeHtml(it.title) + '</div>' +
        '<div class="st-meta">' + meta + '</div>' +
        '<div class="st-err" style="display:none"></div>' +
      '</div>' +
      '<div class="st-acts">' +
        '<button class="button small primary" type="button" data-act="play">' + (narrow ? '游玩' : '导入并游玩') + '</button>' +
        '<button class="button small ghost" type="button" data-act="save">' + (narrow ? '入库' : '导入我的库') + '</button>' +
        '<button class="button small ghost" type="button" data-act="retry" style="display:none">↻ 重试</button>' +
      '</div>';
    list.appendChild(el);
  });
}
async function doStreamSearch(){
  const q = ($('stQuery') && $('stQuery').value || '').trim();
  if(!q){ toast('输入歌名或歌手', true); return; }
  const provider = ($('stSource') && $('stSource').value) || 'netease';
  pushStreamHistory(q);
  streamItems = [];
  streamSkeletons();
  setStreamStatus('正在「' + (GD_LABEL[provider] || provider) + '」里搜索「' + q + '」…', true);
  const t0 = Date.now();
  try{
    let got = [];
    if(provider === 'itunes'){
      const sel = $('stCountry');
      const first = (sel.value || 'TW').toUpperCase();
      const chain = [first, 'TW', 'US', 'JP', 'HK', 'CN'].filter((v, i, a)=> a.indexOf(v) === i);
      for(const c of chain){
        setStreamStatus('正在 iTunes（' + c + ' 区）里搜索「' + q + '」…', true);
        got = await itunesSearch(q, c);
        if(got.length){
          if(c !== first){
            sel.value = c;
            toast('该地区没有试听，已自动切到「' + ((sel.options[sel.selectedIndex] || {}).text || c) + '」');
          }
          break;
        }
      }
    }else{
      let lastErr = null;
      for(let attempt=0; attempt<2 && !got.length; attempt++){
        if(attempt) setStreamStatus('「' + (GD_LABEL[provider] || provider) + '」没响应，正在重试…', true);
        try{ got = await gdSearch(q, provider); }catch(err){ lastErr = err; }
      }
      if(!got.length && provider !== 'netease'){
        setStreamStatus('换成网易云再试一次…', true);
        try{
          got = await gdSearch(q, 'netease');
          if(got.length && $('stSource')) $('stSource').value = 'netease';
          if(got.length) toast('「' + (GD_LABEL[provider] || provider) + '」这个音源暂时取不到，已自动换成网易云');
        }catch(err){ lastErr = lastErr || err; }
      }
      if(!got.length && lastErr) throw lastErr;
    }
    streamItems = got;
    renderStreamResults();
    if(got.length && got[0].gd) fillStreamArt();
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    setStreamStatus(got.length ? ('找到 ' + got.length + ' 首 · 用时 ' + secs + 's') : '没有搜到结果', false);
  }catch(e){
    streamItems = [];
    const list = $('stResults');
    if(list) list.innerHTML = '';
    setStreamStatus('搜索失败：' + (e.message || e), false);
    streamRetry = ()=> doStreamSearch();
    const box = document.createElement('div');
    box.className = 'empty-box';
    box.innerHTML = '<div class="empty-ico">📡</div><p>GD 音乐台偶尔会限流（503），稍等几秒重试，或换个音源</p>' +
      '<div class="empty-acts"><button class="primary" type="button" data-act="retry">↻ 重试搜索</button>' +
      '<button class="ghost" type="button" data-act="nostream">换个音源</button></div>';
    box.addEventListener('click', ev=>{
      const b = ev.target.closest('[data-act]');
      if(!b) return;
      if(b.dataset.act === 'retry') doStreamSearch();
      else if($('stSource')){ $('stSource').focus(); toast('在顶部下拉里换个音源再搜'); }
    });
    if(list) list.appendChild(box);
  }
}
/* 载入音频（可来自 GD / iTunes / 直链），成功后按 saveInfo 决定是否进库 */
async function loadAudioUrl(url, title, key, opts){
  opts = opts || {};
  if(!url){ toast('音频地址是空的', true); return false; }
  ensureAudioCtx();
  lyrics = []; lyricIndex = -1; lastCurText = '';
  lrcRaw = ''; currentLibraryId = null; charts = null; meta = null;
  chartSets = null; currentBuiltinIndex = -1; pendingChallenge = null;
  coverImage = null;
  if(pendingStreamLrc){
    lrcRaw = pendingStreamLrc;
    lyrics = parseLRC(lrcRaw);
    lyricIndex = -1; lastCurText = '';
    if($('lrcStatus')) $('lrcStatus').textContent = lyrics.length ? ('歌词已加载：' + lyrics.length + ' 行') : '未上传歌词';
    pendingStreamLrc = '';
  }
  audioUrl = /^https?:/i.test(url || '') ? url : '';
  curGdSource = (opts.gd && opts.gd.source) || '';
  curGdId = (opts.gd && opts.gd.id) || '';
  show('analyze');
  $('analyzeText').textContent = '下载音频…';
  $('analyzeBar').style.width = '4%';
  const res = await fetch(url, {mode:'cors'});
  if(!res.ok) throw new Error('下载失败 HTTP ' + res.status);
  const ab = await res.arrayBuffer();
  $('analyzeText').textContent = '解码音频…';
  $('analyzeBar').style.width = '6%';
  const buf = await audioCtx.decodeAudioData(ab.slice(0));
  if(!buf || !buf.duration) throw new Error('无法解码该音频');
  if(buf.duration < 5) throw new Error('音频过短（至少 5 秒）');
  let saveInfo = null;
  if(opts.save){
    const fname = (title || '流媒体音频').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60) + '.mp3';
    let file = null;
    try{ file = new File([ab], fname, {type:'audio/mpeg'}); }catch(e){ file = new Blob([ab], {type:'audio/mpeg'}); file.name = fname; }
    saveInfo = { file, title: title || '流媒体音频', artist: opts.artist || '流媒体', key: key || url,
      source: 'stream', audioUrl: url, lrc: lrcRaw,
      gdSource: curGdSource, gdId: curGdId };
  }
  startAnalysis(buf, title || '流媒体音频', key || url, saveInfo);
  return true;
}
async function streamLoad(idx, act){
  const it = streamItems[idx];
  if(!it) return;
  const row = document.querySelector('.st-item[data-idx="' + idx + '"]');
  const btns = row ? row.querySelectorAll('[data-act]') : [];
  const errEl = row ? row.querySelector('.st-err') : null;
  const setBtns = (txt, disabled)=>{
    btns.forEach(b=>{
      if(b.dataset.act === 'retry'){ return; }
      b.disabled = disabled;
      b.dataset.label = b.dataset.label || b.textContent;
      b.textContent = disabled ? txt : b.dataset.label;
    });
  };
  if(errEl){ errEl.style.display = 'none'; errEl.textContent = ''; }
  if(row) row.classList.add('loading');
  setStreamStatus('正在准备《' + it.title + '》…', true);
  try{
    let url = it.preview;
    let key = 'itunes|' + it.title + '|' + it.artist;
    let lrc = '';
    if(it.gd){
      setBtns('取音源…', true);
      url = await gdAudio(it);
      key = 'gd|' + it.gd.source + '|' + it.gd.id;
      setBtns('取歌词…', true);
      try{ lrc = await gdLyric(it); }catch(e){ lrc = ''; }
      if(!lrc){
        /* 歌词失败不影响主流程，但给用户一次静默重试的机会 */
        try{ lrc = await gdLyric(it); }catch(e){ lrc = ''; }
      }
    }
    if(!url) throw new Error('没有拿到音频地址');
    pendingStreamLrc = lrc;
    setBtns('下载中…', true);
    setStreamStatus('正在下载并分析《' + it.title + '》…', true);
    await loadAudioUrl(url, it.title + (it.artist ? ' - ' + it.artist : ''), key,
      { save: true, artist: it.artist, gd: it.gd || null });
    if(act === 'save'){
      // 导入并留在我的库：返回时能看到新条目
      navStack = ['import', 'library'];
      toast('已导入「我的库」，随时可以再玩');
    }
    if(!lrc && it.gd) toast('歌词这次没取到，可稍后在准备页上传 LRC', true);
  }catch(e){
    pendingStreamLrc = '';
    const msg = (e && e.message) || String(e);
    if(errEl){ errEl.style.display = ''; errEl.textContent = '导入失败：' + msg; }
    if(row){
      const retry = row.querySelector('[data-act="retry"]');
      if(retry){
        retry.style.display = '';
        retry.onclick = ()=> streamLoad(idx, act);
      }
    }
    setStreamStatus('导入失败：' + msg, false);
  }finally{
    if(row) row.classList.remove('loading');
    setBtns('', false);
  }
}

/* ===================================================================== */
/* ========================= 四、新增 UI 事件绑定 ======================= */
/* ===================================================================== */
function bindNewUI(){
  /* --- 首页大按钮 --- */
  if($('btnHomeStream')) $('btnHomeStream').addEventListener('click', ()=>{
    goPage('stream');
    renderStreamHistory();
    setTimeout(()=>{ const q = $('stQuery'); if(q) q.focus(); }, 60);
  });
  if($('btnHomeLibrary')) $('btnHomeLibrary').addEventListener('click', ()=>{
    goPage('library');
    if(libraryReady) renderLibrarySongs();
    else initLibrary().then(()=> renderLibrarySongs());
  });
  /* --- 我的库 --- */
  if($('btnLibBack')) $('btnLibBack').addEventListener('click', pageBack);
  if($('btnLibImport')) $('btnLibImport').addEventListener('click', ()=> $('fileInput').click());
  if($('btnLibImport2')) $('btnLibImport2').addEventListener('click', ()=> $('fileInput').click());
  if($('btnLibToStream')) $('btnLibToStream').addEventListener('click', ()=>{ goPage('stream'); renderStreamHistory(); });
  if($('btnLibBuiltin')) $('btnLibBuiltin').addEventListener('click', ()=> goPage('builtin'));
  if($('libSearch')){
    $('libSearch').addEventListener('input', e=>{
      searchQuery = (e.target.value || '').trim().toLowerCase();
      renderLibrarySongs();
    });
  }
  document.querySelectorAll('[data-lib-band]').forEach(b=>{
    b.addEventListener('click', ()=>{
      libFilterBand = b.dataset.libBand || 'all';
      document.querySelectorAll('[data-lib-band]').forEach(x=> x.classList.toggle('on', x === b));
      renderLibrarySongs();
    });
  });
  if($('libSort')){
    $('libSort').addEventListener('change', e=>{
      libSortMode = e.target.value || 'recent';
      renderLibrarySongs();
    });
  }

  /* --- 流媒体搜索页 --- */
  if($('btnStreamBack')) $('btnStreamBack').addEventListener('click', pageBack);
  if($('stGo')) $('stGo').addEventListener('click', doStreamSearch);
  if($('stSource')){
    const syncSource = ()=>{
      const sel = $('stCountry');
      if(sel) sel.style.display = ($('stSource').value === 'itunes') ? '' : 'none';
    };
    $('stSource').addEventListener('change', syncSource);
    syncSource();
  }
  if($('stQuery')) $('stQuery').addEventListener('keydown', e=>{ if(e.key === 'Enter'){ e.preventDefault(); doStreamSearch(); } });
  if($('stResults')) $('stResults').addEventListener('click', e=>{
    const btn = e.target.closest('[data-act]');
    if(!btn) return;
    const row = btn.closest('.st-item');
    if(!row) return;
    if(btn.dataset.act === 'retry') return;   // 由 streamLoad 内部绑定
    streamLoad(+row.dataset.idx, btn.dataset.act);
  });
  if($('stUrlGo')) $('stUrlGo').addEventListener('click', ()=>{
    const u = ($('stUrl').value || '').trim();
    if(!/^https?:\/\//i.test(u)){ toast('请填写 http(s) 音频直链', true); return; }
    const name = decodeURIComponent((u.split('/').pop() || '').split('?')[0]) || '音频直链';
    loadAudioUrl(u, name, u, {save:false}).catch(err=>{
      toast('载入直链失败：' + (err.message || err), true);
      show('stream');
    });
  });

  /* --- 轨道数 / 视角 --- */
  document.querySelectorAll('[data-lanes]').forEach(b=>{
    b.addEventListener('click', ()=>{ if(applyLaneCount(+b.dataset.lanes)) { updateDiffUI(); syncLaneUI(); } });
  });
  document.querySelectorAll('[data-view]').forEach(b=>{
    b.addEventListener('click', ()=>{ applyViewMode(b.dataset.view); });
  });

  /* --- 编辑器 --- */
  if($('btnEditor')) $('btnEditor').addEventListener('click', edOpenEditor);
  if($('btnEditorBack')) $('btnEditorBack').addEventListener('click', edBack);
  if($('btnEditorHelp')) $('btnEditorHelp').addEventListener('click', ()=>{
    toast('点击空白处加音符 · 拖动音符改位置 · 拖长条尾部改长度 · 右键或橡皮工具删除 · 滚轮横向滚动 · Shift+滚轮缩放');
  });
  document.querySelectorAll('[data-tool]').forEach(b=>{
    b.addEventListener('click', ()=>{ ED.tool = b.dataset.tool; edUpdateStat(); edUpdateLabels(); });
  });
  document.querySelectorAll('[data-snap]').forEach(b=>{
    b.addEventListener('click', ()=>{ ED.snap = +b.dataset.snap; edUpdateLabels(); edDraw(); });
  });
  if($('edPlay')) $('edPlay').addEventListener('click', edTogglePlay);
  if($('edUndo')) $('edUndo').addEventListener('click', edUndoApply);
  if($('edClear')) $('edClear').addEventListener('click', ()=>{
    if(!ED.notes.length) return;
    if(!confirm('清空当前谱面的全部 ' + ED.notes.length + ' 个音符？')) return;
    edPushUndo();
    ED.notes = [];
    ED.sel = -1;
    edUpdateStat();
    edDraw();
  });
  if($('edSave')) $('edSave').addEventListener('click', ()=> edApplyAndSave(true));
  if($('edExport')) $('edExport').addEventListener('click', edExport);
  if($('edQr')) $('edQr').addEventListener('click', edShowQr);
  if($('edZoomIn')) $('edZoomIn').addEventListener('click', ()=> edZoom(1.25));
  if($('edZoomOut')) $('edZoomOut').addEventListener('click', ()=> edZoom(0.8));
  if($('edFit')) $('edFit').addEventListener('click', edFit);
  if($('edImport')) $('edImport').addEventListener('click', ()=> $('edImportInput').click());
  if($('edImportInput')) $('edImportInput').addEventListener('change', e=>{
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if(f) edImportFile(f);
  });
  const cv = $('edCanvas');
  if(cv){
    cv.addEventListener('pointerdown', e=>{ try{ cv.setPointerCapture(e.pointerId); }catch(_){} edPointerDown(e); });
    cv.addEventListener('pointermove', edPointerMove);
    cv.addEventListener('pointerup', edPointerUp);
    cv.addEventListener('pointercancel', edPointerUp);
    cv.addEventListener('pointerleave', ()=>{ ED.hoverLane = -1; ED.hoverX = -1; ED.hoverY = -1; if(!ED.drag) edDraw(); });
    cv.addEventListener('contextmenu', e=> e.preventDefault());
    cv.addEventListener('wheel', edWheel, {passive:false});
  }
  if($('qrClose')) $('qrClose').addEventListener('click', ()=>{ $('qrOverlay').style.display = 'none'; });
  if($('qrOverlay')) $('qrOverlay').addEventListener('click', e=>{ if(e.target === $('qrOverlay')) $('qrOverlay').style.display = 'none'; });
  if($('qrCopy')) $('qrCopy').addEventListener('click', async ()=>{
    const url = $('qrCopy').dataset.url || '';
    if(!url){ toast('没有可复制的链接', true); return; }
    try{
      if(navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(url);
      else throw new Error('no clipboard');
      toast('链接已复制');
    }catch(e){
      try{ window.prompt('复制下面的链接', url); }catch(_){}
    }
  });

  /* --- 编辑器快捷键（捕获阶段，避免和游戏按键冲突） --- */
  window.addEventListener('keydown', e=>{
    if(!edOpen()) return;
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if(tag === 'input' || tag === 'textarea') return;
    if(e.key === ' '){ e.preventDefault(); e.stopPropagation(); edTogglePlay(); }
    else if(e.key === 'Delete' || e.key === 'Backspace'){
      if(ED.sel >= 0){ e.preventDefault(); e.stopPropagation(); edDeleteAt(ED.sel); }
    }else if((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')){
      e.preventDefault(); e.stopPropagation(); edUndoApply();
    }else if(e.key === 'Escape'){
      e.stopPropagation(); edBack();
    }
  }, true);

  window.addEventListener('resize', ()=>{ if(edOpen()) edResize(); });
}


/* ---------- 版本号：一处定义，多处展示 ---------- */
function applyVersionBadges(){
  const map = { appVersion: RF_VERSION, footerVersion: RF_VERSION, aboutVersion: RF_VERSION, aboutVersionInline: RF_VERSION, aboutBuild: RF_BUILD, editorVersion: RF_VERSION };
  Object.keys(map).forEach(id=>{
    const el = document.getElementById(id);
    if(el) el.textContent = map[id];
  });
  document.title = 'Rhythm Forge ' + RF_VERSION + ' · 自动谱面音游';
  window.RF_VERSION = RF_VERSION;
}

loadOffset();
syncOffsetUI();
loadPrefs();
applyTheme(uiTheme);
syncAudioUI();
applySpeed();
syncHaptic();
syncShowAcc();
renderBuiltinSongs();
loadStreamHistory();
initLibrary();
startHero();
bindNewUI();
applyVersionBadges();
maybeLoadSharedChallenge();
maybeLoadSharedChart();

// 阻止 iOS 双击缩放
document.addEventListener('dblclick', e=>{ e.preventDefault(); });
