/**
 * Main Application Logic
 * Handles data loading, UI updates, and user interactions
 */

// Import all functions from stats.js
import {
  Metric,
  Milestone,
  isGameOwned,
  getCopyArrivalDate,
  isCopyOnShelf,
  didCopyArriveInYear,
  wasGameAcquiredInYear,
  isPlayInYear,
  getAvailableYears,
  calculateHourHIndex,
  calculateTraditionalHIndex,
  calculatePlaySessionHIndex,
  calculateAllTimeHIndexThroughYear,
  calculateHIndexIncrease,
  getNewHIndexGames,
  calculatePeopleHIndex,
  calculateAllTimePeopleHIndexThroughYear,
  calculatePeopleHIndexIncrease,
  getPeopleHIndexBreakdown,
  getNewPeopleHIndexGames,
  calculateHIndexExactlyRightPlays,
  calculateStaircaseLevelExactlyRightPlays,
  calculatePeopleHIndexExactlyRightPlays,
  calculateMilestoneIncrease,
  getNewMilestoneGames,
  getSkippedMilestoneCount,
  getTotalBGGEntries,
  getTotalGamesOwned,
  getTotalExpansions,
  getTotalPlays,
  getTotalDaysPlayed,
  getDailySessionStats,
  getTotalGamesPlayed,
  getUniqueGamesPlayed,
  getTotalPlayTime,
  getMilestones,
  getMilestoneCountThroughYear,
  getGamesWithUnknownAcquisitionDate,
  getOwnedGamesNeverPlayed,
  getOwnedBaseGamesMissingPricePaid,
  getOwnedBaseGamesWithoutRating,
  getPreorderedCopies,
  getSuggestedGames,
  getHIndexBreakdown,
  getHourHIndexBreakdown,
  getPlayTimeByGame,
  getDaysPlayedByGame,
  getTopGamesByMetric,
  getTopNewToMeGames,
  getTopReturningGames,
  getTimeAndActivityStats,
  getLoggingTotals,
  getSoloStats,
  getPlayerStats,
  getLocationStats,
  getSoloGameStats,
  getTopPlayerByMetric,
  getTopLocationByMetric,
  getTopSoloGameByHours,
  getLongestSinglePlays,
  getTopGamesByUniquePlayers,
  getTopGamesByUniqueLocations,
  getAllLocationsBySession,
  getMostConsistentGame,
  ValueClub,
  getTotalCost,
  getValueClubGames,
  calculateValueClubIncrease,
  getNewValueClubGames,
  getSkippedValueClubCount,
  getCostPerMetricStats,
  getShelfOfShame,
  getShelfOfShameChanges,
  getPlayedRatingBreakdown,
  getCollectionRatingBreakdown,
  calculateHourStaircaseLevel,
  calculateSessionStaircaseLevel,
  calculatePlayStaircaseLevel,
  calculateAllTimeStaircaseLevelThroughYear,
  calculateStaircaseLevelIncrease,
  getStaircaseLevelBreakdown,
  getHourStaircaseLevelBreakdown,
  getNewStaircaseLevelGames,
  getGamePricePaid,
  calculateCostPerMetric,
  getGameRankings,
  getFavoriteScores,
  createFavoriteComparator,
  getFavoriteRank,
  getFavoriteChanges,
  getTopFavoriteBreakdown,
  ALL_GAMES_TAG,
  getTopTenSections,
  getDataTagGroups,
  AchievementType,
  getAchievements,
  searchGames,
  getLinkedBaseGame,
  getMetricValuesThroughYear,
  FILTER_SCOPES,
  DATA_TAG_FILTER_SCOPE,
  getMonthRange,
  calculateValueAsOfEachMonth,
  getAxisTicks,
} from './stats.js';

import { escapeHtml, highlightMatches, formatApproximateHours, formatCostLabel, formatDateShort, formatDateWithWeekday, formatDateWithWeekdayAndYear, formatDateWithYear, formatDurationHM, formatLargeNumber, renderRatingHexagon, renderInfoTooltip, renderExperimentalBadge, renderScopeIcons } from './formatting.js';
import { tableColumnConfigs, dataTagTableColumns, getDefaultSort, sortTableData, createSortableHeaderHtml } from './table-sorting.js';

/**
 * Helper: Get the copy whose acquisition date represents a game (first owned copy, else first copy)
 * @param {Object} game - Game object
 * @returns {Object|null} copy, or null if the game has no copies
 */
function getGameAcquisitionCopy(game) {
  if (!game.copies || game.copies.length === 0) return null;
  return game.copies.find(copy => copy.status.owned === true) || game.copies[0];
}

/**
 * Helper: Get acquisition date for a game (from first owned or first copy)
 * @param {Object} game - Game object
 * @returns {string|null} acquisition date in YYYY-MM-DD format or null
 */
function getGameAcquisitionDate(game) {
  return getGameAcquisitionCopy(game)?.acquisitionDate || null;
}

function getGameArrivalDate(game) {
  const copy = game.copies.find(c => c.status.owned === true) || game.copies[0];
  return copy ? getCopyArrivalDate(copy) : null;
}

function getNeverPlayedCopy(game, year = null) {
  return year
    ? game.copies.find(copy => didCopyArriveInYear(copy, year))
    : game.copies.find(isCopyOnShelf);
}

function formatAcquisitionDateWithDelivery(copy) {
  const acquisitionDate = copy?.acquisitionDate || 'Unknown';
  if (copy?.status.preordered) {
    return `${acquisitionDate} (preordered, not delivered yet)`;
  }
  if (copy?.inventoryDate) {
    return `${acquisitionDate} (delivered ${copy.inventoryDate})`;
  }
  return acquisitionDate;
}

function formatAcquiredOrArrivedDate(copy) {
  if (copy.inventoryDate) {
    return `${copy.inventoryDate} (acquired ${copy.acquisitionDate || 'Unknown'})`;
  }
  return copy.acquisitionDate || 'Unknown';
}

/**
 * Helper: Get all initials from game name for placeholder
 * @param {string} name - Game name
 * @returns {string} Initials string
 */
function getGameInitials(name) {
  const words = name.split(/\s+/);

  // Filter out first word if it's a common article
  const filteredWords = words[0] && ['the', 'a', 'an', 'of', 'and'].includes(words[0].toLowerCase())
    ? words.slice(1)
    : words;

  if (filteredWords.length === 0) {
    return name.substring(0, 2).toUpperCase();
  }

  // Get first letter of each word
  return filteredWords.map(word => word[0]).join('').toUpperCase();
}

/**
 * Helper: Render game name with thumbnail image
 * Progressive enhancement: text-first, image enhances
 * @param {Object} game - Game object with name, thumbnailUrl, coverUrl
 * @returns {string} HTML string for table cell content
 */
function renderGameNameWithThumbnail(game) {
  const hasImage = !!game.thumbnailUrl;
  const initials = getGameInitials(game.name);

  let imageHTML;
  if (hasImage) {
    imageHTML = `
      <img
        src="${game.thumbnailUrl}"
        alt="${game.name} cover"
        class="game-thumbnail"
        onerror="this.classList.add('game-thumbnail-error'); this.style.display='none'; this.nextElementSibling.classList.remove('game-thumbnail-placeholder-hidden');"
      />
      <div class="game-thumbnail-placeholder game-thumbnail-placeholder-hidden">
        ${initials}
      </div>
    `;
  } else {
    imageHTML = `
      <div class="game-thumbnail-placeholder">
        ${initials}
      </div>
    `;
  }

  return `
    <div class="game-name-with-image game-image-clickable" data-game-id="${game.id}">
      ${imageHTML}
      <span class="game-name">${game.name}</span>
    </div>
  `;
}

/**
 * Helper: Render just the game cover thumbnail (no name)
 * Used for compact displays like top games row values
 * @param {Object} game - Game object with name, thumbnailUrl, coverUrl
 * @returns {string} HTML string for thumbnail only
 */
function renderGameThumbnailOnly(game) {
  const hasImage = !!game.thumbnailUrl;
  const initials = getGameInitials(game.name);

  if (hasImage) {
    return `
      <img
        src="${game.thumbnailUrl}"
        alt="${game.name} cover"
        title="${game.name}"
        class="game-thumbnail game-image-clickable"
        data-game-id="${game.id}"
        onerror="this.classList.add('game-thumbnail-error'); this.style.display='none'; this.nextElementSibling.classList.remove('game-thumbnail-placeholder-hidden');"
      />
      <div class="game-thumbnail-placeholder game-thumbnail-placeholder-hidden game-image-clickable" data-game-id="${game.id}" title="${game.name}">
        ${initials}
      </div>
    `;
  } else {
    return `
      <div class="game-thumbnail-placeholder game-image-clickable" data-game-id="${game.id}" title="${game.name}">
        ${initials}
      </div>
    `;
  }
}

/**
 * Helper: Render game name with tiny inline thumbnail for summary text
 * Used in Year in Review summary where images should be inline with text
 * @param {Object} game - Game object with name, thumbnailUrl, coverUrl
 * @returns {string} HTML string with tiny image and bold name
 */
function renderGameNameWithTinyThumbnail(game) {
  const imageHTML = game.thumbnailUrl
    ? `<img src="${game.thumbnailUrl}" alt="" class="game-thumbnail-tiny" />`
    : '';

  return `<span class="game-image-clickable" data-game-id="${game.id}">${imageHTML}<strong>${game.name}</strong></span>`;
}

const FAVORITE_SCORE_EXPLANATION = 'Combines your rating with hours played and how many different months you played in. Older hours and months count for less: half after two years. A game with no rating is scored as a 5.';

// Shelf gallery photos
const shelfPhotos = [
    { src: 'images/shelves/full.jpg', type: 'full' },
    { src: 'images/shelves/case-01.jpg', type: 'case' },
    { src: 'images/shelves/case-02.jpg', type: 'case' },
    { src: 'images/shelves/case-03.jpg', type: 'case' },
    { src: 'images/shelves/case-04.jpg', type: 'case' },
    { src: 'images/shelves/case-05.jpg', type: 'case' },
    { src: 'images/shelves/case-06.jpg', type: 'case' },
    { src: 'images/shelves/case-07.jpg', type: 'case' },
    { src: 'images/shelves/case-08.jpg', type: 'case' },
];

// Track current gallery index for arrow key navigation
let currentGalleryIndex = -1;

/**
 * Initialize image modal for click-to-enlarge functionality
 * Creates modal element and sets up event listeners
 */
/**
 * Show every [data-tooltip] element's text in one shared tooltip kept inside the viewport, on hover or tap.
 * It lives on <body> so card transforms and the sticky header can't clip or cover it.
 */
function initializeTooltips() {
    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip';
    tooltip.setAttribute('role', 'tooltip');
    document.body.appendChild(tooltip);

    let shownTarget = null;
    const hideTooltip = () => {
        tooltip.classList.remove('tooltip--visible');
        shownTarget?.classList.remove('tooltip-target');
        shownTarget = null;
    };
    const showTooltip = (target) => {
        if (target === shownTarget) return;
        hideTooltip();
        shownTarget = target;
        target.classList.add('tooltip-target');
        tooltip.textContent = target.dataset.tooltip;
        positionTooltip(tooltip, target);
        tooltip.classList.add('tooltip--visible');
    };

    const updateTooltip = (e) => {
        const target = e.target.closest('[data-tooltip]');
        if (target) {
            showTooltip(target);
        } else {
            hideTooltip();
        }
    };

    document.addEventListener('pointerover', (e) => {
        if (e.pointerType !== 'touch') updateTooltip(e);
    });
    document.addEventListener('pointerout', (e) => {
        if (e.pointerType !== 'touch' && !e.relatedTarget) hideTooltip();
    });
    window.addEventListener('scroll', hideTooltip, true);

    // A finger has no hover: touching shows the tooltip until the next touch or scroll,
    // and dragging along a line chart moves it from month to month
    let draggedMonths = null;
    document.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch' || !e.isPrimary) return;
        updateTooltip(e);
        draggedMonths = e.target.closest('.line-chart-months');
    });
    document.addEventListener('pointermove', (e) => {
        if (!draggedMonths || !e.isPrimary) return;
        const months = draggedMonths.children;
        const { left, width } = draggedMonths.getBoundingClientRect();
        const index = Math.floor((e.clientX - left) / width * months.length);
        showTooltip(months[Math.min(Math.max(index, 0), months.length - 1)]);
    });
    document.addEventListener('pointerup', () => {
        draggedMonths = null;
    });
    document.addEventListener('pointercancel', () => {
        draggedMonths = null;
        hideTooltip();
    });
}

/**
 * Place the tooltip above its target, or below when the sticky header or the top of the viewport is in the way
 * @param {HTMLElement} tooltip - Shared tooltip element
 * @param {HTMLElement} target - Element being hovered
 */
function positionTooltip(tooltip, target) {
    const gap = 8;
    const margin = 8;
    const targetRect = target.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const minTop = Math.max(margin, document.querySelector('header').getBoundingClientRect().bottom);
    const viewportWidth = document.documentElement.clientWidth;

    let top = targetRect.top - tooltipRect.height - gap;
    if (top < minTop) {
        top = targetRect.bottom + gap;
    }

    const centeredLeft = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
    const left = Math.min(Math.max(centeredLeft, margin), viewportWidth - tooltipRect.width - margin);

    tooltip.style.top = `${top}px`;
    tooltip.style.left = `${left}px`;
}

function initializeImageModal() {
  // Create modal element
  const modal = document.createElement('div');
  modal.id = 'image-modal';
  modal.className = 'image-modal';
  modal.innerHTML = `
    <button class="image-modal-nav image-modal-prev" aria-label="Previous image">&#8249;</button>
    <img src="" alt="" class="image-modal-content" />
    <button class="image-modal-nav image-modal-next" aria-label="Next image">&#8250;</button>
  `;
  document.body.appendChild(modal);

  const modalImg = modal.querySelector('.image-modal-content');
  const prevBtn = modal.querySelector('.image-modal-prev');
  const nextBtn = modal.querySelector('.image-modal-next');

  // Zoom state
  let isZoomed = false;
  let translateX = 0;
  let translateY = 0;

  function resetZoom() {
    isZoomed = false;
    translateX = 0;
    translateY = 0;
    modalImg.style.transform = '';
    modalImg.style.cursor = '';
    modal.classList.remove('zoomed');
  }

  function updateNavButtons() {
    // Only show nav buttons for gallery images
    const isGalleryImage = currentGalleryIndex >= 0;
    prevBtn.style.display = isGalleryImage ? '' : 'none';
    nextBtn.style.display = isGalleryImage ? '' : 'none';
    prevBtn.disabled = currentGalleryIndex <= 0;
    nextBtn.disabled = currentGalleryIndex >= shelfPhotos.length - 1;
  }

  function navigatePrev() {
    if (currentGalleryIndex > 0) {
      replaceModal((p) => p.set('photo', String(currentGalleryIndex - 1)));
    }
  }

  function navigateNext() {
    if (currentGalleryIndex >= 0 && currentGalleryIndex < shelfPhotos.length - 1) {
      replaceModal((p) => p.set('photo', String(currentGalleryIndex + 1)));
    }
  }

  function renderImageModal(photoParam) {
    const index = photoParam === null ? -1 : parseInt(photoParam, 10);
    const isValid = index >= 0 && index < shelfPhotos.length;

    if (!isValid) {
      if (modal.classList.contains('active')) {
        modal.classList.remove('active');
        currentGalleryIndex = -1;
        resetZoom();
        setTimeout(() => {
          modalImg.src = '';
        }, 200); // Clear after fade-out
      }
      return;
    }

    currentGalleryIndex = index;
    resetZoom();
    modalImg.src = shelfPhotos[index].src;
    modalImg.alt = `Shelf photo ${index + 1}`;
    modal.classList.add('active');
    updateNavButtons();
  }

  setImageModalState = renderImageModal;

  // Navigation button clicks
  prevBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigatePrev();
  });

  nextBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    navigateNext();
  });

  // Detect touch device (has native pinch-to-zoom)
  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // Handle image click for zoom toggle (desktop only)
  if (!isTouchDevice) {
    modalImg.addEventListener('click', (e) => {
      e.stopPropagation();

      if (!isZoomed) {
        // Zoom in
        isZoomed = true;
        modal.classList.add('zoomed');
      } else {
        // Zoom out
        resetZoom();
      }
    });

    // Pan by moving mouse when zoomed
    modal.addEventListener('mousemove', (e) => {
      if (!isZoomed) return;

      const rect = modal.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;

      // Convert 0-1 range to translation offset (centered at 0.5)
      translateX = (0.5 - x) * 100;
      translateY = (0.5 - y) * 100;

      modalImg.style.transform = `scale(2) translate(${translateX}%, ${translateY}%)`;
    });
  }

  // Close on backdrop click (not image)
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      requestCloseModal();
    }
  });

  // Keyboard navigation
  document.addEventListener('keyup', (e) => {
    if (!modal.classList.contains('active')) return;

    if (e.key === 'Escape') {
      if (isZoomed) {
        resetZoom();
      } else {
        requestCloseModal();
      }
    } else if (e.key === 'ArrowLeft') {
      navigatePrev();
    } else if (e.key === 'ArrowRight') {
      navigateNext();
    }
  });

  // Swipe navigation for touch devices
  let touchStartX = 0;
  let touchEndX = 0;
  let wasMultiTouch = false;
  let wasZoomedDuringTouch = false;

  modal.addEventListener('touchstart', (e) => {
    // Track if this is a multi-touch gesture (pinch zoom)
    if (e.touches.length > 1) {
      wasMultiTouch = true;
    } else {
      wasMultiTouch = false;
      touchStartX = e.changedTouches[0].screenX;
    }
    // Track if zoomed at start of touch
    wasZoomedDuringTouch = window.visualViewport && window.visualViewport.scale > 1;
  }, { passive: true });

  // Track if additional fingers are added during touch
  modal.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) {
      wasMultiTouch = true;
    }
  }, { passive: true });

  modal.addEventListener('touchend', (e) => {
    // Don't interpret as swipe if:
    // - Multi-touch gesture (pinch zoom)
    // - User was zoomed at start (panning)
    // - User is still zoomed (shouldn't happen but safety check)
    const isCurrentlyZoomed = window.visualViewport && window.visualViewport.scale > 1;
    if (wasMultiTouch || wasZoomedDuringTouch || isCurrentlyZoomed) return;

    touchEndX = e.changedTouches[0].screenX;
    const swipeDistance = touchEndX - touchStartX;
    const minSwipeDistance = 50;

    if (swipeDistance > minSwipeDistance) {
      // Swiped right - go to previous
      navigatePrev();
    } else if (swipeDistance < -minSwipeDistance) {
      // Swiped left - go to next
      navigateNext();
    }
  }, { passive: true });

  // Event delegation for thumbnail clicks
  document.addEventListener('click', (e) => {
    const thumbnail = e.target.closest('.game-image-clickable');
    if (thumbnail) {
      e.stopPropagation(); // Prevent click from bubbling to parent row handlers
      const gameId = thumbnail.dataset.gameId;
      if (gameId) {
        // Game thumbnail/name → open game detail modal
        openGameDetailModal(parseInt(gameId));
      } else {
        // Shelf gallery photo → open image modal
        const fullImageUrl = thumbnail.dataset.fullImage;
        if (fullImageUrl) {
          const galleryIndex = shelfPhotos.findIndex(p => p.src === fullImageUrl);
          if (galleryIndex >= 0) {
            openModal((p) => p.set('photo', String(galleryIndex)));
          }
        }
      }
    }
  });
}

// Global data
let gameData = null;
let currentYear = null;
let currentBaseMetric = 'hours'; // Default to hours
let currentlyOpenStatType = null;
let currentSortCol = null;
let currentSortDir = null;
let yearDataCache = null;
let isLoadingFromPermalink = false;
let showAllYearReviewMetrics = false;
let firstLoggedPlayDate = null;
let selectedAchievementType = null;
let showAllAchievementMetrics = false;
let selectedTopTenTag = ALL_GAMES_TAG;
let showAllTopTenGames = false;
let isChartViewSelected = false; // Phones show either the charts or the table
let isTierAndHigherLineShown = false; // Milestone and value club charts can add a line for higher tiers

// Assigned in initializeImageModal; renderModals drives the image modal through
// this handle because its state (zoom, gallery index) is encapsulated there.
let setImageModalState = null;

// Cache for calculated statistics (refreshed when year changes)
let statsCache = null;

// Theme management
let currentTheme = 'system'; // 'system', 'light', or 'dark'

/**
 * Initialize theme on page load
 */
function initTheme() {
    // Disable transitions temporarily for initial load
    document.documentElement.classList.add('no-transition');

    // Load saved theme preference from localStorage
    const savedTheme = localStorage.getItem('themePreference');
    if (savedTheme && ['system', 'light', 'dark'].includes(savedTheme)) {
        currentTheme = savedTheme;
    }

    // Apply theme
    applyTheme();

    // Re-enable transitions after a brief delay
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.documentElement.classList.remove('no-transition');
        });
    });

    // Listen for system theme changes
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
        if (currentTheme === 'system') {
            applyTheme();
        }
    });
}

/**
 * Apply current theme to document
 */
function applyTheme() {
    const root = document.documentElement;

    if (currentTheme === 'system') {
        // Detect system preference
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else {
        // Apply explicit theme
        root.setAttribute('data-theme', currentTheme);
    }

    // Update theme toggle button if it exists
    updateThemeToggleButton();
}

/**
 * Toggle theme to next state: system -> light -> dark -> system
 */
function toggleTheme() {
    if (currentTheme === 'system') {
        currentTheme = 'light';
    } else if (currentTheme === 'light') {
        currentTheme = 'dark';
    } else {
        currentTheme = 'system';
    }

    // Save preference
    localStorage.setItem('themePreference', currentTheme);

    // Apply theme
    applyTheme();
}

/**
 * Update theme toggle button appearance
 */
function updateThemeToggleButton() {
    const button = document.getElementById('theme-toggle');
    if (!button) return;

    const icons = {
        'system': '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M10 2a8 8 0 108 8 8 8 0 00-8-8zm0 14V4a6 6 0 010 12z"/></svg>',
        'light': '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="4"/><line x1="10" y1="1" x2="10" y2="3"/><line x1="10" y1="17" x2="10" y2="19"/><line x1="1" y1="10" x2="3" y2="10"/><line x1="17" y1="10" x2="19" y2="10"/><line x1="3.5" y1="3.5" x2="5" y2="5"/><line x1="15" y1="15" x2="16.5" y2="16.5"/><line x1="3.5" y1="16.5" x2="5" y2="15"/><line x1="15" y1="5" x2="16.5" y2="3.5"/></svg>',
        'dark': '<svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/></svg>'
    };

    const labels = {
        'system': 'System theme',
        'light': 'Light mode',
        'dark': 'Dark mode'
    };

    button.innerHTML = icons[currentTheme];
    button.setAttribute('aria-label', labels[currentTheme]);
    button.setAttribute('title', labels[currentTheme]);
}

// Helper function to get current h-index based on selected base metric
function getCurrentHIndex() {
    if (!statsCache) return 0;

    switch (currentBaseMetric) {
        case 'hours':
            return statsCache.hourHIndex;
        case 'sessions':
            return statsCache.playSessionHIndex;
        case 'plays':
            return statsCache.traditionalHIndex;
        default:
            return statsCache.hourHIndex;
    }
}

// Helper function to get current staircase level based on selected base metric
function getCurrentStaircaseLevel() {
    if (!statsCache) return 0;

    switch (currentBaseMetric) {
        case 'sessions':
            return statsCache.sessionStaircaseLevel;
        case 'plays':
            return statsCache.playStaircaseLevel;
        case 'hours':
        default:
            return statsCache.hourStaircaseLevel;
    }
}

// Helper function to get current milestones based on selected base metric
function getCurrentMilestones() {
    if (!statsCache) return { fives: [], dimes: [], quarters: [], centuries: [] };

    switch (currentBaseMetric) {
        case 'hours':
            return statsCache.milestonesHours;
        case 'sessions':
            return statsCache.milestonesSessions;
        case 'plays':
            return statsCache.milestonesPlays;
        default:
            return statsCache.milestonesHours;
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Initialize theme first (before any content loads)
        initTheme();

        // Load data
        await loadData();

        // Add the per-tag diagnostics cards before stats and listeners run
        renderDataTagCards();
        renderCardScopeIcons();

        // Initialize modals
        initializeImageModal();
        initializeGameDetailModal();
        initializeTooltips();

        // Setup year filter
        setupYearFilter();

        // Setup base metric filter
        setupBaseMetricFilter();

        setupGameSearch();

        // Check for permalink parameters and restore state
        loadFromPermalink();

        // Update all stats
        updateAllStats();

        // Setup event listeners
        setupEventListeners();

        // Setup sticky header
        setupStickyHeader();

        // Update footer
        updateFooter();
        setupClearLocalStorageButton();

        // Surface recent achievements (hidden feature)
        maybeShowRecentAchievementToasts();
    } catch (error) {
        console.error('Error initializing app:', error);
        alert('Failed to load data. Please make sure data.json exists.');
    }
});

/**
 * Load data from data.json
 */
async function loadData() {
    const response = await fetch('data.json');
    if (!response.ok) {
        throw new Error('Failed to load data.json');
    }
    gameData = await response.json();

    // Compute first logged play date (global, never changes)
    firstLoggedPlayDate = gameData.plays.reduce((earliest, play) => {
        return !earliest || play.date < earliest ? play.date : earliest;
    }, null);
}

/**
 * Setup year filter dropdown
 */
function setupYearFilter() {
    const yearSelect = document.getElementById('year-select');
    yearDataCache = getAvailableYears(gameData.plays, gameData.games);

    // Group years by pre/post-logging
    const preLoggingYears = yearDataCache.filter(y => y.isPreLogging);
    const postLoggingYears = yearDataCache.filter(y => !y.isPreLogging);

    // Add post-logging years (most recent first)
    postLoggingYears.forEach(yearObj => {
        const option = document.createElement('option');
        option.value = yearObj.year;
        option.textContent = yearObj.year;
        yearSelect.appendChild(option);
    });

    // Add separator if there are pre-logging years
    if (preLoggingYears.length > 0) {
        const separator = document.createElement('option');
        separator.disabled = true;
        separator.textContent = '─────────';
        yearSelect.appendChild(separator);

        // Add pre-logging years (most recent first)
        preLoggingYears.forEach(yearObj => {
            const option = document.createElement('option');
            option.value = yearObj.year;
            option.textContent = yearObj.year;
            yearSelect.appendChild(option);
        });
    }

    yearSelect.addEventListener('change', (e) => {
        currentYear = e.target.value === 'all' ? null : parseInt(e.target.value);
        updateYearInfoBadge();
        updateSectionVisibility();
        updateAllStats();

        // Only close sections if not loading from permalink
        if (!isLoadingFromPermalink) {
            // Determine if the new year is pre-logging
            const isNewYearPreLogging = currentYear && yearDataCache
                && yearDataCache.find(y => y.year === currentYear)?.isPreLogging;

            // Close detail section if:
            // - It's a play-based stat and year is pre-logging, OR
            // - It's the year-review stat and switching to All Time (or pre-logging year), OR
            // - It's the achievements stat and switching away from All Time
            if (currentlyOpenStatType) {
                const shouldCloseYearReview = currentlyOpenStatType === 'year-review' &&
                    (currentYear === null || isNewYearPreLogging);
                const shouldClosePlayRelated = isNewYearPreLogging &&
                    isPlayBasedStat(currentlyOpenStatType);
                const shouldCloseAchievements = currentlyOpenStatType === 'achievements' &&
                    currentYear !== null;

                if (shouldCloseYearReview || shouldClosePlayRelated || shouldCloseAchievements) {
                    closeDetailSection();
                } else {
                    // Refresh the detail section with updated data for the new year
                    showDetailSection(currentlyOpenStatType);
                }
            }

        }

        // Update URL when year changes
        updateURL();
    });
}

const GAME_SEARCH_RESULT_LIMIT = 10;

function setupGameSearch() {
    const input = document.getElementById('game-search-input');
    const list = document.getElementById('game-search-results');
    let results = [];
    let activeIndex = -1;
    let openedModal = false;

    const setActive = (index) => {
        activeIndex = index;
        list.querySelectorAll('[role="option"]').forEach((el, i) => {
            const isActive = i === index;
            el.classList.toggle('active', isActive);
            el.setAttribute('aria-selected', String(isActive));
            if (isActive) el.scrollIntoView({ block: 'nearest' });
        });
        if (index >= 0) {
            input.setAttribute('aria-activedescendant', `game-search-option-${index}`);
        } else {
            input.removeAttribute('aria-activedescendant');
        }
    };

    const close = () => {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        setActive(-1);
    };

    const render = () => {
        results = searchGames(gameData.games, gameData.plays, input.value, GAME_SEARCH_RESULT_LIMIT);
        if (!input.value.trim()) {
            close();
            return;
        }
        list.innerHTML = results.length === 0
            ? '<li class="game-search-empty">No matching games</li>'
            : results.map(({ game, matchedIndices }, i) => {
                const thumb = game.thumbnailUrl
                    ? `<img src="${game.thumbnailUrl}" alt="" class="game-search-thumb" />`
                    : `<span class="game-search-thumb game-thumbnail-placeholder">${getGameInitials(game.name)}</span>`;
                const year = game.year ? `<span class="game-search-year">${game.year}</span>` : '';
                return `<li id="game-search-option-${i}" role="option" aria-selected="false" data-index="${i}">
                    ${thumb}<span class="game-search-name">${highlightMatches(game.name, matchedIndices)}</span>${year}
                </li>`;
            }).join('');
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        setActive(results.length > 0 ? 0 : -1);
    };

    const select = (index) => {
        const { game } = results[index];
        const modalGame = ((game.isExpansion || game.isExpandalone) && getLinkedBaseGame(gameData.games, gameData.plays, game)) || game;
        close();
        input.blur();
        openedModal = true;
        openGameDetailModal(modalGame.id);
    };

    // Every way of closing a modal (×, backdrop, Esc, browser Back) goes through history.
    window.addEventListener('popstate', () => {
        if (!openedModal || isAnyModalOpen(new URLSearchParams(window.location.search))) return;
        openedModal = false;
        input.focus();
    });

    input.addEventListener('input', render);
    input.addEventListener('focus', () => {
        if (input.value.trim()) render();
    });
    input.addEventListener('blur', close);

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.stopPropagation();
            if (!list.hidden) {
                close();
            } else {
                input.value = '';
                input.blur();
            }
            return;
        }
        if (list.hidden || results.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((activeIndex + 1) % results.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((activeIndex - 1 + results.length) % results.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            select(activeIndex);
        }
    });

    // mousedown, not click: keeps focus in the input so blur doesn't close the list first.
    list.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const option = e.target.closest('[role="option"]');
        if (option) select(parseInt(option.dataset.index));
    });

    setupMobileSearchToggle(input);
}

/**
 * On mobile the search box stays hidden until the header's search button opens it.
 * It hides again on a tap anywhere outside it, except inside a modal opened from a result.
 * @param {HTMLInputElement} input - Game search input
 */
function setupMobileSearchToggle(input) {
    const header = document.querySelector('header');
    const button = document.getElementById('search-toggle');

    const setOpen = (open) => {
        header.classList.toggle('search-open', open);
        button.setAttribute('aria-expanded', String(open));
    };

    button.addEventListener('click', () => {
        const open = !header.classList.contains('search-open');
        setOpen(open);
        if (open) input.focus();
    });

    document.addEventListener('pointerdown', (e) => {
        if (!header.classList.contains('search-open')) return;
        if (e.target.closest('.game-search, #search-toggle, .modal, .image-modal')) return;
        setOpen(false);
    });
}

/**
 * Setup base metric filter dropdown
 */
function setupBaseMetricFilter() {
    const baseMetricSelect = document.getElementById('base-metric-select');

    baseMetricSelect.addEventListener('change', (e) => {
        currentBaseMetric = e.target.value;
        Object.assign(statsCache, calculateMetricStats());
        updateMetricCards();

        if (currentlyOpenStatType === 'year-review' && statsCache.yearReview) {
            // Filter in place so expanded rows stay open
            applyYearReviewMetricFilter(document.querySelector('.year-review-detail'), showAllYearReviewMetrics);
        } else if (currentlyOpenStatType) {
            showDetailSection(currentlyOpenStatType);
        }

        updateURL();
    });
}

/**
 * Update year info badge visibility and text
 */
function updateYearInfoBadge() {
    const yearInfoBadge = document.getElementById('year-info-badge');

    if (!yearInfoBadge || !yearDataCache || !currentYear) {
        yearInfoBadge.style.display = 'none';
        return;
    }

    const yearInfo = yearDataCache.find(y => y.year === currentYear);

    if (yearInfo && yearInfo.isPreLogging) {
        yearInfoBadge.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" style="margin-right: 0.25rem; vertical-align: text-bottom;"><circle cx="8" cy="8" r="7" stroke="currentColor" stroke-width="1.5" fill="none"/><text x="8" y="12" text-anchor="middle" font-size="10" font-weight="bold" fill="currentColor">i</text></svg>Pre-logging era (acquisition data only)';
        yearInfoBadge.style.display = 'inline-flex';
    } else {
        yearInfoBadge.style.display = 'none';
    }
}

/**
 * Update section visibility based on year type
 */
function updateSectionVisibility() {
    const isPreLogging = currentYear && yearDataCache
        && yearDataCache.find(y => y.year === currentYear)?.isPreLogging;

    document.body.classList.toggle('pre-logging', Boolean(isPreLogging));
    document.body.classList.toggle('year-selected', Boolean(currentYear));
}

/**
 * Whether a stat's card is built from plays, and so has nothing to show in a pre-logging year
 * @param {string} statType - Stat type, as in the card's data-stat attribute
 * @returns {boolean}
 */
function isPlayBasedStat(statType) {
    return document.querySelector(`.widget[data-stat="${statType}"]`).classList.contains('requires-plays');
}

