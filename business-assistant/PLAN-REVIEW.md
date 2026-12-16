# Review: AI Business Assistant build plan, version 2

Review of the 22-page draft dated 16 December 2026. All figures below come from
the plan's own assumptions unless marked otherwise. Anything about current
prices, exchange rates or law should be checked again before it is relied on.

## In short

The plan is strong on the product and on safety. The question-to-answer
pipeline, the "Is this what you meant?" fallback, the per-client dictionary, the
sync agent and the gated roadmap are all sound, and the risk table is thorough.

Fix four things before showing this to owners or investors:

1. **The price tiers have cliffs.** A client can pay less after adding users.
2. **The fair-use limit (30 a day) is three times the usage the costs assume (10 a day).**
   Heavy users can cost more than they pay.
3. **The sample numbers in the screen designs don't add up**, and a jeweller will notice.
4. **The dashboard shows "Stock value AED 6.2M"**, while the voice screen says purchase
   costs are not connected. Both can't be true.

## What is strong

- **"The AI writes queries, never numbers"** with a validator, role filters added by the
  engine and an audit log. This is the right design for owners who must trust a number.
- **Refusing and offering options** when the data can't answer, and logging the gap.
  The gaps also become a sales signal for the next connector.
- **The sync agent as the default.** It needs no IT work, opens no inbound ports, pauses
  when the server is busy, and every answer shows "Data as of".
- **ERP templates as the long-term advantage.** Onboarding time per client falls with
  each client on the same ERP.
- **Gates before spending** (5 of 15 owners would pay, 9 in 10 answers right, 2 of 3
  pilots pay).
- **A UAE-first legal view**, including DIFC and ADGM, and voice audio deleted after
  it is turned into text.

## Findings and fixes

### 1. Pricing: the bill drops when a client grows (high)

The plan's tiers apply one price per user to *all* users:

| Users | Plan v2 monthly price | One more user | Price then |
|---|---|---|---|
| 50 | AED 1,750 (35 × 50) | 51 | AED 1,530 (30 × 51) |
| 200 | AED 6,000 (30 × 200) | 201 | AED 5,025 (25 × 201) |
| 500 | AED 12,500 (25 × 500) | 501 | AED 10,020 (20 × 501) |

Clients between about 44 and 50 users will be better off adding users they don't need.

**Fix: price in bands, like a tax table.** The AED 1,000 minimum covers the first 28 users.
Users 29–50 cost AED 35 each, 51–200 AED 30, 201–500 AED 25, and above 500 AED 20.

| Users | Plan v2 | Banded | Banded per user |
|---|---|---|---|
| 25 | 1,000 | 1,000 | 40.0 |
| 50 | 1,750 | 1,770 | 35.4 |
| 100 | 3,000 | 3,270 | 32.7 |
| 500 | 12,500 | 13,770 | 27.5 |
| 1,000 | 20,000 | 23,770 | 23.8 |

The bill only ever goes up, big clients still pay less per user, and margins at the
large end improve. The **Plan check** tab in the prototype plots both lines.

### 2. Fair use: the limit allows three times the costed usage (high)

The costing assumes 10 questions a user a day. The fair-use limit is 30. Using the plan's
own numbers (AED 0.04 per AI-answered question, 30% answered from saved questions, 20% by
voice, WhatsApp AED 3, storage AED 1), a user who asks 30 a day costs about:

- AI: 30 × 26 × 70% × 0.04 = **AED 21.8**
- Voice: about **AED 3.0**
- WhatsApp and storage: **AED 4**
- **Total ≈ AED 29 a month**, before the fixed per-client costs

That is above the AED 20–25 per user on the Business and Enterprise plans, and close
to the AED 30 Growth price. Only a few heavy users are needed to wipe out a client's margin.

**Fix:** give each client a monthly **pooled allowance** (for example 12 questions × users ×
26 days), keep 30 a day per user only as a hard stop against misuse, and sell the extra
question packs above the pool. Saved questions should not count against the pool, which
rewards clients for confirming answers.

### 3. Sample numbers in the screen designs don't add up (high)

The plan says the AI never invents numbers, so the mock-ups must not contain numbers that
can't be true together:

| Where | What it says | Why it doesn't fit |
|---|---|---|
| Figure 2 | Gold sold today 1,920 g; today's sales AED 184,300 | 1,920 g of gold is worth far more than AED 184,300 at any recent gold price |
| Figure 2 | Month-to-date by branch: 1.42M + 1.13M + 0.96M + 0.71M = AED 4.22M | The 14-day chart runs at about AED 140k–185k a day, which is about AED 2.4–2.6M by mid-month |
| Figure 1 | Gold chains AED 412,750 for 1,286 g | About AED 321 a gram including making charges, which looks low for 22K; check it against current rates |
| Figure 1 | "Up 12% on last Tuesday" | The plan is dated Wednesday 16 December; say "same day last week" or date the screen on a Tuesday |

