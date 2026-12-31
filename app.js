const PACK = 'packs/swa/', MEDIA = 'media-swa';
const $ = (s, r = document) => r.querySelector(s), view = $('#view'), sheet = $('#sheet'), player = $('#player');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store = {get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }};

const UI = {
 sw: {stories:'Hadithi',dict:'Kamusi',learn:'Masomo',offline:'Hifadhi',level:'Kiwango',next:'Mbele',prev:'Nyuma',listen:'Sikiliza',playAll:'Sikiliza yote',stop:'Simamisha',showTr:'Onyesha Kiingereza',hideTr:'Ficha Kiingereza',page:'Ukurasa',search:'Tafuta neno',all:'Yote',none:'Hakuna neno lililopatikana.',more:'Onyesha zaidi',plural:'Wingi',inStories:'Katika hadithi',close:'Funga',sounds:'Herufi na sauti',soundsHint:'Gusa herufi usikie neno.',words:'Maneno',practice:'Fanya zoezi',again:'Rudia zoezi',readStory:'Soma hadithi',qWord:'Sikiliza. Chagua neno ulilosikia.',qPic:'Sikiliza. Chagua picha inayofaa.',qBuild:'Sikiliza. Panga maneno.',right:'Sawa!',wrong:'Jibu sahihi:',cont:'Endelea',done:'Umemaliza zoezi',score:(a,b)=>`Majibu sahihi ${a} kati ya ${b}`,finished:'Mwisho',back:'Rudi',save:'Hifadhi',saved:'Imehifadhiwa',remove:'Futa',saving:'Inahifadhi',offIntro:'Hifadhi kwenye simu, kisha tumia bila intaneti.',text:'Maandishi yote ya programu',wordAudio:'Sauti za maneno',saveAll:'Hifadhi vyote',offNow:'Bila intaneti',needNet:'Sauti hii haijahifadhiwa. Unganisha intaneti.',failed:'Haikukamilika. Jaribu tena.',noSW:'Kivinjari hiki hakiwezi kuhifadhi programu.',credits:'Shukrani na leseni',by:'Mwandishi',art:'Michoro',translator:'Mtafsiri',reader:'Msomaji',other:'English',used:'Nafasi iliyotumika',check:'Angalia'},
 en: {stories:'Stories',dict:'Dictionary',learn:'Lessons',offline:'Offline',level:'Level',next:'Next',prev:'Back',listen:'Listen',playAll:'Listen to all',stop:'Stop',showTr:'Show English',hideTr:'Hide English',page:'Page',search:'Search for a word',all:'All',none:'No words found.',more:'Show more',plural:'Plural',inStories:'In the stories',close:'Close',sounds:'Letters and sounds',soundsHint:'Tap a letter to hear a word.',words:'Words',practice:'Practise',again:'Practise again',readStory:'Read the story',qWord:'Listen. Choose the word you heard.',qPic:'Listen. Choose the matching picture.',qBuild:'Listen. Put the words in order.',right:'Correct!',wrong:'Correct answer:',cont:'Continue',done:'Practice finished',score:(a,b)=>`${a} of ${b} correct`,finished:'The end',back:'Back',save:'Save',saved:'Saved',remove:'Remove',saving:'Saving',offIntro:'Save to your phone, then use without internet.',text:'All text in the app',wordAudio:'Word recordings',saveAll:'Save everything',offNow:'No internet',needNet:'This recording is not saved. Connect to the internet.',failed:'Not finished. Try again.',noSW:'This browser cannot save the app.',credits:'Credits and licences',by:'Written by',art:'Illustrated by',translator:'Translated by',reader:'Read by',other:'Kiswahili',used:'Space used',check:'Check'}
};
const ICON = {
 stories:'<path d="M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.600 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14"/>',
 dict:'<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/>',
 learn:'<path d="M4 20l1-5L16 4l4 4L9 19zM13.500 6.500l4 4"/>',
 offline:'<path d="M12 3v12M7 10.500l5 5 5-5M4 20h16"/>',
 sound:'<path d="M4 9.500v5h4l5 4.500V5L8 9.500zM16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>',
 stop:'<path d="M7 7h10v10H7z"/>', back:'<path d="M15 5l-7 7 7 7"/>', next:'<path d="M9 5l7 7-7 7"/>'};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

