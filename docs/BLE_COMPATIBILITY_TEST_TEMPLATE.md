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

- **Report status:** `NOT RUN` *(leave the blank template marked `NOT RUN`; update this banner in your report copy when you record results)*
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

### Scenario Steps (What to Do on Each Phone & What to Record)

1. **Both apps in the foreground**
   - **Phone A (sender) & Phone B (receiver):** Disable Wi-Fi and mobile data, enable Bluetooth, and keep both screens unlocked with the app open in the foreground.
   - **Action:** Pair locally via QR code and send one short synthetic text message from A to B, then from B to A.
   - **Record:** Pairing result, whether each message arrived, visible UI state on both phones, and any errors or delays.

2. **Receiver screen locked**
   - **Phone A (sender):** Keep unlocked in the foreground.
   - **Phone B (receiver):** Lock the screen after pairing (do not assume background delivery is guaranteed).
   - **Action:** Send a short synthetic text message from A to B, wait briefly, then unlock B and inspect the app.
   - **Record:** Whether delivery occurred while locked, after unlock, failed, or was blocked; exact UI state and notifications seen on B.

3. **Controlled Bluetooth-off/on interruption**
   - **Phone A & Phone B:** Start paired in the foreground with Bluetooth enabled.
   - **Action:** Toggle Bluetooth **off** on Phone B (note which phone toggled it), attempt to send a synthetic text message from A to B, then toggle Bluetooth back **on**.
   - **Record:** Observed UI state while Bluetooth is off, whether reconnection happens automatically or requires manual recovery after turning Bluetooth back on, and whether the pending/retried message arrives.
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
