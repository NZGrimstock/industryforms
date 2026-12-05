# industryforms.co.nz — Landing Page Conversion Spec
### Prioritised by expected impact. Exact copy included.

---

## The diagnosis in one line

The page is well built and well written — the problem isn't quality, it's that **it asks a stranger to move their entire business across with zero evidence that anyone else has, no answer to "does it talk to Xero", and only one thing to do if they're not ready to sign up today.**

At ~100 visitors/month, the page currently converts only people who arrive ready to buy. Everyone else leaves with no trace.

---

## Priority 1 — Add Xero. Above the fold. *(Highest ROI change on the site)*

**Confirmed by reading the full rendered page: the word "Xero" appears nowhere.** Not in the hero, not in features, not in the FAQ, not in the footer. Your FAQ answer *"What makes it different"* lists Google Calendar and Stripe and skips the one integration every NZ tradie asks about first.

`lib/xero.ts` has a working OAuth flow and `syncInvoiceToXero()`. You built it and hid it.

In NZ this isn't a differentiator — it's a **qualifier**. Missing it doesn't lose you a comparison, it silently removes you from the shortlist. The visitor never tells you; they just leave.

### Changes

**a) Hero eyebrow** — replace `For NZ & AU Tradies` with:

> **Built in New Zealand · Syncs with Xero**

**b) Hero subhead** — append one clause:

> The no-BS app that logs your drives, chases your overdue invoices via SMS, and actually works when you're out of cell reception. **Invoices sync straight to Xero.**

**c) Integration strip** — new thin section directly under the hero:

> **Works with what you already use**
> `Xero` · `Stripe` · `Google Calendar` · `Google Play` · `App Store`

**d) New FAQ, placed first in the list:**

> **Does it work with Xero?**
> Yes. Connect your Xero organisation once and invoices sync across automatically — no re-keying, and your accountant sees the same numbers you do.

**e) Add Xero to the "Included in all plans" list.**

⚠️ **Before any of this: confirm `XERO_CLIENT_ID` / `XERO_CLIENT_SECRET` are set in Vercel.** `PROJECT_STATE.md` (2026-07-07) says they were only ever in `.env.local`. Advertising a broken integration is worse than advertising none.

---

## Priority 2 — There is zero social proof on the page

No testimonials, no logos, no customer count, no reviews, no ratings. (Your CSS even has a `.testimonial-quote` style with nothing using it.) You're asking a tradie to trust an unknown brand against Tradify's 60,000 users and 4.6★ Xero App Store rating.

You have no customers yet, so **you cannot fake this — but you can substitute for it honestly.** Three substitutes, in order of power:

### 2a. The founder. Put your face and your name on the page.

This is the single strongest asset you have and it's completely absent. New section, placed immediately after the problem section:

> ### Who's behind this
>
> *[photo of you — phone camera, on a site or in the van, not a headshot]*
>
> **I'm Josh. I built Industry Forms because the apps I was paying for cost $49–65 a month and still couldn't work in a roof space.**
>
> It's built in New Zealand, for NZ trade businesses of one to ten people. I'm not a call centre — if you sign up, I'll set it up with you personally, and you'll have my actual number.
>
> **[Book 15 minutes with me]**

Tradify cannot say this. Fergus cannot say this. It is the only advantage a company of one has, and right now you're hiding it.

### 2b. Founding 25 — real scarcity, honestly counted

Replace the vague *"Intro price, locked in for 2026"* on the pricing cards. "Locked in for 2026" expires in four months and creates no urgency.

> ### The Founding 25
> The first 25 NZ trade businesses get **$19/month locked for life**, 28 days free, and I'll set it up with you personally.
>
> In return I'd like your honest feedback and a review after a month.
>
> **`9 / 25 claimed`**
>
> **[Claim a founding spot]**

**Never fake the counter.** Start it at whatever the real number is. Use 25 — not 100. A counter reading `3 / 100` tells every visitor that 97 people looked and passed.

### 2c. Risk reversal, stated plainly near the pricing

> **No credit card. No contract. Cancel in one click.**
> **Your data is yours** — export everything to CSV any time, including if you leave.

That last line matters more than you'd think. The unspoken fear when moving job history into an unknown app is being trapped. Say it out loud.

---

## Priority 3 — You only offer one thing to do

Every CTA on the page is *"Start 4-Week Free Trial."* Starting a trial is a **high-commitment** action — it means committing to actually change how you run your business this week.

At 100 visitors/month you are harvesting only the ready-now buyers and losing every single warm one without a trace.

**Add a second, low-commitment CTA everywhere the primary appears:**

| Position | Primary | Secondary |
|---|---|---|
| Hero | Start 28-Day Free Trial | **Book a 15-min setup with Josh** |
| Mid-page | Start 28-Day Free Trial | **Watch it work with no reception (90s)** |
| Final CTA | Start 28-Day Free Trial | **Book a 15-min setup with Josh** |

The booking link is a free Cal.com or Google Calendar appointment page. **This is also your outbound engine** — every booking is a demo, and demos are where your first ten customers actually come from.

**Also add a sticky mobile CTA bar.** Most of this traffic is on a phone, the page is long, and the CTA scrolls out of sight. A fixed bottom bar with `Start free trial` / `Book a call` typically lifts mobile conversion more than any copy change.

