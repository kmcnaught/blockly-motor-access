/**
 * @license
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview Large-target pagination button for the Blockly toolbox flyout.
 * At high page zoom, the flyout may not fit all blocks. This button lets
 * single-click users (mouse/eye-gaze/switch) scroll the flyout a page at a time
 * and wrap back to the top. Hidden in grid modes.
 */

import * as Blockly from 'blockly/core';

const PAGE_FRACTION = 0.8; // scroll ~80% of view height per click so there's overlap

export interface FlyoutPaginationDeps {
  workspace: Blockly.WorkspaceSvg;
  isGridMode: boolean;
  isGridCodingMode: boolean;
}

let d: FlyoutPaginationDeps;
let btn: HTMLButtonElement | null = null;
let iconDown: HTMLSpanElement | null = null;
let iconTop: HTMLSpanElement | null = null;

/** True when the view bottom has reached the content bottom (nothing more to scroll). */
function isAtBottom(): boolean {
  const flyoutWs = d.workspace.getFlyout()?.getWorkspace();
  if (!flyoutWs) return false;
  const mm = flyoutWs.getMetricsManager();
  const view = mm.getViewMetrics();
  const content = mm.getContentMetrics();
  // Scrolling down moves the content up, so flyoutWs.scrollY becomes more negative.
  // "At bottom" = view.top + view.height has reached content.top + content.height.
  const viewBottom = view.top + view.height;
  const contentBottom = content.top + content.height;
  return viewBottom >= contentBottom - 1; // 1px tolerance
}

function overflowsView(): boolean {
  const flyoutWs = d.workspace.getFlyout()?.getWorkspace();
  if (!flyoutWs) return false;
  const mm = flyoutWs.getMetricsManager();
  const view = mm.getViewMetrics();
  const content = mm.getContentMetrics();
  return content.height > view.height + 1;
}

function scrollDownOnePage(): void {
  const flyout = d.workspace.getFlyout();
  const flyoutWs = flyout?.getWorkspace();
  if (!flyout || !flyoutWs || !overflowsView()) return;

  if (isAtBottom()) {
    flyout.scrollToStart();
    updateBtnVisual();
    return;
  }

  // Blockly: scrollY decreases as content scrolls up (view moves down).
  // workspace.scroll() clamps to content bounds for us.
  const view = flyoutWs.getMetricsManager().getViewMetrics();
  const page = Math.max(40, view.height * PAGE_FRACTION);
  flyoutWs.scroll(flyoutWs.scrollX, flyoutWs.scrollY - page);
  updateBtnVisual();
}

function updateBtnVisual(): void {
  if (!btn || !iconDown || !iconTop) return;
  // When sitting at the bottom, next click will wrap — show "back to top".
  if (isAtBottom()) {
    btn.classList.add('at-bottom');
    iconDown.hidden = true;
    iconTop.hidden = false;
  } else {
    btn.classList.remove('at-bottom');
    iconDown.hidden = false;
    iconTop.hidden = true;
  }
}

/** Reposition the button to sit at the bottom of the flyout column. */
function positionBtn(): void {
  if (!btn) return;
  const flyout = d.workspace.getFlyout();
  const w = flyout?.getWidth() ?? 0;
  btn.style.width = `${w}px`;
}

/**
 * Show/hide the pagination button based on current mode + flyout overflow.
 * Called by the layout pipeline each frame it runs.
 */
export function updateFlyoutPagination(): void {
  if (!btn) return;
  if (d.isGridMode || d.isGridCodingMode) {
    btn.hidden = true;
    return;
  }
  const flyout = d.workspace.getFlyout();
  if (!flyout || !flyout.isVisible() || !overflowsView()) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  positionBtn();
  updateBtnVisual();
}

/** Reset the flyout scroll to the top (e.g. after a toolbox swap). */
export function resetFlyoutScroll(): void {
  d.workspace.getFlyout()?.scrollToStart();
  updateBtnVisual();
}

export function initFlyoutPagination(deps: FlyoutPaginationDeps): void {
  d = deps;

  btn = document.getElementById('flyoutPaginateBtn') as HTMLButtonElement | null;
  if (!btn) return;
  iconDown = btn.querySelector('.flyout-paginate-icon-down') as HTMLSpanElement | null;
  iconTop = btn.querySelector('.flyout-paginate-icon-top') as HTMLSpanElement | null;

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    scrollDownOnePage();
  });

  // Keep in sync when the flyout's own scroll position changes (wheel, drag).
  const flyoutWs = d.workspace.getFlyout()?.getWorkspace();
  flyoutWs?.addChangeListener((ev) => {
    if (ev.type === Blockly.Events.VIEWPORT_CHANGE) updateBtnVisual();
  });
}
