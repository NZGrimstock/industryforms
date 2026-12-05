# IndustryForms — $500 Marketing Deployment Plan
### New Zealand · 6 weeks · from zero paying subscribers

---

## 1. The verdict, in one paragraph

At $500 with zero customers, you cannot buy volume — a non-brand B2B SaaS click now averages **US$8.86–13.75** globally, and NZ search for "job management software" is priced against Tradify, Fergus and ServiceM8 all bidding. $500 of generic Google Ads buys you roughly **40 clicks and one trial**. So stop treating the $500 as a megaphone and treat it as a **key-cutting budget**: spend it to unlock the three free, permanent, compounding channels you are currently locked out of — the **Xero App Store** (requires 3 active connected customers), **Capterra/GetApp NZ** (requires reviews), and **word of mouth** (requires testimonials). Get to 10 paying NZ customers and those three doors open and never close. That is what $500 is actually for.

**Realistic target for the 6 weeks: 8–15 paying subscribers, 3+ Xero-connected, 5+ public reviews, and one channel with a known CAC.** Anyone promising you hundreds of subscribers for $500 in a market of 80,600 construction entities is selling you a story.

---

## 2. Three things in your own build that change the plan

I read the site and the repo before writing this. Three findings outrank every tactic below.

### 2.1 You built Xero sync and then didn't tell anyone
`tradiee-app/lib/xero.ts` has a full OAuth flow and `syncInvoiceToXero()`. There are live routes at `/api/xero/auth`, `/callback` and `/sync`.

**The word "Xero" does not appear anywhere on industryforms.co.nz.**

In New Zealand, Xero isn't a feature — it's the permission slip to be considered at all. Tradify leads with "syncs with Xero, MYOB and QuickBooks." Fergus leads with Xero + MYOB + NZ ACC/GST/PAYE. For an unknown brand asking a tradie to move their entire business across, the unanswered question "does it talk to my accountant's system?" is a silent, invisible conversion killer.

**Putting Xero on the homepage, above the fold, is free and is probably worth more than the entire $500.** Do it before you spend a cent.

⚠️ **Blocker to check first:** `PROJECT_STATE.md` (2026-07-07) notes `XERO_CLIENT_ID`/`XERO_CLIENT_SECRET` are in `.env.local` but **not mirrored into Vercel**. If that's still true, Xero sync is broken in production. Advertising it would be worse than not advertising it. Verify before Week 0 ends.

### 2.2 You have Tap to Pay on iPhone — that's your video
The repo shows a completed Apple *Tap to Pay on iPhone* integration with the full App Review compliance checklist. That means: **finish the job, invoice on the spot, customer taps their card on your phone, you're paid before you leave the driveway. No hardware.**

That is the single most demonstrable, most emotionally direct thing you own. Every tradie in New Zealand has been chasing an invoice for six weeks. This is the ad.

⚠️ **Verify before claiming exclusivity:** ServiceM8 already offers Tap to Pay on iPhone in NZ. I could not confirm it for Tradify or Fergus. Check both directly before writing any "only app that…" claim (see §5 on the Fair Trading Act).

### 2.3 Your ammunition is already loaded
You already have `alternatives/tradify.html`, `fergus.html`, `servicem8.html`, `jobber.html`, 13 blog posts, and 8 trade-specific landing pages (electricians, plumbers, builders, roofers, HVAC, painters, handyman, garden care).

Most people at this stage need to *build* landing pages. You need to **point paid traffic at pages you already own.** That is a large, unearned head start — it means near-100% of the $500 goes to media, not production.

---

## 3. The money math — decide your CAC ceiling before you spend

| | |
|---|---|
| Price (Solo) | **$29 NZD/mo** |
| Est. gross margin after Stripe, Supabase, PowerSync, R2, SMS | ~$20–24/mo |
| Assumed early lifetime (SMB trade SaaS, 4–6%/mo churn) | ~18 months |
| **Gross-profit LTV** | **~$360–430** |
| **CAC ceiling at 6-month payback (cash-safe)** | **$120** |
| **CAC ceiling at 12-month payback (aggressive)** | **$240** |

**Your number is $120 CAC.** At $120, $500 buys ~4 customers directly — the rest have to come from the free channels the first 4 unlock. That's the whole game.

