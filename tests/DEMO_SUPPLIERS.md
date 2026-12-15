# SupplyGuard — Demo Suppliers Dataset (M5)

All three records below use **fictional** company details (`*.example` emails and synthetic GST numbers) and were verified programmatically against `server/risk.js` (`assessSupplier()`). Production seed data in `server/db.js` was not modified.

> **Demo disclaimer:** Weights and thresholds (`0–29` Low, `30–59` Medium, `60–100` High, plus mandatory-document High override) are configurable demo rules, not an external regulatory or credit standard.

---

## Supplier A — Low Risk (`Kaveri Precision Engineering`)

| Field | Value |
|---|---|
| Supplier name | `Kaveri Precision Engineering` |
| Registration number | `GST-29AAACK9101A1Z2` |
| Business category | `Precision parts` |
| Location | `Mysuru, Karnataka` |
| Contact person | `Ananya Nair` |
| Email | `ananya@kaveriprecision.example` |
| Phone | `+91 98450 21001` |
| GST registration submitted | `true` |
| Business licence submitted | `true` |
| Required certifications submitted | `true` |
| Delivery performance (%) | `97` |
| Quality complaints | `0` |
| Financial stability | `Good` |
| Compliance status | `Compliant` |

**Verified `assessSupplier()` Output:**
- **Score:** `0 / 100` (0 missing docs + 0 complaints + 0 delivery + 0 financial + 0 compliance)
- **Risk Classification:** `Low`
- **Reasons:**
  - `[low]` `Documentation is complete and recorded performance is within target.`
- **Recommendation:** `Supplier meets the configured screening thresholds. Proceed with normal approval checks.`
- **Expected Demo Outcome:** Eligible for **Approve supplier**.

---

## Supplier B — Medium Risk (`Deccan Polymer Works`)

| Field | Value |
|---|---|
| Supplier name | `Deccan Polymer Works` |
| Registration number | `GST-36AAACD4202B1Z8` |
| Business category | `Polymer components` |
| Location | `Hyderabad, Telangana` |
| Contact person | `Vikram Desai` |
| Email | `vikram@deccanpolymer.example` |
| Phone | `+91 98490 32002` |
| GST registration submitted | `true` |
| Business licence submitted | `true` |
| Required certifications submitted | `true` |
| Delivery performance (%) | `82` |
| Quality complaints | `2` |
| Financial stability | `Moderate` |
| Compliance status | `Compliant` |

**Verified `assessSupplier()` Output:**
- **Score:** `32 / 100` (0 missing docs + 16 complaints + 8 delivery + 8 financial + 0 compliance)
- **Risk Classification:** `Medium`
- **Reasons:**
  - `[medium]` `2 quality complaint(s) recorded.`
  - `[medium]` `Delivery performance is 82%, below the 90% target.`
  - `[medium]` `Financial stability is rated moderate.`
- **Recommendation:** `Request clarification on the flagged areas and review before final approval.`
- **Expected Demo Outcome:** Eligible for **Request documents** (clarification) or conditional **Approve supplier**.

---

## Supplier C — High Risk (`Vindhya Industrial Metals`)

| Field | Value |
|---|---|
| Supplier name | `Vindhya Industrial Metals` |
| Registration number | `GST-23AAACV7303C1Z4` |
| Business category | `Raw materials` |
| Location | `Indore, Madhya Pradesh` |
| Contact person | `Rohan Verma` |
| Email | `rohan@vindhyametals.example` |
| Phone | `+91 98260 43003` |
| GST registration submitted | `false` |
| Business licence submitted | `false` |
| Required certifications submitted | `true` |
| Delivery performance (%) | `54` |
| Quality complaints | `4` |
| Financial stability | `Poor` |
| Compliance status | `Non-compliant` |

**Verified `assessSupplier()` Output:**
- **Score:** `90 / 100` (20 missing docs + 25 complaints + 20 delivery + 15 financial + 10 compliance; missing mandatory docs also force `High`)
- **Risk Classification:** `High`
- **Reasons:**
  - `[high]` `GST registration has not been submitted.`
  - `[high]` `Business licence has not been submitted.`
  - `[high]` `4 quality complaint(s) recorded.`
  - `[high]` `Delivery performance is 54%, below the 90% target.`
  - `[high]` `Financial stability is rated poor.`
  - `[high]` `Compliance status: Non-compliant.`
- **Recommendation:** `Do not approve automatically. Request missing evidence and complete a procurement/compliance review.`
- **Expected Demo Outcome:** **Approve supplier** is blocked (disabled in UI; HTTP `400` from API). Use **Request documents** or **Reject supplier**.
