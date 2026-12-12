(() => {
'use strict';
if (window.__plixoMusicLoaded) return;
window.__plixoMusicLoaded = true;
const script = document.currentScript || Array.from(document.scripts).reverse().find(s => /plixo-music\.js/.test(s.src));
const gameId = script && script.dataset.gameId || '';
const isHome = !!(script && script.dataset.page === 'home');
const KEY = 'plixo_music_settings_v1';
const CFG = {apiKey:'AIzaSyA9wKFVXmT6kUpuaBgwlPilF86LaKKDYFU',authDomain:'money-digger-9b05e.firebaseapp.com',databaseURL:'https://money-digger-9b05e-default-rtdb.europe-west1.firebasedatabase.app'};
const SONGS = {'creative-fire':{title:'Creative Fire',src:'creative-fire.mp3'},'fallen-tech':{title:'Fallen Tech',src:'fallen-tech.mp3'},'calm-story':{title:'Calm Story',src:'calm_story.mp3'}};
const GAMES = [['home','Homepage'],['skins','Skins'],['leaderboard','Leaderboards'],['dvd_plus','DVD+'],['dino_world','Dino World'],['mini_browser_platformer','Mini Browser Platformer'],['mini_spikes_platformer','Mini Spikes Platformer'],['one_square','One Square'],['dodging_arena','Dodging Arena'],['dodging_arena_3d','Dodging Arena 3D'],['bug_escape','Bug Escape'],['mini_apocalypse','Mini Apocalypse'],['money_digger','Money Digger'],['lucky_guy','Lucky Guy'],['time_ticker','Time Ticker'],['the_end','THE END']];
const TXT = {
en:{nav:'♪ MUSIC',title:'MUSIC SETTINGS',desc:'Choose which songs are in your music rotation. Turn music on or off separately inside each game.',song:'Your music library',songHelp:'Select one or more songs. One song repeats; multiple songs play one after another.',songEnabled:'Included in your playlist',saved:'Your song choices save automatically',cloud:'Synced to your Plixo account',local:'Saved on this device until you sign in',off:'Music: OFF',tap:'Tap to start music',playing:'Now playing'},
nl:{nav:'♪ MUZIEK',title:'MUZIEKINSTELLINGEN',desc:'Kies welke nummers in je muzieklijst staan. Zet muziek afzonderlijk aan of uit in elke game.',song:'Jouw muziekbibliotheek',songHelp:'Selecteer één of meer nummers. Eén nummer wordt herhaald; meerdere nummers spelen na elkaar.',songEnabled:'Toegevoegd aan je afspeellijst',saved:'Je nummerkeuze wordt automatisch opgeslagen',cloud:'Gesynchroniseerd met je Plixo-account',local:'Op dit apparaat opgeslagen tot je inlogt',off:'Muziek: UIT',tap:'Tik om muziek te starten',playing:'Speelt nu'},
fr:{nav:'♪ MUSIQUE',title:'PARAMÈTRES MUSIQUE',desc:'Choisissez les morceaux de votre liste. Activez ou désactivez la musique séparément dans chaque jeu.',song:'Votre bibliothèque musicale',songHelp:'Sélectionnez un ou plusieurs morceaux. Un seul morceau se répète ; plusieurs sont lus à la suite.',songEnabled:'Inclus dans votre liste',saved:'Vos choix sont enregistrés automatiquement',cloud:'Synchronisé avec votre compte Plixo',local:'Enregistré sur cet appareil jusqu’à votre connexion',off:'Musique : OFF',tap:'Touchez pour démarrer la musique',playing:'Lecture en cours'}
};
const tr = k => (TXT[localStorage.getItem('app_lang') || 'en'] || TXT.en)[k] || TXT.en[k] || k;
const defaults = () => ({songs:['creative-fire'],games:[]});
const normalize = v => {
 const legacySong = v && SONGS[v.song] ? v.song : 'creative-fire';
 const isNewSettings = Array.isArray(v && v.songs);
 const songs = isNewSettings ? v.songs.filter(id => SONGS[id]) : [legacySong];
 const canKeepGameChoices = isNewSettings || (v && v.enabled === true);
 const games = canKeepGameChoices && Array.isArray(v && v.games) ? v.games : [];
 return {songs:Array.from(new Set(songs)),games:Array.from(new Set(games.filter(x => GAMES.some(g => g[0] === x))))};
};
let settings = defaults(), db = null, accountCode = null, cloudReady = false, audio = null, playlistIndex = 0, localRevision = 0;
try { settings = normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch(e) {}
function code() {
 const values = ['pg_account_code','pg_player_id','plixo_sync_code'].map(k => String(localStorage.getItem(k) || '').trim().toUpperCase());
 return values.find(v => /^(?:[A-HJ-NP-Z2-9]{20}|[0-9]{20})$/.test(v)) || null;
}
function firebaseReady() {
 if (window.firebase && firebase.database) {
  if (!firebase.apps.length) firebase.initializeApp(CFG);
  db = firebase.database(); return Promise.resolve(db);
 }
 return new Promise(resolve => {
  const load = src => new Promise((ok,fail) => { const s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=fail; document.head.appendChild(s); });
  load('https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js').then(() => load('https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js')).then(() => {
   if (!firebase.apps.length) firebase.initializeApp(CFG); db=firebase.database(); resolve(db);
  }).catch(() => resolve(null));
 });
}
function localSave() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch(e) {} }
function status() {
 const el=document.getElementById('plixo-music-status');
 if (el) el.textContent = code() && cloudReady ? tr('cloud') : tr('local');
}
async function sync() {
 const c=code(); if (!c || (!isHome && !playlist().length) || (c===accountCode && cloudReady)) return;
 const revisionAtStart=localRevision;
 accountCode=c; const d=await firebaseReady(); if (!d || accountCode!==c) return;
 try {
  const ref=d.ref('plixo_users/'+c+'/music_settings'); const snap=await ref.once('value');
  if (revisionAtStart!==localRevision) { await ref.set(settings); }
  else if (snap.exists()) { settings=normalize(snap.val()); localSave(); refresh(); }
  else await ref.set(settings);
  cloudReady=true; status();
 } catch(e) { console.warn('[Plixo music] Cloud sync unavailable',e); status(); }
}
function playlist() { return settings.songs.filter(id => SONGS[id]); }
function currentSong() { const ids=playlist(); return SONGS[ids[playlistIndex % Math.max(ids.length,1)]] || null; }
function audioEl() {
 if (!audio) { audio=document.createElement('audio'); audio.id='plixo-music-audio'; audio.loop=false; audio.preload='auto'; audio.volume=.35; document.body.appendChild(audio);
  audio.addEventListener('ended',() => { const ids=playlist(); if (!ids.length || !here()) return; playlistIndex=(playlistIndex+1)%ids.length; playback(true); });
 }
 return audio;
}
function currentGameId() { return isHome ? 'home' : gameId; }
function here() { return settings.games.includes(currentGameId()); }
async function playback(advance=false) {
 const ids=playlist();
 if (!ids.length || !here()) { if (audio) audio.pause(); playerRefresh(); return; }
 const a=audioEl();
 if (playlistIndex>=ids.length) playlistIndex=0;
 const song=currentSong(); if (!song) { a.pause(); playerRefresh(); return; }
 const sourceChanged=!a.src.endsWith(song.src);
 if (sourceChanged) { a.pause(); a.src=song.src; a.load(); }
 if (advance || a.paused || sourceChanged) { try { await a.play(); } catch(e) { playerRefresh(true); return; } }
 playerRefresh();
}
function save(skipPlayback=false) {
 localRevision++;
 settings=normalize(settings); localSave(); refresh();
 clearTimeout(save.timer);
 save.timer=setTimeout(async () => {
  const c=code(); if (!c) { status(); return; }
  const d=await firebaseReady(); if (!d) { status(); return; }
  try { await d.ref('plixo_users/'+c+'/music_settings').set(settings); accountCode=c; cloudReady=true; }
  catch(e) { console.warn('[Plixo music] Save failed',e); }
  status();
 },200);
 if (!skipPlayback) playback();
}
function playerRefresh(blocked) {
 const b=document.getElementById('plixo-music-toggle'), s=document.getElementById('plixo-music-player-status');
 if (!b || !s) return;
 const hasSongs=playlist().length>0, enabled=here() && hasSongs, active=audio && !audio.paused;
 const wrap=document.getElementById('plixo-music-player');
 if (wrap) wrap.style.display=hasSongs?'flex':'none';
 b.textContent=active?'Ⅱ':'▶';
 b.setAttribute('aria-label',active?'Turn music off for this game':'Turn music on for this game');
 b.setAttribute('aria-pressed',active?'true':'false');
 b.style.opacity='1'; b.disabled=!hasSongs;
 b.style.background=enabled?'#00e676':'#252536';
 b.style.color=enabled?'#07130c':'#f0f0ff';
 b.style.border=enabled?'2px solid #00ff88':'2px solid #55556b';
 b.style.boxShadow=enabled?'0 0 12px #00e67666':'none';
 b.style.borderRadius='8px';
 b.style.transition='background .15s ease,border-color .15s ease,box-shadow .15s ease';
 b.title=enabled?'Music enabled for this page':'Music disabled for this page';
 s.textContent=blocked ? tr('tap') : active ? tr('playing')+': '+(currentSong()?.title || '') : enabled ? tr('tap') : tr('off');
}
function player() {
 if (document.getElementById('plixo-music-player')) return;
 const wrap=document.createElement('div'); wrap.id='plixo-music-player';
 const mobileDigger=gameId==='money_digger' && !!document.getElementById('game-wrap');
 const desktopDigger=gameId==='money_digger' && !mobileDigger;
 if (mobileDigger) {
  wrap.style.cssText='position:absolute;left:14px;right:auto;top:auto;bottom:105px;z-index:99999;display:flex;align-items:center;gap:9px;padding:8px 10px;background:rgba(10,10,15,.94);border:1px solid #2a2a42;color:#e8e8ff;font:12px Inconsolata,monospace;box-shadow:0 4px 18px #0008;max-width:calc(100% - 28px)';
 } else if (desktopDigger) {
  wrap.style.cssText='position:fixed;left:20px;right:auto;top:auto;bottom:72px;z-index:99999;display:flex;align-items:center;gap:9px;padding:9px 12px;background:rgba(10,10,15,.94);border:1px solid #2a2a42;color:#e8e8ff;font:13px Inconsolata,monospace;box-shadow:0 4px 18px #0008;max-width:calc(100vw - 28px)';
 } else {
  wrap.style.cssText='position:fixed;left:14px;bottom:80px;z-index:99999;display:flex;align-items:center;gap:9px;padding:9px 12px;background:rgba(10,10,15,.94);border:1px solid #2a2a42;color:#e8e8ff;font:13px Inconsolata,monospace;box-shadow:0 4px 18px #0008;max-width:calc(100vw - 28px)';
 }
 const b=document.createElement('button'); b.id='plixo-music-toggle'; b.textContent='▶'; b.style.cssText='background:#252536;color:#f0f0ff;border:2px solid #55556b;border-radius:8px;padding:7px 10px;font-weight:bold;cursor:pointer;min-width:42px;transition:background .15s ease,border-color .15s ease,box-shadow .15s ease';
 const s=document.createElement('span'); s.id='plixo-music-player-status'; wrap.append(b,s); const gameWrap=mobileDigger && document.getElementById('game-wrap'); (gameWrap || document.body).appendChild(wrap);
 let toggleBusy=false;
 b.addEventListener('click',async () => {
  if (toggleBusy || !playlist().length) return;
  toggleBusy=true; b.disabled=true;
  const id=currentGameId();
  try {
   if (here()) {
    settings.games=settings.games.filter(x=>x!==id);
    save(true);
    if (audio) audio.pause();
    playerRefresh();
   } else {
    settings.games=settings.games.concat(id);
    save(true);
    await playback(true);
   }
  } catch(e) { playerRefresh(true); }
  finally { toggleBusy=false; playerRefresh(); }
 });
 playerRefresh();
}
function homePage() {
 const nav=document.getElementById('nav-leaderboard');
 if (nav && !document.getElementById('plixo-music-nav')) {
  const b=document.createElement('button'); b.id='plixo-music-nav'; b.className='nav-btn'; b.textContent=tr('nav');
  b.addEventListener('click',() => { if (typeof window.showPage==='function') window.showPage('music',b); else {
   document.querySelectorAll('.page').forEach(p=>{p.classList.remove('active');p.style.display='none';});
   const pg=document.getElementById('page-music'); if(pg){pg.classList.add('active');pg.style.display='block';}
   document.querySelectorAll('.nav-btn').forEach(x=>x.classList.remove('active')); b.classList.add('active');
  } refresh(); });
  nav.parentElement.insertBefore(b,nav);
  if (typeof window.renderMenuSlotTrees === 'function') window.renderMenuSlotTrees();
 }
 if (!document.getElementById('page-music')) {
  const p=document.createElement('section'); p.id='page-music'; p.className='page'; p.style.display='none';
  p.innerHTML='<div class="info-wrap" style="max-width:760px"><h2 id="plixo-music-title"></h2><div class="info-block" style="border-left-color:var(--accent-green)"><p id="plixo-music-desc"></p><div class="form-group" style="margin-top:22px"><label id="plixo-music-song-label"></label><p id="plixo-music-song-help" style="font-size:.82rem;color:var(--text-muted);margin:8px 0 14px"></p><div id="plixo-music-songs" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px"></div></div><p id="plixo-music-saved" style="font-size:.78rem;color:var(--text-muted);margin-top:14px"></p><p id="plixo-music-status" style="font-size:.78rem;color:var(--accent-green);margin-top:6px"></p></div></div>';
  const info=document.getElementById('page-info'); if(info&&info.parentElement) info.parentElement.insertBefore(p,info.nextSibling); else document.body.appendChild(p);
 }
 refresh();
}
function refresh() {
 if (!isHome) { playerRefresh(); return; }
 const p=document.getElementById('page-music'); if(!p) return;
 const nav=document.getElementById('plixo-music-nav'); if(nav) nav.textContent=tr('nav');
 p.querySelector('#plixo-music-title').textContent=tr('title');
 p.querySelector('#plixo-music-desc').textContent=tr('desc');
 p.querySelector('#plixo-music-song-label').textContent=tr('song');
 p.querySelector('#plixo-music-song-help').textContent=tr('songHelp');
 p.querySelector('#plixo-music-saved').textContent=tr('saved');
 const list=p.querySelector('#plixo-music-songs'); list.innerHTML='';
 Object.entries(SONGS).forEach(([id,song])=>{
  const selected=settings.songs.includes(id);
  const label=document.createElement('div'); label.style.cssText='display:flex;align-items:center;gap:12px;background:'+(selected?'rgba(0,230,118,.22)':'var(--surface)')+';border:2px solid '+(selected?'#00e676':'var(--border)')+';padding:14px;color:var(--text);font-size:.9rem;border-radius:8px;transition:background .15s ease,border-color .15s ease;box-shadow:'+(selected?'inset 0 0 0 1px #00e67655':'none');
  const input=document.createElement('input'); input.type='checkbox'; input.checked=selected; input.style.cssText='accent-color:#00e676;width:19px;height:19px;flex:0 0 auto;cursor:pointer';
  input.addEventListener('change',()=>{const checked=input.checked;settings.songs=checked?Array.from(new Set(settings.songs.concat(id))):settings.songs.filter(x=>x!==id);playlistIndex=0;save();});
  label.addEventListener('click',e=>{if(e.target!==input){input.checked=!input.checked;input.dispatchEvent(new Event('change',{bubbles:false}));}});
  const info=document.createElement('span'); info.style.cssText='display:flex;flex-direction:column;gap:4px';
  const name=document.createElement('strong'); name.textContent=song.title;
  const hint=document.createElement('small'); hint.style.color='var(--text-muted)'; hint.textContent=tr('songEnabled');
  info.append(name,hint); label.append(input,info); list.appendChild(label);
 });
 status(); playerRefresh();
 if (typeof window.renderMenuSlotTrees === 'function') window.renderMenuSlotTrees();
}
function init() {
 if (isHome) { homePage(); player(); } else if (gameId) player();
 sync().then(playback); playback();
 window.addEventListener('storage',e=>{
  if(e.key===KEY){try{settings=normalize(JSON.parse(e.newValue||'null'));}catch(_){} refresh(); playback();}
  if(['pg_account_code','pg_player_id','plixo_sync_code'].includes(e.key)) sync();
 });
 const lang=document.getElementById('lang-select'); if(lang) lang.addEventListener('change',()=>setTimeout(refresh,0));
 window.addEventListener('pageshow',playback);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)playback();});
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();

