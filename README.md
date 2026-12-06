# HODL’D

A private tally of the Bitcoin, Monero, metal and cash you hold across every
wallet, drawer and account. Type in the amounts you know and see one total. It
cannot generate a seed, hold a key, or sign anything — and it never asks the
chain, or anyone else, what you hold.

There is a plain-language guide at [`guide.html`](guide.html), served
alongside the app — what it is, how to use it, and what it never sends
anywhere. Settings → How this works links to it.

### The year so far

Settings → Your stack draws up to twelve columns, one a month, from the steps
between consecutive marks — the marks store totals, so every column is a
difference. The month in progress is appended as a hatched column and left out
of the totals, since it is not a mark yet. Scaling is against the largest
absolute month, and the baseline splits only when some month went backwards,
so an all-green year gets the full height for its bars. A month of exactly
nothing draws nothing: an earlier version had a one-pixel minimum, which gave
every empty month a stripe along the baseline that read as data.

With fewer than two marks there is nothing to difference, so the card says
when the first measurable month lands instead of drawing an empty chart.

### One scale

Eighteen font sizes, six corner radii, thirteen letter-spacings and forty-odd
inline margins had accumulated, each picked on its own and none of them wrong
on its own either. They are now seven type steps, three letter-spacings plus
a brand one, a single radius and a six-step spacing scale, all declared on
`:root` and used by name.

Vertical rhythm belongs to the components — `.settle`, `.notes`, `.fld` carry
their own spacing, and anything that breaks step says so with `.tight` or
`.loose`. The only inline styles left are the ones a script computes: bar
widths and chart heights.

`qa/checkhtml.py` fails the build on a raw `font-size`, `letter-spacing` or
`border-radius` anywhere in the stylesheet, and on any static inline style.
A scale is only a scale while everything uses it.

## Layout

The main screen is the ledger and nothing else. The gear opens Settings, which
holds three sub-screens: **Add a holding**, **Your data** (backup, restore,
storage status) and **How this works**. The `+` in the header jumps straight to
the add screen, and adding something returns you to the ledger with a brief
confirmation, since seeing the row appear is the real confirmation.

Every screen pushes a history entry, so Android's back gesture steps back
through them instead of closing the app.

## The icons are not optional

On Android the installed app is built ("minted") by Google's servers, and
those servers fetch the manifest icons over the public network. So the icons
must be **real files at real URLs**. Data URIs embedded in the manifest do not
work: they pass the browser's local check, so you still get offered "Add to
Home screen", but minting then fails and Android falls back to a plain
shortcut — an icon that just opens a browser tab.

All of these must return 200:

    /icon-192.png
    /icon-512.png
    /icon-maskable-512.png

Settings → Diagnostics reports exactly which are missing.

`id` is deliberately absent from the manifest so it defaults to `start_url`.
Setting `id` to `"./"` is a trap — per spec it resolves against the **origin**,
not the manifest's folder, so every app on the same `username.github.io`
account would share one id and collide.

## Deploy

The files are already relative-pathed, so they work from a repo subpath
(`username.github.io/HODL-D/`) as well as a root domain.

1. Push these files to a repo.
2. Settings → Pages → Deploy from branch → `main` / `root`.
3. Open the HTTPS URL. Android/Chrome offers an install prompt; on iOS use
   Share → Add to Home Screen.

HTTPS is required — service workers won't register over `http://`, so the
install and offline behaviour only appear on the deployed URL, not on a
`file://` copy. For local testing: `python3 -m http.server 8080` then visit
`http://localhost:8080` (localhost is treated as secure).

## Cash

A holding can be a cash balance: amount, currency, optionally the date you
have held it from and an interest rate. It counts toward the total and gets
its own group and segment on the allocation bar.

Cash is priced like any other asset. Its rate against every unit is derived
from Bitcoin's own price — GBP to gold is `btc.xau / btc.gbp` — so no extra
endpoint is involved. That means cash follows the unit switch: view in SATS
and a £5,000 balance shows as 10,000,000 sats, shrinking as Bitcoin rises.

Its change figure is the inverse of what the unit did. Priced in `u`, a
balance held in `c` moves by `(1 + btc's move in u) / (1 + btc's move in c) - 1`.
In sats that reduces to the inverse of Bitcoin's move: Bitcoin up 5% shows the
cash down 4.76%; Bitcoin down 20% shows it up 25%.

