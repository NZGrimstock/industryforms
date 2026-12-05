# industryforms.co.nz — Unified Landing Page Conversion Spec (v2)
### Collated from three specs. Conflicts resolved, errors removed, exact copy included.

---

## 0. Read this first — four things you must not put on the page

Two of the three specs recommended claims you cannot currently substantiate. On your highest-traffic page, while publicly undercutting two NZ-owned incumbents who will notice you, these are the most expensive suggestions in the entire set.

| Suggested by | The claim | Why it must not ship |
|---|---|---|
| Gemini | **`4.9★`** in the hero trust bar | **You have zero customers.** This is fabricated social proof on your front page. Under the Fair Trading Act it's a misleading representation, and if a single tradie asks "4.9 from whom?" you lose the sale and the reputation. |
| Gemini | **`14 / 100 claimed`** counter | Same problem if the number isn't real. A counter is powerful *because* it's true. Start it at whatever the honest number is — even `0`. |
| Gemini | **"Data encrypted with enterprise security"** | `COMPLIANCE_GAP_ANALYSIS.md` records that the mobile PowerSync replica (`tradelogix.db`) is **unencrypted plaintext on disk**, and SQLCipher is still an open decision. Don't make a security claim your own audit contradicts. |
| Gemini | **"Xero: Direct Two-Way Sync"** | `lib/xero.ts` exposes `syncInvoiceToXero()` — that reads as a **push**, not two-way. Verify the actual direction before describing it, or just say "invoices sync to Xero." |

**Also drop:** Gemini's comparison-table row claiming incumbents need *"extra hardware / add-ons"* for payments. ServiceM8 ships Tap to Pay on iPhone in NZ, so that line is checkably wrong.

**The rule for this page: every claim must be something you could defend in writing to the Commerce Commission tomorrow.** You have real advantages. You don't need invented ones.

---

## Scorecard — what each spec contributed

| | Best contributions | Errors |
|---|---|---|
| **Claude (v1)** | Xero absence (repo-verified); honest social-proof substitutes; dual CTA; "coming soon" as a conversion killer; NZ-first; substantiation risk | Under-weighted **feature bloat** as the core structural problem. Put the offline video too far down the page. |
| **ChatGPT** | **Feature bloat is the real structural issue** — the page sells 35 features and should sell 4 outcomes. **Video beside the hero**, not mid-page. "Three things you'll notice immediately" beats abstract section labels. **"What happens after my trial?"** FAQ. Shorter CTA. | Founding **100** and **90 days free** again. Wants a Tradify section mid-page *and* says don't make the homepage a comparison page — contradictory. "Is Industry Forms a replacement for Tradify? Yes" as an FAQ is a substantiation trap. |
| **Gemini** | **Email micro-form inside the hero** — best single mechanical idea in the set. **Trade selector row** reusing your existing `/trades/` pages. "5-Second Tradie Test" as a framing device. "Tradies hate the word *demo*." Friction audit. | The four unshippable claims above. Founding 100 again. Reintroduced Australia after you specified NZ-only. |

**Net:** ChatGPT diagnosed the structure best. Gemini designed the mechanics best. I verified what's actually true. This document is all three.

---

## The diagnosis, merged

Two problems, and the second one is bigger than I originally credited:

1. **No evidence and no answer to "does it work with Xero?"** — the visitor never says so, they just leave.
2. **The page sells 35 features when it should sell 4 outcomes.** ChatGPT is right. Bookings, AI quotes, deposits, leads, GPS, multiple visits, custom statuses, Stripe, inventory, stock, gross profit, forms, compliance, AI to-dos, Google Calendar, role permissions, reporting — all on one page. That's impressive. It is not persuasive. A tradie doesn't think *"35 features!"*, they think *"will this make my life easier, and how long will it take me to learn?"* Volume of features reads as **setup cost**, not value.

