/* 四站共用：站內切換＋跨站搜尋（⌘K / Ctrl+K）。病人資料不進索引。 */
(function () {
  if (window.__hub) return; window.__hub = 1;
  const me = document.currentScript && document.currentScript.src || location.href;
  const BASE = new URL('../', me);                                   // 子網站的上一層：本機 /static/，發布版 /medical/
  const KB = BASE.pathname.endsWith('/static/') ? new URL('../', BASE) : BASE;
  const IX = BASE.pathname.endsWith('/static/') ? 'index.html' : '';   // 本機伺服器不接受資料夾網址，要寫到 index.html
  const PUB = window.__HUB_PUB__ || '';                              // 遠端版（claude.ai）：其他站開公開網站
  const SB = PUB || BASE.href;
  const SITES = [['kb', '知識庫', KB.href], ['calc', '計算機', SB + 'medcalc/' + IX], ['ekg', 'EKG判讀', SB + 'ekg/' + IX],
    ['drug', '藥物索引', SB + 'drugs/' + IX], ['pt', '臨床模擬', SB + 'sim/' + IX]];
  const here = (SITES.slice(1).find(s => location.pathname.startsWith(new URL(s[2]).pathname.replace(/index\.html$/, ''))) || SITES[0])[0];
  const TAG = { kb: '知識庫', calc: '計算機', ekg: 'EKG', drug: '藥物', pt: '模擬' };
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = new URL('hub.css', me).href; document.head.appendChild(css);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const btn = document.createElement('button'); btn.id = 'hubBtn'; btn.type = 'button'; btn.title = '切換網站、跨站搜尋（⌘K）';
  btn.innerHTML = '<span>⌕</span><em>切換／搜尋</em>'; 
  const own = document.getElementById('hubOpen');                     // 知識庫主站：按鈕在上方工具列，不用浮動按鈕
  if (!own) document.body.appendChild(btn);
  const box = document.createElement('div'); box.id = 'hub'; box.hidden = true;
  box.innerHTML = `<div class="hp" role="dialog" aria-label="跨站搜尋">
    <nav class="hs">${SITES.map(s => `<a href="${s[2]}" class="${s[0] === here ? 'on' : ''}" data-s="${s[0]}"${PUB && s[0] !== here ? ' target="_blank" rel="noopener"' : ''}>${s[1]}</a>`).join('')}</nav>
    <input id="hubQ" type="search" placeholder="搜尋主題、公式、EKG、藥名、病例（例：hyponatremia、CrCl、Brugada、Tazocin）" autocomplete="off">
    <div id="hubR"><p class="hh">輸入關鍵字，同時搜所有網站。↑↓ 選擇，Enter 開啟，Esc 關閉。</p></div></div>`;
  document.body.appendChild(box);
  const q = box.querySelector('#hubQ'), R = box.querySelector('#hubR');
  let IDX = null, sel = 0, hits = [], seq = 0, ft = 0;
  const load = () => IDX ? Promise.resolve(IDX) : fetch(new URL('hub-index.json', me).href, { cache: 'no-cache' }).then(r => r.json()).then(j => IDX = j.items.map(x => [...x.slice(0, 4), x[1].toLowerCase(), (x[2] + ' ' + (x[4] || '')).toLowerCase()])).catch(() => IDX = []);
  const href = x => x[3].startsWith('#') ? KB.href + x[3] : SB + x[3].replace('/', '/' + IX);
  function search(all) {
    all = all === true;
    const s = q.value.trim().toLowerCase();
    if (!s) { R.innerHTML = '<p class="hh">輸入關鍵字，同時搜所有網站。↑↓ 選擇，Enter 開啟，Esc 關閉。</p>'; hits = []; return; }
    const sc = x => { const t = x[4]; if (t === s) return 0; if (t.startsWith(s)) return 1; if (new RegExp('(^|[\\s\\-（(/·、])' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(t)) return 2; if (t.includes(s)) return 3; if (x[5].includes(s)) return 5; return 9; };
    hits = IDX.map(x => [sc(x), x]).filter(a => a[0] < 9).sort((a, b) => a[0] - b[0] || (a[1][0] === here ? -1 : 0) - (b[1][0] === here ? -1 : 0) || a[1][1].length - b[1][1].length).slice(0, 40).map(a => a[1]);
    sel = 0; const my = ++seq;
    const hl = t => { const i = t.toLowerCase().indexOf(s); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<b>' + esc(t.slice(i, i + s.length)) + '</b>' + esc(t.slice(i + s.length)); };
    R.innerHTML = hits.length ? (all ? hits : hits.slice(0, 8)).map((x, i) => `<a href="${esc(href(x))}" data-i="${i}" class="${i ? '' : 'sel'}"><i class="t-${x[0]}">${TAG[x[0]]}</i><span>${hl(x[1])}</span><small>${esc(x[2])}</small></a>`).join('') + (!all && hits.length > 8 ? `<button type="button" class="hm">標題還有 ${hits.length - 8} 筆，全部列出</button>` : '')
      : '<p class="hh">標題都沒有符合的。</p>';
    // 條目內文：主站直接搜；其他站給一個帶著關鍵字過去的連結
    if (s.length < 2) return;
    const full = document.createElement('div'); full.className = 'hf'; R.appendChild(full);
    if (here !== 'kb') { full.innerHTML = `<a href="${esc(KB.href + '#/s/' + encodeURIComponent(q.value.trim()))}"><i class="t-kb">內文</i><span>在知識庫條目內文裡找「${esc(q.value.trim())}」</span><small>搜尋全部條目的內文</small></a>`; return; }
    if (!window.__kbFind) { full.innerHTML = '<p class="hh">知識庫載入中，好了就會一起搜內文…</p>'; return; }
    full.innerHTML = '<p class="hh">搜尋條目內文…（第一次要下載索引，會久一點）</p>';
    clearTimeout(ft); ft = setTimeout(() => window.__kbFind(q.value.trim()).then(r => { if (my !== seq) return;
      const w = s.split(/[\s,，、]+/).filter(Boolean), re = new RegExp('(' + w.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'ig');
      const mk = t => String(t || '').split(re).map((p, i) => i % 2 ? '<b>' + esc(p) + '</b>' : esc(p)).join('');
      full.innerHTML = r.items.length ? `<p class="hh ht">條目內文：${r.total} 則${r.total > r.items.length ? `，先列 ${r.items.length} 則` : ''}</p>` + r.items.map(e => `<a href="${esc(KB.href.split('#')[0] + `#/p/${e.page_id}/t/${e.topic_id}/e/${e.id}/m/${encodeURIComponent(w[0])}`)}"><i class="t-kb">內文</i><span>${mk(e.section || '（未標示章節）')}<em>${esc(e.topic_name)}</em></span><small class="sn">${mk(e.snippet)}</small></a>`).join('')
        : '<p class="hh ht">條目內文也沒有符合的。</p>'; mark(); }).catch(() => { if (my === seq) full.innerHTML = '<p class="hh">內文搜尋失敗，請再試一次。</p>'; }), 250);
  }
  function mark() { R.querySelectorAll('a').forEach((a, i) => a.classList.toggle('sel', i === sel)); const a = R.querySelector('a.sel'); if (a) a.scrollIntoView({ block: 'nearest' }); }
  let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => load().then(() => search()), 80); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(R.querySelectorAll('a').length - 1, sel + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); mark(); }
    else if (e.key === 'Enter') { const a = R.querySelector('a.sel'); if (a) { e.preventDefault(); PUB ? a.click() : go(a.href); } }
  });
  R.addEventListener('click', e => { if (e.target.closest('.hm')) return search(true); const a = e.target.closest('a'); if (a && PUB && !new URL(a.href).hash.startsWith('#/p/')) { a.target = '_blank'; a.rel = 'noopener'; return; }   // 遠端版的框架擋 window.open，讓連結自己開
    if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(a.href); } });
  function go(u) { close(); const n = new URL(u); if (PUB && n.hash.startsWith('#/p/')) location.hash = n.hash; else if (n.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, '') && n.hash) { location.hash = n.hash; } else location.href = u; }
  function open() { box.hidden = false; document.documentElement.classList.add('hub-open'); load(); setTimeout(() => { q.focus(); q.select(); }, 0); }
  function close() { box.hidden = true; document.documentElement.classList.remove('hub-open'); }
  // 往下捲時先收起按鈕，不擋內文；往上捲或停在頂端就出現。有側欄的頁面按鈕在側欄底部的留白，不用收
  let lastY = scrollY;
  addEventListener('scroll', () => { const y = scrollY, d = y - lastY; if (Math.abs(d) < 8) return; lastY = y;
    btn.classList.toggle('off', d > 0 && y > 60 && !(innerWidth > 860 && (here === 'ekg' || here === 'drug'))); }, { passive: true });
  btn.onclick = open; if (own) own.onclick = open;
  // 從其他站帶 #/s/關鍵字 進來：打開搜尋並直接搜內文
  const ask = () => { const m = here === 'kb' && location.hash.match(/^#\/s\/(.+)$/); if (!m) return; try { q.value = decodeURIComponent(m[1]); } catch (e) { return; } open(); load().then(() => search()); };
  ask(); addEventListener('kb-ready', () => { if (!box.hidden && q.value.trim()) load().then(() => search()); });
  box.addEventListener('click', e => { if (e.target === box) close(); if (PUB && e.target.closest('.hs a.on')) { e.preventDefault(); close(); } });
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.hidden ? open() : close(); }
    else if (e.key === 'Escape' && !box.hidden) close();
  });
})();
