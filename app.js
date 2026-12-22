const STORAGE_KEY = 'cine_fiches_v1';
const PREFS_KEY = 'cine_fiches_prefs_v1';

function readJSONStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

let films = readJSONStorage(STORAGE_KEY, []);
let currentFilteredFilms = [];
let isSpeaking = false;
let currentMediaType = 'film';
let filterTop10Only = false;

const MEDIA_LABELS = {
  film: { singular: 'film', plural: 'Films', icon: '🎬', newTitle: 'Nouvelle fiche film', directorLabel: 'Réalisateur·rice', wikiHint: 'film', watchPlaceholder: 'Ex : Anatomie d’une chute', csvName: 'Film' },
  serie: { singular: 'série TV', plural: 'Séries TV', icon: '📺', newTitle: 'Nouvelle fiche série TV', directorLabel: 'Créateur·rice / Showrunner', wikiHint: 'série télévisée', watchPlaceholder: 'Ex : Severance', csvName: 'Série TV' },
  anime: { singular: 'animé', plural: 'Animés', icon: '⛩️', newTitle: 'Nouvelle fiche animé', directorLabel: 'Réalisateur·rice / Studio', wikiHint: 'anime', watchPlaceholder: 'Ex : Frieren', csvName: 'Animé' }
};

function getMediaType(item) {
  return item.mediaType || 'film';
}

function setMediaType(type) {
  currentMediaType = type;
  document.querySelectorAll('.media-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.media === type);
  });

  const info = MEDIA_LABELS[type];
  const dirLabel = document.querySelector('label[for="director"]');
  if (dirLabel) dirLabel.textContent = info.directorLabel;

  const watchTitleInp = document.getElementById('watchTitle');
  if (watchTitleInp) watchTitleInp.placeholder = info.watchPlaceholder;

  const seriesFields = document.getElementById('seriesFields');
  if (seriesFields) seriesFields.style.display = (type === 'serie' || type === 'anime') ? 'grid' : 'none';

  resetForm();
  renderFilms();
  renderWatchlist();
  if (!timelineView.hidden) {
    populateTimelineYears();
    renderTimeline();
  }
}

document.querySelectorAll('.media-pill').forEach(btn => {
  btn.addEventListener('click', () => setMediaType(btn.dataset.media));
});

let prefs = readJSONStorage(PREFS_KEY, {
  color: 'rose',
  mode: 'light',
  highContrast: false,
  userName: ''
});

const htmlEl = document.documentElement;
const appTitleEl = document.getElementById('appTitle');
const swatches = document.querySelectorAll('.swatch');
const toggleModeBtn = document.getElementById('toggleModeBtn');
const toggleVisionBtn = document.getElementById('toggleVisionBtn');
const ttsAllBtn = document.getElementById('ttsAllBtn');

function updateTitle() {
  const name = (prefs.userName || '').trim();
  const titleText = name ? `La CinémaTEK de ${name}` : 'La CinémaTEK';
  appTitleEl.textContent = `🎞️ ${titleText}`;
  document.title = titleText;
}

