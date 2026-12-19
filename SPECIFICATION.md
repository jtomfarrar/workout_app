# Project Specification: Personal Progressive Strength Training Web App

## 1. Project objective

Develop a lightweight, mobile-first, offline-capable web application for structured, guided, progressive strength training at home.

The application should reproduce the most useful aspects of the discontinued Adidas Training app (formerly Runtastic Results), without attempting to reproduce its entire commercial platform.

The primary objective is to provide a sustainable, long-term exercise program that requires minimal planning or decision-making by the user.

The application should answer four questions:

1. What workout should I do today?
2. How should I perform each exercise?
3. How much resistance, how many repetitions, and how many sets should I perform?
4. How should my workouts change as my strength improves?

The application should be fully functional without a subscription, user account, external database, or ongoing dependence on a commercial service.

---

## 2. User requirements

The application is initially intended for a single adult user exercising at home.

### Available equipment

- Dumbbells of various weights.
- Pull-up bar.
- Bodyweight resistance.
- Floor space.
- Step platform.

Do not assume access to a weight bench, barbell, squat rack, resistance bands, or exercise machines.

### Training preferences

- A flexible preference of about 30 minutes per Foundation workout, including warm-up and rest.
- Three workouts per week initially, with configurable training frequency.
- Primary emphasis on strength rather than cardiovascular conditioning.
- Comprehensive full-body training.
- Structured, scheduled workouts.
- Guided workout execution.
- Progressive increases in resistance, repetitions, or exercise difficulty.
- Both timed exercises and conventional sets and repetitions are acceptable.
- Minimal interaction with the phone during a workout.
- Ability to exercise without an internet connection.
- No recurring subscription cost.

The application should support continued training beyond the initial 12-week program.

---

## 3. Architectural principles

Implement the application as a Progressive Web App (PWA) using standard web technologies.

### Recommended technology stack

| Component | Technology |
|---|---|
| Frontend | HTML5, CSS, TypeScript or JavaScript |
| Development environment | Vite |
| Application framework | Vanilla TypeScript preferred |
| Exercise definitions | JSON |
| Training program definitions | JSON |
| Persistent storage | IndexedDB |
| Offline functionality | Service worker and Cache Storage API |
| Installation | Web App Manifest |
| Voice instructions | Web Speech API |
| Audible cues | Web Audio API or bundled audio files |
| Screen wake lock | Screen Wake Lock API |
| Unit testing | Vitest |
| Browser testing | Playwright |
| Version control | Git |
| Production hosting | GitHub Pages or equivalent static HTTPS hosting |

Use a frontend framework only if there is a compelling implementation advantage.

### Architectural constraints

- No backend server required.
- No external database.
- No authentication service.
- No paid APIs.
- No external AI services required at runtime.
- No advertisements or analytics.
- No dependencies on externally hosted fonts, scripts, or exercise media for essential functionality.
- All training calculations performed locally.
- All personal workout records stored locally on the user's device.
- Production deployment consists of static files.
- Minimize the number and complexity of third-party dependencies.

### Separation of concerns

Maintain separate modules for:

1. User interface.
2. Exercise library.
3. Training program definitions.
4. Workout scheduling.
5. Workout execution and timing.
6. Progression algorithms.
7. Data persistence.
8. Import and export.
9. Audio and spoken instructions.

Exercise definitions and training programs must be editable independently of the application source code.

---

## 4. Proposed repository structure

```text
strength-training/
    README.md
    LICENSE
    package.json
    vite.config.ts
    index.html

    public/
        manifest.webmanifest
        icons/
        audio/
        exercises/
        data/
            exercises.json
            programs/
                foundation-12-week.json

    src/
        main.ts
        styles/
        components/
        views/
            dashboard.ts
            calendar.ts
            workout.ts
            exercises.ts
            history.ts
            settings.ts

        core/
            scheduler.ts
            workout-engine.ts
            progression.ts
            duration-estimator.ts
            substitutions.ts

        data/
            database.ts
            schemas.ts
            migrations.ts
            import-export.ts

        services/
            audio.ts
            speech.ts
            wake-lock.ts

        pwa/
            service-worker.ts

    tests/
        unit/
        integration/
        browser/

    docs/
        architecture.md
        training-methodology.md
        data-format.md
        deployment.md
        user-guide.md
```

This structure is illustrative. The development agent may modify it where justified.

---

## 5. Functional requirements

### 5.1 Initial setup

On first launch, save the default training profile and open Today. Settings provides separate expandable Program workout and Terminator Home Workout sections. The latter saves starting sets and reps, an automatic progression switch, and optional per-exercise rep caps.

Collect:

- Preferred training days.
- Desired workout duration.
- Current strength-training experience.
- Available dumbbell weights.
- Preferred units: pounds or kilograms.
- Approximate current pull-up capacity.
- Approximate current push-up capacity.
- Exercises the user wishes to avoid.
- Whether spoken instructions are desired.
- Whether audible countdown cues are desired.
- Training program start date.