### Opportunity cost, not purchasing power

With a date set, the row reports what buying Bitcoin instead would have done,
using the daily history already fetched for repeat buys. If an interest rate
is given, the starting balance is backed out of today's figure first, so the
comparison is fair to the cash rather than pretending it earned nothing.

This is **opportunity cost against one volatile asset**, and the app says so
rather than calling it purchasing power. Purchasing power is measured against
goods, which is CPI, and is a different question with a different answer — in
a year Bitcoin falls 40%, cash gains on Bitcoin while still losing to
inflation.

## Topping up a balance

Open a typed holding and the amount field has two modes: **Set to**, which
replaces the figure, and **Add to it**, which adds to what is already there.
Bitcoin amounts default to **sats** everywhere — counting zeros in `0.00021`
is how mistakes happen. Monero stays in XMR, since piconero is twelve decimal
places. The conversion line shows
the resulting balance before you commit.

Adding on the Add-a-holding screen with a label that already exists does the
same thing rather than creating a duplicate row — it asks first, showing the
current figure and what it would become.

Sats need no price, so top-ups work offline.

## Entering an amount in cash

A typed holding can be entered either as a coin amount or as what it is worth
in GBP, USD or EUR — pick the unit beside the field. A live line shows the
conversion both ways as you type.

What is stored is always the **coin amount**, converted at the price at the
moment you enter it. Typing £500 does not peg the holding to £500; it records
whatever Bitcoin £500 buys today, and that figure then moves with the market,
which is the thing that is actually true tomorrow. The conversion line says so.

Cash entry needs a price, so it is refused while prices are unavailable and
the field asks for the coin amount instead. Sats need no price and work
offline.

Switching the unit converts what is in the field rather than reinterpreting
the digits: 0.05 BTC becomes 5000000 sats, not 0.05 sats. The exact figure is
held alongside the rounded text, so viewing a holding in pounds — where two
decimals cannot express 9,383,697 sats — and switching back returns the
original to the sat. Typing discards it and takes what you typed.

## Priced in something other than money

Two separate choices, deliberately kept apart:

- **Currency** — GBP, USD, EUR or AUD. Lives in Settings, because it rarely changes.
  Everything else is derived from it.
- **Priced in** — the small box beside the total. It lists your currency and
  then only what you can price against: GOLD, SILVER, SATS, MONTHS. Five items
  rather than seven, and none of them are alternatives to each other in the way
  three fiats were. Choosing MONTHS before living costs are set takes you to
  that screen instead of silently doing nothing.

Tapping the total itself still cycles through whatever is available.

Gold and silver come straight from CoinGecko as `xau` and `xag`, quoted per
troy ounce and shown in grams, switching to kilograms past 1,000 g.

**Months** is your own number, not a market price. Set what a typical month
costs under Settings → Living costs, and the total reads `7.42 months` instead
of a cash figure. It is folded into the price table as a derived rate, so
group headings, rows and the 24h change all work unchanged. Because the
divisor is a constant, the 24h percentage in months is identical to the one in
cash — only the units differ.

A unit that has no price hides itself: the selector still lists it, but the
app stays in cash and says why in the price line.

When priced in gold or silver, the price line also shows what that metal did
against your currency, so the headline can be checked: Bitcoin +21.8% in
sterling with gold +1.2% gives (1.218 / 1.012) − 1 ≈ +20.4% against gold. The
two figures sitting close together is normal — gold moves a couple of percent
in a month while Bitcoin moves twenty.

Months is arithmetically identical to your currency, because dividing by a
fixed number cannot change a percentage. If you want months to reflect
inflation, raise the monthly figure in Settings as your costs actually rise;
the app will not guess at it.

In gold or silver the change figure is the move **against that metal** — a day
where Bitcoin rose 5% in sterling while gold rose 3.5% shows as 1.5%.

## Appearance

Two themes, in Settings → Appearance: **Light** (burnt orange on warm white,
the default) and **Dark** (brass on ink), plus **Auto**, which follows the
phone. Light is set on the `<html>` element itself, so it holds even before a
line of script runs. The theme is written to the document before first paint, so
there is no flash of the wrong one on load.

