const {themes, featured} = THEME_CATALOG;
const byId = new Map(themes.map(theme => [theme.id, theme]));
const featuredThemes = featured.map(id => byId.get(id));
const featuredIds = new Set(featured);
const gallery = {
  count: document.querySelector('#result-count'),
  grid: document.querySelector('#theme-grid'),
  empty: document.querySelector('#result-empty'),
  search: document.querySelector('#theme-search'),
};
const detail = {
  dialog: document.querySelector('#theme-dialog'),
  title: document.querySelector('#detail-title'),
  group: document.querySelector('#detail-group'),
  description: document.querySelector('#detail-description'),
  image: document.querySelector('#detail-image'),
  device: document.querySelector('.detail-device'),
  credit: document.querySelector('#preview-credit'),
  retry: document.querySelector('#retry-preview'),
  buttons: [...document.querySelectorAll('#preview-controls button')],
  tabs: document.querySelector('#preview-tabs'),
};
const exhibit = {
  title: document.querySelector('#feature-title'),
  deck: document.querySelector('#theme-deck'),
  play: document.querySelector('#play-feature'),
  status: document.querySelector('#feature-status'),
  index: document.querySelector('#feature-index'),
};
const screens = {home: 'home screen', widgets: 'widget page', news: 'news page'};
let featureIndex = 0;
let featureTimer = null;
let shownTheme = null;
let previousFocus = null;
let galleryStyle = 0;

const simplify = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const index = new Map(themes.map(theme =>
  [theme.id, simplify([theme.title, theme.group, theme.description, ...theme.tags].join(' '))]
));

function loadPreview(image, path, alt = '', onState = () => {}) {
  const original = new URL(path, document.baseURI);
  const frame = image.parentElement;
  let retried = false;
  const show = state => {
    frame.dataset.previewState = state;
    onState(state);
  };
  image.alt = alt;
  image.onload = () => show('ready');
  image.onerror = () => {
    if (retried) {
      show('failed');
      return;
    }
    retried = true;
    const retry = new URL(original);
    retry.searchParams.set('retry', String(Date.now()));
    image.src = retry.href;
  };
  show('loading');
  image.src = original.href;
  if (image.complete && image.naturalWidth > 0) show('ready');
}

function createCard(theme) {
  const button = document.createElement('button');
  button.className = 'theme-card';
  button.type = 'button';
  button.setAttribute('aria-label', 'Preview ' + theme.title);
  const label = document.createElement('span');
  label.className = 'card-label';
  const name = document.createElement('span');
  name.className = 'card-title';
  name.textContent = theme.title;
  const group = document.createElement('span');
  group.className = 'card-group';
  group.textContent = theme.group;
  label.append(name, group);

  const mat = document.createElement('span');
  mat.className = 'theme-mat';
  const image = document.createElement('img');
  image.width = 539;
  image.height = 1211;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.alt = '';
  mat.append(image);
  loadPreview(image, theme.previews.home);
  button.append(mat, label);
  button.addEventListener('click', () => openTheme(theme));
  return button;
}

function renderGallery() {
  const tokens = simplify(gallery.search.value.trim()).split(/\s+/).filter(Boolean);
  const matched = themes.filter(theme => {
    const illustrated = theme.group === 'Illustrated';
    const matchesStyle = galleryStyle === 0 || (galleryStyle === 1 ? illustrated : !illustrated);
    return matchesStyle && tokens.every(word => index.get(theme.id).includes(word));
  });
  gallery.grid.replaceChildren(...matched.map(createCard));
  gallery.count.textContent = matched.length + (matched.length === 1 ? ' theme' : ' themes');
  gallery.empty.hidden = matched.length !== 0;
}
gallery.search.addEventListener('input', renderGallery);
const styleControl = document.querySelector('#theme-style');
styleControl.addEventListener('change', event => {
  galleryStyle = event.detail.index;
  renderGallery();
});
document.querySelector('#reset-filter').addEventListener('click', () => {
  gallery.search.value = '';
  renderGallery();
  gallery.search.focus();
});

document.querySelector('#browse-themes').addEventListener('click', () => {
  const destination = document.querySelector('#gallery');
  if (location.hash !== '#gallery') history.pushState(null, '', '#gallery');
  destination.scrollIntoView();
  gallery.search.focus({preventScroll: true});
});

