const commentDialog = document.querySelector('#feedback-dialog');
const shareDialog = document.querySelector('#share-dialog');
const feedbackForm = document.querySelector('#feedback-form');
const note = document.querySelector('#feedback-note');
const linkField = document.querySelector('#theme-link');
const feedbackStatus = document.querySelector('#feedback-status');
const likeKey = 'x-launcher-liked-themes';
const pendingLikes = new Set();
let likedThemes = new Set();
let feedbackTimer;
let commentThemeId;

try {
  const stored = JSON.parse(localStorage.getItem(likeKey));
  if (Array.isArray(stored)) likedThemes = new Set(stored);
} catch {
  // The controls still work for this visit when browser storage is unavailable.
}

function renderFeedback(actions, theme) {
  const like = actions.querySelector('[data-feedback="like"]');
  const liked = likedThemes.has(theme.id);
  actions.dataset.subject = theme.id;
  actions.setAttribute('aria-label', 'Feedback on ' + theme.title);
  like.setAttribute('aria-pressed', String(liked));
  like.setAttribute('aria-label', liked ? 'Liked' : 'Like');
  like.title = liked ? 'You liked this theme' : 'Send a private like to the developer';
  like.disabled = pendingLikes.has(theme.id);
  like.querySelector('span').textContent = liked ? 'Liked' : 'Like';
}

function updateLikeControls(theme) {
  for (const actions of document.querySelectorAll('.feedback-actions')) {
    if (actions.dataset.subject === theme.id) renderFeedback(actions, theme);
  }
}

function showFeedbackStatus(message) {
  feedbackStatus.textContent = message;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { feedbackStatus.textContent = ''; }, 4500);
}

async function likeTheme(theme) {
  if (likedThemes.has(theme.id) || pendingLikes.has(theme.id)) return;
  pendingLikes.add(theme.id);
  updateLikeControls(theme);
  try {
    await fetch(feedbackForm.action, {
      method: 'POST',
      mode: 'no-cors',
      credentials: 'omit',
      body: new URLSearchParams({'entry.91519818': theme.title, 'entry.42854536': 'Like'}),
    });
    likedThemes.add(theme.id);
    try {
      localStorage.setItem(likeKey, JSON.stringify([...likedThemes]));
    } catch {
      // Retain this visit's likes in memory.
    }
  } catch {
    showFeedbackStatus('Couldn’t send your like. Please try again.');
  } finally {
    pendingLikes.delete(theme.id);
    updateLikeControls(theme);
  }
}

function commentOnTheme(theme) {
  if (commentThemeId !== theme.id) note.value = '';
  commentThemeId = theme.id;
  note.setCustomValidity('');
  document.querySelector('#feedback-theme').textContent = 'Feedback on ' + theme.title;
  document.querySelector('#feedback-subject').value = theme.title;
  document.querySelector('#feedback-image').src = theme.previews.home;
  commentDialog.showModal();
}

async function shareTheme(theme) {
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set('theme', theme.id);
  if (navigator.share) {
    try {
      await navigator.share({title: theme.title + ' • X Launcher', url: link.href});
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(link.href);
    showFeedbackStatus('Theme link copied');
  } catch {
    linkField.value = link.href;
    shareDialog.showModal();
    linkField.select();
  }
}

function handleFeedback(action, theme) {
  if (action === 'like') likeTheme(theme);
  else if (action === 'comment') commentOnTheme(theme);
  else if (action === 'share') shareTheme(theme);
}

for (const dialog of [commentDialog, shareDialog]) {
  dialog.querySelector('.feedback-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right
        || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

note.addEventListener('input', () => note.setCustomValidity(''));
feedbackForm.addEventListener('submit', event => {
  const cleaned = note.value.trim();
  if (!cleaned) {
    event.preventDefault();
    note.setCustomValidity('Enter a comment first.');
    note.reportValidity();
    return;
  }
  note.value = cleaned;
});
