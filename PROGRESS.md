# Implementation progress

Build a local-first, mobile strength trainer with vanilla TypeScript and Vite. Keep exercise definitions and Foundation/bodyweight prescriptions in JSON. Use a versioned IndexedDB transaction for each user action and timestamp-based workout recovery.

## Checkpoints

1. Responsive setup, exercise library, settings persistence.
2. Guided workouts, pacing timers, set records and reload recovery.
3. Configurable enrollment, calendar, substitutions and duration budgeting.
4. Performance-based progression and overrides.
5. Installation, offline use and safe updates.
6. History, portable backups, CSV and static deployment.
7. Unit, browser, release and documentation checks.

## Current status

The app runs on [GitHub Pages](https://jtomfarrar.github.io/workout_app/). Checkpoints 1–6 are implemented and exercised locally. The automated release checks in checkpoint 7 pass. Physical-device installation and real-workout timing still need verification.

- Setup stores experience, inventory, capacity, exclusions and preferences in IndexedDB. The validated library contains 41 movements, including all nine from the workout note.
- The recoverable player supports warm-up, rep and timed work, pacing cues, pause, rest adjustment, substitution, reopening a previous set, early finish, and cooldown. Confirmed results, including skipped sets, are stored with their prescription.
- All workouts play 90 ms countdown beeps at 3, 2 and 1 seconds and a 550 ms beep at zero. The shared tone generator uses 523.25 Hz, a 5 ms fade-in and a 15 ms fade-out to smooth the waveform at its endpoints. Spoken sets start with the exercise name, for example “Dips, set 1. 10 reps.”
- The display wakes at each second boundary of the saved interval deadline. In the final eight seconds the player schedules the four beeps on the audio clock, using an output timestamp when available and reported processing and output latency otherwise. It drops missed cues and cancels pending tones when the timer changes. Devices that supply neither timing estimate use the audio clock directly. [Web Audio output timestamp](https://www.w3.org/TR/webaudio-1.0/#dom-audiocontext-getoutputtimestamp)
- New profiles enable countdown sounds and speech independently by default. Saved preferences are preserved. Settings offers a beep and a voice sample, including during an active workout. Starting or resuming initiates audio from the tap, and the first tone waits briefly for audio to resume. The player retries interrupted audio on returning to the foreground and on workout controls.
- Foundation enrollment takes its own start, week count, frequency and weekdays. The preview shows first/last dates and total sessions. A/B/C rotate across week boundaries. Earlier enrollments remain accessible. The Arnold home workout is independent.
- Duration estimation budgets both sides, work, rest, warm-up, cooldown, transitions and changing equipment. Foundation alternates paired movements and shows the estimate for the full prescription at any preferred duration. Pull-up slots close each workout, including when replaced by rows. The player checks substitutions against the saved set order. Arnold retains its original movement order.
- Foundation and Arnold workouts use a shared 45-second default set timer. Rep sets transition directly to rest and preserve the pending result across reloads. Confirming actual reps during rest keeps its original deadline. At rest expiry the standalone player submits the displayed reps and feedback automatically and advances. Foundation waits for manual confirmation. Foundation rest defaults to 30 seconds and Arnold rest to 15 seconds. The Arnold preview shows the total and per-set targets for the selected experience level. Manual targets and actual performance can be lower. Older backup definitions adopt the new defaults for future sessions while saved workout steps retain their original prescriptions.
- Foundation uses scheduled history across enrollments. Meeting all targets twice at the same prescription can raise reps or hold time with reserve left blank. Two comfortable upper-range performances can raise load. When a suitable heavier weight is unavailable, twice completing two upper-range sets can earn a third set with higher total work. Each saved set retains the recommendation rationale and any adjustment. JSON restores definitions and the full log. CSV exports individual sets.
- Production assets, data and icons are cached under the deployment subdirectory. Updates wait for tabs to close. Notices preserve unsaved edits and active workout state.

- Today offers the classic 7-Minute Workout with or without an enrollment. A single 10-second opening rest follows any warm-up and announces the first exercise. One, two and three rounds take 8:00, 16:00 and 24:00. The same 10-second transition joins consecutive rounds. Optional warm-up and cooldown add time separately. Substitutions follow the equipment profile and exercise exclusions.
- Circuit sessions record timed intervals in History. A session marker excludes those records from strength prescriptions, fatigue and rep trends. After a suspended player misses deadlines, the next exercise receives its full interval. Older restored catalogs gain missing bundled movements.

## Verification

- Arnold and Foundation A display and announce the overhand movement as “Pull-ups.” Older Arnold definitions adopt this grip for future workouts. Previously logged sets retain their recorded exercise IDs. Foundation C uses “Pull-ups (underhand grip).” A regression test covers legacy labels in restored definitions and saved sets, and the mobile browser test checks the spoken Arnold cue. The README documents both grip cues. The architecture notes identify the stable IDs used to interpret older backups.
- Today groups Foundation under **Program workout** and both independent workouts under **Standalone workouts**. The Arnold presets now use two Returning sets, reduced Beginner reps with one set of five overhand pull-ups, and three Advanced sets at the Returning rep count. The estimated duration includes every prescribed set. Older backups gain these defaults for future sessions. Unit tests cover all nine movements at each level, time budgets and overrides. The mobile browser check changes the Returning push-ups from two to three sets and verifies 20 reps in the player.

- The Arnold album uses Imgur’s public embed viewer. The earlier viewer returned HTML but displayed a blank frame. A mobile Chromium check of the production build opened the live gallery, advanced through all nine photos and verified each decoded at a visible width. All 27 bundled library illustrations also decoded, and the unit and browser suites passed.
- The Arnold preview credits Schwarzenegger’s March 2020 article and loads his Imgur photo gallery when opened. Bent-over Twist offers the LIVESTRONG demonstration as a second video.

- Bent Leg Raise shows the two-position illustration from [Fitness Volt](https://fitnessvolt.com/hip-raise/) offline and links to the user-selected [Bent Knee Hip Raise demonstration](https://www.youtube.com/watch?v=r0_oE29LBd8) in the shared exercise catalog.
- The Arnold workout's Dips Between Chairs entry links to Andrew Heming’s [Chair Dips](https://www.youtube.com/watch?v=5cH_ZSx7uu4).
- The Library, strength player and circuit player share a demonstration catalog for all 41 exercises. It includes 27 offline illustrations and 43 direct YouTube links. Row Between Chairs lists the Bulletproof Athletics demonstration first and a second chair inverted row video as a variation. Fourteen movements currently use written cues and video only. The row illustration labels its bench-supported variation and the video shows the prescribed thigh support. Credits and original artwork identifiers are bundled with the images.
- All 24 unit tests, the production build and the mobile Chromium suite passed. Browser checks decoded illustrations in the Library and an offline circuit, opened the video option for a strength set and verified the timer stayed paused for a simulated minute. Every illustration was present in the generated service-worker cache list.
- The orange theme covers light and dark modes, workout timers, calendar highlights and installation icons. Mobile Chromium checks measured at least 6:1 text contrast for the header, primary button, active navigation, scheduled dates and circuit timer in both modes. All 24 unit tests, the production build and the mobile browser suite passed with the new palette.
- Publication checks passed with Vitest 4.1.12 on Node 22. A clean npm install succeeded and the live npm audit reported zero known vulnerabilities. The Pages workflow uses commit-pinned actions, gives the build job read-only source access, and grants deployment permissions to the deploy job. GitHub built, tested and published the app. [Orange theme deployment](https://github.com/jtomfarrar/workout_app/actions/runs/46767424462)
- Restore accepts one to five sets per Arnold exercise. Older installed definitions with a higher limit use five for future previews. Git ignore checks covered the app's JSON and CSV exports in the repository root and subdirectories.
- The end-workout dialog offers Discard, Back and OK in all players. Discard clears the active session in one journal write. Back and Escape return to the current form, and OK saves the recorded sets through the existing finish action. Browser checks cover discarding a scheduled workout with a recorded set, preserving a rep edit on Back, and saving a partial workout on OK.
- Circuit unit tests cover exact durations for every round count, optional phases, substitutions, pause, backup restore, late timer callbacks and Foundation isolation. The production Chromium test completed a round offline and verified the three countdown tones, zero tone, spoken next exercise, side-switch cue, history entry and unchanged calendar. The circuit also started successfully with a restored pre-circuit exercise catalog.
- `npm test` passed **34 unit tests**, including shared pacing, automatic work-to-rest transitions, delayed rep confirmation, standalone defaults, substitutions, overrides and legacy intervals, 8 × 2 and 12 × 3 enrollments, rescheduling across a daylight-saving boundary, mid-program weekday changes, duration estimates, progression with optional feedback, third-set volume, bar exercise placement and substitutions, shorter rests with legacy backups, clock changes, backup validation and duplicate handling.
- `npm run build` passed the TypeScript checks and produced a static release in `dist/`.
- Standalone browser regression checks cover saving edited and prefilled reps at rest expiry, preserving edits across a rest extension, correcting an empty field, manual confirmation without duplicates, and advancing to cooldown after the final rest.
- Workout and enrollment IDs use random UUIDs on both HTTPS and local-network HTTP. A Chromium regression test verified that the native UUID method was absent on a plain HTTP origin, created an enrollment and a standalone workout with distinct version-four UUIDs, and resumed the same workout after a reload.
- With 1.75 seconds of simulated output delay, browser checks verified the four tone onsets against the deadline, the displayed 3–2–1, and cancellation after extending rest. They covered both output timestamps and the latency fallback, plus pitch, durations, gain ramps and the spoken phrase for dips. The user reported improved timing on retest. Exact speaker timing on the phone has not been measured.
- Browser checks also verified first-run audio defaults, persistence of explicit opt-outs, sample playback requests and error messages, and a simulated audio interruption followed by successful resume. The cause of the reported silence on the physical iPhone has not been confirmed.
- `npm run test:browser` passed in Chromium with a 390 × 844 mobile viewport. It used the actual production service worker and IndexedDB under a repository subpath. Scenarios covered settings persistence, timed pacing without automatic completion, reload during work/rest, pause, remaining-set substitution, complete offline workout, audio API failures, scheduled workout and subsequent prescription, two independent enrollments, old calendar access, JSON and CSV, duplicate restore, rejected stale-tab writes, update during a workout, preserved open form inputs, real schema migration and retry after malformed definitions.
- Foundation tests compare the same prescription at 10, 30 and 60 preferred minutes. Actual duration depends on the sets, substitutions and rest.

## Decisions and limitations

Use `local-references/` in the repository root for design screenshots, images and feature notes. Git ignores the directory and its contents.

The configuration and acceptance criteria in the specification now use selectable enrollment dimensions. Twelve weeks at three days is a default. The workout library and prescriptions are local editable JSON. No runtime package, hosted media, account or external database is necessary. The frontend uses a single-column mobile training log with persistent navigation and large controls. The local journal uses atomic snapshot writes with stale-tab detection for one user's expected data volume.

During Arnold rest the user can edit the prefilled count or confirm early. Foundation and Arnold timed holds and Foundation rep counts require manual confirmation. Backup restoration is a full replacement after validation and confirmation. Changes to preferred training days in Settings are defaults for future enrollments. Use Plan to adjust an existing schedule. Training thresholds, estimates and persistence tradeoffs are documented in the architecture and training notes.

## Deployment history

The first Pages run stopped at Chromium installation. Playwright 1.59.1 rejected Ubuntu 26.04 on the hosted runner. The build job now selects Ubuntu 24.04, which has Chromium and dependency entries in the installed Playwright registry. Checkout and setup-node use releases targeting Node 24. The project still builds with Node 22. [Failed run](https://github.com/jtomfarrar/workout_app/actions/runs/46759589395)

The second hosted run installed Chromium and reached the stale-tab browser test. The test now opens the workout preview before opening the second tab and foregrounds each tab before interacting with it.

## Next steps

Publish the Foundation changes with the manual Pages workflow when ready. Check Add to Home Screen, offline cold start, spoken cues and wake lock on a physical phone. Time one Foundation session and one standalone session.