/**
 * Get today's date in the viewer's time zone, in the format play dates use
 * @returns {string} YYYY-MM-DD
 */
function getTodayDate() {
    const now = new Date();
    const pad = (part) => String(part).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Calculate the cached stats that depend on the base metric
 * @returns {Object} Entries for statsCache
 */
function calculateMetricStats() {
    return {
        // Top 10's (ranked by favorite score, metric value respects the year filter)
        topTenSections: getTopTenSections(gameData.games, gameData.plays, currentBaseMetric, getTodayDate(), currentYear),
        costPerMetricData: getCostPerMetricStats(gameData.games, gameData.plays, currentBaseMetric, currentYear),
        fiveDollarClubData: getValueClubGames(gameData.games, gameData.plays, currentBaseMetric, ValueClub.FIVE_DOLLAR, currentYear),
        twoFiftyClubData: getValueClubGames(gameData.games, gameData.plays, currentBaseMetric, ValueClub.TWO_FIFTY, currentYear),
        oneDollarClubData: getValueClubGames(gameData.games, gameData.plays, currentBaseMetric, ValueClub.ONE_DOLLAR, currentYear),
        fiftyCentClubData: getValueClubGames(gameData.games, gameData.plays, currentBaseMetric, ValueClub.FIFTY_CENTS, currentYear),
    };
}

/**
 * Update every card that shows a value or label for the base metric
 */
function updateMetricCards() {
    updateHIndexStats();
    updateHIndexCardLabels();
    updateMilestoneStats();
    updateMilestoneCardLabels();
    updateMilestoneCumulativeSubstats();
    updateSocialLocationStats();
    updatePlayedRatingStats();
    updateCostAnalysisStats();
    updateValueClubsStats();
}

/**
 * Update all statistics on the page
 */
function updateAllStats() {
    // Calculate all stats once and cache them
    statsCache = {
        hourHIndex: calculateHourHIndex(gameData.plays, currentYear),
        traditionalHIndex: calculateTraditionalHIndex(gameData.games, gameData.plays, currentYear),
        playSessionHIndex: calculatePlaySessionHIndex(gameData.games, gameData.plays, currentYear),
        peopleHIndex: calculatePeopleHIndex(gameData.games, gameData.plays, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear),
        peopleHIndexExactlyRightPlays: calculatePeopleHIndexExactlyRightPlays(gameData.games, gameData.plays, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear),
        hourStaircaseLevel: calculateHourStaircaseLevel(gameData.plays, currentYear),
        sessionStaircaseLevel: calculateSessionStaircaseLevel(gameData.games, gameData.plays, currentYear),
        playStaircaseLevel: calculatePlayStaircaseLevel(gameData.games, gameData.plays, currentYear),
        totalBGGEntries: getTotalBGGEntries(gameData.games, currentYear),
        totalGamesOwned: getTotalGamesOwned(gameData.games, currentYear),
        expansionsData: getTotalExpansions(gameData.games, currentYear),
        gamesPlayedData: getTotalGamesPlayed(gameData.games, gameData.plays, currentYear),
        totalDaysPlayed: getTotalDaysPlayed(gameData.plays, currentYear),
        playTimeData: getTotalPlayTime(gameData.plays, currentYear),
        milestonesHours: getMilestones(gameData.games, gameData.plays, currentYear, Metric.HOURS),
        milestonesSessions: getMilestones(gameData.games, gameData.plays, currentYear, Metric.SESSIONS),
        milestonesPlays: getMilestones(gameData.games, gameData.plays, currentYear, Metric.PLAYS),
        unknownGames: getGamesWithUnknownAcquisitionDate(gameData.games, currentYear),
        neverPlayedGames: getOwnedGamesNeverPlayed(gameData.games, gameData.plays, currentYear),
        missingPricePaidGames: getOwnedBaseGamesMissingPricePaid(gameData.games),
        unratedGames: getOwnedBaseGamesWithoutRating(gameData.games, gameData.plays),
        preorderedCopies: getPreorderedCopies(gameData.games),
        dataTagGroups: getDataTagGroups(gameData.games),
        favoriteScores: getFavoriteScores(gameData.games, gameData.plays, getTodayDate(), null),
        suggestedGames: getSuggestedGames(gameData.games, gameData.plays),
        dailySessionStats: getDailySessionStats(gameData.plays, currentYear),
        achievements: getAchievements({
            games: gameData.games,
            plays: gameData.plays,
            selfPlayerId: gameData.selfPlayerId,
            anonymousPlayerId: gameData.anonymousPlayerId,
        }),
        // Social & Locations stats
        playerStats: getPlayerStats(gameData.plays, gameData.players, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear),
        locationStats: getLocationStats(gameData.plays, gameData.locations, currentYear),
        soloGameStats: getSoloGameStats(gameData.plays, gameData.games, gameData.selfPlayerId, currentYear),
        // Rating stats
        playedRatingData: getPlayedRatingBreakdown(gameData.games, gameData.plays, currentYear),
        collectionRatingData: getCollectionRatingBreakdown(gameData.games, currentYear),
        // Cost Analysis stats (hidden)
        totalCostData: getTotalCost(gameData.games, currentYear),
        shelfOfShameData: getShelfOfShame(gameData.games, gameData.plays, currentYear),
        ...calculateMetricStats(),
    };

    // Calculate year-in-review stats when year filter is active
    if (currentYear !== null) {
        statsCache.yearReview = {
            hoursHIndexIncrease: calculateHIndexIncrease(gameData.games, gameData.plays, currentYear, Metric.HOURS),
            sessionsHIndexIncrease: calculateHIndexIncrease(gameData.games, gameData.plays, currentYear, Metric.SESSIONS),
            playsHIndexIncrease: calculateHIndexIncrease(gameData.games, gameData.plays, currentYear, Metric.PLAYS),
            peopleHIndexIncrease: calculatePeopleHIndexIncrease(gameData.games, gameData.plays, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear),
            hoursHIndexCurrent: calculateAllTimeHIndexThroughYear(gameData.games, gameData.plays, currentYear, Metric.HOURS),
            sessionsHIndexCurrent: calculateAllTimeHIndexThroughYear(gameData.games, gameData.plays, currentYear, Metric.SESSIONS),
            playsHIndexCurrent: calculateAllTimeHIndexThroughYear(gameData.games, gameData.plays, currentYear, Metric.PLAYS),
            peopleHIndexCurrent: calculateAllTimePeopleHIndexThroughYear(gameData.games, gameData.plays, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear),
            hoursHIndexPrevious: calculateAllTimeHIndexThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.HOURS),
            sessionsHIndexPrevious: calculateAllTimeHIndexThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.SESSIONS),
            playsHIndexPrevious: calculateAllTimeHIndexThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.PLAYS),
            peopleHIndexPrevious: calculateAllTimePeopleHIndexThroughYear(gameData.games, gameData.plays, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear - 1),

            hoursStaircaseLevelIncrease: calculateStaircaseLevelIncrease(gameData.games, gameData.plays, currentYear, Metric.HOURS),
            sessionsStaircaseLevelIncrease: calculateStaircaseLevelIncrease(gameData.games, gameData.plays, currentYear, Metric.SESSIONS),
            playsStaircaseLevelIncrease: calculateStaircaseLevelIncrease(gameData.games, gameData.plays, currentYear, Metric.PLAYS),
            hoursStaircaseLevelCurrent: calculateAllTimeStaircaseLevelThroughYear(gameData.games, gameData.plays, currentYear, Metric.HOURS),
            sessionsStaircaseLevelCurrent: calculateAllTimeStaircaseLevelThroughYear(gameData.games, gameData.plays, currentYear, Metric.SESSIONS),
            playsStaircaseLevelCurrent: calculateAllTimeStaircaseLevelThroughYear(gameData.games, gameData.plays, currentYear, Metric.PLAYS),
            hoursStaircaseLevelPrevious: calculateAllTimeStaircaseLevelThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.HOURS),
            sessionsStaircaseLevelPrevious: calculateAllTimeStaircaseLevelThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.SESSIONS),
            playsStaircaseLevelPrevious: calculateAllTimeStaircaseLevelThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.PLAYS),

            // Milestone increases - hours
            fivesHoursIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.FIVES),
            dimesHoursIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.DIMES),
            quartersHoursIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.QUARTERS),
            centuriesHoursIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.CENTURIES),
            fivesHoursCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.FIVES),
            dimesHoursCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.DIMES),
            quartersHoursCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.QUARTERS),
            centuriesHoursCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.HOURS, Milestone.CENTURIES),
            fivesHoursPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.HOURS, Milestone.FIVES),
            dimesHoursPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.HOURS, Milestone.DIMES),
            quartersHoursPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.HOURS, Milestone.QUARTERS),
            centuriesHoursPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.HOURS, Milestone.CENTURIES),

            // Milestone increases - sessions
            fivesSessionsIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.FIVES),
            dimesSessionsIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.DIMES),
            quartersSessionsIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.QUARTERS),
            centuriesSessionsIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.CENTURIES),
            fivesSessionsCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.FIVES),
            dimesSessionsCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.DIMES),
            quartersSessionsCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.QUARTERS),
            centuriesSessionsCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, Milestone.CENTURIES),
            fivesSessionsPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.SESSIONS, Milestone.FIVES),
            dimesSessionsPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.SESSIONS, Milestone.DIMES),
            quartersSessionsPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.SESSIONS, Milestone.QUARTERS),
            centuriesSessionsPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.SESSIONS, Milestone.CENTURIES),

            // Milestone increases - plays
            fivesPlaysIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.FIVES),
            dimesPlaysIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.DIMES),
            quartersPlaysIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.QUARTERS),
            centuriesPlaysIncrease: calculateMilestoneIncrease(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.CENTURIES),
            fivesPlaysCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.FIVES),
            dimesPlaysCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.DIMES),
            quartersPlaysCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.QUARTERS),
            centuriesPlaysCurrent: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear, Metric.PLAYS, Milestone.CENTURIES),
            fivesPlaysPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.PLAYS, Milestone.FIVES),
            dimesPlaysPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.PLAYS, Milestone.DIMES),
            quartersPlaysPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.PLAYS, Milestone.QUARTERS),
            centuriesPlaysPrevious: getMilestoneCountThroughYear(gameData.games, gameData.plays, currentYear - 1, Metric.PLAYS, Milestone.CENTURIES),

            // Time and Activity stats
            timeAndActivity: getTimeAndActivityStats(gameData.plays, currentYear),

            // Top games by metric (for Game Highlights section)
            topGamesByHours: getTopGamesByMetric(gameData.games, gameData.plays, currentYear, Metric.HOURS, 3),
            topGamesBySessions: getTopGamesByMetric(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, 3),
            topGamesByPlays: getTopGamesByMetric(gameData.games, gameData.plays, currentYear, Metric.PLAYS, 3),

            // Longest single plays
            longestSinglePlays: getLongestSinglePlays(gameData.games, gameData.plays, currentYear, 3),

            // Top games by unique players (most shared)
            topGamesByUniquePlayers: getTopGamesByUniquePlayers(gameData.games, gameData.plays, currentYear, 3, gameData.anonymousPlayerId),

            // Top games by unique locations (most traveled)
            topGamesByUniqueLocations: getTopGamesByUniqueLocations(gameData.games, gameData.plays, currentYear, 3),

            // Logging achievements (cumulative thresholds crossed)
            loggingTotals: getLoggingTotals(gameData.plays, currentYear),

            // Solo gaming stats
            soloStats: getSoloStats(gameData.plays, gameData.selfPlayerId, currentYear),

            // Top locations by session count
            allLocations: getAllLocationsBySession(gameData.plays, gameData.locations, currentYear),

            // Top player by hours (for summary)
            topPlayerByHours: getTopPlayerByMetric(gameData.plays, gameData.players, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear, 'hours'),

            // Top location by hours excluding home (for summary)
            topLocationByHours: getTopLocationByMetric(gameData.plays, gameData.locations, gameData.homeLocationId, currentYear, 'hours'),

            // Top solo game by hours (for summary)
            topSoloGameByHours: getTopSoloGameByHours(gameData.plays, gameData.games, gameData.selfPlayerId, currentYear),

            // Top new-to-me games (for summary)
            topNewToMeGamesByHours: getTopNewToMeGames(gameData.games, gameData.plays, currentYear, Metric.HOURS, 2),
            topNewToMeGamesBySessions: getTopNewToMeGames(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, 2),

            // Top returning games (for summary)
            topReturningGamesByHours: getTopReturningGames(gameData.games, gameData.plays, currentYear, Metric.HOURS, 2),
            topReturningGamesBySessions: getTopReturningGames(gameData.games, gameData.plays, currentYear, Metric.SESSIONS, 2),

            // Most consistent game (played in most months)
            mostConsistentGame: getMostConsistentGame(gameData.games, gameData.plays, currentYear),

            favoriteChanges: getFavoriteChanges(gameData.games, gameData.plays, getTodayDate(), currentYear, 10),
        };
        // Populate value club cache dynamically for each tier and metric
        ValueClub.values.forEach(tierValue => {
            [Metric.HOURS, Metric.SESSIONS, Metric.PLAYS].forEach(metric => {
                statsCache.yearReview[`valueClub_${tierValue}_${metric}_increase`] = calculateValueClubIncrease(gameData.games, gameData.plays, currentYear, metric, tierValue);
                statsCache.yearReview[`valueClub_${tierValue}_${metric}_current`] = getValueClubGames(gameData.games, gameData.plays, metric, tierValue, currentYear).count;
                statsCache.yearReview[`valueClub_${tierValue}_${metric}_previous`] = getValueClubGames(gameData.games, gameData.plays, metric, tierValue, currentYear - 1).count;
            });
        });
        // Shelf of shame changes
        statsCache.yearReview.shelfOfShameChanges = getShelfOfShameChanges(gameData.games, gameData.plays, currentYear);
    }

    updateMetricCards();
    updateCollectionStats();
    updatePlayStats();
    updateCollectionRatingStats();
    updateTopTensStats();
    updateDiagnosticsSection();
    updateYearInReview();
    updateAchievements();
}

/**
 * Update H-Index statistics
 */
function updateHIndexStats() {
    const hIndexValue = getCurrentHIndex();
    document.querySelector('#h-index .widget__value').textContent = hIndexValue;

    // Update People H-Index
    document.querySelector('#people-h-index .widget__value').textContent = statsCache.peopleHIndex;

    // Update Staircase Level
    document.querySelector('#staircase-level .widget__value').textContent = getCurrentStaircaseLevel();

    const erpLabel = EXACTLY_RIGHT_LABELS[currentBaseMetric];
    const erpTooltip = `${erpLabel.name}: the fewest additional ${currentBaseMetric} needed to reach the next level, if each one goes to exactly the right game.`;
    ['h-index', 'staircase-level'].forEach(cardId => {
        document.getElementById(`${cardId}-erp-abbreviation`).textContent = erpLabel.abbreviation;
        document.getElementById(`${cardId}-erp-tooltip`).dataset.tooltip = erpTooltip;
    });

    const hIndexErp = calculateHIndexExactlyRightPlays(gameData.plays, currentYear, currentBaseMetric);
    updateExactlyRightPlaysSubstat('h-index', hIndexErp.target, formatExactlyRightPlays(hIndexErp.exactlyRightPlays, currentBaseMetric));

    const peopleErp = statsCache.peopleHIndexExactlyRightPlays;
    updateExactlyRightPlaysSubstat('people-h-index', peopleErp.target, peopleErp.exactlyRightPlays);

    const staircaseErp = calculateStaircaseLevelExactlyRightPlays(gameData.plays, currentYear, currentBaseMetric);
    updateExactlyRightPlaysSubstat('staircase-level', staircaseErp.target, formatExactlyRightPlays(staircaseErp.exactlyRightPlays, currentBaseMetric));
}

const EXACTLY_RIGHT_LABELS = {
    [Metric.HOURS]: { abbreviation: 'ERH', name: 'Exactly Right Hours' },
    [Metric.SESSIONS]: { abbreviation: 'ERS', name: 'Exactly Right Sessions' },
    [Metric.PLAYS]: { abbreviation: 'ERP', name: 'Exactly Right Plays' },
};

/**
 * Format an ERP shortfall for display
 * @param {number} shortfall - Shortfall in the metric's units (minutes for hours)
 * @param {string} metric - Metric the shortfall is counted in
 * @returns {string|number} Hours and minutes for hours, the count otherwise
 */
function formatExactlyRightPlays(shortfall, metric) {
    return metric === Metric.HOURS ? formatDurationHM(shortfall) : shortfall;
}

/**
 * Fill a card's ERP substat
 * @param {string} cardId - Card element ID, also the prefix of its ERP element IDs
 * @param {number} target - Next level
 * @param {string|number} displayValue - Formatted shortfall
 */
function updateExactlyRightPlaysSubstat(cardId, target, displayValue) {
    document.getElementById(`${cardId}-erp-target`).textContent = target;
    document.getElementById(`${cardId}-erp`).textContent = displayValue;
}

/**
 * Update H-Index card title and description based on current metric
 */
function updateHIndexCardLabels() {
    const titleElement = document.getElementById('h-index-title');
    const descriptionElement = document.getElementById('h-index-description');

    const labels = {
        hours: {
            title: 'Hour H-Index',
            description: 'Games ranked by total hours'
        },
        sessions: {
            title: 'Play Session H-Index',
            description: 'Games ranked by days played'
        },
        plays: {
            title: 'Traditional H-Index',
            description: 'Games ranked by play count'
        }
    };

    const label = labels[currentBaseMetric] || labels.hours;

    // Preserve the info icon when updating title
    const infoIcon = titleElement.querySelector('.info-icon');
    titleElement.textContent = label.title;
    if (infoIcon) {
        titleElement.appendChild(infoIcon);
    }

    descriptionElement.textContent = label.description;

    // Update Staircase Level labels
    const staircaseTitleElement = document.getElementById('staircase-level-title');
    const staircaseDescriptionElement = document.getElementById('staircase-level-description');

    const staircaseLabels = {
        hours: {
            title: 'Hour Staircase Level',
            description: 'Games ranked by total hours',
        },
        sessions: {
            title: 'Session Staircase Level',
            description: 'Games ranked by days played',
        },
        plays: {
            title: 'Play Staircase Level',
            description: 'Games ranked by play count',
        },
    };

    const staircaseLabel = staircaseLabels[currentBaseMetric] || staircaseLabels.hours;

    // Preserve the experimental badge and info icon when updating title
    const staircaseExperimentalBadge = staircaseTitleElement.querySelector('.experimental-badge');
    const staircaseInfoIcon = staircaseTitleElement.querySelector('.info-icon');
    staircaseTitleElement.textContent = staircaseLabel.title;
    if (staircaseExperimentalBadge) {
        staircaseTitleElement.appendChild(staircaseExperimentalBadge);
    }
    if (staircaseInfoIcon) {
        staircaseTitleElement.appendChild(staircaseInfoIcon);
    }

    staircaseDescriptionElement.textContent = staircaseLabel.description;
}

/**
 * Update milestone card labels based on current base metric and year
 */
function updateMilestoneCardLabels() {
    const yearSuffix = currentYear ? ` in ${currentYear}` : ' total';
    const labels = {
        hours: {
            fives: `Games played 5-9 hours${yearSuffix}`,
            dimes: `Games played 10-24 hours${yearSuffix}`,
            quarters: `Games played 25-99 hours${yearSuffix}`,
            centuries: `Games played 100 or more hours${yearSuffix}`,
        },
        sessions: {
            fives: `Games played 5-9 sessions${yearSuffix}`,
            dimes: `Games played 10-24 sessions${yearSuffix}`,
            quarters: `Games played 25-99 sessions${yearSuffix}`,
            centuries: `Games played 100 or more sessions${yearSuffix}`,
        },
        plays: {
            fives: `Games played 5-9 times${yearSuffix}`,
            dimes: `Games played 10-24 times${yearSuffix}`,
            quarters: `Games played 25-99 times${yearSuffix}`,
            centuries: `Games played 100 or more times${yearSuffix}`,
        },
    };

    const currentLabels = labels[currentBaseMetric] || labels.hours;

    document.querySelector('#fives .widget__description').textContent = currentLabels.fives;
    document.querySelector('#dimes .widget__description').textContent = currentLabels.dimes;
    document.querySelector('#quarters .widget__description').textContent = currentLabels.quarters;
    document.querySelector('#centuries .widget__description').textContent = currentLabels.centuries;
}

/**
 * Update cumulative substats for milestone cards based on current base metric
 */
function updateMilestoneCumulativeSubstats() {
    if (!statsCache) return;

    const metricNames = {
        hours: 'hours',
        sessions: 'sessions',
        plays: 'plays'
    };

    const metricName = metricNames[currentBaseMetric] || 'hours';

    // Get milestones based on current metric
    let milestones;
    switch (currentBaseMetric) {
        case 'sessions':
            milestones = statsCache.milestonesSessions;
            break;
        case 'plays':
            milestones = statsCache.milestonesPlays;
            break;
        case 'hours':
        default:
            milestones = statsCache.milestonesHours;
            break;
    }

    // Derive cumulative counts by summing all milestones at or above each threshold
    const cumulativeFives = milestones[Milestone.FIVES].length + milestones[Milestone.DIMES].length + milestones[Milestone.QUARTERS].length + milestones[Milestone.CENTURIES].length;
    const cumulativeDimes = milestones[Milestone.DIMES].length + milestones[Milestone.QUARTERS].length + milestones[Milestone.CENTURIES].length;
    const cumulativeQuarters = milestones[Milestone.QUARTERS].length + milestones[Milestone.CENTURIES].length;

    // Update labels
    document.getElementById('fives-cumulative-label').textContent = `All games with 5+ ${metricName}:`;
    document.getElementById('dimes-cumulative-label').textContent = `All games with 10+ ${metricName}:`;
    document.getElementById('quarters-cumulative-label').textContent = `All games with 25+ ${metricName}:`;

    // Update values
    document.getElementById('fives-cumulative').textContent = cumulativeFives;
    document.getElementById('dimes-cumulative').textContent = cumulativeDimes;
    document.getElementById('quarters-cumulative').textContent = cumulativeQuarters;
}

/**
 * Update collection statistics
 */
function updateCollectionStats() {
    // Update labels based on year filter
    const gamesOwnedLabel = document.querySelector('#total-games-owned .stat-label');
    const bggEntriesLabel = document.querySelector('#total-bgg-entries .stat-label');
    const expansionsLabel = document.querySelector('#total-expansions .stat-label');

    if (currentYear) {
        gamesOwnedLabel.textContent = 'Total Games Acquired';
        bggEntriesLabel.textContent = 'Total BGG Entries Acquired';
        expansionsLabel.textContent = 'Total Expansions Acquired';
    } else {
        gamesOwnedLabel.textContent = 'Total Games Owned';
        bggEntriesLabel.textContent = 'Total BGG Entries Owned';
        expansionsLabel.textContent = 'Total Expansions Owned';
    }

    // Total BGG Entries
    document.querySelector('#total-bgg-entries .widget__value').textContent = statsCache.totalBGGEntries;

    // Total Games Owned
    document.querySelector('#total-games-owned .widget__value').textContent = statsCache.totalGamesOwned;

    // Total Expansions
    document.querySelector('#total-expansions .widget__value').textContent = statsCache.expansionsData.total;
    document.getElementById('expandalones-count').textContent = statsCache.expansionsData.expandalones;
    document.getElementById('expansion-only-count').textContent = statsCache.expansionsData.expansionOnly;
}

/**
 * Update play statistics
 */
function updatePlayStats() {
    // Total Plays
    const totalPlays = getTotalPlays(gameData.plays, currentYear);
    document.querySelector('#total-plays .widget__value').textContent = totalPlays.toLocaleString();

    // Total Days Played
    const totalDays = getTotalDaysPlayed(gameData.plays, currentYear);
    document.querySelector('#total-days-played .widget__value').textContent = totalDays.toLocaleString();

    // Daily Session Stats
    const dailySessionMedian = document.getElementById('daily-session-median');
    const dailySessionAverage = document.getElementById('daily-session-average');
    if (statsCache.dailySessionStats.medianMinutes !== null) {
        const formatTimePerDay = (minutes) => {
            if (minutes < 60) {
                return `${Math.round(minutes)} minutes per gaming day`;
            }
            return `${(minutes / 60).toFixed(1)} hours per gaming day`;
        };
        dailySessionMedian.textContent = formatTimePerDay(statsCache.dailySessionStats.medianMinutes);
        dailySessionAverage.textContent = formatTimePerDay(statsCache.dailySessionStats.averageMinutes);
    } else {
        dailySessionMedian.textContent = '--';
        dailySessionAverage.textContent = '--';
    }

    // Unique Games Played
    document.querySelector('#unique-games-played .widget__value').textContent = statsCache.gamesPlayedData.total;
    document.getElementById('my-games-count').textContent = statsCache.gamesPlayedData.myGames;
    document.getElementById('others-games-count').textContent = statsCache.gamesPlayedData.othersGames;

    // Show/hide new-to-me substat
    const newToMeContainer = document.getElementById('new-to-me-container');
    if (currentYear && statsCache.gamesPlayedData.newToMe !== null) {
        newToMeContainer.classList.remove('hidden');
        document.getElementById('new-to-me-count').textContent = statsCache.gamesPlayedData.newToMe;
    } else {
        newToMeContainer.classList.add('hidden');
    }

    // Total Play Time
    updatePlayTimeStats();
}

/**
 * Update play time statistics
 */
function updatePlayTimeStats() {
    const hours = formatLargeNumber(statsCache.playTimeData.totalHours);
    const days = formatLargeNumber(statsCache.playTimeData.totalHours / 24);

    // Add tilde prefix if any durations are estimated
    const prefix = statsCache.playTimeData.playsWithEstimatedDuration > 0 ? '~' : '';
    document.querySelector('#total-play-time .widget__value').textContent = `${prefix}${hours} hours`;
    document.getElementById('play-time-days').textContent = `${prefix}${days}`;
}

/**
 * Update milestone statistics
 */
function updateMilestoneStats() {
    const milestones = getCurrentMilestones();
    document.querySelector('#fives .widget__value').textContent = milestones[Milestone.FIVES].length;
    document.querySelector('#dimes .widget__value').textContent = milestones[Milestone.DIMES].length;
    document.querySelector('#quarters .widget__value').textContent = milestones[Milestone.QUARTERS].length;
    document.querySelector('#centuries .widget__value').textContent = milestones[Milestone.CENTURIES].length;
}

/**
 * Update Social & Locations section
 */
function updateSocialLocationStats() {
    const playerStats = statsCache.playerStats;
    const locationStats = statsCache.locationStats;
    const soloGameStats = statsCache.soloGameStats;

    // Update Players card
    document.querySelector('#players-card .widget__value').textContent = `> ${playerStats.uniquePlayerCount}`;

    // Update Solo card based on current metric
    const soloCard = document.getElementById('solo-card');
    const soloValue = soloCard.querySelector('.widget__value');
    const soloPercent = document.getElementById('solo-percent');
    const soloOnlyDaysContainer = document.getElementById('solo-only-days-container');
    const soloOnlyDays = document.getElementById('solo-only-days');

    let mainValue, percentValue;
    switch (currentBaseMetric) {
        case Metric.SESSIONS:
            mainValue = `${soloGameStats.totalSoloSessions.toLocaleString()} sessions`;
            percentValue = soloGameStats.totalSessions > 0
                ? ((soloGameStats.totalSoloSessions / soloGameStats.totalSessions) * 100).toFixed(1) + '%'
                : '0%';
            // Show solo-only days substat for sessions
            soloOnlyDaysContainer.style.display = '';
            const soloOnlyPercent = soloGameStats.totalSessions > 0
                ? ((soloGameStats.soloOnlyDays / soloGameStats.totalSessions) * 100).toFixed(1) + '%'
                : '0%';
            soloOnlyDays.textContent = `${soloGameStats.soloOnlyDays} (${soloOnlyPercent})`;
            break;
        case Metric.PLAYS:
            mainValue = `${soloGameStats.totalSoloPlays.toLocaleString()} plays`;
            percentValue = soloGameStats.totalPlays > 0
                ? ((soloGameStats.totalSoloPlays / soloGameStats.totalPlays) * 100).toFixed(1) + '%'
                : '0%';
            soloOnlyDaysContainer.style.display = 'none';
            break;
        case Metric.HOURS:
        default:
            const soloHours = soloGameStats.totalSoloMinutes / 60;
            mainValue = `${soloHours.toFixed(1)} hours`;
            percentValue = soloGameStats.totalMinutes > 0
                ? ((soloGameStats.totalSoloMinutes / soloGameStats.totalMinutes) * 100).toFixed(1) + '%'
                : '0%';
            soloOnlyDaysContainer.style.display = 'none';
            break;
    }

    soloValue.textContent = mainValue;
    soloPercent.textContent = percentValue;

    // Update Locations card
    document.querySelector('#locations-card .widget__value').textContent = locationStats.locationCount;
}

/**
 * Update collection rating statistics
 */
function updateCollectionRatingStats() {
    const data = statsCache.collectionRatingData;

    // Update card title based on year filter
    const titleElement = document.querySelector('#collection-rating .widget__title');
    titleElement.textContent = currentYear ? 'Avg Acquired Rating' : 'Avg Collection Rating';

    // Update main value
    const mainValue = document.querySelector('#collection-rating .widget__value');
    mainValue.textContent = data.average !== null
        ? data.average.toFixed(1)
        : '--';

    // Update "games rated" substat - only show when some games lack ratings
    const gamesRatedContainer = document.getElementById('collection-games-rated-container');
    const gamesRatedCount = document.getElementById('collection-games-rated-count');
    if (data.ratedCount !== data.totalCount) {
        gamesRatedContainer.style.display = '';
        gamesRatedCount.textContent = `${data.ratedCount}/${data.totalCount}`;
    } else {
        gamesRatedContainer.style.display = 'none';
    }
}

/**
 * Update rating statistics for played games
 */
function updatePlayedRatingStats() {
    const avgPlayed = statsCache.playedRatingData;

    // Metric-aware title reflects which weighting the value uses
    const titles = {
        hours: 'Hours-Weighted Rating',
        sessions: 'Sessions-Weighted Rating',
        plays: 'Plays-Weighted Rating',
    };
    const titleElement = document.querySelector('#played-rating .widget__title');
    titleElement.textContent = titles[currentBaseMetric] || titles.hours;

    // Main value: play-weighted rating for the current base metric
    const weighted = avgPlayed.weightedAverage[currentBaseMetric];
    const mainValue = document.querySelector('#played-rating .widget__value');
    mainValue.textContent = weighted !== null
        ? weighted.toFixed(1)
        : '--';

    // Update "games rated" substat - only show when some games lack ratings
    const gamesRatedContainer = document.getElementById('played-games-rated-container');
    const gamesRatedCount = document.getElementById('played-games-rated-count');
    if (avgPlayed.ratedCount !== avgPlayed.totalCount) {
        gamesRatedContainer.style.display = '';
        gamesRatedCount.textContent = `${avgPlayed.ratedCount}/${avgPlayed.totalCount}`;
    } else {
        gamesRatedContainer.style.display = 'none';
    }
}

/**
 * Update the Top 10's card. Pre-logging years have no plays, so there are
 * no lists and the card hides itself.
 */
function updateTopTensStats() {
    const card = document.getElementById('top-tens');
    const listCount = statsCache.topTenSections.reduce((total, section) => total + section.lists.length, 0);

    card.style.display = listCount === 0 ? 'none' : '';
    card.querySelector('.widget__value').textContent = listCount;
}

/**
 * Build the stat type a `Data:` tag's diagnostics card is addressed by, in the
 * card id, its data-stat attribute, and the permalink.
 *
 * @param {string} value - Tag value with the `Data:` prefix stripped
 * @returns {string} Stat type, e.g. 'data-tag-same-game'
 */
function dataTagStatType(value) {
    const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `data-tag-${slug}`;
}

/**
 * Add one diagnostics card per `Data:` tag found in the data, after the static
 * diagnostics cards.
 *
 * Runs once at startup rather than on every stat update: showDetailSection
 * moves the detail section to sit after the card it belongs to, so rebuilding
 * the cards would strand an open detail.
 */
function renderDataTagCards() {
    let previousCard = document.getElementById('preorders');

    getDataTagGroups(gameData.games).forEach(({ tag, value }) => {
        const statType = dataTagStatType(value);
        const card = document.createElement('article');

        card.className = 'widget widget--1x1 clickable';
        card.id = statType;
        card.dataset.stat = statType;
        card.dataset.dataTag = tag;
        card.style.display = 'none';
        card.innerHTML = `
            <div class="widget__title">${escapeHtml(tag)}</div>
            <div class="widget__value">--</div>
            <div class="widget__description">Games tagged ${escapeHtml(tag)}</div>
        `;

        previousCard.after(card);
        previousCard = card;
        tableColumnConfigs[statType] = dataTagTableColumns;

        statDetailHandlers[statType] = {
            getTitle: () => escapeHtml(tag),
            render: (detailContent, statsCache) => {
                const group = statsCache.dataTagGroups.find(g => g.tag === tag);
                createGameTable(detailContent, statType, group.games);
            },
        };
    });
}

/**
 * Get the filter scope of a dashboard card
 * @param {HTMLElement} card - Card element
 * @returns {{yearScope: string, followsMetric: boolean}}
 */
function getCardFilterScope(card) {
    return card.dataset.dataTag ? DATA_TAG_FILTER_SCOPE : FILTER_SCOPES[card.id];
}

/**
 * Put the filter scope icons next to every card's title.
 *
 * The icons go in a row around the title, not inside it, because the metric-aware
 * and year-aware cards replace their title's text on every update.
 */
function renderCardScopeIcons() {
    document.querySelectorAll('.widget').forEach(card => {
        const title = card.querySelector('.widget__title');
        const row = document.createElement('div');
        row.className = 'widget__title-row';
        title.replaceWith(row);
        row.append(title);
        row.insertAdjacentHTML('beforeend', `<span class="scope-icons">${renderScopeIcons(getCardFilterScope(card))}</span>`);
    });
}