**The test the page has to pass** (Gemini's framing, and it's the right one): a plumber on an iPhone in a ute, five seconds. Does he know what it is, that it works with Xero, and that trying it costs nothing?

---

# The changes, in priority order

## P1 — Xero. Above the fold. *(All three specs agree — strongest signal in the set)*

Confirmed by reading the full rendered page: **the word "Xero" appears nowhere.** Not the hero, not the features, not the FAQ, not the footer. Your *"What makes it different"* FAQ lists Google Calendar and Stripe and skips the one integration every NZ tradie checks first.

In NZ this isn't a differentiator — it's a **qualifier**. Missing it doesn't lose you a comparison; it silently removes you from the shortlist.

- **Hero eyebrow:** `BUILT IN NEW ZEALAND · SYNCS WITH XERO`
- **Integration strip** under the hero: *Works with what you already use* — `Xero` · `Stripe` · `Google Calendar` · `Google Play`
- **New first FAQ:**
  > **Does it work with Xero?**
  > Yes. Connect your Xero organisation once and your invoices sync across — no re-keying, and your accountant sees the same numbers you do.
- **Its own section** further down (ChatGPT's, and it's the right framing):
  > ## Industry Forms + Xero
  > **Keep Industry Forms for managing the work. Keep Xero for the accounts. No double handling.**
- Add Xero to the **"Included in all plans"** list.

⚠️ **First: confirm `XERO_CLIENT_ID` / `XERO_CLIENT_SECRET` are set in Vercel.** `PROJECT_STATE.md` (2026-07-07) says they were only ever in `.env.local`. And confirm the sync direction before you describe it.

---

## P2 — Cut the homepage from 35 features to 4 outcomes *(ChatGPT's insight — the biggest structural fix)*

Your current section labels are abstract and do no selling: **Winning Work · On The Tools · Getting Paid · Business Health.** Nobody is searching for "business health."

**Replace with four benefit headlines, directly under the hero:**

> ### 📶 Work anywhere
> **No reception? Keep working.**
>
> ### ⏱ Track time automatically
> **Stop reconstructing your day from memory.**
>
> ### 💰 Get paid on site
> **Invoice before you leave the driveway.**
>
> ### 📱 Chase automatically
> **Let SMS follow up the money.**

**Then expand only three of them**, numbered, as the body of the page:

> ## Three things you'll notice in the first week
>
> **01 — Work without reception.** Notes, photos, signatures, forms and time captured offline. Everything syncs the moment you're back in range.
>
> **02 — Get paid before you leave.** Job time and materials become an invoice you send from the field. *(If Tap to Pay is live: and your customer can tap their card on your phone to pay it.)*
>
> **03 — Stop chasing customers.** Automatic SMS reminders on quotes and overdue invoices, so you're not making the awkward phone call.

**Everything else — inventory, POs, gross profit, AI to-dos, Google Calendar, role permissions, booking websites, deposits, lead tracking — moves to `/features` and the trade pages.** They're not deleted, they're demoted. They're reassurance for someone already interested, not persuasion for someone deciding.

---

## P3 — Social proof: you have none, so substitute honestly

No testimonials, no logos, no counts, no ratings. (Your CSS has a `.testimonial-quote` style with nothing using it.) You're asking a tradie to trust an unknown brand against Tradify's 60,000 users and 4.6★ Xero App Store rating.

**Three honest substitutes, in order of power:**

### 3a. The founder — put your face and name on the page

Your single strongest asset, completely absent. All three specs independently identified this.