function applyPreferences() {
  htmlEl.setAttribute('data-color', prefs.color);
  htmlEl.setAttribute('data-mode', prefs.mode);
  htmlEl.classList.toggle('high-contrast', prefs.highContrast);

 const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const accent = getComputedStyle(htmlEl).getPropertyValue('--accent').trim();
    const bg = getComputedStyle(htmlEl).getPropertyValue('--bg').trim();
    metaTheme.setAttribute('content', prefs.mode === 'dark' ? (bg || '#16141a') : (accent || '#eba8c3'));
  }
  
  const icoLune = `<svg class="ico" viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;
  const icoSoleil = `<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`;

  swatches.forEach(btn => btn.classList.toggle('active', btn.dataset.color === prefs.color));
  toggleModeBtn.innerHTML = prefs.mode === 'dark' ? `${icoSoleil} Clair` : `${icoLune} Sombre`;
  toggleModeBtn.setAttribute('aria-pressed', String(prefs.mode === 'dark'));
  toggleVisionBtn.setAttribute('aria-pressed', String(prefs.highContrast));

  updateTitle();
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

  const toggleSwatchesBtn = document.getElementById('toggleSwatchesBtn');
  const colorSwatchesDrawer = document.getElementById('colorSwatchesDrawer');
  if (toggleSwatchesBtn && colorSwatchesDrawer) {
  toggleSwatchesBtn.addEventListener('click', () => {
    const willOpen = colorSwatchesDrawer.hidden;
    colorSwatchesDrawer.hidden = !willOpen;
    toggleSwatchesBtn.setAttribute('aria-expanded', String(willOpen));
  });
}

swatches.forEach(btn => btn.addEventListener('click', () => {
  prefs.color = btn.dataset.color;
  applyPreferences();
}));


toggleModeBtn.addEventListener('click', () => {
  prefs.mode = prefs.mode === 'dark' ? 'light' : 'dark';
  applyPreferences();
});

toggleVisionBtn.addEventListener('click', () => {
  prefs.highContrast = !prefs.highContrast;
  applyPreferences();
});

// Synthèse vocale
function buildFilmSpeechText(f) {
  const info = MEDIA_LABELS[getMediaType(f)];
  return [
    `${info.singular.charAt(0).toUpperCase() + info.singular.slice(1)} : ${f.title}.`,
    f.director ? `Par ${f.director}.` : '',
    f.year ? `Sorti en ${f.year}.` : '',
    `Genre : ${f.genre}. Note : ${f.rating} sur 5.`,
    f.notes ? `Commentaire : ${f.notes}` : 'Aucun commentaire.'
  ].filter(Boolean).join(' ');
}


function stopSpeech() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  isSpeaking = false;
  ttsAllBtn.setAttribute('aria-pressed', 'false');
  ttsAllBtn.innerHTML = `<svg class="ico" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg> Lire tout`;
  document.querySelectorAll('.card.speaking').forEach(c => c.classList.remove('speaking'));
}

function speakText(text, cardId = null) {
  if (!('speechSynthesis' in window)) return alert('Lecture vocale non supportée.');
  stopSpeech();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'fr-FR';
  isSpeaking = true;
  ttsAllBtn.setAttribute('aria-pressed', 'true');
  ttsAllBtn.innerHTML = `<svg class="ico" viewBox="0 0 24 24"><rect width="14" height="14" x="5" y="5" rx="2"/></svg> Stop`;


  if (cardId) document.querySelector(`[data-card-id="${cardId}"]`)?.classList.add('speaking');
  utterance.onend = stopSpeech;
  utterance.onerror = stopSpeech;
  window.speechSynthesis.speak(utterance);
}

ttsAllBtn.addEventListener('click', () => {
  if (isSpeaking) return stopSpeech();
  if (!currentFilteredFilms.length) return speakText('Aucune fiche film à lire.');
  const fullText = currentFilteredFilms.map((f, i) => `Fiche ${i + 1}. ${buildFilmSpeechText(f)}`).join(' ');
  speakText(fullText);
});

// =========================================================
// MENU DÉROULANT & MODALE PROFIL MULTI-RUBRIQUES
// =========================================================
const profileMenuBtn = document.getElementById('profileMenuBtn');
const profileMenu = document.getElementById('profileMenu');
const profileDialog = document.getElementById('profileDialog');
const modalDynamicTitle = document.getElementById('modalDynamicTitle');
const profileSummary = document.getElementById('profileSummary');
const userNameInput = document.getElementById('userNameInput');
const favMovieInput = document.getElementById('favMovieInput');
const userBioInput = document.getElementById('userBioInput');

const MODAL_TITLES = {
  perso: '👤 Mon profil perso',
  export: '💾 Exporter les infos',
  about: 'ℹ️ À propos',
  links: '🔗 Liens cinéma'
};

function closeDropdown() {
  profileMenu.hidden = true;
  profileMenuBtn.setAttribute('aria-expanded', 'false');
}

profileMenuBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = profileMenu.hidden;
  profileMenu.hidden = !willOpen;
  profileMenuBtn.setAttribute('aria-expanded', String(willOpen));
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('#profileDropdown')) closeDropdown();
});

function openProfileModal(tabKey = 'perso') {
  closeDropdown();
  userNameInput.value = prefs.userName || '';
  favMovieInput.value = prefs.favMovie || '';
  userBioInput.value = prefs.userBio || '';

  const info = MEDIA_LABELS[currentMediaType];
  const catItems = films.filter(f => getMediaType(f) === currentMediaType);

  if (catItems.length === 0) {
    profileSummary.textContent = `Aucune fiche (${info.plural.toLowerCase()}) enregistrée pour le moment.`;
  } else {
    const avg = (catItems.reduce((acc, f) => acc + f.rating, 0) / catItems.length).toFixed(1);
    profileSummary.textContent = `${info.icon} ${catItems.length} ${info.plural.toLowerCase()} enregistré(s) • Note moyenne : ${avg}/5 (Total global : ${films.length})`;
  }


  switchModalTab(tabKey);
  profileDialog.showModal();
}

function switchModalTab(tabKey) {
  modalDynamicTitle.textContent = MODAL_TITLES[tabKey] || '👤 Profil';
  document.querySelectorAll('[data-tab-btn]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tabBtn === tabKey);
  });
  document.querySelectorAll('[data-pane]').forEach(pane => {
    pane.hidden = pane.dataset.pane !== tabKey;
  });
}

document.querySelectorAll('[data-modal-tab]').forEach(item => {
  item.addEventListener('click', () => openProfileModal(item.dataset.modalTab));
});

document.querySelectorAll('[data-tab-btn]').forEach(btn => {
  btn.addEventListener('click', () => switchModalTab(btn.dataset.tabBtn));
});

document.getElementById('saveProfileBtn').addEventListener('click', () => {
  prefs.userName = userNameInput.value.trim();
  prefs.favMovie = favMovieInput.value.trim();
  prefs.userBio = userBioInput.value.trim();
  applyPreferences();
  profileDialog.close();
});

document.getElementById('closeProfileBtn').addEventListener('click', () => profileDialog.close());
profileDialog.addEventListener('click', (e) => {
  if (e.target === profileDialog) profileDialog.close();
});




const form = document.getElementById('filmForm');
const formTitle = document.getElementById('formTitle');
const toggleFormBtn = document.getElementById('toggleFormBtn');
const formHeaderToggle = document.querySelector('.panel-header-toggle');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const searchInput = document.getElementById('searchInput');
const filterGenre = document.getElementById('filterGenre');
const filterDecade = document.getElementById('filterDecade');
const filterMinRating = document.getElementById('filterMinRating');
const sortBy = document.getElementById('sortBy');
const statsBar = document.getElementById('statsBar');
const filmsContainer = document.getElementById('filmsContainer');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');

resetFiltersBtn.addEventListener('click', () => {
  searchInput.value = '';
  filterGenre.value = '';
  filterDecade.value = '';
  filterMinRating.value = '0';
  sortBy.value = 'recent';
  filterTop10Only = false;
  const topBtn = document.getElementById('btnFilterTop10');
  if (topBtn) {
    topBtn.classList.remove('active');
    topBtn.innerText = '🏆 Top 10';
  }
  renderFilms();
});


// Déplier / Replier le formulaire
function setFormCollapsed(collapsed) {
  form.hidden = collapsed;
  formHeaderToggle.classList.toggle('is-collapsed', collapsed);
  toggleFormBtn.setAttribute('aria-expanded', String(!collapsed));
  toggleFormBtn.textContent = collapsed ? '▼ Déplier' : '▲ Replier';
}

toggleFormBtn.addEventListener('click', () => setFormCollapsed(!form.hidden));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('filmId').value;

  const filmData = {
    id: id || Date.now().toString(),
    mediaType: id ? (films.find(f => f.id === id)?.mediaType || currentMediaType) : currentMediaType,
	title: document.getElementById('title').value.trim(),
    director: document.getElementById('director').value.trim(),
    year: document.getElementById('year').value ? parseInt(document.getElementById('year').value, 10) : null,
    genre: document.getElementById('genre').value,
    rating: parseFloat(document.getElementById('rating').value),
	seasonNum: parseInt(document.getElementById('seasonNum')?.value, 10) || 1,
    epCurrent: parseInt(document.getElementById('epCurrent')?.value, 10) || 0,
    epTotal: parseInt(document.getElementById('epTotal')?.value, 10) || 0,
    watchDate: document.getElementById('watchDate').value,
    platform: document.getElementById('platform').value.trim(),
    tags: document.getElementById('tags').value.split(',').map(t => t.trim()).filter(Boolean),
    notes: document.getElementById('notes').value.trim(),
    story: document.getElementById('story').value.trim(),
    directing: document.getElementById('directing').value.trim(),
    music: document.getElementById('music').value.trim(),
    quote: document.getElementById('quote').value.trim(),
	wikiUrl: document.getElementById('wikiUrl').value.trim(),
    createdAt: id ? (films.find(f => f.id === id)?.createdAt || Date.now()) : Date.now()
  };

  films = id ? films.map(f => (f.id === id ? filmData : f)) : [filmData, ...films];
  saveAndRender();
  resetForm();
  document.getElementById('wikiUrl').value = '';
  document.getElementById('wikiLinkBtn').hidden = true;
  document.getElementById('autoFillStatus').textContent = '';

});

cancelEditBtn.addEventListener('click', resetForm);
searchInput.addEventListener('input', renderFilms);
filterGenre.addEventListener('change', renderFilms);
filterDecade.addEventListener('change', renderFilms);
filterMinRating.addEventListener('change', renderFilms);
sortBy.addEventListener('change', renderFilms);

filmsContainer.addEventListener('click', (e) => {
  const speakBtn = e.target.closest('[data-speak]');
  const editBtn = e.target.closest('[data-edit]');
  const deleteBtn = e.target.closest('[data-delete]');

  if (speakBtn) {
    const film = films.find(f => f.id === speakBtn.dataset.speak);
    if (film) speakText(buildFilmSpeechText(film), film.id);
  }
  if (editBtn) editFilm(editBtn.dataset.edit);
  if (deleteBtn) deleteFilm(deleteBtn.dataset.delete);
});

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(films));
  renderFilms();
  if (!timelineView.hidden) {
    populateTimelineYears();
    renderTimeline();
  }
}

function matchDecadeFilter(year, decade) {
  if (!decade) return true;
  if (!year) return false;
  if (decade === 'classic') return year < 1980;
  const start = parseInt(decade, 10);
  return year >= start && year < start + 10;
}

function renderFilms() {
  const search = searchInput.value.toLowerCase();
  const genre = filterGenre.value;
  const decade = filterDecade.value;
  const minRating = parseFloat(filterMinRating.value) || 0;
  const sort = sortBy.value;

  const catFilms = films.filter(f => getMediaType(f) === currentMediaType);

  let filtered = catFilms.filter(f => {
    const matchGenre = !genre || f.genre === genre;
    const matchDecade = matchDecadeFilter(f.year, decade);
    const matchRating = f.rating >= minRating;
    const haystack = `${f.title} ${f.director} ${f.platform || ''} ${f.notes} ${f.story || ''} ${f.directing || ''} ${f.music || ''} ${f.quote || ''} ${f.tags.join(' ')} ${f.year || ''}`.toLowerCase();
    return matchGenre && matchDecade && matchRating && (!search || haystack.includes(search));
  });

  filtered.sort((a, b) => {
    if (sort === 'rating') return b.rating - a.rating;
    if (sort === 'yearDesc') return (b.year || 0) - (a.year || 0);
    if (sort === 'yearAsc') return (a.year || 9999) - (b.year || 9999);
    if (sort === 'title') return a.title.localeCompare(b.title);
    return b.createdAt - a.createdAt;
  });

   if (filterTop10Only) {
    filtered = [...filtered].filter(f => f.rating > 0).sort((a, b) => b.rating - a.rating).slice(0, 10);
  }

  const hasActiveFilters = Boolean(search || genre || decade || minRating > 0 || sort !== 'recent' || filterTop10Only);
  resetFiltersBtn.hidden = !hasActiveFilters;

  currentFilteredFilms = filtered;
  statsBar.textContent = `${filtered.length}/${catFilms.length}`;

  if (!filtered.length) {
    filmsContainer.innerHTML = `<div class="empty">Aucune fiche ne correspond à ces critères.</div>`;
    return;
  }

  filmsContainer.innerHTML = filtered.map(f => {
    const hasAnalysis = f.story || f.directing || f.music;
    return `
      <article class="card" data-card-id="${f.id}">
        <div class="card-header">
          <h3>${escapeHTML(f.title)}</h3>
          <span class="rating ${f.rating >= 4.5 ? 'rating-gold' : f.rating >= 3.5 ? 'rating-amber' : f.rating >= 2.5 ? 'rating-silver' : 'rating-low'}">
            ${f.rating >= 4.5 ? '🏆' : f.rating >= 3.5 ? '⭐' : f.rating >= 2.5 ? '🎬' : '💤'} ${f.rating}/5
          </span>
        </div>
        <div class="meta">${f.director ? escapeHTML(f.director) : 'Réalisateur inconnu'}${f.year ? ` • ${f.year}` : ''}</div>
        <div>
          <span class="badge">${escapeHTML(f.genre)}</span>
          ${f.platform ? `<span class="badge">📍 ${escapeHTML(f.platform)}</span>` : ''}
          ${f.tags.map(t => `<span class="badge">#${escapeHTML(t)}</span>`).join('')}
        </div>
        ${f.notes ? `<p class="review">${escapeHTML(f.notes)}</p>` : ''}
		        ${(f.epTotal > 0) ? (() => {
          const pct = Math.min(100, Math.round(((f.epCurrent || 0) / f.epTotal) * 100));
          return `<div class="series-progress-box">
            <div class="series-progress-head">
              <span>📺 S${String(f.seasonNum || 1).padStart(2, '0')} • Ép. ${f.epCurrent || 0}/${f.epTotal} (${pct}%)</span>
              <button type="button" class="secondary small-btn" onclick="incrementerEpisode('${f.id}')">+1 ép.</button>
            </div>
            <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
          </div>`;
        })() : ''}

        ${hasAnalysis ? `
          <div class="card-analysis">
            ${f.story ? `<div><strong>Scénario :</strong> ${escapeHTML(f.story)}</div>` : ''}
            ${f.directing ? `<div><strong>Mise en scène :</strong> ${escapeHTML(f.directing)}</div>` : ''}
            ${f.music ? `<div><strong>Musique :</strong> ${escapeHTML(f.music)}</div>` : ''}
          </div>
        ` : ''}
        ${f.quote ? `<blockquote class="card-quote">« ${escapeHTML(f.quote)} »</blockquote>` : ''}
        <div class="card-footer">
          <span>${f.watchDate ? 'Vu le ' + formatDate(f.watchDate) : ''}</span>
          <div class="card-actions">
            ${f.wikiUrl ? `<a href="${escapeHTML(f.wikiUrl)}" target="_blank" rel="noopener noreferrer" class="wiki-link-btn" title="Lire le synopsis sur Wikipédia">📖</a>` : ''}
            <button type="button" class="secondary small-btn" data-speak="${f.id}" title="Écouter">🔊</button>
            <button type="button" class="secondary small-btn" data-edit="${f.id}">Modifier</button>
            <button type="button" class="danger" data-delete="${f.id}">Suppr.</button>
          </div>
        </div>
      </article>
    `;
  }).join('');
}


function editFilm(id) {
  const f = films.find(item => item.id === id);
  if (!f) return;

  setFormCollapsed(false);
  document.getElementById('filmId').value = f.id;
  document.getElementById('title').value = f.title;
  document.getElementById('director').value = f.director;
  document.getElementById('year').value = f.year || '';
  document.getElementById('genre').value = f.genre;
  document.getElementById('rating').value = f.rating;
  const mType = getMediaType(f);
  const seriesFields = document.getElementById('seriesFields');
  if (seriesFields) seriesFields.style.display = (mType === 'serie' || mType === 'anime') ? 'grid' : 'none';
  if (document.getElementById('seasonNum')) document.getElementById('seasonNum').value = f.seasonNum || 1;
  if (document.getElementById('epCurrent')) document.getElementById('epCurrent').value = f.epCurrent || 0;
  if (document.getElementById('epTotal')) document.getElementById('epTotal').value = f.epTotal || '';
  document.getElementById('watchDate').value = f.watchDate || '';
  document.getElementById('platform').value = f.platform || '';
  document.getElementById('tags').value = f.tags.join(', ');
  document.getElementById('notes').value = f.notes;
  document.getElementById('story').value = f.story || '';
  document.getElementById('directing').value = f.directing || '';
  document.getElementById('music').value = f.music || '';
  document.getElementById('quote').value = f.quote || '';
  document.getElementById('wikiUrl').value = f.wikiUrl || '';
 
  const wikiBtn = document.getElementById('wikiLinkBtn');
  wikiBtn.href = f.wikiUrl || '#';
  wikiBtn.hidden = !f.wikiUrl;
  
  if (f.story || f.directing || f.music || f.quote) {
    document.querySelector('.extra-details').open = true;
  }

  formTitle.textContent = 'Modifier la fiche';
  submitBtn.textContent = 'Mettre à jour';
  cancelEditBtn.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetForm() {
  form.reset();
  document.getElementById('filmId').value = '';
  document.getElementById('wikiUrl').value = '';
  document.getElementById('wikiLinkBtn').hidden = true;
  document.getElementById('wikiSuggestions').hidden = true;
  document.getElementById('autoFillStatus').textContent = '';
  document.querySelector('.extra-details').open = false;
  formTitle.textContent = MEDIA_LABELS[currentMediaType].newTitle;
  submitBtn.textContent = 'Enregistrer la fiche';
  cancelEditBtn.hidden = true;
}

function deleteFilm(id) {
  if (!confirm('Supprimer cette fiche définitivement ?')) return;
  films = films.filter(f => f.id !== id);
  saveAndRender();
}

// =========================================================
// SAUVEGARDE, PARTAGE NATIF (FILES / DRIVE) & RESTAURATION
// =========================================================
// =========================================================
// POP-UP DE CONFIRMATION EXPLICATIVE
// =========================================================
const confirmDialog = document.getElementById('actionConfirmDialog');
const confirmTitle = document.getElementById('confirmTitle');
const confirmMessage = document.getElementById('confirmMessage');
const confirmOkBtn = document.getElementById('confirmOkBtn');
const confirmCancelBtn = document.getElementById('confirmCancelBtn');

let pendingAction = null;

function askActionConfirmation(title, message, callback) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  pendingAction = callback;
  confirmDialog.showModal();
}

confirmCancelBtn.addEventListener('click', () => {
  pendingAction = null;
  confirmDialog.close();
});

confirmOkBtn.addEventListener('click', () => {
  confirmDialog.close();
  if (typeof pendingAction === 'function') {
    const actionToRun = pendingAction;
    pendingAction = null;
    actionToRun();
  }
});


function buildFullBackupJSON() {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    prefs,
    films,
    watchlist
  };
  return JSON.stringify(payload, null, 2);
}

// 1. Partage natif Android (Files by Google / Google Drive)
document.getElementById('shareBackupBtn').addEventListener('click', () => {
  askActionConfirmation(
    '📤 Envoyer vers Files / Drive',
    'Cette action ouvre le menu de partage de ton téléphone pour enregistrer une copie complète (fiches, liste À voir et profil) :\n\n• Vers Files : sauvegarde en interne sur la mémoire du téléphone (hors cloud).\n• Vers Google Drive : sauvegarde sur ton cloud externe.\n\nVeux-tu continuer ?',
    async () => {
      const jsonStr = buildFullBackupJSON();
      const file = new File([jsonStr], 'cinematek-sauvegarde.json', { type: 'application/json' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            title: 'Sauvegarde La CinémaTEK',
            text: 'Fichier de sauvegarde de mes fiches cinéma',
            files: [file]
          });
          return;
        } catch (err) {
          if (err.name === 'AbortError') return;
        }
      }
      downloadBackupFile(jsonStr);
    }
  );
});


// 2. Téléchargement classique dans Téléchargements
function downloadBackupFile(jsonStr) {
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cinematek-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById('exportBtn').addEventListener('click', () => {
  askActionConfirmation(
    '⬇️ Télécharger la sauvegarde (JSON)',
    'Un fichier technique complet (.json) va être enregistré directement dans le dossier "Téléchargements" de ton appareil.\n\nIl te permettra de tout restaurer en un clic en cas de nettoyage de Chrome ou de changement de téléphone.\n\nContinuer le téléchargement ?',
    () => downloadBackupFile(buildFullBackupJSON())
  );
});


// 3. Restauration (compatible ancien format liste seule et nouveau format complet)
const importFile = document.getElementById('importFile');
document.getElementById('importTriggerBtn').addEventListener('click', () => {
  askActionConfirmation(
    '⬆️ Restaurer une sauvegarde',
    '⚠️ Attention : cette action va remplacer les fiches actuellement enregistrées dans l’application par celles contenues dans ton fichier de sauvegarde (.json).\n\nVeux-tu choisir le fichier à restaurer ?',
    () => importFile.click()
  );
});

importFile.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (Array.isArray(imported)) {
        films = imported;
        saveAndRender();
        alert('Fiches restaurées avec succès !');
      } else if (imported && Array.isArray(imported.films)) {
        films = imported.films;
        if (Array.isArray(imported.watchlist)) {
          watchlist = imported.watchlist;
          saveWatchlist();
        }
        if (imported.prefs) {
          prefs = { ...prefs, ...imported.prefs };
          applyPreferences();
        }
        saveAndRender();
        alert('Sauvegarde complète restaurée (fiches, liste À voir et profil) !');
      } else {
        alert('Format de sauvegarde non reconnu.');
      }
    } catch {
      alert('Fichier JSON invalide.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

// 4. Verrouillage automatique du stockage local (Storage Persist)
async function initPersistentStorage() {
  const statusEl = document.getElementById('persistStatus');
  if (!navigator.storage || !navigator.storage.persist) {
    if (statusEl) statusEl.textContent = 'Standard (navigateur)';
    return;
  }
  const alreadyPersisted = await navigator.storage.persisted();
  const granted = alreadyPersisted || await navigator.storage.persist();
  if (statusEl) {
    statusEl.textContent = granted
      ? '🔒 Verrouillée (protégée contre le nettoyage auto)'
      : '🔓 Standard (pense à exporter régulièrement)';
  }
}
initPersistentStorage();


function formatDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

applyPreferences();
renderFilms();


// =========================================================
// ONGLET FRISE CHRONOLOGIQUE & STATISTIQUES
// =========================================================
const tabListBtn = document.getElementById('tabListBtn');
const tabTimelineBtn = document.getElementById('tabTimelineBtn');
const listView = document.getElementById('listView');
const timelineView = document.getElementById('timelineView');
const timelineYearSelect = document.getElementById('timelineYearSelect');

const MONTHS_SHORT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const MONTHS_FULL = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

const tabWatchlistBtn = document.getElementById('tabWatchlistBtn');
const watchlistView = document.getElementById('watchlistView');
const watchlistCount = document.getElementById('watchlistCount');
const watchlistContainer = document.getElementById('watchlistContainer');
const WATCHLIST_KEY = 'cinematek_watchlist_v1';
let watchlist = readJSONStorage(WATCHLIST_KEY, []);


function switchMainTab(target) {
  tabListBtn.classList.toggle('active', target === 'list');
  tabWatchlistBtn.classList.toggle('active', target === 'watchlist');
  tabTimelineBtn.classList.toggle('active', target === 'timeline');

  listView.hidden = target !== 'list';
  watchlistView.hidden = target !== 'watchlist';
  timelineView.hidden = target !== 'timeline';

  if (target === 'watchlist') renderWatchlist();
  if (target === 'timeline') {
    populateTimelineYears();
    renderTimeline();
  }
}

tabListBtn.addEventListener('click', () => switchMainTab('list'));
tabWatchlistBtn.addEventListener('click', () => switchMainTab('watchlist'));
tabTimelineBtn.addEventListener('click', () => switchMainTab('timeline'));

document.getElementById('watchlistForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = document.getElementById('watchTitle').value.trim();
  const source = document.getElementById('watchSource').value.trim();
  if (!title) return;

  watchlist.unshift({ id: Date.now().toString(), mediaType: currentMediaType, title, source });
  saveWatchlist();
  e.target.reset();
});

watchlistContainer.addEventListener('click', (e) => {
  const seenBtn = e.target.closest('[data-seen]');
  const delWatchBtn = e.target.closest('[data-del-watch]');

  if (seenBtn) {
    const item = watchlist.find(w => w.id === seenBtn.dataset.seen);
    if (!item) return;
    watchlist = watchlist.filter(w => w.id !== item.id);
    saveWatchlist();
    setFormCollapsed(false);
    document.getElementById('title').value = item.title;
    if (item.source) document.getElementById('platform').value = item.source;
    document.getElementById('watchDate').value = new Date().toISOString().slice(0, 10);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (delWatchBtn) {
    watchlist = watchlist.filter(w => w.id !== delWatchBtn.dataset.delWatch);
    saveWatchlist();
  }
});

function saveWatchlist() {
  localStorage.setItem(WATCHLIST_KEY, JSON.stringify(watchlist));
  renderWatchlist();
}

function renderWatchlist() {
  const info = MEDIA_LABELS[currentMediaType];
  const catWatch = watchlist.filter(w => getMediaType(w) === currentMediaType);
  watchlistCount.textContent = catWatch.length;
  if (!catWatch.length) {
    watchlistContainer.innerHTML = `<div class="empty">Ta liste d'envies (${info.plural.toLowerCase()}) est vide !</div>`;
    return;
  }
  watchlistContainer.innerHTML = catWatch.map(w => `
    <div class="watch-item">
      <div class="watch-info">
        <strong>${escapeHTML(w.title)}</strong>
        ${w.source ? `<small>💡 ${escapeHTML(w.source)}</small>` : ''}
      </div>
      <div class="watch-actions">
        <button type="button" class="small-btn" data-seen="${w.id}" title="Marquer comme vu et créer sa fiche">✓ Vu</button>
        <button type="button" class="danger" data-del-watch="${w.id}" title="Retirer">✕</button>
      </div>
    </div>
  `).join('');
}



