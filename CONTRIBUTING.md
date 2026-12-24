# Contributing

## Local checks

```bash
npm ci
npm run test:full
```

`test:full` runs every check of the CI job side by side and writes one log per task to `tmp/fulltest/`.
Add `-- --gameplay` after changes to the simulation and `-- --animation` after changes to poses.

## Commits and releases

Use Conventional Commits with a focused scope, for example:

- `fix(match): keep the scoreboard in sync`
- `feat(transfers): add loan negotiations`
- `perf(renderer): interpolate simulation frames`
- `feat!: replace the career save schema`

`fix` creates a patch release, `feat` creates a minor release and a breaking
change creates a major release. Release Please maintains a release pull request
against `develop`; merging that pull request updates the version and changelog,
creates the `pitch-legends-vX.Y.Z` tag and publishes the GitHub release.

`develop` is the working branch. `master` points at the latest release and is moved forward after
each one. Release Please owns versions and tags, so do not finish releases or hotfixes with git-flow.
