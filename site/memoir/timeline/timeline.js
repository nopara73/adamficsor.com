(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const list = $('stories');
  const stories = Array.from(list.children);
  const go = $('go');
  const controls = document.querySelector('.controls');
  const chapters = [0, 617.85, 1773.708, 2377.382, 3393.481, 4372.239];
  const mmss = t => {
    const s = Math.max(0, Math.floor(t));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const start = row => Number(row.dataset.start);
  function order(heard, announce) {
    list.classList.toggle('as-heard', heard);
    $('dated').setAttribute('aria-pressed', String(!heard));
    $('heard').setAttribute('aria-pressed', String(heard));
    $('go').setAttribute('aria-label', heard ? 'Jump to a chapter' : 'Jump to a year');
    go.replaceChildren(new Option(heard ? 'Chapter' : 'Year', ''));
    const used = new Set();
    const inOrder = [...stories].sort((x, y) => heard ? start(x) - start(y) : Number(x.dataset.n) - Number(y.dataset.n));
    for (const row of inOrder) {
      list.append(row);
      const year = row.querySelector('.when span').textContent.match(/\d{4}/)[0];
      const key = heard ? 'Ch. ' + chapters.filter(t => start(row) >= t).length : year;
      if (!used.has(key)) {
        go.add(new Option(key, row.id));
        used.add(key);
      }
    }
    if (announce) {
      $('notice').textContent = heard ? 'In listening order.' : 'In date order.';
      const y = controls.getBoundingClientRect().top;
      if (y < 2) window.scrollTo({top: window.scrollY + list.getBoundingClientRect().top - controls.offsetHeight});
    }
  }
  go.addEventListener('change', () => {
    const id = go.value;
    if (!id) return;
    const row = $(id);
    if (location.hash === '#' + id) row.scrollIntoView({block: 'start'});
    else location.hash = id;
    row.querySelector('.when a').focus({preventScroll: true});
    go.value = '';
  });
  $('dated').addEventListener('click', () => order(false, true));
  $('heard').addEventListener('click', () => order(true, true));
  order(false, false);
  controls.hidden = false;

  const audio = $('audio'), dock = $('dock'), seek = $('seek'), toggle = $('toggle');
  const problem = $('problem');
  let selected = null, activeButton = null, a = 0, b = 0, pending = 0, timer = 0, raf = 0, jumpTo = 0;
  function paint(on) {
    if (!activeButton) return;
    activeButton.classList.toggle('active', on);
    toggle.classList.toggle('active', on);
    toggle.setAttribute('aria-label', on ? 'Pause excerpt' : 'Play excerpt');
    const label = activeButton.querySelector('span:nth-child(3)').textContent;
    activeButton.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + label + ', ' + mmss(Math.round(b-a)));
  }
  function stopClock() {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
  }
  function display(now) {
    if (!selected) return;
    const n = Math.max(0, Math.min(now - a, b - a));
    seek.value = n;
    const value = mmss(n) + ' / ' + mmss(Math.round(b - a));
    $('more').href = '../#t=' + (Math.round((a + n) * 1000) / 1000);
    if ($('elapsed').textContent !== value) $('elapsed').textContent = value;
    seek.setAttribute('aria-valuetext', value);
  }
  function pause() {
    stopClock();
    audio.pause();
    paint(false);
  }
  function done() {
    pause();
    display(a);
    $('more').href = '../#t=' + b;
    jumpTo = a;
    $('notice').textContent = 'End of excerpt.';
  }
  function tick() {
    if (!selected || audio.paused) return;
    const t = audio.currentTime;
    if (t >= b - .012) { done(); return; }
    if (t >= a - .1) display(t);
    raf = requestAnimationFrame(tick);
  }
  function arm() {
    stopClock();
    if (audio.paused || !selected) return;
    const remaining = (b - audio.currentTime) * 1000;
    if (remaining <= 12) { done(); return; }
    timer = setTimeout(arm, remaining + 1);
    tick();
  }
  function close() {
    pending++;
    pause();
    dock.hidden = true;
    document.body.classList.remove('listening');
    selected = activeButton = null;
    jumpTo = 0;
  }
  function error() {
    if (!selected) return;
    problem.querySelector('a').href = '../#t=' + a;
    close();
    problem.hidden = false;
  }
  function play() {
    if (!selected) return;
    const id = ++pending;
    if (jumpTo || audio.currentTime < a || audio.currentTime >= b - .02) {
      audio.currentTime = jumpTo || a;
      jumpTo = 0;
    }
    paint(true);
    audio.play().then(() => {
      if (id === pending && selected) arm();
    }).catch(e => {
      if (e.name !== 'AbortError' && id === pending) error();
    });
  }
  function switchState() {
    if (audio.paused) play();
    else {
      pending++;
      pause();
    }
  }
  function load(row, btn) {
    problem.hidden = true;
    if (selected === row) { switchState(); return; }
    close();
    if (!audio.hasAttribute('src')) audio.src = '../audio/awaiting-other-participants.mp3';
    selected = row;
    activeButton = btn;
    a = start(row);
    b = Number(row.dataset.end);
    jumpTo = a;
    seek.max = String(b - a);
    display(a);
    $('anchor').textContent = row.querySelector('h2').textContent;
    $('anchor').href = '#' + row.id;
    $('more').href = '../#t=' + a;
    $('notice').textContent = 'Playing ' + $('anchor').textContent;
    document.body.classList.add('listening');
    dock.hidden = false;
    play();
  }
  for (const row of stories) {
    const b = row.querySelector('[data-snippet]');
    b.addEventListener('click', () => load(row, b));
    b.hidden = false;
  }
  audio.addEventListener('loadedmetadata', () => {
    if (selected && (audio.currentTime < a - .15 || audio.currentTime > b)) audio.currentTime = a;
  });
  audio.addEventListener('timeupdate', () => {
    if (!selected || audio.seeking || audio.paused) return;
    if (audio.currentTime >= b - .01) done();
  });
  audio.addEventListener('playing', () => { if (selected) { paint(true); arm(); } });
  audio.addEventListener('pause', () => { if (audio.paused) { stopClock(); paint(false); } });
  audio.addEventListener('seeked', arm);
  audio.addEventListener('error', error);
  audio.addEventListener('ended', done);
  $('preview').addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (selected !== $('test') || audio.paused) $('test').querySelector('[data-snippet]').click();
  });
  toggle.addEventListener('click', switchState);
  $('stop').addEventListener('click', () => {
    activeButton?.focus({preventScroll:true});
    close();
  });
  seek.addEventListener('input', () => {
    if (!selected) return;
    jumpTo = 0;
    stopClock();
    const t = Math.min(b - .018, a + Number(seek.value));
    audio.currentTime = t;
    display(t);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!dock.hidden) $('stop').click();
      problem.hidden = true;
    }
  });
  window.addEventListener('pagehide', close);
})();
