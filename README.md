# Signal392 Housing Placement Intelligence Lab

A working synthetic-only, browser-based demonstration of auditable temporary-housing decision support. It is not an official FEMA system, a live property marketplace, an eligibility determination, an inspection system, or a federally authorized production application.

## Use
Open the published GitHub Pages site. Choose a fictional household, adjust bedroom, accommodation, pet and incident requirements, and evaluate. Inspect candidate evidence and simulate a selected unit becoming unavailable. The application never creates a lease, hold, or actual placement. Export a synthetic review record. In **Verification evidence**, rerun the browser screening implementation against the full independently expressed SQLite rule outputs.

## Reproduce the baseline
- Python 3.12, standard library only: `python3 placement_lab.py` regenerates fixture, results and decision evidence.
- Node.js: `node test_engine.js` compares all 100 complete browser candidate rankings against the stored SQLite oracle output (4,308 candidate pairs), checks withdrawal of a candidate and a no-match case.
- Serve files locally: `python3 -m http.server 8000` then visit localhost:8000.

The baseline executed with 1,203 generated events, 1,000 normalized units and 100 synthetic cases. Seventeen gate challenge tests passed; the separately written SQL ordering oracle found zero mismatches. Reversing the ingestion order and rerunning the experiment reproduced the logical hashes. A local sequential workload is not a production concurrent load test. No AI model, real MLS access, routing API, actual accessibility verification, PII protection assessment, or federal cloud authorization is claimed. All rules, approval flags, distance units and housing records are synthetic. Accessibility flags are illustrative, not UFAS/ADA certification. Rankings may overlap across cases; no exclusive reservation exists.

## Sources and scope
The design is informed by FEMA's July 2025 Individual Assistance Program and Policy Guide, Chapter 3 (Direct Lease); RESO Web API/Data Dictionary; Access Board UFAS; NIST SP 800-53B; and FedRAMP agency-use guidance. Implementation requires agency-approved rules and access rights, security and privacy authorization, accessibility subject-matter expertise, and licensed property inventory partners.

© 2026 Signal392 Technologies LLC. Demonstration source made visible for inspection. No third-party assets or confidential employer information are included.

## Guided demonstration release

The home screen provides seven three-step demonstrations: family matching, accessibility evidence, vacancy withdrawal, no-match escalation, landlord submission, competing review holds, and source freshness/replay recovery. Each starts from the original synthetic fixtures and can be reset independently. Review evidence downloads contain only fictional records. The advanced inventory tab still supports custom constraints. The in-browser hold is a temporary in-memory simulation, not a multi-user service. The source recovery scenario simulates a freshness lapse and applies revision-aware updates.

- `node test_guided.js` runs nine scenario and control assertions (including reset and revision guard).
- `python3 extended_acceptance.py` creates a disposable local SQLite database and executes nine acceptance checks, including 16 independent connections claiming one unit, idempotency, stale revisions, expiration, withdrawal, and process exits before and after commit. It also evaluates 10,000 synthetic properties × 250 cases and reconciles the complete ordered lists against the independent SQL implementation. Results are in `extended_results.json`. This is a separate reference experiment, not a deployed backend.
- `Run all scenario tests` on the landing page executes the seven scripted scenario outcomes in the browser; `Run browser verification` in Test evidence checks all 100 baseline case lists.

### Evidence workflows (V3)
Use **Evidence workflows** to test seven fictional inspection conditions and two documented-field-style discovery adapters. The selected ADA dimensions are illustrative checks only, not a complete inspection, UFAS/ADA certification, or actual accommodation decision. A synthetic independent reviewer is required before the selected candidate returns to screening. Discovery status is never treated as vacancy confirmation. Simulated manager confirmations are bound to the observation; newer observations invalidate confirmation, conflicting events quarantine, and withdrawals block vacancy. No live provider credentials or licenses are included.

Reproduce the supplemental 21 tests with `node test_assurance.js`. Results are in `assurance_results.json`. These test fixtures demonstrate behavior, not real-world verification, authorization, or production security.
