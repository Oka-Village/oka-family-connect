# One World Family · Event Points and Facilitator Earnings

Members score each event (max **15**). Each month, facilitators share **25%** of eligible subscription revenue **in proportion to points** their events earned. Homes / Skills credits are outside this system.

## Key rules at a glance

| Rule | Detail |
| --- | --- |
| Cap per member per event | **15** (RSVP + attend + complete + rating + written review + share) |
| Monthly pool | Eligible subscription revenue x **25%** |
| How pay is split | `pool x (facilitator points / total monthly facilitator points)` |
| Equal pot per event? | **No** — quiet/busy months change the points pie, not a fixed pot per event |
| Size bonuses (+2 at 10+, +4 at 100+) | **Not included** |
| Create / publish bonuses | **Not included** |
| Accounting timezone | **Asia/Bangkok** (event counts in the month it **ends**) |
| Review form window | **48 hours** after the event ends |
| Month-close review hold | **7 days** after the event month ends (before finalize) |

---

## 1. Event point rules

### Points table

| Member action | Points | When to award |
| --- | --- | --- |
| RSVPs | 1 | One valid RSVP; still active when the event starts |
| Attends | 4 | Host check-in **and** participant self-confirm |
| Completes the session | 4 | Same verified attendance as attend, plus Yes on the review form |
| Rates the event | 0-4 | 1-5 stars; award **stars - 1** (self-confirm only; no host check-in) |
| Writes a review | 1 | Written comment **with** a star rating (self-confirm only; no host check-in) |
| Shares the event | 1 | One recorded signed-in share per member per event |
| **Maximum** | **15** | Sum of eligible actions above |

### Quick scenarios

| Situation | Points |
| --- | --- |
| RSVP only, no-show | 1 |
| Full path (RSVP + attend + complete + 5-star written review + share) | **15** |
| RSVP + attend + complete + 5-star written review (no share) | **14** |
| Walk-in: attend + complete + review (no RSVP) | Allowed (no RSVP point) |
| Facilitator / co-host on their own event (RSVP, attend, review, share) | **0** |

Attendance and completion are separate fields. Prefer the event provider's attendance record; if missing, queue the claim for an authorized check (reviewer + reason). Count **unique sharers** via a trackable in-app share (e.g. copy link). Label: **Members who shared** — this does not prove how many people received the link.

---

## 2. Post-event review (bell + email)

After the event ends, send **one** in-app bell and **one** email to each verified attendee and active RSVP holder. Both open the same signed-in form.

### Form fields

| Question | Options | Notes |
| --- | --- | --- |
| Did you attend? | Yes / No | If No, end the form. Store separately from official attendance |
| Did you complete the session? | Yes / No | Yes earns completion points once attendance is verified |
| How would you rate the event? | 1-5 stars (optional) | Optional so completion can be reported without a review |
| What would you like the facilitator to know? | Optional text | Written review **requires** a star rating |

Keep **one response per member per event**. Members can edit while the **48-hour** post-event review form is open; recalculate from the latest valid response so edits never double-award. Month-close still waits **seven calendar days** after the event month ends before finalizing statements.

---

## 3. Monthly pool and payout

### Calculation

```
Facilitator pool     = eligible monthly subscription revenue x 25%
Event points         = sum of eligible member points for the event
Facilitator points   = sum from their events + co-host share of points
Facilitator earnings = pool x (facilitator points / total monthly facilitator points)
```

Example: $10,000 eligible revenue → pool **$2,500**.

### Co-host split

If co-hosting is supported, require an explicit split totaling **100%** before the event goes live. Example: a 120-point event at 75% / 25% contributes **90** and **30** facilitator points. The month totals the event **once** (120). In the first release, one payable host is credited **100%**.

### Example month (points-share)

