# Two-Android Offline Messaging Compatibility-Test Template

> **Template status:** `NOT RUN` — This document is an unfilled template for a controlled, direct two-device trial. It does **not** establish mesh networking, voice, security, field reliability, or rescue-readiness validation. Full execution and review of any completed report is a separate task.

## Safety and Scope Notes

- Use synthetic messages and non-identifying test profiles only.
- Do **not** trigger SOS, contact emergency services, impersonate responders, or include medical or live incident data.
- Do **not** publish phone numbers, pairing QR payloads, precise locations, account identifiers, secrets, or unredacted logs/screenshots.
- Record message attempts and outcomes rather than inventing a success rate.
- Do **not** calculate latency from unsynchronized device clocks.

## References

- Repository README (offline messaging and setup sections)
- `.github/ISSUE_TEMPLATE/bug_report.yml`

---

## Report Metadata

- **Report status:** `NOT RUN` *(change only after running the trial)*
- **Test date (YYYY-MM-DD):** 
- **Tester / contributor:** 
- **Source commit (if applicable):** 
- **Setup history:** *(first-run setup / existing installation with cached state)*
- **Which device sends first:** *(Device A / Device B)*
- **Approximate distance:** 
- **Obstruction / environment notes:** 

## Device Configuration

| Field | Device A | Device B |
| --- | --- | --- |
| Device model | | |
| Android version | | |
| App version / build | | |
| Installation source | | |
| Relevant battery-management settings | | |
| Granted permissions | | |
| Wi-Fi state | | |
| Mobile-data state | | |
| Bluetooth state | | |
| Airplane-mode state *(do not assume this disables Bluetooth)* | | |
| Screen state | | |

---

## Test Scenarios

Use `NOT RUN`, `PASS`, `FAIL`, or `BLOCKED` for each row. Separate **what this scenario is intended to check** from **what was actually observed**.

| # | Scenario | What this scenario is intended to check | Written pass/fail criterion | Status | Attempted messages / observed delivery results | What was actually observed (steps, UI state, recovery) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Both apps in the foreground** | Local QR pairing and a short synthetic text message in each direction, with Wi-Fi and mobile data disabled and Bluetooth enabled. | | `NOT RUN` | | |
| 2 | **Receiver screen locked** | Whether the same exchange succeeds, fails, is delayed, or is blocked when the receiver's screen is locked. Do not assume background delivery is guaranteed. | | `NOT RUN` | | |
| 3 | **Controlled Bluetooth-off/on interruption** | Exact steps, observed UI state, and what happens after reconnection. Record any required manual recovery rather than prescribing an unverified outcome. | | `NOT RUN` | | |

---

## Reproduction Steps

1. 
2. 
3. 

## Optional Sanitized Evidence Links

- *(Add links only after verifying no phone numbers, QR payloads, locations, account IDs, secrets, or unredacted logs/screenshots are included.)*

## Deviations, Blocked Steps, and Untested States

- **Known deviations:** 
- **Blocked steps:** 
- **Remaining untested states:** 
