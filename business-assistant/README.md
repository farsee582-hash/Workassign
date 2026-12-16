# Business Assistant — clickable sample

A clickable sample of a WhatsApp-style AI assistant for small and mid-size UAE
businesses, starting with jewellery and retail. Staff ask about their business
data by text or voice note, in English or Arabic. They get back a number, a short
explanation, a chart and a "Data as of" time.

It follows the build plan (version 2) and fixes the problems found in it. See
**[PLAN-REVIEW.md](PLAN-REVIEW.md)** for the review.

**Everything here is made up.** Nothing connects to a real ERP, Tally, CRM, HRMS
or AI service, and the page makes no network calls. A simple matcher stands in
for the AI. It maps each question to an answer built from `data.js`, and the
sentences are filled in by code, so no number can appear that isn't in the data.

## Run it

Open `index.html` in any browser. There is nothing to install and no server.
It works on a computer or a phone. To share it as a link, turn on GitHub Pages
for the repository and open `/business-assistant/`.

## The three tabs

**Phone · WhatsApp**: the staff chat (Figure 1 of the plan).
- Answers show the number, the change, an explanation and a chart.
- Each answer also shows "Data as of 6:40 pm" and whether it came from a saved
  question (no AI call) or an AI query.
- Below that are follow-up chips, *Play answer*, Download Excel / PDF, and 👍 / 👎.
- **How this was calculated** shows the steps, then each pipeline stage: who is
  asking, the words mapped, saved answer or AI, the checks, and the read-only query.
- **Asking as** switches between the owner, a branch manager (Sharjah), a
  salesperson (Deira), accounts, and a salesperson already at the 30-a-day limit.
  Each role sees different data, which the engine enforces.

**Web app**: the owner's site (Figures 2 and 3).
- **Dashboard:** an ask bar, key numbers, the 14-day trend, branch sales this month,
  recent questions, usage against the fair-use limit, AI cost today, and connected data.
- **Ask:** the same assistant in the browser.
- **Saved questions:** the questions answered with no AI call, with how often each was used.
- **Reports:** scheduled reports.
- **Dictionary:** the client's words, with new words waiting for a yes. You can
  switch between two sample clients.
- **Users:** roles, what each person sees, downloads on or off, fair use, and a
  leaver whose access was removed.
- **Download log:** every download and every question.

**Plan check**: a cost and pricing calculator using the plan's assumptions.
It shows the price cliffs in the current tiers against a banded price, plus the
review's findings.

## Things to try (phone)

1. "What are today's sales by branch?" → AED 184,300, up 12% on last Tuesday. Tap
   *How this was calculated*, then *Show the query*. Tap *Compare with yesterday*.
2. 🎤 "What is our profit on gold chains this month?" → it can't see purchase costs,
   so it offers three options. Tap one: the answer appears, and the meaning is
   saved for this client, so next time there's no AI call.
3. 🎤 "Old gold received today" → a new word. Tap *Yes* and it is added to the
   dictionary and answered. Or confirm it on the web app's Dictionary page.
4. "What were gold chain sales this month?" → an AI query. Tap 👍 and it becomes a
   saved question.
5. "Send me the closing report every night at 9 pm" → scheduled. Preview it, then
   see it under Web app → Reports.
6. Switch **Asking as** to *Rashid K. — Salesperson* and ask about customers owing
   money (blocked), then about today's sales (his own only). Switch to *Omar S.* to
   see Sharjah only.
7. Download Excel or PDF, then open Web app → Download log.

The **EN | ع** button sets the reply language: follows the question, English, or Arabic.

## Notes

- **Download Excel** saves a `.csv` file, which opens in Excel. **Download PDF** builds
  a simple one-page PDF in the browser. Both are blocked for roles without download rights.
- **Play answer** uses a voice already installed on the device, if there is one.
  Nothing is sent anywhere.
- **Voice notes** are pre-made samples; no microphone is used.
- The calculation steps, queries and PDFs are in English. The chat answers support Arabic.
- Changes (dictionary, saved questions, reports, question counts) last until the page is reloaded.

## Files

- `index.html` — page layout
- `styles.css` — styles
- `data.js` — all sample data, users, dictionary and saved questions (totals tie up)
- `engine.js` — the simulated pipeline: roles, dictionary, matching, saved answers, queries
- `app.js` — chat, charts, downloads, web app pages and the plan check
- `PLAN-REVIEW.md` — the review of the build plan
