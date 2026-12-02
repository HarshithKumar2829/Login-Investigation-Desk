# Investigation Report: INV-2026-001

> **SYNTHETIC SOC TRAINING RECORD** — Fictional telemetry only. Reserved RFC 5737 IP addresses (`192.0.2.0/24`, `203.0.113.0/24`) and fictional locations are used throughout. Advisory next steps are strictly separated from confirmed observed telemetry.

## Case Metadata
- **Investigation ID:** `INV-2026-001`
- **Title:** Off-Hours Failure Burst Followed by Success — `l.vance` (Port Meridian)
- **Status:** `Escalated`
- **Severity:** `High`
- **Disposition:** `Suspected Account Compromise`
- **Confidence:** `High`
- **Analyst:** `s.lindqvist` (Completed Example)
- **Primary User:** `l.vance` (Finance Operations)
- **Primary Source IP:** `203.0.113.42` (Port Meridian, Aurelia)
- **Created:** `2026-12-02 03:05:00 UTC`
- **Last Updated:** `2026-12-02 04:10:00 UTC`

## Summary
Between `02:04:11 UTC` and `02:12:15 UTC` on `2026-12-02`, five consecutive failed authentication / MFA attempts targeted user `l.vance` from reserved example IP `203.0.113.42` (Port Meridian, Aurelia) using an unrecognized Linux browser. At `02:14:02 UTC`, a Password + Push MFA sign-in succeeded (`EVT-1024`) and transitioned to `Finance Ledger` at `02:17:45 UTC` (`EVT-1025`).

## Linked Detection Alerts
- **ALT-R2-EVT-1024** (`R2`: Repeated Failures Followed by Success | Severity: `High` | Status: `Escalated`): Observed 5 failed attempts (`EVT-1019`, `EVT-1020`, `EVT-1021`, `EVT-1022`, `EVT-1023`) over `8m`, followed by a successful Password + Push MFA sign-in in `EVT-1024` at `2026-12-02 02:14:02 UTC` from `203.0.113.42` (Port Meridian, Aurelia).
- **ALT-R1-EVT-1024** (`R1`: Unfamiliar Device + Unusual Sign-in Time | Severity: `Medium` | Status: `Escalated`): Event `EVT-1024` recorded a `Success` sign-in to `CloudVault SSO` from unrecognized device `Unrecognized Linux x86_64 / Headless-Like Browser` at `02:14 UTC`, inside the off-hours window (`21:00–07:00 UTC`).
- **ALT-R4-EVT-1025** (`R4`: Unfamiliar Location + Sensitive Application | Severity: `Medium` | Status: `Escalated`): Event `EVT-1025` accessed sensitive application `Finance Ledger` from `Port Meridian, Aurelia` (`203.0.113.42`) via `SSO / SAML`, whereas `l.vance`’s baseline home location is `New Harbor, Valoria`.

## Chronological Timeline & Observed Evidence (Confirmed Telemetry)

| Timestamp (UTC) | Event ID | User | Source IP | Location | Device | Application | Result | Auth Method |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-01 14:05:12 UTC | EVT-1010 | l.vance | 192.0.2.14 | New Harbor, Valoria | NS-LT-1044 (macOS 15 / Edge) | Finance Ledger | Success | SSO / SAML |
| 2026-12-02 02:04:11 UTC | EVT-1019 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | CloudVault SSO | Failure | Legacy Password |
| 2026-12-02 02:06:03 UTC | EVT-1020 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | CloudVault SSO | Failure | Legacy Password |
| 2026-12-02 02:08:27 UTC | EVT-1021 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | CloudVault SSO | Failure | Legacy Password |
| 2026-12-02 02:10:49 UTC | EVT-1022 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | CloudVault SSO | MFA Challenge Failed | Password + Push MFA |
| 2026-12-02 02:12:15 UTC | EVT-1023 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | CloudVault SSO | MFA Challenge Failed | Password + Push MFA |
| 2026-12-02 02:14:02 UTC | EVT-1024 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | CloudVault SSO | Success | Password + Push MFA |
| 2026-12-02 02:17:45 UTC | EVT-1025 | l.vance | 203.0.113.42 | Port Meridian, Aurelia | Unrecognized Linux x86_64 / Headless-Like Browser | Finance Ledger | Success | SSO / SAML |

### Factual Observations
- **[2026-12-01 14:05:12 UTC] (`EVT-1010`)** Baseline reference: `l.vance` succeeded on `Finance Ledger` via `SSO / SAML` from `192.0.2.14` (`New Harbor, Valoria`) using trusted device `NS-LT-1044 (macOS 15 / Edge)`.
- **[2026-12-02 02:04:11–02:08:27 UTC] (`EVT-1019`..`EVT-1021`)** Three consecutive `Legacy Password` failures from `203.0.113.42` (`Port Meridian, Aurelia`) on an unrecognized Linux browser.
- **[2026-12-02 02:10:49–02:12:15 UTC] (`EVT-1022`..`EVT-1023`)** Two `Password + Push MFA` attempts where the password succeeded and MFA pushes timed out / were canceled.
- **[2026-12-02 02:14:02 UTC] (`EVT-1024`)** Third MFA push approved, establishing SSO session `SES-9021F`.
- **[2026-12-02 02:17:45 UTC] (`EVT-1025`)** Session `SES-9021F` accessed `Finance Ledger` 3m 43s after SSO login.

## Analyst Notes
- **[2026-12-02 03:12:00 UTC] `s.lindqvist`:** Observed 3 Legacy Password failures (`EVT-1019`..`EVT-1021`) followed by 2 MFA push timeouts (`EVT-1022`..`EVT-1023`) and a 3rd MFA push approval (`EVT-1024`) within 9m 51s from `203.0.113.42`.
- **[2026-12-02 03:28:00 UTC] `s.lindqvist`:** Confirmed baseline comparison: `l.vance` normally signs in from `New Harbor, Valoria` (`192.0.2.14`) on managed macOS device `NS-LT-1044` between 12:00 and 22:00 UTC (see `EVT-1010`). No travel notice is recorded in the synthetic profile.
- **[2026-12-02 04:05:00 UTC] `s.lindqvist`:** Escalated to Tier-2 / Identity On-Call for out-of-band user verification before concluding unauthorized access. Kept findings strictly scoped to observed telemetry.

## Recommended Next Steps (Advisory — Distinct from Confirmed Findings)
- [x] Contact `l.vance` via verified out-of-band phone/directory channel to confirm whether they initiated sign-ins or approved an MFA prompt around `02:14 UTC`.
- [x] Review identity provider audit logs around `02:14–03:00 UTC` for MFA device additions, password resets, or OAuth application grants.
- [ ] Inspect `Finance Ledger` application audit trail for session `SES-9021F` to determine what records, if any, were viewed or exported.
- [ ] If user does not recognize the activity, revoke active sessions (`SES-9021F`), rotate credentials, and require FIDO2-only authentication.
