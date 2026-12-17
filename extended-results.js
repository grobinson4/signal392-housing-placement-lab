const LAB_EXTENDED = {
  "synthetic_only": true,
  "environment": {
    "python": "3.12.16",
    "sqlite": "3.55.0"
  },
  "tests_passed": 9,
  "tests_failed": 0,
  "tests": [
    "16 concurrent independent SQLite connections: exactly one hold, 15 conflicts",
    "Retry same idempotency key does not duplicate hold or request",
    "Changed request payload rejected",
    "Stale inventory revision rejected",
    "Hold expiry allows a new exclusive claim",
    "Withdrawn property cannot be held",
    "Process exit before commit: restart and retry yields one durable hold",
    "Process exit after commit: restart and retry yields one durable hold",
    "10,000 x 250 full ordered lists reconcile with independent SQL oracle"
  ],
  "concurrent_hold_attempts": 16,
  "successful_holds": 1,
  "conflicts": 15,
  "scale": {
    "units": 10000,
    "cases": 250,
    "comparisons": 2500000,
    "candidate_pairs": 91744,
    "full_order_mismatches": 0,
    "screen_p50_ms": 18.15,
    "screen_p95_ms": 26.75,
    "screen_and_oracle_seconds": 5.41
  },
  "limitations": [
    "Local SQLite reference experiment, not a production reservation service or part of the public browser application.",
    "Scale test sequential and synthetic; no network, cloud, PII, real users or production SLA.",
    "Crash exits tested before and after commit, not all possible failures."
  ]
};
