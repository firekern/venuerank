<p align="center"><img src="docs/venuerank-hero.png" width="100%" alt="Zotero's items list with a Rank column of coloured badges (Q1, Q2, Q3 for journals, A* and B for conferences) and the Venue Rank section in the item pane showing IEEE Internet of Things Journal, Q1, its SJR, H-index, ISSN and three subject categories, each Q1"></p>

<h1 align="center">Venue Rank</h1>

<p align="center"><b>Venue Rank shows the SCImago quartile of every journal and the CORE rank of every conference in your Zotero library.</b><br>You get a badge per item, the details of each venue, rank tags and a count per collection.</p>

<p align="center">
  <a href="https://github.com/firekern/venuerank/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/firekern/venuerank/ci.yml?branch=main&label=tests&color=1a7f37&labelColor=24292f" alt="Tests"></a>
  <img src="https://img.shields.io/badge/Zotero-7%20%E2%80%93%2010-0b5cc4?labelColor=24292f" alt="Zotero 7 to 10">
  <a href="https://github.com/firekern/venuerank/releases/latest"><img src="https://img.shields.io/github/v/release/firekern/venuerank?label=release&color=8a5a00&labelColor=24292f" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/languages-English%20%C2%B7%20Italiano-5b6169?labelColor=24292f" alt="English and Italian">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-b3301b?labelColor=24292f" alt="MIT licence"></a>
</p>

**TL;DR**