| Facilitator | Events | Points | Share | Earnings ($2,500 pool) |
| --- | --- | --- | --- | --- |
| A | 4 | 480 | 40% | $1,000.00 |
| B | 2 | 360 | 30% | $750.00 |
| C | 3 | 240 | 20% | $500.00 |
| D | 1 | 120 | 10% | $250.00 |
| **Total** | **10** | **1,200** | **100%** | **$2,500.00** |

B earned more than C with fewer events: **points** decide pay, not event count alone.

### Worked example: actions to points to dollars

Pool = **$2,500**. Two facilitators.

#### Sara (2 events) — Event A members

| Member | Actions | Points |
| --- | --- | --- |
| Member 1 | RSVP + attend + complete + 5-star + written review + share | 15 |
| Member 2 | RSVP + attend only | 5 |
| **Event A total** | | **20** |

#### Sara — Event B

Three members each take the full path (15 points) → Event B total = **45**.

Sara's facilitator points = 20 + 45 = **65**.

#### Nil (3 events)

| Event | What happened | Points |
| --- | --- | --- |
| C | Two RSVP no-shows | 2 |
| D | Walk-in: attend + complete + 3-star (rating = 2) | 10 |
| E | One RSVP + share only | 2 |
| **Nil total** | | **14** |

#### Final shares

| Facilitator | Events | Points | Share of 79 | Earnings |
| --- | --- | --- | --- | --- |
| Sara | 2 | 65 | 65/79 | about **$2,057** |
| Nil | 3 | 14 | 14/79 | about **$443** |
| **Total** | | **79** | 100% | **$2,500** |

**Takeaway:** more events does not automatically mean more pay. Points decide the share.

### Eligibility

- **Events:** Must take place with a payable facilitator (published/completed). Exclude canceled, draft, and test events, and events with no host.
- **Month:** Asia/Bangkok month in which the event **ends**. Reviews submitted in the window still count toward that month.
- **Revenue:** Finance supplies one ledger figure for the month. Exact treatment of lifetime memberships, refunds, fees, and tax is confirmed with finance before live payouts.
- **Zero-point month:** Record the pool as **undistributed** and create no allocations until finance decides carry-forward vs hold.

### Month close timeline

1. While the month is open, show **provisional** points and earnings (and when the estimate was last updated).
2. Keep the month-close hold open through **7 days** after month end (separate from the 48-hour per-event form).
3. After the window, reconcile revenue and attendance, then store a **finalized** statement (retry-safe; no duplicate pay).
4. Round only at payout: floor shares in the smallest currency unit; assign leftover cents by largest remainder, breaking ties with a stable facilitator ID.
5. Record later refunds, chargebacks, or points corrections as linked adjustments with a reason; keep the original statement.
6. If payouts are quarterly, sum finalized months plus adjustments.

**Before live payouts, confirm with finance:** (1) exact revenue base; (2) how to handle an undistributed zero-point pool.

---

## 4. What people see in the app

| Screen | Show |
| --- | --- |
| My Earnings · Month | Events hosted, credited points, share of all points, estimated/final earnings, adjustments/advances, payout status |
| My Earnings · Event | Title, date, RSVPs, attendees, completions, ratings, written reviews, sharers, points by action, totals, co-host credit |
| Open Accounting · Month | Eligible events, total points, leader(s), revenue, 25% pool, allocated, undistributed |
| Open Accounting · Facilitator | Name, credited points, share, amount (aggregates only) |

Advances: show **gross**, **advance applied**, and **remaining payable** as separate lines.

---

## 5. Implementation and launch checks

- Store actions with a unique key for event + member + action type; keep rating and review on one member response.
- Derive totals from those records so retries, double-clicks, and edits cannot inflate points.
- Score each recurring occurrence separately.
- Use the same monthly statement for My Earnings and Open Accounting.
- Record attendance corrections and point reversals with who changed them and why.
- Version scoring rules by accounting month so past statements stay reproducible.

**Pre-launch tests:** no-show; walk-in; partial attendee; all five star ratings; review edit; duplicate share; canceled event; month-end review; co-host split (if supported); zero-point month; and one full sample month from event records through statements to the payout ledger.
