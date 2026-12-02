/**
 * Login Investigation Desk — Main Application Controller
 * Connects store state, event delegation, chart hover interactions, and toast feedback.
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});

  let simulateRotationIndex = 0;
  const SIMULATE_ROTATION = ['brute_success', 'benign_travel', 'impossible_travel', 'ordinary', 'benign_device'];
  let toastTimer = null;

  function showToast(message) {
    const el = document.getElementById('toast-container');
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('visible');
    }, 3600);
  }

  /**
   * Preserve focus/selection across re-renders when user is actively typing in an input/textarea.
   */
  function captureFocusState() {
    const active = document.activeElement;
    if (!active || !active.tagName) return null;
    const tag = active.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') return null;

    const attrs = {};
    ['id', 'data-filter', 'data-inv-field', 'data-rule-thresh', 'data-alert-note-input'].forEach((attr) => {
      if (active.hasAttribute(attr)) attrs[attr] = active.getAttribute(attr);
    });
    if (Object.keys(attrs).length === 0) return null;

    return {
      attrs,
      selectionStart: typeof active.selectionStart === 'number' ? active.selectionStart : null,
      selectionEnd: typeof active.selectionEnd === 'number' ? active.selectionEnd : null,
    };
  }

  function restoreFocusState(snapshot) {
    if (!snapshot) return;
    const [attr, val] = Object.entries(snapshot.attrs)[0];
    const selector = `[${attr}="${CSS.escape(val)}"]`;
    const el = document.querySelector(selector);
    if (!el) return;
    el.focus({ preventScroll: true });
    if (
      snapshot.selectionStart !== null &&
      typeof el.setSelectionRange === 'function' &&
      el.type !== 'date' &&
      el.type !== 'number'
    ) {
      try {
        el.setSelectionRange(snapshot.selectionStart, snapshot.selectionEnd);
      } catch (_) {
        // ignore unsupported input types
      }
    }
  }

  function renderApp() {
    const state = LoginDesk.store.getState();
    const derived = LoginDesk.store.getDerived();
    const filteredEvents = LoginDesk.store.getFilteredEvents();

    // Sync theme on root element
    document.documentElement.setAttribute('data-theme', state.theme);

    const focusSnap = captureFocusState();

    // Navigation badge counts
    const openAlertsCount = derived.alerts.filter((a) => a.status !== 'Closed').length;
    const openInvCount = state.investigations.filter((i) => i.status !== 'Closed').length;

    const navItems = [
      { id: 'dashboard', label: 'Dashboard', badge: null },
      { id: 'events', label: 'Sign-in Events', badge: filteredEvents.length },
      { id: 'alerts', label: 'Alerts Queue', badge: openAlertsCount },
      { id: 'investigation', label: 'Investigation Workspace', badge: openInvCount },
      { id: 'rules', label: 'Detection Rules', badge: state.rules.filter((r) => r.enabled).length },
      { id: 'simulation', label: 'Simulation Lab', badge: null },
    ];

    const navEl = document.getElementById('main-nav');
    if (navEl) {
      navEl.innerHTML = navItems
        .map(
          (item) => `
          <button
            type="button"
            class="nav-tab ${state.activeView === item.id ? 'active' : ''}"
            data-nav="${item.id}"
            aria-current="${state.activeView === item.id ? 'page' : 'false'}"
          >
            <span>${item.label}</span>
            ${item.badge !== null ? `<span class="nav-badge">${item.badge}</span>` : ''}
          </button>
        `
        )
        .join('');
    }

    const themeBtn = document.getElementById('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.textContent = state.theme === 'dark' ? '☀ Light Mode' : '☾ Dark Cockpit';
    }

    // Error & Loading overlays
    const errorEl = document.getElementById('error-banner');
    if (errorEl) {
      if (state.errorBanner) {
        errorEl.innerHTML = `
          <span><strong>Notice:</strong> ${LoginDesk.utils.escapeHtml(state.errorBanner)}</span>
          <button type="button" class="btn btn-ghost btn-xs" data-action="dismiss-error">Dismiss</button>
        `;
        errorEl.hidden = false;
      } else {
        errorEl.hidden = true;
      }
    }

    const loadingEl = document.getElementById('loading-overlay');
    if (loadingEl) {
      loadingEl.hidden = !state.loading;
      const loadingTxt = document.getElementById('loading-text');
      if (loadingTxt) loadingTxt.textContent = state.loadingLabel || 'Updating synthetic telemetry...';
    }

    // Main content
    const mainEl = document.getElementById('app-main');
    if (mainEl) {
      let html = '';
      if (state.activeView === 'dashboard') {
        html = LoginDesk.views.renderDashboard(state, derived, filteredEvents);
      } else if (state.activeView === 'events') {
        html = LoginDesk.views.renderEventsView(state, derived, filteredEvents);
      } else if (state.activeView === 'alerts') {
        html = LoginDesk.views.renderAlertsView(state, derived);
      } else if (state.activeView === 'investigation') {
        html = LoginDesk.views.renderInvestigationView(state, derived);
      } else if (state.activeView === 'rules') {
        html = LoginDesk.views.renderRulesView(state, derived);
      } else if (state.activeView === 'simulation') {
        html = LoginDesk.views.renderSimulationView(state, derived);
      }
      mainEl.innerHTML = html;
    }

    // Drawer & Export Modal
    const overlayEl = document.getElementById('app-overlays');
    if (overlayEl) {
      overlayEl.innerHTML =
        LoginDesk.views.renderEventDrawer(state, derived) +
        LoginDesk.views.renderExportModal(state);
    }

    restoreFocusState(focusSnap);
    bindChartHover();
  }

  function bindChartHover() {
    const readout = document.getElementById('chart-hover-readout');
    if (!readout) return;
    document.querySelectorAll('.chart-bar-group').forEach((g) => {
      const msg = g.getAttribute('data-tooltip');
      const show = () => {
        if (msg) readout.textContent = msg;
      };
      g.addEventListener('mouseenter', show);
      g.addEventListener('focus', show);
    });
  }

  function handleGlobalClick(e) {
    const target = e.target;
    if (!target) return;

    const navBtn = target.closest('[data-nav]');
    if (navBtn) {
      LoginDesk.store.setView(navBtn.getAttribute('data-nav'));
      return;
    }

    const inspectBtn = target.closest('[data-inspect-event]');
    if (inspectBtn) {
      LoginDesk.store.inspectEvent(inspectBtn.getAttribute('data-inspect-event'));
      return;
    }

    const filterUserBtn = target.closest('[data-filter-user]');
    if (filterUserBtn) {
      LoginDesk.store.setFilter('username', filterUserBtn.getAttribute('data-filter-user'));
      LoginDesk.store.setView('events');
      return;
    }

    const sortBtn = target.closest('[data-sort]');
    if (sortBtn) {
      LoginDesk.store.toggleSort(sortBtn.getAttribute('data-sort'));
      return;
    }

    const quickResBtn = target.closest('[data-quick-result]');
    if (quickResBtn) {
      LoginDesk.store.setFilter('result', quickResBtn.getAttribute('data-quick-result'));
      return;
    }

    const invAlertBtn = target.closest('[data-investigate-alert]');
    if (invAlertBtn) {
      const aid = invAlertBtn.getAttribute('data-investigate-alert');
      const derived = LoginDesk.store.getDerived();
      const alert = derived.alertsById[aid];
      if (!alert) return;
      // If an existing investigation already links this alert, open it; otherwise create new
      const existing = LoginDesk.store
        .getState()
        .investigations.find((inv) => (inv.linkedAlertIds || []).includes(aid));
      if (existing) {
        LoginDesk.store.setActiveInvestigation(existing.id);
        LoginDesk.store.setView('investigation');
        showToast(`Opened ${existing.id}`);
      } else {
        const inv = LoginDesk.store.createInvestigationFromEvents(alert.triggeredEventIds, {
          includeRelated: true,
          title: `${alert.ruleId}: ${alert.title}`,
        });
        if (inv) showToast(`Created ${inv.id} from alert ${aid}`);
      }
      return;
    }

    const createFromEvtBtn = target.closest('[data-create-inv-event]');
    if (createFromEvtBtn) {
      const eid = createFromEvtBtn.getAttribute('data-create-inv-event');
      const inv = LoginDesk.store.createInvestigationFromEvents([eid], { includeRelated: true });
      if (inv) showToast(`Created ${inv.id} with related events`);
      return;
    }

    const attachActiveBtn = target.closest('[data-attach-to-active]');
    if (attachActiveBtn) {
      const eid = attachActiveBtn.getAttribute('data-attach-to-active');
      const activeId = LoginDesk.store.getState().activeInvestigationId;
      if (activeId) {
        LoginDesk.store.toggleEventInInvestigation(activeId, eid);
        showToast(`Updated events in ${activeId}`);
      }
      return;
    }

    const toggleInvEvtBtn = target.closest('[data-toggle-inv-event]');
    if (toggleInvEvtBtn) {
      const eid = toggleInvEvtBtn.getAttribute('data-toggle-inv-event');
      const activeId = LoginDesk.store.getState().activeInvestigationId;
      if (activeId) {
        LoginDesk.store.toggleEventInInvestigation(activeId, eid);
      }
      return;
    }

    const addAlertNoteBtn = target.closest('[data-add-alert-note]');
    if (addAlertNoteBtn) {
      const aid = addAlertNoteBtn.getAttribute('data-add-alert-note');
      const input = document.querySelector(`[data-alert-note-input="${CSS.escape(aid)}"]`);
      if (input && input.value.trim()) {
        LoginDesk.store.addAlertNote(aid, input.value);
        input.value = '';
        showToast(`Added note to ${aid}`);
      }
      return;
    }

    const exportBtn = target.closest('[data-export-format]');
    if (exportBtn) {
      const fmt = exportBtn.getAttribute('data-export-format');
      const invId = exportBtn.getAttribute('data-inv-id');
      LoginDesk.store.openExportPreview(fmt, invId);
      return;
    }

    const scenarioBtn = target.closest('[data-run-scenario]');
    if (scenarioBtn) {
      const key = scenarioBtn.getAttribute('data-run-scenario');
      LoginDesk.store.runSimulationScenario(key, (added) => {
        showToast(`Simulated ${added.length} fictional event(s) for "${key}".`);
      });
      return;
    }

    const actionEl = target.closest('[data-action]');
    if (actionEl) {
      const action = actionEl.getAttribute('data-action');
      if (action === 'simulate-activity') {
        const key = SIMULATE_ROTATION[simulateRotationIndex % SIMULATE_ROTATION.length];
        simulateRotationIndex += 1;
        LoginDesk.store.runSimulationScenario(key, (added) => {
          showToast(`Simulated ${added.length} synthetic event(s) [${key}] — dashboard updated.`);
        });
      } else if (action === 'reset-all') {
        LoginDesk.store.resetAllSampleData(() => {
          simulateRotationIndex = 0;
          showToast('Reset synthetic dataset, rules, and example investigation.');
        });
      } else if (action === 'reset-filters') {
        LoginDesk.store.resetFilters();
      } else if (action === 'toggle-theme') {
        LoginDesk.store.toggleTheme();
      } else if (action === 'dismiss-error') {
        LoginDesk.store.setErrorBanner(null);
      } else if (action === 'close-drawer') {
        if (actionEl.classList.contains('drawer-backdrop') && target !== actionEl) return;
        LoginDesk.store.inspectEvent(null);
      } else if (action === 'close-export') {
        if (actionEl.classList.contains('modal-backdrop') && target !== actionEl) return;
        LoginDesk.store.closeExportPreview();
      } else if (action === 'create-inv-selected') {
        const ids = LoginDesk.store.getState().selectedEventIds;
        const inv = LoginDesk.store.createInvestigationFromEvents(ids, { includeRelated: true });
        if (inv) showToast(`Created ${inv.id} from ${ids.length} selected event(s).`);
      } else if (action === 'save-draft') {
        if (LoginDesk.store.saveDraftExplicit()) {
          showToast('Investigation draft saved locally in browser storage.');
        }
      } else if (action === 'add-inv-note') {
        const noteBox = document.getElementById('new-inv-note');
        const activeId = LoginDesk.store.getState().activeInvestigationId;
        if (noteBox && noteBox.value.trim() && activeId) {
          LoginDesk.store.addInvestigationNote(activeId, noteBox.value);
          noteBox.value = '';
          showToast('Timestamped note added to investigation.');
        }
      } else if (action === 'reset-rules') {
        LoginDesk.store.resetRulesToDefault();
        showToast('Detection rules and thresholds reset to defaults.');
      } else if (action === 'download-export') {
        const ep = LoginDesk.store.getState().exportPreview;
        if (ep) {
          LoginDesk.exporter.triggerDownload(ep.filename, ep.content, ep.mimeType);
          showToast(`Downloaded ${ep.filename}`);
        }
      } else if (action === 'copy-export') {
        const ep = LoginDesk.store.getState().exportPreview;
        if (ep && navigator.clipboard) {
          navigator.clipboard.writeText(ep.content).then(
            () => showToast(`Copied ${ep.format.toUpperCase()} export to clipboard.`),
            () => showToast('Clipboard permission unavailable; use Download button instead.')
          );
        }
      }
      return;
    }

    // Clicking on an event row (not on checkbox/button) opens detail drawer
    const rowEl = target.closest('[data-row-event]');
    if (rowEl && !target.closest('input') && !target.closest('button')) {
      LoginDesk.store.inspectEvent(rowEl.getAttribute('data-row-event'));
    }
  }

  function handleGlobalInput(e) {
    const target = e.target;
    if (!target) return;

    if (target.hasAttribute('data-filter')) {
      const key = target.getAttribute('data-filter');
      LoginDesk.store.setFilter(key, target.value);
      return;
    }

    if (target.hasAttribute('data-inv-field')) {
      const field = target.getAttribute('data-inv-field');
      const activeId = LoginDesk.store.getState().activeInvestigationId;
      if (activeId) {
        const syncAlerts = field === 'status';
        LoginDesk.store.updateInvestigation(activeId, { [field]: target.value }, syncAlerts);
      }
      return;
    }

    if (target.hasAttribute('data-rule-thresh')) {
      const [ruleId, key] = target.getAttribute('data-rule-thresh').split(':');
      const numVal = Number(target.value);
      if (!Number.isNaN(numVal)) {
        LoginDesk.store.updateRuleConfig(ruleId, { thresholds: { [key]: numVal } });
      }
    }
  }

  function handleGlobalChange(e) {
    const target = e.target;
    if (!target) return;

    if (target.hasAttribute('data-select-event')) {
      LoginDesk.store.toggleEventSelection(target.getAttribute('data-select-event'));
      return;
    }

    if (target.getAttribute('data-action') === 'toggle-select-all') {
      const filtered = LoginDesk.store.getFilteredEvents();
      if (target.checked) {
        LoginDesk.store.setSelectedEventIds(filtered.map((ev) => ev.id));
      } else {
        LoginDesk.store.setSelectedEventIds([]);
      }
      return;
    }

    if (target.hasAttribute('data-alert-filter')) {
      LoginDesk.store.setAlertQueueFilter(target.getAttribute('data-alert-filter'), target.value);
      return;
    }

    if (target.hasAttribute('data-alert-status')) {
      const aid = target.getAttribute('data-alert-status');
      LoginDesk.store.updateAlertStatus(aid, target.value);
      showToast(`Alert ${aid} status updated to ${target.value}`);
      return;
    }

    if (target.getAttribute('data-action') === 'select-investigation') {
      LoginDesk.store.setActiveInvestigation(target.value);
      return;
    }

    if (target.hasAttribute('data-toggle-step')) {
      const activeId = LoginDesk.store.getState().activeInvestigationId;
      if (activeId) {
        LoginDesk.store.toggleRecommendedStep(activeId, target.getAttribute('data-toggle-step'));
      }
      return;
    }

    if (target.hasAttribute('data-toggle-rule')) {
      const rid = target.getAttribute('data-toggle-rule');
      LoginDesk.store.toggleRule(rid, target.checked);
      showToast(`Rule ${rid} ${target.checked ? 'enabled' : 'disabled'}.`);
      return;
    }

    if (target.hasAttribute('data-rule-sev')) {
      const rid = target.getAttribute('data-rule-sev');
      LoginDesk.store.updateRuleConfig(rid, { severity: target.value });
      return;
    }

    if (target.hasAttribute('data-rule-bool')) {
      const [rid, key] = target.getAttribute('data-rule-bool').split(':');
      LoginDesk.store.updateRuleConfig(rid, { thresholds: { [key]: target.checked } });
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      const state = LoginDesk.store.getState();
      if (state.exportPreview) {
        LoginDesk.store.closeExportPreview();
      } else if (state.inspectedEventId) {
        LoginDesk.store.inspectEvent(null);
      }
    }
  }

  function init() {
    LoginDesk.store.subscribe(renderApp);
    document.addEventListener('click', handleGlobalClick);
    document.addEventListener('input', handleGlobalInput);
    document.addEventListener('change', handleGlobalChange);
    document.addEventListener('keydown', handleKeyDown);
    renderApp();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