Fitness assessment should be optional and should not require maximal-effort testing.

The user should be able to modify these settings subsequently.

Default configuration:

- Monday, Wednesday, Friday.
- A preferred workout length of 30 minutes.
- Full-body strength training.
- 12-week program.
- Conservative initial training intensity.
- Dumbbells, pull-up bar, and bodyweight exercises.

### 5.2 Home screen

The home screen should immediately display:

- Current training program.
- Current week within the program.
- Number of completed workouts.
- Weekly training schedule.
- Next scheduled workout.
- Estimated workout duration.
- Exercise summary.
- Prominent Start Workout button.

The application should require no more than two interactions to begin the next scheduled workout.

### 5.3 Training calendar

Provide weekly and monthly views.

Each workout should have a status:

- Scheduled.
- Completed.
- Partially completed.
- Missed.
- Rescheduled.
- Rest day.

Allow the user to move workouts to different dates without losing program progression.

Missed workouts should not automatically be counted as completed. Do not prescribe multiple workouts on the same day to compensate for missed sessions.

Preserve the logical workout sequence when rescheduling, and avoid scheduling demanding full-body workouts on consecutive days unless the user explicitly chooses to do so.

### 5.4 Guided workout player

The workout player is the central component of the application.

For each exercise, display:

- Exercise name.
- Illustration or animation, if available.
- Concise execution instructions.
- Recommended resistance.
- Target repetitions or duration.
- Current set.
- Total sets.
- Rest interval.
- Next exercise.
- Overall workout progress.
- Elapsed workout time.

Provide large, easily accessible controls:

- Complete set.
- Pause.
- Resume.
- Skip.
- Substitute exercise.
- Extend rest.
- Reduce rest.
- Previous step.
- End workout.

In Foundation and the standalone Arnold workout, use a 45-second default set timer. Allow longer timed holds when the two sides together require more time. Default rest is 30 seconds in Foundation and 15 seconds in Arnold. For rep sets, start rest automatically when the timer expires or when the user finishes early. Ask for actual reps during rest. In standalone workouts, automatically submit the displayed count and set feedback when rest expires unless already confirmed. Foundation requires manual rep confirmation. Manual confirmation during rest preserves its deadline.

For timed exercises and rest intervals, automatic advancement may be enabled.

### 5.5 Audible guidance

Support optional spoken instructions, for example:

- "Next exercise: goblet squat."
- "Perform ten repetitions."
- "Dips, set 1. 10 reps."
- "Rest for thirty seconds."
- "Ten seconds remaining."
- "Workout complete."

With countdown sounds enabled, every workout plays a 90 ms beep at 3, 2 and 1 seconds remaining and a 550 ms beep at zero. Use a 523.25 Hz tone with a brief fade in and out. These tones are independent of spoken instructions.

The application must remain fully functional if browser speech synthesis is unavailable or fails.

Where practical, use bundled audio for essential cues.

### 5.6 Workout recovery

Persist workout state after every completed set and major state transition.

If the browser closes, reloads, or is interrupted, allow the user to resume or terminate the workout without losing completed sets.

Do not rely on uninterrupted JavaScript timer callbacks.

Use timestamp-based timer calculations so that remaining time can be reconstructed after interruptions.

Account for browser restrictions on background execution, audio playback, and screen locking. Do not assume that spoken instructions or timers will execute reliably while a phone is locked.

Request a screen wake lock where supported and provide a graceful fallback.

---

## 6. Exercise library

Begin with approximately 30–40 well-established strength exercises.

Prioritize exercise quality and useful variations rather than an unnecessarily large exercise library.

### Initial exercise categories

| Movement category | Example exercises |
|---|---|
| Knee-dominant lower body | Goblet squat, dumbbell squat, reverse lunge, split squat |
| Hip-dominant lower body | Dumbbell Romanian deadlift, single-leg Romanian deadlift, glute bridge |
| Horizontal pushing | Push-up, dumbbell floor press, close-grip push-up |
| Vertical pushing | Standing dumbbell overhead press |
| Horizontal pulling | Bent-over dumbbell row, single-arm dumbbell row |
| Vertical pulling | Pull-ups (overhand by default), underhand pull-ups, controlled negative pull-up where appropriate |
| Shoulder accessories | Lateral raise, reverse fly |
| Arm accessories | Dumbbell curl, hammer curl, triceps extension |
| Core stability | Plank, side plank, dead bug, bird dog |
| Loaded core exercises | Suitcase hold, suitcase march |
| Warm-up | Arm circles, hip hinge, bodyweight squat, shoulder mobility |

Every exercise should have an entry describing its movement pattern, equipment requirements, difficulty, training prescription, and progression options.

### Example exercise definition