let lang = store.get('lang', 'sw'), P, byId = {}, uses = {}, cleanup = null, playToken = 0;
const t = k => UI[lang][k], title = x => x.title[lang] || x.title.en;
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘ʼ']/g, '');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mb = b => b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const pageText = p => p.t.map(x => x[0]).join('');
const url = f => new URL(PACK + f, location.href).pathname;

function toast(msg) { let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); } if (sheet.open) sheet.append(el); else document.body.append(el); el.textContent = msg; el.className = 'on'; clearTimeout(toast.h); toast.h = setTimeout(() => el.className = '', 3500); }
// Resolves true when the clip finishes, false if it was interrupted or could not play.
function play(file, btn) {
  const me = ++playToken; document.querySelectorAll('.playing').forEach(b => b.classList.remove('playing'));
  return new Promise(res => {
    const end = ok => { btn?.classList.remove('playing'); res(ok && me === playToken); };
    player.onended = () => end(true); player.onpause = () => { if (!player.ended) end(false); };
    player.onerror = () => { if (me === playToken) toast(t('needNet')); end(false); };
    player.src = PACK + file; btn?.classList.add('playing');
    player.play().catch(e => { if (e.name !== 'AbortError' && me === playToken && !player.error) end(false); });
  });
}
function stop() { playToken++; player.pause(); document.querySelectorAll('.playing').forEach(b => b.classList.remove('playing')); }
const soundBtn = (file, label, cls = '') => file ? `<button type="button" class="snd ${cls}" data-play="${esc(file)}" aria-label="${esc(t('listen') + ': ' + label)}">${icon('sound')}</button>` : '';

