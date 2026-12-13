# Contributing

## Setup

There are no dependencies: Node 22 or later runs the tests.

```sh
npm test
```

## Workflow: tests first

1. Write a test in `test/*.test.mjs` that describes the behaviour, and run `npm test` to see it fail.
2. Implement the smallest change in `src/` that makes it pass.
3. Run `npm test` again; all tests must pass before a commit.
4. For anything Zotero shows, run `npm run test:zotero` and look at the screenshots it writes.

Parsing and matching live in `src/content/rank.js` as pure functions, so `test/rank.test.mjs` covers them without Zotero. A new rule for matching a venue starts there, with the venue string that went wrong as the test. `VENUERANK_DATA=/path/to/folder npm test` also runs the tests against the real exports, when that folder holds a `scimagojr*.csv` and a `CORE.csv`.

## Real Zotero

`npm run test:zotero` builds `venuerank.xpi`, starts a separate Zotero from `/Applications/Zotero.app` with a throwaway profile and library under `~/.cache/venuerank-integration`, and runs `test/integration/tester/bootstrap.js` inside it. Your own Zotero, its profile and its library are never touched, and a Zotero you have open keeps running: `-no-remote` keeps them apart. Results go to `test/integration/out/`: `results.json` and the screenshots.

- `LOCALE=it-IT` runs Zotero, and so the plugin, in Italian.
- `HEADLESS=1` runs it without a window.
- `DARK=1` uses the dark theme.
- `OUT=<folder>` writes the results somewhere else.

The tester answers the CORE download with `test/fixtures/core.csv` through the plugin's own `fetchText`, and gives Import from Downloads a folder of its own, so the run needs no network and never reads your Downloads.

`npm run test:zotero:linux` runs the same checks in Docker against the official Zotero Linux build, on the `venuerank.xpi` you built. Set `ZOTERO_VERSION` to test another release (`7.0.32`, `8.0.4`, `9.0.2`, `10.0.8`); Zotero 7 has no ARM build for Linux and runs emulated on an ARM machine.

## Strings

Every string a user sees is in `src/locale/en-US/venuerank.ftl` and `src/locale/it-IT/venuerank.ftl`, with the same ids; `test/repo.test.mjs` checks that both files have the same messages and that every id the plugin uses exists. Zotero registers the `locale/` folder of a plugin itself. Write the Italian as an Italian researcher would say it, not word for word.

## Layout

| Path | What |
|---|---|
| `src/bootstrap.js` | Zotero plugin lifecycle |
| `src/content/rank.js` | Pure functions: parsing the exports, matching a venue, tags, summary counts |
| `src/content/plugin.js` | The Zotero side: stored tables, the Rank column, the item pane section, menus, automatic tags, Settings |
| `src/content/venuerank.css` | Badges, the item pane section and the settings pane |
| `src/locale/` | Fluent strings, English and Italian |
| `test/rank.test.mjs` | Unit tests of `rank.js` |
| `test/repo.test.mjs` | Repository hygiene: README images, versions, workflows, strings |
| `test/integration/` | The run inside a real Zotero, on macOS and in Docker |

## Screenshots

The README images are the screenshots of `npm run test:zotero`. To refresh them, run it and copy:

```sh
cp test/integration/out/main-window.png docs/venuerank-hero.png
cp test/integration/out/items-list.png docs/items-list.png
cp test/integration/out/item-pane-journal.png docs/item-pane-journal.png
cp test/integration/out/item-pane-conference.png docs/item-pane-conference.png
cp test/integration/out/settings.png docs/settings.png
cp test/integration/out/summary.png docs/summary.png
```

## Releases

Bump `version` in both `package.json` and `src/manifest.json` (a test keeps them equal), add the entry to `CHANGELOG.md`, then push a matching tag:

```sh
git tag v1.0.0 && git push origin v1.0.0
```

`ci.yml` runs on every push and PR and publishes nothing: the unit tests, the build, then the built `.xpi` inside Zotero 7, 8, 9 and 10 on Linux, one job per version; the screenshots and `results.json` of each are kept for a week as the run's artifacts. `release.yml` compares the tag with both versions and fails if they disagree, runs all of `ci.yml`, then writes `updates.json` and publishes the GitHub release with the `.xpi` those checks ran on. Zotero's update check reads `updates.json` from the latest release, so it has to be attached.

If Actions cannot run, the same release can be cut by hand after pushing the tag: `npm test && npm run build && node scripts/updates.mjs && gh release create vX.Y.Z venuerank.xpi updates.json --title "Venue Rank vX.Y.Z" --generate-notes`.