### What each channel actually returns at this budget

| Channel | CPC (NZD est.) | Clicks for $150–200 | → Trials | → Paying | CAC |
|---|---|---|---|---|---|
| Google, generic ("job management software nz") | $8–15 | 10–19 | ~1 | ~0 | **Dead** |
| Google, competitor-alternative long tail | $2–5 | 30–75 | 4–12 | 1–3 | **$50–150 ✅** |
| Meta video, NZ trades | $0.55–1.50 | 130–370 | 3–14 | 1–3 | $70–400 |
| Founding-member offer (organic) | $0 | — | — | 3–8 | **~$0 ✅** |

**The competitor long-tail insight:** NZ probably generates only 100–300 searches a month across the whole "tradify alternative / fergus alternative / servicem8 vs" family. In a big market that's a rounding error. In New Zealand it means **$150 can buy you a majority share of every high-intent, actively-shopping searcher in the country.** That is a genuinely NZ-specific arbitrage and it is the single best-value line item in this plan.

---

## 4. What to market (not the app)

Do not market "job management software." Market **one job, done better, with a visible before-and-after.**

**The wedge — in priority order:**

1. **Get paid on site.** Invoice from the driveway → customer taps card on your phone → money's away. Solves the #1 emotional pain in trades (cash flow), and it's filmable in 20 seconds.
2. **Works with no signal.** Your PowerSync offline-first build is a real technical moat. Tradify is openly criticised for having no offline access. New Zealand is roof spaces, under-floor crawl spaces, rural jobs and dead zones. This is credible *here* in a way it isn't in central Sydney.
3. **$29/mo vs $49–65.** Tradify is $49 NZD solo and $65 + $35/user for teams. Fergus starts at $49 + GST. You are 40–55% cheaper.

**Sequencing matters:** lead with the pain, close with the price. Price-first attracts churn-prone bargain hunters and quietly signals "lesser product." Price is your *closer*, never your *opener*.

**What NOT to lead with:** feature lists, "all-in-one", "streamline your business", dashboards. Every competitor says all of that, and none of it survives a 3-second scroll.

---

## 5. Should you compare against competitors? Yes — but asymmetrically

You asked this directly. The answer isn't yes or no, it's **where**.

| Where | Compare? | Why |
|---|---|---|
| **Your own site** (`/alternatives/*`) | **Yes — aggressively** | Someone searching "Tradify alternative" is pre-qualified and already unhappy. This is your highest-intent asset and you already built it. |
| **Google Ads keywords** | **Yes** | Bid on `tradify alternative`, `fergus alternative nz`, `servicem8 vs`. Cheap, high intent, low volume. |
| **Google Ads copy** | **No** | Never put a competitor's trademark in ad *text* — it's a Google Ads trademark policy violation and gets ads disapproved. Bid on the name, write the ad about the benefit. |
| **Meta / video / social** | **No** | NZ is a village. Tradify and Fergus are homegrown NZ companies with real local loyalty. An unknown brand publicly slagging them looks small and invites a pile-on in the comments. You will lose that fight. |
| **Facebook groups** | **Absolutely not** | Fastest way to get banned and branded a spammer. |

**The governing rule: let the customer make the comparison; you supply the evidence.**

**Three rules for the comparison pages:**

1. **Concede something real.** "Fergus is better at progress claims and supplier price-book matching — if you're doing large builds, use Fergus." Conceding one point is what makes the other eight believable. Pages that claim to win on everything convert worse than pages that don't.
2. **Date every claim and cite the source.** "Tradify pricing as at [date], from tradifyhq.com/nz/pricing."
3. ⚠️ **Fair Trading Act.** Comparative advertising in NZ is legal and fine — *if it's accurate and substantiated*. The Commerce Commission enforces this, and a competitor complaint is a real risk when you're publicly undercutting two NZ-owned incumbents. Two specific exposures right now: your homepage claim of **"12 Hours a Week on Admin"** needs a citable source or it should be softened to "tradies tell us…", and the **"$8.4k"** figure needs the same. Fix both before you drive paid traffic.

---

## 6. Where the $500 goes

### Tier 0 — Free. Do all of this before spending a dollar. (Week 0)