// ---- PLIXO UNIQUE TREE: ACTIVE IN-GAME GROWTH (NO BACKGROUND TABS, NO DOUBLE-COUNTING) ----
(() => {
'use strict';
if (window.__plixoTreeBackgroundLoaded) return;
window.__plixoTreeBackgroundLoaded = true;

const PASSIVE_GROWTH_PER_SEC = 0.000012;
const LEADER_LOCK_KEY = 'plixo_tree_leader_lock_v1';
const LEADER_TTL_MS = 2200;
const TAB_ID = window.__plixoTreeTabId || ('plixo_tab_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now());
window.__plixoTreeTabId = TAB_ID;

const CFG = {
    apiKey: 'AIzaSyA9wKFVXmT6kUpuaBgwlPilF86LaKKDYFU',
    authDomain: 'money-digger-9b05e.firebaseapp.com',
    databaseURL: 'https://money-digger-9b05e-default-rtdb.europe-west1.firebasedatabase.app'
};

let lastActiveGrowthMs = 0;
let lastCloudSyncMs = 0;

function getTreeCode() {
    const candidates = [
        localStorage.getItem('pg_account_code'),
        localStorage.getItem('pg_player_id'),
        localStorage.getItem('plixo_sync_code')
    ];
    return candidates
        .map(v => String(v || '').trim().toUpperCase())
        .find(v => /^(?:[A-HJ-NP-Z2-9]{20}|[0-9]{20})$/.test(v)) || null;
}

function storageKeyFor(code) {
    return code ? ('plixo_tree_v1_' + code) : 'plixo_tree_v1_guest';
}

function creditKeyFor(code) {
    return code ? ('plixo_tree_last_credit_v1_' + code) : 'plixo_tree_last_credit_v1_guest';
}

function isHomeTreeHost() {
    if (document.getElementById('plixo-tree-canvas')) return true;
    const s = document.currentScript || Array.from(document.scripts).find(el => /plixo-music\.js/.test(el.src));
    return !!(s && s.dataset && s.dataset.page === 'home');
}

function isUserActivelyInPlixo() {
    if (window.top !== window.self) return false;
    if (document.hidden) return false;
    if (document.visibilityState !== 'visible') return false;
    if (typeof document.hasFocus === 'function' && !document.hasFocus()) return false;
    return true;
}

function releaseGrowthLockIfOwned() {
    try {
        const raw = localStorage.getItem(LEADER_LOCK_KEY);
        if (!raw) return;
        const lock = JSON.parse(raw);
        if (lock && lock.owner === TAB_ID) {
            localStorage.removeItem(LEADER_LOCK_KEY);
        }
    } catch (_) {}
}

function tryAcquireGrowthLeadership(now) {
    if (!isUserActivelyInPlixo()) {
        releaseGrowthLockIfOwned();
        return false;
    }
    try {
        const raw = localStorage.getItem(LEADER_LOCK_KEY);
        if (raw) {
            const lock = JSON.parse(raw);
            if (lock && lock.owner && lock.owner !== TAB_ID && (now - Number(lock.heartbeat || 0)) < LEADER_TTL_MS) {
                return false;
            }
        }
        localStorage.setItem(LEADER_LOCK_KEY, JSON.stringify({ owner: TAB_ID, heartbeat: now }));
        return true;
    } catch (_) {
        return true;
    }
}

function mergeCompletedTreeLists(remList, locList) {
    const map = new Map();
    if (Array.isArray(remList)) {
        remList.forEach(item => {
            if (item && item.id) map.set(item.id, item);
        });
    }
    if (Array.isArray(locList)) {
        locList.forEach(item => {
            if (item && item.id) map.set(item.id, item);
        });
    }
    return Array.from(map.values()).sort((a, b) => (Number(a.treeIndex) || 0) - (Number(b.treeIndex) || 0));
}

function recordInGameTreeCompletion(state, now) {
    if (!state || !state.planted || Number(state.growth) < 1.0) return;
    const tIdx = Math.max(0, Math.floor(Number(state.treeIndex) || 0));
    const curId = 'tree_' + tIdx;
    const list = Array.isArray(state.completedTrees) ? state.completedTrees.slice() : [];
    if (!list.some(t => t && t.id === curId)) {
        list.push({
            id: curId,
            treeIndex: tIdx,
            species: state.species || 'oak',
            completedAt: now
        });
        list.sort((a, b) => (Number(a.treeIndex) || 0) - (Number(b.treeIndex) || 0));
        state.completedTrees = list;
        state.completionSeen = false;
    }
}

function syncTreeCloud(code, state) {
    if (!code) return;
    try {
        if (!window.firebase || !firebase.database) return;
        if (!firebase.apps.length) firebase.initializeApp(CFG);
        firebase.database().ref('plixo_users/' + code + '/tree_data').transaction(current => {
            const rem = (current && typeof current === 'object') ? current : {};
            const remIdx = Math.max(0, Math.floor(Number(rem.treeIndex) || 0));
            const locIdx = Math.max(0, Math.floor(Number(state.treeIndex) || 0));
            const mergedCompleted = mergeCompletedTreeLists(rem.completedTrees, state.completedTrees);
            const preferLocSlots = (Number(state.updatedAt) || 0) >= (Number(rem.updatedAt) || 0);
            const menuSlots = preferLocSlots
                ? (state.menuSlots || rem.menuSlots || null)
                : (rem.menuSlots || state.menuSlots || null);

            if (remIdx > locIdx) {
                return {
                    ...rem,
                    completedTrees: mergedCompleted,
                    menuSlots,
                    updatedAt: Date.now()
                };
            }
            if (locIdx > remIdx) {
                return {
                    ...state,
                    completedTrees: mergedCompleted,
                    menuSlots,
                    updatedAt: Date.now()
                };
            }

            return {
                planted: !!(rem.planted || state.planted),
                growth: Math.max(Number(rem.growth) || 0, Number(state.growth) || 0),
                lastWatered: Math.max(Number(rem.lastWatered) || 0, Number(state.lastWatered) || 0),
                plantedAt: (rem.plantedAt && state.plantedAt)
                    ? Math.min(Number(rem.plantedAt), Number(state.plantedAt))
                    : (Number(rem.plantedAt) || Number(state.plantedAt) || 0),
                waterCount: Math.max(Number(rem.waterCount) || 0, Number(state.waterCount) || 0),
                treeIndex: locIdx,
                species: state.species || rem.species || null,
                completionSeen: !!(rem.completionSeen || state.completionSeen),
                completedTrees: mergedCompleted,
                menuSlots,
                updatedAt: Date.now()
            };
        }).catch(() => {});
    } catch (_) {}
}

function tickInGameTreeGrowth() {
    if (isHomeTreeHost()) return;

    const now = Date.now();
    if (!isUserActivelyInPlixo()) {
        lastActiveGrowthMs = 0;
        releaseGrowthLockIfOwned();
        return;
    }

    const code = getTreeCode();
    const sKey = storageKeyFor(code);
    let state = null;
    try {
        const raw = localStorage.getItem(sKey);
        if (!raw) return;
        state = JSON.parse(raw);
    } catch (_) {
        return;
    }

    if (!state || !state.planted || Number(state.growth) >= 1.0) {
        lastActiveGrowthMs = now;
        return;
    }

    if (!tryAcquireGrowthLeadership(now)) {
        lastActiveGrowthMs = now;
        return;
    }

    if (lastActiveGrowthMs <= 0) {
        lastActiveGrowthMs = now;
        return;
    }

    const localDt = Math.min(2.5, Math.max(0, (now - lastActiveGrowthMs) / 1000));
    lastActiveGrowthMs = now;
    if (localDt <= 0.001) return;

    const cKey = creditKeyFor(code);
    let safeDt = localDt;
    try {
        const lastGlobalCredit = Number(localStorage.getItem(cKey)) || 0;
        if (lastGlobalCredit > 0) {
            const globalDt = Math.max(0, (now - lastGlobalCredit) / 1000);
            safeDt = Math.min(localDt, globalDt);
        }
        localStorage.setItem(cKey, String(now));
    } catch (_) {}

    if (safeDt <= 0.001) return;

    state.growth = Math.min(1.0, (Number(state.growth) || 0) + PASSIVE_GROWTH_PER_SEC * safeDt);
    recordInGameTreeCompletion(state, now);
    state.updatedAt = now;

    try {
        localStorage.setItem(sKey, JSON.stringify(state));
    } catch (_) {}

    if (code && (now - lastCloudSyncMs) >= 15000) {
        lastCloudSyncMs = now;
        syncTreeCloud(code, state);
    }
}

document.addEventListener('visibilitychange', () => {
    if (!isUserActivelyInPlixo()) {
        lastActiveGrowthMs = 0;
        releaseGrowthLockIfOwned();
    } else {
        lastActiveGrowthMs = Date.now();
    }
});

window.addEventListener('blur', () => {
    lastActiveGrowthMs = 0;
    releaseGrowthLockIfOwned();
});

window.addEventListener('focus', () => {
    if (isUserActivelyInPlixo()) {
        lastActiveGrowthMs = Date.now();
    }
});

window.addEventListener('pagehide', releaseGrowthLockIfOwned);
window.addEventListener('beforeunload', releaseGrowthLockIfOwned);

setInterval(tickInGameTreeGrowth, 1000);
})();