/* ---------- dictionary entry ---------- */
const senses = e => e.g[lang] || e.g.en, gloss = e => senses(e).map(g => g[1]);
const POS = {noun: 'nomino', verb: 'kitenzi', adj: 'kivumishi', adv: 'kielezi', num: 'namba', intj: 'kihisishi'}, posName = p => lang === 'sw' ? POS[p] || '' : p;
const en = (html) => lang === 'en' ? html : '';   // translations appear only in the English interface
function entrySheet(id, heard, pos) {
  const e = byId[id]; if (!e) return;
  const g = [...senses(e)].sort((a, b) => (b[1].startsWith('of (') - a[1].startsWith('of (')) || (b[0] === pos) - (a[0] === pos));  // senses that fit the sentence first
  const ex = (uses[id] || []).slice(0, 3);
  sheet.innerHTML = `<div class="entry">
    ${heard && fold(heard) !== fold(e.hw) ? `<p class="heard">${esc(heard)}</p>` : ''}
    <div class="hw"><h2 lang="sw">${esc(e.hw)}</h2>${soundBtn(e.audio, e.hw, 'big')}</div>
    ${e.pl ? `<p class="pl">${t('plural')}: <b lang="sw">${esc(e.pl)}</b></p>` : ''}
    <ul class="gl" lang="${lang}">${g.map(g => `<li>${esc(g[1])}${g[0] ? ` <i>${posName(g[0])}</i>` : ''}</li>`).join('')}</ul>
    ${ex.length ? `<h3>${t('inStories')}</h3>${ex.map(([s, i]) => `<div class="ex">${soundBtn(s.pages[i].audio, pageText(s.pages[i]))}<a href="#/story/${s.id}/${i}"><span lang="sw">${esc(pageText(s.pages[i]))}</span>${en(`<small lang="en">${esc(s.pages[i].tr.en)}</small>`)}</a></div>`).join('')}` : ''}
    <button type="button" class="btn quiet" data-close>${t('close')}</button></div>`;
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
sheet.addEventListener('click', e => { if (e.target === sheet || e.target.closest('[data-close],a')) sheet.close(); });
sheet.addEventListener('close', stop);

/* ---------- views ---------- */
const V = {};
V.stories = () => {
  const last = store.get('last'), lv = [...new Set(P.stories.map(s => s.level))];
  view.innerHTML = `<h1>${t('stories')}</h1>` + lv.map(l => `<h2 class="lv">${t('level')} ${l}</h2><div class="covers">${P.stories.filter(s => s.level === l).map(s =>
    `<a class="cover" href="#/story/${s.id}/${last?.id === s.id ? last.p : 0}"><img src="${PACK + s.pages[0].img}" alt="" loading="lazy"><b lang="sw">${esc(s.title)}</b>${en(`<small lang="en">${esc(s.tr.en)}</small>`)}</a>`).join('')}</div>`).join('');
};
V.story = (id, n = 0) => {
  const s = P.stories.find(s => s.id === id); if (!s) return go('stories');
  let i = Math.min(Math.max(0, +n || 0), s.pages.length), tr = store.get('tr-' + lang, false), auto = false;
  const draw = () => {
    store.set('last', {id, p: i === s.pages.length ? 0 : i}); history.replaceState(null, '', `#/story/${id}/${i}`);
    if (i === s.pages.length) {
      const c = s.credit;
      const ls = P.lessons.filter(l => l.story === id);
      view.innerHTML = `<article class="end"><h1>${t('finished')}</h1><p lang="sw">${esc(s.title)}</p>
        ${ls.map(l => `<a class="btn" href="#/lesson/${l.id}">${t('learn')}: ${esc(title(l))}</a>`).join('')}
        <button type="button" class="btn quiet" data-go="-99">${icon('back')} ${esc(s.title)}</button><a class="btn quiet" href="#/stories">${t('stories')}</a>
        <p class="credit">${t('by')}: ${esc(c.author)}<br>${t('art')}: ${esc(c.art)}<br>${t('translator')}: ${esc(c.translator)}<br>${t('reader')}: ${esc(c.reader)}<br><a href="${esc(c.source)}">African Storybook</a>, <a href="${esc(c.license)}">CC BY</a></p></article>`; return;
    }
    const p = s.pages[i];
    view.innerHTML = `<article class="reader"><div class="bar"><a href="#/stories" class="ib" aria-label="${t('back')}">${icon('back')}</a><span>${t('page')} ${i + 1} / ${s.pages.length}</span>
      <button type="button" class="link" data-all>${auto ? t('stop') : t('playAll')}</button></div>
      <img class="pic" src="${PACK + p.img}" alt="">
      <div class="say">${soundBtn(p.audio, t('page') + ' ' + (i + 1), 'big')}<p class="txt ${i ? '' : 'ttl'}" lang="sw">${p.t.map(x => x[1] ? `<button type="button" class="w" data-w="${esc(x[1])}" data-pos="${x[2] || ''}">${esc(x[0])}</button>` : esc(x[0])).join('')}</p></div>
      ${tr ? `<p class="tr" lang="en">${esc(p.tr.en)}</p>` : ''}<button type="button" class="link" data-tr>${tr ? t('hideTr') : t('showTr')}</button>
      <div class="pn"><button type="button" class="btn quiet" data-go="-1" ${i ? '' : 'disabled'}>${icon('back')} ${t('prev')}</button><button type="button" class="btn" data-go="1">${t('next')} ${icon('next')}</button></div></article>`;
    const nx = s.pages[i + 1]; if (nx) new Image().src = PACK + nx.img;
  };
  const run = async () => { while (auto && i < s.pages.length) { const ok = await play(s.pages[i].audio, $('.snd.big', view)); if (!auto) return; if (!ok) { auto = false; draw(); return; } i++; if (i === s.pages.length) auto = false; draw(); } };
  const click = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) { auto = false; stop(); i = Math.max(0, i + +b.dataset.go); draw(); scrollTo(0, 0); }
    else if ('tr' in b.dataset) { tr = !tr; store.set('tr-' + lang, tr); auto = false; stop(); draw(); }
    else if ('all' in b.dataset) { auto = !auto; if (!auto) stop(); draw(); if (auto) run(); }
    else if (b.dataset.w) { auto = false; stop(); draw(); entrySheet(b.dataset.w, b.textContent, b.dataset.pos); }
    else if (b.dataset.play) { auto = false; }
  };
  view.addEventListener('click', click); cleanup = () => { auto = false; view.removeEventListener('click', click); };
  draw();
};
V.dict = topic => {
  let shown = 60;
  view.innerHTML = `<h1>${t('dict')}</h1><input id="q" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${t('search')}" aria-label="${t('search')}">
    <div class="chips"><a href="#/dict" ${topic ? '' : 'aria-current="true"'}>${t('all')}</a>${P.topics.map(x => `<a href="#/dict/${x.id}" ${x.id === topic ? 'aria-current="true"' : ''}>${esc(title(x))}</a>`).join('')}</div><ul id="list" class="words"></ul><button type="button" class="btn quiet" id="more">${t('more')}</button>`;
  const q = $('#q'); q.value = V.dict.q || '';
  const draw = () => {
    const s = fold(q.value.trim()); V.dict.q = q.value;
    let r = P.entries.filter(e => !topic || e.topics?.includes(topic));
    if (s) r = r.map(e => {
      const h = fold(e.hw), g = e.g.en.map(x => fold(x[1])), gs = (e.g.sw || []).map(x => fold(x[1])); let k = 0;
      if (h === s) k = 9; else if (e.pl && fold(e.pl) === s || e.forms?.has(s)) k = 8; else if (h.startsWith(s)) k = 6;
      else if (g.some(x => x.replace(/^to |\(.*?\)/g, '').trim() === s)) k = 7; else if (g.some(x => (' ' + x.replace(/[^\p{L}\p{N}]+/gu, ' ')).includes(' ' + s))) k = 3; else if (h.includes(s)) k = 2; else if (gs.some(x => (' ' + x.replace(/[^\p{L}\p{N}]+/gu, ' ')).includes(' ' + s))) k = 1;
      return [k, e]; }).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    $('#list').innerHTML = r.slice(0, shown).map(e => `<li>${soundBtn(e.audio, e.hw) || '<span class="nosnd"></span>'}<button type="button" class="row" data-w="${esc(e.id)}"><b lang="sw">${esc(e.hw)}</b><span lang="${lang}">${esc(gloss(e)[0])}</span></button></li>`).join('') || `<li class="empty">${t('none')}</li>`;
    $('#more').hidden = r.length <= shown;
  };
  q.oninput = () => { shown = 60; draw(); }; $('#more').onclick = () => { shown += 60; draw(); };
  view.onclick = e => { const b = e.target.closest('[data-w]'); if (b) entrySheet(b.dataset.w); };
  draw();
};
V.learn = () => {
  const done = store.get('done', {});
  view.innerHTML = `<h1>${t('learn')}</h1><a class="lesson sounds" href="#/sounds"><b>${t('sounds')}</b><span lang="sw">a b ch d dh e f g gh</span></a>
    ${P.lessons.map(l => `<a class="lesson" href="#/lesson/${l.id}"><b>${esc(title(l))}</b><span lang="sw">${l.words.slice(0, 4).map(w => esc(byId[w].hw)).join(', ')}</span>${done[l.id] ? `<em>${done[l.id][0]}/${done[l.id][1]}</em>` : ''}</a>`).join('')}`;
};
V.sounds = () => { view.innerHTML = `<div class="bar"><a href="#/learn" class="ib" aria-label="${t('back')}">${icon('back')}</a></div><h1>${t('sounds')}</h1><p>${t('soundsHint')}</p><div class="abc" lang="sw">${P.sounds.map(([k, w]) => `<button type="button" ${byId[w].audio ? `data-play="${byId[w].audio}"` : 'disabled'}><b>${esc(k)}</b><span>${esc(byId[w].hw)}</span></button>`).join('')}</div>`; };
V.lesson = id => {
  const l = P.lessons.find(l => l.id === id); if (!l) return go('learn');
  view.innerHTML = `<div class="bar"><a href="#/learn" class="ib" aria-label="${t('back')}">${icon('back')}</a></div><h1>${esc(title(l))}</h1><ul class="words">${l.words.map(w => { const e = byId[w]; return `<li>${soundBtn(e.audio, e.hw) || '<span class="nosnd"></span>'}<button type="button" class="row" data-w="${esc(w)}"><b lang="sw">${esc(e.hw)}</b><span lang="${lang}">${esc(gloss(e)[0])}</span></button></li>`; }).join('')}</ul>
    <div class="acts"><a class="btn" href="#/practice/${id}">${t('practice')}</a><a class="btn quiet" href="#/story/${l.story}/0">${t('readStory')}</a></div>`;
  view.onclick = e => { const b = e.target.closest('[data-w]'); if (b) entrySheet(b.dataset.w); };
};
V.practice = id => {
  const l = P.lessons.find(l => l.id === id); if (!l) return go('learn');
  const st = P.stories.find(s => s.id === l.story), voiced = l.words.filter(w => byId[w].audio);
  const uniq = [...new Map(st.pages.slice(1).map(p => [pageText(p), p])).values()];
  const short = uniq.filter(p => { const n = p.t.filter(x => /\p{L}/u.test(x[0])).length; return n >= 3 && n <= 9; });
  const qs = [...shuffle(voiced).slice(0, 4).map(w => ({k: 'word', a: byId[w], o: shuffle([byId[w], ...shuffle(voiced.filter(x => x !== w)).slice(0, 3).map(x => byId[x])])})),
    ...shuffle(uniq).slice(0, 2).map(p => ({k: 'pic', a: p, o: shuffle([p, ...shuffle(uniq.filter(x => x !== p)).slice(0, 3)])})),
    ...shuffle(short).slice(0, 2).map(p => ({k: 'build', a: p}))];
  let i = 0, ok = 0;
  const words = p => p.t.map(x => x[0]).filter(x => /[\p{L}\p{N}]/u.test(x)).map(w => w.toLowerCase());
  const verdict = (good, ans) => { if (good) ok++; const f = $('#fb'); f.className = good ? 'good' : 'bad'; f.innerHTML = `<p><b>${good ? t('right') : t('wrong')}</b> ${good ? '' : `<span lang="sw">${esc(ans)}</span>`}</p><button type="button" class="btn">${t('cont')}</button>`; $('button', f).onclick = () => { i++; draw(); }; $('button', f).focus(); };
  const draw = () => {
    if (i >= qs.length) { stop(); const d = store.get('done', {}); d[id] = [Math.max(ok, d[id]?.[0] || 0), qs.length]; store.set('done', d);
      view.innerHTML = `<article class="end"><h1>${t('done')}</h1><p>${t('score')(ok, qs.length)}</p><button type="button" class="btn" id="re">${t('again')}</button><a class="btn quiet" href="#/story/${l.story}/0">${t('readStory')}</a><a class="btn quiet" href="#/learn">${t('learn')}</a></article>`; $('#re').onclick = () => V.practice(id); return; }
    const q = qs[i], file = q.a.audio;
    view.innerHTML = `<div class="bar"><a href="#/lesson/${id}" class="ib" aria-label="${t('back')}">${icon('back')}</a><progress max="${qs.length}" value="${i}"></progress></div><h1 class="ask">${t({word: 'qWord', pic: 'qPic', build: 'qBuild'}[q.k])}</h1><div class="hear">${soundBtn(file, '', 'huge')}</div><div id="body"></div><div id="fb" role="status"></div>`;
    const body = $('#body');
    if (q.k === 'build') {
      const want = words(q.a), pool = shuffle(want.map((w, n) => ({w, n}))), got = [];
      const d = () => { body.innerHTML = `<div class="line" lang="sw">${got.map((x, n) => `<button type="button" data-out="${n}">${esc(x.w)}</button>`).join('')}</div><div class="pool" lang="sw">${pool.map((x, n) => `<button type="button" data-in="${n}" ${got.includes(x) ? 'disabled' : ''}>${esc(x.w)}</button>`).join('')}</div><button type="button" class="btn" id="chk" ${got.length === pool.length ? '' : 'disabled'}>${t('check')}</button>`; };
      body.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'chk') { body.onclick = null; body.inert = true; $('#chk').remove(); verdict(got.map(x => x.w).join(' ') === want.join(' '), pageText(q.a)); return; } if (b.dataset.in) got.push(pool[b.dataset.in]); else got.splice(b.dataset.out, 1); d(); }; d();
    } else {
      body.innerHTML = `<div class="opts ${q.k}">${q.o.map((o, n) => `<button type="button" data-n="${n}">${q.k === 'pic' ? `<img src="${PACK + o.img}" alt="${n + 1}">` : `<b lang="sw">${esc(o.hw)}</b>`}</button>`).join('')}</div>`;
      body.onclick = e => { const b = e.target.closest('button'); if (!b) return; body.onclick = null; const good = q.o[b.dataset.n] === q.a; body.querySelectorAll('button').forEach((x, n) => { x.disabled = true; if (q.o[n] === q.a) x.classList.add('good'); }); if (!good) b.classList.add('bad'); verdict(good, q.k === 'pic' ? pageText(q.a) : q.a.hw); };
    }
    play(file, $('.huge'));
  };
  draw();
};