> ## Who's behind this
>
> *[photo — phone camera, on a site or in the van. Not a headshot.]*
>
> **I'm Josh. I built Industry Forms because the apps I was paying for cost $49–65 a month and still couldn't work in a roof space.**
>
> It's built in New Zealand for trade businesses of one to ten people. I'm not a call centre — if you sign up I'll set it up with you personally, and you'll have my actual number.
>
> If something doesn't work, tell me. If you need a feature, tell me.
>
> **— Josh, Industry Forms**
>
> **[ I'll set it up with you → ]**

Tradify can't say this. Fergus can't say this. It is the *only* advantage a company of one has over a company of sixty, and you're currently hiding it.

### 3b. Founding 25 — real scarcity, honestly counted

Replace *"Intro price, locked in for 2026"* — that expires in four months and creates no urgency.

> ## The Founding 25
> The first 25 NZ trade businesses get **$19/month locked for life**, 28 days free, and I'll set it up with you personally.
>
> In return: your honest feedback, and a review after a month.
>
> **`3 / 25 claimed`**
>
> **[ Claim a founding spot ]**

**Both other specs said 100. Use 25.** A counter reading `3 / 100` tells every visitor that 97 people looked and passed — that's anti-social-proof. At `3 / 25` it reads as early; at `19 / 25` it reads as urgent. You can always open a Founding 50 afterwards, and the second cohort is easier *because the first one exists*.

**And never fake the number.** Wire it to the real count.

### 3c. Risk reversal, stated plainly at the pricing section

> **No credit card. No contract. Cancel in one click.**
> **Your data is yours** — export everything to CSV any time, including if you leave.

That second line matters more than you'd think. The unspoken fear about moving job history into an unknown app is being trapped. Say it out loud.

---

## P4 — Two conversion paths, and capture the email in the hero

Every CTA currently says *"Start 4-Week Free Trial."* Starting a trial is **high-commitment** — it means changing how you run your business this week. At ~100 visitors/month you're harvesting only the ready-now buyers and losing every warm one without a trace.

### 4a. Email micro-form in the hero *(Gemini's best idea — adopt it)*

Don't bounce them to a separate signup page. Capture the email where they're already looking:

> `[ your@email.co.nz ]` **[ START FREE → ]**
> No credit card · 28 days · Cancel anytime

Even if they abandon the rest of signup, you have an email and a reason to text or call. Right now an abandoned signup leaves you nothing.

### 4b. A second, lower-commitment CTA everywhere

| Position | Primary | Secondary |
|---|---|---|
| Hero | `START FREE — 28 DAYS` | *Prefer a hand? I'll set it up with you →* |
| Mid-page | `START FREE — 28 DAYS` | *Watch it work with no reception (90s)* |
| Final | `START FREE — 28 DAYS` | *Book 15 minutes with Josh* |

**Never use the word "demo" or "sales call."** Gemini is right — tradies hear those as *"someone's going to ring me and not stop."* Say *"I'll set it up with you"* or *"book 15 minutes with Josh."*

This is also your outbound engine: every booking is a conversation, and conversations are where your first ten customers actually come from.

### 4c. Sticky mobile CTA bar

Fixed bottom bar on mobile: **`Start free`** / **`Book a call`**. Your audience is on a phone, the page is long, the CTA scrolls away. This typically lifts mobile conversion more than any copy change.

---

## P5 — Prove offline. Twice, in two different ways.

Offline is your genuine technical moat (PowerSync), Tradify's most-criticised gap, and in NZ — roof spaces, crawl spaces, rural jobs — the most credible claim on the page. Right now it's one clause in a subhead.

**Two videos, two jobs** (ChatGPT was right that the hero needs one; my mid-page section is a different asset):

1. **Hero, beside the copy — 20–30s silent loop.** Job → time → invoice → SMS → paid. Caption: *"From job to paid, without the admin."* This replaces the static dashboard mockup as the hero visual, and it's far more persuasive.
2. **Mid-page section — the 90-second signal test.**
   > ## No reception? Keep working.
   > *[airplane mode on → complete a job, photos, signature, invoice → drive back into coverage → it syncs]*
   >
   > Every job app needs signal. This one doesn't.

Both are free to produce on your phone this weekend.

---

## P6 — Pick a country

The page says *"NZ & AU"* six times, and Gemini's rewrite reintroduced it. Your campaign is NZ-only, and to a Kiwi visitor "NZ & AU" reads as generic offshore software. Fergus wins business specifically by being unambiguously, locally, ours.

**Say New Zealand** — title, hero, schema, FAQ. Australia gets its own page when you actually market there.

> `<title>` **Job Management Software for NZ Tradies | Industry Forms**

---

## P7 — "iPhone app · Coming soon" is ending visits

It's in the hero, it's one of the first concrete things read, and a large share of NZ tradies are on iPhone. Your repo shows a completed Apple *Tap to Pay on iPhone* submission, so the label may already be stale.

- **If iOS is live:** App Store badge immediately, and promote Tap to Pay — *"take card payments on your phone, no hardware"* is strong and demonstrable.
- **If still in review:** *"iPhone app in review — the web app works on any phone today"* plus email capture. "Coming soon" with no date reads as vapour; a stated status reads as momentum.
- **Also promote the Play Store build to Production** — the badge currently points at something the public can't install.

**Don't put an Apple Tap to Pay badge in the trust bar until it's approved and live.**

---

## P8 — Trade selector row *(Gemini's, and it's clever)*

You already have eight trade pages. They're only in the footer.

> ### What do you do?
> `Electrician` · `Plumber` · `Builder` · `HVAC` · `Painter` · `Roofer` · `Handyman` · `Garden care`

Deep-link each to the existing `/trades/` page. Costs nothing, uses assets you've already built, and instantly makes the visitor feel the page is about them. Also gives you a strong intent signal in analytics — you'll learn which trade converts, which tells you where to point the ad budget.

---

## P9 — Comparison: a price anchor and a link, not a table

**This is where the two other specs directly contradicted each other.** Gemini wants a full feature comparison table on the homepage. ChatGPT says keep the homepage about you and leave comparison to dedicated pages — while also proposing a mid-page Tradify section.

**Resolution: one verifiable price line plus a link band. No feature table on the homepage.**

Why: a feature table forces you to make competitor claims you must substantiate on your busiest page, and it invites the visitor to start evaluating on **maturity and ecosystem — where you currently lose**. But Gemini is right that you shouldn't make them leave your site to compare. Price is one fact, easy to verify, and it's the comparison you win.

Place it above the FAQ:

> ### Already looking at something else?
> Fair enough. Tradify starts at $49/month for a sole trader. Fergus starts at $49 + GST. Industry Forms is **$29**.
>
> Here's the honest comparison, including where they beat us.
>
> `vs Tradify` · `vs Fergus` · `vs ServiceM8` · `vs Jobber`

*"Including where they beat us"* is doing real work. It's the cheapest credibility on the page and it's why someone will believe the rest of what you've written. Date the pricing figures and cite the source on the comparison pages.

**Reject ChatGPT's FAQ "Is Industry Forms a replacement for Tradify? Yes."** Naming a competitor in your own FAQ and claiming replacement is a substantiation trap on a page you can't easily footnote.

---

## P10 — Remove the 12-hour claim entirely

> *"The average tradesperson loses 12+ hours weekly to scheduling, invoicing, and chasing payments manually."*

ChatGPT says delete rather than soften, and that's the right call — you don't need it, and it's a factual claim about an identifiable group that the Commerce Commission could ask you to substantiate.

**Replace with:**

> ### Most of your week's admin happens after 6pm.
> Quoting, invoicing, chasing payments — the work that only starts once the actual work has finished.

Same emotional punch, nothing to prove.

*(The "$8.4k" is inside a dashboard mockup, not a results claim — that one's fine.)*

---

## P11 — FAQ rewrite

Order matters; put the disqualifying questions first.

1. **Does it work with Xero?** *(new — P1)*
2. **Does it work without internet?** *(exists — expand to say exactly what works offline)*
3. **What happens when my trial ends?** ← **ChatGPT's catch, and it's the most important missing question.** Be completely explicit: read-only, locked, or downgraded? Ambiguity here kills signups from cautious buyers, who are most of your market.
4. **How long does setup take?** — *"You can be running your first job in about ten minutes, or I'll set it up with you personally."*
5. **Do I need a credit card?** — No.
6. **Can I cancel any time?** — Yes, one click, and you can export everything.
7. Existing questions.

---

## P12 — Friction fixes worth more than most of the copy

| Touchpoint | Problem | Fix |
|---|---|---|
| **Signup form** | Password, company details, phone all upfront | **Name, email, trade type. Nothing else.** Password on step 2, inside the app. |
| **Mobile nav** | CTA hidden in a dropdown | Sticky bottom bar (P4c) |
| **Page weight** | Animated grain, three ambient orbs, IntersectionObserver reveals, sticky ticker — on a page whose audience is on 4G in a van | Run mobile PageSpeed Insights. **If LCP is over 2.5s you're losing paid clicks before the page paints**, and no copy change recovers those. |
| **Footer** | Generic copyright | *"Built in New Zealand. Cancel any time — export your data whenever you want."* |

---

# The hero, word for word

> `BUILT IN NEW ZEALAND · SYNCS WITH XERO`
>
> # Paperwork shouldn't be your second trade.
>
> ### Industry Forms handles the admin so you can get on with the work.
>
> Track jobs and time. Work without reception. Invoice from the driveway. Let SMS chase the money.
>
> **From $29/month · 28 days free · No credit card**
>
> `[ your@email.co.nz ]` **[ START FREE → ]**
>
> *Prefer a hand? I'll set it up with you personally →*
>
> **✓ Works offline  ✓ Syncs with Xero  ✓ Automatic time tracking  ✓ SMS follow-ups**
>
> *— beside: 20-second product loop, job → time → invoice → paid —*

Keep your existing H1. It's the best line on the site and neither of the other specs improved on it.

---

# Final page order

| # | Section | Status |
|---|---|---|
| 1 | **Hero** — Xero eyebrow, email micro-form, dual CTA, product loop | rewrite |
| 2 | **Integration strip** — Xero · Stripe · Google Calendar · Google Play | new |
| 3 | **Four outcomes** — offline / time / paid / chase | rewrite of section labels |
| 4 | **The pain** — "most of your admin happens after 6pm" | rewrite, claim removed |
| 5 | **No reception? Keep working** — 90s signal test | new |
| 6 | **Three things you'll notice** — 01/02/03 | rewrite |
| 7 | **Industry Forms + Xero** | new |
| 8 | **The workflow** — enquiry → quote → job → invoice → paid | keep, make dominant |
| 9 | **The real app, not a mockup** | keep — strong positioning already |
| 10 | **What do you do?** — trade selector | new |
| 11 | **Who's behind this** — founder | new |
| 12 | **Pricing** + Founding 25 + risk reversal | rewrite |
| 13 | **Already looking at something else?** — price anchor + links | new |
| 14 | **FAQ** — Xero first, trial-end added | reorder |
| 15 | **Final CTA** — dual path | keep, strengthen |
| — | **Sticky mobile bar** | new, all viewports below md |

Everything cut from the homepage goes to `/features` and the trade pages. Nothing is deleted.

---

# If you only do four things

1. **Xero above the fold** — after confirming it works in production
2. **Cut the homepage to four outcomes** — the other 30 features move to `/features`
3. **Your face, your name, and "I'll set it up with you"**
4. **Email capture in the hero + Founding 25 counter**

Those four cost nothing, need no new features, and answer the four questions every visitor is silently asking: *does it fit my setup, is this simple enough to actually switch to, is anyone real behind it, and why act today.*

---

*Based on the full rendered content of `index.html`, plus `lib/xero.ts`, `PROJECT_STATE.md` and `COMPLIANCE_GAP_ANALYSIS.md`, as at 14 August 2026.*