/**
 * Update diagnostics section visibility and values
 */
function updateDiagnosticsSection() {
    const section = document.getElementById('diagnostics-section');
    const unknownCard = document.getElementById('unknown-acquisition-dates');
    const neverPlayedCard = document.getElementById('never-played');
    const missingPriceCard = document.getElementById('missing-price-paid');
    const unratedCard = document.getElementById('unrated-games');
    const preordersCard = document.getElementById('preorders');
    const dataTagCards = Array.from(document.querySelectorAll('[data-data-tag]'));
    const allCards = [unknownCard, neverPlayedCard, missingPriceCard, unratedCard, preordersCard, ...dataTagCards];

    // Show/hide section based on hidden flag
    if (!isHiddenEnabled()) {
        section.style.display = 'none';
        allCards.forEach(card => card.style.display = 'none');
        return;
    }

    section.style.display = 'block';
    allCards.forEach(card => card.style.display = 'flex');

    // Update card values
    unknownCard.querySelector('.widget__value').textContent = statsCache.unknownGames.length;
    neverPlayedCard.querySelector('.widget__value').textContent = statsCache.neverPlayedGames.length;
    missingPriceCard.querySelector('.widget__value').textContent = statsCache.missingPricePaidGames.length;
    unratedCard.querySelector('.widget__value').textContent = statsCache.unratedGames.length;
    preordersCard.querySelector('.widget__value').textContent = statsCache.preorderedCopies.length;

    dataTagCards.forEach(card => {
        const group = statsCache.dataTagGroups.find(g => g.tag === card.dataset.dataTag);
        card.querySelector('.widget__value').textContent = group.games.length;
    });
}

/**
 * Update Cost Analysis section (hidden)
 */
function updateCostAnalysisStats() {
    const section = document.getElementById('cost-analysis-section');
    if (!section) return;

    const totalCostCard = document.getElementById('total-cost');
    const avgCostCard = document.getElementById('avg-cost-per-metric');
    const shelfOfShameCard = document.getElementById('shelf-of-shame');

    // Show/hide section based on hidden flag
    if (!isHiddenEnabled()) {
        section.style.display = 'none';
        totalCostCard.style.display = 'none';
        avgCostCard.style.display = 'none';
        shelfOfShameCard.style.display = 'none';
        return;
    }
    section.style.display = 'block';

    // Update Total Cost card
    const totalCostValue = statsCache.totalCostData.totalCost;
    const prefix = statsCache.totalCostData.gamesWithoutPrice > 0 ? '> ' : '';
    document.querySelector('#total-cost .widget__value').textContent =
        `${prefix}$${totalCostValue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

    // Update Total Cost description based on year filter
    const totalCostDescription = currentYear
        ? `Sum of copies acquired in ${currentYear}`
        : 'Sum of all owned copies';
    document.getElementById('total-cost-description').textContent = totalCostDescription;

    totalCostCard.style.display = '';
    avgCostCard.style.display = '';
    shelfOfShameCard.style.display = '';

    updateAvgCostPerMetricCard();
    updateShelfOfShameCard();
}

/**
 * Update Average Cost Per Metric card
 */
function updateAvgCostPerMetricCard() {
    const data = statsCache.costPerMetricData;

    // Update label based on current metric
    const metricLabels = {
        hours: 'Cost Per Hour',
        sessions: 'Cost Per Session',
        plays: 'Cost Per Play',
    };
    const metricUnits = {
        hours: 'hour',
        sessions: 'session',
        plays: 'play',
    };

    document.getElementById('avg-cost-label').textContent = metricLabels[currentBaseMetric] || metricLabels.hours;

    // Update main value (median) with < prefix
    const mainValueEl = document.querySelector('#avg-cost-per-metric .widget__value');
    if (data.median !== null) {
        mainValueEl.textContent = `< $${data.median.toFixed(2)}`;
    } else {
        mainValueEl.textContent = '--';
    }

    // Update description
    const yearSuffix = currentYear ? ` through ${currentYear}` : '';
    const unit = metricUnits[currentBaseMetric] || 'hour';
    document.getElementById('avg-cost-description').textContent =
        `Median cost per ${unit} (of ${data.gameCount} owned games${yearSuffix})`;

    // Update substats with < prefix
    const gameAvgEl = document.getElementById('avg-cost-game-average');
    const overallRateEl = document.getElementById('avg-cost-overall-rate');

    gameAvgEl.textContent = data.gameAverage !== null ? `< $${data.gameAverage.toFixed(2)}` : '--';
    overallRateEl.textContent = data.overallRate !== null ? `< $${data.overallRate.toFixed(2)}` : '--';
}

/**
 * Update Shelf of Shame card
 */
function updateShelfOfShameCard() {
    const data = statsCache.shelfOfShameData;

    // Main value: total cost with < prefix
    const mainValueEl = document.querySelector('#shelf-of-shame .widget__value');
    mainValueEl.textContent = data.totalCost > 0
        ? `< $${data.totalCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
        : '$0';

    // Substat: game count
    document.getElementById('shelf-of-shame-count').textContent =
        `${data.count} game${data.count === 1 ? '' : 's'}`;

    // Update description based on year filter
    const yearSuffix = currentYear ? ` through ${currentYear}` : '';
    document.getElementById('shelf-of-shame-description').textContent =
        `Owned games never played${yearSuffix} (since logging began)`;
}

/**
 * Update Value Clubs section (hidden)
 */
function updateValueClubsStats() {
    const section = document.getElementById('value-clubs-section');
    if (!section) return;

    // Card IDs for value clubs
    const clubIds = ['five-dollar-club', 'two-fifty-club', 'one-dollar-club', 'fifty-cent-club'];

    // Show/hide section based on hidden flag
    if (!isHiddenEnabled()) {
        section.style.display = 'none';
        clubIds.forEach(id => {
            const card = document.getElementById(id);
            if (card) card.style.display = 'none';
        });
        return;
    }
    section.style.display = 'block';

    // Update cost club cards
    const clubData = [
        { id: 'five-dollar-club', data: statsCache.fiveDollarClubData },
        { id: 'two-fifty-club', data: statsCache.twoFiftyClubData },
        { id: 'one-dollar-club', data: statsCache.oneDollarClubData },
        { id: 'fifty-cent-club', data: statsCache.fiftyCentClubData },
    ];

    clubData.forEach(({ id, data }) => {
        const card = document.getElementById(id);
        if (card) {
            card.style.display = '';
            const count = data.count;
            card.querySelector('.widget__value').textContent =
                `${count} game${count === 1 ? '' : 's'}`;
        }
    });

    // Update card descriptions and cumulative substats
    updateValueClubCardLabels();
    updateValueClubCumulativeSubstats();
}

/**
 * Update value club card descriptions based on current metric
 */
function updateValueClubCardLabels() {
    const yearSuffix = currentYear ? ` through ${currentYear}` : '';
    const metricUnits = {
        hours: 'hour',
        sessions: 'session',
        plays: 'play',
    };
    const unit = metricUnits[currentBaseMetric] || 'hour';

    // Generate labels dynamically from ValueClub.values with ranges
    ValueClub.values.forEach((tierValue) => {
        const label = formatCostLabel(tierValue);
        const { nextThreshold } = ValueClub.getThreshold(tierValue);

        // Build element ID from tier value
        let elementId;
        if (tierValue === 5) elementId = 'five-dollar-club-description';
        else if (tierValue === 2.5) elementId = 'two-fifty-club-description';
        else if (tierValue === 1) elementId = 'one-dollar-club-description';
        else if (tierValue === 0.5) elementId = 'fifty-cent-club-description';

        // Build range description (descending: show nextThreshold-threshold range, or "threshold or less" for last tier)
        let rangeText;
        if (nextThreshold !== null) {
            const nextLabel = formatCostLabel(nextThreshold);
            rangeText = `${nextLabel}-${label}`;
        } else {
            rangeText = `${label} or less`;
        }

        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = `Games at ${rangeText} per ${unit}${yearSuffix}`;
        }
    });
}

/**
 * Update cumulative substats for value club cards based on current metric
 */
function updateValueClubCumulativeSubstats() {
    if (!statsCache) return;

    const metricUnits = {
        hours: 'hour',
        sessions: 'session',
        plays: 'play',
    };
    const unit = metricUnits[currentBaseMetric] || 'hour';

    // Cumulative counts: each tier includes all better (lower) tiers
    const fiveDollarCount = statsCache.fiveDollarClubData.count;
    const twoFiftyCount = statsCache.twoFiftyClubData.count;
    const oneDollarCount = statsCache.oneDollarClubData.count;
    const fiftyCentCount = statsCache.fiftyCentClubData.count;

    // Cumulative = this tier's games + all games in better tiers
    // For descending tiers: $5 cumulative = all games at $5 or less = $5 in-range + $2.50 cumulative
    const cumulativeFiveDollar = fiveDollarCount + twoFiftyCount + oneDollarCount + fiftyCentCount;
    const cumulativeTwoFifty = twoFiftyCount + oneDollarCount + fiftyCentCount;
    const cumulativeOneDollar = oneDollarCount + fiftyCentCount;

    // Update labels
    document.getElementById('five-dollar-cumulative-label').textContent = `All games at $5 or less per ${unit}:`;
    document.getElementById('two-fifty-cumulative-label').textContent = `All games at $2.50 or less per ${unit}:`;
    document.getElementById('one-dollar-cumulative-label').textContent = `All games at $1 or less per ${unit}:`;

    // Update values
    document.getElementById('five-dollar-cumulative').textContent = cumulativeFiveDollar;
    document.getElementById('two-fifty-cumulative').textContent = cumulativeTwoFifty;
    document.getElementById('one-dollar-cumulative').textContent = cumulativeOneDollar;
}

/**
 * Update Gaming Year in Review card visibility and quick link
 */
function updateYearInReview() {
    const yearReviewCard = document.getElementById('year-review-card');
    const yearReviewLink = document.getElementById('year-review-link');
    const yearReviewLinkYear = document.getElementById('year-review-link-year');

    // Only show card and link when year filter is active and not a pre-logging year
    if (currentYear !== null && statsCache.yearReview) {
        // Check if this is a pre-logging year
        const yearInfo = yearDataCache && yearDataCache.find(y => y.year === currentYear);
        const isPreLogging = yearInfo && yearInfo.isPreLogging;

        if (!isPreLogging) {
            yearReviewCard.style.display = 'block';
            yearReviewLink.style.display = 'block';
            yearReviewLinkYear.textContent = currentYear;
        } else {
            yearReviewCard.style.display = 'none';
            yearReviewLink.style.display = 'none';
        }
    } else {
        yearReviewCard.style.display = 'none';
        yearReviewLink.style.display = 'none';
    }
}

/**
 * Update Achievements card visibility. Shown only on All Time, occupying the slot
 * that Year in Review uses when a specific year is selected (mutually exclusive).
 */
function updateAchievements() {
    const achievementsCard = document.getElementById('achievements-card');
    achievementsCard.style.display = currentYear === null ? 'block' : 'none';
}

/**
 * Setup event listeners for clickable stat cards
 */
function setupEventListeners() {
    // Main stat cards
    const clickableCards = document.querySelectorAll('.widget.clickable');
    clickableCards.forEach(card => {
        card.addEventListener('click', () => {
            const statType = card.dataset.stat;
            // Toggle: if clicking the already-open card, close it
            if (statType === currentlyOpenStatType) {
                closeDetailSection();
            } else {
                showDetailSection(statType);
            }
        });
    });

    // Detail section close button
    document.getElementById('close-detail').addEventListener('click', closeDetailSection);

    // Year in Review quick link
    document.getElementById('year-review-link').addEventListener('click', (e) => {
        e.preventDefault();
        showDetailSection('year-review');
    });

    // Chart/table toggle (phones only)
    document.getElementById('chart-view-btn').addEventListener('click', () => {
        isChartViewSelected = !isChartViewSelected;
        updateDetailView();
        document.getElementById('detail-content').scrollTop = 0;
        updateURL();
    });

    // Permalink button
    document.getElementById('permalink-btn').addEventListener('click', () => copyPermalink());

    // Theme toggle button
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }

    document.getElementById('h-index-info-icon')?.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent card click from triggering
        openHIndexModal();
    });
    document.getElementById('people-h-index-info-icon')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openPeopleHIndexModal();
    });
    document.getElementById('staircase-level-info-icon')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openStaircaseLevelModal();
    });
    document.getElementById('top-tens-info-icon')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openFavoriteScoreModal();
    });

    ['h-index-modal', 'people-h-index-modal', 'staircase-level-modal', 'favorite-score-modal'].forEach((id) => {
        const m = document.getElementById(id);
        m?.querySelector('.modal-backdrop')?.addEventListener('click', requestCloseModal);
        m?.querySelector('.modal-close')?.addEventListener('click', requestCloseModal);
    });

    // The image modal handles its own Esc (including zoom-out), so skip it here.
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const params = new URLSearchParams(window.location.search);
        if (params.get('modal') || params.get('shelfGame')) {
            requestCloseModal();
        }
    });

    window.addEventListener('popstate', renderModals);

    // Sortable table header click handler (event delegation)
    document.addEventListener('click', (e) => {
        const th = e.target.closest('th[data-sort-col]');
        if (!th || !currentlyOpenStatType) return;

        const column = th.dataset.sortCol;
        const config = tableColumnConfigs[currentlyOpenStatType];
        const colConfig = config?.find(c => c.key === column);

        // Toggle direction if same column, else use column's default or desc
        if (currentSortCol === column) {
            currentSortDir = currentSortDir === 'asc' ? 'desc' : 'asc';
        } else {
            currentSortCol = column;
            currentSortDir = colConfig?.defaultDir || 'desc';
        }

        updateURL();
        rerenderDetailContent(currentlyOpenStatType); // Re-render without animation
    });
}

/**
 * Show h-index info modal
 * Updates content based on current base metric selection
 */
function renderHIndexModal() {
    const modal = document.getElementById('h-index-modal');
    const exampleDiv = document.getElementById('h-index-modal-example');

    // Get current base metric and actual h-index value
    const baseMetric = document.getElementById('base-metric-select').value;
    const n = getCurrentHIndex();
    const next = n + 1;

    // Generate metric-specific example text using actual h-index value
    let exampleText = '';
    let improveText = '';
    switch (baseMetric) {
        case 'sessions':
            exampleText = `For example, if your sessions h-index is <strong>${n}</strong>, you have at least <strong>${n} games</strong> that you've played on <strong>${n} or more different days</strong>.`;
            improveText = `To increase it to <strong>${next}</strong>, you need <strong>1 more game</strong> with ${next}+ sessions (breadth) AND <strong>1 more session each</strong> for your existing ${n} games (depth).`;
            break;
        case 'plays':
            exampleText = `For example, if your plays h-index is <strong>${n}</strong>, you have at least <strong>${n} games</strong> that you've played <strong>${n} or more times</strong>.`;
            improveText = `To increase it to <strong>${next}</strong>, you need <strong>1 more game</strong> with ${next}+ plays (breadth) AND <strong>1 more play each</strong> for your existing ${n} games (depth).`;
            break;
        case 'hours':
        default:
            exampleText = `For example, if your hours h-index is <strong>${n}</strong>, you have at least <strong>${n} games</strong> that you've played for <strong>${n} or more hours</strong> each.`;
            improveText = `To increase it to <strong>${next}</strong>, you need <strong>1 more game</strong> with ${next}+ hours (breadth) AND <strong>1 more hour each</strong> for your existing ${n} games (depth).`;
            break;
    }

    exampleDiv.innerHTML = `<p>${exampleText}</p><p>${improveText}</p>`;

    modal.style.display = 'flex';
}

/**
 * Show People H-Index info modal
 */
function renderPeopleHIndexModal() {
    const modal = document.getElementById('people-h-index-modal');
    const exampleDiv = document.getElementById('people-h-index-modal-example');

    // Get actual People H-Index value
    const n = statsCache?.peopleHIndex || 0;
    const next = n + 1;

    // Generate example text using actual value
    exampleDiv.innerHTML = `
        <p>For example, if your People H-Index is <strong>${n}</strong>, you have at least <strong>${n} games</strong> where you've played with <strong>${n} or more different people</strong> each.</p>
        <p>To increase it to <strong>${next}</strong>, you need <strong>1 more game</strong> with ${next}+ unique players AND <strong>1 more unique player each</strong> for your existing ${n} games.</p>
    `;

    modal.style.display = 'flex';
}

/**
 * Show staircase level info modal
 * Updates content based on current base metric selection
 */
function renderStaircaseLevelModal() {
    const modal = document.getElementById('staircase-level-modal');
    const exampleDiv = document.getElementById('staircase-level-modal-example');

    // Get current base metric and actual staircase level value
    const baseMetric = document.getElementById('base-metric-select').value;
    const n = getCurrentStaircaseLevel();
    const next = n + 1;

    // Generate metric-specific example text using actual staircase level value
    let exampleText = '';
    let improveText = '';
    switch (baseMetric) {
        case 'sessions':
            exampleText = `For example, if your sessions staircase level is <strong>${n}</strong>, your #1 game has at least <strong>${n} sessions</strong>, #2 has at least <strong>${n - 1}</strong>, and so on down to your #${n} game with at least <strong>1 session</strong>.`;
            improveText = `To increase it to <strong>${next}</strong>, each threshold rises by 1 &mdash; every existing game must meet a higher bar, and you need <strong>1 more game</strong> with at least 1 session to add a new step.`;
            break;
        case 'plays':
            exampleText = `For example, if your plays staircase level is <strong>${n}</strong>, your #1 game has at least <strong>${n} plays</strong>, #2 has at least <strong>${n - 1}</strong>, and so on down to your #${n} game with at least <strong>1 play</strong>.`;
            improveText = `To increase it to <strong>${next}</strong>, each threshold rises by 1 &mdash; every existing game must meet a higher bar, and you need <strong>1 more game</strong> with at least 1 play to add a new step.`;
            break;
        case 'hours':
        default:
            exampleText = `For example, if your hours staircase level is <strong>${n}</strong>, your #1 game has at least <strong>${n} hours</strong>, #2 has at least <strong>${n - 1}</strong>, and so on down to your #${n} game with at least <strong>1 hour</strong>.`;
            improveText = `To increase it to <strong>${next}</strong>, each threshold rises by 1 &mdash; every existing game must meet a higher bar, and you need <strong>1 more game</strong> with at least 1 hour to add a new step.`;
            break;
    }

    exampleDiv.innerHTML = `<p>${exampleText}</p><p>${improveText}</p>`;

    modal.style.display = 'flex';
}

/**
 * Show favorite score info modal
 * Works the formula through with the current top favorite
 */
function renderFavoriteScoreModal() {
    const { game, rating, totalMinutes, fadedMinutes, monthCount, fadedMonths, score } =
        getTopFavoriteBreakdown(gameData.games, gameData.plays, getTodayDate());
    const fadedHours = (fadedMinutes / 60).toFixed(1);

    document.getElementById('favorite-score-modal-example').innerHTML = `
        <p>For example, your top favorite today is <strong>${escapeHtml(game.name)}</strong>, rated <strong>${rating}</strong>. Its ${(totalMinutes / 60).toFixed(1)} hours have faded to <strong>${fadedHours}</strong>, and its ${monthCount} months to <strong>${fadedMonths.toFixed(1)}</strong>.</p>
        <p>(${rating} &minus; 4.5) &times; &radic;(&radic;(${fadedHours} &times; ${fadedMonths.toFixed(1)})) = <strong>${score.toFixed(1)}</strong></p>
    `;

    document.getElementById('favorite-score-modal').style.display = 'flex';
}

/**
 * Initialize game detail modal for virtual shelf
 * Creates modal element and sets up close handlers
 */
function initializeGameDetailModal() {
    const modal = document.createElement('div');
    modal.id = 'game-detail-modal';
    modal.className = 'modal';
    modal.style.display = 'none';
    modal.innerHTML = `
        <div class="modal-backdrop"></div>
        <div class="modal-content game-detail-modal-content">
            <div class="game-detail-buttons">
                <button class="close-btn game-detail-close" aria-label="Close modal">&times;</button>
                <button class="permalink-btn game-detail-permalink" title="Copy permalink to clipboard">🔗</button>
            </div>
            <div class="modal-body" id="game-detail-modal-body"></div>
        </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector('.modal-backdrop').addEventListener('click', requestCloseModal);
    modal.querySelector('.game-detail-close').addEventListener('click', requestCloseModal);
    modal.querySelector('.game-detail-permalink').addEventListener('click', async () => {
        const btn = modal.querySelector('.game-detail-permalink');
        try {
            await navigator.clipboard.writeText(window.location.href);
            const originalContent = btn.textContent;
            btn.textContent = '✓';
            btn.classList.add('copied');
            setTimeout(() => {
                btn.textContent = originalContent;
                btn.classList.remove('copied');
            }, 2000);
        } catch (err) {
            console.error('Failed to copy permalink:', err);
        }
    });
}

/**
 * Show game detail modal with comprehensive per-game stats
 * @param {number} gameId - ID of the game to show details for
 */
function renderGameDetailModal(gameId) {
    const game = gameData.games.find(g => g.id === gameId);
    if (!game) return;

    const modal = document.getElementById('game-detail-modal');
    const bodyEl = document.getElementById('game-detail-modal-body');

    modal.dataset.gameId = gameId.toString();

    // --- Gather stats ---

    // Play time (year + all-time)
    const allTimeHours = getPlayTimeByGame(gameData.games, gameData.plays, null);
    const allTimeSessions = getDaysPlayedByGame(gameData.games, gameData.plays, null);
    const allTimeHoursEntry = allTimeHours.find(e => e.game.id === gameId);
    const allTimeSessionsEntry = allTimeSessions.find(e => e.game.id === gameId);

    let yearHoursEntry = null;
    let yearSessionsEntry = null;
    if (currentYear) {
        const yearHours = getPlayTimeByGame(gameData.games, gameData.plays, currentYear);
        const yearSessions = getDaysPlayedByGame(gameData.games, gameData.plays, currentYear);
        yearHoursEntry = yearHours.find(e => e.game.id === gameId);
        yearSessionsEntry = yearSessions.find(e => e.game.id === gameId);
    }

    const totalMinutes = allTimeHoursEntry?.totalMinutes || 0;
    const totalSessions = allTimeSessionsEntry?.uniqueDays || 0;
    const totalPlays = allTimeHoursEntry?.playCount || 0;
    const yearMinutes = yearHoursEntry?.totalMinutes || 0;
    const yearSessions = yearSessionsEntry?.uniqueDays || 0;
    const yearPlays = yearHoursEntry?.playCount || 0;

    // Solo stats
    const soloAllTime = getSoloGameStats(gameData.plays, gameData.games, gameData.selfPlayerId, null);
    const soloEntry = soloAllTime.gameDetails.find(e => e.game.id === gameId);

    // Unique players (excluding self)
    const gamePlays = gameData.plays.filter(p => p.gameId === gameId);
    const uniquePlayerIds = new Set();
    for (const play of gamePlays) {
        for (const pid of play.players) {
            if (pid !== gameData.selfPlayerId) {
                uniquePlayerIds.add(pid);
            }
        }
    }

    // Unique locations
    const uniqueLocationIds = new Set();
    for (const play of gamePlays) {
        if (play.locationId) {
            uniqueLocationIds.add(play.locationId);
        }
    }

    // Price paid
    const pricePaid = getGamePricePaid(game);

    // Longest single play
    let longestPlay = null;
    for (const play of gamePlays) {
        if (!longestPlay || play.durationMin > longestPlay.durationMin) {
            longestPlay = play;
        }
    }

    // First and last played dates
    let firstPlayDate = null;
    let lastPlayDate = null;
    for (const play of gamePlays) {
        if (!firstPlayDate || play.date < firstPlayDate) {
            firstPlayDate = play.date;
        }
        if (!lastPlayDate || play.date > lastPlayDate) {
            lastPlayDate = play.date;
        }
    }

    // Acquisition date
    const acquisitionDate = getGameAcquisitionDate(game);
    const arrivalDate = getGameArrivalDate(game);

    // Expansions
    const expansions = (game.expansionIds || [])
        .map(id => gameData.games.find(g => g.id === id))
        .filter(Boolean)
        .sort((a, b) => a.bggId - b.bggId);

    // Rankings (among base games)
    const { ratingRank, hoursRank, sessionsRank, playsRank } = getGameRankings(gameData.games, gameData.plays, gameId);
    const favoriteScore = statsCache.favoriteScores.get(gameId);
    const favoriteRank = getFavoriteRank(gameData.games, gameData.plays, statsCache.favoriteScores, gameId);

    // --- Format helpers ---
    const fmtMinutes = (minutes) => {
        if (!minutes) return '0';
        const hrs = Math.floor(minutes / 60);
        const mins = Math.round(minutes % 60);
        if (hrs === 0) return `${mins}m`;
        return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
    };

    // --- Build HTML ---
    let html = '';

    // Cover image
    const imageUrl = game.coverUrl || game.thumbnailUrl;
    const initials = getGameInitials(game.name);
    const isRated = game.rating !== null && game.rating !== undefined;
    const ratingScale = isRated ? '/ 10' : 'Not rated';

    // Collect public comments across all copies (deduped); each is quoted separately
    const copyComments = game.copies
        ? [...new Set(game.copies.map(copy => copy.publicComment).filter(Boolean))]
        : [];
    const commentDisplay = copyComments.length > 0
        ? `<div class="game-detail-comments">${
            copyComments.map(comment => `<div class="game-detail-comment">${escapeHtml(comment)}</div>`).join('')
          }</div>`
        : '';

    const ratingDisplay = `<div class="game-detail-rating">
        ${renderRatingHexagon(game.rating, 'rating-hex--lg')}
        <span class="game-detail-rating-scale">${ratingScale}</span>
        ${commentDisplay}
    </div>`;

    const bggLink = game.bggId
        ? `<div class="game-detail-links">
            <a class="game-detail-bgg-link" href="https://boardgamegeek.com/boardgame/${game.bggId}" target="_blank" rel="noopener noreferrer">View on BoardGameGeek</a>
        </div>`
        : '';

    if (imageUrl) {
        html += `<div class="game-detail-cover">
            <img src="${imageUrl}" alt="${game.name} cover"
                onerror="this.style.display='none'; this.nextElementSibling.classList.remove('game-thumbnail-placeholder-hidden');" />
            <div class="game-thumbnail-placeholder game-thumbnail-placeholder-hidden">${initials}</div>
            <div class="game-detail-name">${game.name}</div>
            ${ratingDisplay}
        </div>`;
    } else {
        html += `<div class="game-detail-cover">
            <div class="game-thumbnail-placeholder">${initials}</div>
            <div class="game-detail-name">${game.name}</div>
            ${ratingDisplay}
        </div>`;
    }

    // Primary stats: Hours | Sessions | Plays
    html += `<div class="game-detail-primary-stats">`;

    // Hours
    html += `<div class="game-detail-stat-card">
        <div class="stat-label">Hours</div>
        <div class="stat-value">${fmtMinutes(totalMinutes)}</div>
        ${currentYear ? `<div class="stat-year-value">${fmtMinutes(yearMinutes)} in ${currentYear}</div>` : ''}
    </div>`;

    // Sessions
    html += `<div class="game-detail-stat-card">
        <div class="stat-label">Sessions</div>
        <div class="stat-value">${totalSessions}</div>
        ${currentYear ? `<div class="stat-year-value">${yearSessions} in ${currentYear}</div>` : ''}
    </div>`;

    // Plays
    html += `<div class="game-detail-stat-card">
        <div class="stat-label">Plays</div>
        <div class="stat-value">${totalPlays}</div>
        ${currentYear ? `<div class="stat-year-value">${yearPlays} in ${currentYear}</div>` : ''}
    </div>`;

    html += `</div>`;

    // Section cards grid
    html += `<div class="game-detail-sections-grid">`;

    // Ranking section
    const fmtRank = (rank) => rank > 0 ? `#${rank}` : '—';
    html += `<div class="game-detail-section-card">`;
    html += `<h4>Ranking</h4>`;
    const favoriteText = favoriteRank > 0 ? `#${favoriteRank} (${favoriteScore.toFixed(1)})` : '—';
    html += `<div class="game-detail-row"><span class="label">By Favorite Score ${renderInfoTooltip(FAVORITE_SCORE_EXPLANATION)}</span><span class="value">${favoriteText}</span></div>`;
    html += `<div class="game-detail-row"><span class="label">By Rating</span><span class="value">${fmtRank(ratingRank)}</span></div>`;
    html += `<div class="game-detail-row"><span class="label">By Hours</span><span class="value">${fmtRank(hoursRank)}</span></div>`;
    html += `<div class="game-detail-row"><span class="label">By Sessions</span><span class="value">${fmtRank(sessionsRank)}</span></div>`;
    html += `<div class="game-detail-row"><span class="label">By Plays</span><span class="value">${fmtRank(playsRank)}</span></div>`;
    html += `</div>`;

    // Play Duration section
    if (allTimeHoursEntry && allTimeHoursEntry.playCount > 1) {
        html += `<div class="game-detail-section-card">`;
        html += `<h4>Play Duration</h4>`;
        html += `<div class="game-detail-row"><span class="label">Shortest</span><span class="value">${fmtMinutes(allTimeHoursEntry.minMinutes)}</span></div>`;
        html += `<div class="game-detail-row"><span class="label">Longest</span><span class="value">${fmtMinutes(allTimeHoursEntry.maxMinutes)}</span></div>`;
        html += `<div class="game-detail-row"><span class="label">Median</span><span class="value">${fmtMinutes(allTimeHoursEntry.medianMinutes)}</span></div>`;
        html += `<div class="game-detail-row"><span class="label">Average</span><span class="value">${fmtMinutes(allTimeHoursEntry.avgMinutes)}</span></div>`;
        html += `</div>`;
    }

    // Dates section
    const dateRows = [];
    if (acquisitionDate) {
        dateRows.push({ label: 'Acquired', value: formatDateWithYear(acquisitionDate) });
    }
    if (arrivalDate && arrivalDate !== acquisitionDate) {
        dateRows.push({ label: 'Arrived', value: formatDateWithYear(arrivalDate) });
    }
    if (firstPlayDate) {
        const preLogging = arrivalDate && firstLoggedPlayDate && arrivalDate < firstLoggedPlayDate;
        const firstPlayedLabel = preLogging
            ? `First Played ${renderInfoTooltip(`Game was acquired before logging started on ${formatDateWithYear(firstLoggedPlayDate)} — there may be earlier unlogged plays`)}`
            : 'First Played';
        dateRows.push({ label: firstPlayedLabel, value: formatDateWithYear(firstPlayDate) });
    }
    if (lastPlayDate) {
        dateRows.push({ label: 'Last Played', value: formatDateWithYear(lastPlayDate) });
    }

    if (dateRows.length > 0) {
        html += `<div class="game-detail-section-card">`;
        html += `<h4>Dates</h4>`;
        for (const row of dateRows) {
            html += `<div class="game-detail-row"><span class="label">${row.label}</span><span class="value">${row.value}</span></div>`;
        }
        html += `</div>`;
    }

    // Solo Stats section
    if (soloEntry && soloEntry.plays > 0) {
        html += `<div class="game-detail-section-card">`;
        html += `<h4>Solo</h4>`;
        html += `<div class="game-detail-row"><span class="label">Hours</span><span class="value">${fmtMinutes(soloEntry.minutes)}</span></div>`;
        html += `<div class="game-detail-row"><span class="label">Sessions</span><span class="value">${soloEntry.sessions}</span></div>`;
        html += `<div class="game-detail-row"><span class="label">Plays</span><span class="value">${soloEntry.plays}</span></div>`;
        html += `</div>`;
    }

    // Social Stats section
    if (uniquePlayerIds.size > 0 || uniqueLocationIds.size > 0) {
        html += `<div class="game-detail-section-card">`;
        html += `<h4>Social</h4>`;
        html += `<div class="game-detail-row"><span class="label">Unique Players</span><span class="value">${uniquePlayerIds.size}</span></div>`;
        html += `<div class="game-detail-row"><span class="label">Unique Locations</span><span class="value">${uniqueLocationIds.size}</span></div>`;
        html += `</div>`;
    }

    // Value Stats section (hidden feature)
    if (pricePaid !== null && isHiddenEnabled()) {
        const priceInfoIcon = renderInfoTooltip('Includes price of all owned expansions');
        html += `<div class="game-detail-section-card">`;
        html += `<h4>Value</h4>`;
        html += `<div class="game-detail-row"><span class="label">Price Paid ${priceInfoIcon}</span><span class="value">${formatCostLabel(pricePaid)}</span></div>`;
        if (totalMinutes > 0) {
            const costPerHour = calculateCostPerMetric(pricePaid, totalMinutes / 60);
            html += `<div class="game-detail-row"><span class="label">Cost per Hour</span><span class="value">${formatCostLabel(costPerHour)}</span></div>`;
        }
        if (totalSessions > 0) {
            const costPerSession = calculateCostPerMetric(pricePaid, totalSessions);
            html += `<div class="game-detail-row"><span class="label">Cost per Session</span><span class="value">${formatCostLabel(costPerSession)}</span></div>`;
        }
        if (totalPlays > 0) {
            const costPerPlay = calculateCostPerMetric(pricePaid, totalPlays);
            html += `<div class="game-detail-row"><span class="label">Cost per Play</span><span class="value">${formatCostLabel(costPerPlay)}</span></div>`;
        }
        html += `</div>`;
    }

    // Achievements section
    const hoursMilestone = Milestone.getTierForValue(totalMinutes / 60);
    const sessionsMilestone = Milestone.getTierForValue(totalSessions);
    const playsMilestone = Milestone.getTierForValue(totalPlays);

    let hoursValueClub = null;
    let sessionsValueClub = null;
    let playsValueClub = null;
    if (pricePaid !== null && pricePaid > 0) {
        if (totalMinutes > 0) {
            hoursValueClub = ValueClub.getTierForValue(calculateCostPerMetric(pricePaid, totalMinutes / 60));
        }
        if (totalSessions > 0) {
            sessionsValueClub = ValueClub.getTierForValue(calculateCostPerMetric(pricePaid, totalSessions));
        }
        if (totalPlays > 0) {
            playsValueClub = ValueClub.getTierForValue(calculateCostPerMetric(pricePaid, totalPlays));
        }
    }

    const hasAchievements = hoursMilestone || sessionsMilestone || playsMilestone
        || hoursValueClub || sessionsValueClub || playsValueClub;

    if (hasAchievements) {
        html += `<div class="game-detail-section-card">`;
        html += `<h4>Achievements</h4>`;
        if (hoursMilestone) {
            html += `<div class="game-detail-row"><span class="label">Hours Milestone</span><span class="value">${Milestone.getLabel(hoursMilestone)}</span></div>`;
        }
        if (sessionsMilestone) {
            html += `<div class="game-detail-row"><span class="label">Sessions Milestone</span><span class="value">${Milestone.getLabel(sessionsMilestone)}</span></div>`;
        }
        if (playsMilestone) {
            html += `<div class="game-detail-row"><span class="label">Plays Milestone</span><span class="value">${Milestone.getLabel(playsMilestone)}</span></div>`;
        }
        if (hoursValueClub) {
            html += `<div class="game-detail-row"><span class="label">Hours Value Club</span><span class="value">${ValueClub.getLabel(hoursValueClub)}</span></div>`;
        }
        if (sessionsValueClub) {
            html += `<div class="game-detail-row"><span class="label">Sessions Value Club</span><span class="value">${ValueClub.getLabel(sessionsValueClub)}</span></div>`;
        }
        if (playsValueClub) {
            html += `<div class="game-detail-row"><span class="label">Plays Value Club</span><span class="value">${ValueClub.getLabel(playsValueClub)}</span></div>`;
        }
        html += `</div>`;
    }

    html += `</div>`; // Close sections grid

    // Expansions section
    if (expansions.length > 0) {
        html += `<div class="game-detail-section"><h4>Expansions & Expandalones (${expansions.length})</h4>`;
        html += `<div class="game-detail-expansions-grid">`;
        for (const exp of expansions) {
            const expImageUrl = exp.thumbnailUrl || exp.coverUrl;
            const expInitials = getGameInitials(exp.name);
            if (expImageUrl) {
                html += `<div class="game-detail-expansion-item">
                    <img src="${expImageUrl}" alt="${exp.name}" loading="lazy"
                        onerror="this.style.display='none'; this.nextElementSibling.classList.remove('game-thumbnail-placeholder-hidden');" />
                    <div class="game-thumbnail-placeholder game-thumbnail-placeholder-hidden">${expInitials}</div>
                    <div class="expansion-name">${exp.name}</div>
                </div>`;
            } else {
                html += `<div class="game-detail-expansion-item">
                    <div class="game-thumbnail-placeholder">${expInitials}</div>
                    <div class="expansion-name">${exp.name}</div>
                </div>`;
            }
        }
        html += `</div></div>`;
    }

    // BGG link
    html += bggLink;

    html += renderGameAchievementHistory([game, ...expansions]);

    bodyEl.innerHTML = html;
    modal.style.display = 'flex';
    bodyEl.scrollTop = 0;
}

