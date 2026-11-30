# OnionDose

**Say every medicine in the house. OnionDose finds the clashes.**

An Indian family's medicine shelf is a pile of brand names: Dolo, Combiflam, Telma, Ecosprin, Thyronorm, Shelcal. Nobody at home knows that Dolo, Combiflam and Crocin are all paracetamol, or that a knee-pain tablet plus BP tablet plus water pill can suddenly hurt an older person's kidneys. The chemist knows the *salt*. The family only knows the *brand*.

OnionDose closes that gap by voice. You speak the list the way you'd tell a chemist, in Hinglish, Hindi or Bengali, using **Wispr Flow** to dictate straight into the box:

> *"Papa subah Telma 40 aur Thyronorm lete hain, raat ko Ecosprin 75. Kal doctor ne bukhar ke liye Dolo 650 har 6 ghante diya, Combiflam teen baar, aur raat ko ek Crocin bhi."*

OnionDose then:

1. **Hears the brands**: 83 common Indian brands → 73 salts with strengths, matched in Latin, Devanagari and Bengali script, tolerant of misspellings ("ecospirin") and sound-alikes ("ज़ीरोडोल पी" → Zerodol P). It also picks up who the list is for, how often ("teen baar", "1-0-1", "har 6 ghante"), and when ("subah", "raat ko", "khali pet").
2. **Reveals the salt inside each one**, so you see why it matters.
3. **Checks them against each other** with 20 hand-written rules: stacked paracetamol over the 4 g/day limit, the same salt in two brands, two NSAIDs, painkiller + BP tablet (+ water pill: the "triple whammy"), NSAIDs with blood thinners, sildenafil with nitrates, tramadol with antidepressants, sedatives with opioids or alcohol, metronidazole with alcohol, clarithromycin with atorvastatin, omeprazole weakening clopidogrel, thyroid tablet with calcium/iron/antacids, and more.
4. **Explains every warning** in the user's language with one clear action, **names its source** (NHS medicine pages or the FDA label) and the rule ID that fired.
5. **Builds a safer day**: thyroid tablet on waking, calcium moved 4 hours away, risky medicines marked *hold: ask the doctor first*.
6. **Reads it aloud**, sends it to family on WhatsApp, or prints a sheet for the doctor.

Built for the Scaler × Wispr Flow hackathon *India Runs on Voice*, Round 2 (theme: **Healthcare access**).

## Why voice is the right interface here

The person who knows what Papa takes is often not the person holding a phone keyboard, and brand names are spoken far more easily than they are typed, in any script. Wispr Flow turns the spoken list into text in whatever language the speaker uses; OnionDose is built to read that messy, mixed-script text.

## How it works

| Piece | File |
|---|---|
| Brand → salt table, salt classes, clash rules with sources, timing advice | `public/data.js` |
| Engine: normalise → find medicines (exact / sound-alike skeleton / 1-edit spelling) → frequency and time slots → rules → schedule | `public/dose.js` |
| UI in Hindi, Bengali, English; read aloud; WhatsApp share; print | `public/app.js`, `public/i18n.js`, `public/app.css` |
| Zero-dependency static server | `server.js` |

Deterministic: same words in, same answer out. No model, no network calls, no keys. Nothing you say leaves your browser. Cost per check: ₹0.

## Run it

```bash
docker compose up --build
# open http://localhost:3000
```

No keys and no `.env` needed (`.env.example` lists the one optional setting). Without Docker: `node server.js` (Node 18+, no dependencies).

## Tests

```bash
npm test
```

Covers Hinglish, Devanagari and Bengali dictation, every stop-level rule, duplicate-vs-pair logic, no false alarms on safe lists or everyday words ("pan masala", "do glass paani"), spoken strengths ("Telma 80"), 1-0-1 dosing, misspellings, vague names ("BP ki goli" → asks for the name on the strip), and that every rule has a source and text in all three languages.

## Limits, honestly

- **It is a safety check, not a prescription.** It never tells anyone to stop a medicine; it says what to ask the doctor or chemist.
- The brand table covers common brands, not all of India's tens of thousands. Unknown names are shown as "not recognised", never guessed.
- Rules were written by hand from the cited NHS and FDA pages and have not yet been reviewed by an Indian pharmacist. That review is step one of the launch plan.
- When "how often" isn't said, the paracetamol total counts one dose a day for that medicine and says so, so the total is a floor.

MIT licence. Team OnionCore.
