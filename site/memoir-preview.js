const cinema = document.getElementById('cinema');
const player = cinema.querySelector('iframe');
const poster = document.querySelector('.memoir .poster');

// The cover links directly to YouTube without dialog support or JavaScript.
if (cinema.showModal) {
  poster.addEventListener('click', event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    cinema.showModal();
    player.src = 'https://www.youtube-nocookie.com/embed' + poster.pathname + '?autoplay=1&playsinline=1&rel=0';
  });
  cinema.addEventListener('click', event => {
    if (event.target === cinema) cinema.close();
  });
  cinema.addEventListener('close', () => player.removeAttribute('src'));
}
