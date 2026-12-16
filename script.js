(function () {
  'use strict';

  /* ========================================================================
     Song Library Data
     ======================================================================== */
  const DEFAULT_COVER = 'assets/images/default-cover.svg';

  const SONGS = [
    {
      id: 'track-1',
      title: 'Midnight Nebula',
      artist: 'Synthwave Collective',
      album: 'Orbital Dreams',
      audioUrl: 'assets/music/midnight-nebula.wav',
      coverUrl: 'assets/images/cover-1.svg',
      duration: 20
    },
    {
      id: 'track-2',
      title: 'Velvet Horizon',
      artist: 'Lofi Horizon',
      album: 'Evening Tape',
      audioUrl: 'assets/music/velvet-horizon.wav',
      coverUrl: 'assets/images/cover-2.svg',
      duration: 22
    },
    {
      id: 'track-3',
      title: 'Aurora Drift',
      artist: 'Nordic Sky',
      album: 'Polaris Ambient',
      audioUrl: 'assets/music/aurora-drift.wav',
      coverUrl: 'assets/images/cover-3.svg',
      duration: 24
    },
    {
      id: 'track-4',
      title: 'Neon Rain',
      artist: 'Cyberpulse',
      album: 'Night Drive',
      audioUrl: 'assets/music/neon-rain.wav',
      coverUrl: 'assets/images/cover-4.svg',
      duration: 18
    },
    {
      id: 'track-5',
      title: 'Solstice Echo',
      artist: 'Amber Acoustic',
      album: 'Golden Meadow',
      audioUrl: 'assets/music/solstice-echo.wav',
      coverUrl: 'assets/images/cover-5.svg',
      duration: 20
    },
    {
      id: 'track-6',
      title: 'Cosmic Lullaby',
      artist: 'Deep Orbit',
      album: 'Zero Gravity',
      audioUrl: 'assets/music/cosmic-lullaby.wav',
      coverUrl: 'assets/images/cover-6.svg',
      duration: 22
    },
    {
      id: 'track-7',
      title: 'Cyber Bloom',
      artist: 'Kaito Beats',
      album: 'Digital Garden',
      audioUrl: 'assets/music/cyber-bloom.wav',
      coverUrl: 'assets/images/cover-7.svg',
      duration: 18
    },
    {
      id: 'track-8',
      title: 'Golden Hour',
      artist: 'Mellow Rhodes',
      album: 'Sundown Sessions',
      audioUrl: 'assets/music/golden-hour.wav',
      coverUrl: 'assets/images/cover-8.svg',
      duration: 21
    }
  ];

  /* ========================================================================
     LocalStorage Keys & Safe Storage Helpers
     ======================================================================== */
  const STORAGE_KEYS = {
    VOLUME: 'aurawave_volume',
    MUTED: 'aurawave_muted',
    THEME: 'aurawave_theme',
    FAVORITES: 'aurawave_favorites',
    RECENT: 'aurawave_recent',
    AUTOPLAY: 'aurawave_autoplay',
    SHUFFLE: 'aurawave_shuffle',
    REPEAT: 'aurawave_repeat'
  };

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota or private browsing errors gracefully
    }
  }

  /* ========================================================================
     URL & Metadata Validation Helpers
     ======================================================================== */
  function isValidAudioUrl(url) {
    if (typeof url !== 'string' || !url.trim()) return false;
    const trimmed = url.trim();

    // Disallow dangerous protocols
    if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;

    // Allow relative paths within workspace (e.g., assets/music/track.wav)
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
      return !trimmed.includes('..');
    }

    try {
      const parsed = new URL(trimmed, window.location.href);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'file:';
    } catch (_) {
      return false;
    }
  }

  function getSafeCoverUrl(url) {
    if (typeof url !== 'string' || !url.trim()) return DEFAULT_COVER;
    if (/^(javascript|vbscript):/i.test(url.trim())) return DEFAULT_COVER;
    return url.trim();
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return mins + ':' + String(secs).padStart(2, '0');
  }

  /* ========================================================================
     Application State
     ======================================================================== */
  const savedFavorites = readStorage(STORAGE_KEYS.FAVORITES, []);
  const savedRecent = readStorage(STORAGE_KEYS.RECENT, []);
  const savedVolume = Number(readStorage(STORAGE_KEYS.VOLUME, 0.8));
  const savedRepeat = readStorage(STORAGE_KEYS.REPEAT, 'off');

  const state = {
    currentIndex: 0,
    isPlaying: false,
    isMuted: Boolean(readStorage(STORAGE_KEYS.MUTED, false)),
    volume: Number.isFinite(savedVolume) ? Math.min(1, Math.max(0, savedVolume)) : 0.8,
    previousVolume: 0.8,
    theme: readStorage(STORAGE_KEYS.THEME, 'dark') === 'light' ? 'light' : 'dark',
    autoplay: readStorage(STORAGE_KEYS.AUTOPLAY, true) !== false,
    shuffle: Boolean(readStorage(STORAGE_KEYS.SHUFFLE, false)),
    repeatMode: ['off', 'all', 'one'].includes(savedRepeat) ? savedRepeat : 'off',
    favorites: new Set(Array.isArray(savedFavorites) ? savedFavorites : []),
    recentlyPlayed: Array.isArray(savedRecent) ? savedRecent : [],
    activeView: 'all', // 'all' | 'favorites' | 'recent'
    searchQuery: '',
    isSeeking: false,
    audioLoadError: false
  };

  if (state.volume > 0) {
    state.previousVolume = state.volume;
  }

  /* ========================================================================
     DOM References
     ======================================================================== */
  const audio = document.getElementById('audio-player');

  const dom = {
    root: document.documentElement,
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    openSidebarBtn: document.getElementById('open-sidebar-btn'),
    closeSidebarBtn: document.getElementById('close-sidebar-btn'),
    navItems: document.querySelectorAll('.nav-item'),
    mobileTabs: document.querySelectorAll('.mobile-tab'),
    countAll: document.getElementById('count-all'),
    countFavorites: document.getElementById('count-favorites'),
    countRecent: document.getElementById('count-recent'),

    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),

    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    sidebarThemeToggle: document.getElementById('sidebar-theme-toggle'),
    themeIconSun: document.getElementById('theme-icon-sun'),
    themeIconMoon: document.getElementById('theme-icon-moon'),

    autoplayPillBtn: document.getElementById('autoplay-pill-btn'),
    autoplayStatusText: document.getElementById('autoplay-status-text'),
    sidebarAutoplayToggle: document.getElementById('sidebar-autoplay-toggle'),
    autoplayBtn: document.getElementById('autoplay-btn'),

    errorBanner: document.getElementById('error-banner'),
    errorMessage: document.getElementById('error-message'),
    errorSkipBtn: document.getElementById('error-skip-btn'),
    errorDismissBtn: document.getElementById('error-dismiss-btn'),

    artworkFrame: document.getElementById('artwork-frame'),
    heroCover: document.getElementById('hero-cover'),
    heroTitle: document.getElementById('hero-title'),
    heroArtist: document.getElementById('hero-artist'),
    heroAlbum: document.getElementById('hero-album'),
    playbackStatusBadge: document.getElementById('playback-status-badge'),
    playbackStatusText: document.getElementById('playback-status-text'),
    trackIndexBadge: document.getElementById('track-index-badge'),
    heroFavoriteBtn: document.getElementById('hero-favorite-btn'),
    heroRestartBtn: document.getElementById('hero-restart-btn'),
    heroShuffleBtn: document.getElementById('hero-shuffle-btn'),
    heroPrevBtn: document.getElementById('hero-prev-btn'),
    heroPlayBtn: document.getElementById('hero-play-btn'),
    heroNextBtn: document.getElementById('hero-next-btn'),
    heroRepeatBtn: document.getElementById('hero-repeat-btn'),
    heroProgressBar: document.getElementById('hero-progress-bar'),
    heroProgressFill: document.getElementById('hero-progress-fill'),
    heroCurrentTime: document.getElementById('hero-current-time'),
    heroDuration: document.getElementById('hero-duration'),

    visualizerCanvas: document.getElementById('visualizer-canvas'),

    recentStripSection: document.getElementById('recent-strip-section'),
    recentStrip: document.getElementById('recent-strip'),
    viewAllRecentBtn: document.getElementById('view-all-recent-btn'),

    playlistHeading: document.getElementById('playlist-heading'),
    playlistSubheading: document.getElementById('playlist-subheading'),
    shufflePlayBtn: document.getElementById('shuffle-play-btn'),
    playlistContainer: document.getElementById('playlist-container'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyDescription: document.getElementById('empty-description'),
    resetViewBtn: document.getElementById('reset-view-btn'),

    barCover: document.getElementById('bar-cover'),
    barTitle: document.getElementById('bar-title'),
    barArtist: document.getElementById('bar-artist'),
    barFavoriteBtn: document.getElementById('bar-favorite-btn'),
    shuffleBtn: document.getElementById('shuffle-btn'),
    prevBtn: document.getElementById('prev-btn'),
    restartBtn: document.getElementById('restart-btn'),
    playPauseBtn: document.getElementById('play-pause-btn'),
    nextBtn: document.getElementById('next-btn'),
    repeatBtn: document.getElementById('repeat-btn'),
    progressBar: document.getElementById('progress-bar'),
    progressFill: document.getElementById('progress-fill'),
    currentTime: document.getElementById('current-time'),
    totalDuration: document.getElementById('total-duration'),

    muteBtn: document.getElementById('mute-btn'),
    volIconHigh: document.getElementById('vol-icon-high'),
    volIconLow: document.getElementById('vol-icon-low'),
    volIconMuted: document.getElementById('vol-icon-muted'),
    volumeSlider: document.getElementById('volume-slider'),
    volumePercent: document.getElementById('volume-percent'),

    shortcutsBtn: document.getElementById('shortcuts-btn'),
    sidebarShortcutsBtn: document.getElementById('sidebar-shortcuts-btn'),
    shortcutsModal: document.getElementById('shortcuts-modal'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    toast: document.getElementById('toast')
  };

  /* ========================================================================
     Toast & Error Feedback
     ======================================================================== */
  let toastTimer = null;

  function showToast(message) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.classList.remove('hidden');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 2400);
  }

  function showError(message) {
    state.audioLoadError = true;
    dom.errorMessage.textContent = message;
    dom.errorBanner.classList.remove('hidden');
  }

  function hideError() {
    state.audioLoadError = false;
    dom.errorBanner.classList.add('hidden');
  }

  /* ========================================================================
     Theme & Preference Synchronization
     ======================================================================== */
  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    dom.root.setAttribute('data-theme', state.theme);
    const isLight = state.theme === 'light';

    dom.themeIconSun.classList.toggle('hidden', !isLight);
    dom.themeIconMoon.classList.toggle('hidden', isLight);
    dom.sidebarThemeToggle.setAttribute('aria-checked', String(isLight));
    writeStorage(STORAGE_KEYS.THEME, state.theme);
  }

  function toggleTheme() {
    const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(nextTheme);
    showToast(nextTheme === 'light' ? 'Light theme enabled' : 'Dark theme enabled');
  }

  function updateAutoplayUI() {
    const on = state.autoplay;
    dom.autoplayStatusText.textContent = on ? 'On' : 'Off';
    dom.autoplayPillBtn.classList.toggle('active', on);
    dom.autoplayPillBtn.setAttribute('aria-pressed', String(on));
    dom.sidebarAutoplayToggle.setAttribute('aria-checked', String(on));
    dom.autoplayBtn.classList.toggle('active', on);
    dom.autoplayBtn.setAttribute('aria-pressed', String(on));
    dom.autoplayBtn.title = on ? 'Autoplay: On' : 'Autoplay: Off';
  }

  function toggleAutoplay() {
    state.autoplay = !state.autoplay;
    writeStorage(STORAGE_KEYS.AUTOPLAY, state.autoplay);
    updateAutoplayUI();
    showToast(state.autoplay ? 'Autoplay enabled' : 'Autoplay disabled');
  }

  /* ========================================================================
     Core Song Loading & Playback Controls
     ======================================================================== */
  function getCurrentSong() {
    return SONGS[state.currentIndex] || SONGS[0];
  }

  function updatePlayPauseButtons() {
    const buttons = [dom.heroPlayBtn, dom.playPauseBtn];
    buttons.forEach((btn) => {
      if (!btn) return;
      const playIcon = btn.querySelector('.icon-play');
      const pauseIcon = btn.querySelector('.icon-pause');
      if (playIcon) playIcon.classList.toggle('hidden', state.isPlaying);
      if (pauseIcon) pauseIcon.classList.toggle('hidden', !state.isPlaying);
      btn.setAttribute('aria-label', state.isPlaying ? 'Pause' : 'Play');
    });

    dom.artworkFrame.classList.toggle('playing', state.isPlaying);
    dom.playbackStatusBadge.classList.toggle('is-playing', state.isPlaying);
    dom.playbackStatusText.textContent = state.isPlaying ? 'Now Playing' : 'Paused';
  }

  function updateFavoriteButtons() {
    const song = getCurrentSong();
    const isFav = song ? state.favorites.has(song.id) : false;

    [dom.heroFavoriteBtn, dom.barFavoriteBtn].forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle('active', isFav);
      btn.setAttribute('aria-pressed', String(isFav));
      btn.title = isFav ? 'Remove from Favorites' : 'Add to Favorites';
    });
  }

  function updateSongMetadataUI(song) {
    const title = song.title || 'Untitled Track';
    const artist = song.artist || 'Unknown Artist';
    const album = song.album || 'Single';
    const cover = getSafeCoverUrl(song.coverUrl);

    dom.heroTitle.textContent = title;
    dom.heroArtist.textContent = artist;
    dom.heroAlbum.textContent = album;
    dom.heroCover.src = cover;
    dom.heroCover.alt = title + ' album artwork';

    dom.barTitle.textContent = title;
    dom.barArtist.textContent = artist;
    dom.barCover.src = cover;
    dom.barCover.alt = title + ' cover';

    dom.trackIndexBadge.textContent = 'Track ' + (state.currentIndex + 1) + ' of ' + SONGS.length;

    const fallbackDuration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (song.duration || 0);
    const formattedDuration = formatTime(fallbackDuration);
    dom.heroDuration.textContent = formattedDuration;
    dom.totalDuration.textContent = formattedDuration;

    updateFavoriteButtons();
  }

  function loadSong(index, autoPlay) {
    if (!SONGS.length) return;

    const safeIndex = ((index % SONGS.length) + SONGS.length) % SONGS.length;
    state.currentIndex = safeIndex;
    const song = getCurrentSong();

    hideError();
    updateSongMetadataUI(song);

    // Reset progress UI cleanly
    setProgressVisual(0);
    dom.heroCurrentTime.textContent = '0:00';
    dom.currentTime.textContent = '0:00';

    if (!isValidAudioUrl(song.audioUrl)) {
      audio.removeAttribute('src');
      audio.load();
      state.isPlaying = false;
      updatePlayPauseButtons();
      showError('Invalid or unsafe audio URL for "' + (song.title || 'Track') + '".');
      renderPlaylist();
      return;
    }

    audio.src = song.audioUrl;
    audio.load();
    renderPlaylist();

    if (autoPlay) {
      playSong();
    } else {
      state.isPlaying = false;
      updatePlayPauseButtons();
    }
  }

  function playSong() {
    const song = getCurrentSong();
    if (!song || !isValidAudioUrl(song.audioUrl)) {
      showError('Cannot play "' + (song ? song.title : 'selected track') + '": invalid audio source.');
      return;
    }

    if (!audio.src) {
      audio.src = song.audioUrl;
    }

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          hideError();
          addToRecentlyPlayed(song.id);
        })
        .catch((err) => {
          // Ignore AbortError caused by rapid track switching
          if (err && err.name === 'AbortError') return;
          state.isPlaying = false;
          updatePlayPauseButtons();
          if (err && err.name === 'NotAllowedError') {
            showToast('Click Play to start audio playback');
          } else {
            showError('Unable to play "' + song.title + '". The audio file may be missing or unsupported.');
          }
        });
    } else {
      addToRecentlyPlayed(song.id);
    }
  }

  function pauseSong() {
    audio.pause();
  }

  function togglePlayPause() {
    if (state.isPlaying) {
      pauseSong();
    } else {
      playSong();
    }
  }

  function restartSong() {
    if (!audio.src) {
      loadSong(state.currentIndex, true);
      return;
    }
    audio.currentTime = 0;
    updateProgress();
    if (!state.isPlaying) {
      playSong();
    }
    showToast('Restarted track');
  }

  function getRandomNextIndex() {
    if (SONGS.length <= 1) return 0;
    let nextIdx = state.currentIndex;
    while (nextIdx === state.currentIndex) {
      nextIdx = Math.floor(Math.random() * SONGS.length);
    }
    return nextIdx;
  }

  function nextSong(fromAutoEnd) {
    if (!SONGS.length) return;

    if (fromAutoEnd && state.repeatMode === 'one') {
      audio.currentTime = 0;
      playSong();
      return;
    }

    let nextIndex;
    if (state.shuffle) {
      nextIndex = getRandomNextIndex();
    } else {
      nextIndex = (state.currentIndex + 1) % SONGS.length;
    }

    const shouldPlay = fromAutoEnd ? true : state.isPlaying || true;
    loadSong(nextIndex, shouldPlay);
  }

  function previousSong() {
    if (!SONGS.length) return;

    // If more than 3 seconds into the track, restart it first like Spotify/Apple Music
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      updateProgress();
      return;
    }

    const prevIndex = state.shuffle
      ? getRandomNextIndex()
      : (state.currentIndex - 1 + SONGS.length) % SONGS.length;

    loadSong(prevIndex, true);
  }

  /* ========================================================================
     Progress Bar & Seeking
     ======================================================================== */
  function setProgressVisual(percent) {
    const clamped = Math.min(100, Math.max(0, percent));
    const widthStr = clamped.toFixed(2) + '%';

    dom.heroProgressFill.style.width = widthStr;
    dom.progressFill.style.width = widthStr;
    dom.heroProgressBar.setAttribute('aria-valuenow', String(Math.round(clamped)));
    dom.progressBar.setAttribute('aria-valuenow', String(Math.round(clamped)));
  }

  function updateProgress() {
    if (state.isSeeking) return;
    const duration = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : (getCurrentSong().duration || 0);
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;

    const percent = duration > 0 ? (current / duration) * 100 : 0;
    setProgressVisual(percent);

    const formattedCurrent = formatTime(current);
    dom.heroCurrentTime.textContent = formattedCurrent;
    dom.currentTime.textContent = formattedCurrent;

    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      const formattedDur = formatTime(audio.duration);
      dom.heroDuration.textContent = formattedDur;
      dom.totalDuration.textContent = formattedDur;
    }
  }

  function setProgress(ratio) {
    const clamped = Math.min(1, Math.max(0, ratio));
    const duration = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : (getCurrentSong().duration || 0);

    setProgressVisual(clamped * 100);
    if (duration > 0) {
      const targetTime = clamped * duration;
      dom.heroCurrentTime.textContent = formatTime(targetTime);
      dom.currentTime.textContent = formatTime(targetTime);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = targetTime;
      }
    }
  }

  function attachSeekBehavior(trackEl) {
    if (!trackEl) return;

    function ratioFromPointer(clientX) {
      const rect = trackEl.getBoundingClientRect();
      if (!rect.width) return 0;
      return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    }

    trackEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      state.isSeeking = true;
      trackEl.classList.add('dragging');
      if (trackEl.setPointerCapture) {
        try {
          trackEl.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
      setProgress(ratioFromPointer(e.clientX));
    });

    trackEl.addEventListener('pointermove', (e) => {
      if (!state.isSeeking) return;
      setProgress(ratioFromPointer(e.clientX));
    });

    function finishSeek(e) {
      if (!state.isSeeking) return;
      setProgress(ratioFromPointer(e.clientX));
      state.isSeeking = false;
      trackEl.classList.remove('dragging');
    }

    trackEl.addEventListener('pointerup', finishSeek);
    trackEl.addEventListener('pointercancel', () => {
      state.isSeeking = false;
      trackEl.classList.remove('dragging');
    });

    // Keyboard accessibility on progress slider
    trackEl.addEventListener('keydown', (e) => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      if (!duration) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        audio.currentTime = Math.min(duration, audio.currentTime + 5);
        updateProgress();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        audio.currentTime = Math.max(0, audio.currentTime - 5);
        updateProgress();
      }
    });
  }

  /* ========================================================================
     Volume & Mute Controls
     ======================================================================== */
  function updateVolumeUI() {
    const effectiveVol = state.isMuted ? 0 : state.volume;
    const percent = Math.round(effectiveVol * 100);

    dom.volumeSlider.value = String(effectiveVol);
    dom.volumePercent.textContent = percent + '%';
    dom.volumeSlider.style.background =
      'linear-gradient(to right, #8b5cf6 0%, #3b82f6 ' + percent + '%, var(--track-bg) ' + percent + '%)';

    const muted = state.isMuted || effectiveVol === 0;
    const low = !muted && effectiveVol < 0.5;
    const high = !muted && effectiveVol >= 0.5;

    dom.volIconMuted.classList.toggle('hidden', !muted);
    dom.volIconLow.classList.toggle('hidden', !low);
    dom.volIconHigh.classList.toggle('hidden', !high);

    dom.muteBtn.setAttribute('aria-label', muted ? 'Unmute volume' : 'Mute volume');
    dom.muteBtn.title = muted ? 'Unmute' : 'Mute';
  }

  function setVolume(value) {
    const clamped = Math.min(1, Math.max(0, Number(value)));
    if (!Number.isFinite(clamped)) return;

    state.volume = clamped;
    if (clamped > 0) {
      state.previousVolume = clamped;
      state.isMuted = false;
    } else {
      state.isMuted = true;
    }

    audio.volume = state.volume;
    audio.muted = state.isMuted;

    writeStorage(STORAGE_KEYS.VOLUME, state.volume);
    writeStorage(STORAGE_KEYS.MUTED, state.isMuted);
    updateVolumeUI();
  }

  function toggleMute() {
    if (state.isMuted || state.volume === 0) {
      state.isMuted = false;
      if (state.volume === 0) {
        state.volume = state.previousVolume > 0 ? state.previousVolume : 0.6;
      }
    } else {
      if (state.volume > 0) {
        state.previousVolume = state.volume;
      }
      state.isMuted = true;
    }

    audio.volume = state.volume;
    audio.muted = state.isMuted;

    writeStorage(STORAGE_KEYS.VOLUME, state.volume);
    writeStorage(STORAGE_KEYS.MUTED, state.isMuted);
    updateVolumeUI();
    showToast(state.isMuted ? 'Muted' : 'Volume ' + Math.round(state.volume * 100) + '%');
  }

  /* ========================================================================
     Shuffle & Repeat Modes
     ======================================================================== */
  function updateShuffleUI() {
    [dom.heroShuffleBtn, dom.shuffleBtn].forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle('active', state.shuffle);
      btn.setAttribute('aria-pressed', String(state.shuffle));
      btn.title = state.shuffle ? 'Shuffle: On' : 'Shuffle: Off';
    });
  }

  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    writeStorage(STORAGE_KEYS.SHUFFLE, state.shuffle);
    updateShuffleUI();
    showToast(state.shuffle ? 'Shuffle On' : 'Shuffle Off');
  }

  function updateRepeatUI() {
    const mode = state.repeatMode;
    const isActive = mode !== 'off';
    const isOne = mode === 'one';
    const label = mode === 'one' ? 'Repeat: One' : mode === 'all' ? 'Repeat: All' : 'Repeat: Off';

    [dom.heroRepeatBtn, dom.repeatBtn].forEach((btn) => {
      if (!btn) return;
      btn.classList.toggle('active', isActive);
      btn.title = label;
      btn.setAttribute('aria-label', label);
      const badge = btn.querySelector('.repeat-one-badge');
      if (badge) {
        badge.classList.toggle('hidden', !isOne);
      }
    });
  }

  function toggleRepeat() {
    const order = ['off', 'all', 'one'];
    const nextIdx = (order.indexOf(state.repeatMode) + 1) % order.length;
    state.repeatMode = order[nextIdx];
    writeStorage(STORAGE_KEYS.REPEAT, state.repeatMode);
    updateRepeatUI();

    const labels = {
      off: 'Repeat Off',
      all: 'Repeat All',
      one: 'Repeat One'
    };
    showToast(labels[state.repeatMode]);
  }

  /* ========================================================================
     Favorites & Recently Played
     ======================================================================== */
  function updateCounts() {
    dom.countAll.textContent = String(SONGS.length);
    dom.countFavorites.textContent = String(state.favorites.size);
    dom.countRecent.textContent = String(state.recentlyPlayed.length);
  }

  function toggleFavorite(songId) {
    const targetId = songId || getCurrentSong().id;
    if (!targetId) return;

    if (state.favorites.has(targetId)) {
      state.favorites.delete(targetId);
      showToast('Removed from Favorites');
    } else {
      state.favorites.add(targetId);
      showToast('Added to Favorites');
    }

    writeStorage(STORAGE_KEYS.FAVORITES, Array.from(state.favorites));
    updateFavoriteButtons();
    updateCounts();
    renderPlaylist();
  }

  function addToRecentlyPlayed(songId) {
    if (!songId) return;
    state.recentlyPlayed = [songId, ...state.recentlyPlayed.filter((id) => id !== songId)].slice(0, 8);
    writeStorage(STORAGE_KEYS.RECENT, state.recentlyPlayed);
    updateCounts();
    renderRecentlyPlayed();
    if (state.activeView === 'recent') {
      renderPlaylist();
    }
  }

  function renderRecentlyPlayed() {
    if (!dom.recentStripSection || !dom.recentStrip) return;

    const recentSongs = state.recentlyPlayed
      .map((id) => SONGS.find((s) => s.id === id))
      .filter(Boolean)
      .slice(0, 4);

    if (recentSongs.length === 0 || state.activeView === 'recent') {
      dom.recentStripSection.classList.add('hidden');
      return;
    }

    dom.recentStripSection.classList.remove('hidden');
    dom.recentStrip.replaceChildren();

    recentSongs.forEach((song) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'recent-card';
      card.addEventListener('click', () => {
        const idx = SONGS.findIndex((s) => s.id === song.id);
        if (idx !== -1) loadSong(idx, true);
      });

      const img = document.createElement('img');
      img.src = getSafeCoverUrl(song.coverUrl);
      img.alt = (song.title || 'Track') + ' cover';
      img.loading = 'lazy';

      const meta = document.createElement('div');
      meta.className = 'recent-card-meta';

      const title = document.createElement('p');
      title.className = 'recent-card-title';
      title.textContent = song.title || 'Untitled';

      const artist = document.createElement('p');
      artist.className = 'recent-card-artist';
      artist.textContent = song.artist || 'Unknown Artist';

      meta.append(title, artist);
      card.append(img, meta);
      dom.recentStrip.appendChild(card);
    });
  }

  /* ========================================================================
     Playlist Rendering & Search Filtering (Safe DOM Construction)
     ======================================================================== */
  function getVisibleSongs() {
    let baseList;

    if (state.activeView === 'favorites') {
      baseList = SONGS.filter((song) => state.favorites.has(song.id));
    } else if (state.activeView === 'recent') {
      baseList = state.recentlyPlayed
        .map((id) => SONGS.find((s) => s.id === id))
        .filter(Boolean);
    } else {
      baseList = SONGS.slice();
    }

    const query = state.searchQuery.trim().toLowerCase();
    if (!query) return baseList;

    return baseList.filter((song) => {
      const title = (song.title || '').toLowerCase();
      const artist = (song.artist || '').toLowerCase();
      const album = (song.album || '').toLowerCase();
      return title.includes(query) || artist.includes(query) || album.includes(query);
    });
  }

  function createHeartSvg() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '17');
    svg.setAttribute('height', '17');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute(
      'd',
      'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'
    );
    svg.appendChild(path);
    return svg;
  }

  function renderPlaylist() {
    const visibleSongs = getVisibleSongs();
    const currentSong = getCurrentSong();

    const viewTitles = {
      all: 'All Songs',
      favorites: 'Favorite Songs',
      recent: 'Recently Played'
    };

    dom.playlistHeading.textContent = viewTitles[state.activeView] || 'All Songs';
    const trackWord = visibleSongs.length === 1 ? 'track' : 'tracks';
    dom.playlistSubheading.textContent = state.searchQuery.trim()
      ? visibleSongs.length + ' ' + trackWord + ' matching "' + state.searchQuery.trim() + '"'
      : visibleSongs.length + ' ' + trackWord + ' in this view';

    dom.playlistContainer.replaceChildren();

    if (visibleSongs.length === 0) {
      dom.emptyState.classList.remove('hidden');
      if (state.searchQuery.trim()) {
        dom.emptyTitle.textContent = 'No matching songs found';
        dom.emptyDescription.textContent = 'Try searching for a different title, artist, or album.';
      } else if (state.activeView === 'favorites') {
        dom.emptyTitle.textContent = 'No favorite songs yet';
        dom.emptyDescription.textContent = 'Click the heart icon on any song to save it to your favorites.';
      } else {
        dom.emptyTitle.textContent = 'No recently played songs';
        dom.emptyDescription.textContent = 'Play any track and your listening history will appear here.';
      }
      return;
    }

    dom.emptyState.classList.add('hidden');

    visibleSongs.forEach((song, displayIdx) => {
      const isCurrent = currentSong && song.id === currentSong.id;
      const isFav = state.favorites.has(song.id);
      const songIndex = SONGS.findIndex((s) => s.id === song.id);

      const li = document.createElement('li');
      li.className = 'playlist-item' + (isCurrent ? ' active' : '') + (isCurrent && state.isPlaying ? ' is-playing' : '');
      li.tabIndex = 0;
      li.setAttribute('aria-current', isCurrent ? 'true' : 'false');

      // Column 1: Index or Animated Equalizer
      const numCell = document.createElement('div');
      numCell.className = 'track-num';
      if (isCurrent && state.isPlaying) {
        const eq = document.createElement('span');
        eq.className = 'eq-mini';
        eq.append(document.createElement('span'), document.createElement('span'), document.createElement('span'));
        numCell.appendChild(eq);
      } else {
        numCell.textContent = String(displayIdx + 1);
      }

      // Column 2: Cover + Title & Artist
      const mainCell = document.createElement('div');
      mainCell.className = 'track-main';

      const thumb = document.createElement('img');
      thumb.className = 'track-thumb';
      thumb.src = getSafeCoverUrl(song.coverUrl);
      thumb.alt = (song.title || 'Track') + ' cover';
      thumb.loading = 'lazy';
      thumb.addEventListener('error', () => {
        thumb.src = DEFAULT_COVER;
      });

      const info = document.createElement('div');
      info.className = 'track-info';

      const titleEl = document.createElement('p');
      titleEl.className = 'track-title';
      titleEl.textContent = song.title || 'Untitled Track';

      const artistEl = document.createElement('p');
      artistEl.className = 'track-artist';
      artistEl.textContent = song.artist || 'Unknown Artist';

      info.append(titleEl, artistEl);
      mainCell.append(thumb, info);

      // Column 3: Album
      const albumCell = document.createElement('span');
      albumCell.className = 'track-album';
      albumCell.textContent = song.album || 'Single';

      // Column 4: Duration
      const durationCell = document.createElement('span');
      durationCell.className = 'track-duration';
      durationCell.textContent = formatTime(song.duration || 0);

      // Column 5: Favorite Toggle Button
      const favCell = document.createElement('div');
      favCell.className = 'track-fav-cell';

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'icon-btn favorite-btn' + (isFav ? ' active' : '');
      favBtn.setAttribute('aria-label', (isFav ? 'Remove ' : 'Add ') + (song.title || 'song') + ' from favorites');
      favBtn.setAttribute('aria-pressed', String(isFav));
      favBtn.appendChild(createHeartSvg());

      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(song.id);
      });

      favCell.appendChild(favBtn);

      li.append(numCell, mainCell, albumCell, durationCell, favCell);

      li.addEventListener('click', () => {
        if (songIndex === -1) return;
        if (isCurrent) {
          togglePlayPause();
        } else {
          loadSong(songIndex, true);
        }
      });

      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          li.click();
        }
      });

      dom.playlistContainer.appendChild(li);
    });
  }

  function searchSongs(query) {
    state.searchQuery = typeof query === 'string' ? query : '';
    dom.clearSearchBtn.classList.toggle('hidden', state.searchQuery.length === 0);
    renderPlaylist();
  }

  function setActiveView(view) {
    state.activeView = ['all', 'favorites', 'recent'].includes(view) ? view : 'all';

    dom.navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === state.activeView);
    });
    dom.mobileTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.view === state.activeView);
    });

    closeMobileSidebar();
    renderRecentlyPlayed();
    renderPlaylist();
  }

  /* ========================================================================
     Music Visualizer Canvas Animation
     ======================================================================== */
  const visualizerCtx = dom.visualizerCanvas ? dom.visualizerCanvas.getContext('2d') : null;
  const BAR_COUNT = 44;
  const barHeights = new Array(BAR_COUNT).fill(0.12);
  let visualizerPhase = 0;

  function drawVisualizer() {
    if (!visualizerCtx || !dom.visualizerCanvas) return;

    const canvas = dom.visualizerCanvas;
    const width = canvas.width;
    const height = canvas.height;

    visualizerCtx.clearRect(0, 0, width, height);

    const gradient = visualizerCtx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, '#a855f7');
    gradient.addColorStop(0.5, '#6366f1');
    gradient.addColorStop(1, '#3b82f6');
    visualizerCtx.fillStyle = gradient;

    const gap = 5;
    const barWidth = (width - gap * (BAR_COUNT - 1)) / BAR_COUNT;

    if (state.isPlaying) {
      visualizerPhase += 0.085;
    }

    for (let i = 0; i < BAR_COUNT; i++) {
      let target = 0.1;
      if (state.isPlaying) {
        const waveA = Math.sin(visualizerPhase + i * 0.34);
        const waveB = Math.cos(visualizerPhase * 1.45 - i * 0.21);
        const waveC = Math.sin(visualizerPhase * 0.7 + i * 0.62);
        const centerWeight = 1 - Math.abs(i - BAR_COUNT / 2) / (BAR_COUNT * 0.85);
        target = Math.min(0.95, Math.max(0.14, (0.42 + 0.25 * waveA + 0.18 * waveB + 0.12 * waveC) * (0.65 + 0.45 * centerWeight)));
      }

      barHeights[i] += (target - barHeights[i]) * (state.isPlaying ? 0.24 : 0.12);
      const barH = Math.max(4, barHeights[i] * (height - 8));
      const x = i * (barWidth + gap);
      const y = (height - barH) / 2;
      const radius = Math.min(barWidth / 2, 4);

      visualizerCtx.beginPath();
      if (typeof visualizerCtx.roundRect === 'function') {
        visualizerCtx.roundRect(x, y, barWidth, barH, radius);
      } else {
        visualizerCtx.rect(x, y, barWidth, barH);
      }
      visualizerCtx.fill();
    }

    window.requestAnimationFrame(drawVisualizer);
  }

  /* ========================================================================
     Mobile Sidebar & Shortcuts Modal Helpers
     ======================================================================== */
  function openMobileSidebar() {
    dom.sidebar.classList.add('open');
    dom.sidebarBackdrop.classList.add('visible');
  }

  function closeMobileSidebar() {
    dom.sidebar.classList.remove('open');
    dom.sidebarBackdrop.classList.remove('visible');
  }

  function openShortcutsModal() {
    dom.shortcutsModal.classList.remove('hidden');
    dom.closeModalBtn.focus();
  }

  function closeShortcutsModal() {
    dom.shortcutsModal.classList.add('hidden');
  }

  /* ========================================================================
     HTML5 Audio Event Listeners
     ======================================================================== */
  audio.addEventListener('loadedmetadata', () => {
    const currentSong = getCurrentSong();
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      if (currentSong) {
        currentSong.duration = audio.duration;
      }
      const formatted = formatTime(audio.duration);
      dom.heroDuration.textContent = formatted;
      dom.totalDuration.textContent = formatted;
      renderPlaylist();
    }
  });

  audio.addEventListener('timeupdate', updateProgress);

  audio.addEventListener('play', () => {
    state.isPlaying = true;
    updatePlayPauseButtons();
    renderPlaylist();
  });

  audio.addEventListener('pause', () => {
    state.isPlaying = false;
    updatePlayPauseButtons();
    renderPlaylist();
  });

  audio.addEventListener('ended', () => {
    if (state.repeatMode === 'one') {
      audio.currentTime = 0;
      playSong();
      return;
    }

    if (state.autoplay || state.repeatMode === 'all') {
      nextSong(true);
    } else {
      state.isPlaying = false;
      updatePlayPauseButtons();
      renderPlaylist();
    }
  });

  audio.addEventListener('error', () => {
    const song = getCurrentSong();
    state.isPlaying = false;
    updatePlayPauseButtons();
    renderPlaylist();
    showError('Could not load "' + (song ? song.title : 'this track') + '". Please check the audio file or skip to the next song.');
  });

  /* ========================================================================
     UI Event Bindings
     ======================================================================== */
  function bindEvents() {
    // Play / Pause
    dom.heroPlayBtn.addEventListener('click', togglePlayPause);
    dom.playPauseBtn.addEventListener('click', togglePlayPause);

    // Next / Previous / Restart
    dom.heroNextBtn.addEventListener('click', () => nextSong(false));
    dom.nextBtn.addEventListener('click', () => nextSong(false));
    dom.heroPrevBtn.addEventListener('click', previousSong);
    dom.prevBtn.addEventListener('click', previousSong);
    dom.heroRestartBtn.addEventListener('click', restartSong);
    dom.restartBtn.addEventListener('click', restartSong);

    // Shuffle / Repeat / Autoplay
    dom.heroShuffleBtn.addEventListener('click', toggleShuffle);
    dom.shuffleBtn.addEventListener('click', toggleShuffle);
    dom.heroRepeatBtn.addEventListener('click', toggleRepeat);
    dom.repeatBtn.addEventListener('click', toggleRepeat);

    dom.autoplayPillBtn.addEventListener('click', toggleAutoplay);
    dom.sidebarAutoplayToggle.addEventListener('click', toggleAutoplay);
    dom.autoplayBtn.addEventListener('click', toggleAutoplay);

    // Shuffle Play button in playlist header
    dom.shufflePlayBtn.addEventListener('click', () => {
      if (!state.shuffle) {
        state.shuffle = true;
        writeStorage(STORAGE_KEYS.SHUFFLE, true);
        updateShuffleUI();
      }
      loadSong(getRandomNextIndex(), true);
      showToast('Playing shuffled tracks');
    });

    // Favorites
    dom.heroFavoriteBtn.addEventListener('click', () => toggleFavorite());
    dom.barFavoriteBtn.addEventListener('click', () => toggleFavorite());

    // Volume & Mute
    dom.volumeSlider.addEventListener('input', (e) => setVolume(e.target.value));
    dom.muteBtn.addEventListener('click', toggleMute);

    // Progress Seeking
    attachSeekBehavior(dom.heroProgressBar);
    attachSeekBehavior(dom.progressBar);

    // Search
    dom.searchInput.addEventListener('input', (e) => searchSongs(e.target.value));
    dom.clearSearchBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      searchSongs('');
      dom.searchInput.focus();
    });

    // Navigation Views
    dom.navItems.forEach((btn) => {
      btn.addEventListener('click', () => setActiveView(btn.dataset.view));
    });
    dom.mobileTabs.forEach((tab) => {
      tab.addEventListener('click', () => setActiveView(tab.dataset.view));
    });
    dom.viewAllRecentBtn.addEventListener('click', () => setActiveView('recent'));
    dom.resetViewBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      state.searchQuery = '';
      dom.clearSearchBtn.classList.add('hidden');
      setActiveView('all');
    });

    // Theme
    dom.themeToggleBtn.addEventListener('click', toggleTheme);
    dom.sidebarThemeToggle.addEventListener('click', toggleTheme);

    // Mobile Sidebar
    dom.openSidebarBtn.addEventListener('click', openMobileSidebar);
    dom.closeSidebarBtn.addEventListener('click', closeMobileSidebar);
    dom.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    // Error Banner Actions
    dom.errorSkipBtn.addEventListener('click', () => nextSong(false));
    dom.errorDismissBtn.addEventListener('click', hideError);

    // Shortcuts Modal
    dom.shortcutsBtn.addEventListener('click', openShortcutsModal);
    dom.sidebarShortcutsBtn.addEventListener('click', () => {
      closeMobileSidebar();
      openShortcutsModal();
    });
    dom.closeModalBtn.addEventListener('click', closeShortcutsModal);
    dom.shortcutsModal.addEventListener('click', (e) => {
      if (e.target === dom.shortcutsModal) closeShortcutsModal();
    });

    // Cover fallback if image fails to load
    [dom.heroCover, dom.barCover].forEach((imgEl) => {
      imgEl.addEventListener('error', () => {
        if (!imgEl.src.endsWith(DEFAULT_COVER)) {
          imgEl.src = DEFAULT_COVER;
        }
      });
    });

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      const isTextInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      const isRangeInput = isTextInput && document.activeElement.type === 'range';

      if (e.key === 'Escape') {
        closeShortcutsModal();
        closeMobileSidebar();
        return;
      }

      // Do not hijack typing inside search box
      if (isTextInput && !isRangeInput) return;

      if (e.code === 'Space') {
        // Avoid double-toggling if a button currently has focus
        if (activeTag === 'BUTTON') return;
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'ArrowRight') {
        if (isRangeInput) return;
        e.preventDefault();
        nextSong(false);
      } else if (e.key === 'ArrowLeft') {
        if (isRangeInput) return;
        e.preventDefault();
        previousSong();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const baseVol = state.isMuted ? 0 : state.volume;
        setVolume(Math.min(1, Number((baseVol + 0.05).toFixed(2))));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const baseVol = state.isMuted ? 0 : state.volume;
        setVolume(Math.max(0, Number((baseVol - 0.05).toFixed(2))));
      }
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */
  function init() {
    applyTheme(state.theme);
    audio.volume = state.volume;
    audio.muted = state.isMuted;

    updateVolumeUI();
    updateAutoplayUI();
    updateShuffleUI();
    updateRepeatUI();
    updateCounts();

    bindEvents();
    loadSong(0, false);
    renderRecentlyPlayed();
    drawVisualizer();
  }

  init();
})();
