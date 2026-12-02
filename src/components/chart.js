/**
 * Login Investigation Desk — Sign-In Activity Time-Series Chart (SVG)
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});

  function renderActivityChart(events, alertsByEventId) {
    const { escapeHtml } = LoginDesk.utils;

    if (!events || events.length === 0) {
      return `
        <div class="empty-state compact-empty" role="status">
          <div class="empty-icon" aria-hidden="true">▤</div>
          <p class="empty-title">No sign-in activity matches the active filters</p>
          <p class="empty-subtitle">Adjust or clear your filters to inspect the synthetic timeline.</p>
        </div>
      `;
    }

    // Group events into 4-hour UTC buckets
    const bucketMap = new Map();
    const sorted = [...events].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    sorted.forEach((evt) => {
      const d = new Date(evt.timestamp);
      const bucketHour = Math.floor(d.getUTCHours() / 4) * 4;
      const key = `${d.toISOString().slice(0, 10)}T${String(bucketHour).padStart(2, '0')}`;
      const label = `${d.toISOString().slice(5, 10)} ${String(bucketHour).padStart(2, '0')}h`;
      if (!bucketMap.has(key)) {
        bucketMap.set(key, { key, label, success: 0, failure: 0, alerted: 0, simulated: 0 });
      }
      const b = bucketMap.get(key);
      if (evt.result === 'Success') b.success += 1;
      else b.failure += 1;
      if ((alertsByEventId[evt.id] || []).length > 0) b.alerted += 1;
      if (evt.simulated) b.simulated += 1;
    });

    const buckets = [...bucketMap.values()];
    const maxTotal = Math.max(
      1,
      ...buckets.map((b) => b.success + b.failure)
    );

    const width = 760;
    const height = 220;
    const padLeft = 38;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const step = plotW / Math.max(1, buckets.length);
    const barWidth = Math.min(34, Math.max(10, step * 0.58));

    const yTicks = [0, Math.ceil(maxTotal / 2), maxTotal];
    const gridLines = yTicks
      .map((val) => {
        const y = padTop + plotH - (val / maxTotal) * plotH;
        return `
          <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" class="chart-grid" />
          <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis-text">${val}</text>
        `;
      })
      .join('');

    const labelEvery = buckets.length > 12 ? Math.ceil(buckets.length / 8) : 1;

    const bars = buckets
      .map((b, idx) => {
        const total = b.success + b.failure;
        const xCenter = padLeft + idx * step + step / 2;
        const x = xCenter - barWidth / 2;

        const successH = (b.success / maxTotal) * plotH;
        const failH = (b.failure / maxTotal) * plotH;
        const ySuccess = padTop + plotH - successH;
        const yFail = ySuccess - failH;

        const tooltipText = `${b.label} UTC — Total: ${total} (Success: ${b.success}, Failed/Blocked: ${b.failure}, Alerted: ${b.alerted}${b.simulated ? `, Simulated: ${b.simulated}` : ''})`;

        return `
          <g class="chart-bar-group" tabindex="0" data-tooltip="${escapeHtml(tooltipText)}">
            ${
              b.success > 0
                ? `<rect x="${x.toFixed(1)}" y="${ySuccess.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${successH.toFixed(1)}" rx="2" class="bar-success" />`
                : ''
            }
            ${
              b.failure > 0
                ? `<rect x="${x.toFixed(1)}" y="${yFail.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${failH.toFixed(1)}" rx="2" class="bar-failure" />`
                : ''
            }
            ${
              b.alerted > 0
                ? `<circle cx="${xCenter.toFixed(1)}" cy="${Math.max(8, yFail - 7).toFixed(1)}" r="4" class="bar-alert-dot" />`
                : ''
            }
            ${
              idx % labelEvery === 0
                ? `<text x="${xCenter.toFixed(1)}" y="${height - 14}" text-anchor="middle" class="chart-axis-text">${escapeHtml(b.label)}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    return `
      <div class="chart-wrap">
        <div class="chart-legend" aria-label="Chart legend">
          <span class="legend-item"><span class="legend-swatch swatch-success" aria-hidden="true"></span>Successful Sign-ins</span>
          <span class="legend-item"><span class="legend-swatch swatch-failure" aria-hidden="true"></span>Failed / MFA Failed / Blocked</span>
          <span class="legend-item"><span class="legend-dot" aria-hidden="true"></span>Bucket Contains Alerted Events</span>
        </div>
        <svg viewBox="0 0 ${width} ${height}" class="activity-svg" role="img" aria-label="Sign-in activity over time chart">
          ${gridLines}
          <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" class="chart-axis" />
          ${bars}
        </svg>
        <div class="chart-hover-readout" id="chart-hover-readout" aria-live="polite">
          Hover or focus a time bucket bar to inspect sign-in counts (4-hour UTC buckets).
        </div>
      </div>
    `;
  }

  LoginDesk.chart = {
    renderActivityChart,
  };
})(window);