```json
{
  "id": "goblet_squat",
  "name": "Goblet Squat",
  "category": "strength",
  "movementPattern": "squat",
  "equipment": ["dumbbell"],
  "primaryMuscles": [
    "quadriceps",
    "glutes"
  ],
  "secondaryMuscles": ["core"],
  "difficulty": 2,
  "prescriptionType": "repetitions",
  "loadMode": "single_dumbbell",
  "defaultRepRange": [8, 12],
  "estimatedSecondsPerRep": 3,
  "defaultRestSeconds": 30,
  "unilateral": false,
  "instructions": [
    "Hold a dumbbell close to your chest.",
    "Lower into a controlled squat.",
    "Maintain a comfortable, stable posture.",
    "Return to the standing position."
  ],
  "regressions": ["bodyweight_squat"],
  "progressions": ["double_dumbbell_squat"],
  "substitutions": ["dumbbell_front_squat"],
  "media": null
}
```

Use stable exercise identifiers to preserve workout history when the library is updated.

Validate all exercise data against a defined schema.

Clearly distinguish resistance per dumbbell from total external resistance.

### Exercise illustrations and videos

For the initial version, concise written instructions are sufficient.

Subsequently add:

- Original exercise illustrations.
- Locally stored SVG animations.
- Short exercise demonstration videos.
- Properly licensed third-party exercise media.

Do not make the application dependent on streaming videos.

Do not copy copyrighted exercise videos, photographs, or written instructions without authorization.

---

## 7. Training program design

### 7.1 General philosophy

Design the program around progressive resistance training rather than high-intensity cardiovascular circuits.

The application should prioritize:

- Consistency.
- Appropriate resistance.
- Controlled movement.
- Progressive overload.
- Adequate recovery.
- Balanced movement patterns.
- Repeatable exercises that permit measurement of improvement.

Avoid excessive exercise variation. Repeating core movements makes strength progression easier to measure.

Do not require training to muscular failure.

Today groups the Foundation session under **Program workout** and the Terminator Home Workout and 7-Minute Workout under **Standalone workouts**. The Arnold workout finishes with regular pull-ups (palms facing away) and defaults to the selected experience level’s fixed set and rep targets. Automatic progression is available in Settings. Show the full estimated duration and allow manual adjustments when the plan exceeds the time budget. Display the planned total and the individual set targets.

The classic 7-Minute Workout is also available from Today with or without enrollment. Follow the 12-exercise Klika and Jordan circuit for one to three rounds. Each movement takes 30 seconds, with 10 seconds between consecutive movements, including round boundaries. Start with a 10-second rest after any warm-up and before the first exercise. One round takes 8:00. Omit the final rest. Offer substitutions, written demonstrations and independently optional warm-up and cooldown. Automatically advance intervals, announce the next movement during rest, sound the final three seconds, and cue the side change 15 seconds into the side plank. Log timed intervals in History and exclude these sessions from strength progression, fatigue calculations and calendar completion.

### 7.2 Initial 12-week program

At each enrollment choose the number of weeks, sessions per week, matching weekdays and start date. Default to 12 weeks at three sessions per week (36 workouts). Preview the resulting count and first and last workout dates. Rotate A/B/C across week boundaries. Preserve past enrollments. Short programs must not accelerate resistance increases. Standalone workouts do not advance the enrollment.

The program should include three recurring workout templates, designated A, B, and C.

Progression should occur through individualized changes in resistance, repetition targets, and occasionally training volume.

| Weeks | Phase | Training emphasis |
|---|---|---|
| 1–2 | Familiarization | Establish suitable resistance and technique |
| 3–4 | Foundation | Increase toward target repetition ranges |
| 5–7 | Development | Progressive resistance and training volume |
| 8 | Consolidation | Review progress; reduce volume if recovery is poor |
| 9–11 | Continued progression | Increase resistance or exercise difficulty where appropriate |
| 12 | Evaluation | Assess progress and establish the next training cycle |

These phases are proposed programming conventions, not mandatory physiological requirements. Progression should ultimately depend on actual performance.

### 7.3 Example workout templates

**Workout A**

- Goblet squat.
- Dumbbell floor press.
- Dumbbell Romanian deadlift.
- Plank.
- Pull-ups or a suitable pulling alternative.

**Workout B**

- Dumbbell reverse lunge.
- Single-arm dumbbell row.
- Standing dumbbell overhead press.
- Glute bridge.
- Side plank.

**Workout C**

- Dumbbell squat.
- Push-up or dumbbell floor press.
- Dumbbell Romanian deadlift.
- Suitcase hold.
- Pull-ups (underhand grip) or a suitable pulling alternative.

Keep bar work together as the first or last exercise in a session. The bundled workouts use the last position. Apply the placement rule when offering substitutions during the workout.