The light accent is `#B45309`, not Bitcoin orange. `#F7931A` on white is
2.3:1 — it fails legibility outright. The chosen shade clears 4.5:1 as text
and takes white on top as a fill. Every colour in both themes is checked against WCAG AA — not from a table of
values but by sweeping every rendered label in a real browser and measuring it
against the background it actually sits on. That sweep caught three failures a
static check had missed: the dark alert red at 3.91:1, the dim accent used for
the "est." tag and unit hint at 3.66:1 in dark and 4.22:1 in light, and a
chevron at 1.36:1 that was effectively invisible.

## Notes from the record

A line at the foot of the ledger: a short dated quotation, or a milestone in
plain description — the genesis block, the pizza, the first halving. A new one
every time the app opens, stepping through the list in order rather than
picking at random, since random repeats and the point is not seeing the same
line twice. The index is written to storage immediately, so a quick glance at
a balance still advances it. Tap for the next. Turn them off in Appearance.

## The monthly mark

On the 21st of each month HODL’D writes down how many sats you hold, and the
card above the ledger shows the difference from the month before. It counts
**sats, not value** — whether you stacked is a separate question from what the
price did, and the top of the plate already answers the second one.

The card is live, not monthly: it shows the running figure any time you open
the app, and turns brass for three days after a new mark lands so the 21st is
noticed. Settings → Monthly mark keeps the full log.

A few deliberate choices:

- **An empty ledger marks nothing.** Otherwise the first holding you recorded
  would later read as a month of stacking you never did.
- **A missed month catches up.** Open the app on 3 February and the January
  mark is taken then, labelled with the date it was actually taken rather than
  pretending it was the 21st.
- **The first mark is a baseline**, since there is no history to compare
  against. If you know what you held on that date, correct it in Settings.
- It measures what the ledger says, so adding a wallet you already owned counts
  as a gain and correcting a figure downward counts as a loss. Repeat buys
  are included at their estimate, and the card says how much of the figure
  that is.

Marks are capped at 48 — four years.

### A satoshi is a definition, not a market

One bitcoin is one hundred-millionth-divisible, always. CoinGecko's `sats`
vs_currency is derived on their side and drifts — it reported **100,997,120**
sats to the bitcoin, 1% out — so the app ignores it and sets the rate itself.
Monero's sats price comes from its price against bitcoin.

The same applies to the change figures. Priced in sats, Bitcoin is flat by
definition, and Monero's move is its move against Bitcoin. Both are derived
rather than fetched, which also saves a request.

Trusting their figure made Bitcoin appear to fall 25% against itself and put
two different sat counts for the same holding on one screen.

### Leading with sats

Settings → Your stack has a **Lead with sats** toggle. With it on the headline
becomes the sat count and the money drops to a line beneath it: *+127,000 sats
since 5 Dec · worth £5,568.73*. Nothing is hidden, the emphasis is inverted.
It only engages when there is Bitcoin to count, since a headline of `0 sats`
helps nobody.

The picker still works while leading with sats: choose GOLD and the aside
reads *worth £6,883.87 · 73.43 g gold*, SILVER gives *5.879 kg silver*. SATS
adds nothing there, since the headline already says it.

### Stacking rate and milestones

Once there is a fortnight of marks, the panel works out a rate — *averaging
10,664 sats a day over 19 days* — measured across every mark held, not just
the last two.

From that rate comes an estimated date for the next milestone. The ladder is
0.001, 0.005, 0.01, 0.021, 0.05, 0.1, 0.21, 0.5 and a whole coin; the app
picks the next rung above what you hold, or you can set your own target in
sats.

A fortnight is the floor on purpose: two days of data extrapolated to a date
in 2028 is a guess wearing a number's clothes. A flat or shrinking stack gives
no date at all rather than one in the far future or the past.

## The change figure

The pill beside the percentage sets the period: tap it to cycle **24h → 7d →
30d → 1y**. The group headings follow the same setting, so you can see which
coin carried the month rather than just the day.

24h comes free with the price call. The longer periods need
`/coins/markets`, which returns all four at once in whichever unit is on
screen — one extra request, made when you first ask for a longer period or
switch units. If a period has no figure, the row keeps the pill visible and
says so rather than vanishing, since otherwise there would be no way back to a
period that does have one.

## The change figure, in detail

The arrow and percentage under the total are **price movement only**. Your
current coin amounts are valued twice — at today's price and at the price at
the start of the period — and compared. Because the amounts are identical on both sides of
that comparison, adding to a holding cannot move the percentage; only the
market can. With both coins held it is a value-weighted blend of the two.