function setPreview(screen) {
  detail.device.dataset.screen = screen;
  detail.credit.hidden = screen !== 'news';
  loadPreview(detail.image, shownTheme.previews[screen], shownTheme.title + ' ' + screens[screen],
    state => { detail.retry.hidden = state !== 'failed'; });
  if (detail.tabs.value !== screen) detail.tabs.selected = Object.keys(screens).indexOf(screen);
  for (const button of detail.buttons) button.setAttribute('aria-pressed', String(button.dataset.screen === screen));
}
function openTheme(theme) {
  shownTheme = theme;
  previousFocus = document.activeElement;
  setPlaying(false);
  detail.title.textContent = theme.title;
  detail.group.textContent = theme.group;
  detail.description.textContent = theme.description;
  detail.description.hidden = !theme.description;
  setPreview('home');
  renderFeedback(detail.dialog.querySelector(".feedback-actions"), theme);
  detail.dialog.showModal();
}
detail.tabs.addEventListener('change', event => setPreview(event.detail.value));
for (const button of detail.buttons) button.addEventListener('click', () => setPreview(button.dataset.screen));
detail.retry.addEventListener('click', () => setPreview(detail.device.dataset.screen));
document.querySelector('#close-detail').addEventListener('click', () => detail.dialog.close());
detail.dialog.addEventListener('click', event => {
  if (event.target === detail.dialog) detail.dialog.close();
});
detail.dialog.addEventListener('close', () => previousFocus?.focus({preventScroll: true}));

function themeAt(offset) {
  const length = featuredThemes.length;
  return featuredThemes[(featureIndex + offset + length) % length];
}

function renderFeature(announce = true) {
  const theme = themeAt(0);
  renderFeedback(document.querySelector("#featured-feedback"), theme);
  exhibit.title.textContent = theme.title;
  exhibit.index.textContent = String(featureIndex + 1).padStart(2, '0') + ' / ' + featuredThemes.length;

  if (exhibit.deck.index !== featureIndex) exhibit.deck.index = featureIndex;
  if (announce) {
    exhibit.status.textContent = theme.title + ', featured theme ' + (featureIndex + 1) + ' of ' + featuredThemes.length;
  }
}

function stepFeature(amount, announce = true) {
  const length = featuredThemes.length;
  featureIndex = (featureIndex + amount + length) % length;
  renderFeature(announce);
}

function setPlaying(play) {
  if (featureTimer !== null) clearInterval(featureTimer);
  featureTimer = play ? setInterval(() => {
    if (!document.hidden) stepFeature(1, false);
  }, 5200) : null;
  exhibit.play.textContent = play ? 'Pause' : 'Play';
  exhibit.play.setAttribute('aria-pressed', String(play));
  exhibit.play.setAttribute('aria-label', (play ? 'Pause' : 'Play') + ' featured themes');
}

for (const [id, direction] of [['previous-feature', 1], ['next-feature', -1]]) {
  document.querySelector('#' + id).addEventListener('click', () => {
    setPlaying(false);
    exhibit.deck.flick(direction);
  });
}
exhibit.play.addEventListener('click', () => setPlaying(featureTimer === null));

exhibit.deck.items = featuredThemes;
exhibit.deck.addEventListener('swipe', event => {
  setPlaying(false);
  featureIndex = event.detail.index;
  renderFeature();
});
exhibit.deck.addEventListener('preview', event => openTheme(event.detail.card));

const linkedTheme = byId.get(new URLSearchParams(location.search).get('theme'));
if (linkedTheme && featuredIds.has(linkedTheme.id)) featureIndex = featured.indexOf(linkedTheme.id);
renderFeature(false);
renderGallery();
if (linkedTheme && !featuredIds.has(linkedTheme.id)) openTheme(linkedTheme);

for (const id of ['featured-feedback', 'detail-feedback']) {
  document.querySelector('#' + id).addEventListener('click', event => {
    const action = event.target.closest('button[data-feedback]')?.dataset.feedback;
    if (!action) return;
    setPlaying(false);
    handleFeedback(action, id === 'featured-feedback' ? themeAt(0) : shownTheme);
  });
}
