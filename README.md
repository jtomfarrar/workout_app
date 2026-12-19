# Home Strength

A local-first strength-training PWA with a configurable Foundation program and two standalone workouts, the paced Arnold home workout and the classic 7-Minute Workout. No account or backend is required.

## Install Home Strength on your phone

**Yes, you can host Home Strength on GitHub Pages.** GitHub gives the app a web address you can open on your phone, even when your computer is off. Your workouts stay on your device. If someone has already published the app for you, skip to **Add the app to your home screen**.

### Publish the app on GitHub Pages

1. **Send your saved changes to GitHub.** On your computer, open a terminal in the `workout_app` folder and run `git push origin main`. This sends your local commits, including the instructions GitHub uses to build the app. GitHub will create and upload the website files for you.
2. **Turn on Pages for this repository.** Sign in to GitHub and open [the repository’s Pages settings](https://github.com/jtomfarrar/workout_app/settings/pages). Under **Build and deployment**, set **Source** to **GitHub Actions**. You only need to do this once. GitHub Free includes Pages for public repositories. [GitHub Pages availability and settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
3. **Start the deployment.** If Pages settings shows suggested templates such as **Static HTML** or **Jekyll**, skip them. This repository already includes its own workflow. Open [Verify and deploy Home Strength](https://github.com/jtomfarrar/workout_app/actions/workflows/pages.yml).

   On that page, look above the list of runs for **Run workflow**. The list can be empty before the first deployment. Click **Run workflow** to open the menu, leave the branch set to **main**, then click **Run workflow** inside the menu to start. Sign in with an account that has write access if the control is missing. [GitHub’s illustrated instructions](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

   If you prefer WSL, the signed-in GitHub CLI can start the same deployment with one command.

   ```sh
   gh workflow run pages.yml --repo jtomfarrar/workout_app --ref main
   ```

4. **Open the published app.** Refresh the workflow page and open the newest run. Wait for both **build** and **deploy** to show green checks. Then open [Home Strength](https://jtomfarrar.github.io/workout_app/) on your phone.

### Add the app to your home screen

- **iPhone:** Open the published site in Safari. Tap **Share → Add to Home Screen**, turn on **Open as Web App** if shown, then tap **Add**. [Apple’s illustrated instructions](https://support.apple.com/guide/iphone/iphea86e5236/ios)
- **Android:** Open the published site in Chrome. Tap the **⋮** menu, choose **Add to home screen → Install** (or **Install app** if shown), and confirm. [Chrome’s installation instructions](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid)

Tap the **Home Strength** icon while online and wait for **Ready offline**. To check it, turn on airplane mode and reopen the app from the icon. If you logged workouts during local testing and want them on your phone, export a JSON backup from the local copy and restore it in the installed app’s **Settings**.

**To publish an update later**, push your new commits and repeat step 3. Open the installed app while online to pick up the update. A normal reload can keep using the cached version while a Home Strength tab or home-screen window is open. When the app tells you an update is ready, finish your workout, close all Home Strength tabs and windows, then reopen it.

## Develop and verify

Use Node.js 22 and npm. From the repository root run:

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run preview
```

The browser suite starts a temporary loopback server for the production build and uses disposable Chromium profiles. Run the build again after changing source or training definitions. The development server intentionally omits the production service worker. To try the interface on a phone on the same private network, run `npm run dev -- --host 0.0.0.0` and use the PC’s LAN address. Full offline and installation testing requires localhost or HTTPS trusted by the device.

## Train

New profiles start with **Countdown sounds** and **Spoken instructions** enabled. On your phone, open **Settings → Workout audio** and tap **Test beep** and **Test voice**. Select the sounds you want and tap **Save settings**. Existing profiles keep their saved choices. You can change the audio options during a workout.

Open **Library** and tap an exercise to see its form cues, illustration where available, and YouTube demonstration. During a set, **Pause for video** freezes the workout timer. Tap **Watch on YouTube**, then return to the workout and tap **Resume**. Illustrations work offline once the app displays **Ready offline**. Videos need an internet connection.

If Safari on iPhone is silent, try the samples with Silent Mode off and media volume up. Check whether audio is going to Bluetooth headphones. After a call or screen lock, return to the player and tap Resume if paused. In every workout, three short beeps count down the final three seconds, followed by a longer beep at zero.

1. Today opens immediately with a default training profile. In Settings, expand **Program workout** to change your schedule defaults or **Terminator Home Workout** to save sets and reps per set for each exercise. Blank fields use the experience preset. You can also change preferred days, units, available weights **per dumbbell**, and any exclusions. A blank capacity answer is fine. Until you confirm a controlled rep and select a pull-up bar, the app suggests a pulling alternative.
2. Choose **Foundation program** and enter weeks, weekly frequency, weekdays and start date. Check the first and last dates before enrolling. The calendar rotates A/B/C continuously. Moving a workout keeps its sequence position and pushes later workouts out when needed. Starting another enrollment keeps previous workouts and prescriptions in History.
3. From Today, choose **Start workout**, review the estimate, then **Begin workout**. Under **Standalone workouts**, choose **Terminator Home Workout** or **7-Minute Workout**. The Arnold preview shows the total reps planned for each exercise and the split across sets. Returning uses two sets per exercise. Beginner uses five fewer reps per set, with one set of five overhand pull-ups. Experienced selects Advanced and adds a third set at the Returning rep count. The Arnold preview flags workouts longer than your preferred time. Open an exercise’s adjustment controls to change sets, target, resistance or variation. Substitutions can change the movement pattern. When no suitable movement is available, the preview names the omission.
4. Rep sets have a 45-second timer in both workout modes. Rest starts automatically at zero, or tap **Finish set early**. During the standalone workout’s 15-second rest, edit the displayed reps if needed. At zero the app saves that count and starts the next set or cooldown. You can also tap **Confirm reps** earlier. Foundation waits for you to confirm. Foundation defaults to 30 seconds of rest. Use the rest controls to add or subtract 15 seconds. For timed holds, confirm the actual time held. The optional reserve rating means how many additional controlled reps you think you could have completed. Stop a painful exercise, and seek professional advice for persistent or unusual symptoms. Use a properly installed bar and load-rated secured supports. Choose the displayed alternative if a setup is unsuitable.
5. Reopen Today and choose **Resume workout** after an interruption. Timers use saved timestamps. When you choose **End workout early**, **Discard** deletes the current workout, **Back** returns to the player, and **OK** saves the recorded sets to History. Background audio, wake lock, and timer delivery depend on the browser and device.

Foundation A and the Arnold workout finish with **Pull-ups**, using an overhand grip (palms facing away). Foundation C finishes with **Pull-ups (underhand grip)**, with palms facing you. The app tracks each grip separately in History.

## Turn on Terminator progression

Open **Settings → Terminator Home Workout**, check **Automatic progression**, and save. The next preview shows each exercise’s set targets and why they were chosen. Your most recent comparable Terminator workout supplies the starting targets when available. Your first two qualifying workouts after enabling the setting can earn an increase.

Keep the player hands-free or edit **Reps done** during the 15-second rest. The app uses the displayed count when rest ends. Hit every target for an exercise twice in a row to add one rep to each set below its ceiling. A missed target, skipped prescribed set, pain flag, or reserve rating of 0–1 restarts the count for that exercise.

Use **Max reps per 45-second set** for movements where time limits your reps. Sit-ups start with a cap of 25. The automatic ceiling is 125% of starting reps rounded up, or your personal cap if lower. Once you reach the ceiling twice, the app adds a set with about 20% more total reps spread evenly. For example, **25 + 25 sit-ups becomes 20 + 20 + 20**. The added minute appears in the preview estimate. Five sets is the automatic limit.

Changing a cap applies to the next preview and restarts that exercise’s count. You can adjust one workout in the preview or add an extra set in the player. Progression uses the prescribed sets, and each substitute has its own history.

## How Foundation gets harder

Start with two sets per exercise. For example, if you complete both sets of eight goblet squats and report at least two reps in reserve on the final set, the next target is two sets of nine. If you leave reserve blank, completing the same prescription twice also earns the extra rep. Timed holds increase by five seconds. At the upper target, two comfortable performances can earn a heavier available dumbbell. If there is no suitable heavier weight, completing the two top-range sets twice can earn a third set.

The default 30 minutes is a preference. The preview estimates the whole workout, including any extra sets, and lets you adjust it to the time you have. Standalone workouts have separate prescriptions.

## Start the 7-Minute Workout

Open **Today → Preview 7-Minute Workout**. Choose one, two or three rounds. Open **Exercises and substitutions** to read movement instructions or choose alternatives. A 4-minute warm-up and a 1-minute cooldown can each be added to the displayed time.

Tap **Start circuit**. A 10-second rest gives you time to get into position for the first exercise, after the warm-up if selected. Each exercise lasts 30 seconds. During each 10-second rest, the player names the next exercise. Listen for three countdown beeps and a longer tone at zero. During the side plank, switch sides at the halfway cue. The last side plank ends the circuit immediately. One round takes **8:00**, two take **16:00**, and three take **24:00**, including the 10 seconds between rounds.

History records the completed intervals and time. Foundation scheduling and resistance recommendations use their own records. The circuit sequence comes from [Klika and Jordan (2013)](https://doi.org/10.1249/FIT.0b013e31828cb1e8).

## Back up your workouts

Use Settings → **Download JSON backup** for a portable copy of settings, definitions, all enrollments, current session, and history. Restore validates the file and asks before replacing local data. Restoring the same file twice leaves one copy of each record. CSV is a set-level analysis export. Personal records remain on this browser origin. Storage cleanup or changing devices can remove access to them. Transfer a JSON backup to move devices. Keep backups outside the source repository.

See [architecture and data formats](docs/architecture.md), [training rationale](docs/training.md), and [implementation and validation status](PROGRESS.md).
