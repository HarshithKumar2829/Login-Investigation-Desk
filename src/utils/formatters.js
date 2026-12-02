/**
 * Login Investigation Desk — Shared Formatting, Geometry & Accessibility Helpers
 * Synthetic SOC training & triage application. No external network calls.
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatUtcTimestamp(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const min = String(d.getUTCMinutes()).padStart(2, '0');
    const sec = String(d.getUTCSeconds()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec} UTC`;
  }

  function formatShortTime(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return String(isoString);
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const min = String(d.getUTCMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${min}`;
  }

  function formatDurationMinutes(minutes) {
    if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return '—';
    const rounded = Math.round(minutes);
    if (rounded < 1) return '<1m';
    if (rounded < 60) return `${rounded}m`;
    const hrs = Math.floor(rounded / 60);
    const rem = rounded % 60;
    return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
  }

  function formatDateInputUtc(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
  }

  /**
   * Haversine distance in km between two { lat, lon } fictional coordinates.
   */
  function haversineKm(coordA, coordB) {
    if (!coordA || !coordB) return 0;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(coordB.lat - coordA.lat);
    const dLon = toRad(coordB.lon - coordA.lon);
    const lat1 = toRad(coordA.lat);
    const lat2 = toRad(coordB.lat);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }

  const SEVERITY_META = {
    Critical: { label: 'Critical', rank: 4, icon: '▲▲', cssClass: 'sev-critical' },
    High: { label: 'High', rank: 3, icon: '▲', cssClass: 'sev-high' },
    Medium: { label: 'Medium', rank: 2, icon: '◆', cssClass: 'sev-medium' },
    Low: { label: 'Low', rank: 1, icon: '●', cssClass: 'sev-low' },
    Info: { label: 'Info', rank: 0, icon: '○', cssClass: 'sev-info' },
  };

  const STATUS_META = {
    New: { label: 'New', icon: '◌', cssClass: 'status-new' },
    Investigating: { label: 'Investigating', icon: '◐', cssClass: 'status-investigating' },
    Escalated: { label: 'Escalated', icon: '⚑', cssClass: 'status-escalated' },
    Closed: { label: 'Closed', icon: '✓', cssClass: 'status-closed' },
  };

  const RESULT_META = {
    Success: { label: 'Success', icon: '✓', cssClass: 'res-success' },
    Failure: { label: 'Failure', icon: '✕', cssClass: 'res-failure' },
    'MFA Challenge Failed': { label: 'MFA Failed', icon: '!', cssClass: 'res-mfa-fail' },
    'Blocked by Policy': { label: 'Blocked', icon: '⊘', cssClass: 'res-blocked' },
  };

  function renderSeverityBadge(severity) {
    const meta = SEVERITY_META[severity] || SEVERITY_META.Info;
    return `<span class="badge ${meta.cssClass}" title="Severity: ${escapeHtml(meta.label)}"><span class="badge-icon" aria-hidden="true">${meta.icon}</span><span>${escapeHtml(meta.label)}</span></span>`;
  }

  function renderStatusBadge(status) {
    const meta = STATUS_META[status] || STATUS_META.New;
    return `<span class="badge ${meta.cssClass}" title="Status: ${escapeHtml(meta.label)}"><span class="badge-icon" aria-hidden="true">${meta.icon}</span><span>${escapeHtml(meta.label)}</span></span>`;
  }

  function renderResultBadge(result) {
    const meta = RESULT_META[result] || { label: result, icon: '•', cssClass: 'res-neutral' };
    return `<span class="badge ${meta.cssClass}" title="Result: ${escapeHtml(result)}"><span class="badge-icon" aria-hidden="true">${meta.icon}</span><span>${escapeHtml(meta.label)}</span></span>`;
  }

  function csvEscape(value) {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function cloneDeep(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  LoginDesk.utils = {
    escapeHtml,
    formatUtcTimestamp,
    formatShortTime,
    formatDurationMinutes,
    formatDateInputUtc,
    haversineKm,
    SEVERITY_META,
    STATUS_META,
    RESULT_META,
    renderSeverityBadge,
    renderStatusBadge,
    renderResultBadge,
    csvEscape,
    cloneDeep,
  };
})(window);