The development agent should review weekly movement balance and ensure that the program includes appropriate pushing, pulling, knee-dominant, hip-dominant, and trunk-stability exercises.

### 7.4 Workout duration

Use 30 minutes as the default scheduling preference. Start Foundation exercises at two sets. Let recorded performance determine increases in reps, resistance and sets. Show the estimated duration of the full prescription, including workouts that run longer or shorter than the preference.

Pair noncompeting exercises where practical. For example, alternate goblet squats and dumbbell floor presses to make productive use of recovery time.

Account explicitly for:

- Repetition duration.
- Number of sets.
- Unilateral exercises performed on both sides.
- Equipment adjustment.
- Exercise transitions.
- Rest intervals.
- Warm-up.
- Cooldown.

Do not simply label a workout as 30 minutes without calculating the expected duration.

When time is short, let the user reduce sets in the preview. Preserve the full prescription by default.

Users must be permitted to extend rest periods or finish a workout early.

### 7.5 Duration estimation algorithm

Calculate the estimated duration using:

```text
Total duration =
    warm-up duration
  + estimated exercise execution time
  + prescribed rest intervals
  + equipment adjustment time
  + transition time
  + cooldown duration
```

After sufficient workout history has accumulated, optionally refine duration estimates using observed completion times.

Do not interpret faster exercise completion as evidence of improved strength.

---

## 8. Progressive overload algorithm

This is a central requirement, not an optional enhancement.

Implement transparent, deterministic progression rules rather than an opaque AI-generated workout system.

### 8.1 Performance logging

For each set, record:

- Exercise identifier.
- Prescribed repetitions.
- Actual repetitions.
- Resistance used.
- Prescribed duration, if applicable.
- Actual duration, if applicable.
- Completion status.
- Optional perceived difficulty.
- Optional repetitions in reserve.
- Optional discomfort or pain flag.

To reduce user interaction, request a difficulty assessment primarily after the final set of an exercise.

### 8.2 Repetitions in reserve

Use repetitions in reserve (RIR) as an optional indicator of training intensity.

| RIR | Interpretation |
|---|---|
| 4 or more | Relatively easy |
| 3 | Approximately three additional repetitions possible |
| 2 | Challenging but controlled |
| 1 | Near the user's current limit |
| 0 | No additional repetitions possible |

Most working sets should generally finish with some reserve capacity.

Use approximately 2–3 RIR as an initial default, with more conservative targets during familiarization.

The application must account for the uncertainty of subjective RIR estimates, particularly for inexperienced users.

### 8.3 Double progression

For dumbbell exercises, use double progression as the default method.

Example: three sets within a target range of 8–12 repetitions.

At a given resistance:

1. Begin with a manageable repetition target.
2. Increase repetitions gradually as performance permits.
3. Once the user completes all sets at the upper end of the range with suitable reserve capacity, consider increasing resistance.
4. Prefer confirmation over two successful exposures before increasing resistance.
5. Increase to the smallest suitable available dumbbell increment.
6. Return toward the lower end of the repetition range.
7. Repeat the process.

Example progression:

| Session | Weight | Set 1 | Set 2 | Set 3 |
|---|---:|---:|---:|---:|
| 1 | 20 lb | 8 | 8 | 8 |
| 2 | 20 lb | 9 | 8 | 8 |
| 3 | 20 lb | 10 | 9 | 9 |
| 4 | 20 lb | 11 | 10 | 10 |
| 5 | 20 lb | 12 | 12 | 12 |
| 6 | 20 lb | 12 | 12 | 12 |
| 7 | 22 lb | 8 | 8 | 8 |

This table illustrates a possible progression, not an expected rate of improvement.

Never prescribe weights that the user does not possess.

If the next available weight represents an excessively large increase, maintain the current resistance or use another suitable progression method.

### 8.4 Progression decision rules

The initial implementation should follow these general rules:

| Observed performance | Recommended action |
|---|---|
| All sets completed comfortably below upper repetition limit | Consider a small repetition increase |
| Same targets and load met in two recent program workouts with optional ratings left blank | Add one rep or five seconds per set, up to the exercise maximum |
| Upper limit achieved twice with at least two reps in reserve on each final set | Try the next available dumbbell increment up to 25% and return to the lower target |
| Both sets at their prescribed upper limit completed twice without a suitable heavier weight | Spread a higher total rep count or hold time across three sets |
| Targets achieved with substantial difficulty | Maintain prescription |
| One session below target | Maintain or modestly reduce repetition target |
| Repeated inability to achieve minimum repetitions | Reduce resistance or difficulty |
| Pain or unusual discomfort reported | Stop progression for the exercise and prompt review |
| Extended interruption in training | Recommend a conservative return to previous training levels |

Use scheduled Foundation history across enrollments for these decisions. Arnold and circuit completions stay in History and do not advance Foundation prescriptions. Users can adjust recommendations in the preview.

