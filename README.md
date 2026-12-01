# Home Strength

A local-first strength-training PWA with a configurable Foundation program and a standalone, paced bodyweight workout. No account or backend is required.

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

1. Save a training profile, including preferred days, units, available weights **per dumbbell**, and any exclusions. A blank capacity answer is fine. For pull-ups the app defaults to an alternative until you confirm a controlled rep.
2. Choose **Foundation program** and enter weeks, weekly frequency, weekdays and start date. Check the first and last dates before enrolling. The calendar rotates A/B/C continuously. Moving a workout keeps its sequence position and pushes later workouts out when needed. Starting another enrollment keeps previous workouts and prescriptions in History.
3. From Today, choose **Start workout**, review the estimate, then **Begin workout**. Or select the standalone Arnold home workout. Open an exercise’s adjustment controls to change sets, target, resistance or variation. Substitutions can change the movement pattern. When no suitable movement is available, the preview names the omission.
4. Rep sets have a 45-second timer in both workout modes. Rest starts automatically at zero, or tap **Finish set early**. During the standalone workout’s 15-second rest, edit the displayed reps if needed. At zero the app saves that count and starts the next set or cooldown. You can also tap **Confirm reps** earlier. Foundation waits for you to confirm. Foundation uses the exercise’s prescribed rest. For timed holds, confirm the actual time held. The optional reserve rating means how many additional controlled reps you think you could have completed. Stop a painful exercise, and seek professional advice for persistent or unusual symptoms. Use a properly installed bar and load-rated secured supports. Choose the displayed alternative if a setup is unsuitable.
5. Reopen Today and choose **Resume workout** after an interruption. Timers use saved timestamps. Completed sets and early finishes remain in History. Background audio, wake lock, and timer delivery depend on the browser and device.

## Installation, backup and updates

Serve the **contents of dist/** from a static HTTPS host. Paths and service-worker scope support a repository subdirectory. For GitHub Pages, select GitHub Actions as the Pages source and manually run the deployment workflow. It tests and builds the current checkout before publishing.

On iPhone, open the site in Safari and choose Share → Add to Home Screen. On Android or desktop use the browser’s install action where available. Open the installed app online once and wait for **Ready offline** before disconnecting. When an update is ready, finish the workout, close all app tabs and reopen.

Use Settings → **Download JSON backup** for a portable copy of settings, definitions, all enrollments, current session, and history. Restore validates the file and asks before replacing local data. Restoring the same file twice leaves one copy of each record. CSV is a set-level analysis export. Personal records remain on this browser origin. Storage cleanup or changing devices can remove access to them. Transfer a JSON backup to move devices. Keep backups outside the source repository.

See [architecture and data formats](docs/architecture.md), [training rationale](docs/training.md), and [implementation and validation status](PROGRESS.md).
