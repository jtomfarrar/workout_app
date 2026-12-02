# Architecture and data formats

Home Strength uses vanilla TypeScript, standard form controls, and a static Vite build. The only network requests at runtime load same-origin application files. Fonts are system-local. Speech, synthesized countdown tones, persistent storage requests and screen wake lock are optional.

## Definitions and prescriptions

The exercise catalog and the Foundation and Arnold program definitions live in `public/data`. The bundled `src/data/seven-minute.json` defines the classic timed circuit and its preferred substitutions. The Exercise and Programs interfaces and runtime validators in `src/model.ts` define the format. Each exercise has a stable ID, movement pattern, equipment, difficulty, load mode, timed/rep range, duration per rep, rest, side handling, instructions and an alternative ID. Never reuse a retired ID for another movement. Programs define warm-up, transitions, adjustment, cooldown, template order, optional paired slots, and standalone pace/rest. The build precaches the JSON. Missing or invalid definitions surface a recoverable error.

Enrollment snapshots contain their own start, weeks, frequency, preferred days and ordered slots. Local calendar dates use YYYY-MM-DD, advanced by calendar days at local noon. Execution timestamps use epoch milliseconds. Session steps snapshot names, units, targets, advice and variants to preserve the original prescription. Performance records use actual counts and per-dumbbell resistance. Holds are recorded in seconds per side. CSV distinguishes elapsed set time from confirmed reps or hold time.

## Persistence and recovery

A transaction writes one versioned journal document in IndexedDB. It includes settings, enrollments, active session, completed sessions and backup-reminder timestamp. This favors a simple atomic commit over multiple object stores for a single-user log. The tradeoff is linear write and backup cost as history grows. A revision comparison aborts a stale tab’s write. The UI adopts new state only after transaction completion. Reload a stale tab before continuing. Storage version two adds the backup timestamp to existing version-one documents.

The player stores phase, step cursor, deadline, pause instant and set records. At rep timer expiry it starts rest from the saved deadline and stores the elapsed work seconds pending confirmation. Standalone rest expiry submits the current valid rep form through the same transaction as the Confirm reps button. Foundation requires explicit confirmation. Confirmation preserves the rest deadline, including after reload. Once both conditions are met, the player opens the next set or cooldown. An early finish uses the same rest and confirmation flow. Foundation and Arnold timed holds require confirmation of actual duration. The 7-Minute Workout uses automatic timed records, tagged with its session kind. Expiry of the last work interval commits the final record and history together, or starts an optional cooldown. Circuit records contribute to weekly training totals and are excluded from strength progression. Pausing shifts deadlines by the paused duration. Ending a workout attaches the session to its calendar slot in the same commit. Previous set reopens the last entry. Substitution replaces only future steps in the same movement slot.

JSON backups carry a format identifier, version, training definitions and journal. Full replacement validates types, dates, IDs, references and session consistency before committing. CSV quotes cells, escapes quotes and protects formula-like text. The content-hashed service worker precaches the full build during install and activates through the browser waiting lifecycle. Cache cleanup is scoped by application URL. Updates leave IndexedDB intact.

## Development dependencies

Vite and Vitest use the MIT license. TypeScript, Playwright and Playwright Core use Apache-2.0. Exact direct and transitive versions and package license identifiers are recorded in the npm lockfile. npm packages retain their upstream notices. Bundled exercise illustrations are licensed under CC BY-SA 4.0. The source credits identify each collection and the changes made. [Artwork credits](../public/exercises/CREDITS.md)

The exercise library and both players look up demonstrations by the selected exercise ID in `src/data/exercise-media.json`. This lets older saved workouts and substitutions use the same assets. The service worker caches the illustrations under the app’s deployment path. YouTube links open on request in a new tab.