Do not increase resistance solely because a new calendar week has begun.

#### Optional Terminator progression

Use the latest comparable standalone Arnold performance to seed each rep exercise at its recorded resistance, using its completed set count and the lowest achieved reps bounded by the prescription. Fall back to the saved targets or experience preset. Count successes only after enabling automatic progression. Two consecutive workouts meeting every prescribed set add one rep per set up to the ceiling. An edited shortfall, skipped or unfinished prescribed set, discomfort or reserve below two resets the count for that exercise. Hands-free timer submissions count as logged. Preview overrides and extra sets do not earn additional increases.

Set the ceiling to 125% of starting reps rounded up, limited by the optional personal cap for the performed exercise. Sit-ups default to a cap of 25. At the ceiling, two successes earn one additional set up to five sets. Round 120% of the previous total to the nearest whole rep, adding at least one, and distribute evenly with any extra reps in the earlier sets. Keep the existing set and rest timers and show the new split, total, estimate and reason in the preview. Cap edits reset the affected count. Save progression locally alongside session completion and include it in full backups.

### 8.5 Bodyweight exercise progression

For bodyweight exercises, progression may involve:

- Increasing repetitions.
- Increasing hold duration.
- Increasing controlled range of motion where appropriate.
- Selecting a more challenging variation.
- Reducing assistance.
- Adding resistance where appropriate and safe.

For pull-ups, account for substantial differences in initial user capability.

If the user cannot perform a pull-up, do not repeatedly prescribe unsuccessful sets. Use an appropriate alternative pulling exercise until the user can perform a suitable progression.

### 8.6 Fatigue and reduced-volume weeks

Include a simple mechanism to identify potential accumulated fatigue.

Possible indicators:

- Repeated decreases in performance.
- Multiple exercises rated unusually difficult.
- Frequent inability to complete prescribed sets.
- User-reported poor recovery.

When several indicators occur, suggest a temporary reduction in training volume or resistance.

Do not claim that the application can diagnose overtraining or medical conditions.

### 8.7 Progression transparency

For each recommended progression, display a brief explanation.

Examples:

- "Increase to 22 lb: you completed all three sets of 12 repetitions in your last two workouts."
- "Maintain your current weight: you completed the prescribed repetitions with little reserve."
- "Reduce the next repetition target: the previous two sessions were below the prescribed range."

Maintain an auditable record of progression decisions.

---

## 9. Workout execution engine

Represent workouts as sequences of explicit states.

Suggested state machine:

```text
Idle
  -> Workout preview
  -> Warm-up
  -> Exercise introduction
  -> Working set
  -> Record performance
  -> Rest or transition
  -> Next working set
  -> Cooldown
  -> Workout summary
  -> Completed
```

Support interruption states:

- Paused.
- Exercise substituted.
- Set skipped.
- Workout suspended.
- Workout terminated.

The workout engine should be separate from the interface.

### Implementation requirements

- Generate a unique identifier for each workout session.
- Save state transactionally.
- Prevent duplicate set records.
- Prevent duplicate workout completion records.
- Reconstruct timer state following reload.
- Support both timed and repetition-based exercises.
- Support unilateral exercises.
- Support paired exercises and supersets.
- Retain completed work when an exercise is substituted.
- Recalculate remaining workout duration when necessary.

---

## 10. Exercise substitutions

The user should be able to substitute an exercise before or during a workout.

Substitution recommendations should consider:

- Movement pattern.
- Equipment requirements.
- Difficulty.
- Intended training effect.
- Available time.
- User exercise exclusions.

For example:

| Original exercise | Potential substitution |
|---|---|
| Pull-up | Dumbbell row |
| Goblet squat | Dumbbell squat |
| Dumbbell floor press | Push-up |
| Reverse lunge | Split squat |
| Plank | Dead bug |

Some substitutions, such as replacing vertical pulling with horizontal pulling, are approximate rather than biomechanically equivalent. Identify this distinction where relevant.

Track progression separately for each exercise variation.

Do not automatically transfer resistance values between different exercises.

---

## 11. User interface

Design primarily for a phone in portrait orientation.

The interface should be visually clean, with large controls, high contrast, and minimal distractions.

### Main navigation

Provide five primary sections:

1. Today.
2. Training plan.
3. Exercise library.
4. History.
5. Settings.

### Workout screen requirements

During exercise execution:

- Display the current exercise prominently.
- Make resistance and repetition targets easy to read from a distance.
- Display a large countdown during timed intervals.
- Clearly distinguish work and rest states.
- Show the next exercise.
- Make completion and pause controls accessible with one hand.
- Avoid unnecessary animations.

Support both light and dark modes.

Do not require the user to navigate complex menus during a workout.

Provide accessible labels for controls and support standard mobile accessibility settings.

---

## 12. Data storage

Use IndexedDB for structured persistent storage.

Suggested object stores:

| Store | Contents |
|---|---|
| `settings` | User preferences and available equipment |
| `programs` | Installed program definitions and versions |
| `enrollments` | Active and completed training programs |
| `schedule` | Scheduled and rescheduled workouts |
| `workouts` | Individual workout sessions |
| `sets` | Individual exercise performance records |
| `progression` | Recommendations and decision history |
| `exercisePreferences` | Substitutions and exclusions |
| `activeSession` | Recoverable workout state |

Maintain explicit database schema versions and migration functions.

Store timestamps consistently and handle scheduled calendar dates using the user's local calendar.

The application must not lose workout history during normal software updates.

Request persistent browser storage where supported, but do not assume it will be granted. Browser-managed storage can still be lost through user actions or platform behavior.

---

## 13. History and analysis

Provide basic analytical capabilities.

### Workout history

For each session, display:

- Date.
- Training program and week.
- Workout duration.
- Completed exercises.
- Sets and repetitions.
- Resistance.
- Skipped exercises.
- User notes.

### Exercise-specific history

Display changes over time in:

- Resistance used.
- Repetitions completed.
- Completed sets.
- Reported difficulty.
- Hold duration.
- Training volume, where applicable.

For dumbbell exercises, define how training volume is calculated and ensure that single-dumbbell and double-dumbbell exercises are treated consistently.

Do not directly compare training volume across dissimilar exercises.

Optional estimated one-repetition maximum calculations should be clearly identified as estimates.

### Program-level statistics

Display:

- Completed versus scheduled workouts.
- Weekly training frequency.
- Training time.
- Exercise-specific improvements.
- Adherence over time.

Avoid misleading metrics such as a single composite strength score unless its methodology is well justified.

---

## 14. Data export and import

Complete data ownership is an important requirement.

### Full backup

Provide export and restoration of the entire application database using a versioned JSON format.

Include:

- User settings.
- Installed programs.
- Training schedule.
- Workout history.
- Exercise records.
- Progression decisions.
- Customizations.

Validate imported data before committing changes.

Warn the user before overwriting existing records.

Prevent duplicate records when importing or merging backups.

### CSV export

Provide a flat, set-level CSV export suitable for analysis in Python, MATLAB, R, or Excel.

Example columns:

```text
date
workout_id
program_id
program_week
exercise_id
exercise_name
set_number
target_repetitions
actual_repetitions
weight
weight_unit
load_mode
target_duration_seconds
actual_duration_seconds
rir
completion_status
notes
```

Provide periodic backup reminders that can be disabled.

No export should require an external service.

---

## 15. Offline functionality and PWA installation

Implement the application as a genuine offline-capable PWA.

The service worker should cache:

- Application HTML.
- JavaScript bundles.
- CSS.
- Application icons.
- Exercise definitions.
- Training program definitions.
- Essential audio.
- Included exercise illustrations.

After initial loading and successful caching, all core features should function offline.

Display an explicit indication when the application is ready for offline use.

### Installation

Support installation on:

- iPhone through Safari's Add to Home Screen workflow.
- Android through supported browser installation workflows.
- Desktop browsers where supported.

Include application icons and an appropriate web app manifest.

### Updates

Use versioned caches.

When a new application version becomes available:

- Notify the user.
- Avoid interrupting an active workout.
- Activate the update at an appropriate time.
- Preserve the IndexedDB database.
- Run any necessary data migrations.

Test offline operation explicitly rather than assuming that service-worker registration guarantees it.

---

## 16. Deployment

### Preferred production deployment

Deploy as a static HTTPS website using GitHub Pages or an equivalent hosting service.

This should require no backend and can generally be accomplished without hosting fees.

The hosted site contains only application code and exercise-program data. Personal workout history remains in the user's browser storage.

Deployment workflow:

```bash
npm install
npm run test
npm run build
npm run preview
```

Configure automated deployment from the repository after tests pass.

Ensure that asset paths and service-worker scope work correctly when hosted under a repository subdirectory.

### Local development and PC hosting

Provide instructions for running a local development server:

```bash
npm run dev -- --host 0.0.0.0
```

The application can then be accessed from a phone connected to the same local network, using the PC's local IP address and server port.

For example:

```text
http://192.168.1.100:5173
```

An ordinary HTTP connection to a PC over the local network should be considered suitable for testing the interface, not necessarily for full PWA installation and offline support.

For full local PWA functionality, configure HTTPS with a certificate trusted by the phone.

The development server should not be exposed directly to the public internet.

### Data synchronization

Cross-device synchronization is outside the initial project scope.

The PC and phone will have independent browser databases. Use JSON export and import to transfer workout history between devices.

---

## 17. Investigation of original Adidas Training content

An optional research component is to investigate whether original Adidas Training workout definitions can be recovered.

### Relevant project

Oubaste, an independent attempt to rebuild Adidas Training:

