## Venue Rank: every string a user sees. it-IT/venuerank.ftl has the same ids.

venuerank-name = Venue Rank
venuerank-column = Rank

## Items list and collection menus

venuerank-menu-tag =
    .label = Add Rank Tags (SJR / CORE)
venuerank-menu-untag =
    .label = Remove Rank Tags
venuerank-menu-summary =
    .label = Venue Rank Summary

venuerank-tags-title = Rank tags
venuerank-tags-done = Tagged { $tagged } of { $total } items; the other { $untagged } have no rank.
venuerank-untag-done = Removed rank tags from { $count ->
        [one] one item
       *[other] { $count } items
    }.
venuerank-tags-failed = Tagging failed: { $message }
venuerank-load-first = Load the SCImago or CORE table first: Settings → Venue Rank.

venuerank-summary-title = Venue Rank: { $name }
venuerank-summary-journals = Journals: Q1 { $q1 } · Q2 { $q2 } · Q3 { $q3 } · Q4 { $q4 }
venuerank-summary-conferences = Conferences: A* { $astar } · A { $a } · B { $b } · C { $c }
venuerank-summary-rest = No rank { $unranked } · No venue found { $unmatched } · Other types { $other }
venuerank-summary-total = { $total ->
        [one] One item
       *[other] { $total } items
    } in this collection.

## Tooltip of a badge

venuerank-no-quartile = no quartile

## Item pane section

venuerank-section-header =
    .label = Venue Rank
venuerank-section-sidenav =
    .tooltiptext = Venue Rank
venuerank-pane-edition = Edition
venuerank-pane-sjr = SJR
venuerank-pane-hindex = H-index
venuerank-pane-issn = ISSN
venuerank-pane-publisher = Publisher
venuerank-pane-acronym = Acronym
venuerank-pane-rank = CORE rank
venuerank-pane-matched = Matched by
venuerank-pane-categories = Subject categories
venuerank-pane-open-scimago = Open on SCImago
venuerank-pane-open-core = Open on the CORE portal
venuerank-how-issn = ISSN
venuerank-how-title = journal title
venuerank-how-acronym = conference acronym
venuerank-how-name = conference name
venuerank-how-pinned = a line in Extra
venuerank-pane-no-tables = No ranking loaded yet. Load SCImago or CORE in Settings → Venue Rank.
venuerank-pane-open-settings = Open Settings
venuerank-pane-not-rankable = Venue Rank ranks journal articles and conference papers, not this item type.
venuerank-pane-hidden = Hidden by the line “Rank: none” in Extra.
venuerank-pane-unmatched = No venue found in the loaded rankings.
venuerank-pane-pin-hint = Add a line “CORE: <acronym>” or “SJR: <ISSN or journal title>” to Extra to pin the venue, or “Rank: none” to hide the badge.

## Settings

venuerank-pref-scimago-title = SCImago journal ranking
venuerank-pref-scimago-how = SCImago only lets a browser download its table. Open SCImago, click Download data, then come back and click Import from Downloads.
venuerank-pref-open-scimago = Open SCImago
venuerank-pref-import-downloads = Import from Downloads
venuerank-pref-no-download = No scimagojr*.csv in { $dir }. Choose the file instead.
venuerank-pref-core-title = CORE conference ranking
venuerank-pref-core-how = Pick an edition and click Download: Venue Rank fetches it from the CORE portal.
venuerank-pref-edition = Edition
venuerank-pref-download = Download
venuerank-pref-downloading = Downloading { $edition } from the CORE portal…
venuerank-pref-load = Load CSV…
venuerank-pref-remove = Remove
venuerank-pref-choose = Choose the { $name } CSV
venuerank-pref-not-loaded = Not loaded.
venuerank-pref-status-journals = { $edition }: { $count } journals and proceedings
venuerank-pref-status-conferences = { $edition }: { $count } conferences
venuerank-pref-from-file = from { $file }, loaded { $date }.
venuerank-pref-from-portal = downloaded from the CORE portal on { $date }.
venuerank-pref-shown-title = How ranks are shown
venuerank-pref-shown-column = The Rank column shows Q1–Q4 for journals (SCImago) and A*, A, B, C for conferences (CORE). Hover a badge for the venue it matched; the Venue Rank section of the item pane has the details.
venuerank-pref-shown-tags = Select items, right-click, Add Rank Tags: each gets a tag such as SJR Q1 or CORE A*. Give those tags a colour in the tag selector to see them as dots everywhere, also on Zotero's mobile apps.
venuerank-pref-shown-pins = Wrong venue? Add a line CORE: <acronym> or SJR: <ISSN or title> to the item's Extra field, or Rank: none to hide its badge.
venuerank-pref-proceedings = When a conference has no CORE rank, show the SCImago quartile of its proceedings
venuerank-pref-autotag = Tag new and edited items with their rank automatically

## Errors

venuerank-error-not-scimago = This is not a SCImago export: its header has no Title, Issn and SJR Best Quartile columns.
venuerank-error-not-core = This is not a CORE export: expected rows of id, title, acronym, source, rank.
venuerank-error-wrong-edition = The CORE portal sent { $got } instead of { $want }. The table you had is kept.
venuerank-error-download = The download failed: { $message }. The table you had is kept.
