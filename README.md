# RatLab Gym

[Open RatLab Gym](https://hulibarri.github.io/Rat-Lab-Gym/) for golf strength sessions and clubhead speed tracking. The app runs directly from GitHub Pages. On iPhone, open it in Safari and use Share → Add to Home Screen. Load it online once before using it offline.

## Training

Start with dumbbells and a bench. The four switches control barbell work, rack squats, deadlifts and medicine ball throws. Squats require the rack and a barbell. Romanian deadlifts require the barbell and explicit permission for deadlifts. Enable throws only where throwing is allowed. Equipment changes apply to the next workout when a session is already in progress.

The default A and B sessions each have six movements. Both include standing broad jumps, lunges, glute bridges and rows. A includes bench presses and front planks. B includes shoulder presses and side planks. The equipment switches substitute movements within the session. Skip jumps or throws if you lack a safe space. The remaining five exercises still count toward the plan.

## The 12 week cycle

Open the week tracker on Train to see all three phases. Complete one A and one B each week in either order with a full day off between them. The plan advances after you complete both. Travel or missed days leave your place unchanged. Leave a workout open to resume unfinished sets. Choosing Finish early saves the completed sets in History and leaves that workout to repeat. Workouts started before the cycle update retain their previous targets and count only in History.

Weeks 1 through 4 focus on foundation, weeks 5 through 8 on strength and weeks 9 through 12 on power. Use the book icon to view the exercise instructions, papers and program tables. Enter your actual weights and reps. Weight is per hand for dumbbells and total for a barbell. A set only counts when checked. In the first two phases, meeting every rep target and marking a lift Easy suggests a small increase within the phase. Hard effort and the transition to Power lower the suggestion. Keep weights within your limits.

Use **GC3 test** each week to enter five consecutive driver clubhead speeds manually. The app compares weekly averages in mph. Open weekly history to correct a test or enter an earlier recorded week before closing the cycle. Other speed logs stay separate from this comparison.

After 24 workouts, review the first and last available weekly averages. The app flags a missing baseline or final test. Choose a recovery week with two lighter sessions and no jumps or throws, or start a new cycle when ready. The next cycle repeats the three phases with a fresh baseline. Its weight suggestions use prior training loads and ignore recovery loads. Previous results stay in History, and individual swings remain in Speed.

Use Speed to enter clubhead speed from your monitor in mph. Each club has its own baseline, average, peak, trend and target. Earlier readings without club names stay separate. Compare similar sets of swings from the same device, club and intent.

## Evidence

Every prescribed movement must appear in at least two distinct training studies reporting an improvement in measured clubhead speed. Correlations, distance alone and anecdotes do not qualify. See [program.js](program.js) for the study links, exercise table locations, population limitations and exact pairings. A study counts once even when the abstract and full text have separate links.

The sessions adapt components of published programs. The studies do not establish that six exercises outperform four, that any individual movement will raise your speed or that this specific schedule, progression and recovery week will do so. Several studies involved small samples or juniors. The [2026 review](https://pubmed.ncbi.nlm.nih.gov/42658467/) rated the certainty of the controlled evidence low.

## Progress

Tap **Sign in** or the cloud icon. Enter your email, request a code and enter the six digits in Gym. Your account follows your email across devices. Anyone can continue as a guest. Guest history stays in the current browser.

On your first login to an empty account, you can choose to copy this browser's guest data to your private account. Only copy your own data. The original stays on the device. If your other device already holds a cloud history, signing in opens that history instead. To switch accounts, tap the cloud and choose **Sign out**. Sign out before leaving a shared device.

The signed in session lasts up to 24 hours in the current tab. Account changes are queued in that tab while offline. Reconnect and wait for **Synced** before closing the tab or editing on another device. For competing edits, export both backups before choosing which copy to keep. Backups contain workout details, speed readings, equipment and weight entries. They exclude sign in credentials. Keep them private.

Devices previously paired with the original RatLab service can still sync the original account. Sync and export a backup there before disconnecting. After disconnecting, sign in by email to use a separate account. The upgrade preserves guest records and the earlier version 1 backup. History can archive earlier unfinished sets.

## Email service

The site remains on GitHub Pages. The public endpoints in [accounts.js](accounts.js) use Managed Better Auth for email codes and a Neon Function for private records. The service accepts only verified identities and scopes every read and write to the authenticated account. A revision check prevents overwriting a newer save. The database is private to this service. No browser receives a database credential. Neon supplies the shared email sender used for initial testing. Set up a dedicated sender before promoting the app to a larger audience.

The [service source](service/account-api.mjs) runs with Node 24. Its [schema](service/account-schema.sql) is already installed on the Gym project. Run `npm install`, `npm test` and `npm run bundle` in the service directory for local checks and a new `index.mjs` build. Only the bundled module goes in the function deployment ZIP. Neon supplies the database and authentication environment variables. Updating GitHub Pages does not change the deployed function. The project uses a fixed 0.25 CU database that sleeps after five idle minutes.

The separate [browser test](tests/ui/email-login.cjs) runs with Playwright and Chromium on localhost. Set `CHROME_PATH` if using a custom executable. It simulates two users and blocks external requests.


## Maintenance

No build step is required. Use a local web server to test the service worker. Update the cache name in [sw.js](sw.js) on every release. Run the offline regression suite with Node.

```sh
node --test tests/*.cjs
```

The included Archivo and Inter fonts are Latin subsets licensed under the SIL Open Font License. See the two bundled license files.