/**
 * Every achievement triggered by a play of the given games, most recent first.
 * Expansions are included because the modal for an expansion or expandalone shows its base game.
 * @param {Array} games - The modal's game followed by its expansions
 * @returns {string} Section HTML, or '' when none of the games has an achievement
 */
function renderGameAchievementHistory(games) {
    const gameById = new Map(games.map(g => [g.id, g]));
    const achievements = statsCache.achievements.filter(a => gameById.has(a.gameId));
    if (achievements.length === 0) return '';

    const playerNameById = new Map(gameData.players.map(p => [p.playerId, p.name]));
    const items = achievements.map(achievement => {
        const meta = ACHIEVEMENT_TYPE_META[achievement.type];
        const gameHtml = gameById.get(achievement.gameId).name;
        return `<li class="game-detail-achievement">
            <span class="achievement-chip ${meta.chipClass}" title="${meta.label}"><span class="achievement-chip__icon">${meta.icon}</span></span>
            <div>
                <div>${meta.renderText(achievement, gameHtml, playerNameById.get(achievement.playerId))}</div>
                <div class="game-detail-achievement-date">${formatDateWithWeekdayAndYear(achievement.timestamp)}</div>
            </div>
        </li>`;
    }).join('');

    return `<div class="game-detail-section game-detail-achievements">
        <h4>Achievement History (${achievements.length})</h4>
        <ul class="game-detail-achievement-list">${items}</ul>
    </div>`;
}

const CHART_METRIC_NOUNS = {
    hours: 'Hour',
    sessions: 'Session',
    plays: 'Play',
};

const CHART_VIEW_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="9" width="3.5" height="6" rx="1"/><rect x="6.25" y="5" width="3.5" height="10" rx="1"/><rect x="11.5" y="1" width="3.5" height="14" rx="1"/></svg>';
const TABLE_VIEW_ICON = '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="1" y="2" width="14" height="2.5" rx="1"/><rect x="1" y="6.75" width="14" height="2.5" rx="1"/><rect x="1" y="11.5" width="14" height="2.5" rx="1"/></svg>';

/**
 * Configuration map for stat detail handlers
 * Each handler defines how to display title, summary, and content for a stat type
 */
