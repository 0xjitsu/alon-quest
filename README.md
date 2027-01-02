# Alon Quest

Alon Quest is Palaruan's entry for the Gemini API New Year Virtual Hackathon. "Alon" is Tagalog for wave. The game turns a beach video, photos, or a voice note into evidence cards, a short clue quest, a voyage map, and a restoration quest.

Palaruan means playground. Its games turn complex science into everyday play.

**Pitch:** Turn a beach video or voice note into a sea-detective adventure that helps communities document marine life and restore the coast.

Alon Quest supports documentation and learning. It does not diagnose a cause of death, detect saxitoxin from a photo, or say that water or seafood is safe.

## Problem

Coastal residents, fishers, students, and beach visitors often notice changes before researchers do. Scientific forms are slow and need specialist language. In December 2026, Romblon recorded hundreds of dead sea turtles. Officials asked the public to report sightings and not to handle carcasses. As of 1 January 2027, the cause was still unconfirmed. Saxitoxin in four turtles was treated as a lead, not proof.

## Play

1. Open the app. No account.
2. Choose English or Filipino.
3. Start an expedition, or play the sample expedition.
4. Read the safety notice, then add up to 3 photos, a video up to 30 seconds, or a voice note. Municipality is optional and coarse.
5. Review evidence cards. Confirm, correct, or remove each one. Only confirmed cards enter the log.
6. Finish the clue quest. Optionally open the live field guide.
7. Read the voyage map and several hypotheses, then choose a restoration quest.
8. Export CSV, JSON, or printable field cards. Sharing is a separate opt-in.

A first session is designed to take about two minutes.

## Sample media

The sample expedition uses original generated images and a Filipino voice note created for this project:

| File | What it is | License / source |
| --- | --- | --- |
| `public/samples/seagrass-shore.jpg` | Generated sample photograph of a shore and seagrass | Original to this project, created 1 January 2027 |
| `public/samples/shore-finds.jpg` | Generated sample photograph of seagrass, a starfish, and litter | Original to this project |
| `public/samples/turtle-shore.jpg` | Generated sample photograph of a still sea turtle on sand | Original to this project. Not a field photograph |
| `public/samples/sample-expedition.mp4` | Short sample video assembled from those images, with the Filipino voice note | Original to this project |
| `public/samples/filipino-voice.mp3` | Filipino voice note | Original script, spoken with Microsoft Edge neural voice `fil-PH-BlessicaNeural` via the `edge-tts` tool for sample generation only |
| `public/og.jpg` | Link preview card | Original generated artwork for this project |

The app labels sample media on screen. Synthetic training notes on the voyage map are marked **SYNTHETIC** and are not real reports.

## Setup

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3000`.

Copy `.env.example` to a local environment only if you are running outside Grok Build. Never commit a key.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-only Gemini API key |
| `GEMINI_MODEL` | Default `gemini-helium` |
| `GEMINI_LIVE_MODEL` | Default `gemini-live-1` |
| `GEMINI_FALLBACK_MODEL` | Default `gemini-3.5-flash-lite` |
| `ALON_ANALYZE_PER_SESSION` | Default 10 analyses per anonymous session per day |
| `ALON_LIVE_PER_SESSION` | Default 2 live sessions per day |
| `ALON_ANALYZE_GLOBAL` | Default 400 analyses per day |
| `ALON_LIVE_GLOBAL` | Default 80 live sessions per day |
| `DATABASE_URL` | Set by Grok Build when the app declares Postgres |

If `GEMINI_API_KEY` is missing, the app runs in a clearly labeled preview mode. Preview results are not a live Gemini analysis and are not eligible for judging.

## Architecture

- Next.js and React, mobile-first.
- Server routes call the Gemini API with the official `@google/genai` SDK.
- Photos are re-encoded with Sharp so embedded location metadata is stripped before analysis or storage.
- Videos and larger files use the Gemini Files API, wait until the file is active, then delete the temporary file.
- Structured JSON is validated with Zod. Invalid boxes and timestamps are clamped. One repair retry is attempted for malformed output.
- Confirmed observations stay in IndexedDB on the device.
- Optional community shares store only confirmed structured fields and a coarse municipality, with a delete token.
- Rate limits use Postgres on Grok Build and PGlite in local development.
- The live field guide asks the server for a short-lived interaction token. The browser never receives `GEMINI_API_KEY`. If Live API cannot start, the app says so and falls back to a photo plus voice note.

## Gemini models

Verified against Google's latest-model notes on 1 January 2027:

- `gemini-helium` extracts evidence and connects confirmed observations.
- `gemini-live-1` powers the live field guide.
- `gemini-3.5-flash-lite` is the configured fallback if the primary model call fails.

Model identifiers live in environment variables so they can be replaced without rewriting the game.

Image generation with `gemini-nano-banana-3` is off. It has no free tier and is not used.

## Privacy

- No account.
- Precise location is never required.
- Personal observations stay on the device by default.
- Media is sent to Google Gemini for analysis. Free-tier inputs may be used by Google to improve its products.
- Nothing is sent to a government agency automatically.
- Community sharing is off unless the player chooses it.

## Testing

```bash
npm test
npm run build
```

The tests cover schema validation, citation filtering, rate limits, photo metadata stripping, and rejection of videos longer than 30 seconds.

Tests cover schema validation, clamped evidence references, malformed model output, citation filtering, and daily rate limits.

## Third-party disclosure

Alon Quest was built as a new project during the hackathon. No Dagat or Paputok code was reused.

| Component | Use | License |
| --- | --- | --- |
| Next.js | Web framework | MIT |
| React / React DOM | Interface | MIT |
| TypeScript | Language | Apache-2.0 |
| Zod | Runtime validation | MIT |
| `@google/genai` | Official Gemini SDK | Apache-2.0 |
| `pg` | Postgres client | MIT |
| `@electric-sql/pglite` | Local Postgres-compatible database | Apache-2.0 |
| Sharp | Image re-encode and metadata strip | Apache-2.0 |
| Vitest | Tests | MIT |
| Google Gemini API | Runtime analysis, synthesis, and live guide | Google Gemini API terms |
| Public news and NOAA summaries | Knowledge pack facts, summarized with source links | Source publishers retain their rights; the app stores short summaries, not article copies |

## License

MIT. See `LICENSE`.
