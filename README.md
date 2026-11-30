# OnionDose

**Say every medicine in the house. OnionDose finds the clashes.**

Voice-first medicine safety for Indian homes. Speak the shelf in Hinglish, Hindi or Bengali with Wispr Flow; get the hidden duplicates and dangerous mixes, a safer day, and a large-text screen the elder can ask by voice. No account, no key, ₹0 per check.

![OnionDose finds three paracetamols in Papa's list](docs/img/check.jpg)

`docker compose up` → http://localhost:3000 · 25 tests · 71-list benchmark · 91 brands · 81 salts · 38 sourced rules · built for Scaler × Wispr Flow *India Runs on Voice*, Round 2 (Healthcare access)

## The problem

An Indian family's medicine shelf is a pile of brand names: Dolo, Combiflam, Telma, Ecosprin, Thyronorm, Shelcal. Nobody at home knows that Dolo, Combiflam and Crocin are all paracetamol, or that a knee-pain tablet plus BP tablet plus water pill can suddenly hurt an older person's kidneys. The chemist knows the *salt*. The family only knows the *brand*.

OnionDose closes that gap by voice. You speak the list the way you'd tell a chemist, in Hinglish, Hindi or Bengali, using **Wispr Flow** to dictate straight into the box:

> *"Papa subah Telma 40 aur Thyronorm lete hain, raat ko Ecosprin 75. Kal doctor ne bukhar ke liye Dolo 650 har 6 ghante diya, Combiflam teen baar, aur raat ko ek Crocin bhi."*

OnionDose then:

1. **Hears the brands**: 83 common Indian brands → 73 salts with strengths, matched in Latin, Devanagari and Bengali script, tolerant of misspellings ("ecospirin") and sound-alikes ("ज़ीरोडोल पी" → Zerodol P). It also picks up who the list is for, how often ("teen baar", "1-0-1", "har 6 ghante"), and when ("subah", "raat ko", "khali pet").
2. **Reveals the salt inside each one**, so you see why it matters.
3. **Checks them against each other** with 36 hand-written rules (plus DDInter and a "not verified" fail-safe): stacked paracetamol over the 4 g/day limit, the same salt in two brands, two NSAIDs, painkiller + BP tablet (+ water pill: the "triple whammy"), NSAIDs with blood thinners, sildenafil with nitrates, tramadol with antidepressants, sedatives with opioids or alcohol, metronidazole with alcohol, clarithromycin with atorvastatin, omeprazole weakening clopidogrel, thyroid tablet with calcium/iron/antacids, and more.
4. **Explains every warning** in the user's language with one clear action, **names its source** (NHS medicine pages or the FDA label) and the rule ID that fired.
5. **Builds a safer day**: thyroid tablet on waking, calcium moved 4 hours away, risky medicines marked *hold: ask the doctor first*.
6. **Reads it aloud**, sends it to family on WhatsApp, or prints a sheet for the doctor.

## How it works

![Voice to engine to the elder's screen](docs/img/flow.svg)

```mermaid
flowchart LR
  A["Family speaks the shelf<br/>Hinglish / हिंदी / বাংলা"] --> B["Wispr Flow<br/>types into the box"]
  F["Tap to speak / type<br/>(fallback)"] -.-> C
  B --> C["Normalise<br/>scripts, digits, 1-0-1"]
  C --> D["Find brands<br/>exact → sound skeleton → 1 edit"]
  D --> E["Brand → salt → class<br/>strength, how often, when, looks"]
  E --> R{"36 clash rules<br/>NHS / FDA sourced"}
  R --> W["Warnings<br/>one action each, in your language"]
  R --> S["Safer daily schedule<br/>hold: ask the doctor"]
  S --> T["Today screen<br/>for the elder"]
  W --> O["Read aloud · WhatsApp · Print"]
```

| Piece | File |
|---|---|
| Brand → salt table, salt classes, clash rules with sources, timing advice | `public/data.js` |
| Engine: normalise → find medicines → frequency and time slots → rules → schedule | `public/dose.js` |
| Today: which tablet now, 4-point check, spoken answers, log, danger words, calendar file | `public/today.js` |
| UI in English, Hindi, Bengali; hands-free loop; read aloud; WhatsApp; print; Help | `public/app.js`, `public/i18n*.js`, `public/app.css` |
| Zero-dependency static server | `server.js` |

Deterministic: same words in, same answer out. No model, no network calls, no keys. Nothing you say leaves the browser. Cost per check: ₹0.

### Today: the elder's screen

Tap **Use this list for daily doses** and the check becomes a large-text, one-big-button day for the elder (or for the son or daughter managing it from another city):

- **Doses by time.** The current time's tablets come first, each with how it looks and before/after food, taken from the same dictation ("Telma 40 *safed lambi goli, khane ke baad*").
- **"Which one is the night white tablet?"** Ask by voice with Wispr Flow: *"वो रात वाली सफ़ेद गोली कौन सी है?"*. OnionDose narrows the night tablets by colour, shape and size. When more than one fits, it does **not** guess: it lists them and asks the elder to read the name on the strip. A look nobody recorded never rules a tablet out.
- **A 4-point check before a dose is logged.** (1) Is this Papa's tablet? (2) Is it the right time? (3) Read the strip: does it say TELMA 40? (4) Not already taken today. Each can be answered by voice: "haan" for the person, and for the strip the elder reads the name aloud. A different brand name stops the dose ("The strip says Ecosprin 75, not Telma 40"). A second dose of the same tablet and any tablet on *hold* are refused outright; a late dose needs one more yes.
- **Taken log** with times, sent to family on WhatsApp, and **daily reminders** added to the phone's own calendar (an .ics file), so the phone rings even when the app is closed.
- **Help.** Big buttons to call the family member, the doctor, 112 or 108, and to send the current location on WhatsApp. Danger words in anything dictated ("chakkar", "saans", "सीने में दर्द", "বুকে ব্যথা", "galti se do baar le li") bring the help screen up. Nothing is called or sent without a tap, and numbers stay on the phone.

Nothing here needs an account, a server or a key: the plan, log and contacts live in the phone's own storage.

![Today, which tablet, 4-point check, Help (Hindi)](docs/img/today.png)

### Hands-free, end to end

English is the default; हिंदी and বাংলা are one word away ("Hindi", "Bangla"). With **Hands-free on** (the default), nothing needs a tap:

- **With Wispr Flow:** dictate into any box and pause. OnionDose acts on its own: checks the list, answers "which tablet?", or takes the answer in the 4-point check.
- **Without Flow:** where the phone browser can listen, OnionDose speaks each prompt and then listens for the answer, in a loop. The first tap anywhere only grants the microphone; after that it is voice only.
- **Commands** (short phrases in all three languages): *check*, *use for today*, *today*, *next* (start the 4-point check for the tablet due now), *haan / nahi*, *read*, *repeat*, *share*, *clear*, *cancel*, *call family*, *call doctor*, *112*, *108* (both ask "yes or no?" first), *send location*, *English / Hindi / Bangla*. A dictated medicine list is never mistaken for a command: only short phrases with no brand name count.
- When every check passes by voice, the dose is logged and the time is said aloud. Danger words jump to Help from anywhere, even mid-check.

```mermaid
flowchart LR
  S["Speak (Wispr Flow or the phone's ear)"] --> R{"What was said?"}
  R -- "danger word" --> H["Help: call family, 112, 108, location"]
  R -- "check is open" --> V["4-point check answer<br/>haan / strip name / yes-late"]
  R -- "short command" --> C["check · today · next · read · repeat · language"]
  R -- "anything else" --> X["List → Check, or question → which tablet"]
  V --> L["All 4 pass → logged, time said aloud"]
  H --> P["Prompt spoken aloud"]
  C --> P
  X --> P
  L --> P
  P --> S
```

### The 4-point check

```mermaid
flowchart TD
  T["Elder taps Taken: Telma 40"] --> P{{"1. Is this Papa's tablet?<br/>say haan / nahi"}}
  P -- nahi --> X["Not logged"]
  P -- haan --> C{{"2. Right time? (clock)"}}
  C -- late --> L{{"One more yes"}}
  C -- yes --> S
  L --> S{{"3. Read the strip aloud"}}
  S -- "only haan" --> S
  S -- "Ecosprin 75" --> X2["Stop: the strip says Ecosprin 75, not Telma 40"]
  S -- "TELMA 40" --> D{{"4. Already taken today? (log)"}}
  D -- yes --> X3["Refused: no second dose"]
  D -- no --> H{{"On hold by a rule?"}}
  H -- yes --> X4["Refused: ask the doctor first"]
  H -- no --> OK["Logged with the time<br/>one tap sends the log to family"]
```

## v2: class rules, high-risk medicines, vague tablets

Built after a real test: "Papa Warfarin 2 mg daily... Metronidazole 400, 3 times" was called clear in v1.

- **Class and enzyme rules.** Each salt carries effect tags (`warfarin_booster`, `pgp_inhib`, `qt`, `folate_antag`, ...), so one cited rule covers many pairs: warfarin with metronidazole, fluconazole, co-trimoxazole, clarithromycin, erythromycin or amiodarone; digoxin with amiodarone or macrolides; lithium with NSAIDs, BP tablets or water pills; methotrexate with co-trimoxazole or NSAIDs; two QT-prolonging medicines; warfarin with aspirin or clopidogrel.
- **High-risk medicines are never cleared unchecked.** With warfarin, digoxin, lithium, methotrexate, insulin, theophylline or amiodarone, any pair no rule has checked is shown as "Not verified, not cleared. Ask the pharmacist", never "no clashes".
- **Vague tablets.** "Khoon patla karne wali goli", "BP ki goli", "dard ki goli": OnionDose lists what it could be from the brand table, asks the family to read the strip, and can raise a *possible* clash with the rest of the list. It never clears one.
- **Dosing talk.** "3 times", "TDS", "daily", "roz" and how-often said in the next clause ("Metronidazole 400, 3 times") are read.
- **Interaction database, no server.** `tools/build-ddinter.js` downloads [DDInter 2.0](https://ddinter.scbdd.com/) once at build time, keeps only pairs between the 81 salts OnionDose knows (1,328 pairs, 47 KB), and writes `public/ddinter.js`. The phone looks pairs up locally: offline, ₹0, no hosting beyond static files. A pair no OnionDose rule covers but DDInter rates **Major** is shown as "ask first" with DDInter as the source. `tools/audit-ddinter.js` writes [bench/DDINTER_AUDIT.md](bench/DDINTER_AUDIT.md): of 69 Major pairs, OnionDose's own plain-language rules now catch 65. The last 4 (amiodarone + dexamethasone, clopidogrel + rabeprazole, fluconazole + glimepiride, theophylline + tramadol) are still caught through DDInter. 10 India-only salts (aceclofenac, nimesulide, etoricoxib, domperidone, gliclazide, ...) are not in DDInter and rely on OnionDose's class rules.
- **Weekly refresh.** A GitHub Action rebuilds the index, runs the tests and the benchmark, and refuses to commit if any dangerous clash is missed.
- **FDA label cross-check.** `tools/build-fda.js` reads the US FDA label of 63 of our salts from [openFDA](https://open.fda.gov/) (public domain) at build time: the Contraindications and Drug Interactions sections, and "Do not use" / "Ask a doctor or pharmacist" on over-the-counter labels. It lists every pair of our salts a label names and whether OnionDose warns about it, in [bench/FDA_AUDIT.md](bench/FDA_AUDIT.md). It is an audit, not a runtime source, because a label naming a drug is not always a warning. Ten new rules came from it and the DDInter audit, each citing its FDA label, including: SSRI with aspirin, blood thinners or NSAIDs (bleeding); two drowsy allergy tablets (cetirizine and levocetirizine are the same medicine); clarithromycin, erythromycin or fluconazole raising alprazolam or amlodipine; alcohol with glimepiride or insulin (low sugar); ciprofloxacin with diabetes medicines or steroids; methotrexate with PPIs; ondansetron with SSRIs or tramadol. Each has a benchmark list.
- **Licences.** Code: MIT. `public/ddinter.js` is derived from DDInter and is **CC BY-NC-SA 4.0** (non-commercial, attribution, share-alike). A commercial launch would need a licensed source instead.
- **Still needed for real accuracy:** brand → salt from official Indian lists (CDSCO, Jan Aushadhi) instead of a hand-built table, and a pharmacist reviewing the rules and the benchmark labels. Until then the labels are the builder's, from the cited sources.
- **On semantic models:** the understanding layer stays deterministic. An in-browser embedding model would add a download of tens of MB, change answers between versions, and could map a description to the wrong drug with confidence; for a safety check every match must be explainable. It is on the roadmap as an opt-in suggester that only proposes candidates for the family to confirm from the strip.

## Benchmark

71 dictated medicine lists, each hand-labelled with the brands said and the clash rules a pharmacist would want raised: Hinglish, Devanagari Hindi, Bengali, misspellings ("ecospirin", "combiflem"), noisy talk with fillers and self-corrections, and safe lists that must stay quiet. Run it yourself:

```bash
npm run bench   # node bench/run.js --md, writes bench/RESULTS.md
```

| Set | Lists | Brand recall | Brand precision | Brand → salt | Clash recall | Clash precision | Fully right |
|---|---|---|---|---|---|---|---|
| hinglish | 28 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 28/28 |
| hindi | 5 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 5/5 |
| bengali | 3 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 3/3 |
| misspelled | 5 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 5/5 |
| noisy | 6 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 6/6 |
| high-risk | 12 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 12/12 |
| safe | 12 | 100.0% | 100.0% | 100.0% | n/a | n/a | 12/12 |
| **All** | 71 | 100.0% | 100.0% | 100.0% | 100.0% | 100.0% | 71/71 |

- **False alarms on safe lists:** 0 of 12 (no stop or caution warning on a safe list, including everyday words like "pan masala" and "do glass paani").
- **Speed:** about 2 ms per check (median, Node 22, 3,550 runs); 95th percentile under 6 ms.
- **Cost per check:** ₹0. No API call, no model, no server work beyond serving the page.
- **Self-corrections:** "Telma 40, no no sorry Telma H" now keeps only Telma H (also "नहीं नहीं", "না না"), while "sorry, bhool gaya, Dolo bhi" still adds Dolo. Three noisy lists test this.
- **Found by the benchmark and fixed:** a filler before a brand ("uh Telma 40") was heard as a different Telma. Filler words now never start a brand name, with a regression test.
- **Honest caveat:** the lists and labels were written by the builder from the cited sources, not by an independent pharmacist, and the rules were written by the same hand, so 100% here means the engine does what the rules say on realistic dictation. It is not a clinical validation. Pharmacist review is step one of the roadmap.

## The 38 rules

Written by hand from the linked pages. Every warning in the app shows its rule ID and source.

| Rule | Level | What it catches | Source |
|---|---|---|---|
| `dup_salt` | caution | Same salt in two brands (Dolo + Crocin) | [NHS](https://www.nhs.uk/medicines/paracetamol-for-adults/) |
| `paracetamol_max` | stop | Paracetamol over 4 g a day across all brands | [NHS](https://www.nhs.uk/medicines/paracetamol-for-adults/) |
| `nsaid_nsaid` | stop | Two painkillers of the NSAID kind together | [NHS](https://www.nhs.uk/medicines/ibuprofen-for-adults/) |
| `ibuprofen_aspirin` | caution | Ibuprofen with low-dose aspirin | [NHS](https://www.nhs.uk/medicines/low-dose-aspirin/) |
| `nsaid_bleed` | stop | NSAID with a blood thinner | [NHS](https://www.nhs.uk/medicines/warfarin/) |
| `nsaid_raas_diuretic` | stop | NSAID + BP tablet + water pill ("triple whammy") | [NHS](https://www.nhs.uk/medicines/losartan/) |
| `nsaid_raas` | caution | NSAID with an ARB / ACE-inhibitor BP tablet | [NHS](https://www.nhs.uk/medicines/losartan/) |
| `nsaid_steroid` | caution | NSAID with a steroid | [NHS](https://www.nhs.uk/medicines/prednisolone/) |
| `nitrate_pde5` | stop | Sildenafil / tadalafil with a nitrate | [NHS](https://www.nhs.uk/medicines/sildenafil-viagra/) |
| `tramadol_serotonin` | stop | Tramadol with an SSRI antidepressant | [dailymed.nlm.nih.gov](https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=tramadol) |
| `benzo_opioid` | stop | Sleeping tablet with an opioid | [NHS](https://www.nhs.uk/medicines/diazepam/) |
| `metronidazole_alcohol` | stop | Metronidazole with alcohol | [dailymed.nlm.nih.gov](https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=metronidazole) |
| `cipro_theo` | stop | Ciprofloxacin with theophylline | [dailymed.nlm.nih.gov](https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=ciprofloxacin) |
| `warfarin_boost` | stop | Warfarin with a medicine that raises its effect (metronidazole, fluconazole, co-trimoxazole, macrolides, amiodarone) | [NHS](https://www.nhs.uk/medicines/warfarin/) |
| `warfarin_antiplatelet` | caution | Warfarin with aspirin or clopidogrel | [NHS](https://www.nhs.uk/medicines/warfarin/) |
| `digoxin_raise` | stop | Digoxin with amiodarone, clarithromycin or erythromycin | [NHS](https://www.nhs.uk/medicines/digoxin/) |
| `lithium_raise` | stop | Lithium with NSAIDs, BP tablets or water pills | [NHS](https://www.nhs.uk/medicines/lithium/) |
| `methotrexate_tox` | stop | Methotrexate with co-trimoxazole or NSAIDs | [NHS](https://www.nhs.uk/medicines/methotrexate/) |
| `qt_stack` | caution | Two medicines that lengthen the QT interval (azithromycin, ondansetron, domperidone, escitalopram, ...) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=ondansetron) |
| `ssri_bleed` | caution | SSRI antidepressant with aspirin, a blood thinner or an NSAID (bleeding) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=00179766-980b-44b0-99d3-1fee2bb27e37) |
| `antihistamine_double` | caution | Two drowsy allergy tablets (cetirizine + levocetirizine are the same medicine) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=2787aaa2-5209-f7d5-e063-6294a90a7103) |
| `cyp3a_raise` | caution | Clarithromycin, erythromycin or fluconazole raising alprazolam or amlodipine | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=29477df1-68aa-44b3-bf9e-80ecff6ce879) |
| `alcohol_sugar` | caution | Alcohol with glimepiride or insulin (low sugar) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=1f102e4c-1954-4f17-8c60-4dad79f25a25) |
| `quinolone_sugar` | caution | Ciprofloxacin or ofloxacin with glimepiride or insulin (sugar swings) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=1bb1d26e-fad0-4338-8948-3f095d5817a6) |
| `quinolone_steroid` | caution | Ciprofloxacin or ofloxacin with a steroid (torn tendon) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=1bb1d26e-fad0-4338-8948-3f095d5817a6) |
| `methotrexate_raise` | caution | Methotrexate with a PPI or amoxicillin (builds up) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=0d63ba29-b692-41b4-87e8-351265c8273f) |
| `statin_azole` | caution | Fluconazole with atorvastatin (muscle damage) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=01eadde8-37f3-4474-995f-22c1a65adf12) |
| `ondansetron_serotonin` | caution | Ondansetron with SSRIs, tramadol or lithium (serotonin syndrome) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=1b9c2d9f-62a8-4d26-a041-a598bc59e300) |
| `alcohol_metformin` | caution | Alcohol with metformin (lactic acidosis) | [FDA label](https://dailymed.nlm.nih.gov/dailymed/lookup.cfm?setid=056072d8-6228-4914-831d-ee7c0661b742) |
| `ddinter_major` | caution | A pair no rule covers that DDInter rates Major: "ask first" | [DDInter](https://ddinter.scbdd.com/) |
| `high_risk_unchecked` | caution | A high-risk medicine (warfarin, insulin, digoxin, lithium, ...) with a pair nothing checked: "not verified, ask the pharmacist" | [NHS](https://www.nhs.uk/medicines/) |
| `clarithro_statin` | stop | Clarithromycin with atorvastatin / simvastatin | [NHS](https://www.nhs.uk/medicines/atorvastatin/) |
| `clopidogrel_ppi` | caution | Clopidogrel with omeprazole | [dailymed.nlm.nih.gov](https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=clopidogrel) |
| `k_raas` | caution | Potassium-sparing pill with an ARB / ACE inhibitor | [NHS](https://www.nhs.uk/medicines/losartan/) |
| `levo_cation` | timing | Thyroid tablet near calcium, iron or antacid | [NHS](https://www.nhs.uk/medicines/levothyroxine/) |
| `quinolone_cation` | timing | Ciprofloxacin near calcium or iron | [NHS](https://www.nhs.uk/medicines/ciprofloxacin/) |
| `sedating_alcohol` | caution | Sedating antihistamine with alcohol | [dailymed.nlm.nih.gov](https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=levocetirizine) |
| `paracetamol_alcohol` | caution | Paracetamol with regular alcohol | [NHS](https://www.nhs.uk/medicines/paracetamol-for-adults/) |

## Why voice is the right interface here

The person who knows what Papa takes is often not the person holding a phone keyboard, and brand names are spoken far more easily than they are typed, in any script. Wispr Flow turns the spoken list into text in whatever language the speaker uses; OnionDose is built to read that messy, mixed-script text.


**How voice gets in.** OnionDose has no microphone code and no speech model of its own: Wispr Flow does the listening and types into the box, on a laptop (hold the Flow key, Fn on Mac) or on a phone with the Flow keyboard for iPhone and Android. If Flow is not installed, a **Tap to speak** button uses the phone browser's own voice typing to fill the same box (it appears only where the browser supports it), and typing still works. Answers, the 4-point check questions and confirmations are spoken back aloud.

## Run it

```bash
docker compose up --build
# open http://localhost:3000
```

No keys and no `.env` needed (`.env.example` lists the one optional setting, `PORT`). Without Docker: `node server.js` (Node 18+, no dependencies).

Try it: pick a language, tap an example or dictate with Wispr Flow, press **Check**, then **Use this list for daily doses**.

## Tests

```bash
npm test   # 24 tests, node:test, no dependencies
```

Covers Hinglish, Devanagari and Bengali dictation, every stop-level rule, duplicate-vs-pair logic, no false alarms on safe lists or everyday words ("pan masala", "do glass paani"), spoken strengths ("Telma 80"), 1-0-1 dosing, misspellings, vague names ("BP ki goli" → asks for the name on the strip), and that every rule has a source and text in all three languages. The Today tests cover reading looks and food words, "which tablet" narrowing (and refusing to guess), the 4-point check refusing a second dose or a held tablet, spoken answers ("haan" is not enough for the strip), hands-free commands (a list is never a command), danger words in three scripts, and the calendar file.

## Limits, honestly

- **It is a safety check, not a prescription.** It never tells anyone to stop a medicine; it says what to ask the doctor or chemist.
- The brand table covers common brands, not all of India's tens of thousands. Unknown names are shown as "not recognised", never guessed.
- Rules were written by hand from the cited NHS and FDA pages and have not yet been reviewed by an Indian pharmacist. That review is step one of the launch plan.
- The which-tablet helper only knows how a tablet looks if the family said so; it is a prompt to read the strip, not a pill identifier. A photo-based check of the strip and the prescription is on the roadmap; it needs an AI vision key, and this build runs with none.
- Reminders come from the phone calendar; the app itself cannot ring when closed.
- When "how often" isn't said, the paracetamol total counts one dose a day for that medicine and says so, so the total is a floor.

## Roadmap

1. **Pharmacist review** of the 38 rules, the top 500 brands and a pharmacist-labelled benchmark (the table is data, `public/data.js`, so this needs no code change).
2. **Family sharing**: the son in Bengaluru sees Papa's taken log live, not only by WhatsApp.
3. **Photo check** of the strip and the prescription (needs a vision model; opt-in, with a key).
4. **Chemist-counter and ASHA home-visit mode**: one tablet, many households, the same 38 rules.

## Demo film

![A frame from the demo film](docs/img/film.jpg)

The 3-minute demo is built the same way as the app: deterministic. Every frame is a pure function of time, the real app is recorded inside it, and the score and sound effects are synthesised in code.

MIT licence. Team OnionCore.
