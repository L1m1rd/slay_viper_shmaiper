(() => {
  'use strict';
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function render(person, selfCover) {
    const name = getParticipantName(person);
    const video = getParticipantVideo(person);
    const photo = getParticipantPhoto(person);
    const photos = Array.isArray(person.photos) && person.photos.length ? person.photos : [photo];
    const gallery = !video && photos.length > 1;
    const label = escape(name);
    const media = video
      ? `<video src="${escape(video)}"${photo ? ` poster="${escape(photo)}"` : ''} controls playsinline preload="metadata" onloadedmetadata="fitNomineeVideo(this)" onplaying="this.parentElement.classList.add('is-playing')" onpause="this.parentElement.classList.remove('is-playing')" onended="this.parentElement.classList.remove('is-playing')" aria-label="${label}"></video><button class="video-play" type="button" aria-label="Смотреть видео: ${label}" onclick="playNomineeVideo(this)"><span aria-hidden="true">▶</span></button>`
      : `<img src="${escape(photos[0])}" alt="${label}${gallery ? ` — фото 1 из ${photos.length}` : ''}" loading="lazy">`;
    return `<div class="media-frame nominee-media${video ? ' video-frame' : ''}${gallery ? ' nominee-gallery' : ''}"${gallery ? ` data-photos="${encodeURIComponent(JSON.stringify(photos))}" data-index="0" data-name="${label}" tabindex="0" role="region" aria-label="Фотографии: ${label}"` : ''}>
      ${media}
      ${gallery ? `<button class="gallery-arrow gallery-prev" type="button" aria-label="Предыдущее фото: ${label}" onclick="SlayNomineeGallery.step(this, -1)">‹</button><button class="gallery-arrow gallery-next" type="button" aria-label="Следующее фото: ${label}" onclick="SlayNomineeGallery.step(this, 1)">›</button><span class="gallery-counter" aria-live="polite" aria-atomic="true">1 / ${photos.length}</span>` : ''}
      ${selfCover ? `<div class="self-vote-cover" role="note">${selfCover}</div>` : ''}
    </div>`;
  }
  function step(target, direction) {
    const frame = target.closest('.nominee-gallery');
    if (!frame || frame.querySelector('.self-vote-cover')) return;
    const photos = JSON.parse(decodeURIComponent(frame.dataset.photos));
    const index = (Number(frame.dataset.index) + direction + photos.length) % photos.length;
    frame.dataset.index = index;
    const image = frame.querySelector('img');
    image.src = photos[index];
    image.alt = `${frame.dataset.name} — фото ${index + 1} из ${photos.length}`;
    frame.querySelector('.gallery-counter').textContent = `${index + 1} / ${photos.length}`;
  }
  document.addEventListener('keydown', event => {
    if (!event.target.matches('.nominee-gallery')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.target, event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  let touch = null;
  document.addEventListener('touchstart', event => {
    const frame = event.target.closest('.nominee-gallery');
    touch = frame && event.touches.length === 1 ? {frame, x:event.touches[0].clientX, y:event.touches[0].clientY} : null;
  }, {passive:true});
  document.addEventListener('touchend', event => {
    const start = touch;
    touch = null;
    if (!start || !event.changedTouches.length) return;
    const dx = event.changedTouches[0].clientX - start.x;
    const dy = event.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) step(start.frame, dx < 0 ? 1 : -1);
  }, {passive:true});
  document.addEventListener('touchcancel', () => {touch = null;}, {passive:true});
  window.SlayNomineeGallery = {render, step};
})();
