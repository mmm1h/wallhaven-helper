// ==UserScript==
// @name         Wallhaven Helper
// @namespace    https://wallhaven.cc/
// @version      1.1.1
// @description  Always show star counts, filter by stars, and sort loaded thumbnails on wallhaven.cc
// @author       Codex
// @match        https://wallhaven.cc/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const STYLE_ID = 'whh-style';
  const PANEL_ID = 'whh-control-panel';
  const HANDLE_ID = 'whh-panel-handle';
  const BODY_ID = 'whh-panel-body';
  const BUTTON_ID = 'whh-sort-button';
  const FILTER_INPUT_ID = 'whh-filter-input';
  const FILTER_RESET_ID = 'whh-filter-reset';
  const FILTER_STATUS_ID = 'whh-filter-status';
  const BADGE_CLASS = 'whh-star-badge';
  const FILTER_HIDDEN_CLASS = 'whh-filter-hidden';
  const PANEL_OPEN_CLASS = 'whh-open';
  const STAR_ATTR = 'data-whh-star-value';
  const FILTER_DELAY_MS = 150;
  const PANEL_CLOSE_DELAY_MS = 120;

  let filterThreshold = 0;
  let filterTimerId = null;
  let panelCloseTimerId = null;

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .thumb {
        position: relative;
      }

      .${BADGE_CLASS} {
        position: absolute;
        top: 0.5rem;
        left: 0.5rem;
        z-index: 140;
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.28rem 0.55rem;
        border-radius: 999px;
        background: rgba(15, 20, 32, 0.88);
        color: #f7d14a;
        font: 600 12px/1 "Source Sans Pro", sans-serif;
        letter-spacing: 0.02em;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.24);
        pointer-events: none;
        user-select: none;
      }

      .${BADGE_CLASS}::before {
        content: "★";
        font-size: 0.95rem;
      }

      .${FILTER_HIDDEN_CLASS} {
        display: none !important;
      }

      #${PANEL_ID} {
        position: fixed;
        top: 45vh;
        right: 0;
        z-index: 9999;
        display: flex;
        align-items: stretch;
        width: 292px;
        color: #f7f4ea;
        transform: translate(calc(100% - 46px), -50%);
        pointer-events: auto;
      }

      #${PANEL_ID}.${PANEL_OPEN_CLASS},
      #${PANEL_ID}:focus-within {
        transform: translate(0, -50%);
      }

      #${PANEL_ID}[hidden] {
        display: none;
      }

      #${HANDLE_ID} {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 46px;
        min-height: 142px;
        padding: 0.75rem 0.4rem;
        border-radius: 16px 0 0 16px;
        background: linear-gradient(180deg, rgba(255, 214, 90, 0.96) 0%, rgba(245, 185, 58, 0.94) 100%);
        color: #1d2430;
        font: 700 13px/1.1 "Montserrat", sans-serif;
        writing-mode: vertical-rl;
        text-orientation: mixed;
        letter-spacing: 0.08em;
        box-shadow: -8px 12px 28px rgba(0, 0, 0, 0.22);
        user-select: none;
      }

      #${BODY_ID} {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 0.7rem;
        padding: 0.9rem 0.95rem 1rem;
        border-radius: 16px 0 0 16px;
        background: rgba(19, 26, 40, 0.94);
        box-shadow: -12px 14px 28px rgba(0, 0, 0, 0.26);
        backdrop-filter: blur(8px);
      }

      #${BODY_ID} .whh-panel-title {
        margin: 0;
        color: #ffd65a;
        font: 700 14px/1 "Montserrat", sans-serif;
        letter-spacing: 0.02em;
      }

      #${BODY_ID} .whh-panel-copy {
        margin: 0;
        color: rgba(247, 244, 234, 0.82);
        font: 400 12px/1.35 "Source Sans Pro", sans-serif;
      }

      #${BUTTON_ID},
      #${FILTER_RESET_ID} {
        border: 0;
        border-radius: 999px;
        cursor: pointer;
        font: 700 13px/1 "Montserrat", sans-serif;
        transition: transform 120ms ease, box-shadow 120ms ease, opacity 120ms ease;
      }

      #${BUTTON_ID} {
        padding: 0.76rem 0.95rem;
        background: linear-gradient(135deg, #ffd65a 0%, #f5b93a 100%);
        color: #1d2430;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.18);
      }

      #${BUTTON_ID}:hover,
      #${FILTER_RESET_ID}:hover {
        transform: translateY(-1px);
      }

      #${BUTTON_ID}:active,
      #${FILTER_RESET_ID}:active {
        transform: translateY(0);
      }

      #${BODY_ID} .whh-filter-row {
        display: flex;
        flex-direction: column;
        gap: 0.42rem;
      }

      #${BODY_ID} label {
        color: rgba(247, 244, 234, 0.94);
        font: 600 12px/1.2 "Source Sans Pro", sans-serif;
      }

      #${FILTER_INPUT_ID} {
        width: 100%;
        box-sizing: border-box;
        padding: 0.72rem 0.85rem;
        border: 1px solid rgba(255, 214, 90, 0.28);
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
        font: 600 14px/1 "Source Sans Pro", sans-serif;
        outline: none;
      }

      #${FILTER_INPUT_ID}:focus {
        border-color: rgba(255, 214, 90, 0.72);
        box-shadow: 0 0 0 3px rgba(255, 214, 90, 0.16);
      }

      #${FILTER_INPUT_ID}::-webkit-outer-spin-button,
      #${FILTER_INPUT_ID}::-webkit-inner-spin-button {
        margin: 0;
      }

      #${FILTER_STATUS_ID} {
        color: rgba(247, 244, 234, 0.88);
        font: 400 12px/1.35 "Source Sans Pro", sans-serif;
      }

      #${FILTER_RESET_ID} {
        align-self: flex-start;
        padding: 0.52rem 0.82rem;
        background: rgba(255, 255, 255, 0.12);
        color: #f7f4ea;
      }
    `;

    document.head.appendChild(style);
  }

  function parseStarValue(text) {
    const digits = String(text || '').replace(/[^\d]/g, '');
    return digits ? Number.parseInt(digits, 10) : 0;
  }

  function normalizeThresholdValue(value) {
    const parsed = Number.parseInt(String(value || '').trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return 0;
    }

    return parsed;
  }

  function getFigureFromItem(item) {
    if (!(item instanceof Element)) {
      return null;
    }

    if (item.matches('figure.thumb')) {
      return item;
    }

    return item.querySelector('figure.thumb');
  }

  function getDisplayTarget(figure) {
    if (!(figure instanceof Element)) {
      return null;
    }

    return figure.closest('li') || figure;
  }

  function getAllFigures() {
    return Array.from(document.querySelectorAll('figure.thumb'));
  }

  function getThumbContainers() {
    const containers = new Set();

    getAllFigures().forEach((figure) => {
      const item = getDisplayTarget(figure);
      const container = item ? item.parentElement : figure.parentElement;

      if (container) {
        containers.add(container);
      }
    });

    return Array.from(containers);
  }

  function getFigureFromNode(node) {
    if (!(node instanceof Element)) {
      return [];
    }

    if (node.matches('figure.thumb')) {
      return [node];
    }

    return Array.from(node.querySelectorAll('figure.thumb'));
  }

  function getStarValueFromFigure(figure) {
    if (!(figure instanceof Element)) {
      return 0;
    }

    const cached = figure.getAttribute(STAR_ATTR);
    if (cached !== null) {
      return parseStarValue(cached);
    }

    const favLink = figure.querySelector('.thumb-info .wall-favs');
    return favLink ? parseStarValue(favLink.textContent) : 0;
  }

  function ensureBadge(figure) {
    const favLink = figure.querySelector('.thumb-info .wall-favs');
    if (!favLink) {
      return;
    }

    const starValue = parseStarValue(favLink.textContent);
    figure.setAttribute(STAR_ATTR, String(starValue));

    let badge = figure.querySelector(`.${BADGE_CLASS}`);
    if (!badge) {
      badge = document.createElement('span');
      badge.className = BADGE_CLASS;
      figure.appendChild(badge);
    }

    badge.textContent = String(starValue);
    badge.setAttribute('aria-label', `Stars ${starValue}`);
  }

  function updateFilterStatus() {
    const panel = ensureControlPanel();
    const status = panel.querySelector(`#${FILTER_STATUS_ID}`);
    if (!status) {
      return;
    }

    const figures = getAllFigures();
    const visibleCount = figures.filter((figure) => {
      const item = getDisplayTarget(figure);
      return item ? !item.classList.contains(FILTER_HIDDEN_CLASS) : true;
    }).length;
    const totalCount = figures.length;

    const nextText = filterThreshold > 0
      ? `当前筛选：仅显示 >= ${filterThreshold} star · 显示 ${visibleCount}/${totalCount}`
      : `当前筛选：不过滤 · 显示 ${visibleCount}/${totalCount}`;

    if (status.textContent !== nextText) {
      status.textContent = nextText;
    }
  }

  function applyFilterToFigure(figure) {
    const item = getDisplayTarget(figure);
    if (!item) {
      return;
    }

    const shouldHide = getStarValueFromFigure(figure) < filterThreshold;
    item.classList.toggle(FILTER_HIDDEN_CLASS, shouldHide);
    item.setAttribute('data-whh-filter-hidden', shouldHide ? 'true' : 'false');
  }

  function applyFilterToFigures(figures) {
    figures.forEach((figure) => applyFilterToFigure(figure));
    updateFilterStatus();
  }

  function applyFilterToAllFigures() {
    applyFilterToFigures(getAllFigures());
  }

  function syncFilterInputValue() {
    const panel = ensureControlPanel();
    const input = panel.querySelector(`#${FILTER_INPUT_ID}`);
    if (input && input.value !== String(filterThreshold)) {
      input.value = String(filterThreshold);
    }
  }

  function setFilterThreshold(value) {
    window.clearTimeout(filterTimerId);
    filterTimerId = null;
    filterThreshold = normalizeThresholdValue(value);
    syncFilterInputValue();
    applyFilterToAllFigures();
  }

  function scheduleFilterThreshold(value) {
    window.clearTimeout(filterTimerId);
    filterTimerId = window.setTimeout(() => {
      setFilterThreshold(value);
    }, FILTER_DELAY_MS);
  }

  function sortLoadedThumbs() {
    const containers = getThumbContainers();
    if (!containers.length) {
      return;
    }

    containers.forEach((container) => {
      const items = Array.from(container.children).filter((item) => getFigureFromItem(item));
      const ranked = items.map((item, index) => {
        const figure = getFigureFromItem(item);

        return {
          item,
          index,
          starValue: getStarValueFromFigure(figure)
        };
      });

      ranked.sort((left, right) => right.starValue - left.starValue || left.index - right.index);
      ranked.forEach(({ item }) => container.appendChild(item));
    });

    updateFilterStatus();
  }

  function openPanel(panel) {
    window.clearTimeout(panelCloseTimerId);
    panelCloseTimerId = null;
    panel.classList.add(PANEL_OPEN_CLASS);
  }

  function closePanel(panel) {
    if (panel.matches(':focus-within')) {
      return;
    }

    panel.classList.remove(PANEL_OPEN_CLASS);
  }

  function schedulePanelClose(panel) {
    window.clearTimeout(panelCloseTimerId);
    panelCloseTimerId = window.setTimeout(() => {
      closePanel(panel);
    }, PANEL_CLOSE_DELAY_MS);
  }

  function ensureControlPanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) {
      return panel;
    }

    panel = document.createElement('section');
    panel.id = PANEL_ID;
    panel.setAttribute('aria-label', 'Wallhaven star tools');
    panel.innerHTML = `
      <div id="${HANDLE_ID}" aria-hidden="true">★筛</div>
      <div id="${BODY_ID}">
        <p class="whh-panel-title">Star 工具</p>
        <p class="whh-panel-copy">先筛，再排，手感会乖很多。</p>
        <button id="${BUTTON_ID}" type="button" title="按当前已加载图片的 star 数从高到低排序">Star 排序 ↓</button>
        <div class="whh-filter-row">
          <label for="${FILTER_INPUT_ID}">仅显示 &gt;= X star</label>
          <input id="${FILTER_INPUT_ID}" type="number" min="0" step="1" inputmode="numeric" value="0" placeholder="输入最小 star 数" />
        </div>
        <div id="${FILTER_STATUS_ID}">当前筛选：不过滤</div>
        <button id="${FILTER_RESET_ID}" type="button">清除筛选</button>
      </div>
    `;

    const sortButton = panel.querySelector(`#${BUTTON_ID}`);
    const filterInput = panel.querySelector(`#${FILTER_INPUT_ID}`);
    const resetButton = panel.querySelector(`#${FILTER_RESET_ID}`);

    panel.addEventListener('mouseenter', () => {
      openPanel(panel);
    });

    panel.addEventListener('mouseleave', () => {
      schedulePanelClose(panel);
    });

    panel.addEventListener('focusin', () => {
      openPanel(panel);
    });

    panel.addEventListener('focusout', () => {
      window.setTimeout(() => {
        closePanel(panel);
      }, 0);
    });

    sortButton.addEventListener('click', () => {
      sortLoadedThumbs();
    });

    filterInput.addEventListener('input', (event) => {
      scheduleFilterThreshold(event.currentTarget.value);
    });

    filterInput.addEventListener('blur', (event) => {
      setFilterThreshold(event.currentTarget.value);
    });

    resetButton.addEventListener('click', () => {
      setFilterThreshold(0);
    });

    document.body.appendChild(panel);
    return panel;
  }

  function updatePanelVisibility() {
    const panel = ensureControlPanel();
    panel.hidden = getThumbContainers().length === 0;
  }

  function processFigures(figures) {
    figures.forEach((figure) => ensureBadge(figure));
    applyFilterToFigures(figures);
    updatePanelVisibility();
  }

  function processExistingFigures() {
    processFigures(getAllFigures());
  }

  function observeThumbChanges() {
    const observer = new MutationObserver((mutations) => {
      const figures = [];

      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          figures.push(...getFigureFromNode(node));
        });
      });

      if (figures.length) {
        processFigures(figures);
        return;
      }

      updatePanelVisibility();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function init() {
    if (!document.body || !document.head) {
      return;
    }

    injectStyles();
    ensureControlPanel();
    processExistingFigures();
    observeThumbChanges();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
