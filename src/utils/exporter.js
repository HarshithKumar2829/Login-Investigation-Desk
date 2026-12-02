/**
 * Login Investigation Desk — Investigation Evidence Extractor & Export Engine
 * Supports Markdown (.md), CSV (.csv), and JSON (.json) exports.
 */
(function (global) {
  'use strict';

  const LoginDesk = (global.LoginDesk = global.LoginDesk || {});

  /**
   * Build factual observed evidence items directly from attached events and triggered alerts.
   * Never fabricates claims outside the recorded telemetry.
   */
  function extractObservedEvidence(investigation, eventsById, alertsByEventId) {
    const { formatUtcTimestamp } = LoginDesk.utils;
    const attachedEvents = (investigation.eventIds || [])
      .map((id) => eventsById[id])
      .filter(Boolean)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const items = attachedEvents.map((evt) => {
      const triggered = alertsByEventId[evt.id] || [];
      return {
        eventId: evt.id,
        timestamp: evt.timestamp,
        formattedTime: formatUtcTimestamp(evt.timestamp),
        observation: `User "${evt.username}" recorded "${evt.result}" on "${evt.application}" via ${evt.authMethod} from ${evt.sourceIp} (${evt.location}) using ${evt.deviceTrusted ? 'trusted' : 'unrecognized'} device "${evt.device}".`,
        mfaDetail: evt.mfaDetail,
        simulated: Boolean(evt.simulated),
        triggeredRules: triggered.map((a) => `${a.ruleId}: ${a.ruleName} [${a.severity}]`),
      };
    });

    return { attachedEvents, items };
  }

  /**
   * Generate context-aware recommended investigation steps based on observed telemetry,
   * explicitly framed as advisory verification steps rather than confirmed findings.
   */
  function generateRecommendedSteps(attachedEvents) {
    const steps = [];
    const users = [...new Set(attachedEvents.map((e) => e.username))];
    const hasUntrusted = attachedEvents.some((e) => !e.deviceTrusted);
    const hasSuccessAfterFailures =
      attachedEvents.some((e) => e.result === 'Failure' || e.result === 'MFA Challenge Failed') &&
      attachedEvents.some((e) => e.result === 'Success');
    const sensitiveApps = attachedEvents
      .filter((e) => LoginDesk.data.SENSITIVE_APPLICATIONS.includes(e.application) && e.result === 'Success')
      .map((e) => e.application);
    const uniqueLocations = [...new Set(attachedEvents.map((e) => e.location))];

    steps.push({
      id: `REC-${Date.now()}-1`,
      text: `Verify directly with ${users.join(', ') || 'the account holder'} via an out-of-band channel whether they recognize the sign-in timestamps and locations.`,
      completed: false,
    });

    if (hasUntrusted) {
      steps.push({
        id: `REC-${Date.now()}-2`,
        text: 'Check IT asset / MDM provisioning records to determine whether the unrecognized device is a newly issued corporate asset or an unauthorized endpoint.',
        completed: false,
      });
    }

    if (uniqueLocations.length > 1) {
      steps.push({
        id: `REC-${Date.now()}-3`,
        text: `Review corporate travel notices and VPN gateway logs across ${uniqueLocations.join(' / ')} to rule out legitimate travel or VPN exit switching.`,
        completed: false,
      });
    }

    if (hasSuccessAfterFailures) {
      steps.push({
        id: `REC-${Date.now()}-4`,
        text: 'Review identity provider audit logs immediately before and after the successful login for MFA enrollment changes, password resets, or recovery factor updates.',
        completed: false,
      });
    }

    if (sensitiveApps.length > 0) {
      steps.push({
        id: `REC-${Date.now()}-5`,
        text: `Inspect application audit logs for ${[...new Set(sensitiveApps)].join(', ')} during the observed session window for sensitive data reads or exports.`,
        completed: false,
      });
    }

    steps.push({
      id: `REC-${Date.now()}-6`,
      text: 'If activity remains unrecognized after user confirmation, coordinate session revocation and credential/MFA reset per incident response playbook.',
      completed: false,
    });

    return steps;
  }

  function exportAsMarkdown(investigation, eventsById, alertsById, alertsByEventId) {
    const { formatUtcTimestamp } = LoginDesk.utils;
    const { attachedEvents, items } = extractObservedEvidence(investigation, eventsById, alertsByEventId);
    const linkedAlerts = (investigation.linkedAlertIds || []).map((id) => alertsById[id]).filter(Boolean);

    const lines = [];
    lines.push(`# Investigation Report: ${investigation.id}`);
    lines.push('');
    lines.push('> **SYNTHETIC SOC TRAINING RECORD** — Fictional telemetry only. Recommendations below are advisory steps and must not be treated as confirmed compromise without verification.');
    lines.push('');
    lines.push(`## Case Metadata`);
    lines.push(`- **Title:** ${investigation.title}`);
    lines.push(`- **Status:** ${investigation.status}`);
    lines.push(`- **Severity:** ${investigation.severity}`);
    lines.push(`- **Disposition:** ${investigation.disposition}`);
    lines.push(`- **Confidence:** ${investigation.confidence}`);
    lines.push(`- **Analyst:** ${investigation.analyst || 'SOC Analyst'}`);
    lines.push(`- **Primary User:** ${investigation.primaryUser || '—'}`);
    lines.push(`- **Primary Source IP:** ${investigation.primaryIp || '—'}`);
    lines.push(`- **Created:** ${formatUtcTimestamp(investigation.createdAt)}`);
    lines.push(`- **Last Updated:** ${formatUtcTimestamp(investigation.updatedAt)}`);
    lines.push('');
    lines.push('## Summary');
    lines.push(investigation.summary || '_No summary recorded._');
    lines.push('');

    lines.push('## Linked Detection Alerts');
    if (linkedAlerts.length === 0) {
      lines.push('_No detection alerts linked to this investigation._');
    } else {
      linkedAlerts.forEach((a) => {
        lines.push(`- **${a.id}** (${a.ruleId}: ${a.ruleName} | Severity: ${a.severity} | Status: ${a.status}): ${a.explanation}`);
      });
    }
    lines.push('');

    lines.push('## Chronological Timeline & Observed Evidence (Confirmed Telemetry)');
    if (items.length === 0) {
      lines.push('_No events attached._');
    } else {
      lines.push('| Timestamp (UTC) | Event ID | User | Source IP | Location | Device | Application | Result | Auth Method |');
      lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
      attachedEvents.forEach((evt) => {
        lines.push(
          `| ${formatUtcTimestamp(evt.timestamp)} | ${evt.id} | ${evt.username} | ${evt.sourceIp} | ${evt.location} | ${evt.device} | ${evt.application} | ${evt.result} | ${evt.authMethod} |`
        );
      });
      lines.push('');
      items.forEach((item) => {
        lines.push(`- **[${item.formattedTime}] (${item.eventId})** ${item.observation} MFA detail: ${item.mfaDetail}.${item.simulated ? ' *(Simulated Event)*' : ''}`);
      });
    }
    lines.push('');

    lines.push('## Analyst Notes');
    if (!investigation.evidenceNotes || investigation.evidenceNotes.length === 0) {
      lines.push('_No analyst notes recorded._');
    } else {
      investigation.evidenceNotes.forEach((n) => {
        lines.push(`- **[${formatUtcTimestamp(n.timestamp)}] ${n.author || 'Analyst'}:** ${n.text}`);
      });
    }
    lines.push('');

    lines.push('## Recommended Next Steps (Advisory — Distinct from Confirmed Findings)');
    if (!investigation.recommendedSteps || investigation.recommendedSteps.length === 0) {
      lines.push('_No next steps recorded._');
    } else {
      investigation.recommendedSteps.forEach((s) => {
        lines.push(`- [${s.completed ? 'x' : ' '}] ${s.text}`);
      });
    }
    lines.push('');

    return lines.join('\n');
  }

  function exportAsCsv(investigation, eventsById) {
    const { csvEscape, formatUtcTimestamp } = LoginDesk.utils;
    const attachedEvents = (investigation.eventIds || [])
      .map((id) => eventsById[id])
      .filter(Boolean)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const headers = [
      'InvestigationID',
      'InvestigationTitle',
      'Status',
      'Severity',
      'Disposition',
      'Confidence',
      'EventID',
      'TimestampUTC',
      'Username',
      'SourceIP',
      'Location',
      'Device',
      'DeviceTrusted',
      'Application',
      'Result',
      'AuthMethod',
      'MFADetail',
      'Simulated',
    ];

    const rows = [headers.map(csvEscape).join(',')];

    if (attachedEvents.length === 0) {
      rows.push(
        [
          investigation.id,
          investigation.title,
          investigation.status,
          investigation.severity,
          investigation.disposition,
          investigation.confidence,
          '',
          '',
          investigation.primaryUser || '',
          investigation.primaryIp || '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
          '',
        ]
          .map(csvEscape)
          .join(',')
      );
    } else {
      attachedEvents.forEach((evt) => {
        rows.push(
          [
            investigation.id,
            investigation.title,
            investigation.status,
            investigation.severity,
            investigation.disposition,
            investigation.confidence,
            evt.id,
            formatUtcTimestamp(evt.timestamp),
            evt.username,
            evt.sourceIp,
            evt.location,
            evt.device,
            evt.deviceTrusted ? 'Yes' : 'No',
            evt.application,
            evt.result,
            evt.authMethod,
            evt.mfaDetail,
            evt.simulated ? 'Yes' : 'No',
          ]
            .map(csvEscape)
            .join(',')
        );
      });
    }

    return rows.join('\r\n');
  }

  function exportAsJson(investigation, eventsById, alertsById, alertsByEventId) {
    const { attachedEvents, items } = extractObservedEvidence(investigation, eventsById, alertsByEventId);
    const linkedAlerts = (investigation.linkedAlertIds || []).map((id) => alertsById[id]).filter(Boolean);

    const payload = {
      exportFormat: 'login-investigation-desk/v1',
      syntheticEnvironmentNotice: 'Fictional synthetic SOC data only; no real accounts or external telemetry.',
      exportedAtUtc: new Date().toISOString(),
      investigation: {
        id: investigation.id,
        title: investigation.title,
        status: investigation.status,
        severity: investigation.severity,
        disposition: investigation.disposition,
        confidence: investigation.confidence,
        analyst: investigation.analyst,
        primaryUser: investigation.primaryUser,
        primaryIp: investigation.primaryIp,
        createdAt: investigation.createdAt,
        updatedAt: investigation.updatedAt,
        summary: investigation.summary,
      },
      observedEvidence: items,
      chronologicalEvents: attachedEvents,
      linkedAlerts,
      analystNotes: investigation.evidenceNotes || [],
      recommendedNextStepsAdvisory: investigation.recommendedSteps || [],
    };

    return JSON.stringify(payload, null, 2);
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  LoginDesk.exporter = {
    extractObservedEvidence,
    generateRecommendedSteps,
    exportAsMarkdown,
    exportAsCsv,
    exportAsJson,
    triggerDownload,
  };
})(window);