const statDetailHandlers = {
    'h-index': {
        getTitle: (currentYear) => {
            const metricTitles = {
                hours: 'Hour H-Index',
                sessions: 'Play Session H-Index',
                plays: 'Traditional H-Index'
            };
            const title = metricTitles[currentBaseMetric] || 'H-Index';
            const infoIcon = '<svg class="info-icon" style="margin-left: 0.5rem; cursor: pointer;" width="16" height="16" viewBox="0 0 16 16" aria-label="Show h-index information" onclick="window.showHIndexModal(); event.stopPropagation();"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="8" y="11.5" font-size="10" font-weight="bold" text-anchor="middle" fill="currentColor">i</text></svg>';
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `${title} Breakdown ${yearText}${infoIcon}`;
        },
        render: (detailContent, statsCache) => {
            const hIndexValue = getCurrentHIndex();
            showHIndexBreakdown(detailContent, currentBaseMetric, hIndexValue);
        }
    },
    'people-h-index': {
        getTitle: (currentYear) => {
            const experimentalIcon = renderExperimentalBadge();
            const infoIcon = '<svg class="info-icon" style="margin-left: 0.5rem; cursor: pointer;" width="16" height="16" viewBox="0 0 16 16" aria-label="Show People H-Index information" onclick="window.showPeopleHIndexModal(); event.stopPropagation();"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="8" y="11.5" font-size="10" font-weight="bold" text-anchor="middle" fill="currentColor">i</text></svg>';
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `People H-Index Breakdown ${yearText}${experimentalIcon}${infoIcon}`;
        },
        render: (detailContent, statsCache) => {
            showPeopleHIndexBreakdown(detailContent, statsCache.peopleHIndex);
        }
    },
    'staircase-level': {
        getTitle: (currentYear) => {
            const metricTitles = {
                hours: 'Hour Staircase Level',
                sessions: 'Session Staircase Level',
                plays: 'Play Staircase Level',
            };
            const title = metricTitles[currentBaseMetric] || 'Staircase Level';
            const experimentalIcon = renderExperimentalBadge();
            const infoIcon = '<svg class="info-icon" style="margin-left: 0.5rem; cursor: pointer;" width="16" height="16" viewBox="0 0 16 16" aria-label="Show staircase level information" onclick="window.showStaircaseLevelModal(); event.stopPropagation();"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="8" y="11.5" font-size="10" font-weight="bold" text-anchor="middle" fill="currentColor">i</text></svg>';
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `${title} Breakdown ${yearText}${experimentalIcon}${infoIcon}`;
        },
        render: (detailContent, statsCache) => {
            const staircaseLevel = getCurrentStaircaseLevel();
            showStaircaseLevelBreakdown(detailContent, currentBaseMetric, staircaseLevel);
        },
    },
    'total-bgg-entries': {
        getTitle: (currentYear) => currentYear ? `BGG Entries Acquired in <span style="white-space: nowrap">${currentYear}</span>` : 'BGG Entries <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showBGGEntries(detailContent);
        }
    },
    'total-games-owned': {
        getTitle: (currentYear) => currentYear ? `Games Acquired in <span style="white-space: nowrap">${currentYear}</span>` : 'Games Owned <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showGamesOwned(detailContent);
        }
    },
    'total-expansions': {
        getTitle: (currentYear) => currentYear ? `Expansions Acquired in <span style="white-space: nowrap">${currentYear}</span>` : 'Expansions <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showExpansions(detailContent);
        }
    },
    'total-plays': {
        getTitle: (currentYear) => currentYear ? `Plays in <span style="white-space: nowrap">${currentYear}</span>` : 'Plays <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showPlaysByGame(detailContent);
        },
    },
    'unique-games-played': {
        getTitle: (currentYear) => currentYear ? `Unique Games Played in <span style="white-space: nowrap">${currentYear}</span>` : 'Unique Games Played <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showUniqueGamesPlayed(detailContent);
        }
    },
    'total-play-time': {
        getTitle: (currentYear) => currentYear ? `Play Time by Game in <span style="white-space: nowrap">${currentYear}</span>` : 'Play Time by Game <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showPlayTimeBreakdown(detailContent);
        }
    },
    'total-days-played': {
        getTitle: (currentYear) => currentYear ? `Days Played by Game in <span style="white-space: nowrap">${currentYear}</span>` : 'Days Played by Game <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showDaysPlayedBreakdown(detailContent);
        }
    },
    'fives': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: 'Fives (5-9 Hours)',
                sessions: 'Fives (5-9 Days)',
                plays: 'Fives (5-9 Plays)'
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent) => {
            const milestones = getCurrentMilestones();
            showMilestoneGames(detailContent, Milestone.FIVES, milestones);
        }
    },
    'dimes': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: 'Dimes (10-24 Hours)',
                sessions: 'Dimes (10-24 Days)',
                plays: 'Dimes (10-24 Plays)'
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent) => {
            const milestones = getCurrentMilestones();
            showMilestoneGames(detailContent, Milestone.DIMES, milestones);
        }
    },
    'quarters': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: 'Quarters (25-99 Hours)',
                sessions: 'Quarters (25-99 Days)',
                plays: 'Quarters (25-99 Plays)'
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent) => {
            const milestones = getCurrentMilestones();
            showMilestoneGames(detailContent, Milestone.QUARTERS, milestones);
        }
    },
    'centuries': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: 'Centuries (100+ Hours)',
                sessions: 'Centuries (100+ Days)',
                plays: 'Centuries (100+ Plays)'
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear ? `<span style="white-space: nowrap">(${currentYear})</span>` : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent) => {
            const milestones = getCurrentMilestones();
            showMilestoneGames(detailContent, Milestone.CENTURIES, milestones);
        }
    },
    'play-next-suggestions': {
        getTitle: () => 'Play Next Suggestions',
        render: (detailContent) => {
            showSuggestedGames(detailContent);
        }
    },
    'players': {
        getTitle: (currentYear) => currentYear ? `Players <span style="white-space: nowrap">(${currentYear})</span>` : 'Players <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showPlayersBreakdown(detailContent);
        }
    },
    'solo': {
        getTitle: (currentYear) => currentYear ? `Solo <span style="white-space: nowrap">(${currentYear})</span>` : 'Solo <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showSoloBreakdown(detailContent);
        }
    },
    'locations': {
        getTitle: (currentYear) => currentYear ? `Locations <span style="white-space: nowrap">(${currentYear})</span>` : 'Locations <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent) => {
            showLocationsBreakdown(detailContent);
        }
    },
    'collection-rating': {
        getTitle: (currentYear) => currentYear
            ? `Ratings of Games Acquired in <span style="white-space: nowrap">${currentYear}</span>`
            : 'Ratings of Games in Collection',
        render: (detailContent) => {
            showCollectionRatingBreakdown(detailContent);
        }
    },
    'played-rating': {
        getTitle: (currentYear) => currentYear
            ? `Ratings of Games Played in <span style="white-space: nowrap">${currentYear}</span>`
            : 'Ratings of Games Played',
        render: (detailContent) => {
            showPlayedRatingBreakdown(detailContent);
        }
    },
    'top-tens': {
        getTitle: (currentYear) => {
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            const infoIcon = '<svg class="info-icon" style="margin-left: 0.5rem; cursor: pointer;" width="16" height="16" viewBox="0 0 16 16" aria-label="Show favorite score information" onclick="window.showFavoriteScoreModal(); event.stopPropagation();"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" stroke-width="1.5"/><text x="8" y="11.5" font-size="10" font-weight="bold" text-anchor="middle" fill="currentColor">i</text></svg>';
            return `Top 10's ${yearText}${infoIcon}`;
        },
        render: (detailContent, statsCache) => {
            showTopTensDetail(detailContent, statsCache);
        },
    },
    'year-review': {
        getTitle: (currentYear) => {
            const generatedDate = new Date(gameData.generatedAt);
            const generatedYear = generatedDate.getFullYear();
            const isIncomplete = currentYear === generatedYear;

            let title = `Gaming Year in Review <span style="white-space: nowrap">(${currentYear})</span>`;
            if (isIncomplete) {
                const formattedDate = generatedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                title += ` <span class="year-incomplete-badge">Data through ${formattedDate}</span>`;
            }
            return title;
        },
        renderSummary: (summaryElement, detailContent) => {
            summaryElement.innerHTML = `
                <div class="year-review-filter-toggle">
                    <label class="toggle-switch">
                        <input type="checkbox" id="year-review-show-all-metrics" ${showAllYearReviewMetrics ? 'checked' : ''}>
                        <span class="toggle-slider"></span>
                    </label>
                    <span class="toggle-label">Show all base metrics</span>
                </div>
            `;
            summaryElement.style.display = 'block';

            // Add toggle event handler
            const toggleCheckbox = document.getElementById('year-review-show-all-metrics');
            const detailDiv = detailContent.querySelector('.year-review-detail');
            if (toggleCheckbox && detailDiv) {
                toggleCheckbox.addEventListener('change', () => {
                    showAllYearReviewMetrics = toggleCheckbox.checked;
                    applyYearReviewMetricFilter(detailDiv, toggleCheckbox.checked);
                    updateURL();
                });

                // Apply initial filter
                applyYearReviewMetricFilter(detailDiv, showAllYearReviewMetrics);
            }
        },
        render: (detailContent, statsCache) => {
            showYearReviewDetail(detailContent, statsCache);
        }
    },
    'achievements': {
        getTitle: () => 'Achievements <span style="white-space: nowrap">(All Time)</span>',
        render: (detailContent, statsCache) => {
            showAchievementsDetail(detailContent, statsCache);
        },
    },
    'shelf-gallery': {
        getTitle: () => 'Shelf Gallery',
        render: (detailContent) => {
            showShelfGallery(detailContent);
        },
    },
    'virtual-shelf': {
        getTitle: () => 'Virtual Shelf',
        renderSummary: (summaryElement, detailContent) => {
            renderVirtualShelfControls(summaryElement, detailContent);
        },
        render: (detailContent) => {
            showVirtualShelf(detailContent);
        },
    },
    'total-cost': {
        getTitle: (currentYear) => {
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `Total Cost ${yearText}`;
        },
        render: (detailContent) => {
            showTotalCostBreakdown(detailContent);
        },
    },
    'five-dollar-club': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: '$5 Club (Per Hour)',
                sessions: '$5 Club (Per Session)',
                plays: '$5 Club (Per Play)',
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(through ${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent, statsCache) => {
            showValueClubBreakdown(detailContent, statsCache.fiveDollarClubData, '$5');
        },
    },
    'two-fifty-club': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: '$2.50 Club (Per Hour)',
                sessions: '$2.50 Club (Per Session)',
                plays: '$2.50 Club (Per Play)',
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(through ${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent, statsCache) => {
            showValueClubBreakdown(detailContent, statsCache.twoFiftyClubData, '$2.50');
        },
    },
    'one-dollar-club': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: '$1 Club (Per Hour)',
                sessions: '$1 Club (Per Session)',
                plays: '$1 Club (Per Play)',
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(through ${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent, statsCache) => {
            showValueClubBreakdown(detailContent, statsCache.oneDollarClubData, '$1');
        },
    },
    'fifty-cent-club': {
        getTitle: (currentYear) => {
            const metricLabels = {
                hours: '50¢ Club (Per Hour)',
                sessions: '50¢ Club (Per Session)',
                plays: '50¢ Club (Per Play)',
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(through ${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}`;
        },
        render: (detailContent, statsCache) => {
            showValueClubBreakdown(detailContent, statsCache.fiftyCentClubData, '50¢');
        },
    },
    'avg-cost-per-metric': {
        getTitle: (currentYear) => {
            const experimentalIcon = renderExperimentalBadge();
            const metricLabels = {
                hours: 'Cost Per Hour',
                sessions: 'Cost Per Session',
                plays: 'Cost Per Play',
            };
            const label = metricLabels[currentBaseMetric] || metricLabels.hours;
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(through ${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `${label} ${yearText}${experimentalIcon}`;
        },
        render: (detailContent) => {
            showCostPerMetricBreakdown(detailContent);
        },
    },
    'shelf-of-shame': {
        getTitle: (currentYear) => {
            const yearText = currentYear
                ? `<span style="white-space: nowrap">(through ${currentYear})</span>`
                : '<span style="white-space: nowrap">(All Time)</span>';
            return `Shelf of Shame ${yearText}`;
        },
        render: (detailContent) => {
            showShelfOfShameBreakdown(detailContent);
        },
    },
    'unknown-acquisition-dates': {
        getTitle: () => 'Unknown Acquisition Dates',
        render: (detailContent, statsCache) => {
            createGameTable(detailContent, 'unknown-acquisition-dates', statsCache.unknownGames);
        },
    },
    'never-played': {
        getTitle: (currentYear) => currentYear
            ? `Never Played <span style="white-space: nowrap">(Acquired or Arrived ${currentYear})</span>`
            : 'Never Played',
        render: (detailContent, statsCache) => {
            createGameTable(detailContent, 'never-played', statsCache.neverPlayedGames, currentYear);
        },
    },
    'missing-price-paid': {
        getTitle: () => 'Missing Price Paid',
        render: (detailContent, statsCache) => {
            createGameTable(detailContent, 'missing-price-paid', statsCache.missingPricePaidGames);
        },
    },
    'unrated-games': {
        getTitle: () => 'Unrated Games',
        render: (detailContent, statsCache) => {
            createGameTable(detailContent, 'unrated-games', statsCache.unratedGames);
        },
    },
    'preorders': {
        getTitle: () => 'Preorders',
        render: (detailContent) => {
            showPreorders(detailContent);
        },
    },
};

/**
 * Charts shown above a stat's details, keyed by stat type. A stat may have any
 * number of charts; one with no entry has none.
 *
 * - getTitle: names the value being charted
 * - calculateValue: (games, plays, year) => the number the card shows for that year,
 *   or for All Time when year is null
 * - formatValue: value => text
 * - formatTooltipValue: optional, value => text in the line's tooltip, for a value that
 *   moves by less than formatValue shows (default: formatValue)
 * - startsAtFirstAcquisition: true when the value starts with the first acquisition rather
 *   than the first logged play
 * - followsBaseMetric: true when the value follows the base metric
 * - color: optional, CSS color variable for a value that ignores the base metric
 *   (default: --color-primary)
 * - getCopyDate: optional, copy => date it starts to count (default: acquired)
 * - startsAxisNearMin: optional, true to start the line's axis near its lowest value
 *   instead of zero, for an average that only moves within a narrow band
 * - tierAndHigherLine: optional, { getLineLabel, calculateValue } for a second line that
 *   also counts the games in higher tiers, since a tier shrinks as its games move up
 * - getLineLabel: names the chart's own line, needed only beside a second one
 *
 * All Time draws the running value as a line. A selected year draws every year
 * as a column, with that year highlighted.
 */
const statCharts = {
    'h-index': [{
        getTitle: () => `${CHART_METRIC_NOUNS[currentBaseMetric]} h-index`,
        calculateValue: (games, plays, year) => {
            switch (currentBaseMetric) {
                case Metric.SESSIONS:
                    return calculatePlaySessionHIndex(games, plays, year);
                case Metric.PLAYS:
                    return calculateTraditionalHIndex(games, plays, year);
                case Metric.HOURS:
                default:
                    return calculateHourHIndex(plays, year);
            }
        },
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
    }],
    'people-h-index': [{
        getTitle: () => 'People h-index',
        calculateValue: (games, plays, year) => calculatePeopleHIndex(games, plays, gameData.selfPlayerId, gameData.anonymousPlayerId, year),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
    }],
    'staircase-level': [{
        getTitle: () => `${CHART_METRIC_NOUNS[currentBaseMetric]} staircase level`,
        calculateValue: (games, plays, year) => {
            switch (currentBaseMetric) {
                case Metric.SESSIONS:
                    return calculateSessionStaircaseLevel(games, plays, year);
                case Metric.PLAYS:
                    return calculatePlayStaircaseLevel(games, plays, year);
                case Metric.HOURS:
                default:
                    return calculateHourStaircaseLevel(plays, year);
            }
        },
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
    }],
    'total-games-owned': [{
        getTitle: () => currentYear ? 'Games acquired' : 'Games owned',
        calculateValue: (games, plays, year) => getTotalGamesOwned(games, year),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: true,
        followsBaseMetric: false,
    }],
    'total-expansions': [{
        getTitle: () => currentYear ? 'Expansions acquired' : 'Expansions owned',
        calculateValue: (games, plays, year) => getTotalExpansions(games, year).total,
        formatValue: formatChartCount,
        startsAtFirstAcquisition: true,
        followsBaseMetric: false,
    }],
    'total-bgg-entries': [{
        getTitle: () => currentYear ? 'BGG entries acquired' : 'BGG entries owned',
        calculateValue: (games, plays, year) => getTotalBGGEntries(games, year),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: true,
        followsBaseMetric: false,
    }],
    'total-plays': [{
        getTitle: () => 'Plays',
        calculateValue: (games, plays, year) => getTotalPlays(plays, year),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
        color: '--color-metric-plays',
    }],
    'unique-games-played': [{
        getTitle: () => 'Unique games',
        calculateValue: (games, plays, year) => getTotalGamesPlayed(games, plays, year).total,
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
        color: '--color-unique-games',
    }],
    'total-days-played': [{
        getTitle: () => 'Days played',
        calculateValue: (games, plays, year) => getTotalDaysPlayed(plays, year),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
        color: '--color-metric-sessions',
    }],
    'total-play-time': [{
        getTitle: () => 'Hours played',
        calculateValue: (games, plays, year) => getTotalPlayTime(plays, year).totalHours,
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
        color: '--color-metric-hours',
    }],
    'fives': [createMilestoneChart(Milestone.FIVES, 'Fives')],
    'dimes': [createMilestoneChart(Milestone.DIMES, 'Dimes')],
    'quarters': [createMilestoneChart(Milestone.QUARTERS, 'Quarters')],
    'centuries': [createMilestoneChart(Milestone.CENTURIES, 'Centuries')],
    'players': [{
        getTitle: () => 'Players',
        calculateValue: (games, plays, year) => getPlayerStats(plays, gameData.players, gameData.selfPlayerId, gameData.anonymousPlayerId, year).uniquePlayerCount,
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
    }],
    'solo': [{
        getTitle: () => `Solo ${currentBaseMetric}`,
        calculateValue: (games, plays, year) => {
            const soloStats = getSoloGameStats(plays, games, gameData.selfPlayerId, year);
            switch (currentBaseMetric) {
                case Metric.SESSIONS:
                    return soloStats.totalSoloSessions;
                case Metric.PLAYS:
                    return soloStats.totalSoloPlays;
                case Metric.HOURS:
                default:
                    return soloStats.totalSoloMinutes / 60;
            }
        },
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
    }],
    'locations': [{
        getTitle: () => 'Locations',
        calculateValue: (games, plays, year) => getLocationStats(plays, gameData.locations, year).locationCount,
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
    }],
    'collection-rating': [{
        getTitle: () => `Average rating of games ${currentYear ? 'acquired' : 'owned'}`,
        calculateValue: (games, plays, year) => getCollectionRatingBreakdown(games, year).average,
        formatValue: value => value.toFixed(1),
        formatTooltipValue: value => value.toFixed(2),
        startsAxisNearMin: true,
        startsAtFirstAcquisition: true,
        followsBaseMetric: false,
    }],
    'played-rating': [{
        getTitle: () => `${currentBaseMetric[0].toUpperCase()}${currentBaseMetric.slice(1)}-weighted rating`,
        calculateValue: (games, plays, year) => getPlayedRatingBreakdown(games, plays, year).weightedAverage[currentBaseMetric],
        formatValue: value => value.toFixed(1),
        formatTooltipValue: value => value.toFixed(2),
        startsAxisNearMin: true,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
    }],
    'total-cost': [{
        getTitle: () => 'Total cost',
        calculateValue: (games, plays, year) => getTotalCost(games, year).totalCost,
        formatValue: formatChartDollars,
        startsAtFirstAcquisition: true,
        followsBaseMetric: false,
    }],
    'avg-cost-per-metric': [{
        getTitle: () => `Median cost per ${CHART_METRIC_NOUNS[currentBaseMetric].toLowerCase()}`,
        calculateValue: (games, plays, year) => getCostPerMetricStats(games, plays, currentBaseMetric, year).median,
        formatValue: value => `$${value.toFixed(2)}`,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
        getCopyDate: getCopyArrivalDate,
    }],
    'shelf-of-shame': [{
        getTitle: () => 'Shelf of Shame cost',
        calculateValue: (games, plays, year) => getShelfOfShame(games, plays, year).totalCost,
        formatValue: formatChartDollars,
        startsAtFirstAcquisition: false,
        followsBaseMetric: false,
        getCopyDate: getCopyArrivalDate,
    }],
    'five-dollar-club': [createValueClubChart(ValueClub.FIVE_DOLLAR, '$5')],
    'two-fifty-club': [createValueClubChart(ValueClub.TWO_FIFTY, '$2.50')],
    'one-dollar-club': [createValueClubChart(ValueClub.ONE_DOLLAR, '$1')],
    'fifty-cent-club': [createValueClubChart(ValueClub.FIFTY_CENTS, '50¢')],
};

function createMilestoneChart(tier, title) {
    const { nextThreshold } = Milestone.getThreshold(tier);
    const countGames = (games, plays, year, tiers) => {
        const milestones = getMilestones(games, plays, year, currentBaseMetric);
        return tiers.reduce((total, countedTier) => total + milestones[countedTier].length, 0);
    };

    return {
        getTitle: () => title,
        calculateValue: (games, plays, year) => countGames(games, plays, year, [tier]),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
        getLineLabel: () => `${tier}-${nextThreshold - 1} ${currentBaseMetric}`,
        tierAndHigherLine: nextThreshold && {
            getLineLabel: () => `${tier}+ ${currentBaseMetric}`,
            calculateValue: (games, plays, year) => countGames(games, plays, year, getTierAndHigher(Milestone, tier)),
        },
    };
}

function createValueClubChart(tier, label) {
    const { nextThreshold } = ValueClub.getThreshold(tier);
    const getUnit = () => CHART_METRIC_NOUNS[currentBaseMetric].toLowerCase();
    const countGames = (games, plays, year, tiers) => tiers
        .reduce((total, countedTier) => total + getValueClubGames(games, plays, currentBaseMetric, countedTier, year).count, 0);

    return {
        getTitle: () => `Games in the ${label} club`,
        calculateValue: (games, plays, year) => countGames(games, plays, year, [tier]),
        formatValue: formatChartCount,
        startsAtFirstAcquisition: false,
        followsBaseMetric: true,
        getLineLabel: () => `${formatCostLabel(nextThreshold)}-${label} per ${getUnit()}`,
        tierAndHigherLine: nextThreshold && {
            getLineLabel: () => `${label} or less per ${getUnit()}`,
            calculateValue: (games, plays, year) => countGames(games, plays, year, getTierAndHigher(ValueClub, tier)),
        },
    };
}

function getTierAndHigher(tierCollection, tier) {
    return tierCollection.values.slice(tierCollection.values.indexOf(tier));
}

function formatChartCount(value) {
    return value > 0 && value < 1 ? '<1' : Math.round(value).toLocaleString();
}

function formatChartDollars(value) {
    return `$${Math.round(value).toLocaleString()}`;
}

/**
 * Render a chart's all-time value at the end of every month as a line. A tier's
 * chart also gets a legend that shows or hides its line for higher tiers. That line
 * starts hidden because it stretches the axis and flattens the tier's own line.
 */
function renderRunningLine(chart) {
    const getCopyDate = chart.getCopyDate ?? (copy => copy.acquisitionDate);
    const startDate = chart.startsAtFirstAcquisition
        ? gameData.games.flatMap(game => game.copies).map(getCopyDate).filter(Boolean).sort()[0]
        : firstLoggedPlayDate;
    const months = getMonthRange(startDate, gameData.generatedAt);
    const lines = chart.tierAndHigherLine && isTierAndHigherLineShown ? [chart, chart.tierAndHigherLine] : [chart];
    // An average or median has no value until its first rated or priced game
    const points = calculateValueAsOfEachMonth(gameData.games, gameData.plays, months, getCopyDate, (games, plays) => lines.map(line => line.calculateValue(games, plays, null)))
        .map(({ month, value }) => ({ month, values: value }))
        .filter(point => point.values[0] !== null);
    const values = points.flatMap(point => point.values);
    const formatTooltipValue = chart.formatTooltipValue ?? chart.formatValue;

    const legend = chart.tierAndHigherLine ? `
        <div class="chart-legend">
            <span class="chart-legend-item">${chart.getLineLabel()}</span>
            <button type="button" class="chart-legend-item chart-legend-toggle" aria-pressed="${isTierAndHigherLineShown}">${chart.tierAndHigherLine.getLineLabel()}</button>
        </div>
    ` : '';

    if (!values.some(value => value > 0)) return `${legend}<p class="chart-empty">Nothing to chart yet.</p>`;

    const ticks = getAxisTicks(chart.startsAxisNearMin ? Math.min(...values) : 0, Math.max(...values));
    const axisMin = ticks[0];
    const axisMax = ticks[ticks.length - 1];
    const toX = index => (index + 0.5) / points.length * 100;
    const toY = value => 100 - (value - axisMin) / (axisMax - axisMin) * 100;
    const linePoints = lines.map((_, lineIndex) => points.map((point, i) => `${toX(i)},${toY(point.values[lineIndex])}`).join(' '));
    const getTooltip = ({ month, values }) => {
        const texts = values.map(value => formatTooltipValue(value).replace('<', '&lt;'));
        return lines.length === 1
            ? `${formatChartMonth(month)}: ${texts[0]}`
            : [formatChartMonth(month), ...lines.map((line, i) => `${line.getLineLabel()}: ${texts[i]}`)].join('\n');
    };

    const januaries = points.map((point, i) => ({ year: Number(point.month.slice(0, 4)), index: i, isJanuary: point.month.endsWith('-01') }))
        .filter(point => point.isJanuary);
    const yearStep = Math.ceil(januaries.length / 6);

    return `
        ${legend}
        <div class="line-chart">
            <div class="line-chart-axis">
                ${ticks.map(tick => `<span style="top: ${toY(tick)}%">${tick.toLocaleString()}</span>`).join('')}
            </div>
            <div class="line-chart-plot">
                ${ticks.map(tick => `<span class="line-chart-gridline" style="top: ${toY(tick)}%"></span>`).join('')}
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    ${chart.startsAxisNearMin ? '' : `<polygon points="${toX(0)},100 ${linePoints[0]} ${toX(points.length - 1)},100"/>`}
                    ${linePoints.map(line => `<polyline points="${line}"/>`).join('')}
                </svg>
                <div class="line-chart-months">
                    ${points.map(point => `<span class="line-chart-month" data-tooltip="${getTooltip(point)}">${point.values.map(value => `<span class="line-chart-point" style="top: ${toY(value)}%"></span>`).join('')}</span>`).join('')}
                </div>
            </div>
            <div class="line-chart-years">
                ${januaries.filter(point => point.year % yearStep === 0).map(point => `<span style="left: ${toX(point.index)}%">${point.year}</span>`).join('')}
            </div>
        </div>
    `;
}

function formatChartMonth(month) {
    const [year, monthNumber] = month.split('-').map(Number);
    return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/**
 * Render a chart's value in every year as columns. Each column prints its value,
 * so it needs no axis. The selected year's column stands out; choosing a
 * column selects its year, and choosing the selected one returns to All Time.
 */
function renderYearColumns(chart) {
    const columns = yearDataCache
        .filter(yearInfo => chart.startsAtFirstAcquisition || yearInfo.hasPlays)
        .map(({ year }) => {
            const value = chart.calculateValue(gameData.games, gameData.plays, year);
            return { year, value, text: value === null ? '–' : chart.formatValue(value) };
        })
        .reverse();
    const maxValue = Math.max(...columns.map(column => column.value ?? 0));
    const isDense = columns.length > 10;
    const hasLongValues = isDense && columns.some(column => column.text.length > 3);

    return `
        <div class="column-chart${isDense ? ' column-chart--dense' : ''}${hasLongValues ? ' column-chart--long-values' : ''}">
            ${columns.map(({ year, value, text }) => {
                const valueHtml = text.replace('<', '&lt;');
                return `
                    <button type="button" class="column-chart-column" data-year="${year}" aria-pressed="${year === currentYear}" aria-label="${year}: ${value === null ? 'none' : valueHtml}">
                        <span class="column-chart-track">
                            <span class="column-chart-value">${valueHtml}</span>
                            <span class="column-chart-bar" style="--bar-share: ${maxValue === 0 ? 0 : (value ?? 0) / maxValue}"></span>
                        </span>
                        <span class="column-chart-label"><span class="column-chart-century">${String(year).slice(0, 2)}</span>${String(year).slice(2)}</span>
                    </button>
                `;
            }).join('')}
        </div>
    `;
}

/**
 * Build the charts for a stat
 * @param {string} statType - Stat type
 * @returns {HTMLElement|null} Element to place above the details, or null if the stat has no charts
 */
function createStatCharts(statType) {
    const charts = statCharts[statType];
    if (!charts) return null;

    const element = document.createElement('div');
    element.className = 'stat-charts';
    element.innerHTML = charts.map(chart => {
        const color = chart.followsBaseMetric ? `--color-metric-${currentBaseMetric}` : chart.color ?? '--color-primary';
        const note = !currentYear && chart.startsAtFirstAcquisition
            ? '<p class="chart-note">Counts what you own today. Copies with no acquisition date count from the start.</p>'
            : '';
        return `
            <section class="chart" style="--chart-color: var(${color})">
                <h3 class="chart-title">${chart.getTitle()} ${currentYear ? 'by year' : 'over time'}</h3>
                ${currentYear ? renderYearColumns(chart) : renderRunningLine(chart)}
                ${note}
            </section>
        `;
    }).join('');

    element.addEventListener('click', (event) => {
        if (event.target.closest('.chart-legend-toggle')) {
            isTierAndHigherLineShown = !isTierAndHigherLineShown;
            const updatedCharts = createStatCharts(statType);
            element.replaceWith(updatedCharts);
            updatedCharts.querySelector('.chart-legend-toggle').focus();
            updateURL();
            return;
        }

        const column = event.target.closest('.column-chart-column');
        if (!column) return;

        const yearSelect = document.getElementById('year-select');
        yearSelect.value = Number(column.dataset.year) === currentYear ? 'all' : column.dataset.year;
        yearSelect.dispatchEvent(new Event('change'));
    });

    return element;
}

/**
 * Show the detail view that applies: on phones either the charts or the table,
 * flipped by the header button; on wider screens CSS always shows both.
 */
function updateDetailView() {
    const detailSection = document.getElementById('detail-section');
    const detailContent = document.getElementById('detail-content');
    const button = document.getElementById('chart-view-btn');
    const hasCharts = detailContent.querySelector('.stat-charts') !== null;
    const hasTable = detailContent.querySelector(':scope > :not(.stat-charts)') !== null;
    const isChartView = hasCharts && (isChartViewSelected || !hasTable);
    const label = isChartView ? 'Show table' : 'Show chart';

    detailSection.classList.toggle('detail-section--chart-view', isChartView);
    button.hidden = !hasCharts || !hasTable;
    button.innerHTML = isChartView ? TABLE_VIEW_ICON : CHART_VIEW_ICON;
    button.title = label;
    button.setAttribute('aria-label', label);
}

/**
 * Re-render detail content without animation (used for sorting)
 */
function rerenderDetailContent(statType) {
    const detailContent = document.getElementById('detail-content');
    const detailStatSummary = document.getElementById('detail-stat-summary');

    // Sorting doesn't change the charts, so keep them and the scroll position past them
    const charts = detailContent.querySelector('.stat-charts');
    const scrollTop = charts ? Math.min(detailContent.scrollTop, charts.offsetHeight) : 0;

    // Clear previous content
    detailContent.innerHTML = '';
    detailStatSummary.innerHTML = '';
    detailStatSummary.style.display = 'none';

    // Get handler for this stat type
    const handler = statDetailHandlers[statType];
    if (!handler) return;

    // Render content using handler
    handler.render(detailContent, statsCache, currentYear);
    if (charts) {
        detailContent.prepend(charts);
        detailContent.scrollTop = scrollTop;
    }

    // Call renderSummary if handler provides custom summary rendering
    if (handler.renderSummary) {
        handler.renderSummary(detailStatSummary, detailContent);
    }
}

/**
 * Show detail section for a specific stat - inline below the clicked widget
 */
function showDetailSection(statType) {
    const detailSection = document.getElementById('detail-section');
    const detailTitle = document.getElementById('detail-title');
    const detailContent = document.getElementById('detail-content');
    const detailStatSummary = document.getElementById('detail-stat-summary');
    const dashboardGrid = document.querySelector('.dashboard-grid');

    // Reset sort state when opening a different stat (unless loading from permalink)
    if (currentlyOpenStatType !== statType && !isLoadingFromPermalink) {
        currentSortCol = null;
        currentSortDir = null;
    }

    // Remove active class from all stat cards
    document.querySelectorAll('.widget.clickable').forEach(card => {
        card.classList.remove('active');
    });

    // Add active class to the clicked card
    const clickedCard = document.querySelector(`.widget[data-stat="${statType}"]`);
    if (clickedCard) {
        clickedCard.classList.add('active');
    }

    // Clear previous content
    detailContent.innerHTML = '';
    detailStatSummary.innerHTML = '';
    detailStatSummary.style.display = 'none';

    // Get handler for this stat type
    const handler = statDetailHandlers[statType];

    if (!handler) {
        console.error(`No handler found for stat type: ${statType}`);
        return;
    }

    // Set title using handler
    detailTitle.innerHTML = handler.getTitle(currentYear);

    // Render content using handler
    handler.render(detailContent, statsCache, currentYear);

    const charts = createStatCharts(statType);
    if (charts) {
        detailContent.prepend(charts);
    }
    updateDetailView();

    // Call renderSummary if handler provides custom summary rendering (e.g., year-review toggle)
    if (handler.renderSummary) {
        handler.renderSummary(detailStatSummary, detailContent);
    }

    // Move detail section into the grid, right after the clicked widget
    if (clickedCard && dashboardGrid) {
        clickedCard.after(detailSection);
    }

    // Show section
    detailSection.style.display = 'block';

    // Dynamically set detail content max-height based on available space
    const detailContentEl = document.getElementById('detail-content');
    if (clickedCard) {
        const header = document.querySelector('header');
        const detailHeader = detailSection.querySelector('.detail-header');
        const headerHeight = header?.offsetHeight || 0;
        const cardHeight = clickedCard.offsetHeight;
        const detailHeaderHeight = detailHeader?.offsetHeight || 0;
        const buffer = 24; // Small buffer for spacing
        const availableHeight = window.innerHeight - headerHeight - cardHeight - detailHeaderHeight - buffer;
        detailContentEl.style.maxHeight = `${Math.max(availableHeight, 200)}px`;
    }

    // Scroll the clicked card into view after the expand animation completes (250ms)
    setTimeout(() => {
        clickedCard?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 250);

    // Track currently open stat
    currentlyOpenStatType = statType;

    // Update URL when stat changes
    updateURL();
}

/**
 * Close detail section
 */
function closeDetailSection() {
    document.getElementById('detail-section').style.display = 'none';
    document.getElementById('detail-content').style.maxHeight = '';
    currentlyOpenStatType = null;

    // Clear sort state when closing detail section
    currentSortCol = null;
    currentSortDir = null;

    // Remove active class from all stat cards
    document.querySelectorAll('.widget.clickable').forEach(card => {
        card.classList.remove('active');
    });

    // Update URL when detail is closed
    updateURL();
}

/**
 * Show H-Index breakdown table
 * @param {HTMLElement} container - Container element
 * @param {string} metric - Metric type: 'hours', 'sessions', or 'plays'
 * @param {number} hIndex - H-index value
 */
function showHIndexBreakdown(container, metric, hIndex) {
    const statType = 'h-index';
    let breakdown, columnHeader, valueKey;

    if (metric === 'hours') {
        breakdown = getHourHIndexBreakdown(gameData.games, gameData.plays, currentYear);
        columnHeader = 'Hours';
        valueKey = 'hours';
    } else if (metric === 'sessions') {
        breakdown = getHIndexBreakdown(gameData.games, gameData.plays, currentYear, true);
        columnHeader = 'Days Played';
        valueKey = 'count';
    } else { // metric === 'plays'
        breakdown = getHIndexBreakdown(gameData.games, gameData.plays, currentYear, false);
        columnHeader = 'Play Count';
        valueKey = 'count';
    }

    const target = hIndex + 1;
    const unit = metric === Metric.HOURS ? 60 : 1;

    // Add rank and value properties for sorting, calculate contribution before sorting
    breakdown = breakdown.map((item, index) => {
        const rank = index + 1;
        const value = item[valueKey];
        const contributes = rank <= value && rank <= hIndex;
        const erp = rank <= target ? Math.max(0, (target - value) * unit) : null;
        return { ...item, rank, value, contributes, erp };
    });

    // Apply current sort
    breakdown = sortTableData(breakdown, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'rank', label: 'Rank' },
        { key: 'game', label: 'Game' },
        { key: 'value', label: columnHeader },
        { key: 'contributes', label: 'Contributes to H-Index?' },
        { key: 'erp', label: `${EXACTLY_RIGHT_LABELS[metric].abbreviation} to ${target}` },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.className = 'breakdown-table';
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${breakdown.map(item => {
                const displayValue = metric === 'hours' ? item.value.toFixed(1) : item.value;
                return `
                    <tr${item.contributes ? ' class="h-index-contributor"' : ''}>
                        <td>${item.rank}</td>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${displayValue}</td>
                        <td>${item.contributes ? '✓' : ''}</td>
                        <td>${item.erp === null ? '' : formatExactlyRightPlays(item.erp, metric)}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show People H-Index breakdown table
 * @param {HTMLElement} container - Container element
 * @param {number} hIndex - People H-Index value
 */
function showPeopleHIndexBreakdown(container, hIndex) {
    const statType = 'people-h-index';
    let breakdown = getPeopleHIndexBreakdown(
        gameData.games,
        gameData.plays,
        gameData.selfPlayerId,
        gameData.anonymousPlayerId,
        currentYear,
    );

    const target = hIndex + 1;

    // Add rank and contributes properties for sorting
    breakdown = breakdown.map((item, index) => {
        const rank = index + 1;
        const contributes = rank <= item.uniquePlayers && rank <= hIndex;
        const erp = rank <= target ? Math.max(0, target - item.uniquePlayers) : null;
        return { ...item, rank, contributes, erp };
    });

    // Apply current sort
    breakdown = sortTableData(breakdown, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'rank', label: 'Rank' },
        { key: 'game', label: 'Game' },
        { key: 'players', label: 'Unique Players' },
        { key: 'contributes', label: 'Contributes to H-Index?' },
        { key: 'erp', label: `ERP to ${target}` },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.className = 'breakdown-table';
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${breakdown.map(item => `
                <tr${item.contributes ? ' class="h-index-contributor"' : ''}>
                    <td>${item.rank}</td>
                    <td>${renderGameNameWithThumbnail(item.game)}</td>
                    <td>${item.uniquePlayers}</td>
                    <td>${item.contributes ? '✓' : ''}</td>
                    <td>${item.erp === null ? '' : item.erp}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show Staircase Level breakdown table
 * @param {HTMLElement} container - Container element
 * @param {string} metric - Metric type: 'hours', 'sessions', or 'plays'
 * @param {number} staircaseLevel - Staircase level value
 */
function showStaircaseLevelBreakdown(container, metric, staircaseLevel) {
    const statType = 'staircase-level';
    let breakdown, columnHeader, valueKey;

    if (metric === 'hours') {
        breakdown = getHourStaircaseLevelBreakdown(gameData.games, gameData.plays, currentYear);
        columnHeader = 'Hours';
        valueKey = 'hours';
    } else if (metric === 'sessions') {
        breakdown = getStaircaseLevelBreakdown(gameData.games, gameData.plays, currentYear, true);
        columnHeader = 'Days Played';
        valueKey = 'count';
    } else { // metric === 'plays'
        breakdown = getStaircaseLevelBreakdown(gameData.games, gameData.plays, currentYear, false);
        columnHeader = 'Play Count';
        valueKey = 'count';
    }

    const target = staircaseLevel + 1;
    const unit = metric === Metric.HOURS ? 60 : 1;

    // Add rank, value, threshold, and contributes properties for sorting
    breakdown = breakdown.map((item, index) => {
        const rank = index + 1;
        const value = item[valueKey];
        const threshold = rank <= staircaseLevel ? staircaseLevel - rank + 1 : 0;
        const contributes = rank <= staircaseLevel && value >= threshold;
        const erp = rank <= target ? Math.max(0, (target - rank + 1 - value) * unit) : null;
        return { ...item, rank, value, threshold, contributes, erp };
    });

    // Apply current sort
    breakdown = sortTableData(breakdown, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'rank', label: 'Rank' },
        { key: 'game', label: 'Game' },
        { key: 'value', label: columnHeader },
        { key: 'threshold', label: 'Threshold' },
        { key: 'contributes', label: 'Contributes?' },
        { key: 'erp', label: `${EXACTLY_RIGHT_LABELS[metric].abbreviation} to ${target}` },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.className = 'breakdown-table';
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${breakdown.map(item => {
                const displayValue = metric === 'hours' ? item.value.toFixed(1) : item.value;
                return `
                    <tr${item.contributes ? ' class="h-index-contributor"' : ''}>
                        <td>${item.rank}</td>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${displayValue}</td>
                        <td>${item.threshold || ''}</td>
                        <td>${item.contributes ? '✓' : ''}</td>
                        <td>${item.erp === null ? '' : formatExactlyRightPlays(item.erp, metric)}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show BGG entries table
 */
function showBGGEntries(container) {
    const statType = 'bgg-entries';

    // Build list of all owned copies (may include multiple copies of same game)
    const entries = [];

    gameData.games.forEach(game => {
        if (game.copies && game.copies.length > 0) {
            // Show each copy that matches the filter
            game.copies.forEach((copy) => {
                if (currentYear) {
                    if (copy.acquisitionDate && copy.acquisitionDate.startsWith(currentYear.toString())) {
                        entries.push({
                            gameId: game.id,
                            game,
                            copy,
                        });
                    }
                } else {
                    if (copy.status.owned === true) {
                        entries.push({
                            gameId: game.id,
                            game,
                            copy,
                        });
                    }
                }
            });
        }
    });

    // Count how many entries per game
    const entriesPerGame = new Map();
    entries.forEach(entry => {
        const count = entriesPerGame.get(entry.gameId) || 0;
        entriesPerGame.set(entry.gameId, count + 1);
    });

    // Track versionName usage per game to add disambiguators
    const versionNameCounts = new Map();
    entries.forEach(entry => {
        const gameId = entry.gameId;
        const versionName = entry.copy.versionName || 'no version set';
        const key = `${gameId}:${versionName}`;
        const count = versionNameCounts.get(key) || 0;
        versionNameCounts.set(key, count + 1);
    });

    // Track which version name occurrence we're on for each game
    const versionNameIndexes = new Map();

    // Pre-process entries to add sortable properties
    const processedEntries = entries.map(entry => {
        const game = entry.game;
        const copy = entry.copy;
        const gameId = entry.gameId;
        const hasMultipleCopies = entriesPerGame.get(gameId) > 1;

        let name = game.name;
        if (hasMultipleCopies) {
            const versionName = copy.versionName || 'no version set';
            const key = `${gameId}:${versionName}`;
            const versionCount = versionNameCounts.get(key);

            if (versionCount > 1) {
                const currentIndex = versionNameIndexes.get(key) || 1;
                versionNameIndexes.set(key, currentIndex + 1);
                name += ` (${versionName} - ${currentIndex})`;
            } else {
                name += ` (${versionName})`;
            }
        }

        const type = game.isBaseGame ? 'Base Game' :
                    game.isExpandalone ? 'Expandalone' :
                    game.isExpansion ? 'Expansion' : 'Unknown';
        const acquisitionDate = copy ? (copy.acquisitionDate || 'Unknown') : 'Unknown';

        return {
            ...entry,
            name,
            type,
            acquisitionDate,
            displayGame: { ...game, name },
        };
    });

    // Apply current sort
    const sortedEntries = sortTableData(processedEntries, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'name', label: 'Name' },
        { key: 'type', label: 'Type' },
        { key: 'date', label: 'Acquisition Date' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedEntries.map(entry => `
                <tr>
                    <td>${renderGameNameWithThumbnail(entry.displayGame)}</td>
                    <td>${entry.type}</td>
                    <td>${formatAcquisitionDateWithDelivery(entry.copy)}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show preordered copies table
 */
function showPreorders(container) {
    const statType = 'preorders';

    if (statsCache.preorderedCopies.length === 0) {
        container.innerHTML = '<p>No preorders awaiting delivery.</p>';
        return;
    }

    const sortedEntries = sortTableData(statsCache.preorderedCopies, statType, currentSortCol, currentSortDir);

    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'name', label: 'Name' },
        { key: 'acquired', label: 'Acquired' },
        { key: 'from', label: 'Acquired From' },
        { key: 'price', label: 'Price' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedEntries.map(({ game, copy }) => `
                <tr>
                    <td>${renderGameNameWithThumbnail(game)}</td>
                    <td>${copy.acquisitionDate || 'Unknown'}</td>
                    <td>${copy.acquiredFrom ? escapeHtml(copy.acquiredFrom) : 'Unknown'}</td>
                    <td>${copy.pricePaid !== null ? `$${copy.pricePaid.toFixed(2)}` : 'Unknown'}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show games owned table
 */
function showGamesOwned(container) {
    const games = gameData.games.filter(game => {
        if (!game.isBaseGame) return false;
        if (currentYear) {
            // Check if ANY copy was acquired in the target year
            return wasGameAcquiredInYear(game, currentYear);
        }
        // No year: only show currently owned games
        return isGameOwned(game);
    });

    createGameTable(container, 'total-games-owned', games, currentYear);
}

/**
 * Show expansions table
 */
function showExpansions(container) {
    const expansions = gameData.games.filter(game => {
        // Include both expansions and expandalones
        if (!game.isExpansion && !game.isExpandalone) return false;
        if (currentYear) {
            // Check if ANY copy was acquired in the target year
            return wasGameAcquiredInYear(game, currentYear);
        }
        // No year: only show currently owned expansions/expandalones
        return isGameOwned(game);
    });

    createGameTable(container, 'expansions', expansions, currentYear);
}

/**
 * Show unique games played table
 */
function showUniqueGamesPlayed(container) {
    const statType = 'unique-games-played';
    const metricColumns = {
        hours: { label: 'Total Hours', getTotal: item => item.totalMinutes / 60, format: total => total.toFixed(1) },
        sessions: { label: 'Total Sessions', getTotal: item => item.sessions, format: total => total },
        plays: { label: 'Total Plays', getTotal: item => item.plays, format: total => total },
    };
    const metricColumn = metricColumns[currentBaseMetric];

    const rows = sortTableData(
        getUniqueGamesPlayed(gameData.games, gameData.plays, currentYear)
            .map(item => ({ ...item, total: metricColumn.getTotal(item) })),
        statType,
        currentSortCol,
        currentSortDir,
    );

    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'name', label: 'Name' },
        { key: 'firstPlayed', label: 'First Played' },
        { key: 'lastPlayed', label: 'Last Played' },
        { key: 'total', label: metricColumn.label },
        { key: 'others', label: 'Others\' 👥' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${rows.map(item => `
                <tr>
                    <td>${renderGameNameWithThumbnail(item.game)}</td>
                    <td class="no-wrap">${item.firstPlayDate}</td>
                    <td class="no-wrap">${item.lastPlayDate}</td>
                    <td>${metricColumn.format(item.total)}</td>
                    <td>${item.isOthers ? '👥' : ''}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show plays by game table
 */
function showPlaysByGame(container) {
    const playCountsPerGame = new Map();
    const ownedGamesInYear = new Set();

    // Build first play dates map for new-to-me detection
    const firstPlayDates = new Map();
    gameData.plays.forEach(play => {
        if (!firstPlayDates.has(play.gameId)) {
            firstPlayDates.set(play.gameId, play.date);
        } else if (play.date < firstPlayDates.get(play.gameId)) {
            firstPlayDates.set(play.gameId, play.date);
        }
    });

    gameData.plays.forEach(play => {
        if (!isPlayInYear(play, currentYear)) return;
        const count = playCountsPerGame.get(play.gameId) || 0;
        playCountsPerGame.set(play.gameId, count + 1);

        // Track if this game was played with user's copy in the filtered year
        if (play.copyId !== null) {
            ownedGamesInYear.add(play.gameId);
        }
    });

    let gamesWithPlays = Array.from(playCountsPerGame.entries()).map(([gameId, count]) => {
        const game = gameData.games.find(g => g.id === gameId);
        const owned = ownedGamesInYear.has(gameId);
        const newToMe = currentYear && firstPlayDates.get(gameId)?.startsWith(currentYear.toString());
        return { game, plays: count, owned, newToMe };
    });

    // Apply current sort
    const statType = 'total-plays';
    gamesWithPlays = sortTableData(gamesWithPlays, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'plays', label: 'Plays' },
        { key: 'status', label: currentYear
            ? '<span style="font-size: 0.85em;">Others\' 👥<br>New to me ✨</span>'
            : 'Others\' 👥' },
    ], currentSortCol, currentSortDir);

    const statusIcons = (item) => {
        const icons = [];
        if (!item.owned) icons.push('👥');
        if (item.newToMe) icons.push('✨');
        return icons.join(' ');
    };

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${gamesWithPlays.map(item => `
                <tr>
                    <td>${item.game ? renderGameNameWithThumbnail(item.game) : 'Unknown Game'}</td>
                    <td>${item.plays}</td>
                    <td>${statusIcons(item)}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show milestone games table
 */
function showMilestoneGames(container, milestone, milestonesData) {
    // Map milestone enum to statType
    const milestoneToStatType = {
        [Milestone.FIVES]: 'fives',
        [Milestone.DIMES]: 'dimes',
        [Milestone.QUARTERS]: 'quarters',
        [Milestone.CENTURIES]: 'centuries',
    };
    const statType = milestoneToStatType[milestone];

    let games = milestonesData[milestone];

    // Apply current sort
    games = sortTableData(games, statType, currentSortCol, currentSortDir);

    // Determine column header based on current base metric
    const columnHeaders = {
        hours: 'Total Hours',
        sessions: 'Days Played',
        plays: 'Play Count',
    };
    const columnHeader = columnHeaders[currentBaseMetric] || 'Total Hours';

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'count', label: columnHeader },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${games.map(item => {
                // Format count based on metric
                let formattedCount;
                if (currentBaseMetric === 'hours') {
                    formattedCount = item.count.toFixed(1);
                } else {
                    formattedCount = Math.floor(item.count);
                }
                return `
                <tr>
                    <td>${renderGameNameWithThumbnail(item.game)}</td>
                    <td>${formattedCount}</td>
                </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show days played breakdown by game
 */
function showDaysPlayedBreakdown(container) {
    const statType = 'total-days-played';
    let breakdown = getDaysPlayedByGame(gameData.games, gameData.plays, currentYear);

    // Apply current sort
    breakdown = sortTableData(breakdown, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'days', label: 'Days Played' },
        { key: 'medavgplays', label: 'Median/Avg Plays Per Day' },
        { key: 'minmaxtime', label: 'Min/Max Time Per Day' },
        { key: 'medavgtime', label: 'Median/Avg Time Per Day' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${breakdown.map(item => {
                // Format minutes as hours per day values
                const formatMinutes = (minutes) => {
                    if (minutes === null) return '-';
                    const hrs = Math.floor(minutes / 60);
                    const mins = Math.round(minutes % 60);
                    if (hrs > 0) {
                        return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
                    }
                    return `${mins}m`;
                };

                // Format plays per day values
                const formatPlays = (plays) => {
                    if (plays === null) return '-';
                    return plays % 1 === 0 ? plays.toString() : plays.toFixed(1);
                };

                const minMaxHours = `${formatMinutes(item.minMinutes)}<br>${formatMinutes(item.maxMinutes)}`;
                const medianAvgHours = `${formatMinutes(item.medianMinutes)}<br>${formatMinutes(item.avgMinutes)}`;
                const medianAvgPlays = `${formatPlays(item.medianPlays)}<br>${formatPlays(item.avgPlays)}`;

                return `
                    <tr>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${item.uniqueDays}</td>
                        <td class="no-wrap">${medianAvgPlays}</td>
                        <td class="no-wrap">${minMaxHours}</td>
                        <td class="no-wrap">${medianAvgHours}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show play time breakdown by game
 */
function showPlayTimeBreakdown(container) {
    const statType = 'total-play-time';
    let breakdown = getPlayTimeByGame(gameData.games, gameData.plays, currentYear);

    // Apply current sort
    breakdown = sortTableData(breakdown, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'time', label: 'Time Played' },
        { key: 'minmax', label: 'Min/Max Play Time' },
        { key: 'medavg', label: 'Median/Avg Play Time' },
        { key: 'durations', label: 'Play Durations' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${breakdown.map(item => {
                const hours = item.totalHours.toFixed(1);
                let dataSource = '';
                if (item.actualCount > 0 && item.estimatedCount > 0) {
                    dataSource = `${item.actualCount}&nbsp;actual, ${item.estimatedCount}&nbsp;estimated`;
                } else if (item.actualCount > 0) {
                    dataSource = `${item.actualCount}&nbsp;actual`;
                } else if (item.estimatedCount > 0) {
                    dataSource = `${item.estimatedCount}&nbsp;estimated`;
                } else {
                    dataSource = 'No duration data';
                }

                // Format play time values
                const formatMinutes = (minutes) => {
                    if (minutes === null) return '-';
                    const hrs = Math.floor(minutes / 60);
                    const mins = Math.round(minutes % 60);
                    if (hrs > 0) {
                        return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
                    }
                    return `${mins}m`;
                };

                const minMax = `${formatMinutes(item.minMinutes)}<br>${formatMinutes(item.maxMinutes)}`;
                const medianAvg = `${formatMinutes(item.medianMinutes)}<br>${formatMinutes(item.avgMinutes)}`;

                return `
                    <tr>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${hours} hours</td>
                        <td class="no-wrap">${minMax}</td>
                        <td class="no-wrap">${medianAvg}</td>
                        <td>${dataSource}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show suggested games to play next
 */
function showSuggestedGames(container) {
    const suggestions = statsCache.suggestedGames;

    if (suggestions.length === 0) {
        container.innerHTML = '<p>No suggestions available. This could mean all your owned base games are well-played!</p>';
        return;
    }

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>
                <th>Game</th>
                <th>Recommendation Reason</th>
                <th>Details</th>
            </tr>
        </thead>
        <tbody>
            ${suggestions.map(suggestion => {
                const reasonsDisplay = suggestion.reasons.join('<br/>');
                const statsDisplay = suggestion.stats.join('<br/>');

                return `
                    <tr>
                        <td>${renderGameNameWithThumbnail(suggestion.game)}</td>
                        <td>${reasonsDisplay}</td>
                        <td>${statsDisplay}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show shelf gallery
 */
function showShelfGallery(container) {
    if (shelfPhotos.length === 0) {
        container.innerHTML = '<p>No photos available.</p>';
        return;
    }

    const fullPhotos = shelfPhotos.filter(p => p.type === 'full');
    const casePhotos = shelfPhotos.filter(p => p.type === 'case');

    // Render full-width photos
    if (fullPhotos.length > 0) {
        const fullDiv = document.createElement('div');
        fullDiv.className = 'shelf-gallery-full';
        fullDiv.innerHTML = fullPhotos.map((photo) => {
            const index = shelfPhotos.indexOf(photo);
            return `
                <div class="shelf-gallery-item shelf-gallery-item--full">
                    <img
                        src="${photo.src}"
                        alt="Shelf photo ${index + 1}"
                        class="shelf-gallery-image game-image-clickable"
                        data-full-image="${photo.src}"
                    />
                </div>
            `;
        }).join('');
        container.appendChild(fullDiv);
    }

    // Render case photos in grid
    if (casePhotos.length > 0) {
        const caseDiv = document.createElement('div');
        caseDiv.className = 'shelf-gallery-grid';
        caseDiv.innerHTML = casePhotos.map((photo) => {
            const index = shelfPhotos.indexOf(photo);
            return `
                <div class="shelf-gallery-item shelf-gallery-item--case">
                    <img
                        src="${photo.src}"
                        alt="Shelf photo ${index + 1}"
                        class="shelf-gallery-image game-image-clickable"
                        data-full-image="${photo.src}"
                    />
                </div>
            `;
        }).join('');
        container.appendChild(caseDiv);
    }
}

/**
 * Virtual shelf state
 */
let virtualShelfIncludeUnowned = false;

/**
 * Show virtual shelf - grid of game cover art
 */
function showVirtualShelf(container) {

    // Filter to base games
    let games = gameData.games.filter(game => game.isBaseGame);

    // Apply ownership filter
    if (virtualShelfIncludeUnowned) {
        // Include owned base games + unowned base games that have play data
        const playedGameIds = new Set(gameData.plays.map(p => p.gameId));
        games = games.filter(game => isGameOwned(game) || playedGameIds.has(game.id));
    } else {
        games = games.filter(game => isGameOwned(game));
    }

    // Build metric lookup for sorting (always all-time, not year-filtered)
    const hoursBreakdown = getPlayTimeByGame(gameData.games, gameData.plays, null);
    const sessionsBreakdown = getDaysPlayedByGame(gameData.games, gameData.plays, null);

    const metricMap = new Map();
    hoursBreakdown.forEach(entry => {
        metricMap.set(entry.game.id, {
            totalMinutes: entry.totalMinutes,
            playCount: entry.playCount,
            uniqueDays: 0,
        });
    });
    sessionsBreakdown.forEach(entry => {
        const existing = metricMap.get(entry.game.id);
        if (existing) {
            existing.uniqueDays = entry.uniqueDays;
        } else {
            metricMap.set(entry.game.id, {
                totalMinutes: 0,
                playCount: 0,
                uniqueDays: entry.uniqueDays,
            });
        }
    });

    const getMetric = (gameId) => metricMap.get(gameId) || { totalMinutes: 0, uniqueDays: 0, playCount: 0 };

    // Sort
    const sortCol = currentSortCol || 'favorite';
    const sortDir = currentSortDir || 'desc';
    const dirMul = sortDir === 'asc' ? 1 : -1;

    const metricTiebreak = (aId, bId) =>
        (getMetric(bId).totalMinutes - getMetric(aId).totalMinutes)
        || (getMetric(bId).uniqueDays - getMetric(aId).uniqueDays)
        || (getMetric(bId).playCount - getMetric(aId).playCount);

    const getFavoriteScore = (gameId) => statsCache.favoriteScores.get(gameId) ?? 0;
    const compareFavorites = createFavoriteComparator(statsCache.favoriteScores, gameData.plays);

    games.sort((a, b) => {
        let primary;
        switch (sortCol) {
            case 'favorite':
                return dirMul * (getFavoriteScore(a.id) - getFavoriteScore(b.id)) || compareFavorites(a, b);
            case 'rating': {
                const rA = a.rating ?? -1;
                const rB = b.rating ?? -1;
                primary = dirMul * (rA - rB);
                return primary || metricTiebreak(a.id, b.id);
            }
            case 'hours':
                primary = dirMul * (getMetric(a.id).totalMinutes - getMetric(b.id).totalMinutes);
                return primary
                    || (getMetric(b.id).uniqueDays - getMetric(a.id).uniqueDays)
                    || (getMetric(b.id).playCount - getMetric(a.id).playCount);
            case 'sessions':
                primary = dirMul * (getMetric(a.id).uniqueDays - getMetric(b.id).uniqueDays);
                return primary
                    || (getMetric(b.id).totalMinutes - getMetric(a.id).totalMinutes)
                    || (getMetric(b.id).playCount - getMetric(a.id).playCount);
            case 'plays':
                primary = dirMul * (getMetric(a.id).playCount - getMetric(b.id).playCount);
                return primary
                    || (getMetric(b.id).totalMinutes - getMetric(a.id).totalMinutes)
                    || (getMetric(b.id).uniqueDays - getMetric(a.id).uniqueDays);
            case 'name':
            default:
                return dirMul * a.name.localeCompare(b.name);
        }
    });

    const renderValueLabel = (value, text) =>
        value ? `<span class="virtual-shelf-value">${text}</span>` : '';

    const renderSortValueOverlay = (game) => {
        switch (sortCol) {
            case 'favorite':
                return statsCache.favoriteScores.has(game.id)
                    ? renderValueLabel(true, getFavoriteScore(game.id).toFixed(1))
                    : '';
            case 'rating':
                return game.rating == null ? '' : renderRatingHexagon(game.rating, 'virtual-shelf-rating');
            case 'hours': {
                const { totalMinutes } = getMetric(game.id);
                return renderValueLabel(totalMinutes, formatDurationHM(totalMinutes));
            }
            case 'sessions': {
                const { uniqueDays } = getMetric(game.id);
                return renderValueLabel(uniqueDays, uniqueDays);
            }
            case 'plays': {
                const { playCount } = getMetric(game.id);
                return renderValueLabel(playCount, playCount);
            }
            case 'name':
            default:
                return '';
        }
    };

    // Render grid
    const grid = document.createElement('div');
    grid.className = 'virtual-shelf-grid';

    grid.innerHTML = games.map(game => {
        const imageUrl = game.coverUrl || game.thumbnailUrl;
        const initials = getGameInitials(game.name);
        const imageHtml = imageUrl
            ? `<img
                    src="${imageUrl}"
                    alt="${game.name} cover"
                    title="${game.name}"
                    class="game-thumbnail"
                    loading="lazy"
                    onerror="this.style.display='none'; this.nextElementSibling.classList.remove('game-thumbnail-placeholder-hidden');"
                />
                <div class="game-thumbnail-placeholder game-thumbnail-placeholder-hidden" title="${game.name}">
                    ${initials}
                </div>`
            : `<div class="game-thumbnail-placeholder" title="${game.name}">${initials}</div>`;
        return `
            <div class="virtual-shelf-item" data-game-id="${game.id}">
                <div class="virtual-shelf-cover">
                    ${imageHtml}
                    ${renderSortValueOverlay(game)}
                </div>
                <div class="virtual-shelf-label">${game.name}</div>
            </div>
        `;
    }).join('');

    container.appendChild(grid);

    // Update title with game count
    document.getElementById('detail-title').innerHTML = `Virtual Shelf (${games.length} game${games.length !== 1 ? 's' : ''})`;

    // Click handler for game detail modal
    grid.addEventListener('click', (e) => {
        const item = e.target.closest('.virtual-shelf-item');
        if (item) {
            openGameDetailModal(parseInt(item.dataset.gameId));
        }
    });
}

/**
 * Render virtual shelf sort controls and toggle
 */
function renderVirtualShelfControls(summaryElement, detailContent) {
    const baseGames = gameData.games.filter(game => game.isBaseGame);
    const playedGameIds = new Set(gameData.plays.map(p => p.gameId));
    const unownedPlayedCount = baseGames.filter(game => !isGameOwned(game) && playedGameIds.has(game.id)).length;

    const currentSort = currentSortCol || 'favorite';
    const currentDir = currentSortDir || 'desc';

    const sortOptions = [
        { key: 'name', label: 'Name', defaultDir: 'asc' },
        { key: 'favorite', label: 'Favorite', defaultDir: 'desc' },
        { key: 'rating', label: 'Rating', defaultDir: 'desc' },
        { key: 'hours', label: 'Hours', defaultDir: 'desc' },
        { key: 'sessions', label: 'Sessions', defaultDir: 'desc' },
        { key: 'plays', label: 'Plays', defaultDir: 'desc' },
    ];

    const buttonsHtml = sortOptions.map(opt => {
        const isActive = currentSort === opt.key;
        const arrow = isActive ? (currentDir === 'asc' ? ' ↑' : ' ↓') : '';
        return `<button class="virtual-shelf-sort-btn${isActive ? ' active' : ''}" data-sort-key="${opt.key}" data-default-dir="${opt.defaultDir}" data-label="${opt.label}">${opt.label}${arrow}</button>`;
    }).join('');

    const checkedAttr = virtualShelfIncludeUnowned ? ' checked' : '';

    summaryElement.innerHTML = `
        <div class="virtual-shelf-controls">
            <div class="virtual-shelf-sort-group">
                <span class="virtual-shelf-sort-label">Sort:</span>
                ${buttonsHtml}
            </div>
            <div class="virtual-shelf-toggle-group">
                <label class="toggle-switch">
                    <input type="checkbox" id="virtual-shelf-include-unowned"${checkedAttr}>
                    <span class="toggle-slider"></span>
                </label>
                <span class="toggle-label">Also show ${unownedPlayedCount} more unowned played game${unownedPlayedCount !== 1 ? 's' : ''}</span>
            </div>
        </div>
    `;
    summaryElement.style.display = 'block';

    // Sort button handlers
    const sortButtons = summaryElement.querySelectorAll('.virtual-shelf-sort-btn');
    sortButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const key = btn.dataset.sortKey;
            const defaultDir = btn.dataset.defaultDir;
            if (currentSortCol === key) {
                currentSortDir = currentSortDir === 'asc' ? 'desc' : 'asc';
            } else {
                currentSortCol = key;
                currentSortDir = defaultDir;
            }
            // Update active button and arrow indicator
            sortButtons.forEach(b => {
                const isActive = b.dataset.sortKey === currentSortCol;
                b.classList.toggle('active', isActive);
                const arrow = currentSortDir === 'asc' ? ' ↑' : ' ↓';
                b.textContent = isActive ? `${b.dataset.label}${arrow}` : b.dataset.label;
            });
            updateURL();
            // Re-render only the grid content, not the summary
            const detailContent = document.getElementById('detail-content');
            detailContent.innerHTML = '';
            showVirtualShelf(detailContent);
        });
    });

    // Toggle handler
    const toggle = summaryElement.querySelector('#virtual-shelf-include-unowned');
    toggle.addEventListener('change', () => {
        virtualShelfIncludeUnowned = toggle.checked;
        // Re-render only the grid content, not the summary (preserves toggle transition)
        const detailContent = document.getElementById('detail-content');
        detailContent.innerHTML = '';
        showVirtualShelf(detailContent);
    });
}

/**
 * Show total cost breakdown
 */
function showTotalCostBreakdown(container) {
    const statType = 'total-cost';
    const { games, gamesWithoutPrice } = statsCache.totalCostData;

    if (games.length === 0) {
        container.innerHTML = '<p>No owned games found.</p>';
        return;
    }

    // Apply current sort
    const sortedGames = sortTableData(games, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'price', label: 'Price Paid' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => {
                const priceDisplay = item.totalPricePaid !== null
                    ? `$${item.totalPricePaid.toFixed(2)}`
                    : 'unknown';
                return `
                    <tr>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${priceDisplay}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);

    if (gamesWithoutPrice > 0) {
        const note = document.createElement('p');
        note.className = 'detail-note';
        note.textContent = `Note: ${gamesWithoutPrice} game${gamesWithoutPrice === 1 ? '' : 's'} with unknown price not included in total.`;
        container.appendChild(note);
    }
}

/**
 * Show value club breakdown for any tier
 */
function showValueClubBreakdown(container, clubData, clubLabel) {
    const statType = 'value-clubs';
    const { games } = clubData;

    if (games.length === 0) {
        container.innerHTML = `<p>No games in the ${clubLabel} club yet. Keep playing to get your cost per game down!</p>`;
        return;
    }

    const metricLabel = currentBaseMetric === 'hours' ? 'Hours'
        : currentBaseMetric === 'sessions' ? 'Sessions' : 'Plays';
    const metricLabelSingular = currentBaseMetric === 'hours' ? 'Hour'
        : currentBaseMetric === 'sessions' ? 'Session' : 'Play';

    // Apply current sort
    const sortedGames = sortTableData(games, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'value', label: metricLabel },
        { key: 'costper', label: `Cost/${metricLabelSingular}` },
        { key: 'price', label: 'Price Paid' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => {
                const metricDisplay = currentBaseMetric === 'hours'
                    ? item.metricValue.toFixed(1)
                    : Math.floor(item.metricValue);
                return `
                    <tr>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${metricDisplay}</td>
                        <td>$${item.costPerMetric.toFixed(2)}</td>
                        <td>$${item.pricePaid.toFixed(2)}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show cost per metric breakdown
 */
function showCostPerMetricBreakdown(container) {
    const statType = 'cost-per-metric';
    const { games } = statsCache.costPerMetricData;

    if (games.length === 0) {
        container.innerHTML = '<p>No owned games with price data found.</p>';
        return;
    }

    const metricLabel = currentBaseMetric === 'hours' ? 'Hours'
        : currentBaseMetric === 'sessions' ? 'Sessions' : 'Plays';
    const metricLabelSingular = currentBaseMetric === 'hours' ? 'Hour'
        : currentBaseMetric === 'sessions' ? 'Session' : 'Play';
    const metricLabelLower = metricLabelSingular.toLowerCase();

    // Explanation section
    const explanationDiv = document.createElement('div');
    explanationDiv.className = 'detail-explanation';
    explanationDiv.innerHTML = `
        <p><strong>Game Average:</strong> Average of each game's cost-per-${metricLabelLower}. Every game weighted equally.</p>
        <p><strong>Overall Rate:</strong> Total cost ÷ total ${metricLabel.toLowerCase()}. High-activity games weighted more heavily.</p>
    `;
    container.appendChild(explanationDiv);

    // Apply current sort
    const sortedGames = sortTableData(games, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'value', label: metricLabel },
        { key: 'costper', label: `Cost/${metricLabelSingular}` },
        { key: 'price', label: 'Price Paid' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => {
                const metricDisplay = currentBaseMetric === 'hours'
                    ? item.metricValue.toFixed(1)
                    : Math.floor(item.metricValue);
                return `
                    <tr>
                        <td>${renderGameNameWithThumbnail(item.game)}</td>
                        <td>${metricDisplay}</td>
                        <td>$${item.costPerMetric.toFixed(2)}</td>
                        <td>$${item.pricePaid.toFixed(2)}</td>
                    </tr>
                `;
            }).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show shelf of shame breakdown
 */
function showShelfOfShameBreakdown(container) {
    const statType = 'shelf-of-shame';
    const { games, totalCost, count } = statsCache.shelfOfShameData;

    if (games.length === 0) {
        container.innerHTML = '<p>Yay! No unplayed games with known prices. The shelf of shame is empty!</p>';
        return;
    }

    // Explanation note
    const explanationDiv = document.createElement('div');
    explanationDiv.className = 'detail-explanation';
    explanationDiv.innerHTML = `
        <p><strong>Note:</strong> These are owned base games that have never been played since logging began.
        Some may have been played before logging began, so the actual "shelf of shame" could be smaller.</p>
    `;
    container.appendChild(explanationDiv);

    // Apply current sort
    const sortedGames = sortTableData(games, statType, currentSortCol, currentSortDir);

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'price', label: 'Price Paid' },
    ], currentSortCol, currentSortDir);

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => `
                <tr>
                    <td>${renderGameNameWithThumbnail(item.game)}</td>
                    <td>$${item.pricePaid.toFixed(2)}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);

    const summaryNote = document.createElement('p');
    summaryNote.className = 'detail-note';
    summaryNote.innerHTML = `<strong>${count} game${count === 1 ? '' : 's'}</strong> totaling <strong>< $${totalCost.toFixed(2)}</strong> waiting to be played.`;
    container.appendChild(summaryNote);
}

/**
 * Show players breakdown
 */
function showPlayersBreakdown(container) {
    const statType = 'players';
    const playerStats = statsCache.playerStats;

    if (playerStats.playerDetails.length === 0) {
        container.innerHTML = '<p>No players found for this period.</p>';
        return;
    }

    // Apply current sort (uses currentBaseMetric as default sort column)
    const sortedPlayers = sortTableData(
        playerStats.playerDetails,
        statType,
        currentSortCol,
        currentSortDir,
        currentBaseMetric,
    );

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'player', label: 'Player' },
        { key: 'hours', label: 'Hours' },
        { key: 'sessions', label: 'Sessions' },
        { key: 'plays', label: 'Plays' },
    ], currentSortCol || currentBaseMetric, currentSortDir || 'desc');

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedPlayers.map(player => `
                <tr>
                    <td>${player.name}</td>
                    <td>${(player.minutes / 60).toFixed(1)} (${player.minutesPercent.toFixed(1)}%)</td>
                    <td>${player.sessions} (${player.sessionsPercent.toFixed(1)}%)</td>
                    <td>${player.plays} (${player.playsPercent.toFixed(1)}%)</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show solo games breakdown
 */
function showSoloBreakdown(container) {
    const statType = 'solo';
    const soloGameStats = statsCache.soloGameStats;

    if (soloGameStats.gameDetails.length === 0) {
        container.innerHTML = '<p>No solo plays found for this period.</p>';
        return;
    }

    // Apply current sort (uses currentBaseMetric as default sort column)
    const sortedGames = sortTableData(
        soloGameStats.gameDetails,
        statType,
        currentSortCol,
        currentSortDir,
        currentBaseMetric,
    );

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'hours', label: 'Hours' },
        { key: 'sessions', label: 'Sessions' },
        { key: 'plays', label: 'Plays' },
    ], currentSortCol || currentBaseMetric, currentSortDir || 'desc');

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => `
                <tr>
                    <td>${renderGameNameWithThumbnail(item.game)}</td>
                    <td>${(item.minutes / 60).toFixed(1)}</td>
                    <td>${item.sessions}</td>
                    <td>${item.plays}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show locations breakdown
 */
function showLocationsBreakdown(container) {
    const statType = 'locations';
    const locationStats = statsCache.locationStats;

    if (locationStats.locationDetails.length === 0) {
        container.innerHTML = '<p>No locations found for this period.</p>';
        return;
    }

    // Apply current sort (uses currentBaseMetric as default sort column)
    const sortedLocations = sortTableData(
        locationStats.locationDetails,
        statType,
        currentSortCol,
        currentSortDir,
        currentBaseMetric,
    );

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'location', label: 'Location' },
        { key: 'hours', label: 'Hours' },
        { key: 'sessions', label: 'Sessions' },
        { key: 'plays', label: 'Plays' },
    ], currentSortCol || currentBaseMetric, currentSortDir || 'desc');

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedLocations.map(loc => `
                <tr>
                    <td>${loc.name}</td>
                    <td>${(loc.minutes / 60).toFixed(1)} (${loc.minutesPercent.toFixed(1)}%)</td>
                    <td>${loc.sessions} (${loc.sessionsPercent.toFixed(1)}%)</td>
                    <td>${loc.plays} (${loc.playsPercent.toFixed(1)}%)</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Display metadata per achievement type: icon, color chip class, and a text
 * renderer for the achievement description. Add an entry here for each new
 * AchievementType so it renders in the running list.
 */
// Order matches the corresponding stat cards on the main dashboard, so the filter
// pills read in the same order as the page.
const ACHIEVEMENT_TYPE_META = {
    [AchievementType.H_INDEX]: {
        label: 'H-Index',
        icon: '📈',
        chipClass: 'achievement-chip--h-index',
        renderText: (row, gameHtml) => {
            return `Raised your <span class="metric-name ${row.metric}">${row.metric}</span> h-index to ${row.threshold} while playing ${gameHtml}`;
        },
    },
    [AchievementType.PEOPLE_H_INDEX]: {
        label: 'People H-Index',
        icon: '🧑‍🤝‍🧑',
        chipClass: 'achievement-chip--people-h-index',
        renderText: (row, gameHtml) => {
            return `Raised your people h-index to ${row.threshold} while playing ${gameHtml}`;
        },
    },
    [AchievementType.STAIRCASE]: {
        label: 'Staircase Level',
        icon: '🪜',
        chipClass: 'achievement-chip--staircase',
        renderText: (row, gameHtml) => {
            return `Raised your <span class="metric-name ${row.metric}">${row.metric}</span> staircase level to ${row.threshold} while playing ${gameHtml}`;
        },
    },
    [AchievementType.LOGGING]: {
        label: 'Logging Total',
        icon: '🧮',
        chipClass: 'achievement-chip--logging',
        renderText: (row, gameHtml) => {
            return `Reached ${row.threshold.toLocaleString()} total <span class="metric-name ${row.metric}">${row.metric}</span> logged while playing ${gameHtml}`;
        },
    },
    [AchievementType.UNIQUE_GAMES]: {
        label: 'Unique Games',
        icon: '🎲',
        chipClass: 'achievement-chip--unique-games',
        renderText: (row, gameHtml) => {
            return `Reached ${row.threshold} unique games played while playing ${gameHtml}`;
        },
    },
    [AchievementType.FAVORITE]: {
        label: 'Favorites',
        icon: '❤️',
        chipClass: 'achievement-chip--favorite',
        renderText: (row, gameHtml) => {
            if (row.threshold === 1) {
                return `${gameHtml} became your #1 favorite${row.isReturn ? ' again' : ''}`;
            }
            return `${gameHtml} ${row.isReturn ? 'returned to' : 'entered'} your top ${row.threshold} favorites`;
        },
    },
    [AchievementType.STREAK]: {
        label: 'Streaks',
        icon: '🔥',
        chipClass: 'achievement-chip--streak',
        renderText: (row) => {
            return `New longest play streak: ${row.threshold} days in a row (${formatDateWithYear(row.streakStart)} – ${formatDateWithYear(row.streakEnd)})`;
        },
    },
    [AchievementType.LONGEST_RUN]: {
        label: 'Longest Run',
        icon: '⏱️',
        chipClass: 'achievement-chip--longest-run',
        renderText: (row, gameHtml) => {
            const plays = row.playCount > 1 ? ` over ${row.playCount} plays` : '';
            return `${gameHtml} set your longest run — ${formatDurationHM(row.threshold)}${plays}`;
        },
    },
    [AchievementType.LONGEST_SESSION]: {
        label: 'Longest Session',
        icon: '⏳',
        chipClass: 'achievement-chip--longest-session',
        renderText: (row) => {
            return `New longest session: ${formatDurationHM(row.threshold)} of play in a day`;
        },
    },
    [AchievementType.MILESTONE]: {
        label: 'Milestone',
        icon: '🏅',
        chipClass: 'achievement-chip--milestone',
        renderText: (row, gameHtml) => {
            const milestoneName = Milestone.getLabel(row.threshold).toLowerCase();
            return `${gameHtml} reached a ${milestoneName} — ${row.threshold} <span class="metric-name ${row.metric}">${row.metric}</span>`;
        },
    },
    [AchievementType.BUDDY]: {
        label: 'Buddies',
        icon: '🤗',
        chipClass: 'achievement-chip--buddy',
        renderText: (row, gameHtml, playerName) => {
            return `Reached ${row.threshold.toLocaleString()} <span class="metric-name ${row.metric}">${row.metric}</span> played with <strong>${escapeHtml(playerName)}</strong> while playing ${gameHtml}`;
        },
    },
    [AchievementType.SOLO]: {
        label: 'Solo',
        icon: '🧍',
        chipClass: 'achievement-chip--solo',
        renderText: (row, gameHtml) => {
            return `Reached ${row.threshold.toLocaleString()} solo <span class="metric-name ${row.metric}">${row.metric}</span> while playing ${gameHtml}`;
        },
    },
    [AchievementType.VALUE_CLUB]: {
        label: 'Value Club',
        icon: '🏷️',
        chipClass: 'achievement-chip--value-club',
        renderText: (row, gameHtml) => {
            const unit = { hours: 'hour', sessions: 'session', plays: 'play' }[row.metric];
            return `${gameHtml} joined the ${formatCostLabel(row.threshold)} per <span class="metric-name ${row.metric}">${unit}</span> club`;
        },
    },
};

/**
 * Apply the current achievement filters (single selected type + the metric toggle):
 * show/hide rows within the given Achievements detail root. `selectedAchievementType`
 * of null ("All") shows every type.
 */
function applyAchievementFilters(root) {
    const baseMetrics = Object.values(Metric);
    root.querySelectorAll('tr[data-achievement-type]').forEach(row => {
        const typeHidden = selectedAchievementType !== null && row.dataset.achievementType !== selectedAchievementType;
        // Rows with no base metric (e.g. people h-index) always pass the metric filter
        const metricHidden = !showAllAchievementMetrics
            && baseMetrics.includes(row.dataset.metric)
            && row.dataset.metric !== currentBaseMetric;
        row.style.display = (typeHidden || metricHidden) ? 'none' : '';
    });
}

/**
 * Show the all-time Achievements running list (most recent first), with a type
 * dropdown and a "show all base metrics" toggle above the table.
 */
function showAchievementsDetail(container, statsCache) {
    const achievements = statsCache.achievements;

    if (!achievements || achievements.length === 0) {
        container.innerHTML = '<p>No achievements earned yet.</p>';
        return;
    }

    const gameById = new Map(gameData.games.map(g => [g.id, g]));
    const playerNameById = new Map(gameData.players.map(p => [p.playerId, p.name]));

    // Filter options for every achievement type (plus "All"), in meta declaration order
    const filterOptions = [
        `<option value=""${selectedAchievementType === null ? ' selected' : ''}>🏆 All</option>`,
        ...Object.keys(ACHIEVEMENT_TYPE_META).map(type => {
            const meta = ACHIEVEMENT_TYPE_META[type];
            const selected = selectedAchievementType === type ? ' selected' : '';
            return `<option value="${type}"${selected}>${meta.icon} ${meta.label}</option>`;
        }),
    ].join('');

    const rows = achievements.map(achievement => {
        const meta = ACHIEVEMENT_TYPE_META[achievement.type];
        const game = gameById.get(achievement.gameId);
        const gameHtml = game ? renderGameNameWithThumbnail(game) : '';
        const playerName = playerNameById.get(achievement.playerId);
        return `
            <tr data-achievement-type="${achievement.type}" data-metric="${achievement.metric || ''}">
                <td class="achievement-type-col">
                    <span class="achievement-chip ${meta.chipClass}" title="${meta.label}">
                        <span class="achievement-chip__icon">${meta.icon}</span>
                    </span>
                </td>
                <td><div class="achievement-desc">${meta.renderText(achievement, gameHtml, playerName)}</div></td>
                <td>${formatDateWithWeekdayAndYear(achievement.timestamp)}</td>
            </tr>
        `;
    }).join('');

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
        <div class="achievements-controls">
            <div class="achievements-toggle">
                <label class="toggle-switch">
                    <input type="checkbox" id="achievements-show-all-metrics" ${showAllAchievementMetrics ? 'checked' : ''}>
                    <span class="toggle-slider"></span>
                </label>
                <span class="toggle-label">Show all base metrics</span>
            </div>
            <select id="achievements-type-filter" class="achievements-filter-select">
                ${filterOptions}
            </select>
        </div>
        <table class="breakdown-table achievements-table">
            <thead>
                <tr>
                    <th class="achievement-type-col"></th>
                    <th>Achievement</th>
                    <th>Date</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
    `;

    wrapper.querySelector('#achievements-type-filter').addEventListener('change', (e) => {
        selectedAchievementType = e.target.value || null;
        applyAchievementFilters(wrapper);
        updateURL();
    });

    wrapper.querySelector('#achievements-show-all-metrics').addEventListener('change', (e) => {
        showAllAchievementMetrics = e.target.checked;
        applyAchievementFilters(wrapper);
        updateURL();
    });

    applyAchievementFilters(wrapper);
    container.appendChild(wrapper);
}

// ---- Recent achievement toasts (hidden feature) ----

const ACKED_ACHIEVEMENTS_KEY = 'ackedAchievements';
const RECENT_ACHIEVEMENT_DAYS = 30;

function achievementAckKey(achievement) {
    return `${achievement.type}|${achievement.metric}|${achievement.threshold}|${achievement.timestamp}`;
}

function getAckedAchievements() {
    const raw = localStorage.getItem(ACKED_ACHIEVEMENTS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
}

function ackAchievement(key) {
    const acked = getAckedAchievements();
    acked.add(key);
    localStorage.setItem(ACKED_ACHIEVEMENTS_KEY, JSON.stringify([...acked]));
}

/**
 * Format a date/timestamp relative to today: "Today", "Yesterday", or "N days ago".
 */
function formatRelativeDate(dateString) {
    const [year, month, day] = dateString.slice(0, 10).split('-').map(Number);
    const then = new Date(year, month - 1, day);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((today - then) / (1000 * 60 * 60 * 24));
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return `${days} days ago`;
}

/**
 * Recent achievements (within the last RECENT_ACHIEVEMENT_DAYS) not yet acknowledged,
 * oldest first.
 */
function getRecentUnackedAchievements() {
    const achievements = statsCache.achievements || [];
    const acked = getAckedAchievements();

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - RECENT_ACHIEVEMENT_DAYS);
    const cutoffStr = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;

    return achievements
        .filter(a => a.timestamp.slice(0, 10) >= cutoffStr && !acked.has(achievementAckKey(a)))
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/**
 * On load (hidden feature only), walk recent unacked achievements one at a time,
 * oldest first. "Yea!" acknowledges the current one (persisted) and advances;
 * dismissing (Later / backdrop / Esc) closes the walkthrough without acking, so
 * unacked ones reappear next load.
 */
function maybeShowRecentAchievementToasts() {
    if (!isHiddenEnabled()) return;

    const queue = getRecentUnackedAchievements();
    if (queue.length === 0) return;

    const gameById = new Map(gameData.games.map(g => [g.id, g]));
    const playerNameById = new Map(gameData.players.map(p => [p.playerId, p.name]));
    let index = 0;

    const overlay = document.createElement('div');
    overlay.className = 'achievement-toast-overlay';
    const card = document.createElement('div');
    card.className = 'achievement-toast';
    overlay.appendChild(card);

    const close = () => {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
    };
    const onKey = (e) => {
        if (e.key === 'Escape') close();
    };

    const renderCurrent = () => {
        const achievement = queue[index];
        const meta = ACHIEVEMENT_TYPE_META[achievement.type];
        const game = gameById.get(achievement.gameId);
        const cover = game ? `<span class="achievement-toast-cover">${renderGameThumbnailOnly(game)}</span>` : '';
        const gameHtml = game ? `<strong>${game.name}</strong>` : '';
        const progress = queue.length > 1 ? `<span>${index + 1} of ${queue.length}</span>` : '';
        card.innerHTML = `
            <div class="achievement-toast-header">
                ${cover}
                <div class="achievement-toast-sentence">${meta.renderText(achievement, gameHtml, playerNameById.get(achievement.playerId))}</div>
            </div>
            <div class="achievement-toast-actions">
                <div class="achievement-toast-info">
                    <span class="achievement-chip ${meta.chipClass}"><span class="achievement-chip__icon">${meta.icon}</span></span>
                    <div class="achievement-toast-meta"><span>${formatRelativeDate(achievement.timestamp)}</span>${progress}</div>
                </div>
                <div class="achievement-toast-buttons">
                    <button type="button" class="achievement-toast-later">Later</button>
                    <button type="button" class="achievement-toast-yea">Yay! 🎉</button>
                </div>
            </div>
        `;
        // Advance to the next achievement, or close when the queue is exhausted
        const advance = () => {
            index++;
            if (index >= queue.length) {
                close();
            } else {
                renderCurrent();
            }
        };
        card.querySelector('.achievement-toast-yea').addEventListener('click', () => {
            ackAchievement(achievementAckKey(queue[index]));
            advance();
        });
        // "Later" skips just this one (no ack), so it shows again next load
        card.querySelector('.achievement-toast-later').addEventListener('click', advance);
    };

    // Clicks inside the card must not dismiss the walkthrough or open the game modal
    card.addEventListener('click', (e) => e.stopPropagation());
    // A click on the backdrop dismisses without acking
    overlay.addEventListener('click', close);
    document.addEventListener('keydown', onKey);

    renderCurrent();
    document.body.appendChild(overlay);
}

const TOP_TEN_LIST_SIZE = 10;
const TOP_TEN_SHOW_FEWER_LABEL = 'Show top 10 only';

function formatTopTenMetricValue(value) {
    const label = value === 1
        ? { hours: 'hour', sessions: 'session', plays: 'play' }[currentBaseMetric]
        : currentBaseMetric;
    const formatted = currentBaseMetric === Metric.HOURS ? value.toFixed(1) : value;
    return `${formatted} ${label}`;
}

/**
 * Build the pill that selects one Top 10. The pill carries only the tag's
 * value — the pane title already says "Top 10's" and the section heading names
 * the namespace, so anything more repeats itself once per tag.
 */
function renderTopTenPill(list) {
    const isSelected = list.tag === selectedTopTenTag;

    // data-value feeds the width the stylesheet reserves for the bold selected
    // state; the text sits tight against the tags so no stray space widens it
    return `
        <button type="button" class="top-tens-pill${isSelected ? ' top-tens-pill--selected' : ''}" data-tag="${escapeHtml(list.tag)}" data-value="${escapeHtml(list.value)}" aria-pressed="${isSelected}">${escapeHtml(list.value)}</button>
    `;
}

/**
 * Build the one dropdown that replaces every namespace's pills on narrow
 * screens, where 41 pills wrap into a cloud that fills the pane before any game
 * shows. Each namespace becomes an option group, so its heading rides along and
 * the sections themselves drop out at that width.
 */
function renderTopTenSelect(sections) {
    // A disabled option is skipped when the browser picks a default, so the
    // placeholder only rests in the closed control if it says it is selected
    const placeholderSelected = findTopTenList(sections, selectedTopTenTag) === null ? ' selected' : '';

    const groups = sections.map(section => {
        const options = section.lists.map(list =>
            `<option value="${escapeHtml(list.tag)}"${list.tag === selectedTopTenTag ? ' selected' : ''}>${escapeHtml(list.value)}</option>`
        ).join('');

        return `<optgroup label="${escapeHtml(section.heading)}">${options}</optgroup>`;
    }).join('');

    return `
        <select class="top-tens-select" aria-label="Top 10 list">
            <option value="" disabled hidden${placeholderSelected}>Pick a list</option>
            ${groups}
        </select>
    `;
}

/**
 * Build the ranked list for the selected tag. Games past the tenth are
 * rendered but hidden until "Show all" is clicked.
 */
function renderTopTenPanel(list) {
    if (list === null) {
        return '<p class="top-tens-empty">Pick a list to see its top games.</p>';
    }

    const gameCount = list.games.length;
    const hasOverflow = gameCount > TOP_TEN_LIST_SIZE;
    const showingAll = hasOverflow && showAllTopTenGames;

    const items = list.games.map((item, index) => {
        const rank = index + 1;
        const overflowClass = rank > TOP_TEN_LIST_SIZE ? ' top-tens-game-item--overflow' : '';
        return `
            <div class="top-tens-game-item${overflowClass}">
                <span class="top-tens-game-rank">${rank}</span>
                <span class="top-tens-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                <span class="top-tens-game-rating">${renderRatingHexagon(item.rating)}</span>
                <span class="top-tens-game-value">
                    ${item.favoriteScore === null ? '' : `<span class="top-tens-game-score">${item.favoriteScore.toFixed(1)} score</span>`}
                    <span>${formatTopTenMetricValue(item.metricValue)}</span>
                </span>
            </div>
        `;
    }).join('');

    const showAllButton = hasOverflow
        ? `<button type="button" class="top-tens-show-all">${showingAll ? TOP_TEN_SHOW_FEWER_LABEL : `Show all ${gameCount}`}</button>`
        : '';

    const { prefix, tag, suffix } = list.title;
    const titleHtml = `${escapeHtml(prefix)}<span class="top-tens-tag">${escapeHtml(tag)}</span>${escapeHtml(suffix)}`;

    return `
        <div class="top-tens-panel-header">
            <h3 class="top-tens-panel-title">${titleHtml}</h3>
            <span class="top-tens-panel-count">${gameCount} game${gameCount === 1 ? '' : 's'}</span>
        </div>
        <div class="top-tens-list${showingAll ? ' top-tens-list--full' : ''}">
            ${items}
            ${showAllButton}
        </div>
    `;
}

/**
 * Find a tag's list across all namespace sections. A permalink can name a tag
 * that is no longer in the data, which reads as nothing selected.
 */
function findTopTenList(sections, tag) {
    for (const section of sections) {
        const list = section.lists.find(item => item.tag === tag);
        if (list) {
            return list;
        }
    }

    return null;
}

/**
 * Repaint which pill is selected and the panel beneath the pills. The panel
 * holds the same spot whatever is selected, so the pills never move.
 */
function renderTopTenSelection(detailDiv, sections) {
    detailDiv.querySelectorAll('.top-tens-pill').forEach(pill => {
        const isSelected = pill.dataset.tag === selectedTopTenTag;
        pill.classList.toggle('top-tens-pill--selected', isSelected);
        pill.setAttribute('aria-pressed', isSelected);
    });

    const select = detailDiv.querySelector('.top-tens-select');
    select.value = findTopTenList(sections, selectedTopTenTag) ? selectedTopTenTag : '';

    detailDiv.querySelector('.top-tens-panel').innerHTML =
        renderTopTenPanel(findTopTenList(sections, selectedTopTenTag));
}

/**
 * Bring the panel into view when the pills have pushed it past the bottom of
 * the pane. A narrow pane wraps the pills into enough rows to fill it on their
 * own, leaving the selected list off screen. Aligns the panel header to the top
 * of the pane; a pane short enough to show everything clamps this to no scroll.
 */
function scrollTopTenPanelIntoView(detailDiv) {
    const pane = document.getElementById('detail-content');
    const paneRect = pane.getBoundingClientRect();
    const headerRect = detailDiv.querySelector('.top-tens-panel-header').getBoundingClientRect();

    if (headerRect.top >= paneRect.top && headerRect.bottom <= paneRect.bottom) {
        return;
    }

    pane.scrollTo({ top: pane.scrollTop + (headerRect.top - paneRect.top), behavior: 'smooth' });
}

/**
 * Select a tag. A fresh selection always starts at ten games, so `topTen` and
 * `topTenShowAll` together name exactly what is on screen.
 */
function selectTopTenTag(detailDiv, sections, tag) {
    selectedTopTenTag = tag;
    showAllTopTenGames = false;

    renderTopTenSelection(detailDiv, sections);

    // A year whose played games are all unrated has no all games list to go back to
    if (findTopTenList(sections, selectedTopTenTag)) {
        scrollTopTenPanelIntoView(detailDiv);
    }

    updateURL();
}

/**
 * Show the Top 10's detail: one wrapping row of tag pills per namespace — a
 * dropdown instead on narrow screens — above a panel holding the selected
 * list's ranked games.
 */
function showTopTensDetail(container, statsCache) {
    const sections = statsCache.topTenSections;

    if (sections.length === 0) {
        container.innerHTML = '<p>No games to rank.</p>';
        return;
    }

    const detailDiv = document.createElement('div');
    detailDiv.className = 'top-tens-detail';
    detailDiv.innerHTML = `
        ${renderTopTenSelect(sections)}
        ${sections.map(section => `
            <div class="top-tens-section">
                <h3 class="top-tens-section-heading">${escapeHtml(section.heading)}</h3>
                <div class="top-tens-pills">${section.lists.map(renderTopTenPill).join('')}</div>
            </div>
        `).join('')}
        <div class="top-tens-panel">${renderTopTenPanel(findTopTenList(sections, selectedTopTenTag))}</div>
    `;

    detailDiv.addEventListener('change', (event) => {
        if (event.target.closest('.top-tens-select')) {
            selectTopTenTag(detailDiv, sections, event.target.value);
        }
    });

    // Delegated because the panel's contents are replaced on every selection
    detailDiv.addEventListener('click', (event) => {
        const pill = event.target.closest('.top-tens-pill');
        if (pill) {
            // Clicking the selected pill goes back to all games
            selectTopTenTag(detailDiv, sections, pill.dataset.tag === selectedTopTenTag ? ALL_GAMES_TAG : pill.dataset.tag);
            return;
        }

        if (event.target.closest('.top-tens-show-all')) {
            showAllTopTenGames = !showAllTopTenGames;
            renderTopTenSelection(detailDiv, sections);
            updateURL();
        }
    });

    container.appendChild(detailDiv);

    // Deferred because the pane only becomes scrollable once showDetailSection
    // sets its max-height, which happens after this render returns.
    if (isLoadingFromPermalink && findTopTenList(sections, selectedTopTenTag)) {
        requestAnimationFrame(() => scrollTopTenPanelIntoView(detailDiv));
    }
}

/**
 * Show collection rating breakdown by game
 */
function showCollectionRatingBreakdown(container) {
    const statType = 'collection-rating';
    const data = statsCache.collectionRatingData;

    // Filter to only include rated games
    const ratedGames = data.gameRatings.filter(
        item => item.rating !== null && item.rating !== undefined
    );

    if (ratedGames.length === 0) {
        container.innerHTML = currentYear
            ? `<p>No games acquired and rated in ${currentYear}.</p>`
            : '<p>No rated games in collection.</p>';
        return;
    }

    // Apply current sort
    const sortedGames = sortTableData(
        ratedGames,
        statType,
        currentSortCol,
        currentSortDir,
    );

    // Format acquisition date for display
    const formatAcquisitionDate = (date) => {
        if (!date) return '--';
        return date.substring(0, 4); // Just show year
    };

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'rating', label: 'Rating' },
        { key: 'acquired', label: 'Acquired' },
    ], currentSortCol || 'rating', currentSortDir || 'desc');

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => `
                <tr>
                    <td>${item.game ? renderGameNameWithThumbnail(item.game) : 'Unknown Game'}</td>
                    <td>${renderRatingHexagon(item.rating)}</td>
                    <td>${formatAcquisitionDate(item.acquisitionDate)}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show rating breakdown by game
 */
function showPlayedRatingBreakdown(container) {
    const statType = 'played-rating';
    const ratingData = statsCache.playedRatingData;

    // Filter to only include rated games
    const ratedGames = ratingData.gameRatings.filter(
        item => item.rating !== null && item.rating !== undefined
    );

    if (ratedGames.length === 0) {
        container.innerHTML = '<p>No rated games played in this period.</p>';
        return;
    }

    // Raw metric weight for a game, in the current base metric's units
    const getMetricWeight = (item) => {
        switch (currentBaseMetric) {
            case Metric.SESSIONS:
                return item.playData.uniqueDates;
            case Metric.PLAYS:
                return item.playData.playCount;
            case Metric.HOURS:
            default:
                return item.playData.totalMinutes;
        }
    };

    // Each rated game's share of the weighted rating drives the weighted average,
    // so surface it as a sortable "% of metric" column. Shares are relative to
    // the rated games shown, so they sum to 100%.
    const totalWeight = ratedGames.reduce((sum, item) => sum + getMetricWeight(item), 0);
    const weightedGames = ratedGames.map(item => ({
        ...item,
        weightShare: totalWeight > 0 ? getMetricWeight(item) / totalWeight : 0,
    }));

    // Apply current sort
    const sortedGames = sortTableData(
        weightedGames,
        statType,
        currentSortCol,
        currentSortDir,
        currentBaseMetric,
    );

    // Determine metric column header and value formatter
    const metricHeaders = {
        hours: 'Hours',
        sessions: 'Sessions',
        plays: 'Plays',
    };
    const metricHeader = metricHeaders[currentBaseMetric] || 'Hours';
    const shareHeaders = {
        hours: '% of Hours',
        sessions: '% of Sessions',
        plays: '% of Plays',
    };
    const shareHeader = shareHeaders[currentBaseMetric] || '% of Hours';

    const getMetricValue = (item) => {
        switch (currentBaseMetric) {
            case Metric.SESSIONS:
                return item.playData.uniqueDates;
            case Metric.PLAYS:
                return item.playData.playCount;
            case Metric.HOURS:
            default:
                return (item.playData.totalMinutes / 60).toFixed(1);
        }
    };

    // Generate sortable headers
    const headerHtml = createSortableHeaderHtml(statType, [
        { key: 'game', label: 'Game' },
        { key: 'rating', label: 'Rating' },
        { key: currentBaseMetric, label: metricHeader },
        { key: 'weight', label: shareHeader },
        { key: 'status', label: 'Others\' 👥' },
    ], currentSortCol || 'rating', currentSortDir || 'desc');

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${sortedGames.map(item => `
                <tr>
                    <td>${item.game ? renderGameNameWithThumbnail(item.game) : 'Unknown Game'}</td>
                    <td>${renderRatingHexagon(item.rating)}</td>
                    <td>${getMetricValue(item)}</td>
                    <td>${(item.weightShare * 100).toFixed(1)}%</td>
                    <td>${item.playData.owned ? '' : '👥'}</td>
                </tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Show Gaming Year in Review detail
 */
function showYearReviewDetail(container, statsCache) {
    if (!statsCache.yearReview) {
        container.innerHTML = '<p>No year-in-review data available.</p>';
        return;
    }

    const formatIncrease = (increase, previous, current) => {
        const sign = increase > 0 ? '+' : '';
        return `${sign}${increase} (from ${previous} to ${current})`;
    };

    // Get new h-index games for each metric
    const newHoursGames = getNewHIndexGames(gameData.games, gameData.plays, currentYear, 'hours');
    const newSessionsGames = getNewHIndexGames(gameData.games, gameData.plays, currentYear, 'sessions');
    const newPlaysGames = getNewHIndexGames(gameData.games, gameData.plays, currentYear, 'plays');
    const newPeopleGames = getNewPeopleHIndexGames(gameData.games, gameData.plays, gameData.selfPlayerId, gameData.anonymousPlayerId, currentYear);
    const newHoursStaircaseGames = getNewStaircaseLevelGames(gameData.games, gameData.plays, currentYear, 'hours');
    const newSessionsStaircaseGames = getNewStaircaseLevelGames(gameData.games, gameData.plays, currentYear, 'sessions');
    const newPlaysStaircaseGames = getNewStaircaseLevelGames(gameData.games, gameData.plays, currentYear, 'plays');

    // Helper function to format natural language lists ("A, B, and C")
    const formatNaturalList = (items) => {
        if (items.length === 0) return '';
        if (items.length === 1) return items[0];
        if (items.length === 2) return `${items[0]} and ${items[1]}`;
        return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
    };

    // Build Summary section bullet points
    const summaryBullets = [];

    // Unique games played summary
    const gamesPlayedData = statsCache.gamesPlayedData;
    if (gamesPlayedData && gamesPlayedData.total > 0) {
        let uniqueGamesBullet = `Played ${gamesPlayedData.total} unique game${gamesPlayedData.total === 1 ? '' : 's'}`;
        if (gamesPlayedData.newToMe > 0) {
            uniqueGamesBullet += `, ${gamesPlayedData.newToMe} of which ${gamesPlayedData.newToMe === 1 ? 'was' : 'were'} new to me`;
        }
        summaryBullets.push(uniqueGamesBullet);
    }

    // Time & Activity summary
    const timeAndActivityData = statsCache.yearReview.timeAndActivity;
    const allLocationsData = statsCache.yearReview.allLocations;
    if (timeAndActivityData && timeAndActivityData.totalDays > 0) {
        let activityBullet = `Played ${timeAndActivityData.totalDays} days totaling ${formatApproximateHours(timeAndActivityData.totalMinutes)} hours`;
        if (timeAndActivityData.longestStreak > 1) {
            activityBullet += ` with a ${timeAndActivityData.longestStreak}-day streak`;
        }
        summaryBullets.push(activityBullet);
    }

    // Players summary (count + top by hours)
    const topPlayerHours = statsCache.yearReview.topPlayerByHours;
    const playerCount = statsCache.playerStats?.uniquePlayerCount || 0;
    if (playerCount > 0) {
        let playerBullet = `Played with more than ${playerCount} ${playerCount === 1 ? 'person' : 'people'}`;
        if (topPlayerHours) {
            playerBullet += ` with the top being ${topPlayerHours.name} (${formatApproximateHours(topPlayerHours.value)} <span class="metric-name hours">hours</span>)`;
        }
        summaryBullets.push(playerBullet);
    }

    // Locations summary (count + top outside home by hours)
    const topLocationHours = statsCache.yearReview.topLocationByHours;
    if (allLocationsData && allLocationsData.length > 0) {
        let locationBullet = `Played at ${allLocationsData.length} location${allLocationsData.length === 1 ? '' : 's'}`;
        if (topLocationHours) {
            locationBullet += ` with the top outside home being ${topLocationHours.name} (${formatApproximateHours(topLocationHours.value)} <span class="metric-name hours">hours</span>)`;
        }
        summaryBullets.push(locationBullet);
    }

    // Biggest hit among new games (by sessions and hours)
    const topNewBySessions = statsCache.yearReview.topNewToMeGamesBySessions?.[0];
    const topNewByHours = statsCache.yearReview.topNewToMeGamesByHours?.[0];
    if (topNewBySessions) {
        let hoursGame = topNewByHours;
        // If same game tops both metrics, use second by hours
        if (hoursGame && topNewByHours.game.id === topNewBySessions.game.id) {
            const secondByHours = statsCache.yearReview.topNewToMeGamesByHours?.[1];
            hoursGame = secondByHours || null;
        }
        if (hoursGame) {
            summaryBullets.push(`Biggest hits among new games were ${renderGameNameWithTinyThumbnail(topNewBySessions.game)} (${topNewBySessions.sessions} <span class="metric-name sessions">sessions</span>) and ${renderGameNameWithTinyThumbnail(hoursGame.game)} (${formatApproximateHours(hoursGame.hours)} <span class="metric-name hours">hours</span>)`);
        } else {
            summaryBullets.push(`Biggest hit among new games was ${renderGameNameWithTinyThumbnail(topNewBySessions.game)} (${topNewBySessions.sessions} <span class="metric-name sessions">sessions</span>)`);
        }
    }

    // Returning favorites (by sessions and hours)
    const topReturningBySessions = statsCache.yearReview.topReturningGamesBySessions?.[0];
    const topReturningByHours = statsCache.yearReview.topReturningGamesByHours?.[0];
    if (topReturningBySessions) {
        let hoursGame = topReturningByHours;
        // If same game tops both metrics, use second by hours
        if (hoursGame && topReturningByHours.game.id === topReturningBySessions.game.id) {
            const secondByHours = statsCache.yearReview.topReturningGamesByHours?.[1];
            hoursGame = secondByHours || null;
        }
        if (hoursGame) {
            summaryBullets.push(`Returning favorites were ${renderGameNameWithTinyThumbnail(topReturningBySessions.game)} (${topReturningBySessions.sessions} <span class="metric-name sessions">sessions</span>) and ${renderGameNameWithTinyThumbnail(hoursGame.game)} (${formatApproximateHours(hoursGame.hours)} <span class="metric-name hours">hours</span>)`);
        } else {
            summaryBullets.push(`Returning favorite was ${renderGameNameWithTinyThumbnail(topReturningBySessions.game)} (${topReturningBySessions.sessions} <span class="metric-name sessions">sessions</span>)`);
        }
    }

    // Most consistent game (played in most months)
    const mostConsistentGame = statsCache.yearReview.mostConsistentGame;
    if (mostConsistentGame && mostConsistentGame.monthCount > 1) {
        summaryBullets.push(`Most consistent game was ${renderGameNameWithTinyThumbnail(mostConsistentGame.game)} (played in ${mostConsistentGame.monthCount} months)`);
    }

    const { favorites, dropped, hasPreviousYear } = statsCache.yearReview.favoriteChanges;
    if (favorites.length > 0) {
        let favoriteBullet = `#1 favorite was ${renderGameNameWithTinyThumbnail(favorites[0].game)}`;
        const joined = favorites.filter(item => item.previousRank === null || item.previousRank > 10);
        if (hasPreviousYear && joined.length > 0) {
            const joinedText = joined.length > 3
                ? `${joined.length} games`
                : formatNaturalList(joined.map(item => renderGameNameWithTinyThumbnail(item.game)));
            favoriteBullet += `, with ${joinedText} joining the top 10`;
        }
        summaryBullets.push(favoriteBullet);
    }

    // Longest single play summary
    const longestPlay = statsCache.yearReview.longestSinglePlays[0];
    if (longestPlay) {
        summaryBullets.push(`Longest single play was ${formatApproximateHours(longestPlay.durationMin)} hours of ${renderGameNameWithTinyThumbnail(longestPlay.game)}`);
    }

    // Solo stats summary (show hours or sessions, whichever is greater)
    const soloStatsData = statsCache.yearReview.soloStats;
    const topSoloGame = statsCache.yearReview.topSoloGameByHours;
    if (soloStatsData) {
        const soloHoursExact = soloStatsData.totalSoloMinutes / 60;
        const soloSessions = soloStatsData.totalSoloSessions;
        if (soloHoursExact > 0 || soloSessions > 0) {
            let soloBullet;
            if (soloHoursExact >= soloSessions) {
                soloBullet = `Logged ${formatApproximateHours(soloStatsData.totalSoloMinutes)} solo <span class="metric-name hours">hours</span>`;
            } else {
                soloBullet = `Logged ${soloSessions} solo <span class="metric-name sessions">sessions</span>`;
            }
            if (topSoloGame) {
                soloBullet += ` with the top solo game being ${renderGameNameWithTinyThumbnail(topSoloGame.game)}`;
            }
            summaryBullets.push(soloBullet);
        }
    }

    // H-Index Growth summary
    const hIndexParts = [];
    if (statsCache.yearReview.hoursHIndexIncrease > 0) {
        hIndexParts.push(`<span class="metric-name hours">hours</span> h-index by ${statsCache.yearReview.hoursHIndexIncrease} (to ${statsCache.yearReview.hoursHIndexCurrent})`);
    }
    if (statsCache.yearReview.sessionsHIndexIncrease > 0) {
        hIndexParts.push(`<span class="metric-name sessions">sessions</span> h-index by ${statsCache.yearReview.sessionsHIndexIncrease} (to ${statsCache.yearReview.sessionsHIndexCurrent})`);
    }
    if (statsCache.yearReview.playsHIndexIncrease > 0) {
        hIndexParts.push(`<span class="metric-name plays">plays</span> h-index by ${statsCache.yearReview.playsHIndexIncrease} (to ${statsCache.yearReview.playsHIndexCurrent})`);
    }
    if (hIndexParts.length > 0) {
        summaryBullets.push(`Increased ${formatNaturalList(hIndexParts)}`);
    }

    // Staircase Level Growth summary
    const staircaseParts = [];
    if (statsCache.yearReview.hoursStaircaseLevelIncrease > 0) {
        staircaseParts.push(`<span class="metric-name hours">hours</span> staircase level by ${statsCache.yearReview.hoursStaircaseLevelIncrease} (to ${statsCache.yearReview.hoursStaircaseLevelCurrent})`);
    }
    if (statsCache.yearReview.sessionsStaircaseLevelIncrease > 0) {
        staircaseParts.push(`<span class="metric-name sessions">sessions</span> staircase level by ${statsCache.yearReview.sessionsStaircaseLevelIncrease} (to ${statsCache.yearReview.sessionsStaircaseLevelCurrent})`);
    }
    if (statsCache.yearReview.playsStaircaseLevelIncrease > 0) {
        staircaseParts.push(`<span class="metric-name plays">plays</span> staircase level by ${statsCache.yearReview.playsStaircaseLevelIncrease} (to ${statsCache.yearReview.playsStaircaseLevelCurrent})`);
    }
    if (staircaseParts.length > 0) {
        summaryBullets.push(`Increased ${formatNaturalList(staircaseParts)}`);
    }

    // Logging Totals summary (highest threshold per metric)
    const loggingTotalsData = statsCache.yearReview.loggingTotals;
    if (loggingTotalsData && loggingTotalsData.length > 0) {
        // Find highest threshold for each metric
        const highestByMetric = {};
        loggingTotalsData.forEach(a => {
            if (!highestByMetric[a.metric] || a.threshold > highestByMetric[a.metric]) {
                highestByMetric[a.metric] = a.threshold;
            }
        });
        const achievementParts = [];
        if (highestByMetric.hours) {
            achievementParts.push(`${highestByMetric.hours.toLocaleString()}th <span class="metric-name hours">hour</span>`);
        }
        if (highestByMetric.sessions) {
            achievementParts.push(`${highestByMetric.sessions.toLocaleString()}th <span class="metric-name sessions">session</span>`);
        }
        if (highestByMetric.plays) {
            achievementParts.push(`${highestByMetric.plays.toLocaleString()}th <span class="metric-name plays">play</span>`);
        }
        if (achievementParts.length > 0) {
            summaryBullets.push(`Logged ${formatNaturalList(achievementParts)}`);
        }
    }

    // Milestones summary (highest milestone type with increase > 0 per metric)
    const milestoneTypes = ['centuries', 'quarters', 'dimes', 'fives']; // highest to lowest
    const findHighestMilestone = (metric) => {
        for (const type of milestoneTypes) {
            const increaseKey = `${type}${metric.charAt(0).toUpperCase() + metric.slice(1)}Increase`;
            const currentKey = `${type}${metric.charAt(0).toUpperCase() + metric.slice(1)}Current`;
            if (statsCache.yearReview[increaseKey] > 0) {
                return { type, increase: statsCache.yearReview[increaseKey], current: statsCache.yearReview[currentKey] };
            }
        }
        return null;
    };
    const hoursMilestone = findHighestMilestone('hours');
    const sessionsMilestone = findHighestMilestone('sessions');
    const playsMilestone = findHighestMilestone('plays');
    const milestoneParts = [];
    if (hoursMilestone) {
        milestoneParts.push(`<span class="metric-name hours">hour</span> ${hoursMilestone.type} by ${hoursMilestone.increase} (to ${hoursMilestone.current})`);
    }
    if (sessionsMilestone) {
        milestoneParts.push(`<span class="metric-name sessions">session</span> ${sessionsMilestone.type} by ${sessionsMilestone.increase} (to ${sessionsMilestone.current})`);
    }
    if (playsMilestone) {
        milestoneParts.push(`<span class="metric-name plays">play</span> ${playsMilestone.type} by ${playsMilestone.increase} (to ${playsMilestone.current})`);
    }
    if (milestoneParts.length > 0) {
        summaryBullets.push(`Increased ${formatNaturalList(milestoneParts)}`);
    }

    // Shelf of Shame summary
    const shameChanges = statsCache.yearReview.shelfOfShameChanges;
    if (shameChanges) {
        const added = shameChanges.newShameGames.length;
        const removed = shameChanges.exitedShameGames.length;

        let shameBullet;
        if (removed > 0 && added > 0) {
            shameBullet = `Cleared ${removed} game${removed !== 1 ? 's' : ''} from the shelf of shame but added ${added} more`;
        } else if (removed > 0) {
            shameBullet = `Cleared ${removed} game${removed !== 1 ? 's' : ''} from the shelf of shame!`;
        } else if (added > 0) {
            shameBullet = `Added ${added} game${added !== 1 ? 's' : ''} to the shelf of shame`;
        }

        if (shameBullet) {
            summaryBullets.push(shameBullet);
        }
    }

    // Build Summary HTML
    const summaryHtml = summaryBullets.length > 0
        ? `<div class="year-review-summary year-review-subsection">
            <h3 class="year-review-subsection-heading">Summary</h3>
            <ul>
                ${summaryBullets.map(bullet => `<li>${bullet}</li>`).join('')}
            </ul>
        </div>`
        : '';

    const detailDiv = document.createElement('div');
    detailDiv.className = 'year-review-detail';
    detailDiv.innerHTML = `
        ${summaryHtml}
        <div class="year-review-subsection">
            <h3 class="year-review-subsection-heading">Index Growth</h3>
            <table class="year-review-table">
                <tbody>
                    <tr class="year-review-row year-review-row-clickable" data-metric="hours">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time <span class="metric-name hours">hours</span> h-index:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.hoursHIndexIncrease,
                            statsCache.yearReview.hoursHIndexPrevious,
                            statsCache.yearReview.hoursHIndexCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" data-metric="hours" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newHoursGames.length > 0
                                    ? newHoursGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value.toFixed(1)} hours (${item.thisYearValue.toFixed(1)} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to h-index</div>'
                                }
                            </div>
                        </td>
                    </tr>
                    <tr class="year-review-row year-review-row-clickable" data-metric="sessions">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time <span class="metric-name sessions">sessions</span> h-index:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.sessionsHIndexIncrease,
                            statsCache.yearReview.sessionsHIndexPrevious,
                            statsCache.yearReview.sessionsHIndexCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" data-metric="sessions" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newSessionsGames.length > 0
                                    ? newSessionsGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value} days (${item.thisYearValue} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to h-index</div>'
                                }
                            </div>
                        </td>
                    </tr>
                    <tr class="year-review-row year-review-row-clickable" data-metric="plays">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time <span class="metric-name plays">plays</span> h-index:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.playsHIndexIncrease,
                            statsCache.yearReview.playsHIndexPrevious,
                            statsCache.yearReview.playsHIndexCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" data-metric="plays" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newPlaysGames.length > 0
                                    ? newPlaysGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value} plays (${item.thisYearValue} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to h-index</div>'
                                }
                            </div>
                        </td>
                    </tr>
                    <tr class="year-review-row year-review-row-clickable">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time people h-index:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.peopleHIndexIncrease,
                            statsCache.yearReview.peopleHIndexPrevious,
                            statsCache.yearReview.peopleHIndexCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newPeopleGames.length > 0
                                    ? newPeopleGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value} players (${item.thisYearValue} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to h-index</div>'
                                }
                            </div>
                        </td>
                    </tr>
                    <tr class="year-review-row year-review-row-clickable" data-metric="hours">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time <span class="metric-name hours">hours</span> staircase level:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.hoursStaircaseLevelIncrease,
                            statsCache.yearReview.hoursStaircaseLevelPrevious,
                            statsCache.yearReview.hoursStaircaseLevelCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" data-metric="hours" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newHoursStaircaseGames.length > 0
                                    ? newHoursStaircaseGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value.toFixed(1)} hours (${item.thisYearValue.toFixed(1)} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to staircase level</div>'
                                }
                            </div>
                        </td>
                    </tr>
                    <tr class="year-review-row year-review-row-clickable" data-metric="sessions">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time <span class="metric-name sessions">sessions</span> staircase level:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.sessionsStaircaseLevelIncrease,
                            statsCache.yearReview.sessionsStaircaseLevelPrevious,
                            statsCache.yearReview.sessionsStaircaseLevelCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" data-metric="sessions" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newSessionsStaircaseGames.length > 0
                                    ? newSessionsStaircaseGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value} days (${item.thisYearValue} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to staircase level</div>'
                                }
                            </div>
                        </td>
                    </tr>
                    <tr class="year-review-row year-review-row-clickable" data-metric="plays">
                        <td class="year-review-label-detail">
                            <span class="year-review-expand-icon">▶</span>
                            Increase in all-time <span class="metric-name plays">plays</span> staircase level:
                        </td>
                        <td class="year-review-value-detail">${formatIncrease(
                            statsCache.yearReview.playsStaircaseLevelIncrease,
                            statsCache.yearReview.playsStaircaseLevelPrevious,
                            statsCache.yearReview.playsStaircaseLevelCurrent
                        )}</td>
                    </tr>
                    <tr class="year-review-expanded-content" data-metric="plays" style="display: none;">
                        <td colspan="2">
                            <div class="year-review-games-list">
                                ${newPlaysStaircaseGames.length > 0
                                    ? newPlaysStaircaseGames.map(item => `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${item.value} plays (${item.thisYearValue} this year)</span>
                                        </div>
                                    `).join('')
                                    : '<div class="year-review-no-games">No new games added to staircase level</div>'
                                }
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    `;

    // Add Game Highlights subsection
    const topHours = statsCache.yearReview.topGamesByHours;
    const topSessions = statsCache.yearReview.topGamesBySessions;
    const topPlays = statsCache.yearReview.topGamesByPlays;
    const longestSinglePlays = statsCache.yearReview.longestSinglePlays;
    const topSharedGames = statsCache.yearReview.topGamesByUniquePlayers;
    const topTraveledGames = statsCache.yearReview.topGamesByUniqueLocations;

    if (topHours.length > 0 || topSessions.length > 0 || topPlays.length > 0 || longestSinglePlays.length > 0 || topSharedGames.length > 0 || topTraveledGames.length > 0) {
        const formatHoursValue = (minutes) => {
            const hours = minutes / 60;
            return `${hours.toFixed(1)} hours this year`;
        };

        const formatSessionsValue = (days) => {
            return `${days} ${days === 1 ? 'day' : 'days'} this year`;
        };

        const formatPlaysValue = (plays) => {
            return `${plays} ${plays === 1 ? 'play' : 'plays'} this year`;
        };

        const renderTopGamesRow = (metric, topGames, formatValue) => {
            if (topGames.length === 0) return '';

            const thumbnails = topGames.map(item => renderGameThumbnailOnly(item.game)).join('');
            const rankLabels = ['1st', '2nd', '3rd'];

            return `
                <tr class="year-review-row year-review-row-clickable" data-detail="top-${metric}" data-metric="${metric}">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Top ${topGames.length} games played by <span class="metric-name ${metric}">${metric}</span>:
                    </td>
                    <td class="year-review-value-detail">
                        <span class="top-games-thumbnails">${thumbnails}</span>
                    </td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="top-${metric}" data-metric="${metric}" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${topGames.map((item, index) => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-rank">${rankLabels[index]}</span>
                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                    <span class="year-review-game-value">${formatValue(item.value)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `;
        };

        const renderLongestPlaysRow = () => {
            if (longestSinglePlays.length === 0) return '';

            const thumbnails = longestSinglePlays.map(item => renderGameThumbnailOnly(item.game)).join('');
            const rankLabels = ['1st', '2nd', '3rd'];

            return `
                <tr class="year-review-row year-review-row-clickable" data-detail="longest-plays">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Top ${longestSinglePlays.length} longest single plays:
                    </td>
                    <td class="year-review-value-detail">
                        <span class="top-games-thumbnails">${thumbnails}</span>
                    </td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="longest-plays" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${longestSinglePlays.map((item, index) => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-rank">${rankLabels[index]}</span>
                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                    <span class="year-review-game-value">${(item.durationMin / 60).toFixed(1)} hours on ${formatDateWithWeekday(item.date)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `;
        };

        const renderMostSharedGamesRow = () => {
            if (topSharedGames.length === 0) return '';

            const thumbnails = topSharedGames.map(item => renderGameThumbnailOnly(item.game)).join('');
            const rankLabels = ['1st', '2nd', '3rd'];

            return `
                <tr class="year-review-row year-review-row-clickable" data-detail="most-shared">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Top ${topSharedGames.length} most shared games:
                    </td>
                    <td class="year-review-value-detail">
                        <span class="top-games-thumbnails">${thumbnails}</span>
                    </td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="most-shared" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${topSharedGames.map((item, index) => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-rank">${rankLabels[index]}</span>
                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                    <span class="year-review-game-value">${item.value} unique player${item.value !== 1 ? 's' : ''}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `;
        };

        const renderMostTraveledGamesRow = () => {
            if (topTraveledGames.length === 0) return '';

            const thumbnails = topTraveledGames.map(item => renderGameThumbnailOnly(item.game)).join('');
            const rankLabels = ['1st', '2nd', '3rd'];

            return `
                <tr class="year-review-row year-review-row-clickable" data-detail="most-traveled">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Top ${topTraveledGames.length} most traveled games:
                    </td>
                    <td class="year-review-value-detail">
                        <span class="top-games-thumbnails">${thumbnails}</span>
                    </td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="most-traveled" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${topTraveledGames.map((item, index) => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-rank">${rankLabels[index]}</span>
                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                    <span class="year-review-game-value">${item.value} location${item.value !== 1 ? 's' : ''}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `;
        };

        const gameHighlightsSubsection = document.createElement('div');
        gameHighlightsSubsection.className = 'year-review-subsection';
        gameHighlightsSubsection.innerHTML = `
            <h3 class="year-review-subsection-heading">Game Highlights</h3>
            <table class="year-review-table">
                <tbody>
                    ${renderTopGamesRow('hours', topHours, formatHoursValue)}
                    ${renderTopGamesRow('sessions', topSessions, formatSessionsValue)}
                    ${renderTopGamesRow('plays', topPlays, formatPlaysValue)}
                    ${renderLongestPlaysRow()}
                    ${renderMostSharedGamesRow()}
                    ${renderMostTraveledGamesRow()}
                </tbody>
            </table>
        `;
        detailDiv.appendChild(gameHighlightsSubsection);
    }

    if (favorites.length > 0) {
        const formatFavoriteMove = ({ rank, previousRank }) => {
            if (!hasPreviousYear) return '';
            if (previousRank === null) return 'new';
            if (previousRank === rank) return 'same place';
            return `${previousRank > rank ? '↑' : '↓'} from #${previousRank}`;
        };

        const renderFavoritesRow = (detail, label, value, items) => `
            <tr class="year-review-row year-review-row-clickable" data-detail="${detail}">
                <td class="year-review-label-detail">
                    <span class="year-review-expand-icon">▶</span>
                    ${label}:
                </td>
                <td class="year-review-value-detail">${value}</td>
            </tr>
            <tr class="year-review-expanded-content" data-detail="${detail}" style="display: none;">
                <td colspan="2">
                    <div class="year-review-games-list">
                        ${items.map(item => `
                            <div class="year-review-game-item">
                                <span class="year-review-game-rank">#${item.rank}</span>
                                <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                <span class="year-review-game-value">${formatFavoriteMove(item)}</span>
                            </div>
                        `).join('')}
                    </div>
                </td>
            </tr>
        `;

        const topThumbnails = favorites.slice(0, 3).map(item => renderGameThumbnailOnly(item.game)).join('');
        const favoritesSubsection = document.createElement('div');
        favoritesSubsection.className = 'year-review-subsection';
        favoritesSubsection.innerHTML = `
            <h3 class="year-review-subsection-heading">Favorites ${renderInfoTooltip(`Ranked by Favorite Score as of the end of ${currentYear}, compared with the year before. ${FAVORITE_SCORE_EXPLANATION}`)}</h3>
            <table class="year-review-table">
                <tbody>
                    ${renderFavoritesRow('favorites', `Top ${favorites.length} favorites`, `<span class="top-games-thumbnails">${topThumbnails}</span>`, favorites)}
                    ${dropped.length > 0 ? renderFavoritesRow('dropped-favorites', 'Dropped out of the top 10', dropped.length, dropped) : ''}
                </tbody>
            </table>
        `;
        detailDiv.appendChild(favoritesSubsection);
    }

    // Add Time & Activity subsection
    const timeAndActivity = statsCache.yearReview.timeAndActivity;
    if (timeAndActivity) {
        const formatMinutes = (minutes) => {
            if (minutes === null) return '-';
            const hrs = Math.floor(minutes / 60);
            const mins = Math.round(minutes % 60);
            if (hrs > 0) {
                return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
            }
            return `${mins}m`;
        };

        const timeActivitySubsection = document.createElement('div');
        timeActivitySubsection.className = 'year-review-subsection';

        let timeActivityRows = [];

        // Total days played
        timeActivityRows.push(`
            <tr class="year-review-row">
                <td class="year-review-label-detail">Total days played:</td>
                <td class="year-review-value-detail">${timeAndActivity.totalDays}</td>
            </tr>
        `);

        // Total play time
        timeActivityRows.push(`
            <tr class="year-review-row">
                <td class="year-review-label-detail">Total play time:</td>
                <td class="year-review-value-detail">${formatMinutes(timeAndActivity.totalMinutes)}</td>
            </tr>
        `);

        // Most unique games in one day
        if (timeAndActivity.mostGamesDay > 0) {
            // Get game names and play counts for the most games day
            const gamesPlayedThatDay = timeAndActivity.mostGamesDayGamesList
                .map(gameInfo => {
                    const game = gameData.games.find(g => g.id === gameInfo.gameId);
                    return {
                        game: game || null,
                        plays: gameInfo.playCount
                    };
                })
                .sort((a, b) => (a.game?.name || 'Unknown').localeCompare(b.game?.name || 'Unknown'));

            timeActivityRows.push(`
                <tr class="year-review-row year-review-row-clickable" data-detail="most-games-day">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Most unique games in one day:
                    </td>
                    <td class="year-review-value-detail">${timeAndActivity.mostGamesDay} games on <span class="nowrap-date">${formatDateWithWeekday(timeAndActivity.mostGamesDayDate)}</span></td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="most-games-day" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${gamesPlayedThatDay.map(gameInfo => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-name">${gameInfo.game ? renderGameNameWithThumbnail(gameInfo.game) : 'Unknown'}</span>
                                    <span class="year-review-game-value">${gameInfo.plays} ${gameInfo.plays === 1 ? 'play' : 'plays'}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `);
        }

        // Longest day
        if (timeAndActivity.longestDayMinutes !== null) {
            const longestDayGames = timeAndActivity.longestDayGamesList
                .map(gameInfo => {
                    const game = gameData.games.find(g => g.id === gameInfo.gameId);
                    return {
                        game: game || null,
                        minutes: gameInfo.minutes
                    };
                })
                .sort((a, b) => (a.game?.name || 'Unknown').localeCompare(b.game?.name || 'Unknown'));

            timeActivityRows.push(`
                <tr class="year-review-row year-review-row-clickable" data-detail="longest-day">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Longest total playtime in one day:
                    </td>
                    <td class="year-review-value-detail">${formatMinutes(timeAndActivity.longestDayMinutes)} on <span class="nowrap-date">${formatDateWithWeekday(timeAndActivity.longestDayDate)}</span></td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="longest-day" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${longestDayGames.map(gameInfo => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-name">${gameInfo.game ? renderGameNameWithThumbnail(gameInfo.game) : 'Unknown'}</span>
                                    <span class="year-review-game-value">${formatMinutes(gameInfo.minutes)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `);
        }

        // Shortest day
        if (timeAndActivity.shortestDayMinutes !== null) {
            const shortestDayGames = timeAndActivity.shortestDayGamesList
                .map(gameInfo => {
                    const game = gameData.games.find(g => g.id === gameInfo.gameId);
                    return {
                        game: game || null,
                        minutes: gameInfo.minutes
                    };
                })
                .sort((a, b) => (a.game?.name || 'Unknown').localeCompare(b.game?.name || 'Unknown'));

            timeActivityRows.push(`
                <tr class="year-review-row year-review-row-clickable" data-detail="shortest-day">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Shortest total playtime in one day:
                    </td>
                    <td class="year-review-value-detail">${formatMinutes(timeAndActivity.shortestDayMinutes)} on <span class="nowrap-date">${formatDateWithWeekday(timeAndActivity.shortestDayDate)}</span></td>
                </tr>
                <tr class="year-review-expanded-content" data-detail="shortest-day" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${shortestDayGames.map(gameInfo => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-name">${gameInfo.game ? renderGameNameWithThumbnail(gameInfo.game) : 'Unknown'}</span>
                                    <span class="year-review-game-value">${formatMinutes(gameInfo.minutes)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `);
        }

        // Longest streak
        if (timeAndActivity.longestStreak > 0) {
            let streakValue;
            if (timeAndActivity.longestStreak === 1) {
                streakValue = `1 day (${formatDateShort(timeAndActivity.longestStreakStart)})`;
            } else {
                streakValue = `${timeAndActivity.longestStreak} days (${formatDateShort(timeAndActivity.longestStreakStart)} to ${formatDateShort(timeAndActivity.longestStreakEnd)})`;
            }
            timeActivityRows.push(`
                <tr class="year-review-row">
                    <td class="year-review-label-detail">Longest play streak (consecutive days):</td>
                    <td class="year-review-value-detail">${streakValue}</td>
                </tr>
            `);
        }

        // Longest dry spell
        if (timeAndActivity.longestDrySpell > 0) {
            let drySpellValue;
            if (timeAndActivity.longestDrySpell === 1) {
                drySpellValue = `1 day (${formatDateShort(timeAndActivity.longestDrySpellStart)})`;
            } else {
                drySpellValue = `${timeAndActivity.longestDrySpell} days (${formatDateShort(timeAndActivity.longestDrySpellStart)} to ${formatDateShort(timeAndActivity.longestDrySpellEnd)})`;
            }
            timeActivityRows.push(`
                <tr class="year-review-row">
                    <td class="year-review-label-detail">Longest dry spell (days between sessions):</td>
                    <td class="year-review-value-detail">${drySpellValue}</td>
                </tr>
            `);
        }

        timeActivitySubsection.innerHTML = `
            <h3 class="year-review-subsection-heading">Time & Activity</h3>
            <table class="year-review-table">
                <tbody>
                    ${timeActivityRows.join('')}
                </tbody>
            </table>
        `;

        detailDiv.appendChild(timeActivitySubsection);
    }

    // Add Logging Totals subsection
    const loggingTotals = statsCache.yearReview.loggingTotals;
    if (loggingTotals && loggingTotals.length > 0) {
        const formatThreshold = (threshold) => {
            return threshold.toLocaleString();
        };

        const getMetricLabel = (metric) => {
            switch (metric) {
                case 'hours': return 'Hour';
                case 'sessions': return 'Session';
                case 'plays': return 'Play';
                default: return metric;
            }
        };

        const achievementRows = loggingTotals.map(achievement => {
            const metricLabel = getMetricLabel(achievement.metric);
            const formattedThreshold = formatThreshold(achievement.threshold);
            const formattedDate = formatDateWithWeekday(achievement.date);

            return `
                <tr class="year-review-row" data-metric="${achievement.metric}">
                    <td class="year-review-label-detail">
                        Logged ${formattedThreshold}th <span class="metric-name ${achievement.metric}">${metricLabel}</span>
                    </td>
                    <td class="year-review-value-detail">${formattedDate}</td>
                </tr>
            `;
        }).join('');

        const loggingTotalsSubsection = document.createElement('div');
        loggingTotalsSubsection.className = 'year-review-subsection';
        loggingTotalsSubsection.innerHTML = `
            <h3 class="year-review-subsection-heading">Logging Totals</h3>
            <table class="year-review-table">
                <tbody>
                    ${achievementRows}
                </tbody>
            </table>
        `;
        detailDiv.appendChild(loggingTotalsSubsection);
    }

    // Build milestone rows dynamically - only show rows with increase > 0
    const milestoneRows = [];
    const milestoneDefinitions = [
        { type: Milestone.FIVES, label: 'fives', range: '5-9', metric: 'hours', unit: 'hours' },
        { type: Milestone.DIMES, label: 'dimes', range: '10-24', metric: 'hours', unit: 'hours' },
        { type: Milestone.QUARTERS, label: 'quarters', range: '25-99', metric: 'hours', unit: 'hours' },
        { type: Milestone.CENTURIES, label: 'centuries', range: '100 or more', metric: 'hours', unit: 'hours' },
        { type: Milestone.FIVES, label: 'fives', range: '5-9', metric: 'sessions', unit: 'days' },
        { type: Milestone.DIMES, label: 'dimes', range: '10-24', metric: 'sessions', unit: 'days' },
        { type: Milestone.QUARTERS, label: 'quarters', range: '25-99', metric: 'sessions', unit: 'days' },
        { type: Milestone.CENTURIES, label: 'centuries', range: '100 or more', metric: 'sessions', unit: 'days' },
        { type: Milestone.FIVES, label: 'fives', range: '5-9', metric: 'plays', unit: 'times' },
        { type: Milestone.DIMES, label: 'dimes', range: '10-24', metric: 'plays', unit: 'times' },
        { type: Milestone.QUARTERS, label: 'quarters', range: '25-99', metric: 'plays', unit: 'times' },
        { type: Milestone.CENTURIES, label: 'centuries', range: '100 or more', metric: 'plays', unit: 'times' },
    ];

    milestoneDefinitions.forEach((def) => {
        const increaseKey = `${def.label}${def.metric.charAt(0).toUpperCase() + def.metric.slice(1)}Increase`;
        const currentKey = `${def.label}${def.metric.charAt(0).toUpperCase() + def.metric.slice(1)}Current`;
        const previousKey = `${def.label}${def.metric.charAt(0).toUpperCase() + def.metric.slice(1)}Previous`;

        const increase = statsCache.yearReview[increaseKey];
        const current = statsCache.yearReview[currentKey];
        const previous = statsCache.yearReview[previousKey];

        // Only show rows where increase > 0
        if (increase > 0) {
            const rowId = `milestone-${def.label}-${def.metric}`;
            const displayValue = increase === 0
                ? `+0 (stayed at ${current})`
                : `+${increase} (from ${previous} to ${current})`;

            // Get new milestone games
            const newGames = getNewMilestoneGames(gameData.games, gameData.plays, currentYear, def.metric, def.type);

            // Calculate graduated count (games that entered but left the range)
            const entered = newGames.length;
            const graduated = entered - increase;

            // Calculate skipped count (games that jumped over this milestone entirely)
            const skipped = getSkippedMilestoneCount(gameData.games, gameData.plays, currentYear, def.metric, def.type);

            // Build summary text for the expanded section
            let summaryText = '';
            if (newGames.length > 0 || skipped > 0) {
                const parts = [];
                if (entered > 0) parts.push(`${entered} entered`);
                if (graduated > 0) parts.push(`${graduated} graduated`);
                if (skipped > 0) parts.push(`${skipped} skipped`);
                summaryText = `<div class="year-review-milestone-summary">${parts.join(' • ')}</div>`;
            }

            milestoneRows.push(`
                <tr class="year-review-row year-review-row-clickable" data-milestone="${rowId}" data-metric="${def.metric}">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Increase in ${def.label} by <span class="metric-name ${def.metric}">${def.metric}</span> (played ${def.range} ${def.unit} total):
                    </td>
                    <td class="year-review-value-detail">${displayValue}</td>
                </tr>
                <tr class="year-review-expanded-content" data-milestone="${rowId}" data-metric="${def.metric}" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${summaryText}
                            ${newGames.length > 0
                                ? newGames.map(item => {
                                    const totalValue = def.metric === 'hours' ? item.value.toFixed(1) : item.value;
                                    const thisYearValue = def.metric === 'hours' ? item.thisYearValue.toFixed(1) : item.thisYearValue;
                                    return `
                                        <div class="year-review-game-item">
                                            <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                            <span class="year-review-game-value">${totalValue} ${def.unit} total (${thisYearValue} this year)</span>
                                        </div>
                                    `;
                                }).join('')
                                : '<div class="year-review-no-games">No new games reached this milestone</div>'
                            }
                        </div>
                    </td>
                </tr>
            `);
        }
    });

    // Add milestones subsection if there are any rows to show
    if (milestoneRows.length > 0) {
        const milestonesSubsection = document.createElement('div');
        milestonesSubsection.className = 'year-review-subsection';
        milestonesSubsection.innerHTML = `
            <h3 class="year-review-subsection-heading">New Milestones Reached</h3>
            <table class="year-review-table">
                <tbody>
                    ${milestoneRows.join('')}
                </tbody>
            </table>
        `;
        detailDiv.appendChild(milestonesSubsection);
    }

    // Build value club rows (only if hidden features enabled)
    if (isHiddenEnabled()) {
        const valueClubRows = [];
        const metricUnits = { hours: 'hour', sessions: 'session', plays: 'play' };

        // Generate definitions dynamically from ValueClub.values
        ValueClub.values.forEach(tierValue => {
            [Metric.HOURS, Metric.SESSIONS, Metric.PLAYS].forEach(metric => {
                const label = formatCostLabel(tierValue);
                const unit = metricUnits[metric];

                const increase = statsCache.yearReview[`valueClub_${tierValue}_${metric}_increase`];
                const current = statsCache.yearReview[`valueClub_${tierValue}_${metric}_current`];
                const previous = statsCache.yearReview[`valueClub_${tierValue}_${metric}_previous`];

                // Only show rows where increase > 0
                if (increase > 0) {
                    const rowId = `value-club-${tierValue}-${metric}`;
                    const displayValue = `+${increase} (from ${previous} to ${current})`;

                    // Get new value club games
                    const newGames = getNewValueClubGames(gameData.games, gameData.plays, currentYear, metric, tierValue);

                    // Calculate graduated count (games that entered but went to a lower threshold)
                    const entered = newGames.length;
                    const graduated = entered - increase;

                    // Calculate skipped count using tier collection's next threshold
                    const { nextThreshold } = ValueClub.getThreshold(tierValue);
                    const skipped = getSkippedValueClubCount(gameData.games, gameData.plays, currentYear, metric, tierValue, nextThreshold);

                    // Build summary text for the expanded section
                    let summaryText = '';
                    if (newGames.length > 0 || skipped > 0) {
                        const parts = [];
                        if (entered > 0) parts.push(`${entered} entered`);
                        if (graduated > 0) parts.push(`${graduated} graduated`);
                        if (skipped > 0) parts.push(`${skipped} skipped`);
                        summaryText = `<div class="year-review-milestone-summary">${parts.join(' • ')}</div>`;
                    }

                    valueClubRows.push(`
                        <tr class="year-review-row year-review-row-clickable" data-value-club="${rowId}" data-metric="${metric}">
                            <td class="year-review-label-detail">
                                <span class="year-review-expand-icon">▶</span>
                                Increase in ${label}/<span class="metric-name ${metric}">${unit}</span> club:
                            </td>
                            <td class="year-review-value-detail">${displayValue}</td>
                        </tr>
                        <tr class="year-review-expanded-content" data-value-club="${rowId}" data-metric="${metric}" style="display: none;">
                            <td colspan="2">
                                <div class="year-review-games-list">
                                    ${summaryText}
                                    ${newGames.length > 0
                                        ? newGames.map(item => {
                                            const metricValue = metric === 'hours' ? item.metricValue.toFixed(1) : item.metricValue;
                                            const thisYearValue = metric === 'hours' ? item.thisYearMetricValue.toFixed(1) : item.thisYearMetricValue;
                                            return `
                                                <div class="year-review-game-item">
                                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                                    <span class="year-review-game-value">$${item.costPerMetric.toFixed(2)}/${unit} (${metricValue} ${unit}s total, ${thisYearValue} this year)</span>
                                                </div>
                                            `;
                                        }).join('')
                                        : '<div class="year-review-no-games">No new games joined this value club</div>'
                                    }
                                </div>
                            </td>
                        </tr>
                    `);
                }
            });
        });

        // Add value club subsection if there are any rows to show
        if (valueClubRows.length > 0) {
            const valueClubSubsection = document.createElement('div');
            valueClubSubsection.className = 'year-review-subsection';
            valueClubSubsection.innerHTML = `
                <h3 class="year-review-subsection-heading">Increasing Value Club Membership</h3>
                <table class="year-review-table">
                    <tbody>
                        ${valueClubRows.join('')}
                    </tbody>
                </table>
            `;
            detailDiv.appendChild(valueClubSubsection);
        }
    }

    // Add Shelf of Shame subsection
    const shameChangesForSubsection = statsCache.yearReview.shelfOfShameChanges;
    if (shameChangesForSubsection && (shameChangesForSubsection.exitedShameGames.length > 0 || shameChangesForSubsection.newShameGames.length > 0)) {
        const shelfOfShameSubsection = document.createElement('div');
        shelfOfShameSubsection.className = 'year-review-subsection';

        let shameRows = '';

        // "Games cleared from the shelf" row (show positive first)
        if (shameChangesForSubsection.exitedShameGames.length > 0) {
            const formatClearedGameValue = (item) => {
                switch (currentBaseMetric) {
                    case Metric.SESSIONS:
                        return `${item.sessions} session${item.sessions !== 1 ? 's' : ''}`;
                    case Metric.PLAYS:
                        return `${item.plays} play${item.plays !== 1 ? 's' : ''}`;
                    case Metric.HOURS:
                    default:
                        return `${item.hours.toFixed(1)} hours`;
                }
            };
            shameRows += `
                <tr class="year-review-row year-review-row-clickable" data-shame="exited">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Games cleared from the shelf:
                    </td>
                    <td class="year-review-value-detail">${shameChangesForSubsection.exitedShameGames.length}</td>
                </tr>
                <tr class="year-review-expanded-content" data-shame="exited" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${shameChangesForSubsection.exitedShameGames.map(item => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                    <span class="year-review-game-value">${formatClearedGameValue(item)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `;
        }

        // "Games added to the shelf" row
        if (shameChangesForSubsection.newShameGames.length > 0) {
            shameRows += `
                <tr class="year-review-row year-review-row-clickable" data-shame="new">
                    <td class="year-review-label-detail">
                        <span class="year-review-expand-icon">▶</span>
                        Games added to the shelf:
                    </td>
                    <td class="year-review-value-detail">${shameChangesForSubsection.newShameGames.length}</td>
                </tr>
                <tr class="year-review-expanded-content" data-shame="new" style="display: none;">
                    <td colspan="2">
                        <div class="year-review-games-list">
                            ${shameChangesForSubsection.newShameGames.map(item => `
                                <div class="year-review-game-item">
                                    <span class="year-review-game-name">${renderGameNameWithThumbnail(item.game)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </td>
                </tr>
            `;
        }

        shelfOfShameSubsection.innerHTML = `
            <h3 class="year-review-subsection-heading">Shelf of Shame</h3>
            <table class="year-review-table">
                <tbody>
                    ${shameRows}
                </tbody>
            </table>
        `;
        detailDiv.appendChild(shelfOfShameSubsection);
    }

    // Add click handlers for expandable rows
    const clickableRows = detailDiv.querySelectorAll('.year-review-row-clickable');
    clickableRows.forEach(row => {
        row.addEventListener('click', (e) => {
            // Ignore clicks on thumbnails (they open the image modal)
            if (e.target.closest('.top-games-thumbnails')) {
                return;
            }

            // The expanded content row always immediately follows the clickable row
            const expandedRow = row.nextElementSibling;
            if (!expandedRow || !expandedRow.classList.contains('year-review-expanded-content')) {
                return;
            }

            const icon = row.querySelector('.year-review-expand-icon');

            if (expandedRow.style.display === 'none') {
                expandedRow.style.display = 'table-row';
                icon.textContent = '▼';
            } else {
                expandedRow.style.display = 'none';
                icon.textContent = '▶';
            }
        });
    });

    container.appendChild(detailDiv);
}

/**
 * Apply metric filter to Year in Review rows
 * @param {HTMLElement} detailDiv - The year review detail container
 * @param {boolean} showAll - If true, show all metrics; if false, filter to currentBaseMetric
 */
function applyYearReviewMetricFilter(detailDiv, showAll) {
    const metricRows = detailDiv.querySelectorAll('[data-metric]');
    metricRows.forEach(row => {
        const rowMetric = row.dataset.metric;
        const shouldShow = showAll || rowMetric === currentBaseMetric;
        const isExpandedContent = row.classList.contains('year-review-expanded-content');

        if (shouldShow) {
            // Expanded content rows should stay hidden until clicked
            // Regular rows should be visible
            if (!isExpandedContent) {
                row.style.display = '';
            }
        } else {
            row.style.display = 'none';

            // If hiding a clickable row, also collapse its icon
            if (row.classList.contains('year-review-row-clickable')) {
                const icon = row.querySelector('.year-review-expand-icon');
                if (icon) {
                    icon.textContent = '▶';
                }
            }
        }
    });
}

// Header label and cell for each createGameTable column; tableColumnConfigs picks which columns a table shows
const GAME_TABLE_CELLS = {
    name: { label: 'Name', render: row => renderGameNameWithThumbnail(row.game) },
    type: { label: 'Type', render: row => row.type },
    year: { label: 'Year', render: row => row.game.year || 'N/A' },
    date: { label: 'Acquisition Date', render: row => formatAcquisitionDateWithDelivery(row.acquisitionCopy) },
    arrived: { label: 'Acquired/Arrived Date', render: row => formatAcquiredOrArrivedDate(row.neverPlayedCopy) },
    lastPlayed: { label: 'Last Played', render: row => row.game.lastPlayDate || 'Never' },
    favoriteScore: { label: 'Score', render: row => row.favoriteScore.toFixed(1) },
    hours: { label: 'Hours', render: row => (row.totalMinutes / 60).toFixed(1) },
    sessions: { label: 'Sessions', render: row => row.sessions },
    plays: { label: 'Plays', render: row => row.plays },
};

/**
 * Create a sortable game table with the columns tableColumnConfigs lists for statType
 * @param {HTMLElement} container - Container element
 * @param {string} statType - Stat type whose column configuration to use
 * @param {Array} games - Game objects, one per row
 * @param {number|null} filterYear - Year whose copy dates to show, or null for all time
 */
function createGameTable(container, statType, games, filterYear = null) {
    const columnKeys = tableColumnConfigs[statType].map(column => column.key);
    const metricValues = getMetricValuesThroughYear(gameData.plays, null);
    const noPlays = { totalMinutes: 0, uniqueDates: new Set(), playCount: 0 };

    let rows = games.map(game => {
        const playData = metricValues.get(game.id) || noPlays;
        const matchingCopy = filterYear
            ? game.copies.find(copy => copy.acquisitionDate?.startsWith(filterYear.toString()))
            : null;
        const acquisitionCopy = matchingCopy || getGameAcquisitionCopy(game);
        const neverPlayedCopy = columnKeys.includes('arrived') ? getNeverPlayedCopy(game, filterYear) : null;
        return {
            game,
            type: game.isBaseGame ? 'Base Game'
                : game.isExpandalone ? 'Expandalone'
                : game.isExpansion ? 'Expansion' : 'Unknown',
            acquisitionCopy,
            acquisitionDate: acquisitionCopy?.acquisitionDate || null,
            neverPlayedCopy,
            acquiredOrArrivedDate: neverPlayedCopy?.inventoryDate || neverPlayedCopy?.acquisitionDate,
            totalMinutes: playData.totalMinutes,
            sessions: playData.uniqueDates.size,
            plays: playData.playCount,
            favoriteScore: statsCache.favoriteScores.get(game.id) ?? 0,
        };
    });

    rows = sortTableData(rows, statType, currentSortCol, currentSortDir);

    const headerHtml = createSortableHeaderHtml(
        statType,
        columnKeys.map(key => ({ key, label: GAME_TABLE_CELLS[key].label })),
        currentSortCol,
        currentSortDir,
    );

    const table = document.createElement('table');
    table.innerHTML = `
        <thead>
            <tr>${headerHtml}</tr>
        </thead>
        <tbody>
            ${rows.map(row => `
                <tr>${columnKeys.map(key => `<td>${GAME_TABLE_CELLS[key].render(row)}</td>`).join('')}</tr>
            `).join('')}
        </tbody>
    `;
    container.appendChild(table);
}

/**
 * Load state from URL parameters (permalink)
 */
function loadFromPermalink() {
    const urlParams = new URLSearchParams(window.location.search);
    const yearParam = urlParams.get('year');
    const baseMetricParam = urlParams.get('baseMetric');
    const statParam = urlParams.get('stat');
    const modalParam = urlParams.get('modal');
    const showAllMetricsParam = urlParams.get('showAllMetrics');
    const sortColParam = urlParams.get('sortCol');
    const sortDirParam = urlParams.get('sortDir');
    const shelfGameParam = urlParams.get('shelfGame');
    const photoParam = urlParams.get('photo');
    const achievementTypeParam = urlParams.get('achievementType');
    const achievementAllMetricsParam = urlParams.get('achievementAllMetrics');
    const topTenParam = urlParams.get('topTen');
    const topTenShowAllParam = urlParams.get('topTenShowAll');
    const detailViewParam = urlParams.get('detailView');
    const chartHigherTiersParam = urlParams.get('chartHigherTiers');

    // Initialize showAllYearReviewMetrics from URL before early return check
    if (showAllMetricsParam === 'true') {
        showAllYearReviewMetrics = true;
    }

    // Initialize the achievements "show all base metrics" toggle from URL
    if (achievementAllMetricsParam === 'true') {
        showAllAchievementMetrics = true;
    }

    // Restore the single selected achievement type filter (absent = "All")
    if (achievementTypeParam !== null && Object.keys(ACHIEVEMENT_TYPE_META).includes(achievementTypeParam)) {
        selectedAchievementType = achievementTypeParam;
    }

    // Restore the selected Top 10 tag and how much of its list is showing
    if (topTenParam !== null) {
        selectedTopTenTag = topTenParam;
    }

    if (topTenShowAllParam === 'true') {
        showAllTopTenGames = true;
    }

    if (detailViewParam === 'chart') {
        isChartViewSelected = true;
    }

    if (chartHigherTiersParam === 'true') {
        isTierAndHigherLineShown = true;
    }

    if (!yearParam && !baseMetricParam && !statParam && !modalParam && !shelfGameParam && !photoParam) {
        return; // No permalink parameters
    }

    isLoadingFromPermalink = true;

    // Set year if specified
    if (yearParam) {
        const year = parseInt(yearParam);
        const yearSelect = document.getElementById('year-select');
        if (yearSelect) {
            yearSelect.value = year.toString();
            currentYear = year;
            updateYearInfoBadge();
            updateSectionVisibility();
        }
    }

    // Set base metric if specified
    if (baseMetricParam && Object.values(Metric).includes(baseMetricParam)) {
        const baseMetricSelect = document.getElementById('base-metric-select');
        if (baseMetricSelect) {
            baseMetricSelect.value = baseMetricParam;
            currentBaseMetric = baseMetricParam;
            updateHIndexCardLabels();
        }
    }

    // Set sort state if specified (only valid with a stat param)
    if (sortColParam && (sortDirParam === 'asc' || sortDirParam === 'desc')) {
        currentSortCol = sortColParam;
        currentSortDir = sortDirParam;
    }

    // Open the specified stat or modal after a short delay to ensure stats are loaded
    if (statParam || modalParam || shelfGameParam || photoParam) {
        setTimeout(() => {
            // Stat detail is a section, not a modal (no history entry).
            if (statParam) {
                showDetailSection(statParam);
            }

            isLoadingFromPermalink = false;

            // If the permalink opens a modal, insert a clean (modal-free) entry
            // beneath it so Back closes the modal instead of leaving the site,
            // then render the modal from the URL.
            if (modalParam || shelfGameParam || photoParam) {
                const modalUrl = window.location.href;
                const clean = new URLSearchParams(window.location.search);
                clean.delete('modal');
                clean.delete('shelfGame');
                clean.delete('photo');
                window.history.replaceState({}, '', modalUrlFromParams(clean));
                window.history.pushState({}, '', modalUrl);
            }
            renderModals();
        }, 100);
    } else {
        isLoadingFromPermalink = false;
    }
}

/**
 * Copy permalink to clipboard
 */
async function copyPermalink() {
    const permalink = window.location.href;
    const button = document.getElementById('permalink-btn');

    try {
        await navigator.clipboard.writeText(permalink);

        // Visual feedback: change button to show success
        if (button) {
            const originalContent = button.textContent;
            button.textContent = '✓';
            button.classList.add('copied');

            // Reset after 2 seconds
            setTimeout(() => {
                button.textContent = originalContent;
                button.classList.remove('copied');
            }, 2000);
        }
    } catch (err) {
        console.error('Failed to copy permalink:', err);
        alert('Failed to copy permalink to clipboard');
    }
}

// Modal navigation: the URL is the single source of truth for which modal is
// open. Opening pushes a history entry; closing anything is a history "back";
// renderModals() reconciles the DOM to the URL and is the only place a modal is
// shown or hidden — on initial load, Back, and Forward alike.

function modalUrlFromParams(params) {
    const qs = params.toString();
    return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
}

function openModal(mutate) {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    window.history.pushState({}, '', modalUrlFromParams(params));
    renderModals();
}

// replaceState (not push) so paging within a gallery keeps one entry and Back
// closes the whole thing.
function replaceModal(mutate) {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    window.history.replaceState({}, '', modalUrlFromParams(params));
    renderModals();
}

function requestCloseModal() {
    window.history.back();
}

function openHIndexModal() { openModal((p) => p.set('modal', 'h-index')); }
function openPeopleHIndexModal() { openModal((p) => p.set('modal', 'people-h-index')); }
function openStaircaseLevelModal() { openModal((p) => p.set('modal', 'staircase-level')); }
function openFavoriteScoreModal() { openModal((p) => p.set('modal', 'favorite-score')); }
function openGameDetailModal(gameId) { openModal((p) => p.set('shelfGame', gameId.toString())); }

// Global for the inline onclick handlers in stat detail headers.
window.showHIndexModal = openHIndexModal;
window.showPeopleHIndexModal = openPeopleHIndexModal;
window.showStaircaseLevelModal = openStaircaseLevelModal;
window.showFavoriteScoreModal = openFavoriteScoreModal;

function renderModalTo(id, shouldOpen, renderOpen) {
    const el = document.getElementById(id);
    if (!el) return;
    const isOpen = el.style.display === 'flex';
    if (shouldOpen && !isOpen) {
        renderOpen();
    } else if (!shouldOpen && isOpen) {
        el.style.display = 'none';
    }
}

function renderModals() {
    const params = new URLSearchParams(window.location.search);
    const infoModal = params.get('modal');

    renderModalTo('h-index-modal', infoModal === 'h-index', renderHIndexModal);
    renderModalTo('people-h-index-modal', infoModal === 'people-h-index', renderPeopleHIndexModal);
    renderModalTo('staircase-level-modal', infoModal === 'staircase-level', renderStaircaseLevelModal);
    renderModalTo('favorite-score-modal', infoModal === 'favorite-score', renderFavoriteScoreModal);

    const shelfGame = params.get('shelfGame');
    const gameDetailModal = document.getElementById('game-detail-modal');
    if (gameDetailModal) {
        const isOpen = gameDetailModal.style.display === 'flex';
        if (shelfGame) {
            if (!isOpen || gameDetailModal.dataset.gameId !== shelfGame) {
                renderGameDetailModal(parseInt(shelfGame));
            }
        } else if (isOpen) {
            gameDetailModal.style.display = 'none';
        }
    }

    if (setImageModalState) {
        setImageModalState(params.get('photo'));
    }

    document.body.classList.toggle('modal-open', isAnyModalOpen(params));
}

function isAnyModalOpen(params) {
    return Boolean(params.get('modal') || params.get('shelfGame') || params.get('photo'));
}

/**
 * Update URL to reflect current state
 */
function updateURL() {
    // Skip URL updates during permalink loading
    if (isLoadingFromPermalink) {
        return;
    }

    const url = new URL(window.location.href);
    const params = new URLSearchParams();

    // Add year parameter if a specific year is selected
    if (currentYear) {
        params.set('year', currentYear.toString());
    }

    // Add base metric parameter if not default
    if (currentBaseMetric !== 'hours') {
        params.set('baseMetric', currentBaseMetric);
    }

    // Add stat parameter if a section is open
    if (currentlyOpenStatType) {
        params.set('stat', currentlyOpenStatType);

        // Add sort params only if stat section is open and sort is non-default
        if (currentSortCol && currentSortDir) {
            const defaultSort = getDefaultSort(currentlyOpenStatType);
            const isDefault = defaultSort &&
                currentSortCol === defaultSort.column &&
                currentSortDir === defaultSort.direction;
            if (!isDefault) {
                params.set('sortCol', currentSortCol);
                params.set('sortDir', currentSortDir);
            }
        }

        // For the achievements list, encode the single selected type ("All" = none)
        if (currentlyOpenStatType === 'achievements' && selectedAchievementType !== null) {
            params.set('achievementType', selectedAchievementType);
        }

        // For the achievements list, encode the "show all base metrics" toggle when on
        if (currentlyOpenStatType === 'achievements' && showAllAchievementMetrics) {
            params.set('achievementAllMetrics', 'true');
        }

        // For the Top 10's list, encode which tag is selected and how deep
        if (currentlyOpenStatType === 'top-tens') {
            params.set('topTen', selectedTopTenTag);

            if (showAllTopTenGames) {
                params.set('topTenShowAll', 'true');
            }
        }
    }

    // Add the phone chart view if selected (persists even when section is closed)
    if (isChartViewSelected) {
        params.set('detailView', 'chart');
    }

    // Add the higher tiers line if shown (persists even when section is closed)
    if (isTierAndHigherLineShown) {
        params.set('chartHigherTiers', 'true');
    }

    // Add showAllMetrics param if toggle is enabled (persists even when section is closed)
    if (showAllYearReviewMetrics) {
        params.set('showAllMetrics', 'true');
    }

    // Preserve any open-modal params — those are owned by the modal navigation
    // functions (openModal/renderModals), not by this function.
    const current = new URLSearchParams(window.location.search);
    for (const key of ['modal', 'shelfGame', 'photo']) {
        if (current.has(key)) {
            params.set(key, current.get(key));
        }
    }

    // Update the URL without reloading the page
    const newURL = params.toString() ? `${url.pathname}?${params.toString()}` : url.pathname;
    window.history.replaceState({}, '', newURL);
}

/**
 * Toggle hidden features flag in localStorage with visual feedback
 * @param {HTMLElement} element - Element to color based on flag state
 */
function toggleHiddenFeatures(element) {
    const current = localStorage.getItem('hiddenFeatures') === 'true';
    const newValue = !current;
    localStorage.setItem('hiddenFeatures', newValue);

    // Disabling hidden features clears acked achievements, so re-enabling replays them
    if (!newValue) {
        localStorage.removeItem(ACKED_ACHIEVEMENTS_KEY);
    }

    // Persistent color indicates flag state
    element.style.color = newValue ? 'var(--color-primary)' : '';

    // Immediately refresh hidden sections
    updateDiagnosticsSection();
    updateCostAnalysisStats();
    updateValueClubsStats();
    updateClearLocalStorageButton();
}

function updateClearLocalStorageButton() {
    document.getElementById('clear-local-storage-btn').style.display = isHiddenEnabled() ? '' : 'none';
}

function setupClearLocalStorageButton() {
    const button = document.getElementById('clear-local-storage-btn');
    updateClearLocalStorageButton();
    button.addEventListener('click', () => {
        localStorage.clear();
        location.reload();
    });
}

/**
 * Check if hidden features are enabled
 * @returns {boolean} True if hidden features are enabled
 */
function isHiddenEnabled() {
    return localStorage.getItem('hiddenFeatures') === 'true';
}

/**
 * Update footer with generation timestamp
 */
function updateFooter() {
    if (gameData && gameData.generatedAt) {
        const date = new Date(gameData.generatedAt);
        const lastUpdatedEl = document.getElementById('last-updated');
        lastUpdatedEl.textContent =
            `Last updated: ${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;

        // Set initial color if hidden features already enabled
        if (isHiddenEnabled()) {
            lastUpdatedEl.style.color = 'var(--color-primary)';
        }

        // Hidden feature flag activation - 5 taps to toggle
        let tapCount = 0;
        let tapTimeout;
        lastUpdatedEl.addEventListener('click', () => {
            tapCount++;
            clearTimeout(tapTimeout);
            if (tapCount >= 5) {
                toggleHiddenFeatures(lastUpdatedEl);
                tapCount = 0;
            } else {
                tapTimeout = setTimeout(() => tapCount = 0, 1500);
            }
        });
    }
}

/**
 * Setup sticky header shadow effect on scroll, and keep the scroll margin CSS variable matched to the header height
 */
function setupStickyHeader() {
    const header = document.querySelector('header');

    new ResizeObserver(() => {
        document.documentElement.style.setProperty('--header-scroll-margin', `${header.offsetHeight + 4}px`);
    }).observe(header);

    let initialHeight = 0;
    requestAnimationFrame(() => {
        initialHeight = header.offsetHeight;
    });

    window.addEventListener('scroll', () => {
        if (initialHeight === 0) return;

        const scrollY = window.scrollY;
        const scrollProgress = Math.min(scrollY / initialHeight, 1); // 0 to 1

        // Only animate shadow on scroll (header is already compact)
        const shadowBlur = 2 + (scrollProgress * 2); // 2px to 4px
        const shadowAlpha = 0.1 + (scrollProgress * 0.05); // 0.1 to 0.15

        header.style.boxShadow = `0 ${shadowBlur}px ${shadowBlur * 2}px rgba(0,0,0,${shadowAlpha})`;
    }, { passive: true });
}
