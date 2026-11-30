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

### Today: the elder's screen

Tap **Use this list for daily doses** and the check becomes a large-text, one-big-button day for the elder (or for the son or daughter managing it from another city):

- **Doses by time.** The current time's tablets come first, each with how it looks and before/after food, taken from the same dictation ("Telma 40 *safed lambi goli, khane ke baad*").
- **"Which one is the night white tablet?"** Ask by voice with Wispr Flow: *"वो रात वाली सफ़ेद गोली कौन सी है?"*. OnionDose narrows the night tablets by colour, shape and size. When more than one fits, it does **not** guess: it lists them and asks the elder to read the name on the strip. A look nobody recorded never rules a tablet out.
- **A 4-point check before a dose is logged.** (1) Is this Papa's tablet? (2) Is it the right time? (3) Read the strip: does it say TELMA 40? (4) Not already taken today. Each can be answered by voice: "haan" for the person, and for the strip the elder reads the name aloud. A different brand name stops the dose ("The strip says Ecosprin 75, not Telma 40"). A second dose of the same tablet and any tablet on *hold* are refused outright; a late dose needs one more yes.
- **Taken log** with times, sent to family on WhatsApp, and **daily reminders** added to the phone's own calendar (an .ics file), so the phone rings even when the app is closed.
- **Help.** Big buttons to call the family member, the doctor, 112 or 108, and to send the current location on WhatsApp. Danger words in anything dictated ("chakkar", "saans", "सीने में दर्द", "বুকে ব্যথা", "galti se do baar le li") bring the help screen up. Nothing is called or sent without a tap, and numbers stay on the phone.

Nothing here needs an account, a server or a key: the plan, log and contacts live in the phone's own storage.

Built for the Scaler × Wispr Flow hackathon *India Runs on Voice*, Round 2 (theme: **Healthcare access**).

## Why voice is the right interface here

The person who knows what Papa takes is often not the person holding a phone keyboard, and brand names are spoken far more easily than they are typed, in any script. Wispr Flow turns the spoken list into text in whatever language the speaker uses; OnionDose is built to read that messy, mixed-script text.


**How voice gets in.** OnionDose has no microphone code and no speech model of its own: Wispr Flow does the listening and types into the box, on a laptop (hold the Flow key, Fn on Mac) or on a phone with the Flow keyboard for iPhone and Android. If Flow is not installed, a **Tap to speak** button uses the phone browser's own voice typing to fill the same box (it appears only where the browser supports it), and typing still works. Answers, the 4-point check questions and confirmations are spoken back aloud.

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

Covers Hinglish, Devanagari and Bengali dictation, every stop-level rule, duplicate-vs-pair logic, no false alarms on safe lists or everyday words ("pan masala", "do glass paani"), spoken strengths ("Telma 80"), 1-0-1 dosing, misspellings, vague names ("BP ki goli" → asks for the name on the strip), and that every rule has a source and text in all three languages. The Today tests cover reading looks and food words, "which tablet" narrowing (and refusing to guess), the 4-point check refusing a second dose or a held tablet, danger words in three scripts, and the calendar file.

## Limits, honestly

- **It is a safety check, not a prescription.** It never tells anyone to stop a medicine; it says what to ask the doctor or chemist.
- The brand table covers common brands, not all of India's tens of thousands. Unknown names are shown as "not recognised", never guessed.
- Rules were written by hand from the cited NHS and FDA pages and have not yet been reviewed by an Indian pharmacist. That review is step one of the launch plan.
- The which-tablet helper only knows how a tablet looks if the family said so; it is a prompt to read the strip, not a pill identifier. A photo-based check of the strip and the prescription is on the roadmap; it needs an AI vision key, and this build runs with none.
- Reminders come from the phone calendar; the app itself cannot ring when closed.
- When "how often" isn't said, the paracetamol total counts one dose a day for that medicine and says so, so the total is a floor.

MIT licence. Team OnionCore.