- https://git.mohamad.dev/mo/oubaste
- https://git.mohamad.dev/mo/oubaste/src/branch/main/CLAUDE.md

Previous investigation suggests that the project contains a recovered exercise library and infrastructure for guided workouts and 12-week training programs.

However, recovery of the original Adidas workout sequences and progression algorithms has not been established.

### Investigation tasks

1. Inspect the repository and current development status.
2. Determine the applicable software license.
3. Determine the provenance and licensing of the exercise data.
4. Inspect the database initialization and seed scripts.
5. Identify any complete workout definitions.
6. Determine whether they are original Adidas workouts or newly constructed programs.
7. Assess whether compatible, lawfully reusable data could be converted to the proposed JSON schemas.
8. Document findings and uncertainties.

Do not incorporate recovered proprietary content merely because it is accessible online.

The initial application must not depend on successful recovery of Adidas content.

Original strength-training programs should provide a complete fallback.

---

## 18. Training safety and scientific basis

The application is a general fitness tool, not a medical device or rehabilitation system.

Design training recommendations for healthy adults undertaking general strength training.

Use conservative initial loading and allow substantial user control.

Include appropriate instructions concerning:

- Controlled exercise technique.
- Proper installation and use of the pull-up bar.
- Gradual progression.
- Adequate rest.
- Stopping exercises that cause pain.
- Avoiding unsupported maximal-effort testing.
- Seeking appropriate professional evaluation when symptoms warrant it.

Consult established resistance-training literature when developing the exercise program.

Suggested references:

- American College of Sports Medicine (2026). *Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults: An Overview of Reviews.* https://pubmed.ncbi.nlm.nih.gov/41843416/
- American Heart Association. *Resistance Exercise Training in Individuals With and Without Cardiovascular Disease: 2023 Update.* https://pmc.ncbi.nlm.nih.gov/articles/PMC11209834/

Document the rationale for the selected repetition ranges, rest intervals, training volume, and progression rules.

Distinguish between evidence-supported general principles and specific application-design heuristics.

Technical reference for secure browser contexts:

- https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts

---

## 19. Development milestones

### Milestone 1: Application foundation

Deliver:

- Repository structure.
- Development environment.
- Responsive interface.
- Navigation.
- Exercise library and schema.
- User settings.
- IndexedDB persistence.

### Milestone 2: Guided workout engine

Deliver:

- Exercise sequence execution.
- Sets and repetition logging.
- Rest timers.
- Timed exercises.
- Pause and resume.
- Audible cues.
- Workout recovery after interruption.
- Workout completion summary.

At this stage, the user should be able to perform a complete guided workout.

### Milestone 3: Structured training program

Deliver:

- Configurable Foundation program with a 12-week default.
- All scheduled instances for the selected enrollment.
- Training calendar.
- Workout templates.
- Duration estimates.
- Workout rescheduling.
- Exercise substitutions.

### Milestone 4: Progressive training

Deliver:

- Equipment-specific resistance recommendations.
- Double-progression algorithm.
- Bodyweight exercise progression.
- Difficulty feedback.
- Training interruption handling.
- Fatigue-related adjustments.
- Progression explanations.
- User overrides.

### Milestone 5: Offline operation

Deliver:

- Web app manifest.
- Service worker.
- Offline caching.
- Installation support.
- Update handling.
- Screen wake lock where available.

### Milestone 6: History, export, and deployment

Deliver:

- Workout history.
- Exercise-level progress charts.
- JSON backup and restoration.
- CSV export.
- Production build.
- HTTPS deployment configuration.
- Documentation.

### Milestone 7: Validation and refinement

Deliver:

- Automated test results.
- Mobile browser test results.
- Documented limitations.
- Corrections to identified defects.
- Verified workout duration estimates.
- Review of training program balance and progression.

### Subsequent optional development

Only after the core application works reliably, consider:

- Additional training programs.
- Exercise animations.
- Advanced scheduling.
- Adjustable 20-, 30-, and 45-minute sessions.
- Additional exercise equipment.
- Custom workout editor.
- Optional cloud synchronization.
- Import of lawfully reusable third-party training programs.

---

## 20. Acceptance criteria

The project is not complete until the following requirements have been satisfied.

### General functionality

- [ ] Application launches on a modern phone browser.
- [ ] User can configure available equipment and training days.
- [ ] User can choose program length, sessions per week, weekdays and start date at enrollment.
- [ ] Next scheduled workout is automatically identified.
- [ ] Every workout in the chosen enrollment is accessible.
- [ ] No exercise requires unavailable equipment without an appropriate substitution.

### Workout execution

- [ ] User can complete a guided workout from beginning to end.
- [ ] Repetition-based and timed exercises function correctly.
- [ ] Rest timers function correctly.
- [ ] Pausing and resuming preserve the correct timer state.
- [ ] Exercises can be skipped or substituted.
- [ ] Completed sets survive application reload.
- [ ] Interrupted workouts can be resumed.
- [ ] Duplicate records are not generated.
- [ ] Audio failures do not prevent workout completion.