---

## Priority 4 — "iPhone app — Coming soon" is killing conversions

The hero badge currently reads **iPhone app · Coming soon**. A large share of NZ tradies are on iPhone. For them, this line ends the visit — and it's the first concrete thing they read.

Your repo shows a completed Apple *Tap to Pay on iPhone* integration submitted for App Review, so this label may already be out of date.

- **If iOS is live:** replace with the App Store badge immediately. Also promote Tap to Pay — *"take card payments on your iPhone, no hardware"* is a strong, demonstrable differentiator.
- **If still in review:** change to **"iPhone app in review — the web app works on any phone today"** and add an email capture. "Coming soon" with no date reads as vapour; a stated status reads as momentum.
- Also promote the Play Store build from Internal testing → Production. It's sitting in your action items and the badge is currently pointing at something the public can't install.

---

## Priority 5 — Pick a country

The page says *"NZ & AU"* six times. Your whole campaign is NZ-only, and to a Kiwi visitor "NZ & AU" reads as generic offshore software. Fergus wins business specifically by being unambiguously, locally, ours.

**On this page, say New Zealand.** Title, hero, schema, FAQ. Give Australia its own page later when you actually market there.

> `<title>` **Job Management Software for NZ Tradies | Industry Forms**
> Hero eyebrow: **Built in New Zealand · Syncs with Xero**

---

## Priority 6 — You claim offline; you never prove it

Offline is your genuine technical moat (PowerSync), it's Tradify's most-criticised gap, and in NZ — roof spaces, crawl spaces, rural jobs — it's the most credible claim on the page. Right now it's one clause in a subhead and one bullet.

**Embed the 90-second "signal test" video** as its own section, between the problem section and the features:

> ### No reception? Keep working.
> *[video: airplane mode on, complete a job, photos, signature, invoice — drive back into coverage, it syncs]*
>
> Every job app needs signal. This one doesn't. Notes, photos, time, signatures and forms all captured offline, synced the moment you're back in range.

Video on a landing page reliably outperforms a bullet, and it's the one asset you can produce for free this weekend.

---

## Priority 7 — Surface the comparison pages

Your `/alternatives/` pages for Tradify, Fergus, ServiceM8 and Jobber are buried in the footer. Anyone actively comparing — your highest-intent visitor — never sees them.

**Add a band above the FAQ:**

> ### Already looking at something else?
> Fair enough. Here's an honest comparison, including where they beat us.
>
> `Industry Forms vs Tradify` · `vs Fergus` · `vs ServiceM8` · `vs Jobber`

The *"including where they beat us"* line is doing real work. It's the cheapest credibility on the page, and it's the reason someone will trust the rest of what you've written.

---

## Priority 8 — Substantiate the 12-hour claim

> *"The average tradesperson loses 12+ hours weekly to scheduling, invoicing, and chasing payments manually."*

This is a factual claim about an identifiable group. Under the **Fair Trading Act** it needs substantiation, and the Commerce Commission enforces it — a live risk once you're publicly undercutting two NZ-owned incumbents who will notice you.

Either cite the source inline, or soften to:

> **Most of your week's admin happens after 6pm.**
> Quoting, invoicing, chasing payments — the work that only starts once the actual work has finished.

Same emotional punch, nothing to substantiate.

*(The "$8.4k" is inside a dashboard mockup, not a claim about results — that one's fine as is.)*

---

## Recommended page order

Your current order is feature-led. Cold ad traffic needs **proof before features** — they don't yet care what it does, they care whether it's real.

| | Now | Recommended |
|---|---|---|
| 1 | Hero | Hero *(+ Xero, + 2nd CTA, + founding counter)* |
| 2 | Problem | **Integration strip — Xero, Stripe, Google** |
| 3 | Workflow tabs | Problem |
| 4 | Feature grid | **Who's behind this (founder)** ← new |
| 5 | How it works | **No reception? Keep working (video)** ← new |
| 6 | Screenshots | Workflow tabs |
| 7 | Pricing | Feature grid |
| 8 | FAQ | How it works |
| 9 | Final CTA | Screenshots |
| 10 | | **Comparison band** ← new |
| 11 | | Pricing *(+ Founding 25, + risk reversal)* |
| 12 | | FAQ *(Xero question first)* |
| 13 | | Final CTA |

---

## Two adjacent fixes worth more than most of the above

**The signup form.** Whatever this page converts, the form is where it leaks. Ask for **name, email, trade type. Nothing else.** No password creation, no phone, no company size, no credit card. Everything else can be collected after they're in.

**Page weight.** The animated grain texture, three ambient orbs, IntersectionObserver reveals and the sticky ticker are all running on a page whose audience is on 4G in a van. Run it through PageSpeed Insights on mobile — if LCP is over 2.5s you're losing paid clicks before the page paints, and no copy change recovers those.

---

## If you only do three things

1. **Put Xero above the fold** *(after confirming it works in production)*
2. **Add your face, your name, and a "book 15 minutes with me" CTA**
3. **Add the Founding 25 counter to the pricing section**

Those three cost nothing, need no new features, and address the three questions every visitor is silently asking: *does it fit my setup, is anyone real behind this, and why should I act today.*

---

*Based on the full rendered content of `index.html` as at 14 August 2026.*
