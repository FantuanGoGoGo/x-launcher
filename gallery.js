const {themes, groups, featured} = THEME_CATALOG;
const byId = new Map(themes.map(theme => [theme.id, theme]));
const featuredThemes = featured.map(id => byId.get(id));
const featuredIds = new Set(featured);
const orderedThemes = [...featuredThemes, ...themes.filter(theme => !featuredIds.has(theme.id))];
const featuredArt = {
  starry: 'media/van-gogh.webp',
  pillowfight: 'media/pillow-fight.webp',
  papercut: 'media/paper-cut.webp',
};
const pageSize = 16;
const gallery = {
  collections: document.querySelector('#collections'),
  count: document.querySelector('#result-count'),
  grid: document.querySelector('#theme-grid'),
  empty: document.querySelector('#result-empty'),
  more: document.querySelector('#more-wrap'),
  moreButton: document.querySelector('#show-more'),
  search: document.querySelector('#theme-search'),
};
const detail = {
  dialog: document.querySelector('#theme-dialog'),
  art: document.querySelector('#detail-art'),
  title: document.querySelector('#detail-title'),
  group: document.querySelector('#detail-group'),
  description: document.querySelector('#detail-description'),
  image: document.querySelector('#detail-image'),
  buttons: [...document.querySelectorAll('#preview-controls button')],
};
const exhibit = {
  title: document.querySelector('#feature-title'),
  group: document.querySelector('#feature-group'),
  art: document.querySelector('#feature-art'),
  phones: [...document.querySelectorAll('[data-feature-slot]')],
  play: document.querySelector('#play-feature'),
  status: document.querySelector('#feature-status'),
  index: document.querySelector('#feature-index'),
  rail: document.querySelector('.exhibit-phones'),
};
const screens = {home: 'home screen', apps: 'app drawer', settings: 'settings screen'};
let activeCollection = '';
let pageLimit = pageSize;
let featureIndex = 0;
let featureTimer = null;
let shownTheme = null;
let previousFocus = null;

const simplify = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const index = new Map(themes.map(theme =>
  [theme.id, simplify([theme.title, theme.group, theme.description, ...theme.tags].join(' '))]
));

function palette(theme) {
  const colors = theme.colors.filter(color => /^#[0-9a-f]{6}$/i.test(color));
  return [colors[1] || colors[0] || '#7c8caa', colors[2] || colors[0] || '#263653'];
}

function colorMat(element, theme) {
  const [start, end] = palette(theme);
  element.style.setProperty('--mat-a', start);
  element.style.setProperty('--mat-b', end);
}

function createCard(theme) {
  const button = document.createElement('button');
  button.className = 'theme-card';
  button.type = 'button';
  button.setAttribute('aria-label', 'Preview ' + theme.title);
  const label = document.createElement('span');
  const name = document.createElement('span');
  name.className = 'card-title';
  name.textContent = theme.title;
  const group = document.createElement('span');
  group.className = 'card-group';
  group.textContent = theme.group;
  label.append(name, group);

  const mat = document.createElement('span');
  mat.className = 'theme-mat';
  colorMat(mat, theme);
  const image = document.createElement('img');
  image.src = theme.previews.home;
  image.width = 539;
  image.height = 1211;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.alt = '';
  mat.append(image);
  button.append(label, mat);
  button.addEventListener('click', () => openTheme(theme));
  return button;
}

function renderGallery(reset = true) {
  if (reset) {
    pageLimit = pageSize;
    gallery.grid.replaceChildren();
  }
  const tokens = simplify(gallery.search.value.trim()).split(/\s+/).filter(Boolean);
  const matched = orderedThemes.filter(theme =>
    (!activeCollection || theme.group === activeCollection)
    && tokens.every(word => index.get(theme.id).includes(word))
  );
  const end = Math.min(pageLimit, matched.length);
  const fragment = document.createDocumentFragment();
  for (const theme of matched.slice(gallery.grid.childElementCount, end)) fragment.append(createCard(theme));
  gallery.grid.append(fragment);
  gallery.count.textContent = end < matched.length
    ? 'Showing ' + end + ' of ' + matched.length + ' themes'
    : matched.length + (matched.length === 1 ? ' theme' : ' themes');
  gallery.empty.hidden = matched.length !== 0;
  gallery.more.hidden = end >= matched.length;
  if (!gallery.more.hidden) {
    const remaining = Math.min(pageSize, matched.length - end);
    gallery.moreButton.textContent = 'Show ' + remaining + (remaining === 1 ? ' more theme' : ' more themes');
  }
}

function selectCollection(group) {
  activeCollection = group;
  for (const button of gallery.collections.children) {
    button.setAttribute('aria-pressed', String(button.dataset.group === group));
  }
  renderGallery();
}

for (const group of ['', ...groups]) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = group || 'All';
  control.dataset.group = group;
  control.setAttribute('aria-pressed', String(group === ''));
  control.addEventListener('click', () => selectCollection(group));
  gallery.collections.append(control);
}