Each coin's own 24h move sits beside its heading, so you can see which one
did the work. With a single coin held, the blended total is arithmetically
identical to that coin's chip — there is one function behind both.

The total hides itself rather than guessing if CoinGecko hasn't supplied a 24h change
for a coin you actually hold. The percentage stays visible when figures are
masked, since it reveals nothing about how much you have; the cash amount
beside it is blurred with everything else.

## Privacy is the point

Typed amounts, cash balances, labels, living costs and every total **never
leave the device**. There is no account, no upload, no analytics, and no
request that carries any of it. A test reads every outbound byte and fails if
a known amount, label, sat count or balance appears in one.

What does leave, and why:

| What | Where | Why it is unavoidable |
|---|---|---|
| Prices | CoinGecko | The request is identical for every user and carries nothing of yours |

That is the whole table, and it used to be longer.

**Address watching is gone.** HODL’D could read balances off the chain, which
meant handing your addresses to whoever reads it — they then knew the
addresses, that you asked about them, and that they belong to one person.
Pointing it at your own node fixed that, for the few people who run one.
Nothing made it true for everyone, so the feature was removed rather than
documented. Every figure on the ledger is now one you typed.

CoinGecko still sees your IP. No app on a phone can hide that, and a price
request is the only one made; a VPN or Tor is the answer if that matters.

Three leaks found by testing and closed:

- **Web fonts are gone.** They were fetched from Google on every cold load —
  the only request this app made that had nothing to do with money, and it
  told Google your address. There is no setting to bring them back: the
  typefaces are whatever your device already has, and the font hosts are out
  of the content policy entirely. A test proves none loads even from an old
  install that had them switched on.
- **The price-history request** carried `days=` computed from your exact first
  purchase date, pinpointing the day you started stacking. It is now rounded
  to a coarse step, so the same request covers thousands of people.
- **Address lookups**, described above, which is the one that took a feature
  with it.

### The page can only reach one host

The content policy is fixed in the markup: `default-src 'none'`, `connect-src`
limited to CoinGecko and nothing else. It used to be written at boot so that a
node of your own could be admitted, which meant a value in storage could
influence it; with watching gone there is nothing left to admit, so it is
static again. Tested: a `fetch` to any other host is blocked, so is an image
beacon, and seven hostile values left in the old node field — quote escapes, a
second `connect-src`, `javascript:`, `data:`, plain http, an overlong host —
cannot touch the policy, because nothing can.

## It asks you to back up

Nothing here exists on a server, because there is no server — so a file is the
only safety net, and nobody writes one unprompted. A line appears on the
ledger when the ledger has changed since the last backup *and* that backup is
at least a week old, or there has never been one. Tapping it opens Your data
and snoozes the prompt for thirty days; saving a backup clears the snooze.

## Backups are encrypted

The backup file is the most revealing thing this app produces: every amount,
every balance, every label — the whole picture of what you hold in one
readable place, and the only part of the ledger that ever leaves the device.

