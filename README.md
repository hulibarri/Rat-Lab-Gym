# RatLab Gym

[Open RatLab Gym](https://hulibarri.github.io/Rat-Lab-Gym/) for golf strength sessions and clubhead speed tracking. The app runs directly from GitHub Pages. On iPhone, open it in Safari and use Share → Add to Home Screen. Load it online once before using it offline.

## Training

Start with dumbbells and a bench. The four switches control barbell work, rack squats, deadlifts and medicine ball throws. Squats require the rack and a barbell. Romanian deadlifts require the barbell and explicit permission for deadlifts. Enable throws only where throwing is allowed. Equipment changes apply to the next workout when a session is already in progress.

Choose A or B. The app suggests the other session after you finish. Check off sets and use the book icon to view the exercise instructions, papers and program tables. A set only counts when checked. Weight is per hand for dumbbells, total for a barbell. Easy full sessions suggest a small increase on that lift. Enter actual weights and reps for each set.

Use Speed to enter clubhead speed from your monitor in mph. Each club has its own baseline, average, peak, trend and target. Earlier readings without club names stay separate. Compare similar sets of swings from the same device, club and intent.

## Evidence

Every prescribed movement must appear in at least two distinct training studies reporting an improvement in measured clubhead speed. Correlations, distance alone and anecdotes do not qualify. See [program.js](program.js) for the study links, exercise table locations, population limitations and exact pairings. A study counts once even when the abstract and full text have separate links.

The sessions adapt components of published programs. No study establishes that this exact schedule, the automatic load suggestions or any one of the included exercises will increase your personal speed. Several studies involved small samples or juniors. The [2026 review](https://pubmed.ncbi.nlm.nih.gov/42658467/) rated the certainty of the controlled evidence low.

## Progress

Training data stays in the browser and optionally syncs through the existing private RatLab Saves service. Use the cloud button on a trusted device and your existing restricted save key. Never enter a general account password. Device backups exclude credentials. The service is for the existing RatLab owner. Other visitors can log workouts locally and export backups.

The upgrade keeps the original local save key and a separate copy of any existing version 1 data. Earlier unfinished sets can be archived from History. Review conflicts by exporting both copies before choosing one. Finish syncing on one device before editing on another. To use the app on a new device, connect the save key or import an exported backup.

## Maintenance

No build step is required. Use a local web server to test the service worker. Update the cache name in [sw.js](sw.js) on every release. Run the offline regression suite with Node.

```sh
node --test tests/*.cjs
```

The included Archivo and Inter fonts are Latin subsets licensed under the SIL Open Font License. See the two bundled license files.
