/**
 * Login Investigation Desk — Configurable Rule Detection Engine
 *
 * Evaluates synthetic sign-in events against analyst-configurable detection rules.
 * Every generated alert cites exact observed event IDs, timestamps, and thresholds,
 * and flags benign lookalike considerations without assuming compromise.
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});

  const DEFAULT_RULES = [
    {
      id: 'R1',
      name: 'Unfamiliar Device + Unusual Sign-in Time',
      description:
        'Flags sign-ins from an unenrolled/unrecognized device occurring during configured off-hours (UTC).',
      enabled: true,
      severity: 'Medium',
      thresholds: {
        offHoursStartUtc: 21, // 21:00 UTC through 06:59 UTC
        offHoursEndUtc: 7,
        includeFailures: false,
      },
      benignLookalikeGuidance:
        'Newly provisioned corporate laptops or late-evening IT maintenance cutovers often appear untrusted briefly before MDM enrollment syncs. Check whether FIDO2 hardware passkeys and a known corporate IP were used.',
    },
    {
      id: 'R2',
      name: 'Repeated Failures Followed by Success',
      description:
        'Flags a successful sign-in preceded by multiple failed password or MFA attempts for the same user within a short window.',
      enabled: true,
      severity: 'High',
      thresholds: {
        minFailures: 4,
        windowMinutes: 30,
      },
      benignLookalikeGuidance:
        'Expired cached credentials on mobile mail clients or users mistyping a newly rotated password can produce short failure bursts before a valid login. Compare device trust, IP consistency, and MFA method.',
    },
    {
      id: 'R3',
      name: 'Rapid Distant Locations (Impossible Travel)',
      description:
        'Flags consecutive successful sign-ins for the same user from distant fictional locations within an implausible travel window.',
      enabled: true,
      severity: 'High',
      thresholds: {
        minDistanceKm: 1200,
        maxWindowMinutes: 120,
      },
      benignLookalikeGuidance:
        'Corporate VPN exit switches, regional short-haul flights, or dual-SIM mobile roaming can create rapid location changes. Look for identical managed device IDs and FIDO2 passkey continuity.',
    },
    {
      id: 'R4',
      name: 'Unfamiliar Location + Sensitive Application',
      description:
        'Flags successful access to high-sensitivity applications from outside the user’s home fictional location.',
      enabled: true,
      severity: 'Medium',
      thresholds: {
        onlyWithoutFido2: false,
      },
      benignLookalikeGuidance:
        'Approved business travel or temporary remote work from another city will trigger this rule when FIDO2 filtering is disabled. Verify synthetic travel notices and device trust posture.',
    },
    {
      id: 'R5',
      name: 'High-Velocity Failure Burst',
      description:
        'Flags concentrated failed sign-in attempts targeting a user or originating from a single IP within a short window.',
      enabled: true,
      severity: 'Low',
      thresholds: {
        minFailures: 3,
        windowMinutes: 15,
      },
      benignLookalikeGuidance:
        'Misconfigured scripts, stale OAuth tokens, or password manager autofill loops can generate bursts of failures from a legitimate host.',
    },
  ];

  const DEFAULT_ALERT_STATES = {
    'ALT-R2-EVT-1024': { status: 'Escalated', notes: ['Linked to completed example investigation INV-2026-001.'] },
    'ALT-R1-EVT-1024': { status: 'Escalated', notes: ['Part of l.vance Port Meridian sequence (INV-2026-001).'] },
    'ALT-R4-EVT-1025': { status: 'Escalated', notes: ['Finance Ledger accessed after off-hours sequence (INV-2026-001).'] },
    'ALT-R5-EVT-1023': { status: 'Escalated', notes: ['Precursor failure burst before EVT-1024 (INV-2026-001).'] },
  };

  function isFailureResult(result) {
    return result === 'Failure' || result === 'MFA Challenge Failed';
  }

  function isUtcHourInOffHours(hourUtc, startHour, endHour) {
    if (startHour === endHour) return false;
    if (startHour > endHour) {
      // Wraps midnight, e.g. 21 -> 07
      return hourUtc >= startHour || hourUtc < endHour;
    }
    return hourUtc >= startHour && hourUtc < endHour;
  }

  function formatHour(h) {
    return `${String(h).padStart(2, '0')}:00`;
  }

  /**
   * Evaluate all events against active rules and merge with stored alert states.
   */
  function evaluateEvents(events, rules, alertStates) {
    const { FICTIONAL_LOCATIONS, FICTIONAL_USERS, SENSITIVE_APPLICATIONS } = LoginDesk.data;
    const { haversineKm, formatUtcTimestamp, formatDurationMinutes } = LoginDesk.utils;

    const sortedEvents = [...events].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
    const rulesById = {};
    (rules || DEFAULT_RULES).forEach((r) => {
      rulesById[r.id] = r;
    });
    const states = alertStates || {};
    const alerts = [];

    function pushAlert(alertObj) {
      const saved = states[alertObj.id] || {};
      alerts.push({
        ...alertObj,
        status: saved.status || 'New',
        notes: Array.isArray(saved.notes) ? [...saved.notes] : [],
      });
    }

    // --- R1: Unfamiliar Device + Unusual Sign-in Time ---
    const r1 = rulesById.R1;
    if (r1 && r1.enabled) {
      const { offHoursStartUtc, offHoursEndUtc, includeFailures } = r1.thresholds;
      for (const evt of sortedEvents) {
        if (evt.deviceTrusted) continue;
        if (!includeFailures && evt.result !== 'Success') continue;
        const d = new Date(evt.timestamp);
        const hourUtc = d.getUTCHours();
        if (!isUtcHourInOffHours(hourUtc, Number(offHoursStartUtc), Number(offHoursEndUtc))) {
          continue;
        }
        const userProfile = FICTIONAL_USERS[evt.username];
        const lookalikeHints = [];
        if (evt.authMethod === 'FIDO2 Passkey') {
          lookalikeHints.push('FIDO2 hardware passkey was verified.');
        }
        if (userProfile && evt.location === userProfile.homeLocation) {
          lookalikeHints.push(`Location matches user home city (${userProfile.homeLocation}).`);
        }
        if (userProfile && userProfile.changeNote) {
          lookalikeHints.push(`Profile change note: ${userProfile.changeNote}`);
        }

        pushAlert({
          id: `ALT-R1-${evt.id}`,
          ruleId: 'R1',
          ruleName: r1.name,
          severity: r1.severity,
          createdAt: evt.timestamp,
          username: evt.username,
          sourceIp: evt.sourceIp,
          primaryEventId: evt.id,
          triggeredEventIds: [evt.id],
          relatedEventIds: [],
          title: `Unrecognized device at ${String(hourUtc).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC — ${evt.username}`,
          explanation: `Event ${evt.id} (${formatUtcTimestamp(evt.timestamp)}) recorded a ${evt.result} sign-in to ${evt.application} from unrecognized device "${evt.device}" at ${String(hourUtc).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC, which falls inside the configured off-hours window (${formatHour(offHoursStartUtc)}–${formatHour(offHoursEndUtc)} UTC).`,
          signals: [
            `Untrusted/unrecognized device: ${evt.device}`,
            `Off-hours timestamp: ${formatUtcTimestamp(evt.timestamp)} (window ${formatHour(offHoursStartUtc)}–${formatHour(offHoursEndUtc)} UTC)`,
            `Source IP ${evt.sourceIp} (${evt.location})`,
          ],
          benignLookalikeNote:
            lookalikeHints.length > 0
              ? `Possible benign indicators: ${lookalikeHints.join(' ')}`
              : r1.benignLookalikeGuidance,
          possibleBenign: lookalikeHints.length >= 2,
          simulated: Boolean(evt.simulated),
        });
      }
    }

    // --- R2: Repeated Failures Followed by Success ---
    const r2 = rulesById.R2;
    if (r2 && r2.enabled) {
      const minFailures = Math.max(1, Number(r2.thresholds.minFailures) || 4);
      const windowMs = (Math.max(1, Number(r2.thresholds.windowMinutes) || 30)) * 60 * 1000;

      for (let i = 0; i < sortedEvents.length; i++) {
        const evt = sortedEvents[i];
        if (evt.result !== 'Success') continue;
        const successMs = new Date(evt.timestamp).getTime();

        const precedingFailures = [];
        for (let j = i - 1; j >= 0; j--) {
          const prev = sortedEvents[j];
          const prevMs = new Date(prev.timestamp).getTime();
          if (successMs - prevMs > windowMs) break;
          if (prev.username !== evt.username) continue;
          if (prev.result === 'Success') break; // stop at previous success boundary
          if (isFailureResult(prev.result)) {
            precedingFailures.unshift(prev);
          }
        }

        if (precedingFailures.length >= minFailures) {
          const spanMin =
            (successMs - new Date(precedingFailures[0].timestamp).getTime()) / 60000;
          const failureIds = precedingFailures.map((e) => e.id);
          const sameIp = precedingFailures.every((e) => e.sourceIp === evt.sourceIp);

          pushAlert({
            id: `ALT-R2-${evt.id}`,
            ruleId: 'R2',
            ruleName: r2.name,
            severity: r2.severity,
            createdAt: evt.timestamp,
            username: evt.username,
            sourceIp: evt.sourceIp,
            primaryEventId: evt.id,
            triggeredEventIds: [...failureIds, evt.id],
            relatedEventIds: failureIds,
            title: `${precedingFailures.length} failures followed by success — ${evt.username}`,
            explanation: `Observed ${precedingFailures.length} failed attempts (${failureIds.join(', ')}) over ${formatDurationMinutes(spanMin)} (threshold: ≥${minFailures} within ${r2.thresholds.windowMinutes}m), followed by a successful ${evt.authMethod} sign-in in ${evt.id} at ${formatUtcTimestamp(evt.timestamp)} from ${evt.sourceIp} (${evt.location}).`,
            signals: [
              `${precedingFailures.length} preceding failures (threshold ≥${minFailures} in ${r2.thresholds.windowMinutes}m)`,
              `Succeeded via ${evt.authMethod} on ${evt.application}`,
              sameIp ? `All attempts originated from ${evt.sourceIp}` : 'Attempts spanned multiple source IPs',
            ],
            benignLookalikeNote: evt.deviceTrusted
              ? 'Possible benign indicator: final success used a trusted managed device.'
              : r2.benignLookalikeGuidance,
            possibleBenign: Boolean(evt.deviceTrusted),
            simulated: Boolean(evt.simulated),
          });
        }
      }
    }

    // --- R3: Rapid Distant Locations (Impossible Travel) ---
    const r3 = rulesById.R3;
    if (r3 && r3.enabled) {
      const minDist = Math.max(100, Number(r3.thresholds.minDistanceKm) || 1200);
      const maxWinMin = Math.max(5, Number(r3.thresholds.maxWindowMinutes) || 120);

      const lastSuccessByUser = {};
      for (const evt of sortedEvents) {
        if (evt.result !== 'Success') continue;
        const prev = lastSuccessByUser[evt.username];
        if (prev && prev.location !== evt.location) {
          const coordA = FICTIONAL_LOCATIONS[prev.location];
          const coordB = FICTIONAL_LOCATIONS[evt.location];
          const distKm = haversineKm(coordA, coordB);
          const deltaMin =
            (new Date(evt.timestamp).getTime() - new Date(prev.timestamp).getTime()) / 60000;

          if (distKm >= minDist && deltaMin <= maxWinMin) {
            const userProfile = FICTIONAL_USERS[evt.username];
            const sameTrustedDevice =
              prev.deviceTrusted && evt.deviceTrusted && prev.device === evt.device;
            const hints = [];
            if (sameTrustedDevice) {
              hints.push(`Both sign-ins used the identical trusted device (${evt.device}).`);
            }
            if (evt.authMethod === 'FIDO2 Passkey') {
              hints.push('Hardware/platform FIDO2 passkey verified at destination.');
            }
            if (userProfile && userProfile.travelAdvisory) {
              hints.push(`Travel record: ${userProfile.travelAdvisory}`);
            }

            pushAlert({
              id: `ALT-R3-${evt.id}`,
              ruleId: 'R3',
              ruleName: r3.name,
              severity: sameTrustedDevice ? 'Medium' : r3.severity,
              createdAt: evt.timestamp,
              username: evt.username,
              sourceIp: evt.sourceIp,
              primaryEventId: evt.id,
              triggeredEventIds: [prev.id, evt.id],
              relatedEventIds: [prev.id],
              title: `Rapid location shift (${distKm.toLocaleString()} km in ${formatDurationMinutes(deltaMin)}) — ${evt.username}`,
              explanation: `User ${evt.username} succeeded in ${prev.location} (${prev.id} at ${formatUtcTimestamp(prev.timestamp)}) and then succeeded ${distKm.toLocaleString()} km away in ${evt.location} (${evt.id} at ${formatUtcTimestamp(evt.timestamp)}) within ${formatDurationMinutes(deltaMin)} (thresholds: ≥${minDist.toLocaleString()} km within ${maxWinMin}m).`,
              signals: [
                `Fictional distance: ~${distKm.toLocaleString()} km (threshold ≥${minDist.toLocaleString()} km)`,
                `Elapsed time: ${formatDurationMinutes(deltaMin)} (threshold ≤${maxWinMin}m)`,
                `Device change: ${prev.device === evt.device ? 'Same device' : `${prev.device} → ${evt.device}`}`,
              ],
              benignLookalikeNote:
                hints.length > 0
                  ? `Benign lookalike context: ${hints.join(' ')}`
                  : r3.benignLookalikeGuidance,
              possibleBenign: hints.length >= 2,
              simulated: Boolean(evt.simulated || prev.simulated),
            });
          }
        }
        lastSuccessByUser[evt.username] = evt;
      }
    }

    // --- R4: Unfamiliar Location + Sensitive Application ---
    const r4 = rulesById.R4;
    if (r4 && r4.enabled) {
      const onlyWithoutFido2 = Boolean(r4.thresholds.onlyWithoutFido2);
      for (const evt of sortedEvents) {
        if (evt.result !== 'Success') continue;
        if (!SENSITIVE_APPLICATIONS.includes(evt.application)) continue;
        if (onlyWithoutFido2 && evt.authMethod === 'FIDO2 Passkey') continue;

        const userProfile = FICTIONAL_USERS[evt.username];
        if (!userProfile || evt.location === userProfile.homeLocation) continue;

        const hints = [];
        if (evt.deviceTrusted) hints.push(`Managed device (${evt.device}) used.`);
        if (evt.authMethod === 'FIDO2 Passkey') hints.push('FIDO2 Passkey verified.');
        if (userProfile.travelAdvisory) hints.push(`Travel record: ${userProfile.travelAdvisory}`);

        pushAlert({
          id: `ALT-R4-${evt.id}`,
          ruleId: 'R4',
          ruleName: r4.name,
          severity: evt.deviceTrusted ? 'Low' : r4.severity,
          createdAt: evt.timestamp,
          username: evt.username,
          sourceIp: evt.sourceIp,
          primaryEventId: evt.id,
          triggeredEventIds: [evt.id],
          relatedEventIds: [],
          title: `Unfamiliar location access to ${evt.application} — ${evt.username}`,
          explanation: `Event ${evt.id} (${formatUtcTimestamp(evt.timestamp)}) accessed sensitive application "${evt.application}" from ${evt.location} (${evt.sourceIp}) via ${evt.authMethod}, whereas ${evt.username}’s baseline home location is ${userProfile.homeLocation}.`,
          signals: [
            `Sensitive app: ${evt.application}`,
            `Location ${evt.location} ≠ baseline ${userProfile.homeLocation}`,
            `Auth: ${evt.authMethod} on ${evt.deviceTrusted ? 'trusted' : 'unrecognized'} device`,
          ],
          benignLookalikeNote:
            hints.length > 0
              ? `Benign lookalike indicators: ${hints.join(' ')}`
              : r4.benignLookalikeGuidance,
          possibleBenign: hints.length >= 2,
          simulated: Boolean(evt.simulated),
        });
      }
    }

    // --- R5: High-Velocity Failure Burst ---
    const r5 = rulesById.R5;
    if (r5 && r5.enabled) {
      const minFailures = Math.max(2, Number(r5.thresholds.minFailures) || 3);
      const windowMs = (Math.max(1, Number(r5.thresholds.windowMinutes) || 15)) * 60 * 1000;

      // Group failure streaks per (username + sourceIp)
      const failuresByKey = {};
      for (const evt of sortedEvents) {
        if (!isFailureResult(evt.result)) continue;
        const key = `${evt.username}|${evt.sourceIp}`;
        failuresByKey[key] = failuresByKey[key] || [];
        failuresByKey[key].push(evt);
      }

      Object.values(failuresByKey).forEach((group) => {
        if (group.length < minFailures) return;
        // Sliding window to find qualifying bursts without double-alerting overlapping events
        let i = 0;
        while (i <= group.length - minFailures) {
          const startMs = new Date(group[i].timestamp).getTime();
          let j = i;
          while (
            j + 1 < group.length &&
            new Date(group[j + 1].timestamp).getTime() - startMs <= windowMs
          ) {
            j++;
          }
          const count = j - i + 1;
          if (count >= minFailures) {
            const burst = group.slice(i, j + 1);
            const lastEvt = burst[burst.length - 1];
            const spanMin =
              (new Date(lastEvt.timestamp).getTime() - startMs) / 60000;
            const ids = burst.map((e) => e.id);
            pushAlert({
              id: `ALT-R5-${lastEvt.id}`,
              ruleId: 'R5',
              ruleName: r5.name,
              severity: r5.severity,
              createdAt: lastEvt.timestamp,
              username: lastEvt.username,
              sourceIp: lastEvt.sourceIp,
              primaryEventId: lastEvt.id,
              triggeredEventIds: ids,
              relatedEventIds: ids.slice(0, -1),
              title: `${count} rapid sign-in failures from ${lastEvt.sourceIp} — ${lastEvt.username}`,
              explanation: `Observed ${count} failed attempts (${ids.join(', ')}) for ${lastEvt.username} from ${lastEvt.sourceIp} within ${formatDurationMinutes(spanMin)} (threshold: ≥${minFailures} failures within ${r5.thresholds.windowMinutes}m).`,
              signals: [
                `${count} failures in ${formatDurationMinutes(spanMin)}`,
                `Source IP ${lastEvt.sourceIp} (${lastEvt.location})`,
                `Target application(s): ${[...new Set(burst.map((b) => b.application))].join(', ')}`,
              ],
              benignLookalikeNote: r5.benignLookalikeGuidance,
              possibleBenign: false,
              simulated: burst.some((b) => b.simulated),
            });
            i = j + 1; // advance past burst
          } else {
            i++;
          }
        }
      });
    }

    // Sort alerts newest first, then highest severity
    const sevRank = LoginDesk.utils.SEVERITY_META;
    alerts.sort((a, b) => {
      const tDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (tDiff !== 0) return tDiff;
      return (sevRank[b.severity]?.rank || 0) - (sevRank[a.severity]?.rank || 0);
    });

    return alerts;
  }

  LoginDesk.engine = {
    DEFAULT_RULES,
    DEFAULT_ALERT_STATES,
    evaluateEvents,
  };
})(window);