/* ---------- offline ---------- */
const files = {words: () => P.entries.filter(e => e.audio).map(e => e.audio), story: s => s.pages.flatMap(p => [p.img, p.audio])};
const jobs = new Map();
const items = () => [{id: 'words', name: t('wordAudio'), bytes: P.audioBytes, files: files.words()}, ...P.stories.map(s => ({id: s.id, name: s.title, bytes: s.bytes, files: files.story(s)}))];
async function savedSet() { return new Set((await (await caches.open(MEDIA)).keys()).map(r => new URL(r.url).pathname)); }
async function saveItem(it) {
  if (jobs.has(it.id)) return; const job = {n: 0, of: it.files.length}; jobs.set(it.id, job); offDraw?.();
  try {
    navigator.storage?.persist?.(); const c = await caches.open(MEDIA), have = await savedSet(), todo = it.files.filter(f => !have.has(url(f))); job.n = job.of - todo.length;
    await Promise.all([1, 2, 3, 4].map(async () => { for (let f; (f = todo.shift());) { const r = await fetch(PACK + f); if (r.status !== 200) throw Error(r.status); await c.put(url(f), r); job.n++; offDraw?.(it.id); } }));
  } catch { toast(t('failed')); throw 0; } finally { jobs.delete(it.id); offDraw?.(); }
}
let offDraw = null;
V.offline = async () => {
  if (!('caches' in window) || !navigator.serviceWorker) { view.innerHTML = `<h1>${t('offline')}</h1><p>${t('noSW')}</p>`; return; }
  view.innerHTML = `<h1>${t('offline')}</h1><p>${t('offIntro')}</p><div id="off"></div><details class="credit"><summary>${t('credits')}</summary>
    <p>${t('stories')}: Storybooks Tanzania / African Storybook, CC BY.</p><p>${t('dict')}: Wiktionary (kaikki.org), CC BY-SA 4.0.</p><p>${t('wordAudio')}: Wikimedia Commons. ${P.credits.map(c => `${esc(c.who)} (${esc(c.license)}, ${c.files})`).join('; ')}</p></details>`;
  const box = $('#off');
  const draw = async only => {
    if (only) { const j = jobs.get(only), el = box.querySelector(`[data-i="${only}"] progress`); if (el && j) { el.value = j.n; return; } }
    const have = await savedSet(), its = items(), est = await navigator.storage?.estimate?.(); if (offDraw !== draw) return;
    const full = i => i.files.every(f => have.has(url(f))), left = its.filter(i => !full(i));
    box.innerHTML = `${left.length ? `<button type="button" class="btn wide" data-all ${jobs.size ? 'disabled' : ''}>${icon('offline')} ${t('saveAll')} (${mb(left.reduce((a, i) => a + i.bytes, 0))})</button>` : ''}<ul class="saves"><li><b>${t('text')}</b><span class="ok">${t('saved')}</span></li>${its.map(i => { const j = jobs.get(i.id); return `<li data-i="${i.id}"><b>${esc(i.name)}</b><small>${mb(i.bytes)}</small>${j ? `<progress max="${j.of}" value="${j.n}" aria-label="${t('saving')}"></progress>` : full(i) ? `<span class="ok">${t('saved')}</span><button type="button" class="link" data-rm="${i.id}">${t('remove')}</button>` : `<button type="button" class="btn quiet" data-sv="${i.id}">${t('save')}</button>`}</li>`; }).join('')}</ul>${est?.usage ? `<p class="credit">${t('used')}: ${mb(est.usage)}</p>` : ''}`;
  };
  offDraw = draw; cleanup = () => offDraw = null;
  box.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const its = items();
    if ('all' in b.dataset) { b.disabled = true; try { for (const i of its) await saveItem(i); } catch {} }
    else if (b.dataset.sv) saveItem(its.find(i => i.id === b.dataset.sv)).catch(() => {});
    else if (b.dataset.rm) { const c = await caches.open(MEDIA); await Promise.all(its.find(i => i.id === b.dataset.rm).files.map(f => c.delete(url(f)))); draw(); } };
  await draw();
};

