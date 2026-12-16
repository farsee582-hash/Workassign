# Business Assistant — clickable sample

A clickable sample of a WhatsApp-style AI assistant for small and mid-size UAE
businesses (jewellery and retail first). Staff ask about their business data by
text or voice note, in English or Arabic, and get a number, a short
explanation, a chart and a "Data as of" time.

**Everything here is made up.** Nothing connects to a real ERP, Tally, CRM, HRMS
or AI service, and the page makes no network calls. The "AI" is a simple matcher
that maps a question to a fixed answer built from `data.js`. It never makes up a
number: if a question isn't covered by the data, it says so.

## Run it

Open `index.html` in any browser (double-click it). No install, no server, no build.
It works on a computer or a phone browser.

To share it as a link, turn on GitHub Pages for this repository and open
`/business-assistant/`.

## Screens

| Tab | What it shows |
|---|---|
| **Phone chat** | WhatsApp-style chat. Type a question, tap a sample, or tap the mic to send a sample voice note. Answers show the number, the change, an explanation, a chart, "Data as of 6:40 pm", a "How this was calculated" link and Download Excel / Download PDF. |
| **Owner dashboard** | Key numbers, recent questions (live from the chat), questions this week, connected data, and each user's usage against the fair-use limit of 30 questions per user per day. |
| **Admin** | Each client's word dictionary (e.g. *gross* = gross weight column, *godown* = warehouse) and saved, confirmed questions, with Approve / Reject. |

## Things to try

1. **"Today's sales by branch?"** → AED 184,300, up 12% on last Tuesday, bar chart by branch.
2. **Voice note: "What is our profit on gold chains this month?"** → the assistant
   says it can't see purchase costs, so it can't work out profit, and asks
   *Is this what you meant?* with three options. Tap one to get that answer.
3. Go to **Admin** → the tapped meaning is waiting as *Pending review*. Approve it,
   go back to the chat and send the same voice note again: it's now answered
   directly ("Answered using a saved, confirmed question").
4. **"How much 22kt chain stock is in the godown?"** → read using the client's
   dictionary (godown = warehouse, 22kt = 22K).
5. Other samples: top salesperson this month with leave days, Instagram leads
   that became bills, customers owing money for more than 60 days (with a
   downloadable list), and an Arabic question.
6. Keep asking until the counter in the chat header reaches 30/30 to see the
   fair-use message. On the dashboard, **Allow 10 more** lifts it.

The **EN | ع** button in the chat header switches reply language: automatic
(follows the question), English only, or Arabic only.

## Notes on downloads

- **Download Excel** saves a `.csv` file, which opens in Excel (Arabic-safe UTF-8).
- **Download PDF** builds a simple one-page PDF in the browser.
- The step-by-step "How this was calculated" text and the PDF are in English.

## Files

- `index.html` — page layout
- `styles.css` — styles (phone frame on desktop, full screen on a phone)
- `data.js` — all sample data, users, dictionary and confirmed questions
- `app.js` — question matching, answer cards, charts, downloads, dashboard, admin

Changes (new dictionary words, approvals, question counts) last until the page
is reloaded.