| Action | Why |
|---|---|
| Put **Xero** above the fold on the homepage + a logo strip | Removes the silent #1 objection (§2.1) |
| **Verify Xero env vars in Vercel** | Don't advertise a broken integration |
| Free vendor listings: **Capterra NZ, GetApp NZ, Software Advice** | Competitors are already there and these pages rank for "job management software NZ" |
| **Start the Xero App Partner application** | Needs 3 active connected customers — start the clock now, not in month three |
| **Promote Play Store v7 Internal → Production** | Free distribution + "available on Google Play" is a trust signal. It's sitting in your action items. |
| **Confirm iOS App Store status** | A large share of NZ tradies are on iPhone. If it's still in review, that's a launch dependency. |
| **Instrument the funnel** (§9) | Without this the whole $500 test is unmeasurable and therefore worthless |
| Substantiate or soften the "12 hours" and "$8.4k" claims | §5 |

### Tier 1 — The $500

| # | Line item | Spend | Duration |
|---|---|---|---|
| 1 | **Google Search — competitor-alternative terms only**, NZ geo, exact + phrase match, manual CPC cap $4.00 | **$150** | 21 days |
| 2 | **Meta video (FB + IG), NZ, trades targeting**, optimised for **landing page views** | **$200** | 21 days |
| 3 | **Seeding / micro-partnership** — one sponsored post or giveaway with an NZ tradie page (e.g. Tradie NZ), or a $100 tool-voucher giveaway for founding members | **$100** | Week 3 |
| 4 | **Reserve — unallocated** | **$50** | Released day 21 to whichever channel is winning |

**Do not pre-allocate the reserve.** Holding $50 back is what converts this from a spend into an experiment.

### Google campaign — exact build

- **Campaign:** Search only. Display Network **off**. NZ only. Manual CPC.
- **Keywords (exact + phrase):** `tradify alternative`, `tradify alternative nz`, `cheaper than tradify`, `tradify pricing`, `fergus alternative`, `fergus vs tradify`, `servicem8 alternative nz`, `jobber alternative nz`, `job management app nz tradies`, `tradie invoicing app nz`
- **Negatives:** `free`, `crack`, `jobs`, `hiring`, `career`, `login`, `training`, `apprentice`
- **Landing pages:** each ad group → its matching `/alternatives/` page. **Never the homepage.** A "tradify alternative" searcher landing on a generic homepage bounces.
- **Budget:** $7.15/day × 21 days

### Meta campaign — exact build

- **Objective:** Traffic, optimised for **Landing Page Views** — *not* Conversions.
  **Why this matters:** at $9.50/day you will never hit the ~50 conversions/week needed to exit the learning phase. Optimising for conversions at this budget means the algorithm never learns and your money evaporates. This is the single most common way small budgets are wasted, and it's the mistake I'd expect a generic plan to make.