/* ---------- shell ---------- */
function go(r) { location.hash = '#/' + r; }
function route() {
  cleanup?.(); cleanup = null; stop(); view.onclick = null; if (sheet.open) sheet.close();
  const [r, ...a] = location.hash.slice(2).split('/').map(decodeURIComponent), name = V[r] ? r : 'stories';
  const tab = {story: 'stories', lesson: 'learn', practice: 'learn', sounds: 'learn'}[name] || name;
  document.documentElement.lang = lang; $('#lang').textContent = t('other'); $('#lang').lang = lang === 'sw' ? 'en' : 'sw';
  $('#tabs').innerHTML = ['stories', 'dict', 'learn', 'offline'].map(k => `<a href="#/${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(k)}<span>${t(k)}</span></a>`).join('');
  net(); V[name](...a); scrollTo(0, 0);
}
function net() { $('#net').textContent = navigator.onLine ? '' : t('offNow'); }
document.addEventListener('click', e => { const b = e.target.closest('[data-play]'); if (b) { if (b.classList.contains('playing')) stop(); else play(b.dataset.play, b); } });
$('#lang').onclick = () => { lang = lang === 'sw' ? 'en' : 'sw'; store.set('lang', lang); route(); };
addEventListener('online', net); addEventListener('offline', net); addEventListener('hashchange', route);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
P = await (await fetch(PACK + 'pack.json')).json();
for (const e of P.entries) byId[e.id] = e;
for (const s of P.stories) s.pages.forEach((p, i) => { for (const [w, id] of p.t) if (id && byId[id]) { (byId[id].forms ??= new Set()).add(fold(w)); if (i) { const u = uses[id] ??= []; if (!u.some(x => x[0] === s && x[1] === i)) u.push([s, i]); } } });
route();
