// Keep one native audio element for the full recording, including lock-screen playback.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const audio = $('recording');
  const seek = $('seek');
  const duration = Number(seek.max);
  const play = $('play');
  const now = $('now');
  const speed = $('speed');
  const area = $('wave');
  const chapters = Array.from(document.querySelectorAll('a.chapter'));
  const passages = Array.from(document.querySelectorAll('.part a[data-time]'));
  const title = i => chapters[i].querySelector('strong').textContent;
  const chapterTime = i => Number(chapters[i].dataset.time);
  const key = 'aop.memoir.7';
  const clamp = t => Math.min(duration, Math.max(0, t));
  const pad = n => String(n).padStart(2, '0');
  const stamp = t => {
    const secs = Math.floor(t);
    const mins = Math.floor(secs / 60);
    return (mins < 60 ? mins : Math.floor(mins / 60) + ':' + pad(mins % 60)) + ':' + pad(secs % 60);
  };
  const queryTime = () => {
    const match = location.hash.match(/^#t=(\d+(?:\.\d+)?)$/);
    if (match) return clamp(Number(match[1]));
    const ch = location.hash.match(/^#chapter-([1-6])$/);
    return ch ? chapterTime(Number(ch[1]) - 1) : null;
  };

  // A timestamp shared by a friend takes precedence over the saved position on this device.
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  if (Array.from(speed.options).some(o => o.value === saved.rate)) speed.value = saved.rate;
  const linkTime = queryTime();
  const resume = Number.isFinite(saved.time) && saved.time > 4 && saved.time < duration - 2;
  let position = linkTime ?? (resume ? saved.time : 0);
  let pending = position || null;
  let current = -1;
  let passage = -1;
  let lastSaved = -1;
  let landing = null;
  let loadingTimer, feedbackTimer;
  let scrubbing = false;
  let session;
  let playbackRequest = 0;
  let hasPlayed = false;
  $('restart').hidden = position < 2;
  const store = () => {
    if (movieMode || (!hasPlayed && linkTime !== null)) return;
    lastSaved = position;
    const time = position >= duration - 1 ? 0 : position;
    try { localStorage.setItem(key, JSON.stringify({ time, rate: speed.value })); } catch {}
  };
  const at = (entries, time) => {
    let lo = 0, hi = entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (Number(entries[mid].dataset.time) <= time + 0.012) lo = mid + 1;
      else hi = mid;
    }
    return Math.max(0, lo - 1);
  };
  function mediaTitle() {
    if (!session || !window.MediaMetadata) return;
    try {
      session.metadata = new MediaMetadata({
        title: title(current), artist: 'Ádám Ficsór', album: 'Awaiting Other Participants',
        artwork: [{ src: new URL('cover.jpg', location.href).href, sizes: '830x830', type: 'image/jpeg' }]
      });
    } catch {}
  }
  function draw(t) {
    position = clamp(t);
    if (!movieMode) markTime(position);
    if (!scrubbing) seek.value = position;
    const time = stamp(position);
    $('elapsed').textContent = time;
    area.style.setProperty('--progress', (100 * position / duration) + '%');
    const ch = at(chapters, position);
    if (ch !== current) {
      if (current >= 0) chapters[current].removeAttribute('aria-current');
      current = ch;
      chapters[current].setAttribute('aria-current', 'true');
      now.textContent = pad(ch + 1) + ' · ' + title(ch);
      now.href = '#chapter-' + (ch + 1);
      mediaTitle();
    }
    seek.setAttribute('aria-valuetext', time + ' of 1:17:05, ' + title(ch));
    const cue = at(passages, position);
    if (cue !== passage) {
      if (passage >= 0) passages[passage].removeAttribute('aria-current');
      passage = cue;
      passages[passage].setAttribute('aria-current', 'true');
    }
  }

  // On iOS a start position may need applying again when metadata becomes available.
  function moveTo(t) {
    draw(t);
    pending = position;
    if (audio.readyState >= 1) {
      try {
        landing = { time:position, start:performance.now() };
        audio.currentTime = position;
        pending = null;
      } catch { landing = null; }
    }
  }
  function loading(active) {
    clearTimeout(loadingTimer);
    play.classList.remove('loading');
    if (active) loadingTimer = setTimeout(() => play.classList.toggle('loading', !audio.paused), 340);
  }
  function state() {
    const running = !audio.paused && !audio.ended;
    play.classList.toggle('running', running);
    play.title = running ? 'Pause' : position >= duration - 0.1 ? 'Replay' : 'Play';
    play.setAttribute('aria-label', play.title);
    if (!running) loading(false);
    if (session) session.playbackState = running ? 'playing' : 'paused';
  }
  function fail() {
    loading(false);
    state();
    $('problem').hidden = false;
  }
  function start() {
    const id = ++playbackRequest;
    $('problem').hidden = true;
    $('restart').hidden = true;
    if (audio.error) { pending = position; audio.load(); }
    if (position >= duration - 0.1) moveTo(0);
    audio.playbackRate = Number(speed.value);
    const promise = audio.play();
    if (promise) promise.catch(error => {
      if (id === playbackRequest && error.name !== 'AbortError') fail();
    });
  }
  function pause() { playbackRequest++; audio.pause(); }
  function toggle() { if (audio.paused) start(); else pause(); }
  function step(offset) { moveTo(position + offset); }
  audio.addEventListener('loadedmetadata', () => {
    if (pending !== null) moveTo(pending);
    audio.playbackRate = Number(speed.value);
  });
  audio.addEventListener('canplay', () => {
    if (pending !== null) moveTo(pending);
    loading(false);
  });
  audio.addEventListener('play', state);
  audio.addEventListener('playing', () => {
    hasPlayed = true;
    $('problem').hidden = true;
    loading(false);
    state();
  });
  audio.addEventListener('pause', () => { state(); store(); });
  audio.addEventListener('waiting', () => loading(true));
  audio.addEventListener('error', fail);
  audio.addEventListener('ended', () => { draw(duration); state(); store(); });
  audio.addEventListener('timeupdate', () => {
    if (movieMode) return;
    if (!scrubbing && pending === null && !audio.seeking) {
      // WebKit can emit a late event at the old position or at zero after a seek.
      // Keep the selected chapter visible while the new range starts buffering.
      const clock = audio.currentTime;
      if (landing) {
        const delay = (performance.now() - landing.start) / 1000;
        const offset = clock - landing.time;
        if (delay < 3 && (offset < -0.012 || offset > delay * audio.playbackRate + 0.1)) return;
        landing = null;
      }
      draw(clock);
      if (Math.abs(position - lastSaved) > 5) store();
    }
  });
  play.addEventListener('click', toggle);
  $('back').addEventListener('click', () => step(-15));
  $('forward').addEventListener('click', () => step(15));
  $('restart').addEventListener('click', () => {
    moveTo(0);
    play.focus({ preventScroll:true });
    $('restart').hidden = true;
    store();
  });
  speed.addEventListener('change', () => {
    audio.playbackRate = Number(speed.value);
    store();
  });
  // Only seek once on release, to avoid firing a series of range requests during a drag.
  seek.addEventListener('input', () => { scrubbing = true; draw(Number(seek.value)); });
  function finishSeek() {
    if (!scrubbing) return;
    scrubbing = false;
    moveTo(Number(seek.value));
    store();
    state();
  }
  ['change','blur','pointercancel'].forEach(event => seek.addEventListener(event, finishSeek));
  seek.addEventListener('keydown', e => {
    const deltas = { ArrowRight:5, ArrowUp:5, ArrowLeft:-5, ArrowDown:-5, PageUp:60, PageDown:-60 };
    if (Object.hasOwn(deltas,e.key)) {
      e.preventDefault(); step(deltas[e.key]);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault(); moveTo(e.key === 'Home' ? 0 : duration);
    }
  });
  seek.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const rect = seek.getBoundingClientRect();
    const x = e.clientX - rect.left;
    $('hint').hidden = false;
    $('hint').textContent = stamp(clamp(duration * x / rect.width));
    $('hint').style.left = Math.min(rect.width - 25,Math.max(25,x)) + 'px';
  });
  seek.addEventListener('pointerleave', () => { $('hint').hidden = true; });
  for (const link of document.querySelectorAll('a[data-time]')) {
    link.href = '#t=' + link.dataset.time;
    link.addEventListener('click', event => {
      if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (movieMode) { playFilm(Number(link.dataset.time)); return; }
      moveTo(Number(link.dataset.time));
      start();
    });
  }
  // Jumping to the active row should not restart the chapter.
  now.addEventListener('click', e => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    chapters[current].scrollIntoView({block:'center'});
    chapters[current].focus({preventScroll:true});
  });
  window.addEventListener('pagehide', store);
  document.addEventListener('visibilitychange', () => { if (document.hidden) store(); });
  $('share').addEventListener('click', async () => {
    const url = new URL(location.href);
    const time = position;
    url.search = '';
    url.hash = 't=' + Math.round(time * 1000) / 1000;
    const fallback = $('share-url');
    try {
      await navigator.clipboard.writeText(url.href);
      clearTimeout(feedbackTimer);
      $('feedback').textContent = 'Link copied · ' + stamp(time);
      $('feedback').hidden = false;
      feedbackTimer = setTimeout(() => { $('feedback').hidden = true; }, 2800);
    } catch {
      fallback.value = url.href;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
    }
  });
  $('share-url').addEventListener('blur', () => { $('share-url').hidden = true; });
  if ('mediaSession' in navigator) {
    session = navigator.mediaSession;
    const actions = {
      play:start, pause, seekbackward: event => step(-(event.seekOffset || 15)),
      seekforward: event => step(event.seekOffset || 15),
      seekto: event => moveTo(event.seekTime),
      previoustrack: () => moveTo(chapterTime(Math.max(0,current - 1))),
      nexttrack: () => moveTo(chapterTime(Math.min(chapters.length - 1,current + 1)))
    };
    for (const [name, fn] of Object.entries(actions)) {
      try { session.setActionHandler(name,fn); } catch {}
    }
  }
  // The film and audio follow the same clock. Links already sent to listeners
  // (#t=...) always open audio. New film links carry #watch=... instead.
  const movie = $('watch'), poster = $('play-film'), screen = $('projection');
  const headphones = $('choose-audio'), watchLink = $('youtube');
  const filmId = 'oYGd-CCFv9g';
  const filmKey = 'aop.film.1';
  const chapterLinks = document.querySelectorAll('a[data-time]');
  let video = null, movieMode = true, movieTime = 0, videoReady = false;
  let videoPoll, movieMessage, videoTimeout, started = false;
  const readMovieTime = () => {
    const match = location.hash.match(/^#watch=(\d+(?:\.\d+)?)$/);
    return match ? clamp(Number(match[1])) : null;
  };
  const direct = () => 'https://youtu.be/' + filmId +
    (movieTime >= 1 ? '?t=' + Math.floor(movieTime) : '');
  const movieURL = time => '#watch=' + Math.floor(time * 1000) / 1000;
  const plainClick = e => !(e.button || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey);
  function notice(message) {
    $('cinema-note').textContent = message;
    $('cinema-note').hidden = !message;
  }
  function markTime(time) {
    movieTime = clamp(time);
    watchLink.href = poster.href = direct();
    $('rewind-film').hidden = !movieMode || movieTime < 2;
    $('film-cta').textContent = movieTime >= 2 ? 'Watch from ' + stamp(movieTime) : 'Watch the film';
    if (movieMode) draw(movieTime);
  }
  function rememberVideo() {
    if (!movieMode || !started) return;
    try { localStorage.setItem(filmKey, String(movieTime >= duration - 2 ? 0 : movieTime)); } catch {}
  }
  function trackMovie() {
    if (!videoReady || !movieMode || !started) return;
    const currentTime = video.getCurrentTime();
    if (!Number.isFinite(currentTime)) return;
    markTime(currentTime);
    rememberVideo();
  }
  function clearVideo() {
    clearInterval(videoPoll);
    clearTimeout(videoTimeout);
    if (video?.destroy) video.destroy();
    video = null;
    videoReady = started = false;
    screen.replaceChildren();
    screen.hidden = true;
    poster.hidden = false;
    document.body.classList.remove('movie-open');
  }
  function chooseMode(film) {
    movieMode = film;
    $('listen').hidden = film;
    $('back-to-player').href = film ? '#watch' : '#listen';
    document.documentElement.classList.toggle('film-mode', film);
    $('link-film').hidden = !film;
    $('rewind-film').hidden = !film || movieTime < 2;
    headphones.querySelector('span').textContent = film ? 'Listen instead' : 'Audio player';
    for (const a of chapterLinks) {
      a.href = (film ? '#watch=' : '#t=') + a.dataset.time;
      if (a.classList.contains('photo-link')) {
        const label = a.getAttribute('aria-label').replace(/^(Listen to|Watch) /,'');
        a.setAttribute('aria-label', (film ? 'Watch ' : 'Listen to ') + label);
      }
    }
    notice('');
    $('url-film').hidden = true;
  }
  function showAudio(time, run) {
    if (movieMode) {
      rememberVideo();
      clearVideo();
      chooseMode(false);
    }
    moveTo(time);
    markTime(time);
    $('restart').hidden = time < 2;
    if (run) start();
    $('listen').scrollIntoView({ block:'nearest' });
  }
  function fallbackMovie() {
    clearVideo();
    notice('If the film won’t load here, open it on YouTube or listen to the audio.');
  }
  function bindPlayer() {
    const frame = $('film-frame');
    if (!frame || video || !window.YT?.Player) return;
    video = new window.YT.Player(frame, { events:{
      onReady: event => {
        if (event.target !== video) return;
        clearTimeout(videoTimeout);
        videoReady = true;
        notice('');
      },
      onStateChange: event => {
        if (event.target !== video) return;
        clearInterval(videoPoll);
        if (event.data === 1) {
          started = true;
          notice('');
          videoPoll = setInterval(trackMovie, 750);
        } else if (event.data === 2) {
          trackMovie();
        } else if (event.data === 0) {
          markTime(0);
          rememberVideo();
          started = false;
        }
      },
      onError: event => { if (event.target === video) fallbackMovie(); }
    }});
  }
  function playFilm(time) {
    if (!movieMode) {
      pause();
      chooseMode(true);
    }
    markTime(time);
    notice('');
    if (videoReady) {
      started = false;
      clearInterval(videoPoll);
      video.seekTo(movieTime, true);
      video.playVideo();
      // Some browsers keep state PLAYING during a seek.
      clearInterval(videoPoll);
      videoPoll = setInterval(() => {
        if (video?.getPlayerState() === 1) { started = true; trackMovie(); }
      }, 750);
    } else {
      clearVideo();
      const frame = document.createElement('iframe');
      frame.id = 'film-frame';
      frame.title = 'Awaiting Other Participants — Ádám Ficsór';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      const params = new URLSearchParams({
        autoplay:'1', playsinline:'1', enablejsapi:'1', origin:location.origin,
        start:String(Math.floor(movieTime)), rel:'0'
      });
      frame.src = 'https://www.youtube-nocookie.com/embed/' + filmId + '?' + params;
      poster.hidden = true;
      screen.hidden = false;
      screen.replaceChildren(frame);
      document.body.classList.add('movie-open');
      if (window.YT?.Player) bindPlayer();
      else if (!$('video-api')) {
        window.onYouTubeIframeAPIReady = bindPlayer;
        const script = document.createElement('script');
        script.id = 'video-api';
        script.src = 'https://www.youtube.com/iframe_api';
        script.onerror = () => script.remove();
        document.head.append(script);
      }
      videoTimeout = setTimeout(() => {
        if (!videoReady && movieMode) notice('You can also open the film on YouTube or switch to audio.');
      }, 12000);
    }
    screen.scrollIntoView({block:'start'});
  }
  poster.addEventListener('click', e => {
    if (!plainClick(e)) return;
    e.preventDefault();
    playFilm(movieMode ? movieTime : position);
  });
  headphones.addEventListener('click', e => {
    if (!plainClick(e)) return;
    e.preventDefault();
    if (movieMode) {
      trackMovie();
      showAudio(movieTime, true);
    } else {
      $('listen').scrollIntoView({block:'nearest'});
      if (audio.paused) start();
    }
  });
  $('rewind-film').addEventListener('click', () => playFilm(0));
  $('link-film').addEventListener('click', async () => {
    trackMovie();
    const url = new URL(movieURL(movieTime), location.href);
    url.search = '';
    try {
      await navigator.clipboard.writeText(url.href);
      clearTimeout(movieMessage);
      $('link-film').textContent = 'Copied · ' + stamp(movieTime);
      movieMessage = setTimeout(() => { $('link-film').textContent = 'Copy link'; }, 2400);
    } catch {
      const input = $('url-film');
      input.value = url.href;
      input.hidden = false;
      input.focus();
      input.select();
    }
  });
  $('url-film').addEventListener('blur', () => { $('url-film').hidden = true; });
  window.addEventListener('pagehide', rememberVideo);
  function movieRoute(initial) {
    const t = readMovieTime();
    if (location.hash === '#watch' && !initial && movieMode) return;
    if (t !== null || location.hash === '#watch') {
      if (!initial && videoReady) { playFilm(t ?? 0); return; }
      if (!movieMode) pause();
      chooseMode(true);
      markTime(t ?? 0);
      if (!initial) movie.scrollIntoView({block:'start'});
    } else if (location.hash.startsWith('#t=') || location.hash === '#listen') {
      if (initial) {
        chooseMode(false);
        markTime(position);
      } else {
        showAudio(queryTime() ?? (movieMode ? movieTime : position), false);
      }
    } else if (initial) {
      let resumeAt = 0;
      try { resumeAt = Number(localStorage.getItem(filmKey)); } catch {}
      chooseMode(true);
      markTime(linkTime ?? (Number.isFinite(resumeAt) && resumeAt < duration - 2 ? resumeAt : 0));
    } else if (queryTime() !== null) {
      if (movieMode) playFilm(queryTime());
      else showAudio(queryTime(), false);
    }
  }
  movieRoute(true);
  window.addEventListener('hashchange', () => movieRoute(false));
  draw(position);
  state();
  audio.hidden = true;
  $('controls').hidden = false;
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(([entry]) => $('listen').classList.toggle('stuck', !entry.isIntersecting));
    obs.observe(document.querySelector('.intro'));
  }

  // The photograph links still open the originals without dialog support.
  const viewer = $('viewer');
  if (!viewer || !viewer.showModal) return;
  const frames = Array.from(document.querySelectorAll('.gallery .frame'));
  const full = document.createElement('img');
  full.id = 'full-photo';
  viewer.prepend(full);
  let active = 0;
  function show(index) {
    active = (index + frames.length) % frames.length;
    const link = frames[active];
    const photo = link.querySelector('img');
    full.alt = photo.alt;
    full.src = link.href;
    $('photo-title').textContent = link.dataset.title || link.closest('figure').querySelector('h3').textContent;
  }
  frames.forEach((link,i) => {
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click', e => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      show(i);
      viewer.showModal();
    });
  });
  $('close-photo').addEventListener('click', () => viewer.close());
  $('next').addEventListener('click', () => show(active + 1));
  $('previous').addEventListener('click', () => show(active - 1));
  viewer.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    show(active + (e.key === 'ArrowRight' ? 1 : -1));
  });
  viewer.addEventListener('click', e => {
    if (e.target === viewer) viewer.close();
  });
})();