**Fix:** use one sample data set where every total ties up. The prototype does this. Today's
branches add up to AED 184,300, staff add up to their branches, the month equals the sum of
the days (AED 2,433,200), and chains come to 868 g for AED 412,750 (about AED 475 a gram).

### 4. "Stock value" contradicts the profit answer (high)

Figure 2 shows **Stock value AED 6.2M**, while Figure 1 says "I can't see purchase costs in
your ERP". Stock value needs either cost or a stated valuation rate. A 4-branch jeweller's
stock may also be much larger than AED 6.2M, which makes the number look wrong.

**Fix:** show gold stock in **grams and pieces**. If a value is wanted, value it at today's
gold rate and label it ("at today's 22K rate of …").

### 5. The sentence can still invent a number (medium)

"The AI only writes the query" covers the number in the big card. It does not cover the
explanation ("Deira is the top branch with…") if a language model writes that sentence.

**Fix:** build sentences from templates filled by code from the query result. Or run a
number check that refuses to send any reply containing a number not found in, or worked
out by code from, the result. The prototype uses templates.

### 6. "Very similar" saved questions can give the wrong day (medium)

Section 5 step 3 runs a saved query when "the same or a very similar question" was
confirmed. But "sales today" and "sales yesterday" are nearly identical text.

**Fix:** save each confirmed question as a **template with blanks** for date range, branch,
item filters and the role filter. Match on meaning, then fill the blanks from the new
question. Test dates and branches as part of the golden questions.

### 7. The sync agent misses deletions (medium)

Reading "rows changed since the last run" by modified date or row version does not see
rows that were deleted. Some ERPs hard-delete cancelled bills. The copy then drifts from
the ERP's own reports, which is exactly what shadow mode will catch, but too late.

**Fix:** run a nightly check of row count and total per day and branch against the live
database. Reload any day that differs, and show an alert if it keeps happening.

### 8. Tally needs its own fallback (medium)

Tally's XML server answers only while TallyPrime is open on that machine. That is often a
desktop that is switched off at night, which is when the plan's full refresh runs.

**Fix:** schedule Tally refreshes during working hours, alert when Tally has not answered
for a set time, and offer a scheduled export as the fallback.

### 9. Team cost and break-even are missing (medium)

The team costs INR 5–7 lakh a month at scale, roughly AED 21,000–30,000 at about 24 INR per
AED (check the current rate). With AED 375–575 margin a month from a 25–50 user client,
break-even needs roughly **35–80 such clients**, before setup fees. The plan never puts
these two numbers side by side.

**Fix:** add a one-line break-even, and treat setup fees (AED 3,000–10,000) as the cash that
funds onboarding.

### 10. Gates and timeline (low)

- **Gate 2** ("9 in 10 answers right") counts a refusal the same as a wrong number. Track
  them separately: at least 90% correct, and close to 0% wrong. When unsure, the assistant
  should ask, not answer.
- **Gate 1** ("5 of 15 owners would pay"): ask for a signed letter of intent or a small paid
  deposit for the pilot; spoken interest is weak evidence.
- **WhatsApp approval** (Meta business verification, number and message templates) takes
  time and is on the MVP's critical path. Start it in month 1.
- **Arabic voice:** collect the 50 real staff recordings in month 1 too, so the
  speech-to-text choice is made before the build, not during the pilots.

### 11. Smaller points

- **Competition:** add the ERP vendors' own AI features and general AI assistants that can
  now connect to databases. The answer stays the same (local ERPs, Tally, WhatsApp, Arabic
  voice, done-for-you setup), but readers will ask.
- **Roles:** the plan says salary data is for owner and HR only. Also decide whether
  branch managers see other branches' stock (useful for transfers) and whether
  salespeople see rankings (motivating, but sensitive).
- **Open question to add:** who owns the semantic map and saved questions if the client
  leaves? The contract should say.

## Suggested changes for version 3

1. Replace the price table with banded pricing and add a break-even line.
2. Change fair use to a pooled monthly allowance, with 30 a day as a hard stop.
3. Redo Figures 1 and 2 from one consistent sample data set, and drop "Stock value"
   or label it with a gold rate.
4. Add the number check (templates or result-matching) to section 5.
5. Describe saved questions as templates with blanks.
6. Add the deletion check to section 4, and the Tally fallback.
7. Split Gate 2 into "correct" and "wrong" rates; move WhatsApp approval and voice
   recordings into month 1.

## How the prototype reflects this review

The clickable sample in this folder now follows the plan's screens and fixes the issues
above. See the README for what to try.
