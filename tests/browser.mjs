import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { chromium } from "playwright";

// Exercise the actual production site under a repository subdirectory.
const scope = "/training/",
  mime = {
    ".js": "text/javascript",
    ".json": "application/json",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json",
    ".html": "text/html",
    ".png": "image/png",
  };
let update = false,
  malformed = false;
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!path.startsWith(scope)) throw Error();
    const name = path.slice(scope.length) || "index.html";
    let content = await readFile("dist/" + name);
    if (update && name === "sw.js")
      content = Buffer.from(
        content
          .toString()
          .replace(
            "const cacheName=prefix+'",
            "const cacheName=prefix+'upgrade-",
          ),
      );
    if (malformed && name === "data/exercises.json")
      content = Buffer.from("[]");
    res.writeHead(200, {
      "content-type": mime[extname(name)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve, reject) =>
  server.once("error", reject).listen(0, "127.0.0.1", resolve),
);
let browser;
try {
  const url = "http://127.0.0.1:" + server.address().port + scope;
  browser = await chromium.launch({args: [
    "--host-resolver-rules=MAP workout.test 127.0.0.1",
    "--no-proxy-server",
  ]});
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: "America/New_York",
    isMobile: true,
    hasTouch: true,
  });
  let page = await context.newPage();
  const errors = [];
  function observe() {
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
  }
  observe();
  await context.addInitScript(() => {
    // Optional voice and audio APIs can be unavailable on a real phone.
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      value: class {
        constructor() {
          throw Error("Unavailable");
        }
      },
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        cancel() {
          throw Error("Unavailable");
        },
      },
    });
  });
  await page.clock.install();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const heading = (name) =>
    page.getByRole("heading", { name, exact: true }).first().waitFor();
  const field = (name) => page.locator('[name="' + name + '"]').first();
  const readState = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve) => {
        const r = indexedDB.open("homestead-strength");
        r.onsuccess = () => resolve(r.result);
      });
      try {
        return await new Promise((resolve) => {
          const r = db
            .transaction("journal")
            .objectStore("journal")
            .get("state");
          r.onsuccess = () => resolve(r.result);
        });
      } finally {
        db.close();
      }
    });
  await page.goto(url);
  await heading("Today");
  await click("Settings");
  await page.getByText("Terminator Home Workout", {exact:true}).click();
  await field("sets-calf").fill("3");
  await field("reps-calf").fill("17");
  await field("weights").fill("5, 6, 10");
  assert.equal(await page.getByLabel("Spoken instructions").isChecked(), true);
  assert.equal(await page.getByLabel("Countdown sounds").isChecked(), true);
  await click("Test beep");
  await page.getByText(/could not start the beep/).waitFor();
  await click("Test voice");
  await page.getByText(/could not play the voice sample/).waitFor();
  await page.getByLabel("Spoken instructions").uncheck();
  await page.getByLabel("Countdown sounds").uncheck();
  await page.getByLabel("Secured, load-rated dip / row supports").check();
  await field("pull").fill("2");
  await field("experience").selectOption("Returning");
  await click("Save settings");
  await heading("Today");
  await page.reload();
  await click("Settings");
  assert.deepEqual((await readState()).settings.homeTargets.calf, {sets:3, reps:17});
  assert.equal(await field("weights").inputValue(), "5, 6, 10");
  assert.equal(await page.getByLabel("Spoken instructions").isChecked(), false);
  assert.equal(await page.getByLabel("Countdown sounds").isChecked(), false);
  await page.getByLabel("Spoken instructions").check();
  await page.getByLabel("Countdown sounds").check();
  await click("Save settings");
  await heading("Today");
  await click("Library");
  await page.getByText("Dips Between Chairs", { exact: true }).click();
  const dipGuide = page.locator("details[open]");
  await dipGuide.getByRole("img", { name: "Dips Between Chairs form demonstration" }).evaluate(img => img.decode());
  assert.match(await dipGuide.getByRole("link", { name: "Watch on YouTube" }).getAttribute("href"), /^https:\/\/www\.youtube\.com\/watch\?v=/);
  const rowGuide = page.locator("details").filter({ has: page.getByText("Row Between Chairs", { exact: true }) });
  await rowGuide.locator("summary").click();
  assert.deepEqual(await rowGuide.getByRole("link").evaluateAll(links => links.map(link => link.href)), [
    "https://www.youtube.com/watch?v=kbBDBkkuNac",
    "https://www.youtube.com/watch?v=TsX6LmHBnRw",
  ]);
  const twistGuide = page.locator("details").filter({ has: page.getByText("Bent-over Twist", { exact: true }) });
  await twistGuide.locator("summary").click();
  assert.equal(await twistGuide.getByRole("link", { name: "Watch variation on YouTube" }).getAttribute("href"),
    "https://www.youtube.com/watch?v=r2RQoVp9fSk");
  await click("Today");
  const standalone = page.getByRole("region", { name: "Standalone workouts" });
  assert.equal(await standalone.getByRole("button").allTextContents().then(names => names.join(" / ")),
    "Terminator Home Workout / 7-Minute Workout");
  await page.getByRole("region", { name: "Program workout" }).getByRole("button", { name: "Choose a program schedule" }).click();
  await field("weeks").fill("8");
  await field("frequency").fill("2");
  await page.getByLabel("Wed", { exact: true }).uncheck();
  assert.match(
    await page.locator("#schedule-preview").innerText(),
    /16 workouts/,
  );
  await click("Enroll in Foundation");
  await heading("Today");
  await page.waitForFunction(
    () =>
      navigator.serviceWorker.controller &&
      document.querySelector("#connection")?.textContent.includes("offline"),
  );
  await click("Terminator Home Workout");
  await page.getByText(/51 reps total · 17 \+ 17 \+ 17/).waitFor();
  const photos = page.locator("#arnold-photos");
  assert.equal(await photos.locator("iframe").getAttribute("src"), null);
  const galleryUrl = "https://imgur.com/a/yYmEOnO/embed?pub=true&context=false&analytics=false";
  await page.route(galleryUrl, route => route.fulfill({ contentType: "text/html", body: "<p>Gallery loaded</p>" }));
  await photos.locator("summary").click();
  await photos.frameLocator("iframe").getByText("Gallery loaded").waitFor();
  assert.equal(await photos.getByRole("link").getAttribute("href"), "https://imgur.com/gallery/yYmEOnO");
  await photos.locator("summary").click();
  const pushPreview = page.locator("section").filter({has: page.getByRole("heading", {name: "Push Up", exact: true})});
  await pushPreview.getByText(/40 reps total · 20 \+ 20/).waitFor();
  await pushPreview.locator("summary").click();
  await pushPreview.getByLabel("Sets", {exact: true}).fill("3");
  await pushPreview.getByRole("button", {name:"Apply adjustment"}).click();
  await pushPreview.getByText(/60 reps total · 20 \+ 20 \+ 20/).waitFor();
  await click("Begin workout");
  await heading("Warm-up");
  await click("Finish warm-up");
  await heading("Push Up");
  // Arnold controls: no skip button, and the same controls while paused.
  assert.equal(await page.getByRole("button", {name: "Skip set"}).count(), 0);
  const controls = () => page.locator(".controls button").allTextContents();
  assert.deepEqual(await controls(), ["Pause", "Finish set early"]);
  await click("Pause");
  await page.getByRole("button", {name: "Resume", exact: true}).waitFor();
  assert.deepEqual(await controls(), ["Resume", "Finish set early"]);
  assert.ok(await page.getByRole("button", {name: "Finish set early"}).isDisabled());
  await click("Resume");
  await click("Pause for video");
  await page.getByRole("link", {name: "Watch on YouTube"}).waitFor();
  const videoPause = await page.locator("#count").innerText();
  await page.clock.fastForward(60000);
  assert.equal(await page.locator("#count").innerText(), videoPause);
  await click("Resume");
  await page.getByRole("button", { name: "Pause for video" }).waitFor();
  await page.reload();
  await click("Resume workout");
  await heading("Push Up");
  await page.clock.fastForward(46000);
  await heading("Rest");
  assert.equal(await field("actual").inputValue(), "20");
  assert.equal((await readState()).active.records.length, 0);
  const rest = (await readState()).active;
  assert.equal(rest.deadline - rest.since, 15000);
  await click("Pause");
  const frozen = await page.locator("#count").innerText();
  await page.clock.fastForward(45000);
  assert.equal(await page.locator("#count").innerText(), frozen);
  await click("Resume");
  await page.getByRole("button", {name: "Pause", exact: true}).waitFor();
  assert.equal(await page.getByRole("button", {name: "+15s rest"}).count(), 0);
  assert.deepEqual(await controls(), ["Pause", "End rest"]);
  await context.setOffline(true);
  await page.reload();
  // Capture requests to the device audio APIs for the offline portion.
  const captureAudio = (withTimestamp = true) => page.evaluate(withTimestamp => {
    window.tones = [];
    window.spoken = [];
    Object.defineProperty(window, "AudioContext", {
      value: class {
        state = "suspended";
        origin = Date.now() - 10000;
        baseLatency = 0.05;
        outputLatency = 1.7;
        get currentTime() { return (Date.now() - this.origin) / 1000; }
        constructor() {
          window.testAudio = this;
          if (withTimestamp) this.getOutputTimestamp = () => ({
            contextTime: this.currentTime - 1.75 - 0.02,
            performanceTime: performance.now() - 20,
          });
        }
        async resume() {
          await new Promise(resolve => setTimeout(resolve, 80));
          this.state = "running";
        }
        createGain() {
          const envelope = [];
          return {
            envelope, connect() {}, disconnect() {},
            gain: {
              setValueAtTime(value, time) { envelope.push(["set", value, time]); },
              linearRampToValueAtTime(value, time) { envelope.push(["ramp", value, time]); },
            },
          };
        }
        createOscillator() {
          return {
            context: this, frequency: {}, connect(gain) { this.gain = gain; }, disconnect() {},
            start(time) { this.startTime = time; },
            stop(end) {
              if (this.tone) {
                this.tone.cancelled = true;
                return;
              }
              const start = this.startTime;
              this.tone = {
                audibleAt: this.context.origin + (start + 1.75) * 1000,
                queuedAt: Date.now(), duration: Math.round((end - start) * 1000),
                pitch: this.frequency.value, cancelled: false,
                envelope: this.gain.envelope.map(([kind, value, time]) =>
                  [kind, value, Math.round((time - start) * 1000)]),
              };
              window.tones.push(this.tone);
            },
          };
        }
      },
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: { cancel() {}, speak(utterance) { window.spoken.push(utterance.text); } },
    });
  }, withTimestamp);
  await captureAudio();
  await click("Settings");
  assert.equal(await field("weights").isDisabled(), true);
  await click("Test beep");
  await page.waitForFunction(() => window.tones.some(tone => tone.duration === 550));
  await click("Test voice");
  assert.ok(await page.evaluate(() => window.spoken.includes("Workout voice is ready.")));
  await click("Save settings");
  await heading("Today");
  await page.evaluate(() => { window.testAudio.state = "interrupted"; window.tones.length = 0; });
  await click("Resume workout");
  await heading("Rest");
  await page.waitForFunction(() => window.testAudio.state === "running" && window.tones.length > 0);
  assert.equal((await readState()).active.pendingRepSeconds, 45);
  await field("actual").fill("7");
  const restDeadline = (await readState()).active.deadline;
  await page.clock.fastForward(await page.evaluate(end => end - Date.now() - 7000, restDeadline));
  const queuedCountdown = end => window.tones.filter(t => !t.cancelled &&
    Math.abs(t.audibleAt - end) < 1 && t.duration === 550).length;
  assert.equal(await page.evaluate(queuedCountdown, restDeadline), 1);
  await click("Pause");
  await page.clock.fastForward(2000);
  await click("Resume");
  assert.equal(await page.evaluate(queuedCountdown, restDeadline), 0);
  assert.equal(await field("actual").inputValue(), "7");
  async function runCountdown() {
    const { deadline } = (await readState()).active;
    const untilEnd = await page.evaluate(end => end - Date.now(), deadline);
    const tail = Math.min(untilEnd, 11000);
    if (untilEnd > tail) await page.clock.fastForward(untilEnd - tail);
    await page.clock.runFor(tail - 2980);
    for (const label of ["0:03", "0:02", "0:01"]) {
      assert.equal(await page.locator("#count").innerText(), label);
      await page.clock.runFor(1000);
    }
    await page.clock.runFor(280);
    const tones = await page.evaluate(end => window.tones.filter(t =>
      !t.cancelled && t.audibleAt >= end - 5000 && t.audibleAt < end + 2500), deadline);
    assert.deepEqual(tones.map(t => [Math.round(t.audibleAt - deadline), t.duration]), [
      [-3000, 90], [-2000, 90], [-1000, 90], [0, 550],
    ]);
    for (const {duration, pitch, envelope, queuedAt, audibleAt} of tones) {
      assert.ok(queuedAt < audibleAt - 1750);
      assert.equal(pitch, 523.25);
      assert.deepEqual(envelope, [
        ["set", 0, 0], ["ramp", 0.07, 5],
        ["set", 0.07, duration - 15], ["ramp", 0, duration],
      ]);
    }
  }
  await runCountdown();
  await heading("Push Up");
  await page.getByText("Substitute exercise", { exact: true }).click();
  await click("Substitute remaining sets");
  await heading("Kneeling Push Up");
  const snapshot = (await readState()).active;
  assert.equal(snapshot.records.length, 1);
  assert.equal(snapshot.records[0].actual, 7);
  assert.equal(snapshot.records[0].exercise, "pushup");
  assert.equal(snapshot.steps[1].exercise, "knee-pushup");
  for (let n = snapshot.cursor; n < snapshot.steps.length; n++) {
    if (n === snapshot.cursor) await runCountdown();
    else await click("Finish set early");
    if (n === snapshot.steps.length - 1) {
      await heading("Rest");
      await page.clock.fastForward(16000);
    } else if (n === snapshot.cursor) {
      // A cleared rep entry is optional and saves the target when rest ends.
      await field("actual").fill("");
      await page.clock.fastForward(16000);
      await heading(snapshot.steps[n + 1].name);
      assert.equal((await readState()).active.records[n].actual, snapshot.steps[n].target);
    } else {
      await click("End rest");
    }
  }
  await heading("Cooldown");
  await field("notes").fill("Synthetic browser test");
  await click("Finish workout");
  await heading("Workout summary");
  let state = await readState();
  assert.equal(state.history.length, 1);
  assert.equal(
    state.enrollments[0].slots.some((x) => x.session),
    false,
  );
  assert.equal(state.history[0].records.length, snapshot.steps.length);
  assert.equal(state.history[0].records.at(-1).actual, snapshot.steps.at(-1).target);
  const firstPull = snapshot.steps.find(step => step.exercise === "pullup");
  assert.equal(firstPull.name, "Pull-ups");
  assert.ok(await page.evaluate(reps => window.spoken.includes(`Pull-ups, set 1. ${reps} reps.`), firstPull.target));
  const firstDip = snapshot.steps.find(step => step.exercise === "dip");
  assert.ok(await page.evaluate(reps => window.spoken.includes(`Dips, set 1. ${reps} reps.`), firstDip.target));
  assert.ok(await page.evaluate(() => window.spoken.some(line => line.startsWith("Push Up, set "))));
  console.log(
    "PASS mobile setup, pacing, substitution, pause, offline reload and full standalone workout",
  );
  await context.setOffline(false);
  await click("Today");
  await click("Start workout");
  await click("Begin workout");
  await click("Finish warm-up");
  await page.getByText("Until rest", {exact:true}).waitFor();
  const scheduled = (await readState()).active;
  assert.equal(scheduled.deadline - scheduled.since, 45000);
  assert.ok(scheduled.steps.every(step => step.rest === 30));
  await runCountdown();
  await heading("Rest");
  assert.equal((await readState()).active.records.length, 0);
  const count = scheduled.steps.length;
  await page.clock.fastForward((scheduled.steps[0].rest + 1) * 1000);
  await heading("Rest");
  assert.equal((await readState()).active.records.length, 0);
  for (let i = 0; i < count; i++) {
    const reps = scheduled.steps[i].type === "reps";
    if (i && reps) await click("Finish set early");
    if (!(await field("rir").isVisible()))
      await page.getByText("Set feedback (optional)", { exact: true }).click();
    await field("rir").selectOption("3");
    await click(reps ? "Confirm reps" : "Complete set");
    if (i > 0 && (reps || i + 1 < count)) {
      await heading("Rest");
      await click("End rest");
    }
  }
  await click("Finish workout");
  await heading("Workout summary");
  await click("Plan");
  await click("Month view");
  await click("Start a new enrollment");
  await click("Enroll in Foundation");
  await heading("Today");
  state = await readState();
  assert.deepEqual(
    state.enrollments.map((e) => e.slots.length),
    [16, 36],
  );
  assert.ok(state.enrollments[0].slots[0].session);
  await click("Plan");
  await page.locator("#view-enrollment").selectOption(state.enrollments[0].id);
  await page
    .getByText("8 weeks · 2 sessions per week · 16 workouts", { exact: true })
    .waitFor();
  await click("Today");
  await click("Start workout");
  await page
    .getByText(/All targets met with reserve/)
    .first()
    .waitFor();
  await click("Begin workout");
  await click("Finish warm-up");
  await click("Finish set early");
  await click("Confirm reps");
  await click("End workout early");
  const prompt = page.getByRole("dialog", {name: "End this workout early and keep the sets already recorded?"});
  await prompt.waitFor();
  assert.deepEqual(await prompt.getByRole("button").allTextContents(), ["Discard", "Back", "OK"]);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Back");
  assert.equal((await readState()).active.records.length, 1);
  await click("Discard");
  await heading("Today");
  await page.reload();
  await heading("Today");
  const discarded = await readState();
  assert.equal(discarded.active, null);
  assert.deepEqual(discarded.history, state.history);
  assert.deepEqual(discarded.enrollments, state.enrollments);
  await click("History");
  await heading("Exercise progress");
  await click("Settings");
  const download = async (name) => {
    const promise = page.waitForEvent("download");
    await click(name);
    return readFile(await (await promise).path(), "utf8");
  };
  const backup = await download("Download JSON backup");
  assert.equal(JSON.parse(backup).state.history.length, 2);
  assert.match(await download("Export sets as CSV"), /Synthetic browser test/);
  const beforeImport = await readState();
  const invalidBackup = JSON.parse(backup);
  invalidBackup.state.installed.programs.bodyweight.maxSets = 6;
  await field("file").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(invalidBackup)),
  });
  await click("Restore backup");
  await page.getByRole("alert").filter({ hasText: "Invalid" }).waitFor();
  assert.deepEqual(await readState(), beforeImport);
  for (let i = 0; i < 2; i++) {
    await field("file").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(backup),
    });
    await click("Restore backup");
    await heading("Today");
    if (i === 0) await click("Settings");
  }
  assert.equal((await readState()).history.length, 2);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  console.log(
    "PASS scheduled workout, next prescription, independent enrollments, CSV, validated restore and duplicate import",
  );
  await click("Terminator Home Workout");
  const staleTab = await context.newPage();
  await staleTab.goto(url);
  await staleTab.getByRole("button", { name: "Settings", exact: true }).click();
  await page.bringToFront();
  await click("Begin workout");
  await heading("Warm-up");
  const activeId = (await readState()).active.id;
  await staleTab.bringToFront();
  await staleTab.getByRole("button", { name: "Save settings" }).click();
  await staleTab.getByRole("alert").filter({hasText:"Another tab"}).waitFor();
  await staleTab.locator('[name="weights"]').fill("5, 6, 10, 12");
  await page.bringToFront();
  update = true;
  await page.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    await r.update();
  });
  await page.waitForFunction(
    async () => !!(await navigator.serviceWorker.ready).waiting,
  );
  await heading("Warm-up");
  assert.equal((await readState()).active.id, activeId);
  await staleTab.locator("#update").waitFor();
  assert.equal(await staleTab.locator('[name="weights"]').inputValue(), "5, 6, 10, 12");
  await staleTab.close();
  await page.close();
  page = await context.newPage();
  observe();
  await page.goto(url);
  await heading("Today");
  assert.equal((await readState()).history.length, 2);
  await click("Resume workout");
  await heading("Warm-up");
  assert.equal((await readState()).active.id, activeId);
  assert.deepEqual(errors, []);
  console.log(
    "PASS production subpath, update lifecycle, preserved history and mobile width",
  );
  await click("Finish warm-up");
  await click("Finish set early");
  await field("actual").fill("8");
  const beforeBack = await readState();
  await click("End workout early");
  await click("Back");
  assert.deepEqual(await readState(), beforeBack);
  assert.equal(await field("actual").inputValue(), "8");
  await click("End workout early");
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state: "hidden"});
  await click("Extra set · Push Up");
  for (let i = 0; i < 50 && (await readState()).active.steps.filter(x => x.slot === 0).length !== 3; i++)
    await page.waitForTimeout(100);
  assert.equal((await readState()).active.steps.filter(x => x.slot === 0).length, 3);
  assert.equal(await field("actual").inputValue(), "8");
  await click("End rest");
  await click("End workout early");
  await click("OK");
  await heading("Workout summary");
  const kept = (await readState()).history.at(-1);
  assert.equal(kept.id, activeId);
  assert.equal(kept.partial, true);
  assert.deepEqual(kept.records.map(r => r.actual), [8]);
  await click("Back to Today");
  const calendar = (await readState()).enrollments;
  await context.setOffline(true);
  await page.reload();
  await captureAudio(false);
  await click("7-Minute Workout");
  await field("rounds").selectOption("3");
  await field("warmup").check();
  await field("cooldown").check();
  assert.equal(await page.locator("#circuit-duration").innerText(), "29:00");
  await field("rounds").selectOption("1");
  await field("warmup").uncheck();
  await field("cooldown").uncheck();
  assert.equal(await page.locator("#circuit-duration").innerText(), "8:00");
  await page.getByText("Exercises and substitutions", {exact: true}).click();
  await field("station").selectOption("march");
  await click("Start circuit");
  await heading("Rest");
  await page.getByText("Up next · March in place", {exact: true}).waitFor();
  assert.ok(await page.evaluate(() => window.spoken.includes("Rest. Up next, March in place.")));
  await page.waitForFunction(() => window.tones.length > 0);
  await runCountdown();
  await heading("March in place");
  await runCountdown();
  await heading("Rest");
  assert.ok(await page.evaluate(() => window.spoken.includes("Rest. Up next, Wall sit.")));
  await runCountdown();
  await heading("Wall sit");
  await page.getByRole("img", { name: "Wall sit form demonstration" }).evaluate(img => img.decode());
  const circuitSteps = (await readState()).active.steps;
  async function reachDeadline() {
    const {deadline} = (await readState()).active;
    const milliseconds = await page.evaluate(end => end - Date.now(), deadline);
    await page.clock.fastForward(milliseconds + 300);
  }
  for (const next of circuitSteps.slice(2)) {
    await reachDeadline();
    await heading("Rest");
    await reachDeadline();
    await heading(next.name);
  }
  await page.clock.fastForward(15000);
  await page.getByText("Second side", {exact: true}).waitFor();
  assert.deepEqual(await page.evaluate(() => window.spoken.filter(s => s === "Switch sides.")), ["Switch sides."]);
  await reachDeadline();
  await heading("Workout summary");
  const afterCircuit = await readState();
  assert.deepEqual(afterCircuit.enrollments, calendar);
  assert.equal(afterCircuit.history.at(-1).partial, false);
  assert.equal(afterCircuit.history.at(-1).records.length, 12);
  await click("History");
  await page.locator("summary").filter({hasText: "7-Minute Workout"}).waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS offline circuit setup, substitutions, countdowns, speech, side switch, history and calendar isolation");
  await context.close();
  const auto = await browser.newContext({ viewport: {width: 390, height: 844}, isMobile: true });
  page = await auto.newPage();
  observe();
  await page.clock.install();
  await page.goto(url);
  await heading("Today");
  await click("Settings");
  await page.getByText("Terminator Home Workout", { exact:true }).click();
  assert.equal(await field("automaticHome").isChecked(), false);
  assert.equal(await field("cap-situp").inputValue(), "25");
  await field("automaticHome").check();
  await field("cap-calf").fill("12");
  await field("experience").selectOption("Returning");
  await field("pull").fill("3");
  await page.getByLabel("Secured, load-rated dip / row supports").check();
  await click("Save settings");
  await heading("Today");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await auto.setOffline(true);
  await page.reload();
  for (let attempt = 0; attempt < 2; attempt++) {
    await click("Terminator Home Workout");
    await click("Begin workout");
    await click("Finish warm-up");
    const {steps} = (await readState()).active;
    for (const step of steps) {
      await heading(step.name);
      await page.clock.fastForward(45000);
      await heading("Rest");
      if (attempt === 0 && step.exercise === "situp" && step.set === 1) {
        await page.reload();
        await click("Resume workout");
        await heading("Rest");
      }
      if (attempt === 1 && step.exercise === "pushup" && step.set === 1)
        await field("actual").fill("19");
      await page.clock.fastForward(15300);
    }
    await click("Finish workout");
    await heading("Workout summary");
    await click("Back to Today");
  }
  await click("Settings");
  const savedAuto = await download("Download JSON backup");
  const autoState = JSON.parse(savedAuto).state;
  assert.equal(autoState.history.length, 2);
  assert.equal(autoState.settings.homeRepCaps.calf, 12);
  assert.deepEqual(autoState.settings.homeProgress.situp.targets, [20, 20, 20]);
  assert.deepEqual(autoState.settings.homeProgress.pushup.targets, [20, 20]);
  await page.reload();
  await heading("Today");
  await click("Settings");
  await field("file").setInputFiles({name:"training.json", mimeType:"application/json", buffer:Buffer.from(savedAuto)});
  await click("Restore backup");
  await heading("Today");
  await click("Terminator Home Workout");
  await page.locator("section").filter({has:page.getByRole("heading", {name:"Sit Up", exact:true})})
    .getByText(/60 reps total · 20 \+ 20 \+ 20/).waitFor();
  assert.deepEqual(errors, []);
  await auto.close();
  console.log("PASS automatic Terminator progression, offline hands-free sets, rep edits, caps and restore");
  const fresh = await browser.newContext({ serviceWorkers: "block" });
  page = await fresh.newPage();
  observe();
  // Install a real version-one database before the app opens.
  await page.goto(url + "icon.svg");
  const old = JSON.parse(backup).state;
  // A pre-circuit backup contains only the original exercise definitions.
  old.installed.exercises = old.installed.exercises.slice(0, old.installed.exercises.findIndex(e => e.id === "jumping-jacks"));
  delete old.lastBackup;
  await page.evaluate(async (old) => {
    await new Promise((resolve, reject) => {
      const r = indexedDB.open("homestead-strength", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("journal").put(old, "state");
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        r.result.close();
        resolve();
      };
    });
  }, old);
  malformed = true;
  await page.goto(url);
  await page.getByRole("button", { name: "Retry" }).waitFor();
  malformed = false;
  await click("Retry");
  await heading("Today");
  assert.equal((await readState()).lastBackup, 0);
  assert.equal((await readState()).history.length, 2);
  console.log(
    "PASS real IndexedDB migration and recovery from malformed exercise data",
  );
  await click("7-Minute Workout");
  await click("Start circuit");
  await heading("Rest");
  await page.getByText("Up next · Jumping jacks", {exact: true}).waitFor();

  // A non-localhost HTTP origin has the same secure-context restriction as a LAN IP.
  await page.goto(url.replace("127.0.0.1", "workout.test"));
  assert.equal(await page.evaluate(() => isSecureContext), false);
  assert.equal(await page.evaluate(() => typeof crypto.randomUUID), "undefined");
  await heading("Today");
  await click("Choose a program schedule");
  await click("Enroll in Foundation");
  await click("Terminator Home Workout");
  await click("Begin workout");
  await heading("Warm-up");
  const lanState = await readState();
  const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  assert.match(lanState.active.id, uuidV4);
  assert.match(lanState.current, uuidV4);
  assert.notEqual(lanState.active.id, lanState.current);
  await page.reload();
  await click("Resume workout");
  await heading("Warm-up");
  assert.equal((await readState()).active.id, lanState.active.id);
  console.log("PASS enrollment and standalone workout start/resume on plain HTTP without crypto.randomUUID");
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