- 🏅 A **Rank** column: `Q1`–`Q4` for journals (SCImago), `A*`, `A`, `B`, `C` for conferences (CORE). Click its header to sort by rank.
- 🔎 A **Venue Rank** section beside each item: SJR, H-index, every subject category with its quartile, the CORE edition, and why it matched.
- ⬇️ **One click** downloads the CORE ranking; SCImago comes from your Downloads folder. Nothing to hunt for.
- ⏱️ Install in a minute: [jump to Install](#install).

## 1. See the rank of every paper

> **Open your library.** The **Rank** column is there from the first start. Filled badges are SCImago quartiles, outlined ones are CORE ranks. Hover a badge for the venue it matched; click the column header to sort the list best first.

<p align="center"><img src="docs/items-list.png" width="100%" alt="The items list with a Rank column: Q2, A*, Q1, Q3, Q3, B and A* badges, and no badge on a preprint, a workshop paper and an item whose badge is turned off"></p>

## 2. Read the details in the item pane

> **Select an item → Venue Rank section** (the R★ icon in the item pane's side bar). It shows the venue, the edition, SJR, H-index, ISSN and publisher, every subject category with its own quartile, and a link to the venue on SCImago or the CORE portal. **Matched by** tells you whether the ISSN, the title, the acronym, the name or a line in *Extra* found it.

<table>
  <tr>
    <td width="50%"><img src="docs/item-pane-journal.png" width="100%" alt="Venue Rank section for a journal: Q1, IEEE Internet of Things Journal, edition SCImago 2025, SJR 3,382, H-index 150, ISSN 2327-4662, publisher IEEE, matched by journal title, three subject categories each Q1, and a link Open on SCImago"></td>
    <td width="50%"><img src="docs/item-pane-conference.png" width="100%" alt="Venue Rank section for a conference: A*, International Conference on Software Engineering, acronym ICSE, CORE rank A*, edition ICORE2026, matched by conference name, and a link Open on the CORE portal"></td>
  </tr>
</table>

## 3. Load the rankings in one click

> **Settings → Venue Rank.** Under CORE, pick an edition and click **Download**. Under SCImago, click **Open SCImago**, then *Download data* on their page, then **Import from Downloads**: the newest `scimagojr*.csv` there is loaded.

A file that is not a SCImago or CORE table, or a CORE download of another edition, is refused, and the table you had stays. The tables are kept in the `venuerank` folder of your Zotero data directory and survive restarts.

<p align="center"><img src="docs/settings.png" width="100%" alt="Venue Rank settings: SCImago with Open SCImago, Import from Downloads, Load CSV and Remove buttons and the status SCImago 2025, 7 journals and proceedings; CORE with an edition picker set to ICORE2026, Download, Load CSV and Remove, and the status ICORE2026, 15 conferences, downloaded from the CORE portal; and two options"></p>

## 4. Count a collection by rank

> **Right-click a collection → Venue Rank Summary.** You see how many of its items are Q1 to Q4 and A* to C, how many have a venue without a rank, how many venues were not found, and how many items are of another type.

<p align="center"><img src="docs/summary.png" width="50%" alt="Venue Rank Summary for the collection Thesis related work: journals Q1 2, Q2 0, Q3 2, Q4 0; conferences A* 2, A 0, B 1, C 0; no rank 0, no venue found 2, other types 1; 10 items"></p>

## Everything else, in one line each

| | |
|---|---|
| **Rank tags** | Select items, right-click, **Add Rank Tags**: each gets `SJR Q1` or `CORE A*`, which syncs to the mobile apps. |
| **Automatic tags** | Tick *Tag new and edited items with their rank automatically* in Settings. Off until you turn it on. |
| **Remove rank tags** | Right-click, **Remove Rank Tags**. Your own tags, even `CORE concepts`, stay. |
| **Pin a conference** | Add a line `CORE: ICSE` to the item's *Extra* field. |
| **Pin a journal** | Add a line `SJR: 2327-4662` or `SJR: <exact journal title>` to *Extra*. |
| **Hide a badge** | Add a line `Rank: none` to *Extra*. |
| **Proceedings fallback** | A conference with no CORE rank shows the SCImago quartile of its proceedings; you can turn this off. |
| **Older editions** | The CORE picker has every edition the portal exports, from ICORE2026 back to ERA2010. |
| **Your own file** | **Load CSV…** takes any SCImago or CORE export, and a file you copy into the `venuerank` folder is read at the next start. |
| **Languages** | English and Italian, following Zotero's language. |

How a venue is matched: journals by ISSN, then by title in the forms Scopus and Crossref write (`Sensors (Switzerland)`, `IEEE ACM Transactions on …`). Conferences by an acronym in brackets or beside a year (`(ICC)`, `Compsac 2026`, `CCS '23:`), or by the name without ordinals, years, *Proceedings of the* and publishers. A workshop never gets the rank of its conference. Preprints, theses, books and web pages get no badge.

## Install

1. Download `venuerank.xpi` from the [latest release](https://github.com/firekern/venuerank/releases/latest).
2. In Zotero: **Tools → Plugins**, the gear menu, **Install Plugin From File…**, and pick `venuerank.xpi`.
3. Open **Settings → Venue Rank** and load the rankings.

Works with Zotero 7, 8, 9 and 10. Zotero updates the plugin by itself when a new release comes out.

## Privacy

- Venue Rank contacts one server, `portal.core.edu.au`, and only when you click **Download** under CORE.
- **Open SCImago** and the links in the item pane open pages in your browser; Venue Rank itself sends nothing.
- Zotero itself checks this repository's `updates.json` for a newer version, as it does for every plugin.
- No telemetry, no account, no API key. Your library never leaves your computer.

<details>
<summary><b>For developers</b></summary>

```sh
npm test                 # parsing, matching, tags, counts, repository checks (node:test, no dependencies)
npm run build            # writes venuerank.xpi
npm run test:zotero      # a separate Zotero with a throwaway profile; your library is not touched
LOCALE=it-IT npm run test:zotero
npm run test:zotero:linux   # the same checks in Docker, on the official Zotero Linux build
```

`npm run test:zotero` writes `results.json` and the screenshots on this page to `test/integration/out/`. To refresh the README images, run it and copy them into `docs/` as [CONTRIBUTING.md](CONTRIBUTING.md#screenshots) lists. `src/content/rank.js` holds the parsing and matching as pure functions; `src/content/plugin.js` holds the Zotero side. See [CONTRIBUTING.md](CONTRIBUTING.md) for the rest.

</details>

## Credits

Venue Rank bundles no ranking data. You load the tables yourself: the [SCImago Journal & Country Rank](https://www.scimagojr.com/journalrank.php) by SCImago Lab, built on Scopus data, and the [CORE conference ranking](https://portal.core.edu.au/conf-ranks/) by the Computing Research and Education Association of Australasia. The ranks are theirs; this plugin only shows them. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

MIT licence. Contributions are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).