So "Save a backup" asks for a passphrase and writes AES-GCM-256, with the key
stretched by PBKDF2-SHA256 at 600,000 iterations (OWASP's figure) over a
random 16-byte salt and a fresh 12-byte IV. Nothing but the envelope is
readable: the test suite greps the file for a known amount, label, balance and
sat count and fails if any appears. GCM authenticates, so a tampered file is
refused rather than silently mis-decrypted.

Lose the passphrase and the file is gone with it. There is no recovery and no
back door — that is what makes it worth encrypting. Saving in the clear is
still offered, behind an explicit confirmation.

Note what this does *not* do: the live ledger in localStorage stays
unencrypted. Encrypting it would mean a passphrase every time you glance at a
balance, which defeats the app. The file is the thing that leaves the device,
gets synced to cloud storage and sits in Downloads for years, so the file is
what gets locked.

## A restored backup is a snapshot, not a time machine

Restoring a file written long ago brings back what was true then:

- **Typed amounts, cash and metal** come back frozen at that date — though
  metal and cash are revalued at today's price, since only the weight and the
  balance are stored.
- **Repeat buys** are the sharp edge: the schedule keeps accruing from the
  date in the file, so a year-old backup invents a year of buying that may
  never have happened.

Past 45 days the restore spells all three out before it runs, offers to stop
any running schedules, and leaves a line on the ledger afterwards saying which
figures are unverified until you have checked them.

The backup also carries the monthly marks now. Prices and price history are
left out because they come back on the next refresh, but marks cannot be
refetched from anywhere.

## Updating

The service worker takes over as soon as it installs, but a page already open
keeps running the HTML it loaded with. The app now watches for that and shows
*a new version is ready — tap to load it*, and re-checks whenever it comes
back to the foreground. Force update in Diagnostics is still there for a shell
that has genuinely stuck.

## One place, and a way to erase it

Everything you enter sits in a single key — `assay:v1` — in this browser's
storage on this device. A test searches sessionStorage, IndexedDB, cookies,
the offline cache, the URL and the document title for a known label and fails
if it turns up anywhere but that key.

Settings → Your data has **Erase everything**: two taps, a confirmation, and a
warning first if the ledger has changed since your last backup. It clears the
key, any `:broken:` copies, the offline caches and the worker, then reloads.
Clearing site data in browser settings works too, but that also removes the
install.

## Where the data lives

`localStorage`, under the key `assay:v1`, on the device only. It survives
refreshes, reboots and closing the app. It does **not** sync between devices,
and it goes if you clear site data or delete the installed app. Use "Save a
backup" — it writes a JSON file with every amount and balance on the ledger.

The app also calls `navigator.storage.persist()` to ask the browser not to
evict that data. Without it, Chrome can clear storage under pressure and iOS
Safari clears it after about 7 days of not opening a site that isn't on the
home screen. Installing to the home screen makes the grant much more likely;
the "Your data" panel shows whether it was given.

## Repeat buys (DCA)

A holding can be a schedule instead of a fixed amount: what each buy costs,
how often, and the date of the first one. Every scheduled buy is valued at
that day's closing price, pulled from CoinGecko's daily history and cached on
device, so the figure is built from real prices rather than today's price
applied backwards.

Reusing a label folds the new schedule into the holding that already has it,
rather than making a second row. A row can carry any number of schedules —
useful when the amount changed, since the older buys keep their own price
history instead of being rewritten at the new rate. Open the row to stop,
edit or remove individual schedules.

Folding a repeat buy into a **typed amount** converts that holding: the figure
you typed becomes the confirmed base as of today, and only buys from today
onward are added on top, so a schedule that started months ago doesn't get
It is still an estimate, and the app says so — the row is tagged `est.`, the
amount carries a `~`, and the total states how much of it is estimated. Fees
and the exact time of day will make the real figure drift, so open the row and
put in the true number from your exchange whenever you check. That fixes the
amount as confirmed and restarts the estimate from that date.

A start date in the future is fine — the schedule sits in the ledger counting
nothing until the day arrives, so you can set one up in advance.

Buys with no price within five days of the date are counted and reported
separately rather than being valued at a guess. Stopping a schedule freezes it
at the date you stopped.

### Prices merge, never replace

New figures are folded over the existing price table rather than swapping it
out. This matters because a partial answer — one that knows GBP/USD/EUR and
nothing else — wiped the gold, silver and sats rates when it replaced the
table wholesale, and since the picker only offers units it has a price for,
those options silently disappeared from the app.

The price call is also throttled to once every 45 seconds unless you press
refresh yourself. A single refresh can already mean a price call, a changes
call and a history call, and CoinGecko's free tier does not take much.

### Currencies vs units

`FIATS` and `UNITS` are the two lists, and `setUnit` accepts a value from
either — anything else is ignored rather than assigned. A unit must never land
in the currency slot: it is the default for new holdings and the base every
other unit is derived from, so `cur = 'sats'` breaks the whole price table and
shows the unit twice in the picker. Loading state repairs that if it finds it,
and restoring a backup only accepts a real currency.

Adding a new unit means adding it to `UNITS` and `UNIT_LABEL`; the picker,
the tap-cycle ring and the guard all read from there.

Adding a currency means adding it to `FIATS`, `SYM` and `CUR_NAME`. Every
currency control — the settings list and the five dropdowns on the repeat-buy,
cash and living-costs forms — is generated from those at boot, and the price
request builds its `vs_currencies` from the same list. They were hardcoded in
six places once; that is how a list drifts out of step with itself.

Fourteen of them: GBP, USD, EUR, AUD, CAD, CHF, JPY, NZD, ZAR, INR, BRL, TRY,
ARS, NGN. Every one is requested on every call by every user, so the request
stays identical whichever you have picked — asking only for the one in use
would make it a fingerprint. Decimals are dropped past six figures, and
always for currencies whose subunit nobody uses.

### Your slice of the supply

What portion of the 21,000,000 you hold sits beside the total, always, and is
not one of the units you can pick. It was a unit first, which was wrong twice
over: it put a fixed fact behind a choice, and pricing Monero in it produced a
figure answering no question anyone had asked. It is Bitcoin-only, computed
from the ledger with no rate and no request.

It is always a percentage. Parts per billion were tried first and were more
compact, but a unit that has to be explained has failed, and the first person
to see it asked what it meant. The decimals scale instead: three significant
figures, so `0.000000548%` keeps its digits where `0.00%` would say nothing.
`toPrecision` is no help down there — it returns `5.48e-7`, which is the same
problem wearing a hat. An old `share` unit setting falls back to the currency
on load.

### A unit that needs no price

**A unit you name** is the `months` mechanic generalised: a word and a price,
stored on device, dividing the total. "Weekly shops" at £85 turns a stack into
418 of them. The price is yours and holds still deliberately — a count that
climbs is the stack doing the work, not the thing getting cheaper. A blank
name, a zero price or an unknown currency drops the unit on load rather than
putting an unusable option in the picker.

### Schema

Stored state is version 4. A v1 record held one `address` per watched holding
and v2 an `addresses` array; both are now folded down to a typed amount
carrying whatever the wallet last reported, since watching is gone. v3 adds
`dca` holdings and a cached `history` of daily prices. v4 moves the schedule
fields into a `schedules` array so one holding can have several. A `metal`
holding stores its weight in troy ounces, with `unit` remembering what it was
typed in and `cur` holding `xau` or `xag`. Old records and old backup files
migrate automatically on load.

## What talks to the network

| Call | Goes to | Cached? |
|---|---|---|
| Prices | CoinGecko `simple/price` | never; last values kept on device |
| 24h–1y changes | CoinGecko `coins/markets`, per currency on screen | never |
| Daily price history | CoinGecko `market_chart`, only if a repeat buy or a dated balance exists | yes, on device; only the missing tail is fetched |
| App shell and icons | this origin | yes, by the service worker |

That is the entire list. Prices are deliberately never served from the cache.
Offline, the app shows the last figures it saved and marks them as stale
rather than pretending they're current.

## Metal

Gold and silver are held by weight, entered in troy ounces, grams or
kilograms and stored in ounces so the unit you type in is a view rather than
the record. They sit with cash in the ledger, because both are things you hold
that are not a coin, and both are priced by rate rather than by coin price.
Rates come from the same CoinGecko call the rest of the app already makes, so
metal costs no extra request. Give a holding a date and it shows what buying
Bitcoin instead would have done, the same comparison cash gets.

Priced in GOLD, a gold holding shows its weight and no second line — the same
rule that stops a Bitcoin row restating itself in sats.

## Monero and addresses

Neither is looked up. Monero never could be — stealth addresses mean an XMR
address exposes nothing publicly, and reading a balance needs your private
view key, which this app will never ask for. Bitcoin now works the same way,
by choice rather than by cryptography: see the privacy section above. Every
amount here is typed.

## Bitcoin xpubs

Deliberately not supported, and now moot. Deriving addresses client-side needs
a bundled crypto library, and an extended public key sitting in browser
storage exposes every address in that wallet, past and future. There is
nothing for the app to do with one.

## When the PWA misbehaves

Settings → Diagnostics checks each requirement in turn and shows what failed:
secure context, service worker registration and state, whether the offline
copy actually holds the shell, the manifest, the icons, install status,
storage, and the app version. **Force update** unregisters the worker and
deletes every cache, then reloads — that clears a shell that has got stuck on
an old version. Holdings live in localStorage and are untouched by it.

Common causes:

- **Served over `http://` or opened as a `file://`** — service workers need
  https or localhost, so nothing installs.
- **No installable icon** — Chromium refuses to install without one and
  quietly degrades the menu entry to a plain home-screen shortcut. The
  embedded manifest icons prevent this; Diagnostics reports whether they are
  being read.
- **Old shell cached** — an installed copy keeps serving the previous
  version until `SHELL_VERSION` changes and the worker updates.

## Updating

Bump `SHELL_VERSION` in `sw.js` whenever `index.html` changes, or installed
copies will keep serving the old shell.