gallery.search.addEventListener('input', () => renderGallery());
gallery.moreButton.addEventListener('click', () => {
  const firstNewIndex = gallery.grid.childElementCount;
  pageLimit += pageSize;
  renderGallery(false);
  if (gallery.more.hidden) gallery.grid.children[firstNewIndex]?.focus({preventScroll: true});
});
document.querySelector('#reset-filter').addEventListener('click', () => {
  gallery.search.value = '';
  selectCollection('');
  gallery.search.focus();
});

function setPreview(screen) {
  detail.image.src = shownTheme.previews[screen];
  detail.image.alt = shownTheme.title + ' ' + screens[screen];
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
  colorMat(detail.art, theme);
  setPreview('home');
  renderFeedback(detail.dialog.querySelector(".feedback-actions"), theme);
  detail.dialog.showModal();
}
for (const button of detail.buttons) button.addEventListener('click', () => setPreview(button.dataset.screen));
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
  exhibit.group.textContent = theme.group;
  exhibit.index.textContent = String(featureIndex + 1).padStart(2, '0') + ' / ' + featuredThemes.length;

  const wallpaper = theme.id === 'starry' ? 'media/starry-wall.webp' : theme.stageArt;
  const [start, end] = palette(theme);
  exhibit.art.style.backgroundImage = wallpaper
    ? 'url("' + wallpaper + '")'
    : 'linear-gradient(140deg,' + start + ',' + end + ')';

  const placements = [-2,-1,0,1,2].map(rank => ({rank, theme: themeAt(rank)}));
  const wanted = new Set(placements.map(entry => entry.theme.id));
  const incoming = exhibit.phones.filter(button => !wanted.has(button.dataset.theme));
  for (const {rank, theme: displayed} of placements) {
    const existing = exhibit.phones.find(button => button.dataset.theme === displayed.id);
    const button = existing || incoming.shift();
    if (!existing) {
      const image = button.querySelector('img');
      button.dataset.theme = displayed.id;
      image.src = featuredArt[displayed.id] || displayed.previews.home;
      button.dataset.arriving = '';
    }
    button.dataset.rank = String(rank);
    button.tabIndex = rank === 0 ? 0 : -1;
    button.setAttribute('aria-label', (rank === 0 ? 'Preview ' : 'Feature ') + displayed.title);
    const paletteStart = palette(displayed)[0];
    button.style.setProperty('--frame-tint', paletteStart);
    if (!existing) requestAnimationFrame(() => requestAnimationFrame(() => delete button.dataset.arriving));
  }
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

document.querySelector('#previous-feature').addEventListener('click', () => stepFeature(-1));
document.querySelector('#next-feature').addEventListener('click', () => stepFeature(1));
exhibit.play.addEventListener('click', () => setPlaying(featureTimer === null));

let gesture = null;
let ignoreClickUntil = 0;
exhibit.rail.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  ignoreClickUntil = 0;
  gesture = {id: event.pointerId, x: event.clientX, y: event.clientY};
});
exhibit.rail.addEventListener('pointercancel', () => { gesture = null; });
window.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = null;
  if (Math.abs(dx) < 48 || Math.abs(dx) < 1.4 * Math.abs(dy)) return;
  ignoreClickUntil = performance.now() + 300;
  setPlaying(false);
  stepFeature(dx < 0 ? 1 : -1);
});
exhibit.rail.addEventListener('click', event => {
  if (event.detail > 0 && performance.now() < ignoreClickUntil) {
    ignoreClickUntil = 0;
    return;
  }
  const button = event.target.closest('[data-feature-slot]');
  if (!button) return;
  const distance = Number(button.dataset.rank);
  if (distance === 0) {
    openTheme(byId.get(button.dataset.theme));
  } else {
    setPlaying(false);
    stepFeature(distance);
  }
});
document.querySelector('#featured').addEventListener('keydown', event => {
  const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
  if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  const focusedFrame = exhibit.rail.contains(document.activeElement);
  setPlaying(false);
  stepFeature(direction);
  if (focusedFrame) exhibit.rail.querySelector('[data-rank="0"]').focus({preventScroll: true});
});
document.querySelector('#catalog-size').textContent = themes.length + ' Android themes across ' + groups.length + ' collections';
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
