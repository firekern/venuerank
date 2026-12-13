## Venue Rank: ogni testo che l'utente vede. Stessi id di en-US/venuerank.ftl.

venuerank-name = Venue Rank
venuerank-column = Rank

## Elenco dei documenti e menu delle collezioni

venuerank-menu-tag =
    .label = Aggiungi tag di ranking (SJR / CORE)
venuerank-menu-untag =
    .label = Togli i tag di ranking
venuerank-menu-summary =
    .label = Riepilogo Venue Rank

venuerank-tags-title = Tag di ranking
venuerank-tags-done = Tag aggiunti a { $tagged } documenti su { $total }; gli altri { $untagged } non hanno un ranking.
venuerank-untag-done = { $count ->
        [one] Tag di ranking tolti da un documento.
       *[other] Tag di ranking tolti da { $count } documenti.
    }
venuerank-tags-failed = Non è stato possibile aggiungere i tag: { $message }
venuerank-load-first = Prima carica la classifica SCImago o CORE: Impostazioni → Venue Rank.

venuerank-summary-title = Venue Rank: { $name }
venuerank-summary-journals = Riviste: Q1 { $q1 } · Q2 { $q2 } · Q3 { $q3 } · Q4 { $q4 }
venuerank-summary-conferences = Conferenze: A* { $astar } · A { $a } · B { $b } · C { $c }
venuerank-summary-rest = Senza ranking { $unranked } · Sede non trovata { $unmatched } · Altri tipi { $other }
venuerank-summary-total = { $total ->
        [one] Un documento
       *[other] { $total } documenti
    } in questa collezione.

## Tooltip del badge

venuerank-no-quartile = senza quartile

## Sezione nel pannello del documento

venuerank-section-header =
    .label = Venue Rank
venuerank-section-sidenav =
    .tooltiptext = Venue Rank
venuerank-pane-edition = Edizione
venuerank-pane-sjr = SJR
venuerank-pane-hindex = H-index
venuerank-pane-issn = ISSN
venuerank-pane-publisher = Editore
venuerank-pane-acronym = Sigla
venuerank-pane-rank = Fascia CORE
venuerank-pane-matched = Trovata tramite
venuerank-pane-categories = Aree tematiche
venuerank-pane-open-scimago = Apri su SCImago
venuerank-pane-open-core = Apri sul portale CORE
venuerank-how-issn = ISSN
venuerank-how-title = titolo della rivista
venuerank-how-acronym = sigla della conferenza
venuerank-how-name = nome della conferenza
venuerank-how-pinned = una riga in Extra
venuerank-pane-no-tables = Nessuna classifica caricata. Carica SCImago o CORE da Impostazioni → Venue Rank.
venuerank-pane-open-settings = Apri le Impostazioni
venuerank-pane-not-rankable = Venue Rank classifica articoli di rivista e articoli di conferenza, non questo tipo di documento.
venuerank-pane-hidden = Nascosto dalla riga “Rank: none” in Extra.
venuerank-pane-unmatched = Nessuna sede trovata nelle classifiche caricate.
venuerank-pane-pin-hint = Per fissare la sede aggiungi in Extra una riga “CORE: <sigla>” o “SJR: <ISSN o titolo della rivista>”; con “Rank: none” il badge sparisce.

## Impostazioni

venuerank-pref-scimago-title = Classifica delle riviste SCImago
venuerank-pref-scimago-how = SCImago fa scaricare la sua tabella solo da un browser. Apri SCImago, fai clic su Download data, poi torna qui e scegli Importa da Download.
venuerank-pref-open-scimago = Apri SCImago
venuerank-pref-import-downloads = Importa da Download
venuerank-pref-no-download = Nessun file scimagojr*.csv in { $dir }. Scegli il file a mano.
venuerank-pref-core-title = Classifica delle conferenze CORE
venuerank-pref-core-how = Scegli un'edizione e fai clic su Scarica: Venue Rank la prende dal portale CORE.
venuerank-pref-edition = Edizione
venuerank-pref-download = Scarica
venuerank-pref-downloading = Scarico { $edition } dal portale CORE…
venuerank-pref-load = Carica CSV…
venuerank-pref-remove = Rimuovi
venuerank-pref-choose = Scegli il CSV di { $name }
venuerank-pref-not-loaded = Non caricata.
venuerank-pref-status-journals = { $edition }: { $count } riviste e atti
venuerank-pref-status-conferences = { $edition }: { $count } conferenze
venuerank-pref-from-file = da { $file }, caricata il { $date }.
venuerank-pref-from-portal = scaricata dal portale CORE il { $date }.
venuerank-pref-shown-title = Come vengono mostrati i ranking
venuerank-pref-shown-column = La colonna Rank mostra Q1–Q4 per le riviste (SCImago) e A*, A, B, C per le conferenze (CORE). Passa sopra un badge per vedere la sede trovata; i dettagli sono nella sezione Venue Rank del pannello del documento.
venuerank-pref-shown-tags = Seleziona dei documenti, clic destro, Aggiungi tag di ranking: ognuno riceve un tag come SJR Q1 o CORE A*. Dai un colore a quei tag nel selettore dei tag e li vedrai come pallini ovunque, anche nelle app di Zotero per smartphone.
venuerank-pref-shown-pins = Sede sbagliata? Aggiungi nel campo Extra del documento una riga CORE: <sigla> o SJR: <ISSN o titolo>, oppure Rank: none per nasconderne il badge.
venuerank-pref-proceedings = Se una conferenza non ha una fascia CORE, mostra il quartile SCImago dei suoi atti
venuerank-pref-autotag = Aggiungi in automatico il tag di ranking ai documenti nuovi e modificati

## Errori

venuerank-error-not-scimago = Questo non è un export di SCImago: nell'intestazione mancano le colonne Title, Issn e SJR Best Quartile.
venuerank-error-not-core = Questo non è un export di CORE: mi aspettavo righe con id, titolo, sigla, edizione, fascia.
venuerank-error-wrong-edition = Il portale CORE ha mandato { $got } invece di { $want }. La tabella che avevi resta.
venuerank-error-download = Il download non è riuscito: { $message }. La tabella che avevi resta.
