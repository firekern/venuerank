# Third-party notices

Venue Rank bundles no third-party code, fonts or icons. The icon (`src/icons/icon.svg`) is original artwork made for this project.

## Rankings

The plugin ships no ranking data. You load the SCImago Journal Rank table and the CORE conference ranking yourself, and they stay on your computer, in the `venuerank` folder of your Zotero data directory. Their terms are those of their publishers:

| Data | Publisher | Where you get it |
|---|---|---|
| SCImago Journal & Country Rank | SCImago Lab, with data from Scopus | [scimagojr.com](https://www.scimagojr.com/journalrank.php) |
| CORE conference ranking | Computing Research and Education Association of Australasia | [portal.core.edu.au](https://portal.core.edu.au/conf-ranks/) |

## Test fixtures

`test/fixtures/scimago.csv` and `test/fixtures/core.csv` are small files in the layout of the two exports, used only by the tests and not packaged in the plugin. Their venue names, acronyms, ISSNs and ranks follow the published tables; scores, counts, ids and a few rows are invented for the tests.
