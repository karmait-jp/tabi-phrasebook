// 旅の指さし翻訳 - app
const $ = (id) => document.getElementById(id);

let lang = localStorage.getItem('lang') || 'fr';
let cat = 'all';
let query = '';

// ---------- 言語バー ----------
function renderLangbar() {
  $('langbar').innerHTML = LANGS.map(l =>
    `<button data-l="${l.id}" class="${l.id === lang ? 'active' : ''}">${l.flag} ${l.name}</button>`
  ).join('');
  $('langbar').querySelectorAll('button').forEach(b => {
    b.onclick = () => { lang = b.dataset.l; localStorage.setItem('lang', lang); render(); };
  });
}

// ---------- カテゴリ ----------
function renderCats() {
  const all = [{ id: 'all', name: 'すべて', emoji: '📖' }, ...CATEGORIES];
  $('cats').innerHTML = all.map(c =>
    `<button data-c="${c.id}" class="${c.id === cat ? 'active' : ''}">${c.emoji} ${c.name}</button>`
  ).join('');
  $('cats').querySelectorAll('button').forEach(b => {
    b.onclick = () => { cat = b.dataset.c; render(); };
  });
}

// ---------- フレーズ一覧 ----------
function phraseMatches(p) {
  if (cat !== 'all' && p.c !== cat) return false;
  if (!query) return true;
  const q = query.toLowerCase();
  return p.ja.toLowerCase().includes(q) || (p[lang] || '').toLowerCase().includes(q);
}

function renderList() {
  const items = PHRASES.filter(phraseMatches);
  if (!items.length) {
    $('list').innerHTML = '<div class="empty">見つかりませんでした</div>';
    return;
  }
  let html = '';
  let lastCat = null;
  items.forEach((p, i) => {
    if (cat === 'all' && p.c !== lastCat) {
      const c = CATEGORIES.find(c => c.id === p.c);
      html += `<div class="section-title">${c.emoji} ${c.name}</div>`;
      lastCat = p.c;
    }
    const idx = PHRASES.indexOf(p);
    html += `
      <div class="card" data-i="${idx}">
        <div class="txt">
          <div class="ja">${p.ja}</div>
          <div class="tr">${p[lang]}</div>
          <div class="rd">${p['r' + lang] || ''}</div>
        </div>
        <button class="speak" data-s="${idx}" aria-label="音声再生">🔊</button>
      </div>`;
  });
  $('list').innerHTML = html;
  $('list').querySelectorAll('.card').forEach(el => {
    el.onclick = (e) => {
      if (e.target.closest('.speak')) return;
      const p = PHRASES[+el.dataset.i];
      showBig(p[lang], p['r' + lang] || '', p.ja);
    };
  });
  $('list').querySelectorAll('.speak').forEach(el => {
    el.onclick = () => speak(PHRASES[+el.dataset.s][lang]);
  });
}

// ---------- 音声 ----------
function speak(text, langId) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const l = LANGS.find(x => x.id === (langId || lang));
  u.lang = l ? l.tts : 'en-US';
  u.rate = 0.9;
  speechSynthesis.speak(u);
}

// ---------- 特大表示 ----------
let bigText = '';
function showBig(tr, rd, ja) {
  bigText = tr;
  $('bigTr').textContent = tr;
  $('bigRd').textContent = rd;
  $('bigJa').textContent = ja;
  $('big').classList.add('show');
}
$('big').onclick = (e) => {
  if (e.target.id === 'bigSpeak') return;
  $('big').classList.remove('show');
};
$('bigSpeak').onclick = () => speak(bigText);

// ---------- 自由入力翻訳（オンライン時のみ） ----------
function renderFree() {
  $('freewrap').innerHTML = `
    <div class="free">
      <textarea id="freeText" placeholder="翻訳したい日本語を入力（オンライン時のみ）"></textarea>
      <div class="row">
        <button id="freeGo">翻訳する</button>
      </div>
      <div class="result" id="freeResult"></div>
      <div class="note" id="freeNote">※ 自由入力の翻訳はインターネット接続が必要です。上のフレーズ集はオフラインで使えます。</div>
    </div>`;
  $('freeGo').onclick = translateFree;
}

async function translateFree() {
  const text = $('freeText').value.trim();
  if (!text) return;
  const btn = $('freeGo');
  const out = $('freeResult');
  btn.disabled = true; btn.textContent = '翻訳中…';
  out.style.display = 'none';
  try {
    const result = await tryTranslate(text, lang);
    out.innerHTML = '';
    const div = document.createElement('div');
    div.textContent = result;
    out.appendChild(div);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    const sp = document.createElement('button');
    sp.textContent = '🔊 再生';
    sp.style.cssText = 'flex:1;padding:9px 0;border-radius:10px;border:none;background:var(--accent);color:#fff;font-weight:700;cursor:pointer';
    sp.onclick = () => speak(result);
    const bg = document.createElement('button');
    bg.textContent = '📢 特大表示';
    bg.style.cssText = sp.style.cssText;
    bg.onclick = () => showBig(result, '', text);
    row.append(sp, bg);
    out.appendChild(row);
    out.style.display = 'block';
  } catch (e) {
    out.textContent = '翻訳に失敗しました。接続を確認してください。';
    out.style.display = 'block';
  } finally {
    btn.disabled = false; btn.textContent = '翻訳する';
  }
}

async function tryTranslate(text, target) {
  const tl = target === 'zh' ? 'zh-CN' : target;
  // 1) Google 非公式エンドポイント
  try {
    const r = await fetch(
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ja&tl=${tl}&dt=t&q=${encodeURIComponent(text)}`,
      { signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const j = await r.json();
      const s = (j[0] || []).map(x => x[0]).join('');
      if (s) return s;
    }
  } catch (_) {}
  // 2) MyMemory フォールバック
  const pair = target === 'zh' ? 'ja|zh-CN' : `ja|${target}`;
  const r2 = await fetch(
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`,
    { signal: AbortSignal.timeout(10000) });
  const j2 = await r2.json();
  const s2 = j2 && j2.responseData && j2.responseData.translatedText;
  if (!s2) throw new Error('no result');
  return s2;
}

// ---------- 検索 ----------
$('search').addEventListener('input', (e) => { query = e.target.value.trim(); renderList(); });

// ---------- オンライン状態 ----------
function updateStatus() {
  $('status').textContent = navigator.onLine ? '' : '📴 オフライン（フレーズ集は利用可）';
}
window.addEventListener('online', updateStatus);
window.addEventListener('offline', updateStatus);

function render() { renderLangbar(); renderCats(); renderList(); }

renderFree();
render();
updateStatus();

// ---------- Service Worker ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}
