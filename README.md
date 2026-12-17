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
