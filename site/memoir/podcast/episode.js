/* One MP3. All links and chapter positions use the episode clock. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const audio = $('sound'), play = $('play'), text = $('text'), pos = $('position');
  if (!audio.canPlayType || !audio.canPlayType('audio/mpeg')) return;
  const chapters = [...document.querySelectorAll('#chapters ol a')];
  const cues = [...text.querySelectorAll('a')];
  const duration = Number(pos.max);
  const storageKey = 'aop.episode.lucas.v1';
  const time = el => Number(el.dataset.start);
  const pad = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const clamp = value => Math.max(0, Math.min(value, duration));
  let saved = {}, savedAt = -1, pending = null, following = true, chapter = -1, cue = -1;
  let dragging = false, initialized = false, stateMsg = 0;
  let requested = null;
  // While WebKit changes the media range it may briefly report a clock of zero.
  function currentTime() {
    if (pending !== null) return pending;
    const t = audio.currentTime;
    if (requested) {
      const age = (performance.now() - requested.when) / 1000;
      if (age < 6 && (audio.seeking || t < requested.target - .12 ||
          t > requested.target + age * audio.playbackRate + .75)) return requested.target;
      if (!audio.seeking && age > .65) requested = null;
    }
    return t;
  }
  try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
  const rate = $('speed');
  if ([...rate.options].some(opt => opt.value === saved.rate)) rate.value = saved.rate;
  function persist(force) {
    const t = currentTime();
    if (!initialized || (!force && Math.abs(savedAt - t) < 4)) return;
    savedAt = t;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ at: audio.ended ? 0 : t, rate: rate.value }));
    } catch {}
  }
  function find(list, t) {
    let lo = 0, hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (time(list[mid]) <= t + .001) lo = mid + 1;
      else hi = mid;
    }
    return lo - 1;
  }
  function center(el) {
    if (!el || el.hidden) return;
    const b = text.getBoundingClientRect(), r = el.getBoundingClientRect();
    text.scrollTop += r.top - b.top - (b.height - r.height) * .38;
  }
  function sync(t, force = false) {
    t = clamp(t);
    if (!dragging) pos.value = t;
    $('played').style.width = t / duration * 100 + '%';
    $('elapsed').textContent = pad(Math.round(t) >= 1505 ? 1505 : t);
    pos.setAttribute('aria-valuetext', $('elapsed').textContent + ' of 25:05');
    const k = Math.max(0, find(chapters, t));
    if (k !== chapter || force) {
      chapters[chapter]?.removeAttribute('aria-current');
      chapters[k].setAttribute('aria-current', 'time');
      $('title').textContent = (t < .1 && !initialized) ? 'Wasabi’s first employee' : chapters[k].querySelector('span').textContent;
      chapter = k;
    }
    let i = find(cues, t);
    if (i >= 0 && t > Number(cues[i].dataset.to)) i = -1;
    if (i !== cue || force) {
      cues[cue]?.removeAttribute('aria-current');
      cues[i]?.setAttribute('aria-current', 'time');
      cue = i;
      if (following && !$('query').value) center(cues[cue]);
    }
  }
  function onAir() {
    play.classList.toggle('on', !audio.paused);
    const label = audio.ended ? 'Replay' : (audio.paused ? 'Play' : 'Pause');
    play.title = label + ' (K)';
    play.setAttribute('aria-label', label + ' episode');
  }
  function clearResume() {
    $('resume').parentNode.hidden = true;
  }
  function trouble() {
    $('problem').hidden = false;
    onAir();
  }
  function start() {
    if (audio.error) audio.load();
    $('problem').hidden = true;
    clearResume();
    audio.playbackRate = Number(rate.value);
    const p = audio.play();
    if (p) p.catch(e => { if (e.name !== 'AbortError') trouble(); });
  }
  function seek(t, listen = false) {
    const target = clamp(t);
    requested = {target, when:performance.now()};
    if (audio.readyState >= 1) {
      pending = null;
      audio.currentTime = target;
    } else {
      pending = target;
      if (audio.preload === 'none' || audio.networkState === 0) audio.load();
    }
    clearResume();
    sync(target, true);
    if (listen) start();
  }
  function fromHash() {
    const m = location.hash.match(/^#t=(\d+(?:\.\d+)?)$/);
    if (!m) return false;
    seek(Number(m[1]));
    return true;
  }
  function follow(on) {
    following = on;
    $('follow').setAttribute('aria-pressed', String(on));
    $('follow').textContent = on ? 'Following' : 'Follow playback';
    if (on) center(cues[cue]);
  }
  function nearPlayer() {
    const b = $('listen').getBoundingClientRect();
    if (b.top > innerHeight * .7 || b.bottom < 0) $('listen').scrollIntoView({block:'nearest'});
  }
  for (const a of document.querySelectorAll('a.jump')) {
    a.href = '#t=' + a.dataset.start;
    a.addEventListener('click', event => {
      if (event.altKey || event.ctrlKey || event.shiftKey || event.metaKey || event.button !== 0) return;
      event.preventDefault();
      if (!$('query').value) follow(true);
      seek(time(a), true);
      try { history.replaceState(null, '', a.hash); } catch {}
      nearPlayer();
    });
  }
  audio.addEventListener('error', trouble);
  audio.addEventListener('loadedmetadata', () => {
    if (pending !== null) seek(pending);
    audio.playbackRate = Number(rate.value);
  });
  audio.addEventListener('play', () => { initialized = true; clearResume(); onAir(); sync(currentTime(),true); });
  audio.addEventListener('playing', () => {
    $('problem').hidden = true;
    onAir();
    if (!dragging) sync(currentTime(),true);
  });
  audio.addEventListener('pause', () => { persist(true); onAir(); });
  audio.addEventListener('ended', () => {
    requested = null;
    sync(duration, true);
    $('title').textContent = 'Continue with chapter 3 in the memoir';
    persist(true);
    onAir();
  });
  audio.addEventListener('timeupdate', () => {
    if (!dragging && pending === null && !audio.ended) sync(currentTime());
    persist(false);
  });
  audio.addEventListener('seeked', () => { if (!dragging) sync(currentTime(), true); });
  window.addEventListener('pagehide', () => persist(true));
  window.addEventListener('hashchange', () => { if (fromHash()) nearPlayer(); });
  play.onclick = () => {
    if (!audio.paused) { audio.pause(); return; }
    if (audio.ended || audio.currentTime >= duration - .02) seek(0);
    start();
  };
  $('back').onclick = () => seek((currentTime()) - 15);
  $('forward').onclick = () => seek((currentTime()) + 15);
  rate.onchange = () => { audio.playbackRate = Number(rate.value); persist(true); };
  pos.oninput = () => { dragging = true; sync(Number(pos.value)); };
  pos.onchange = () => { dragging = false; seek(Number(pos.value)); };
  pos.onblur = pos.onpointercancel = () => { dragging = false; sync(audio.currentTime); };
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const labels = cues.map(a => norm(a.querySelector('b').textContent));
  const lines = cues.map(a => norm(a.querySelector('span').lastChild.textContent));
  const input = $('query');
  function filter() {
    const key = norm(input.value);
    let n = 0;
    for (let i=0; i<cues.length; i++) {
      const words = lines[i];
      let ok = !key || (labels[i] + ' ' + words).includes(key);
      if (!ok && i+1<lines.length && labels[i] === labels[i+1]) {
        const at = (words + ' ' + lines[i+1]).indexOf(key);
        ok = at >= 0 && at < words.length;
      }
      cues[i].hidden = !ok;
      if (ok) n++;
    }
    text.classList.toggle('matches', !!key);
    $('follow').hidden = !!key;
    $('count').textContent = key ? String(n) + (n === 1 ? ' match' : ' matches') : '';
    $('nothing').hidden = !!n;
    text.scrollTop = 0;
    if (!key) follow(true);
  }
  input.oninput = filter;
  input.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); input.value = ''; filter(); }
    if (e.key === 'Enter') { e.preventDefault(); cues.find(a => !a.hidden)?.click(); }
  };
  for (const kind of ['wheel','touchstart','pointerdown']) {
    text.addEventListener(kind, () => follow(false), {passive:true});
  }
  text.addEventListener('keydown', e => {
    if (['PageUp','PageDown','ArrowDown','ArrowUp','End','Home','Tab'].includes(e.key)) follow(false);
  });
  $('follow').onclick = () => follow(!following);
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey ||
        e.target.closest('a,input,select,textarea,[contenteditable]')) return;
    if (e.key.toLowerCase()==='k' || (e.key===' ' && !e.target.closest('button'))) {
      e.preventDefault(); play.click();
    } else if (e.key==='/') {
      e.preventDefault(); input.focus(); input.select();
    } else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault(); $(e.key==='ArrowLeft' ? 'back' : 'forward').click();
    }
  });
  async function copy(address, message, target) {
    let success = false;
    try {
      await navigator.clipboard.writeText(address); success = true;
    } catch {}
    target.hidden = false;
    target.textContent = success ? message : address;
    if (!success) {
      const r = document.createRange();
      r.selectNodeContents(target);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
    if (target === $('status')) {
      clearTimeout(stateMsg);
      stateMsg = setTimeout(() => { target.hidden = true; }, success ? 2600 : 12000);
    }
  }
  $('share').onclick = () => {
    const url = new URL(document.querySelector('link[rel=canonical]').href);
    const t = Math.floor(currentTime());
    url.hash = 't=' + t;
    copy(url.href, 'Copied link to ' + pad(t), $('status'));
  };
  $('copy').onclick = () => copy(
    new URL('feed.xml',document.querySelector('link[rel=canonical]').href).href,
    'RSS link copied.', $('copied')
  );
  if (!fromHash()) {
    sync(0,true);
    if (saved.at > 8 && saved.at < duration-7) {
      $('resume').textContent = 'Resume at ' + pad(saved.at);
      $('resume').parentNode.hidden = false;
      $('resume').onclick = () => seek(saved.at,true);
    }
  }
  if (audio.error) trouble();
  audio.controls = false;
  $('custom').hidden = $('copy').hidden = $('search').hidden = $('follow').hidden = false;
})();
