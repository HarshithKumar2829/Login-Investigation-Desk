/**
 * Login Investigation Desk — Application State Store & Local Draft Persistence
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});
  const STORAGE_KEY = 'login_investigation_desk_v1';

  const DEFAULT_FILTERS = {
    dateFrom: '',
    dateTo: '',
    username: 'ALL',
    sourceIp: '',
    location: 'ALL',
    device: 'ALL',
    alertStatus: 'ALL',
    result: 'ALL',
    search: '',
  };

  function createInitialState() {
    const { cloneDeep } = LoginDesk.utils;
    const { BASELINE_EVENTS, DEFAULT_INVESTIGATIONS } = LoginDesk.data;
    const { DEFAULT_RULES, DEFAULT_ALERT_STATES } = LoginDesk.engine;

    return {
      activeView: 'dashboard',
      theme: 'dark',
      events: cloneDeep(BASELINE_EVENTS),
      rules: cloneDeep(DEFAULT_RULES),
      alertStates: cloneDeep(DEFAULT_ALERT_STATES),
      investigations: cloneDeep(DEFAULT_INVESTIGATIONS),
      activeInvestigationId: DEFAULT_INVESTIGATIONS[0].id,
      inspectedEventId: null,
      selectedEventIds: [],
      filters: cloneDeep(DEFAULT_FILTERS),
      sort: { field: 'timestamp', dir: 'desc' },
      alertQueueFilter: { status: 'ALL', severity: 'ALL', ruleId: 'ALL' },
      nextEventNumber: 1037,
      nextInvNumber: 2,
      lastSavedAt: null,
      loading: false,
      loadingLabel: '',
      errorBanner: null,
      exportPreview: null, // { filename, mimeType, format, content }
      simulationCursorIso: '2026-12-02T15:10:00Z',
    };
  }

  function loadPersistedState() {
    const base = createInitialState();
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      return {
        ...base,
        theme: parsed.theme === 'light' ? 'light' : 'dark',
        events: Array.isArray(parsed.events) && parsed.events.length > 0 ? parsed.events : base.events,
        rules: Array.isArray(parsed.rules) && parsed.rules.length > 0 ? parsed.rules : base.rules,
        alertStates: parsed.alertStates && typeof parsed.alertStates === 'object' ? parsed.alertStates : base.alertStates,
        investigations:
          Array.isArray(parsed.investigations) && parsed.investigations.length > 0
            ? parsed.investigations
            : base.investigations,
        activeInvestigationId: parsed.activeInvestigationId || base.activeInvestigationId,
        nextEventNumber: Number(parsed.nextEventNumber) || base.nextEventNumber,
        nextInvNumber: Number(parsed.nextInvNumber) || base.nextInvNumber,
        lastSavedAt: parsed.lastSavedAt || null,
        simulationCursorIso: parsed.simulationCursorIso || base.simulationCursorIso,
      };
    } catch (err) {
      base.errorBanner = `Could not restore saved local draft (${err.message}). Loaded baseline synthetic dataset.`;
      return base;
    }
  }

  let state = loadPersistedState();
  let derived = null;
  const listeners = new Set();

  function recompute() {
    const alerts = LoginDesk.engine.evaluateEvents(state.events, state.rules, state.alertStates);
    const eventsById = {};
    state.events.forEach((e) => {
      eventsById[e.id] = e;
    });
    const alertsById = {};
    const alertsByEventId = {};
    alerts.forEach((a) => {
      alertsById[a.id] = a;
      (a.triggeredEventIds || []).forEach((eid) => {
        alertsByEventId[eid] = alertsByEventId[eid] || [];
        alertsByEventId[eid].push(a);
      });
    });
    derived = { alerts, eventsById, alertsById, alertsByEventId };
  }

  recompute();

  function persistState() {
    try {
      const nowIso = new Date().toISOString();
      const payload = {
        theme: state.theme,
        events: state.events,
        rules: state.rules,
        alertStates: state.alertStates,
        investigations: state.investigations,
        activeInvestigationId: state.activeInvestigationId,
        nextEventNumber: state.nextEventNumber,
        nextInvNumber: state.nextInvNumber,
        lastSavedAt: nowIso,
        simulationCursorIso: state.simulationCursorIso,
      };
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      state.lastSavedAt = nowIso;
      return true;
    } catch (err) {
      state.errorBanner = `Local draft save failed: ${err.message}`;
      return false;
    }
  }

  function notify() {
    listeners.forEach((fn) => fn(state, derived));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function getDerived() {
    return derived;
  }

  function setView(view) {
    state.activeView = view;
    notify();
  }

  function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    persistState();
    notify();
  }

  function setErrorBanner(msg) {
    state.errorBanner = msg;
    notify();
  }

  function setFilter(key, value) {
    state.filters = { ...state.filters, [key]: value };
    // Validate custom date range
    if (state.filters.dateFrom && state.filters.dateTo && state.filters.dateFrom > state.filters.dateTo) {
      state.errorBanner = 'Invalid date range: "From" date cannot be later than "To" date.';
    } else if (state.errorBanner && state.errorBanner.startsWith('Invalid date range')) {
      state.errorBanner = null;
    }
    notify();
  }

  function resetFilters() {
    state.filters = LoginDesk.utils.cloneDeep(DEFAULT_FILTERS);
    if (state.errorBanner && state.errorBanner.startsWith('Invalid date range')) {
      state.errorBanner = null;
    }
    notify();
  }

  function setAlertQueueFilter(key, value) {
    state.alertQueueFilter = { ...state.alertQueueFilter, [key]: value };
    notify();
  }

  function toggleSort(field) {
    if (state.sort.field === field) {
      state.sort = { field, dir: state.sort.dir === 'asc' ? 'desc' : 'asc' };
    } else {
      state.sort = { field, dir: field === 'timestamp' ? 'desc' : 'asc' };
    }
    notify();
  }

  function inspectEvent(eventId) {
    state.inspectedEventId = eventId;
    notify();
  }

  function toggleEventSelection(eventId) {
    const set = new Set(state.selectedEventIds);
    if (set.has(eventId)) set.delete(eventId);
    else set.add(eventId);
    state.selectedEventIds = [...set];
    notify();
  }

  function setSelectedEventIds(ids) {
    state.selectedEventIds = [...new Set(ids)];
    notify();
  }

  function getRelatedEvents(eventId) {
    const target = derived.eventsById[eventId];
    if (!target) return [];
    return state.events
      .filter((e) => e.id !== target.id && (e.username === target.username || e.sourceIp === target.sourceIp))
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  function getFilteredEvents() {
    const f = state.filters;
    const searchLower = (f.search || '').trim().toLowerCase();
    const ipLower = (f.sourceIp || '').trim().toLowerCase();
    const invalidRange = f.dateFrom && f.dateTo && f.dateFrom > f.dateTo;

    const filtered = state.events.filter((evt) => {
      if (invalidRange) return false;
      if (f.dateFrom) {
        const evtDay = evt.timestamp.slice(0, 10);
        if (evtDay < f.dateFrom) return false;
      }
      if (f.dateTo) {
        const evtDay = evt.timestamp.slice(0, 10);
        if (evtDay > f.dateTo) return false;
      }
      if (f.username !== 'ALL' && evt.username !== f.username) return false;
      if (ipLower && !evt.sourceIp.toLowerCase().includes(ipLower)) return false;
      if (f.location !== 'ALL' && evt.location !== f.location) return false;
      if (f.device !== 'ALL' && evt.device !== f.device) return false;
      if (f.result !== 'ALL' && evt.result !== f.result) return false;

      if (f.alertStatus !== 'ALL') {
        const evtAlerts = derived.alertsByEventId[evt.id] || [];
        if (f.alertStatus === 'HAS_ALERT' && evtAlerts.length === 0) return false;
        if (f.alertStatus === 'NO_ALERT' && evtAlerts.length > 0) return false;
        if (['New', 'Investigating', 'Escalated', 'Closed'].includes(f.alertStatus)) {
          if (!evtAlerts.some((a) => a.status === f.alertStatus)) return false;
        }
      }

      if (searchLower) {
        const hay = [
          evt.id,
          evt.username,
          evt.sourceIp,
          evt.location,
          evt.device,
          evt.application,
          evt.result,
          evt.authMethod,
          evt.mfaDetail,
          evt.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }
      return true;
    });

    const { field, dir } = state.sort;
    const mult = dir === 'asc' ? 1 : -1;
    const sevRank = LoginDesk.utils.SEVERITY_META;

    filtered.sort((a, b) => {
      if (field === 'timestamp') {
        return (new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()) * mult;
      }
      if (field === 'severity') {
        const maxSev = (eid) => {
          const list = derived.alertsByEventId[eid] || [];
          return list.reduce((m, al) => Math.max(m, sevRank[al.severity]?.rank || 0), -1);
        };
        return (maxSev(a.id) - maxSev(b.id)) * mult;
      }
      const va = String(a[field] || '').toLowerCase();
      const vb = String(b[field] || '').toLowerCase();
      return va.localeCompare(vb) * mult;
    });

    return filtered;
  }

  function updateAlertStatus(alertId, status) {
    const prev = state.alertStates[alertId] || { status: 'New', notes: [] };
    state.alertStates = {
      ...state.alertStates,
      [alertId]: { ...prev, status },
    };
    recompute();
    persistState();
    notify();
  }

  function addAlertNote(alertId, noteText) {
    const trimmed = (noteText || '').trim();
    if (!trimmed) return;
    const prev = state.alertStates[alertId] || { status: 'New', notes: [] };
    state.alertStates = {
      ...state.alertStates,
      [alertId]: { ...prev, notes: [...(prev.notes || []), trimmed] },
    };
    recompute();
    persistState();
    notify();
  }

  function toggleRule(ruleId, enabled) {
    state.rules = state.rules.map((r) => (r.id === ruleId ? { ...r, enabled } : r));
    recompute();
    persistState();
    notify();
  }

  function updateRuleConfig(ruleId, patch) {
    state.rules = state.rules.map((r) => {
      if (r.id !== ruleId) return r;
      return {
        ...r,
        severity: patch.severity || r.severity,
        thresholds: { ...r.thresholds, ...(patch.thresholds || {}) },
      };
    });
    recompute();
    persistState();
    notify();
  }

  function resetRulesToDefault() {
    state.rules = LoginDesk.utils.cloneDeep(LoginDesk.engine.DEFAULT_RULES);
    recompute();
    persistState();
    notify();
  }

  function createInvestigationFromEvents(eventIds, options) {
    const opts = options || {};
    const validIds = [...new Set(eventIds)].filter((id) => Boolean(derived.eventsById[id]));
    if (validIds.length === 0) {
      state.errorBanner = 'Select at least one sign-in event before creating an investigation.';
      notify();
      return null;
    }

    let finalIds = [...validIds];
    if (opts.includeRelated) {
      validIds.forEach((eid) => {
        getRelatedEvents(eid).forEach((rel) => {
          if (!finalIds.includes(rel.id)) finalIds.push(rel.id);
        });
      });
    }

    const attached = finalIds
      .map((id) => derived.eventsById[id])
      .filter(Boolean)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const users = [...new Set(attached.map((e) => e.username))];
    const ips = [...new Set(attached.map((e) => e.sourceIp))];
    const linkedAlerts = [];
    attached.forEach((evt) => {
      (derived.alertsByEventId[evt.id] || []).forEach((al) => {
        if (!linkedAlerts.some((x) => x.id === al.id)) linkedAlerts.push(al);
      });
    });

    const highestSev = linkedAlerts.reduce((best, al) => {
      const rank = LoginDesk.utils.SEVERITY_META[al.severity]?.rank || 0;
      return rank > (LoginDesk.utils.SEVERITY_META[best]?.rank || 0) ? al.severity : best;
    }, 'Medium');

    const invId = `INV-2026-${String(state.nextInvNumber).padStart(3, '0')}`;
    state.nextInvNumber += 1;
    const nowIso = new Date().toISOString();

    const newInv = {
      id: invId,
      title: opts.title || `Sign-in Review — ${users.join(', ')} (${ips[0] || 'Multi-IP'})`,
      createdAt: nowIso,
      updatedAt: nowIso,
      analyst: 'SOC Analyst (Local Draft)',
      isExample: false,
      primaryUser: users[0] || '',
      primaryIp: ips[0] || '',
      eventIds: attached.map((e) => e.id),
      linkedAlertIds: linkedAlerts.map((a) => a.id),
      status: 'Investigating',
      severity: linkedAlerts.length > 0 ? highestSev : 'Low',
      confidence: 'Medium',
      disposition: 'Needs Review',
      summary: `Grouped ${attached.length} sign-in event(s) for ${users.join(', ')} spanning ${LoginDesk.utils.formatUtcTimestamp(attached[0].timestamp)} to ${LoginDesk.utils.formatUtcTimestamp(attached[attached.length - 1].timestamp)}. Assessment pending analyst verification.`,
      evidenceNotes: [],
      recommendedSteps: LoginDesk.exporter.generateRecommendedSteps(attached),
    };

    // Promote linked alerts from 'New' -> 'Investigating'
    linkedAlerts.forEach((al) => {
      if (al.status === 'New') {
        const prev = state.alertStates[al.id] || { status: 'New', notes: [] };
        state.alertStates[al.id] = { ...prev, status: 'Investigating' };
      }
    });

    state.investigations = [newInv, ...state.investigations];
    state.activeInvestigationId = newInv.id;
    state.selectedEventIds = [];
    state.inspectedEventId = null;
    state.activeView = 'investigation';
    state.errorBanner = null;
    recompute();
    persistState();
    notify();
    return newInv;
  }

  function setActiveInvestigation(invId) {
    state.activeInvestigationId = invId;
    notify();
  }

  function updateInvestigation(invId, patch, syncLinkedAlerts) {
    state.investigations = state.investigations.map((inv) => {
      if (inv.id !== invId) return inv;
      return {
        ...inv,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
    });

    if (syncLinkedAlerts && patch.status) {
      const target = state.investigations.find((i) => i.id === invId);
      if (target) {
        (target.linkedAlertIds || []).forEach((aid) => {
          const prev = state.alertStates[aid] || { status: 'New', notes: [] };
          state.alertStates[aid] = { ...prev, status: patch.status };
        });
      }
    }

    recompute();
    persistState();
    notify();
  }

  function addInvestigationNote(invId, text, author) {
    const trimmed = (text || '').trim();
    if (!trimmed) return;
    const note = {
      id: `NOTE-${Date.now()}`,
      timestamp: new Date().toISOString(),
      author: author || 'SOC Analyst',
      text: trimmed,
    };
    state.investigations = state.investigations.map((inv) =>
      inv.id === invId
        ? { ...inv, evidenceNotes: [...(inv.evidenceNotes || []), note], updatedAt: new Date().toISOString() }
        : inv
    );
    persistState();
    notify();
  }

  function toggleRecommendedStep(invId, stepId) {
    state.investigations = state.investigations.map((inv) => {
      if (inv.id !== invId) return inv;
      return {
        ...inv,
        recommendedSteps: (inv.recommendedSteps || []).map((s) =>
          s.id === stepId ? { ...s, completed: !s.completed } : s
        ),
        updatedAt: new Date().toISOString(),
      };
    });
    persistState();
    notify();
  }

  function toggleEventInInvestigation(invId, eventId) {
    state.investigations = state.investigations.map((inv) => {
      if (inv.id !== invId) return inv;
      const exists = inv.eventIds.includes(eventId);
      const nextEventIds = exists
        ? inv.eventIds.filter((id) => id !== eventId)
        : [...inv.eventIds, eventId];
      // Also link any alerts on added event
      const nextAlerts = new Set(inv.linkedAlertIds || []);
      if (!exists) {
        (derived.alertsByEventId[eventId] || []).forEach((al) => nextAlerts.add(al.id));
      }
      return {
        ...inv,
        eventIds: nextEventIds,
        linkedAlertIds: [...nextAlerts],
        updatedAt: new Date().toISOString(),
      };
    });
    persistState();
    notify();
  }

  function saveDraftExplicit() {
    const ok = persistState();
    notify();
    return ok;
  }

  function runSimulationScenario(scenarioKey, onDone) {
    state.loading = true;
    state.loadingLabel = `Simulating synthetic scenario (${scenarioKey})...`;
    notify();

    setTimeout(() => {
      const nextSeqFn = () => {
        const id = `EVT-${state.nextEventNumber}`;
        state.nextEventNumber += 1;
        return id;
      };
      const added = LoginDesk.data.generateScenarioEvents(
        scenarioKey,
        nextSeqFn,
        state.simulationCursorIso
      );
      // Advance simulation clock by 25 minutes for clean chronological progression
      const lastAddedMs = added.length
        ? new Date(added[added.length - 1].timestamp).getTime()
        : new Date(state.simulationCursorIso).getTime();
      state.simulationCursorIso = new Date(lastAddedMs + 15 * 60 * 1000).toISOString();

      state.events = [...state.events, ...added];
      state.loading = false;
      state.loadingLabel = '';
      recompute();
      persistState();
      notify();
      if (onDone) onDone(added);
    }, 220);
  }

  function resetAllSampleData(onDone) {
    state.loading = true;
    state.loadingLabel = 'Resetting synthetic dataset and baseline rules...';
    notify();

    setTimeout(() => {
      const currentTheme = state.theme;
      try {
        global.localStorage.removeItem(STORAGE_KEY);
      } catch (_) {
        // ignore
      }
      state = createInitialState();
      state.theme = currentTheme;
      recompute();
      persistState();
      notify();
      if (onDone) onDone();
    }, 220);
  }

  function openExportPreview(format, investigationId) {
    const inv = state.investigations.find((i) => i.id === investigationId);
    if (!inv) return;
    if (!inv.summary || !inv.summary.trim()) {
      state.errorBanner = 'Please provide an investigation summary before exporting.';
      notify();
      return;
    }

    let content = '';
    let mimeType = 'text/plain;charset=utf-8';
    let ext = 'txt';
    if (format === 'markdown') {
      content = LoginDesk.exporter.exportAsMarkdown(
        inv,
        derived.eventsById,
        derived.alertsById,
        derived.alertsByEventId
      );
      mimeType = 'text/markdown;charset=utf-8';
      ext = 'md';
    } else if (format === 'csv') {
      content = LoginDesk.exporter.exportAsCsv(inv, derived.eventsById);
      mimeType = 'text/csv;charset=utf-8';
      ext = 'csv';
    } else {
      content = LoginDesk.exporter.exportAsJson(
        inv,
        derived.eventsById,
        derived.alertsById,
        derived.alertsByEventId
      );
      mimeType = 'application/json;charset=utf-8';
      ext = 'json';
    }

    state.exportPreview = {
      format,
      filename: `${inv.id.toLowerCase()}-report.${ext}`,
      mimeType,
      content,
    };
    state.errorBanner = null;
    notify();
  }

  function closeExportPreview() {
    state.exportPreview = null;
    notify();
  }

  LoginDesk.store = {
    subscribe,
    getState,
    getDerived,
    setView,
    toggleTheme,
    setErrorBanner,
    setFilter,
    resetFilters,
    setAlertQueueFilter,
    toggleSort,
    inspectEvent,
    toggleEventSelection,
    setSelectedEventIds,
    getRelatedEvents,
    getFilteredEvents,
    updateAlertStatus,
    addAlertNote,
    toggleRule,
    updateRuleConfig,
    resetRulesToDefault,
    createInvestigationFromEvents,
    setActiveInvestigation,
    updateInvestigation,
    addInvestigationNote,
    toggleRecommendedStep,
    toggleEventInInvestigation,
    saveDraftExplicit,
    runSimulationScenario,
    resetAllSampleData,
    openExportPreview,
    closeExportPreview,
  };
})(window);