### Progression

- [ ] Successfully completed workouts influence subsequent prescriptions.
- [ ] Resistance recommendations respect available dumbbell weights.
- [ ] Progression does not occur automatically after poor performance.
- [ ] Missing performance data does not cause unjustified progression.
- [ ] Bodyweight exercises support appropriate progression.
- [ ] User can override recommendations.
- [ ] Progression decisions have understandable explanations.

### Workout duration

- [ ] Foundation defaults to a 30-minute preference and 30-second rests.
- [ ] Duration calculations include warm-up, rest, and transitions.
- [ ] Unilateral exercise duration is calculated correctly.
- [ ] Changing preferred minutes preserves the prescribed sets and rest. The preview shows the full calculated estimate.
- [ ] User-controlled rest extensions are respected.

### Offline operation

- [ ] Application can be installed on supported mobile devices.
- [ ] Application launches after network connectivity is disabled.
- [ ] Training programs remain accessible offline.
- [ ] Workouts can be completed offline.
- [ ] Workout records persist offline.
- [ ] Application updates do not erase history.

### Data management

- [ ] Complete database can be exported to JSON.
- [ ] Exported database can be restored.
- [ ] Invalid imports are rejected safely.
- [ ] Duplicate imports are handled.
- [ ] Set-level CSV export functions correctly.
- [ ] No personal workout information is transmitted externally.

### Software quality

- [ ] Source code is documented.
- [ ] Core algorithms have automated tests.
- [ ] Production build completes successfully.
- [ ] Mobile layout is tested.
- [ ] Installation and deployment instructions are complete.
- [ ] Known browser limitations are documented.
- [ ] Features tested only through browser emulation are distinguished from features tested on actual mobile devices.

---

## 21. Specific automated test cases

At minimum, implement tests for:

1. Scheduling 8 weeks at 2 sessions and 12 weeks at 3 sessions, including a second enrollment with independent settings and preserved history.
2. Rescheduling a missed workout without losing its sequence position.
3. Changing training days midway through a program.
4. Successful completion of an entire workout.
5. Application reload during a working set.
6. Application reload during a timed rest interval.
7. Pausing and resuming timers.
8. Device time and local-date changes.
9. Exercise substitution after partial completion.
10. Resistance increases following sufficient successful performance.
11. No resistance increase following incomplete sets.
12. No recommendation of unavailable dumbbell weights.
13. Conservative progression after a long training interruption.
14. Correct duration estimation for unilateral exercises.
15. Export and restoration of a populated database.
16. Database migration following an application update.
17. Duplicate import handling.
18. Offline application loading after initial installation.
19. Workout completion while offline.
20. Recovery from missing or malformed exercise definitions.

Use simulated clocks for timer and scheduling tests.

---

## 22. Required project deliverables

The development agent should deliver:

1. A functioning application, not merely a visual prototype.
2. A complete Git repository or equivalent source-code archive.
3. A production-ready static website build.
4. A complete, usable strength-training program with configurable enrollment length and frequency.
5. A documented exercise library.
6. A transparent and tested progression algorithm.
7. Automated test suites.
8. Local development instructions.
9. Production deployment instructions.
10. Mobile installation instructions.
11. Data export and restoration documentation.
12. A concise user guide.
13. A description of known limitations.
14. A list of third-party dependencies and applicable licenses.
15. A development summary describing architectural decisions and any deviations from this specification.

Where deployment access is available, provide a functioning HTTPS-hosted version.

Otherwise, provide a tested static build and reproducible deployment instructions. Do not claim that deployment or physical-device testing has occurred unless it has actually been performed.

---

## 23. Instructions to the implementing agent

Proceed with implementation rather than stopping after generating design documentation or interface mockups.

Use the following priorities, in order:

1. Reliable guided workouts.
2. Scientifically reasonable training prescriptions.
3. Structured scheduling.
4. Progressive overload.
5. Accurate workout duration.
6. Reliable local data storage.
7. Offline operation.
8. Ease of use.
9. Visual polish.
10. Additional functionality.

Make reasonable implementation decisions without requesting clarification on minor details. Document those decisions.

Prefer straightforward, maintainable solutions over unnecessary architectural complexity.

Do not introduce paid services, external accounts, or runtime dependencies on AI-generated content.

If access to the Oubaste repository is unsuccessful, continue with independently developed exercise and training definitions.

Before declaring the project complete, run automated tests, build the production application, and verify the complete workflow from initial configuration through workout completion and subsequent progression recommendations.

The finished application should feel like a personal strength-training coach with a structured calendar, rather than a workout logging spreadsheet or a collection of unrelated exercise videos.