- **Audience:** NZ, 25–55, all genders. Interests: *Tradify, ServiceM8, Xero, Bunnings, Mitre 10 Trade, PlaceMakers, electrician, plumber, construction, self-employed*. Layer in Behaviours → Small business owners.
- **Placements:** Automatic (don't hand-pick at this budget).
- **Creative:** 3 videos, vertical 9:16, captions burned in (85%+ watch with sound off).
- **Landing page:** a dedicated `/founding` page with the founding-member offer — not the homepage.
- **Budget:** $9.50/day × 21 days

### The offer that does the heavy lifting (costs $0 in cash)

> **Founding 10.** The first 10 New Zealand trade businesses get **$19/month, locked for life.** In return: connect Xero, and after 30 days give us an honest review. Positions 11–30 get $19/month for 6 months.

This buys, for zero cash, the exact three things you don't have: **paying customers** (Xero App Partner needs 3), **public reviews** (Capterra/GetApp), and **testimonials** (make every later dollar work harder). Ten customers at $10/mo forgone is $100/mo — trivially cheap for permanently unlocking the Xero App Store. The scarcity is real and honest, which is why it works.

---

## 7. How to pitch it — actual copy

### Google responsive search ad
**Headlines** (no competitor names — see §5)
- Job Management Built for NZ Tradies
- $29/Month. Full Offline Mode.
- Syncs Straight to Xero
- Invoice Before You Leave Site
- 14-Day Free Trial · No Credit Card
- No Sales Calls. No Lock-In.

**Descriptions**
- Quote, schedule, invoice and get paid — from the van. Works with no signal. $29/mo solo, $49 for teams.
- Built in New Zealand for NZ trades. Compare us honestly on price and features. Cancel any time.

### Meta video — three concepts

**A. "The signal test" (30s) — lead with this**
> Ute pulls up at a rural jobsite. You hold the phone to camera: *"No bars. Watch this."* Airplane mode on. Complete a job, add photos, get a signature, build the invoice. Drive back into coverage — it syncs. *"Every other job app needs signal. This one doesn't. $29 a month. Built here."*

**B. "Paid before I left the driveway" (20s)**
> Job finished. Tap out the invoice on the phone. Customer holds their card to your iPhone. Approved. *"Six weeks chasing that, or twenty seconds. Your call."*

**C. "Why is your job app $65 a month?" (40s)**
> Talking head, in the van, hi-vis on, no production values. *"I'm a Kiwi, I built a job app because the ones I was paying for cost sixty-five bucks a month and still couldn't work in a roof space. Mine's twenty-nine. Same job, half the price, and it works with no signal. Fourteen days free, no card."*

**Creative rules:** first 3 seconds must show the *problem*, not your logo. Shoot on a phone. Do not over-produce it — a polished corporate video from an unknown brand reads as an ad and gets scrolled; a real tradie on a real site reads as a recommendation. **Your NZ accent is an asset. Use it.**

### The activation sequence — this is where you'll actually win or lose

You have WebSMS already wired up and sending. **Use SMS, not email, for trial onboarding.** Tradies do not read email; they read texts. Nobody else in this category does this well, and you've already built the infrastructure.

A no-card 14-day trial from an unknown brand has a brutal drop-off: people sign up with good intentions, never enter a real job, and forget. Fix that with three texts:

- **T+1 hour:** "Josh here from IndustryForms. Your trial's live. Quickest start: add one real job you've got on this week — takes 2 min. Reply if you get stuck, this is my actual number."
- **T+48 hours (if no job created):** "Noticed you haven't put a job in yet. Want me to set your first one up for you? Takes 5 min on a call — no pitch."
- **T+7 days (if activated):** "You've sent [n] invoices this week. Founding-member spots are $19/mo locked for life — want me to hold one for you?"

That day-7 text is where you ask for the card. Not at signup.

---

## 8. Six-week calendar

| Week | Spend | Do |
|---|---|---|
| **0** | **$0** | All of Tier 0. Xero on homepage + verified in Vercel. Analytics instrumented. Free directory listings live. Xero App Partner application started. Play Store promoted. Claims substantiated. Film all 3 videos in one afternoon. |
| **1** | ~$115 | Both campaigns live Monday. **Change nothing for 7 days** — let them stabilise. Watch daily, touch nothing. |
| **2** | ~$115 | First read. Pause any ad set with 0 landing-page views. Swap the worst-performing video. Personally onboard every single trial by SMS. |
| **3** | ~$215 | Deploy the $100 seeding budget behind whichever creative is winning. First trials hit day 14 — this is your first real trial→paid number. |
| **4** | ~$55 + reserve | **Decision point.** Kill the loser outright. Release the $50 reserve into the winner. This is where the "more if it works" money goes in — or doesn't. |
| **5** | New budget | Scale the proven channel only. Chase founding members for reviews (Capterra + GetApp). Submit Xero App Partner with 3+ connected customers. |
| **6** | New budget | Turn the first customers into content: one filmed case study. Reinvest at a known CAC. |

Google and Meta run **in parallel, not sequentially**. With a 14-day trial plus dunning, sequential testing would take a full quarter to produce one answer.

---

## 9. The scoreboard — instrument this in Week 0 or the $500 is wasted

Track six events, each stamped with UTM source:

`ad click → landing page view → signup → **activated** (1 job created + 1 invoice sent) → Xero connected → paid`

**Activated is your real metric.** Signups are a vanity number; an unactivated trial converts to paid at roughly zero.

**Kill criteria — write these down now so you can't rationalise later:**
- **Day 10:** any channel with 0 trials → pause it, move the money.
- **Day 21:** blended CAC above **$200** → stop that channel, no exceptions.
- **Any point:** activation rate under 30% → the problem is your onboarding, not your ads. **Stop all spend and fix the product.** Buying more traffic into a leaky trial is the most expensive mistake available to you.

**Scale trigger:** CAC under **$120** *and* 3+ activated trials from one channel → that's the channel. Put the reserve and the next money there and nowhere else.

---

## 10. Pearls of wisdom

1. **The Xero omission is worth more than the $500.** Fix it first. Free.
2. **SMS, not email.** You already built it, tradies actually read it, and no competitor does it properly.
3. **Nobody searches "job management software."** They search "invoicing app", "quoting app", "job app for electricians". Your blog filenames show you already know this — make sure your ad keywords match how tradies actually talk, not how SaaS marketers write.
4. **"Built in New Zealand" is a real lever.** Fergus leans on it hard because it works. Say it. But note your Supabase is in **Sydney** — claim "NZ-built", not "NZ-hosted." Overclaiming on data residency is exactly the kind of thing that ends up on a forum.
5. **Never run ads to the homepage.** Message-match every ad to a page that repeats its promise.
6. **Ask for reviews at the right moment** — after their third invoice sent, not after signup. Ask a delighted user, not a new one.
7. **Optimise Meta for landing page views, not conversions.** At $9.50/day the conversion algorithm cannot learn. This alone saves a third of your budget.
8. **Don't spend a cent on brand, logo, or a website redesign.** You have a working product and 20+ pages of content. Every dollar goes to demand.
9. **Concede a weakness in your comparison pages.** It's the cheapest credibility you will ever buy.
10. **Talk to the first 10 customers personally.** At this stage you are not running a marketing campaign, you are running 10 conversations. The pattern in what they say is worth more than the $500.
11. **Cheapest isn't a moat.** Someone can always undercut $29. Offline + on-site payment + Xero is the moat. Price just gets you the meeting.
12. **The real prize is the Xero App Store.** Three connected customers gets you into the place every NZ small business already goes to shop for software — permanently, for free. Every decision in this plan is bent toward getting to three.

---

## 11. What would take me from 98% to 100%

Five things I couldn't confirm, each of which could change a recommendation:

1. **Is Xero sync actually live in production?** `PROJECT_STATE.md` says the credentials were never mirrored to Vercel. If so, this is a launch blocker, not a marketing note.
2. **Is the iOS app approved and live?** The repo shows an Apple Tap to Pay submission but the action items only reference Play Console. If iOS is still in review, concept B can't run yet.
3. **Do Tradify or Fergus have Tap to Pay on iPhone?** ServiceM8 does in NZ. Verify the other two before any exclusivity claim (§5).
4. **What happens at day 14?** Hard lock-out, read-only, or downgrade? This changes the day-7 SMS entirely.
5. **Is anyone using it right now, even free?** One friendly user willing to be filmed is worth more than $200 of Meta spend.

---

*Prepared 13 August 2026. Competitor pricing verified as at this date and changes frequently — re-check before publishing any comparison.*

**Sources:** [Tradify NZ pricing](https://www.tradifyhq.com/nz/pricing) · [Tradify on Capterra NZ](https://www.capterra.co.nz/software/152413/tradify) · [NextMinute NZ pricing](https://www.nextminute.com/nz/solutions/pricing) · [Fergus on Capterra NZ](https://www.capterra.co.nz/software/155571/fergus) · [Best job management software for NZ tradies 2026](https://hortontaylor.co.nz/blog/best-job-management-software-nz/) · [Xero App Store NZ — Construction & Trade](https://apps.xero.com/nz/collection/construction-and-trade) · [Tradify on the Xero App Store](https://apps.xero.com/nz/app/tradify) · [ServiceM8 Tap to Pay on iPhone (NZ)](https://www.servicem8.com/nz/tap-to-pay-on-iphone) · [NZ construction businesses by sector, Statista](https://www.statista.com/statistics/1450197/new-zealand-number-of-businesses-in-the-construction-industry-by-sector/) · [B2B SaaS Google Ads benchmarks 2026](https://www.kampaio.com/blog/b2b-saas-google-ads-benchmarks-2026) · [Google Ads costs in NZ](https://www.bumpdigital.co.nz/blog-posts/how-much-do-google-ads-actually-cost-in-nz-an-honest-guide)
