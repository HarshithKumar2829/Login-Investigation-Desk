# Login Investigation Desk

A self-contained, zero-dependency SOC analyst workbench for triaging suspicious sign-in activity, inspecting correlated evidence, tuning detection logic, and documenting evidence-based investigations using **strictly fictional synthetic data**.

> **Synthetic Data & Scope Notice**
> This application uses fictional users, devices, applications, locations, and reserved RFC 5737 documentation IP ranges (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`). It does **not** connect to real accounts, monitor real users, test credentials, or scan networks.

---

## Quick Start (Zero Build Step)

Because this application uses a clean modular HTML5 / CSS3 / ES2022+ JavaScript architecture with zero runtime dependencies, it works immediately out of the box.

### Option 1: Open Directly in Browser
Double-click `index.html` (or open it in Chrome, Edge, or Firefox). All synthetic telemetry, detection rules, and `localStorage` draft saving work immediately.

### Option 2: Run Local Server on Windows (Built-in PowerShell)
Double-click `start-desk.bat`, or run:
```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Port 8484
```
Then open `http://127.0.0.1:8484/` in your browser.

### Option 3: Using Python or Node.js (Optional)
```bash
# Python 3
python -m http.server 8484

# Node.js
npx serve -l 8484
```

---

## Key Capabilities

1. **SOC Dashboard**
   - Displays **Total Sign-ins**, **Failed Sign-ins**, **Users with Alerts**, **Open Investigations**, and **High-Severity Alerts**.
   - Interactive SVG **Sign-in Activity Over Time** chart (4-hour UTC buckets for successful, failed, and alerted events).
   - Shared filters for **Date Range (UTC)**, **Username**, **Source IP**, **Fictional Location**, **Device**, and **Alert Status**.
   - **+ Simulate activity** button in the top bar that appends clearly labeled `[SIMULATED]` events and updates metrics, chart, events, and alerts immediately.

2. **Sign-in Event Viewer**
   - Displays Timestamp (UTC), Username, Source IP, Approximate Fictional Location, Device (with Managed/Unrecognized tag), Application, Result, Authentication Method, and Alert Status/Severity.
   - Free-text search, multi-column sorting, result quick-filters, and multi-select checkboxes to group events into a new investigation.
   - Slide-over **Event Detail Drawer** showing full telemetry, triggered rule explanations, raw JSON payload, and **Related Events** matching the same user or source IP.

3. **Configurable Detection Engine & Benign Lookalikes**
   - **R1:** Unfamiliar Device + Unusual Sign-in Time (configurable UTC off-hours window & failure inclusion).
   - **R2:** Repeated Failures Followed by Success (configurable failure count & lookback window).
   - **R3:** Rapid Distant Locations / Impossible Travel (configurable fictional km distance & max time delta).
   - **R4:** Unfamiliar Location + Sensitive Application (option to exclude FIDO2 Passkey logins).
   - **R5:** High-Velocity Failure Burst (configurable failure count & burst window).
   - Every alert cites exact observed event IDs, timestamps, and threshold conditions, alongside **Benign Lookalike Guidance** (such as `m.patel`'s legitimate corporate travel or `e.chen`'s newly issued replacement laptop).

4. **Investigation Workspace & Export**
   - Chronological timeline separating **Selected Evidence** from nearby **Related Context** (attach/detach events interactively).
   - Strict separation between **Observed Evidence (Confirmed Telemetry Only)** and **Recommended Investigation Steps (Advisory Only)**—the tool never auto-declares an account compromised.
   - Analyst Assessment form with Title, Disposition (`Undetermined`, `Needs Review`, `Benign`, `Suspected Account Compromise`), Confidence (`Low`, `Medium`, `High`), Severity, Case & Alert Status (`New`, `Investigating`, `Escalated`, `Closed`), timestamped Notes, and local draft saving (`localStorage`).
   - Pre-loaded **Completed Example Investigation (`INV-2026-001`)**, also documented in [docs/example-investigation-report.md](docs/example-investigation-report.md).
   - Preview, copy, or download exports in **Markdown (`.md`)**, **CSV (`.csv`)**, and **JSON (`.json`)**.

5. **Simulation Lab**
   - Dedicated scenario triggers for **Ordinary Activity**, **Repeated Failures + Success**, **Rapid Distant Locations**, **Benign Travel Lookalike**, and **Benign Device Refresh Lookalike**, plus a **Reset Sample Data** control.

---

## Project Structure

```text
├── index.html                           # Application shell & script manifest
├── styles.css                           # Dark cockpit + high-contrast light themes
├── serve.ps1                            # Built-in Windows PowerShell static server
├── start-desk.bat                       # One-click local launcher on port 8484
├── docs/
│   └── example-investigation-report.md  # Completed example investigation report
└── src/
    ├── app.js                           # Event delegation, focus preservation & toast UI
    ├── components/
    │   ├── chart.js                     # SVG time-series sign-in activity chart
    │   └── views.js                     # Dashboard, Events, Alerts, Workspace, Rules & Lab
    ├── data/
    │   └── syntheticData.js             # Fictional users, locations, RFC 5737 IPs & scenarios
    ├── engine/
    │   └── detectionEngine.js           # Configurable rules & alert explainability engine
    ├── state/
    │   └── store.js                     # State container, filtering, sorting & localStorage
    └── utils/
        ├── exporter.js                  # Evidence extractor + MD/CSV/JSON exporters
        └── formatters.js                # UTC formatting, Haversine distance & safe badges
```