timelineYearSelect.addEventListener('change', renderTimeline);

function getFilmDateObj(f) {
  if (f.watchDate) return new Date(f.watchDate + 'T12:00:00');
  return new Date(f.createdAt);
}


function populateTimelineYears() {
  const catFilms = films.filter(f => getMediaType(f) === currentMediaType);
  const years = [...new Set(catFilms.map(f => getFilmDateObj(f).getFullYear()))].sort((a, b) => b - a);
  const currentVal = timelineYearSelect.value;
  timelineYearSelect.innerHTML = `<option value="all">Toutes les années</option>` +
    years.map(y => `<option value="${y}">${y}</option>`).join('');
  if (years.map(String).includes(currentVal)) timelineYearSelect.value = currentVal;
}

function renderTimeline() {
  const selectedYear = timelineYearSelect.value;
  const statsHighlights = document.getElementById('statsHighlights');
  const monthlyChart = document.getElementById('monthlyChart');
  const timelineList = document.getElementById('timelineList');
  const info = MEDIA_LABELS[currentMediaType];

  const catFilms = films.filter(f => getMediaType(f) === currentMediaType);
  const pool = selectedYear === 'all'
    ? catFilms
    : catFilms.filter(f => String(getFilmDateObj(f).getFullYear()) === selectedYear);

  if (!pool.length) {
    statsHighlights.innerHTML = '';
    monthlyChart.innerHTML = '';
    timelineList.innerHTML = `<div class="empty">Aucun visionnage sur cette période.</div>`;
    return;
  }

  const monthCounts = Array(12).fill(0);
  const genreCounts = {};
  pool.forEach(f => {
    monthCounts[getFilmDateObj(f).getMonth()]++;
    genreCounts[f.genre] = (genreCounts[f.genre] || 0) + 1;
  });

  const maxMonth = Math.max(...monthCounts, 1);
  const bestMonthIdx = monthCounts.indexOf(Math.max(...monthCounts));
  const favGenre = Object.entries(genreCounts).sort((a, b) => b[1] - a[1])[0];
  const avgRating = (pool.reduce((s, f) => s + f.rating, 0) / pool.length).toFixed(1);

  statsHighlights.innerHTML = `
    <div class="stat-box"><span class="stat-label">${info.plural} vus</span><span class="stat-value">${info.icon} ${pool.length}</span></div>
    <div class="stat-box"><span class="stat-label">Note moyenne</span><span class="stat-value">★ ${avgRating} / 5</span></div>
    <div class="stat-box"><span class="stat-label">Genre préféré</span><span class="stat-value">${escapeHTML(favGenre[0])} (${favGenre[1]})</span></div>
    <div class="stat-box"><span class="stat-label">Mois le plus actif</span><span class="stat-value">${MONTHS_FULL[bestMonthIdx]} (${monthCounts[bestMonthIdx]})</span></div>
  `;

  monthlyChart.innerHTML = monthCounts.map((count, i) => `
    <div class="month-col" title="${MONTHS_FULL[i]} : ${count}">
      <span class="month-count">${count || ''}</span>
      <div class="month-bar" style="height: ${Math.round((count / maxMonth) * 65)}px"></div>
      <span class="month-name">${MONTHS_SHORT[i]}</span>
    </div>
  `).join('');

  const sorted = [...pool].sort((a, b) => getFilmDateObj(b) - getFilmDateObj(a));
  const groups = {};
  sorted.forEach(f => {
    const d = getFilmDateObj(f);
    const key = `${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(f);
  });

  timelineList.innerHTML = Object.entries(groups).map(([label, items]) => `
    <div class="timeline-group">
      <h3>${label} (${items.length})</h3>
      ${items.map(f => `
        <div class="timeline-item">
          <span><strong>${escapeHTML(f.title)}</strong> <small style="color:var(--muted)">• ${escapeHTML(f.genre)}</small></span>
          <span class="rating">★ ${f.rating}</span>
        </div>
      `).join('')}
    </div>
  `).join('');
}


// =========================================================
// EXPORT CSV (EXCEL / NUMBERS / GOOGLE SHEETS)
// =========================================================
document.getElementById('exportCsvBtn').addEventListener('click', () => {
  if (!films.length) return alert('Aucune fiche à exporter.');

  askActionConfirmation(
    '📊 Exporter en tableau (CSV)',
    'Tes fiches vont être classées par catégorie (Films, Séries TV, Animés) et exportées en tableau (.csv) dans tes Téléchargements.\n\nContinuer l’export ?',
    () => {
      const headers = ['Catégorie', 'Titre', 'Réalisateur / Créateur', 'Année', 'Genre', 'Note (/5)', 'Date de visionnage', 'Lieu / Plateforme', 'Mots-clés', 'Ressenti', 'Scénario', 'Mise en scène', 'Musique', 'Citation'];
      const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

      const order = { film: 1, serie: 2, anime: 3 };
      const sortedFilms = [...films].sort((a, b) => (order[getMediaType(a)] || 9) - (order[getMediaType(b)] || 9));

      const rows = sortedFilms.map(f => {
        const catName = MEDIA_LABELS[getMediaType(f)]?.csvName || 'Film';
        return [
          catName, f.title, f.director, f.year || '', f.genre, f.rating,
          f.watchDate || '', f.platform || '', (f.tags || []).join(', '),
          f.notes || '', f.story || '', f.directing || '', f.music || '', f.quote || ''
        ].map(escapeCsv).join(';');
      });

      const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cinematek-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  );
});

renderWatchlist();

// =========================================================
// ENREGISTREMENT DU SERVICE WORKER (MODE HORS-LIGNE)
// =========================================================
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// =========================================================
// PRÉ-REMPLISSAGE AUTOMATIQUE VIA WIKIPÉDIA (AVEC CHOIX)
// =========================================================
const autoFillBtn = document.getElementById('autoFillBtn');
const autoFillStatus = document.getElementById('autoFillStatus');
const wikiSuggestions = document.getElementById('wikiSuggestions');
const wikiLinkBtn = document.getElementById('wikiLinkBtn');
const wikiUrlInput = document.getElementById('wikiUrl');

const GENRE_MAP = [
  { keys: ['court métrage', 'court-métrage'], value: 'Court-métrage' },
  { keys: ['comédie musicale', 'musical'], value: 'Comédie musicale' },
  { keys: ['comédie dramatique'], value: 'Comédie dramatique' },
  { keys: ['western', 'guerre'], value: 'Western / Guerre' },
  { keys: ['biographique', 'biopic', 'historique', 'histoire'], value: 'Biopic / Historique' },
  { keys: ['science-fiction', 'anticipation', 'cyberpunk'], value: 'Science-Fiction' },
  { keys: ['fantastique', 'fantasy', 'merveilleux'], value: 'Fantastique' },
  { keys: ['horreur', 'épouvante', 'slasher', 'zombie'], value: 'Horreur' },
  { keys: ['policier', 'polar', 'noir', 'gangster'], value: 'Policier / Polar' },
  { keys: ['thriller', 'espionnage', 'suspense'], value: 'Thriller' },
  { keys: ['animation', 'animé'], value: 'Animation' },
  { keys: ['documentaire'], value: 'Documentaire' },
  { keys: ['romance', 'romantique', 'amour'], value: 'Romance' },
  { keys: ['comédie', 'humoristique', 'satire'], value: 'Comédie' },
  { keys: ['action', 'aventure', 'super-héros', 'arts martiaux'], value: 'Action / Aventure' },
  { keys: ['drame', 'dramatique'], value: 'Drame' }
];

autoFillBtn.addEventListener('click', async () => {
  const query = document.getElementById('title').value.trim();
  const info = MEDIA_LABELS[currentMediaType];
  if (!query) {
    autoFillStatus.textContent = `Saisis d’abord un titre (${info.singular}).`;
    return;
  }

  autoFillBtn.disabled = true;
  wikiSuggestions.hidden = true;
  autoFillStatus.textContent = 'Recherche sur Wikipédia...';

  const wpApi = 'https://fr.wiki' + 'pedia.org/w/api.php';

  try {
    const searchUrl = `${wpApi}?action=query&list=search&srlimit=5&srsearch=${encodeURIComponent(query + ' ' + info.wikiHint)}&format=json&origin=*`;
    const searchRes = await fetch(searchUrl).then(r => r.json());
    const hits = searchRes?.query?.search || [];

    if (!hits.length) {
      autoFillStatus.textContent = `Aucun résultat (${info.singular}) trouvé sur Wikipédia.`;
      return;
    }

    if (hits.length === 1) {
      await applyWikiChoice(hits[0].title);
      return;
    }

    autoFillStatus.textContent = 'Plusieurs résultats trouvés, choisis le bon titre :';
    wikiSuggestions.innerHTML = hits.map(h => {
      const cleanSnippet = h.snippet.replace(/<[^>]+>/g, '');
      return `
        <button type="button" class="wiki-choice-btn" data-wiki-title="${escapeHTML(h.title)}">
          <strong>${escapeHTML(h.title)}</strong>
          <small>${escapeHTML(cleanSnippet)}...</small>
        </button>
      `;
    }).join('');
    wikiSuggestions.hidden = false;
  } catch {
    autoFillStatus.textContent = 'Impossible de joindre Wikipédia (vérifie ta connexion).';
  } finally {
    autoFillBtn.disabled = false;
  }
});

wikiSuggestions.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-wiki-title]');
  if (!btn) return;
  wikiSuggestions.hidden = true;
  applyWikiChoice(btn.dataset.wikiTitle);
});

async function applyWikiChoice(wikiPageTitle) {
  autoFillStatus.textContent = 'Importation de la fiche technique...';
  const wpApi = 'https://fr.wiki' + 'pedia.org/w/api.php';
  const wdApi = 'https://www.wiki' + 'data.org/w/api.php';

  try {
    const pageUrl = `${wpApi}?action=query&prop=pageprops|info&inprop=url&titles=${encodeURIComponent(wikiPageTitle)}&format=json&origin=*`;
    const pageRes = await fetch(pageUrl).then(r => r.json());
    const page = Object.values(pageRes.query.pages)[0];
    const qid = page?.pageprops?.wikibase_item;
    const fullWikiUrl = page?.fullurl || ('https://fr.wiki' + 'pedia.org/wiki/' + encodeURIComponent(wikiPageTitle.replace(/ /g, '_')));

    const cleanTitle = wikiPageTitle.replace(/\s*\((film|série télévisée|anime)[^)]*\)\s*$/i, '').trim();
    document.getElementById('title').value = cleanTitle;
    wikiUrlInput.value = fullWikiUrl;
    wikiLinkBtn.href = fullWikiUrl;
    wikiLinkBtn.hidden = false;

    if (!qid) {
      autoFillStatus.textContent = `Page trouvée (« ${cleanTitle} »), mais fiche technique incomplète.`;
      return;
    }

    const wdUrl = `${wdApi}?action=wbgetentities&ids=${qid}&props=claims&format=json&origin=*`;
    const wdRes = await fetch(wdUrl).then(r => r.json());
    const claims = wdRes?.entities?.[qid]?.claims || {};

        // Année : P577 (date de sortie) ou P580 (début de diffusion pour séries/animés)
    const dateClaim = claims.P577?.[0] || claims.P580?.[0];
    const dateStr = dateClaim?.mainsnak?.datavalue?.value?.time;
    if (dateStr) {
      const yearMatch = dateStr.match(/\+?(\d{4})/);
      if (yearMatch) document.getElementById('year').value = yearMatch[1];
    }

    // Réalisateur (P57), Créateur/Showrunner (P170), Scénariste (P58), ou Studio (P272)
    const getIds = (prop) => (claims[prop] || []).map(c => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
    let creatorIds = getIds('P57');
    if (!creatorIds.length) creatorIds = getIds('P170');
    if (!creatorIds.length) creatorIds = getIds('P58');
    if (!creatorIds.length && currentMediaType === 'anime') creatorIds = getIds('P272');

    const genreIds = getIds('P136');
    const idsToResolve = [...new Set([...creatorIds, ...genreIds])];

    if (idsToResolve.length) {
      const labelsUrl = `${wdApi}?action=wbgetentities&ids=${idsToResolve.join('|')}&props=labels&languages=fr,en&format=json&origin=*`;
      const labelsRes = await fetch(labelsUrl).then(r => r.json());
      const entities = labelsRes?.entities || {};

      if (creatorIds.length) {
        const names = creatorIds
          .map(id => entities[id]?.labels?.fr?.value || entities[id]?.labels?.en?.value)
          .filter(Boolean);
        if (names.length) document.getElementById('director').value = names.join(', ');
      }

      if (genreIds.length) {
        const rawGenres = genreIds
          .map(id => (entities[id]?.labels?.fr?.value || entities[id]?.labels?.en?.value || '').toLowerCase())
          .join(' ');
        const matched = GENRE_MAP.find(g => g.keys.some(k => rawGenres.includes(k)));
        if (matched) document.getElementById('genre').value = matched.value;
      }
    }

	    // Plan B : si Wikidata n'a pas de créateur/réalisateur, lecture directe de l'infobox Wikipédia FR
    if (!document.getElementById('director').value.trim()) {
      const parseUrl = `${wpApi}?action=parse&page=${encodeURIComponent(wikiPageTitle)}&prop=text&section=0&format=json&origin=*`;
      const parseRes = await fetch(parseUrl).then(r => r.json());
      const htmlText = parseRes?.parse?.text?.['*'];
      if (htmlText) {
        const doc = new DOMParser().parseFromString(htmlText, 'text/html');
        const rows = doc.querySelectorAll('.infobox tr, .infobox_v2 tr, .infobox_v3 tr');
        for (const row of rows) {
          const th = row.querySelector('th')?.textContent?.toLowerCase() || '';
          const td = row.querySelector('td');
          if (td && /(réalisat|créat|showrunner|scénari|auteur|studio)/i.test(th)) {
            const cleanVal = td.textContent.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
            if (cleanVal) {
              document.getElementById('director').value = cleanVal;
              break;
            }
          }
        }
      }
    }

	

    autoFillStatus.textContent = `✅ Infos remplies (« ${cleanTitle} »).`;
  } catch {
    autoFillStatus.textContent = 'Erreur lors de la récupération des détails.';
  }
}




// =========================================================
// BOUTON FLOTTANT : REMONTER EN HAUT DE PAGE
// =========================================================
const scrollTopBtn = document.getElementById('scrollTopBtn');
if (scrollTopBtn) {
  window.addEventListener('scroll', () => {
    scrollTopBtn.classList.toggle('visible', window.scrollY > 300);
  }, { passive: true });

  scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}


// =========================================================
// ROULETTE WATCHLIST, TOP 10 & PROGRESSION SÉRIES/ANIMÉS
// =========================================================


window.incrementerEpisode = function(id) {
  const f = films.find(item => item.id === id);
  if (!f) return;
  f.epCurrent = (Number(f.epCurrent) || 0) + 1;
  if (f.epTotal && f.epCurrent >= Number(f.epTotal)) {
    f.epCurrent = Number(f.epTotal);
  }
  saveAndRender();
};

const btnRoulette = document.getElementById('btnRoulette');
const rouletteResult = document.getElementById('rouletteResult');

if (btnRoulette && rouletteResult) {
  btnRoulette.addEventListener('click', () => {
    const listeEnvies = (typeof watchlist !== 'undefined' ? watchlist : []).filter(w => getMediaType(w) === currentMediaType);
    const pool = listeEnvies.length ? listeEnvies : (typeof watchlist !== 'undefined' ? watchlist : []);

    if (!pool.length) {
      rouletteResult.style.display = 'block';
      rouletteResult.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center;">
        <span>🎬 Ta Watchlist est vide ! Ajoute quelques titres ci-dessus pour lancer la roulette.</span>
        <button type="button" class="secondary small-btn" onclick="document.getElementById('rouletteResult').style.display='none'">✕</button>
      </div>`;
      return;
    }

    const pick = pool[Math.floor(Math.random() * pool.length)];
    rouletteResult.style.display = 'block';
    rouletteResult.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div>
          <div style="font-size:0.78rem; font-weight:700; color:var(--accent); text-transform:uppercase;">🎲 Ce soir, on regarde :</div>
          <h3 style="margin:4px 0;">${escapeHTML(pick.title)}</h3>
          ${pick.source ? `<div style="font-size:0.84rem; color:var(--muted);">📍 ${escapeHTML(pick.source)}</div>` : ''}
        </div>
        <button type="button" class="secondary small-btn" onclick="document.getElementById('rouletteResult').style.display='none'">✕</button>
      </div>
    `;
  });
}

const btnFilterTop10 = document.getElementById('btnFilterTop10');
if (btnFilterTop10) {
    btnFilterTop10.addEventListener('click', () => {
    filterTop10Only = !filterTop10Only;
    btnFilterTop10.classList.toggle('active', filterTop10Only);
    btnFilterTop10.innerText = filterTop10Only ? "🏆 Top 10 (actif)" : "🏆 Top 10";
    renderFilms();
  });
}

// =========================================================
// SPLASH SCREEN & NOTICE DE BIENVENUE (PREMIÈRE VISITE)
// =========================================================
const welcomeDialog = document.getElementById('welcomeDialog');
const closeWelcomeBtn = document.getElementById('closeWelcomeBtn');
const WELCOME_KEY = 'cinematek_welcome_seen_v1';

if (closeWelcomeBtn && welcomeDialog) {
  closeWelcomeBtn.addEventListener('click', () => {
    localStorage.setItem(WELCOME_KEY, 'true');
    welcomeDialog.close();
  });
}

setTimeout(() => {
  const splash = document.getElementById('splash-screen');
  if (splash) {
    splash.classList.add('cache');
    setTimeout(() => splash.remove(), 650);
  }
  if (welcomeDialog && !localStorage.getItem(WELCOME_KEY)) {
    welcomeDialog.showModal();
  }
}, 1500);
