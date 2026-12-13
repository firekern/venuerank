# Changelog

## 1.0.0

The first public release.

- ⬇️ **Download CORE from Settings.** Pick an edition (ICORE2026 by default, back to ERA2010) and click **Download**: Venue Rank fetches the export from the CORE portal. A download that is not a CORE table of that edition is refused, and the table you had stays.
- 📥 **Import SCImago from your Downloads folder.** SCImago lets only a browser download its table, so **Open SCImago** takes you there and **Import from Downloads** picks up the newest `scimagojr*.csv`. No file there: the file picker opens.
- 🔎 **A Venue Rank section in the item pane.** For the selected item: the badge, the venue it matched, the edition, SJR, H-index, ISSN and publisher, every subject category with its own quartile, the CORE acronym and rank, a link to the venue on SCImago or the CORE portal, and how it was matched (ISSN, title, acronym, name, or a line in Extra).
- 📌 **Pin journals too.** A line `SJR: <ISSN or exact title>` in Extra pins a journal, as `CORE: <acronym>` pins a conference. `Rank: none` hides the badge.
- 🏷️ **Automatic rank tags**, off by default: turn them on in Settings and new and edited items get their `SJR Q1` or `CORE A*` tag. **Remove Rank Tags** in the item menu takes them off again.
- 📊 **Venue Rank Summary** in a collection's menu counts its items per badge: Q1 to Q4, A* to C, no rank, no venue found, other types.
- 🇮🇹 **English and Italian.** Every string follows Zotero's language.
- 🐛 Rank tags are only the exact tags Venue Rank writes. A tag of your own that starts with `CORE ` or `SJR `, such as `CORE concepts`, is no longer replaced.
