// The poster and chapter links work without JavaScript or an embedded player.
const screenArea = document.getElementById('screen');
const youtube = document.getElementById('youtube');
const videoId = new URL(youtube.href).pathname.slice(1);

function watch(event) {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();

  const link = event.currentTarget;
  const start = new URL(link.href).searchParams.get('t') || '0';
  const params = new URLSearchParams({ start, autoplay: '1', playsinline: '1', rel: '0' });
  const player = document.createElement('iframe');
  player.title = document.getElementById('title').textContent;
  player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  player.allowFullscreen = true;
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  player.src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?' + params;
  youtube.href = link.href;
  screenArea.closest('article').classList.add('playing');
  screenArea.replaceChildren(player);
  player.focus({ preventScroll: true });
  screenArea.scrollIntoView({ block: 'start' });
}

document.querySelectorAll('#play, #chapters + ol a').forEach(link => {
  link.addEventListener('click', watch);
});
