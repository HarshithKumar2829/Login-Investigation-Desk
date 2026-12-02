/**
 * Login Investigation Desk — UI View Renderers
 * Clean modular rendering for Dashboard, Event Viewer, Alerts Queue,
 * Investigation Workspace, Detection Rules, Simulation Lab, Drawer & Modals.
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});

  function renderFilterBar(state) {
    const { escapeHtml } = LoginDesk.utils;
    const f = state.filters;
    const users = Object.keys(LoginDesk.data.FICTIONAL_USERS).sort();
    const locations = Object.keys(LoginDesk.data.FICTIONAL_LOCATIONS).sort();
    const devices = [...new Set(state.events.map((e) => e.device))].sort();

    const activeCount = [
      f.dateFrom,
      f.dateTo,
      f.username !== 'ALL' ? f.username : '',
      f.sourceIp,
      f.location !== 'ALL' ? f.location : '',
      f.device !== 'ALL' ? f.device : '',
      f.alertStatus !== 'ALL' ? f.alertStatus : '',
      f.result !== 'ALL' ? f.result : '',
      f.search,
    ].filter(Boolean).length;

    return `
      <section class="panel filter-panel" aria-label="Sign-in filters">
        <div class="panel-header compact">
          <div class="panel-title-group">
            <h2 class="panel-title">Filters</h2>
            ${
              activeCount > 0
                ? `<span class="pill pill-accent">${activeCount} active</span>`
                : '<span class="muted-text">Showing all synthetic telemetry</span>'
            }
          </div>
          <button type="button" class="btn btn-ghost btn-sm" data-action="reset-filters" ${activeCount === 0 ? 'disabled' : ''}>
            Clear filters
          </button>
        </div>
        <div class="filter-grid">
          <label class="field">
            <span class="field-label">From Date (UTC)</span>
            <input type="date" class="input" data-filter="dateFrom" value="${escapeHtml(f.dateFrom)}" />
          </label>
          <label class="field">
            <span class="field-label">To Date (UTC)</span>
            <input type="date" class="input" data-filter="dateTo" value="${escapeHtml(f.dateTo)}" />
          </label>
          <label class="field">
            <span class="field-label">Username</span>
            <select class="input" data-filter="username">
              <option value="ALL">All Users (${users.length})</option>
              ${users
                .map(
                  (u) =>
                    `<option value="${escapeHtml(u)}" ${f.username === u ? 'selected' : ''}>${escapeHtml(u)}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="field">
            <span class="field-label">Source IP (Reserved)</span>
            <input type="text" class="input mono" placeholder="e.g. 203.0.113" data-filter="sourceIp" value="${escapeHtml(f.sourceIp)}" />
          </label>
          <label class="field">
            <span class="field-label">Fictional Location</span>
            <select class="input" data-filter="location">
              <option value="ALL">All Locations</option>
              ${locations
                .map(
                  (loc) =>
                    `<option value="${escapeHtml(loc)}" ${f.location === loc ? 'selected' : ''}>${escapeHtml(loc)}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="field">
            <span class="field-label">Device</span>
            <select class="input" data-filter="device">
              <option value="ALL">All Devices</option>
              ${devices
                .map(
                  (dev) =>
                    `<option value="${escapeHtml(dev)}" ${f.device === dev ? 'selected' : ''}>${escapeHtml(dev)}</option>`
                )
                .join('')}
            </select>
          </label>
          <label class="field">
            <span class="field-label">Alert Status</span>
            <select class="input" data-filter="alertStatus">
              <option value="ALL" ${f.alertStatus === 'ALL' ? 'selected' : ''}>All Events</option>
              <option value="HAS_ALERT" ${f.alertStatus === 'HAS_ALERT' ? 'selected' : ''}>Has Any Alert</option>
              <option value="NO_ALERT" ${f.alertStatus === 'NO_ALERT' ? 'selected' : ''}>No Alerts</option>
              <option value="New" ${f.alertStatus === 'New' ? 'selected' : ''}>Alert: New</option>
              <option value="Investigating" ${f.alertStatus === 'Investigating' ? 'selected' : ''}>Alert: Investigating</option>
              <option value="Escalated" ${f.alertStatus === 'Escalated' ? 'selected' : ''}>Alert: Escalated</option>
              <option value="Closed" ${f.alertStatus === 'Closed' ? 'selected' : ''}>Alert: Closed</option>
            </select>
          </label>
        </div>
      </section>
    `;
  }

  function renderDashboard(state, derived, filteredEvents) {
    const { escapeHtml, formatShortTime, renderSeverityBadge, renderStatusBadge } = LoginDesk.utils;

    const totalSignIns = filteredEvents.length;
    const failedSignIns = filteredEvents.filter((e) => e.result !== 'Success').length;
    const failurePct = totalSignIns > 0 ? Math.round((failedSignIns / totalSignIns) * 100) : 0;

    // Scope alerts to filtered events when filters are applied, otherwise show all alerts
    const filteredIds = new Set(filteredEvents.map((e) => e.id));
    const scopedAlerts = derived.alerts.filter((a) =>
      a.triggeredEventIds.some((eid) => filteredIds.has(eid))
    );
    const activeScopedAlerts = scopedAlerts.filter((a) => a.status !== 'Closed');
    const usersWithAlerts = new Set(activeScopedAlerts.map((a) => a.username));
    const highSeverityAlerts = activeScopedAlerts.filter(
      (a) => a.severity === 'High' || a.severity === 'Critical'
    );
    const openInvestigations = state.investigations.filter((inv) => inv.status !== 'Closed');
    const simulatedCount = filteredEvents.filter((e) => e.simulated).length;

    // Group users with active alerts for quick summary
    const userAlertCounts = {};
    activeScopedAlerts.forEach((a) => {
      userAlertCounts[a.username] = userAlertCounts[a.username] || { count: 0, maxSev: 'Low', possibleBenign: 0 };
      userAlertCounts[a.username].count += 1;
      if (a.possibleBenign) userAlertCounts[a.username].possibleBenign += 1;
      if (
        (LoginDesk.utils.SEVERITY_META[a.severity]?.rank || 0) >
        (LoginDesk.utils.SEVERITY_META[userAlertCounts[a.username].maxSev]?.rank || 0)
      ) {
        userAlertCounts[a.username].maxSev = a.severity;
      }
    });

    return `
      <div class="view-stack">
        ${renderFilterBar(state)}

        <section class="kpi-grid" aria-label="Security operations summary metrics">
          <article class="kpi-card">
            <div class="kpi-label">Total Sign-ins</div>
            <div class="kpi-value" data-testid="kpi-total">${totalSignIns}</div>
            <div class="kpi-meta">${simulatedCount > 0 ? `${simulatedCount} simulated in scope` : 'Synthetic baseline scope'}</div>
          </article>
          <article class="kpi-card kpi-warn">
            <div class="kpi-label">Failed Sign-ins</div>
            <div class="kpi-value" data-testid="kpi-failed">${failedSignIns}</div>
            <div class="kpi-meta">${failurePct}% failure / block rate</div>
          </article>
          <article class="kpi-card">
            <div class="kpi-label">Users with Alerts</div>
            <div class="kpi-value" data-testid="kpi-users-alerts">${usersWithAlerts.size}</div>
            <div class="kpi-meta">${activeScopedAlerts.length} open alert(s) in scope</div>
          </article>
          <article class="kpi-card">
            <div class="kpi-label">Open Investigations</div>
            <div class="kpi-value" data-testid="kpi-open-inv">${openInvestigations.length}</div>
            <div class="kpi-meta">${state.investigations.length} total case(s)</div>
          </article>
          <article class="kpi-card kpi-danger">
            <div class="kpi-label">High-Severity Alerts</div>
            <div class="kpi-value" data-testid="kpi-high-alerts">${highSeverityAlerts.length}</div>
            <div class="kpi-meta">High / Critical unclosed alerts</div>
          </article>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Sign-in Activity Over Time</h2>
              <p class="panel-subtitle">Chronological distribution of successful, failed, and alerted synthetic sign-ins (UTC).</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-nav="events">
              Open Event Viewer →
            </button>
          </div>
          ${LoginDesk.chart.renderActivityChart(filteredEvents, derived.alertsByEventId)}
        </section>

        <div class="dashboard-two-col">
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Recent Detection Alerts</h2>
                <p class="panel-subtitle">Click an event to inspect telemetry or triage directly.</p>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" data-nav="alerts">View All Alerts</button>
            </div>
            ${
              scopedAlerts.length === 0
                ? `<div class="empty-state compact-empty"><p class="empty-title">No alerts in current filter scope</p><p class="empty-subtitle">Try clearing filters or running a suspicious simulation scenario.</p></div>`
                : `<div class="mini-list">
                    ${scopedAlerts
                      .slice(0, 6)
                      .map(
                        (al) => `
                        <div class="mini-card">
                          <div class="mini-card-top">
                            <div class="badge-row">
                              ${renderSeverityBadge(al.severity)}
                              ${renderStatusBadge(al.status)}
                              ${al.possibleBenign ? '<span class="pill pill-info">Benign Lookalike Context</span>' : ''}
                              ${al.simulated ? '<span class="pill pill-sim">SIMULATED</span>' : ''}
                            </div>
                            <span class="mono muted-text">${escapeHtml(formatShortTime(al.createdAt))} UTC</span>
                          </div>
                          <div class="mini-card-title">${escapeHtml(al.title)}</div>
                          <p class="mini-card-desc">${escapeHtml(al.explanation)}</p>
                          <div class="mini-card-actions">
                            <button type="button" class="btn btn-ghost btn-xs" data-inspect-event="${escapeHtml(al.primaryEventId)}">
                              Inspect ${escapeHtml(al.primaryEventId)}
                            </button>
                            <button type="button" class="btn btn-secondary btn-xs" data-investigate-alert="${escapeHtml(al.id)}">
                              Investigate
                            </button>
                          </div>
                        </div>
                      `
                      )
                      .join('')}
                  </div>`
            }
          </section>

          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Users with Active Alerts</h2>
                <p class="panel-subtitle">Fictional accounts flagged by enabled detection rules.</p>
              </div>
              <button type="button" class="btn btn-ghost btn-sm" data-nav="rules">Tune Rules</button>
            </div>
            ${
              Object.keys(userAlertCounts).length === 0
                ? `<div class="empty-state compact-empty"><p class="empty-title">No users with active alerts</p><p class="empty-subtitle">All alerts in scope are closed or disabled.</p></div>`
                : `<div class="user-summary-list">
                    ${Object.entries(userAlertCounts)
                      .map(([uname, info]) => {
                        const profile = LoginDesk.data.FICTIONAL_USERS[uname];
                        return `
                          <div class="user-row">
                            <div>
                              <div class="user-row-name">
                                <span class="mono">${escapeHtml(uname)}</span>
                                ${renderSeverityBadge(info.maxSev)}
                              </div>
                              <div class="muted-text small-text">
                                ${escapeHtml(profile ? profile.department : 'Synthetic User')} · Home: ${escapeHtml(profile ? profile.homeLocation : '—')}
                              </div>
                              ${
                                profile && (profile.travelAdvisory || profile.changeNote)
                                  ? `<div class="hint-text small-text">Context note: ${escapeHtml(profile.travelAdvisory || profile.changeNote)}</div>`
                                  : ''
                              }
                            </div>
                            <div class="user-row-right">
                              <span class="pill">${info.count} alert(s)</span>
                              <button type="button" class="btn btn-ghost btn-xs" data-filter-user="${escapeHtml(uname)}">
                                Filter Events
                              </button>
                            </div>
                          </div>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </section>
        </div>
      </div>
    `;
  }

  function renderEventsView(state, derived, filteredEvents) {
    const {
      escapeHtml,
      formatUtcTimestamp,
      renderResultBadge,
      renderSeverityBadge,
      renderStatusBadge,
    } = LoginDesk.utils;

    const selectedSet = new Set(state.selectedEventIds);
    const sortArrow = (field) => {
      if (state.sort.field !== field) return '<span class="sort-ind" aria-hidden="true">⇅</span>';
      return state.sort.dir === 'asc'
        ? '<span class="sort-ind active" aria-hidden="true">↑</span>'
        : '<span class="sort-ind active" aria-hidden="true">↓</span>';
    };

    const sevRank = LoginDesk.utils.SEVERITY_META;

    return `
      <div class="view-stack">
        ${renderFilterBar(state)}

        <section class="panel">
          <div class="events-toolbar">
            <div class="search-box-wrap">
              <label class="sr-only" for="event-search-input">Search sign-in events</label>
              <input
                id="event-search-input"
                type="search"
                class="input search-input"
                placeholder="Search event ID, username, IP, location, device, app, MFA detail..."
                data-filter="search"
                value="${escapeHtml(state.filters.search)}"
              />
            </div>

            <div class="result-pills" role="group" aria-label="Filter by sign-in result">
              ${['ALL', 'Success', 'Failure', 'MFA Challenge Failed']
                .map(
                  (res) => `
                  <button
                    type="button"
                    class="pill-btn ${state.filters.result === res ? 'active' : ''}"
                    data-quick-result="${escapeHtml(res)}"
                  >
                    ${escapeHtml(res === 'ALL' ? 'All Results' : res)}
                  </button>
                `
                )
                .join('')}
            </div>

            <div class="selection-bar">
              <span class="muted-text small-text">${selectedSet.size} selected</span>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-action="create-inv-selected"
                ${selectedSet.size === 0 ? 'disabled' : ''}
              >
                Create Investigation (${selectedSet.size})
              </button>
            </div>
          </div>

          ${
            filteredEvents.length === 0
              ? `
                <div class="empty-state" role="status">
                  <div class="empty-icon" aria-hidden="true">⌕</div>
                  <h3 class="empty-title">No matching sign-in events</h3>
                  <p class="empty-subtitle">No synthetic events match your current search or filter criteria.</p>
                  <button type="button" class="btn btn-secondary" data-action="reset-filters">Reset All Filters</button>
                </div>
              `
              : `
                <div class="table-scroll">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th class="col-check">
                          <input
                            type="checkbox"
                            aria-label="Select all visible events"
                            data-action="toggle-select-all"
                            ${filteredEvents.length > 0 && filteredEvents.every((e) => selectedSet.has(e.id)) ? 'checked' : ''}
                          />
                        </th>
                        <th><button type="button" class="th-sort" data-sort="timestamp">Timestamp (UTC) ${sortArrow('timestamp')}</button></th>
                        <th><button type="button" class="th-sort" data-sort="username">Username ${sortArrow('username')}</button></th>
                        <th><button type="button" class="th-sort" data-sort="sourceIp">Source IP ${sortArrow('sourceIp')}</button></th>
                        <th><button type="button" class="th-sort" data-sort="location">Location (Fictional) ${sortArrow('location')}</button></th>
                        <th><button type="button" class="th-sort" data-sort="device">Device ${sortArrow('device')}</button></th>
                        <th><button type="button" class="th-sort" data-sort="application">Application ${sortArrow('application')}</button></th>
                        <th><button type="button" class="th-sort" data-sort="result">Result ${sortArrow('result')}</button></th>
                        <th>Auth Method</th>
                        <th><button type="button" class="th-sort" data-sort="severity">Alert Signal ${sortArrow('severity')}</button></th>
                      </tr>
                    </thead>
                    <tbody>
                      ${filteredEvents
                        .map((evt) => {
                          const evtAlerts = derived.alertsByEventId[evt.id] || [];
                          const topAlert = evtAlerts.reduce((best, al) => {
                            if (!best) return al;
                            return (sevRank[al.severity]?.rank || 0) > (sevRank[best.severity]?.rank || 0)
                              ? al
                              : best;
                          }, null);
                          const isSelected = selectedSet.has(evt.id);

                          return `
                            <tr class="event-row ${isSelected ? 'row-selected' : ''} ${topAlert ? 'row-alerted' : ''}" data-row-event="${escapeHtml(evt.id)}">
                              <td class="col-check">
                                <input
                                  type="checkbox"
                                  aria-label="Select event ${escapeHtml(evt.id)}"
                                  data-select-event="${escapeHtml(evt.id)}"
                                  ${isSelected ? 'checked' : ''}
                                />
                              </td>
                              <td class="mono nowrap">
                                <button type="button" class="link-btn mono" data-inspect-event="${escapeHtml(evt.id)}">
                                  ${escapeHtml(formatUtcTimestamp(evt.timestamp))}
                                </button>
                                <div class="sub-id">
                                  <span class="mono">${escapeHtml(evt.id)}</span>
                                  ${evt.simulated ? '<span class="pill pill-sim">SIM</span>' : ''}
                                </div>
                              </td>
                              <td class="mono strong-text">${escapeHtml(evt.username)}</td>
                              <td class="mono nowrap">${escapeHtml(evt.sourceIp)}</td>
                              <td>${escapeHtml(evt.location)}</td>
                              <td>
                                <div class="device-cell">
                                  <span>${escapeHtml(evt.device)}</span>
                                  ${
                                    evt.deviceTrusted
                                      ? '<span class="tag-trusted">Managed</span>'
                                      : '<span class="tag-untrusted">Unrecognized</span>'
                                  }
                                </div>
                              </td>
                              <td>${escapeHtml(evt.application)}</td>
                              <td>${renderResultBadge(evt.result)}</td>
                              <td class="small-text">${escapeHtml(evt.authMethod)}</td>
                              <td>
                                ${
                                  topAlert
                                    ? `<div class="badge-stack">${renderSeverityBadge(topAlert.severity)}${renderStatusBadge(topAlert.status)}</div>`
                                    : '<span class="muted-text small-text">None</span>'
                                }
                              </td>
                            </tr>
                          `;
                        })
                        .join('')}
                    </tbody>
                  </table>
                </div>
                <div class="table-footer">
                  <span class="muted-text small-text">Showing ${filteredEvents.length} of ${state.events.length} synthetic sign-in events. Click any timestamp or row to inspect details &amp; related activity.</span>
                </div>
              `
          }
        </section>
      </div>
    `;
  }

  function renderEventDrawer(state, derived) {
    if (!state.inspectedEventId) return '';
    const evt = derived.eventsById[state.inspectedEventId];
    if (!evt) return '';

    const {
      escapeHtml,
      formatUtcTimestamp,
      renderResultBadge,
      renderSeverityBadge,
      renderStatusBadge,
    } = LoginDesk.utils;

    const evtAlerts = derived.alertsByEventId[evt.id] || [];
    const related = LoginDesk.store.getRelatedEvents(evt.id);
    const userProfile = LoginDesk.data.FICTIONAL_USERS[evt.username];
    const locMeta = LoginDesk.data.FICTIONAL_LOCATIONS[evt.location];
    const activeInv = state.investigations.find((i) => i.id === state.activeInvestigationId);

    return `
      <div class="drawer-backdrop" data-action="close-drawer">
        <aside class="detail-drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
          <div class="drawer-header">
            <div>
              <div class="badge-row">
                <span class="mono pill">${escapeHtml(evt.id)}</span>
                ${renderResultBadge(evt.result)}
                ${evt.simulated ? '<span class="pill pill-sim">SIMULATED EVENT</span>' : ''}
              </div>
              <h2 id="drawer-title" class="drawer-title">Sign-in Telemetry: ${escapeHtml(evt.username)}</h2>
              <p class="muted-text small-text">${escapeHtml(formatUtcTimestamp(evt.timestamp))}</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-action="close-drawer" aria-label="Close event details">✕ Close</button>
          </div>

          <div class="drawer-body">
            <div class="drawer-actions-bar">
              <button type="button" class="btn btn-primary btn-sm" data-create-inv-event="${escapeHtml(evt.id)}">
                Create Investigation (+ Related Events)
              </button>
              ${
                activeInv
                  ? `<button type="button" class="btn btn-secondary btn-sm" data-attach-to-active="${escapeHtml(evt.id)}">
                      ${activeInv.eventIds.includes(evt.id) ? `In ${escapeHtml(activeInv.id)} ✓` : `Add to ${escapeHtml(activeInv.id)}`}
                    </button>`
                  : ''
              }
            </div>

            <section class="drawer-section">
              <h3 class="section-heading">Event Attributes</h3>
              <dl class="kv-grid">
                <div><dt>Username</dt><dd class="mono">${escapeHtml(evt.username)} (${escapeHtml(userProfile ? userProfile.department : 'Synthetic')})</dd></div>
                <div><dt>Source IP</dt><dd class="mono">${escapeHtml(evt.sourceIp)} · ${escapeHtml(locMeta ? locMeta.asn : 'Reserved Range')}</dd></div>
                <div><dt>Location</dt><dd>${escapeHtml(evt.location)} ${userProfile && userProfile.homeLocation !== evt.location ? `<span class="tag-untrusted">Home: ${escapeHtml(userProfile.homeLocation)}</span>` : ''}</dd></div>
                <div><dt>Device</dt><dd>${escapeHtml(evt.device)} ${evt.deviceTrusted ? '<span class="tag-trusted">Managed</span>' : '<span class="tag-untrusted">Unrecognized</span>'}</dd></div>
                <div><dt>Application</dt><dd>${escapeHtml(evt.application)}</dd></div>
                <div><dt>Auth &amp; MFA</dt><dd>${escapeHtml(evt.authMethod)} — ${escapeHtml(evt.mfaDetail)}</dd></div>
                <div><dt>Session ID</dt><dd class="mono">${escapeHtml(evt.sessionId)}</dd></div>
                <div><dt>User Agent</dt><dd class="mono small-text">${escapeHtml(evt.userAgent)}</dd></div>
              </dl>
              ${evt.notes ? `<div class="callout callout-neutral"><strong>Telemetry Note:</strong> ${escapeHtml(evt.notes)}</div>` : ''}
              ${
                userProfile && (userProfile.travelAdvisory || userProfile.changeNote)
                  ? `<div class="callout callout-info"><strong>User Context (Synthetic Directory):</strong> ${escapeHtml(userProfile.travelAdvisory || userProfile.changeNote)}</div>`
                  : ''
              }
            </section>

            <section class="drawer-section">
              <h3 class="section-heading">Triggered Detection Alerts (${evtAlerts.length})</h3>
              ${
                evtAlerts.length === 0
                  ? '<p class="muted-text small-text">No enabled detection rules fired on this event.</p>'
                  : evtAlerts
                      .map(
                        (al) => `
                        <div class="alert-explain-card">
                          <div class="badge-row">
                            ${renderSeverityBadge(al.severity)}
                            ${renderStatusBadge(al.status)}
                            <span class="mono small-text">${escapeHtml(al.id)} (${escapeHtml(al.ruleId)})</span>
                          </div>
                          <div class="strong-text">${escapeHtml(al.ruleName)}</div>
                          <p class="small-text">${escapeHtml(al.explanation)}</p>
                          <div class="callout callout-info small-text"><strong>Benign Lookalike Check:</strong> ${escapeHtml(al.benignLookalikeNote)}</div>
                        </div>
                      `
                      )
                      .join('')
              }
            </section>

            <section class="drawer-section">
              <h3 class="section-heading">Related Events — Same User or Source IP (${related.length})</h3>
              ${
                related.length === 0
                  ? '<p class="muted-text small-text">No other events share this username or source IP.</p>'
                  : `<div class="related-list">
                      ${related
                        .map((rel) => {
                          const matchReasons = [];
                          if (rel.username === evt.username) matchReasons.push('Same User');
                          if (rel.sourceIp === evt.sourceIp) matchReasons.push('Same IP');
                          return `
                            <div class="related-item">
                              <div class="related-top">
                                <span class="mono small-text">${escapeHtml(rel.id)} · ${escapeHtml(formatUtcTimestamp(rel.timestamp))}</span>
                                <div class="badge-row">
                                  ${matchReasons.map((m) => `<span class="pill">${escapeHtml(m)}</span>`).join('')}
                                  ${renderResultBadge(rel.result)}
                                </div>
                              </div>
                              <div class="small-text">
                                <strong>${escapeHtml(rel.application)}</strong> via ${escapeHtml(rel.authMethod)} · ${escapeHtml(rel.sourceIp)} (${escapeHtml(rel.location)}) · ${escapeHtml(rel.device)}
                              </div>
                              <div class="related-actions">
                                <button type="button" class="btn btn-ghost btn-xs" data-inspect-event="${escapeHtml(rel.id)}">Open Event</button>
                              </div>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>`
              }
            </section>

            <section class="drawer-section">
              <details>
                <summary class="section-heading clickable">Raw Synthetic JSON Payload</summary>
                <pre class="code-block">${escapeHtml(JSON.stringify(evt, null, 2))}</pre>
              </details>
            </section>
          </div>
        </aside>
      </div>
    `;
  }

  function renderAlertsView(state, derived) {
    const { escapeHtml, formatUtcTimestamp, renderSeverityBadge, renderStatusBadge } = LoginDesk.utils;
    const af = state.alertQueueFilter;

    const filteredAlerts = derived.alerts.filter((al) => {
      if (af.status !== 'ALL' && al.status !== af.status) return false;
      if (af.severity !== 'ALL' && al.severity !== af.severity) return false;
      if (af.ruleId !== 'ALL' && al.ruleId !== af.ruleId) return false;
      return true;
    });

    return `
      <div class="view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Alerts Queue &amp; Explainability</h2>
              <p class="panel-subtitle">Every alert explains the exact observed events and threshold conditions that caused it.</p>
            </div>
            <div class="filter-inline">
              <label class="inline-field">
                <span class="field-label">Status</span>
                <select class="input input-sm" data-alert-filter="status">
                  <option value="ALL">All Statuses</option>
                  ${['New', 'Investigating', 'Escalated', 'Closed']
                    .map((s) => `<option value="${s}" ${af.status === s ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </label>
              <label class="inline-field">
                <span class="field-label">Severity</span>
                <select class="input input-sm" data-alert-filter="severity">
                  <option value="ALL">All Severities</option>
                  ${['Critical', 'High', 'Medium', 'Low']
                    .map((s) => `<option value="${s}" ${af.severity === s ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </label>
              <label class="inline-field">
                <span class="field-label">Rule</span>
                <select class="input input-sm" data-alert-filter="ruleId">
                  <option value="ALL">All Rules</option>
                  ${state.rules
                    .map((r) => `<option value="${r.id}" ${af.ruleId === r.id ? 'selected' : ''}>${r.id}: ${escapeHtml(r.name)}</option>`)
                    .join('')}
                </select>
              </label>
            </div>
          </div>

          ${
            filteredAlerts.length === 0
              ? `<div class="empty-state"><p class="empty-title">No alerts match the selected filters</p><p class="empty-subtitle">Try broadening status/severity filters or enable additional detection rules.</p></div>`
              : `<div class="alerts-list">
                  ${filteredAlerts
                    .map(
                      (al) => `
                      <article class="alert-card" data-alert-id="${escapeHtml(al.id)}">
                        <div class="alert-card-header">
                          <div class="badge-row">
                            ${renderSeverityBadge(al.severity)}
                            ${renderStatusBadge(al.status)}
                            <span class="mono pill">${escapeHtml(al.id)}</span>
                            <span class="pill">${escapeHtml(al.ruleId)}</span>
                            ${al.possibleBenign ? '<span class="pill pill-info">Possible Benign Lookalike</span>' : ''}
                            ${al.simulated ? '<span class="pill pill-sim">SIMULATED</span>' : ''}
                          </div>
                          <div class="alert-status-control">
                            <label class="inline-field">
                              <span class="field-label">Status</span>
                              <select class="input input-sm" data-alert-status="${escapeHtml(al.id)}">
                                ${['New', 'Investigating', 'Escalated', 'Closed']
                                  .map((st) => `<option value="${st}" ${al.status === st ? 'selected' : ''}>${st}</option>`)
                                  .join('')}
                              </select>
                            </label>
                          </div>
                        </div>

                        <h3 class="alert-card-title">${escapeHtml(al.title)}</h3>
                        <div class="muted-text small-text">
                          Detected at ${escapeHtml(formatUtcTimestamp(al.createdAt))} · User: <span class="mono">${escapeHtml(al.username)}</span> · IP: <span class="mono">${escapeHtml(al.sourceIp)}</span>
                        </div>

                        <div class="alert-explanation-box">
                          <strong>Why this triggered:</strong> ${escapeHtml(al.explanation)}
                          <ul class="signal-list">
                            ${al.signals.map((sig) => `<li>${escapeHtml(sig)}</li>`).join('')}
                          </ul>
                        </div>

                        <div class="callout callout-info small-text">
                          <strong>Benign Lookalike Guidance:</strong> ${escapeHtml(al.benignLookalikeNote)}
                        </div>

                        ${
                          al.notes && al.notes.length > 0
                            ? `<div class="alert-notes-list">
                                <strong>Analyst Notes:</strong>
                                <ul>${al.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
                              </div>`
                            : ''
                        }

                        <div class="alert-card-footer">
                          <div class="note-add-inline">
                            <input type="text" class="input input-sm" placeholder="Add alert triage note..." data-alert-note-input="${escapeHtml(al.id)}" />
                            <button type="button" class="btn btn-ghost btn-sm" data-add-alert-note="${escapeHtml(al.id)}">Add Note</button>
                          </div>
                          <div class="btn-group">
                            <button type="button" class="btn btn-ghost btn-sm" data-inspect-event="${escapeHtml(al.primaryEventId)}">
                              Inspect Event (${escapeHtml(al.primaryEventId)})
                            </button>
                            <button type="button" class="btn btn-primary btn-sm" data-investigate-alert="${escapeHtml(al.id)}">
                              Investigate in Workspace
                            </button>
                          </div>
                        </div>
                      </article>
                    `
                    )
                    .join('')}
                </div>`
          }
        </section>
      </div>
    `;
  }

  function renderInvestigationView(state, derived) {
    const {
      escapeHtml,
      formatUtcTimestamp,
      formatDurationMinutes,
      renderSeverityBadge,
      renderStatusBadge,
      renderResultBadge,
    } = LoginDesk.utils;

    const inv = state.investigations.find((i) => i.id === state.activeInvestigationId) || state.investigations[0];
    if (!inv) {
      return `
        <section class="panel empty-state">
          <h2 class="empty-title">No Investigations Yet</h2>
          <p class="empty-subtitle">Select sign-in events in the Event Viewer to start an investigation.</p>
          <button type="button" class="btn btn-primary" data-nav="events">Go to Sign-in Events</button>
        </section>
      `;
    }

    const { attachedEvents, items } = LoginDesk.exporter.extractObservedEvidence(
      inv,
      derived.eventsById,
      derived.alertsByEventId
    );
    const attachedSet = new Set(inv.eventIds || []);

    // Related contextual events not yet attached
    const candidateRelated = [];
    const seenRel = new Set();
    attachedEvents.forEach((evt) => {
      LoginDesk.store.getRelatedEvents(evt.id).forEach((rel) => {
        if (!attachedSet.has(rel.id) && !seenRel.has(rel.id)) {
          seenRel.add(rel.id);
          candidateRelated.push(rel);
        }
      });
    });

    const timelineEvents = [...attachedEvents, ...candidateRelated].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    const linkedAlerts = (inv.linkedAlertIds || []).map((id) => derived.alertsById[id]).filter(Boolean);

    return `
      <div class="view-stack">
        <section class="panel inv-switcher-bar">
          <div class="inv-switcher-left">
            <label class="inline-field">
              <span class="field-label">Active Investigation</span>
              <select class="input" data-action="select-investigation">
                ${state.investigations
                  .map(
                    (item) =>
                      `<option value="${escapeHtml(item.id)}" ${item.id === inv.id ? 'selected' : ''}>
                        ${escapeHtml(item.id)} — ${escapeHtml(item.title)} [${escapeHtml(item.status)}]${item.isExample ? ' ★ Example Report' : ''}
                      </option>`
                  )
                  .join('')}
              </select>
            </label>
            ${inv.isExample ? '<span class="pill pill-accent">Completed Example Investigation</span>' : ''}
          </div>
          <div class="btn-group">
            <button type="button" class="btn btn-secondary btn-sm" data-action="save-draft">
              Save Draft Locally
            </button>
            <button type="button" class="btn btn-ghost btn-sm" data-export-format="markdown" data-inv-id="${escapeHtml(inv.id)}">Export MD</button>
            <button type="button" class="btn btn-ghost btn-sm" data-export-format="csv" data-inv-id="${escapeHtml(inv.id)}">Export CSV</button>
            <button type="button" class="btn btn-ghost btn-sm" data-export-format="json" data-inv-id="${escapeHtml(inv.id)}">Export JSON</button>
          </div>
        </section>

        <div class="inv-layout">
          <!-- LEFT COLUMN: Chronological Timeline & Observed Evidence -->
          <div class="inv-col-main">
            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Chronological Event Timeline</h2>
                  <p class="panel-subtitle">Selected evidence events (${attachedEvents.length}) and nearby contextual events (${candidateRelated.length} unattached) sorted chronologically.</p>
                </div>
              </div>

              ${
                timelineEvents.length === 0
                  ? '<div class="empty-state compact-empty"><p class="empty-title">No events in timeline</p><p class="empty-subtitle">Attach events from the Sign-in Event Viewer.</p></div>'
                  : `<ol class="timeline-list">
                      ${timelineEvents
                        .map((evt, idx) => {
                          const isAttached = attachedSet.has(evt.id);
                          const prev = idx > 0 ? timelineEvents[idx - 1] : null;
                          const deltaMin = prev
                            ? (new Date(evt.timestamp).getTime() - new Date(prev.timestamp).getTime()) / 60000
                            : null;
                          const evtAlerts = derived.alertsByEventId[evt.id] || [];

                          return `
                            <li class="timeline-item ${isAttached ? 'tl-attached' : 'tl-context'}">
                              <div class="tl-marker" aria-hidden="true">${isAttached ? '●' : '○'}</div>
                              <div class="tl-content">
                                <div class="tl-top">
                                  <div class="badge-row">
                                    <span class="mono strong-text">${escapeHtml(evt.id)}</span>
                                    <span class="mono small-text">${escapeHtml(formatUtcTimestamp(evt.timestamp))}</span>
                                    ${deltaMin !== null ? `<span class="pill">+${escapeHtml(formatDurationMinutes(deltaMin))}</span>` : ''}
                                    ${
                                      isAttached
                                        ? '<span class="pill pill-accent">Selected Evidence</span>'
                                        : '<span class="pill">Related Context</span>'
                                    }
                                    ${renderResultBadge(evt.result)}
                                  </div>
                                  <button type="button" class="btn btn-ghost btn-xs" data-toggle-inv-event="${escapeHtml(evt.id)}">
                                    ${isAttached ? 'Detach' : '+ Attach to Case'}
                                  </button>
                                </div>
                                <div class="tl-details small-text">
                                  <strong>${escapeHtml(evt.username)}</strong> → <strong>${escapeHtml(evt.application)}</strong> via ${escapeHtml(evt.authMethod)}
                                  · IP <span class="mono">${escapeHtml(evt.sourceIp)}</span> (${escapeHtml(evt.location)})
                                  · Device: ${escapeHtml(evt.device)} (${evt.deviceTrusted ? 'Managed' : 'Unrecognized'})
                                </div>
                                <div class="muted-text small-text">MFA / Detail: ${escapeHtml(evt.mfaDetail)}</div>
                                ${
                                  evtAlerts.length > 0
                                    ? `<div class="tl-alerts">${evtAlerts.map((a) => renderSeverityBadge(a.severity) + ` <span class="small-text">${escapeHtml(a.ruleId)}: ${escapeHtml(a.ruleName)}</span>`).join(' ')}</div>`
                                    : ''
                                }
                              </div>
                            </li>
                          `;
                        })
                        .join('')}
                    </ol>`
              }
            </section>

            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Observed Evidence (Confirmed Telemetry Only)</h2>
                  <p class="panel-subtitle">Strict factual record of what was observed and when. Separate from analyst hypotheses or recommended steps.</p>
                </div>
              </div>
              ${
                items.length === 0
                  ? '<p class="muted-text small-text">Attach events above to populate factual observations.</p>'
                  : `<ul class="evidence-list">
                      ${items
                        .map(
                          (item) => `
                          <li class="evidence-item">
                            <div class="mono small-text strong-text">[${escapeHtml(item.formattedTime)}] · ${escapeHtml(item.eventId)}</div>
                            <div>${escapeHtml(item.observation)}</div>
                            <div class="muted-text small-text">MFA detail: ${escapeHtml(item.mfaDetail)}</div>
                          </li>
                        `
                        )
                        .join('')}
                    </ul>`
              }
              ${
                linkedAlerts.length > 0
                  ? `<div class="linked-alerts-box">
                      <h3 class="section-heading">Linked Detection Alerts (${linkedAlerts.length})</h3>
                      ${linkedAlerts
                        .map(
                          (a) => `<div class="linked-alert-row">${renderSeverityBadge(a.severity)} ${renderStatusBadge(a.status)} <span class="mono small-text">${escapeHtml(a.id)}</span> — <span class="small-text">${escapeHtml(a.explanation)}</span></div>`
                        )
                        .join('')}
                    </div>`
                  : ''
              }
            </section>
          </div>

          <!-- RIGHT COLUMN: Assessment Form & Recommended Next Steps -->
          <div class="inv-col-side">
            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Analyst Assessment</h2>
                  <p class="panel-subtitle">
                    ${state.lastSavedAt ? `Local draft saved ${escapeHtml(formatUtcTimestamp(state.lastSavedAt))}` : 'Changes auto-save to browser localStorage.'}
                  </p>
                </div>
                <div class="badge-row">
                  ${renderSeverityBadge(inv.severity)}
                  ${renderStatusBadge(inv.status)}
                </div>
              </div>

              <div class="form-stack">
                <label class="field">
                  <span class="field-label">Investigation Title</span>
                  <input type="text" class="input" data-inv-field="title" value="${escapeHtml(inv.title)}" />
                </label>

                <div class="form-two-col">
                  <label class="field">
                    <span class="field-label">Disposition</span>
                    <select class="input" data-inv-field="disposition">
                      ${['Undetermined', 'Needs Review', 'Benign', 'Suspected Account Compromise']
                        .map((d) => `<option value="${d}" ${inv.disposition === d ? 'selected' : ''}>${d}</option>`)
                        .join('')}
                    </select>
                  </label>
                  <label class="field">
                    <span class="field-label">Confidence Level</span>
                    <select class="input" data-inv-field="confidence">
                      ${['Low', 'Medium', 'High']
                        .map((c) => `<option value="${c}" ${inv.confidence === c ? 'selected' : ''}>${c}</option>`)
                        .join('')}
                    </select>
                  </label>
                  <label class="field">
                    <span class="field-label">Severity</span>
                    <select class="input" data-inv-field="severity">
                      ${['Low', 'Medium', 'High', 'Critical']
                        .map((s) => `<option value="${s}" ${inv.severity === s ? 'selected' : ''}>${s}</option>`)
                        .join('')}
                    </select>
                  </label>
                  <label class="field">
                    <span class="field-label">Case &amp; Alert Status</span>
                    <select class="input" data-inv-field="status">
                      ${['New', 'Investigating', 'Escalated', 'Closed']
                        .map((st) => `<option value="${st}" ${inv.status === st ? 'selected' : ''}>${st}</option>`)
                        .join('')}
                    </select>
                  </label>
                </div>

                <label class="field">
                  <span class="field-label">Evidence-Based Summary</span>
                  <textarea class="input textarea" rows="4" data-inv-field="summary">${escapeHtml(inv.summary)}</textarea>
                </label>

                <div class="notes-section">
                  <h3 class="section-heading">Investigation Notes (${(inv.evidenceNotes || []).length})</h3>
                  ${
                    (inv.evidenceNotes || []).length === 0
                      ? '<p class="muted-text small-text">No timestamped analyst notes yet.</p>'
                      : `<ul class="notes-list">
                          ${inv.evidenceNotes
                            .map(
                              (n) => `
                              <li class="note-item">
                                <div class="mono small-text muted-text">${escapeHtml(formatUtcTimestamp(n.timestamp))} · ${escapeHtml(n.author)}</div>
                                <div>${escapeHtml(n.text)}</div>
                              </li>
                            `
                            )
                            .join('')}
                        </ul>`
                  }
                  <div class="note-composer">
                    <textarea id="new-inv-note" class="input textarea" rows="2" placeholder="Document factual observations, user outreach results, or rationale..."></textarea>
                    <button type="button" class="btn btn-secondary btn-sm" data-action="add-inv-note">Add Timestamped Note</button>
                  </div>
                </div>
              </div>
            </section>

            <section class="panel advisory-panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Recommended Investigation Steps</h2>
                  <p class="panel-subtitle">Advisory verification checklist — distinct from confirmed findings. Do not treat as proof of compromise.</p>
                </div>
                <span class="pill pill-info">Advisory Only</span>
              </div>
              <ul class="steps-checklist">
                ${(inv.recommendedSteps || [])
                  .map(
                    (step) => `
                    <li class="step-check-item ${step.completed ? 'step-done' : ''}">
                      <label class="checkbox-label">
                        <input type="checkbox" data-toggle-step="${escapeHtml(step.id)}" ${step.completed ? 'checked' : ''} />
                        <span>${escapeHtml(step.text)}</span>
                      </label>
                    </li>
                  `
                  )
                  .join('')}
              </ul>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  function renderRulesView(state, derived) {
    const { escapeHtml, renderSeverityBadge } = LoginDesk.utils;

    const countsByRule = {};
    derived.alerts.forEach((a) => {
      countsByRule[a.ruleId] = (countsByRule[a.ruleId] || 0) + 1;
    });

    return `
      <div class="view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Configurable Detection Logic &amp; Thresholds</h2>
              <p class="panel-subtitle">Enable/disable rules and adjust thresholds. Alerts re-evaluate immediately across all synthetic events.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-action="reset-rules">
              Reset Rules to Defaults
            </button>
          </div>

          <div class="rules-grid">
            ${state.rules
              .map((rule) => {
                const matchCount = countsByRule[rule.id] || 0;
                return `
                  <article class="rule-card ${rule.enabled ? '' : 'rule-disabled'}">
                    <div class="rule-card-top">
                      <div class="badge-row">
                        <span class="mono pill">${escapeHtml(rule.id)}</span>
                        ${renderSeverityBadge(rule.severity)}
                        <span class="pill">${matchCount} alert(s) active</span>
                      </div>
                      <label class="toggle-switch">
                        <input type="checkbox" data-toggle-rule="${escapeHtml(rule.id)}" ${rule.enabled ? 'checked' : ''} />
                        <span>${rule.enabled ? 'Enabled' : 'Disabled'}</span>
                      </label>
                    </div>

                    <h3 class="rule-title">${escapeHtml(rule.name)}</h3>
                    <p class="muted-text small-text">${escapeHtml(rule.description)}</p>

                    <div class="rule-controls">
                      <label class="field">
                        <span class="field-label">Alert Severity</span>
                        <select class="input input-sm" data-rule-sev="${escapeHtml(rule.id)}">
                          ${['Low', 'Medium', 'High', 'Critical']
                            .map((s) => `<option value="${s}" ${rule.severity === s ? 'selected' : ''}>${s}</option>`)
                            .join('')}
                        </select>
                      </label>
                      ${renderRuleThresholdInputs(rule)}
                    </div>

                    <div class="callout callout-info small-text">
                      <strong>Benign Lookalike Guidance:</strong> ${escapeHtml(rule.benignLookalikeGuidance)}
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        </section>
      </div>
    `;
  }

  function renderRuleThresholdInputs(rule) {
    const t = rule.thresholds || {};
    if (rule.id === 'R1') {
      return `
        <label class="field">
          <span class="field-label">Off-Hours Start (UTC 0–23)</span>
          <input type="number" min="0" max="23" class="input input-sm" data-rule-thresh="R1:offHoursStartUtc" value="${t.offHoursStartUtc}" />
        </label>
        <label class="field">
          <span class="field-label">Off-Hours End (UTC 0–23)</span>
          <input type="number" min="0" max="23" class="input input-sm" data-rule-thresh="R1:offHoursEndUtc" value="${t.offHoursEndUtc}" />
        </label>
        <label class="checkbox-label small-text">
          <input type="checkbox" data-rule-bool="R1:includeFailures" ${t.includeFailures ? 'checked' : ''} />
          <span>Also flag failed attempts</span>
        </label>
      `;
    }
    if (rule.id === 'R2') {
      return `
        <label class="field">
          <span class="field-label">Min Failures Before Success</span>
          <input type="number" min="1" max="20" class="input input-sm" data-rule-thresh="R2:minFailures" value="${t.minFailures}" />
        </label>
        <label class="field">
          <span class="field-label">Lookback Window (Minutes)</span>
          <input type="number" min="5" max="240" class="input input-sm" data-rule-thresh="R2:windowMinutes" value="${t.windowMinutes}" />
        </label>
      `;
    }
    if (rule.id === 'R3') {
      return `
        <label class="field">
          <span class="field-label">Min Distance (km)</span>
          <input type="number" min="100" max="15000" step="100" class="input input-sm" data-rule-thresh="R3:minDistanceKm" value="${t.minDistanceKm}" />
        </label>
        <label class="field">
          <span class="field-label">Max Time Delta (Minutes)</span>
          <input type="number" min="5" max="720" step="5" class="input input-sm" data-rule-thresh="R3:maxWindowMinutes" value="${t.maxWindowMinutes}" />
        </label>
      `;
    }
    if (rule.id === 'R4') {
      return `
        <label class="checkbox-label small-text">
          <input type="checkbox" data-rule-bool="R4:onlyWithoutFido2" ${t.onlyWithoutFido2 ? 'checked' : ''} />
          <span>Exclude sign-ins verified by FIDO2 Passkey</span>
        </label>
      `;
    }
    if (rule.id === 'R5') {
      return `
        <label class="field">
          <span class="field-label">Min Failures in Burst</span>
          <input type="number" min="2" max="20" class="input input-sm" data-rule-thresh="R5:minFailures" value="${t.minFailures}" />
        </label>
        <label class="field">
          <span class="field-label">Burst Window (Minutes)</span>
          <input type="number" min="1" max="120" class="input input-sm" data-rule-thresh="R5:windowMinutes" value="${t.windowMinutes}" />
        </label>
      `;
    }
    return '';
  }

  function renderSimulationView(state) {
    const simulatedEvents = state.events.filter((e) => e.simulated).length;

    const scenarios = [
      {
        key: 'ordinary',
        badge: 'Ordinary Activity',
        title: 'Normal Business Sign-in Burst',
        desc: 'Adds 3 fictional ordinary sign-ins from managed devices, home cities, and verified FIDO2/TOTP methods.',
      },
      {
        key: 'brute_success',
        badge: 'Suspicious Pattern',
        title: 'Repeated Failures Followed by Success',
        desc: 'Simulates 4 rapid password/MFA failures followed by a push-approved success from reserved IP 203.0.113.195 (Ironwood, Halcyon).',
      },
      {
        key: 'impossible_travel',
        badge: 'Suspicious Pattern',
        title: 'Rapid Distant Locations + Unrecognized Device',
        desc: 'Simulates k.watanabe signing in from Silverlake, Cascadia and 22 minutes later via OAuth refresh from Port Meridian, Aurelia.',
      },
      {
        key: 'benign_travel',
        badge: 'Benign Lookalike',
        title: 'Legitimate Short-Haul Travel / VPN Switch',
        desc: 'Simulates s.lindqvist signing in 90 minutes apart across distant cities using the exact same managed corporate laptop and FIDO2 passkey.',
      },
      {
        key: 'benign_device',
        badge: 'Benign Lookalike',
        title: 'IT Replacement Hardware Enrollment',
        desc: 'Simulates r.okafor signing in on an unenrolled replacement MacBook from HQ IP 192.0.2.18 with a hardware FIDO2 key.',
      },
    ];

    return `
      <div class="view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Synthetic Simulation Lab</h2>
              <p class="panel-subtitle">Generate clearly labeled fictional scenarios to test detection rules and practice triage. No real accounts or networks are contacted.</p>
            </div>
            <div class="btn-group">
              <span class="pill pill-sim">${simulatedEvents} simulated event(s) loaded</span>
              <button type="button" class="btn btn-danger-outline btn-sm" data-action="reset-all">
                Reset Sample Data
              </button>
            </div>
          </div>

          <div class="callout callout-neutral small-text">
            <strong>Safety &amp; Synthetic Data Guarantee:</strong> All IP addresses belong to RFC 5737 reserved documentation blocks (<span class="mono">192.0.2.0/24</span>, <span class="mono">198.51.100.0/24</span>, <span class="mono">203.0.113.0/24</span>), all locations are fictional, and all telemetry runs 100% locally in your browser.
          </div>

          <div class="scenario-grid">
            ${scenarios
              .map(
                (sc) => `
                <article class="scenario-card">
                  <div class="badge-row">
                    <span class="pill ${sc.badge === 'Suspicious Pattern' ? 'pill-warn' : sc.badge === 'Benign Lookalike' ? 'pill-info' : 'pill-accent'}">${sc.badge}</span>
                  </div>
                  <h3 class="rule-title">${sc.title}</h3>
                  <p class="muted-text small-text">${sc.desc}</p>
                  <button type="button" class="btn btn-primary btn-sm" data-run-scenario="${sc.key}">
                    Start Scenario
                  </button>
                </article>
              `
              )
              .join('')}
          </div>
        </section>
      </div>
    `;
  }

  function renderExportModal(state) {
    if (!state.exportPreview) return '';
    const { escapeHtml } = LoginDesk.utils;
    const ep = state.exportPreview;
    return `
      <div class="modal-backdrop" data-action="close-export">
        <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="export-modal-title">
          <div class="modal-header">
            <div>
              <h2 id="export-modal-title" class="panel-title">Export Preview — ${escapeHtml(ep.filename)}</h2>
              <p class="muted-text small-text">Format: ${escapeHtml(ep.format.toUpperCase())} · Synthetic SOC training export</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-action="close-export">✕ Close</button>
          </div>
          <pre class="export-preview-code">${escapeHtml(ep.content)}</pre>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary btn-sm" data-action="copy-export">Copy to Clipboard</button>
            <button type="button" class="btn btn-primary btn-sm" data-action="download-export">Download ${escapeHtml(ep.filename)}</button>
          </div>
        </div>
      </div>
    `;
  }

  LoginDesk.views = {
    renderDashboard,
    renderEventsView,
    renderEventDrawer,
    renderAlertsView,
    renderInvestigationView,
    renderRulesView,
    renderSimulationView,
    renderExportModal,
  };
})(window);
