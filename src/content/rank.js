// Pure functions: parse the SCImago and CORE exports, index them, and match an
// item's venue. No Zotero here, so node can test it (module.exports at the end).
var VenueRankCore = (() => {
	"use strict";

	// Field separators and quotes as RFC 4180; SCImago uses ";" and CORE ",".
	function parseCSV(text, delimiter) {
		let rows = [];
		let row = [];
		let field = "";
		let quoted = false;
		for (let i = 0; i < text.length; i++) {
			let ch = text[i];
			if (quoted) {
				if (ch === '"') {
					if (text[i + 1] === '"') {
						field += '"';
						i++;
					}
					else {
						quoted = false;
					}
				}
				else {
					field += ch;
				}
			}
			else if (ch === '"') {
				quoted = true;
			}
			else if (ch === delimiter) {
				row.push(field);
				field = "";
			}
			else if (ch === "\n" || ch === "\r") {
				if (ch === "\r" && text[i + 1] === "\n") i++;
				row.push(field);
				field = "";
				if (row.length > 1 || row[0] !== "") rows.push(row);
				row = [];
			}
			else {
				field += ch;
			}
		}
		if (field !== "" || row.length) {
			row.push(field);
			rows.push(row);
		}
		return rows;
	}

	// The plugin shows a translated message for each code; node and the log see the English one.
	function fail(code, message, args = {}) {
		return Object.assign(new Error(message), { code, args });
	}

	function stripBOM(text) {
		return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
	}

	function firstLine(text) {
		let end = text.search(/\r?\n/);
		return end === -1 ? text : text.slice(0, end);
	}

	function fold(s) {
		return String(s || "")
			.normalize("NFKD")
			.replace(/[̀-ͯ]/g, "")
			.toLowerCase()
			// Some imports keep the HTML entity: "Computers, Materials &amp; Continua".
			.replace(/&amp;/g, "&")
			.replace(/&/g, " and ");
	}

	function tokens(s) {
		return fold(s).replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
	}

	function normISSNs(s) {
		return (String(s || "").toUpperCase().match(/\d{4}-?\d{3}[\dX]/g) || []).map(x => x.replace("-", ""));
	}

	// ---- SCImago -------------------------------------------------------------

	const QUARTILE_TIER = { Q1: 1, Q2: 2, Q3: 3, Q4: 4 };

	// "Computer Networks and Communications (Q1); Hardware and Architecture (Q2)":
	// each subject category carries its own quartile, the best of which is the badge.
	function parseCategories(raw) {
		return String(raw || "").split(";").map(s => s.trim()).filter(Boolean).map(s => {
			let m = s.match(/^(.*?)\s*\((Q[1-4])\)$/);
			return m ? { name: m[1], quartile: m[2] } : { name: s, quartile: "" };
		});
	}

	function parseSCImago(rawText) {
		let text = stripBOM(rawText);
		let head = firstLine(text);
		let delimiter = (head.match(/;/g) || []).length > (head.match(/,/g) || []).length ? ";" : ",";
		let rows = parseCSV(text, delimiter);
		let header = (rows.shift() || []).map(h => h.trim().toLowerCase());
		let col = name => header.indexOf(name);
		let c = {
			sourceId: col("sourceid"),
			title: col("title"),
			type: col("type"),
			publisher: col("publisher"),
			hIndex: col("h index"),
			issn: col("issn"),
			sjr: col("sjr"),
			quartile: col("sjr best quartile"),
			categories: col("categories"),
		};
		if (c.title < 0 || c.issn < 0 || c.quartile < 0) {
			throw fail("not-scimago", "Not a SCImago export: the header has no Title, Issn and SJR Best Quartile columns.");
		}
		// The year is only in a column name, "Total Docs. (2025)".
		let year = (header.find(h => /^total docs\. \(\d{4}\)$/.test(h)) || "").match(/\d{4}/);
		let cell = (r, i) => (i >= 0 && i < r.length ? r[i].trim() : "");
		let entries = rows.filter(r => r.length > c.quartile).map(r => {
			let q = cell(r, c.quartile).toUpperCase();
			return {
				sourceId: /^\d+$/.test(cell(r, c.sourceId)) ? cell(r, c.sourceId) : "",
				title: cell(r, c.title),
				type: cell(r, c.type),
				publisher: cell(r, c.publisher),
				issns: normISSNs(r[c.issn]),
				sjr: cell(r, c.sjr),
				hIndex: cell(r, c.hIndex),
				quartile: QUARTILE_TIER[q] ? q : "",
				categories: parseCategories(cell(r, c.categories)),
			};
		});
		return { entries, edition: year ? "SCImago " + year[0] : "SCImago" };
	}

	// SCImago tells "Informatica (Slovenia)" from "Informatica (Netherlands)", so the
	// bracket stays in the first key; Scopus writes "Sensors (Switzerland)" for
	// SCImago's "Sensors", so the later keys drop it.
	const PLACE_SUFFIX = / (switzerland|basel|netherlands|germany|slovenia|united kingdom|uk|usa|united states|india|china|poland|japan|italy|france|spain|argentina|brazil|online|print)$/;

	function titleKey(s) {
		return tokens(s).filter(w => w !== "the").join(" ");
	}

	function journalKeys(title) {
		title = String(title || "");
		// "IEEE/ACM Transactions on ..." is one title; "X/X (Print)" is two spellings.
		let parts = title.includes("/") ? [title, ...title.split("/")] : [title];
		let keys = [];
		for (let part of parts) {
			let full = titleKey(part);
			keys.push(full, full.replace(PLACE_SUFFIX, ""), titleKey(part.replace(/\([^)]*\)/g, " ")));
		}
		return [...new Set(keys.filter(Boolean))];
	}

	// ---- CORE ----------------------------------------------------------------

	function coreRank(raw) {
		let r = raw.trim();
		let tier = { "A*": 1, A: 2, B: 3, C: 4 }[r.toUpperCase()];
		if (tier) return { label: r.toUpperCase(), tier };
		let au = r.match(/^australasian\s+([abc])$/i);
		if (au) return { label: "Au " + au[1].toUpperCase(), tier: 5 };
		if (/^national/i.test(r)) return { label: "Nat", tier: 5 };
		return { label: "Unr", tier: 6 };
	}

	function parseCORE(rawText) {
		let rows = parseCSV(stripBOM(rawText), ",");
		// The portal's export has no header: id, title, acronym, source, rank, ...
		// Every row starts with CORE's numeric id, which also keeps out a SCImago file
		// loaded by mistake.
		let entries = rows
			.filter(r => r.length >= 5 && /^\s*\d+\s*$/.test(r[0]) && r[1].trim() && r[4].trim())
			.map(r => ({
				id: r[0].trim(),
				title: r[1].trim(),
				acronym: r[2].trim(),
				source: r[3].trim(),
				rankRaw: r[4].trim(),
				...coreRank(r[4]),
			}));
		if (!entries.length) {
			throw fail("not-core", "Not a CORE export: expected rows of id, title, acronym, source, rank.");
		}
		let sources = [...new Set(entries.map(e => e.source))];
		return { entries, edition: sources.length === 1 ? sources[0] : "CORE" };
	}

	// The editions the CORE portal exports, newest first.
	const CORE_EDITIONS = ["ICORE2026", "CORE2023", "CORE2021", "CORE2020", "CORE2018", "CORE2017", "CORE2014", "CORE2013", "ERA2010"];

	function coreExportURL(edition) {
		if (!CORE_EDITIONS.includes(edition)) throw new Error("Unknown CORE edition: " + edition);
		return `https://portal.core.edu.au/conf-ranks/?search=&by=all&source=${edition}&sort=atitle&page=1&do=Export`;
	}

	// The portal answers an edition it does not know with another table, or with an
	// HTML page: only a CORE export of the edition asked for may replace the stored one.
	function checkCOREDownload(text, edition) {
		let parsed = parseCORE(text);
		if (parsed.edition !== edition) {
			throw fail("wrong-edition", `The CORE portal sent ${parsed.edition} instead of ${edition}.`, { got: parsed.edition, want: edition });
		}
		return parsed;
	}

	// SCImago's "Download data" saves scimagojr 2025.csv, or scimagojr 2025 (1).csv
	// the second time. files: [{ name, mtime }]
	const SCIMAGO_FILE = /^scimagojr.*\.csv$/i;

	function newestFile(files, pattern = SCIMAGO_FILE) {
		let found = files.filter(f => pattern.test(f.name)).sort((a, b) => b.mtime - a.mtime);
		return found.length ? found[0].name : null;
	}

	// Words that say nothing about which conference it is. "conference", "workshop"
	// and "symposium" stay: they tell a conference from its workshop.
	const STOP = new Set([
		"a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "the", "to", "with",
		"proceedings", "proc", "annual", "international", "intl",
		"ieee", "acm", "cvf", "ifip", "usenix", "siam",
	]);
	const ORDINAL_WORD = /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth|fortieth|fiftieth|sixtieth)$/;
	const DECADE_WORD = /^(twenty|thirty|forty|fifty|sixty)$/;
	const YEAR = /^(19|20)\d\d$|^\d\d$/;

	function stem(w) {
		return w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w;
	}

	// Content words of a venue or CORE title, in order.
	function contentWords(text) {
		let ws = tokens(fold(text).replace(/computer society/g, " "));
		return ws
			// ACM's SIG names ("SIGKDD", "SIGSAC") sit in front of the conference's own name.
			.filter(w => !STOP.has(w) && !/^sig[a-z]{2,}$/.test(w) && !/^\d+$/.test(w) && !/^\d+(st|nd|rd|th)$/.test(w))
			.filter(w => !ORDINAL_WORD.test(w) && !DECADE_WORD.test(w))
			.map(stem);
	}

	function acronymKey(s) {
		return fold(s).replace(/[^a-z0-9]/g, "");
	}

	function buildIndex({ scimago, core }) {
		let index = { scimago: null, core: null };
		if (scimago) {
			let byISSN = new Map();
			let byTitle = new Map();
			// SCImago lists journals best first, so the first entry of a shared title wins.
			for (let e of scimago.entries) {
				for (let issn of e.issns) if (!byISSN.has(issn)) byISSN.set(issn, e);
				for (let key of journalKeys(e.title)) if (!byTitle.has(key)) byTitle.set(key, e);
			}
			index.scimago = { edition: scimago.edition, byISSN, byTitle, count: scimago.entries.length };
		}
		if (core) {
			let entries = core.entries.map(e => {
				let seq = contentWords(e.title.replace(/\([^)]*\)/g, " "));
				return { ...e, acr: acronymKey(e.acronym), seq, words: new Set(seq), key: seq.join(" "), workshop: e.title.toLowerCase().includes("workshop") };
			});
			let byAcr = new Map();
			let byKey = new Map();
			for (let e of entries) {
				if (e.acr) byAcr.set(e.acr, [...(byAcr.get(e.acr) || []), e]);
				if (e.key && !byKey.has(e.key)) byKey.set(e.key, e);
			}
			index.core = { edition: core.edition, entries, byAcr, byKey, count: entries.length };
		}
		return index;
	}

	// ---- Matching --------------------------------------------------------------

	// The entry and how it was found: "issn" or "title".
	function findJournal(sj, issn, title) {
		for (let n of normISSNs(issn)) {
			if (sj.byISSN.has(n)) return { entry: sj.byISSN.get(n), how: "issn" };
		}
		for (let key of journalKeys(title)) {
			if (sj.byTitle.has(key)) return { entry: sj.byTitle.get(key), how: "title" };
		}
		return null;
	}

	function matchJournal(sj, issn, title) {
		let found = findJournal(sj, issn, title);
		return found && found.entry;
	}

	// Where in a venue string an acronym can sit: in brackets, or next to a year
	// ("CNS 2022", "CCS '23:", "Asia Ccs 2026"). Each candidate keeps its position:
	// "Aaai 2019 ... Iaai 2019" is AAAI's proceedings, not IAAI's.
	function acronymCandidates(venue) {
		let folded = fold(venue);
		let strong = new Map();
		let all = new Map();
		let add = (map, t, pos) => {
			if (!map.has(t)) map.set(t, pos);
		};
		for (let m of folded.matchAll(/\(([^)]*)\)/g)) {
			for (let t of tokens(m[1])) if (!YEAR.test(t)) add(strong, t, 0);
			let joined = m[1].replace(/\b(19|20)\d\d\b/g, "").replace(/[^a-z0-9]/g, "");
			if (joined) add(strong, joined, 0);
		}
		let ts = tokens(folded);
		let nearYear = i => YEAR.test(ts[i] || "");
		ts.forEach((t, i) => {
			if (YEAR.test(t)) return;
			add(all, t, i);
			if (nearYear(i - 1) || nearYear(i + 1)) add(strong, t, i);
			// "WF-IoT" and "Asia Ccs" are two tokens; their CORE acronyms are one.
			if (i + 1 < ts.length && !YEAR.test(ts[i + 1]) && (nearYear(i - 1) || nearYear(i + 2))) {
				add(strong, t + ts[i + 1], i);
			}
		});
		// A venue that is only an acronym ("CVPR") names the conference outright.
		let named = ts.filter(t => !YEAR.test(t));
		if (named.length === 1) add(strong, named[0], 0);
		for (let [t, pos] of strong) add(all, t, pos);
		return { strong, all };
	}

	const WORKSHOP = /\b(workshops?|wkshps?|wksps?)\b/;

	// "Automated Software Engineering Conference" is "Conference on Automated Software
	// Engineering": the kind of meeting may move, the words of the topic may not.
	const KIND = new Set(["conference", "symposium", "congress", "meeting"]);

	function inOrder(seq, words) {
		let topic = seq.filter(w => !KIND.has(w));
		let i = 0;
		for (let w of words) if (w === topic[i]) i++;
		return i === topic.length;
	}

	// The entry and how it was found: "acronym" or "name".
	function findConference(core, venue) {
		if (!venue || !venue.trim()) return null;
		let words = contentWords(venue.replace(/\([^)]*\)/g, " "));
		let venueSet = new Set(words);
		let { strong, all } = acronymCandidates(venue);
		// A workshop is not ranked as the conference it sits beside.
		let workshop = WORKSHOP.test(fold(venue));
		let best = null;
		let consider = (e, score, how) => {
			if (workshop && !e.workshop) return;
			if (!best || score > best.score || (score === best.score && e.tier < best.entry.tier)) best = { entry: e, score, how };
		};
		let recall = e => (e.words.size ? [...e.words].filter(w => venueSet.has(w)).length / e.words.size : 0);
		// Acronyms beside a year ("... Compsac 2026") are not title words.
		let titleWords = new Set([...venueSet].filter(w => !strong.has(w)));

		for (let [acr, pos] of all) {
			let isStrong = strong.has(acr);
			for (let e of core.byAcr.get(acr) || []) {
				let r = recall(e);
				// "NETWORKING" is also a word of its own title, so any networking venue has it.
				let titleWord = e.words.has(stem(acr)) && e.words.size > 1;
				// "ACL 2024" or "EMNLP Findings 2023" leave few title words to compare. An
				// acronym beside a year is still checked against the title: "SMC '19: ...
				// Moroccan Classification Society" is not IEEE SMC.
				let ok = isStrong
					? r >= 0.34 || titleWords.size <= 2
					: acr.length >= 3 && r >= 0.6 && !titleWord;
				// The longer acronym is the more specific one: "Asia Ccs 2026" is AsiaCCS, not CCS.
				if (ok) consider(e, 3 + 0.4 * r + (isStrong ? 0.5 : 0) - 0.03 * Math.min(pos, 15) + 0.03 * Math.min(acr.length, 8), "acronym");
			}
		}
		let key = words.filter(w => !strong.has(w)).join(" ");
		if (core.byKey.has(key)) consider(core.byKey.get(key), 3.5, "name");
		if (!best) {
			for (let e of core.entries) {
				if (e.seq.length < 2 || recall(e) < 1 || !inOrder(e.seq, words)) continue;
				let precision = e.words.size / titleWords.size;
				if (precision >= 0.85) consider(e, 2 + precision, "name");
			}
		}
		return best && { entry: best.entry, how: best.how };
	}

	function matchConference(core, venue) {
		let found = findConference(core, venue);
		return found && found.entry;
	}

	const JOURNAL_TYPES = new Set(["journalArticle", "magazineArticle"]);
	const CONFERENCE_TYPES = new Set(["conferencePaper", "bookSection"]);

	function rankable(itemType) {
		return JOURNAL_TYPES.has(itemType) || CONFERENCE_TYPES.has(itemType);
	}

	function sjrResult(e, edition, how) {
		let q = e.quartile;
		let categories = e.categories.map(c => c.name + (c.quartile ? ` (${c.quartile})` : "")).join("; ");
		return {
			kind: "sjr",
			label: q || "SJR",
			tier: q ? QUARTILE_TIER[q] : 5,
			venue: e.title,
			edition,
			how,
			detail: `${edition}: ${e.title}` + (q ? `, ${q}` : ", no quartile") + (e.sjr ? `, SJR ${e.sjr}` : "")
				+ (categories ? `\n${categories}` : ""),
			sjr: e,
			url: e.sourceId ? `https://www.scimagojr.com/journalsearch.php?q=${e.sourceId}&tip=sid` : "",
		};
	}

	function coreResult(e, how) {
		return {
			kind: "core",
			label: e.label,
			tier: e.tier,
			venue: e.title,
			edition: e.source,
			how,
			detail: `${e.source}: ${e.acronym ? e.acronym + ", " : ""}${e.title}, ${e.rankRaw}`,
			core: e,
			url: e.id ? `https://portal.core.edu.au/conf-ranks/${e.id}/` : "",
		};
	}

	// Lines of the Extra field that overrule the matching: "CORE: ICSE",
	// "SJR: 2327-4662" or "SJR: <exact journal title>", and "Rank: none".
	function parsePins(extra) {
		let line = re => ((extra || "").match(re) || [])[1] || null;
		return {
			none: /^Rank:\s*none\s*$/im.test(extra || ""),
			core: line(/^CORE:\s*(\S+)\s*$/im),
			sjr: line(/^SJR:\s*(\S.*?)\s*$/im),
		};
	}

	function pinnedJournal(sj, pin) {
		let issns = normISSNs(pin);
		if (issns.length) return issns.map(n => sj.byISSN.get(n)).find(Boolean) || null;
		return sj.byTitle.get(titleKey(pin)) || null;
	}

	// fields: itemType, ISSN, publicationTitle, proceedingsTitle, conferenceName, bookTitle, extra
	function matchItem(index, fields, options = {}) {
		let { itemType } = fields;
		if (!rankable(itemType)) return null;
		let core = index.core;
		let sj = index.scimago;

		let pins = parsePins(fields.extra);
		if (pins.none) return null;
		if (pins.core && core) {
			let e = (core.byAcr.get(acronymKey(pins.core)) || [])[0];
			if (e) return coreResult(e, "pinned");
		}
		if (pins.sjr && sj) {
			let e = pinnedJournal(sj, pins.sjr);
			if (e) return sjrResult(e, sj.edition, "pinned");
		}

		let venues = JOURNAL_TYPES.has(itemType)
			? [fields.publicationTitle]
			: [fields.proceedingsTitle, fields.conferenceName, fields.bookTitle, fields.publicationTitle];
		venues = venues.filter(v => v && v.trim());

		if (JOURNAL_TYPES.has(itemType) && sj) {
			let found = findJournal(sj, fields.ISSN, fields.publicationTitle);
			if (found) return sjrResult(found.entry, sj.edition, found.how);
		}
		// Some imports file a conference paper as a journal article ("CVPR 2024"), so both look in CORE.
		if (core) {
			for (let v of venues) {
				let found = findConference(core, v);
				if (found) return coreResult(found.entry, found.how);
			}
		}
		if (CONFERENCE_TYPES.has(itemType) && sj && options.proceedingsInSCImago !== false) {
			for (let v of venues) {
				let found = findJournal(sj, fields.ISSN, v);
				if (found) return sjrResult(found.entry, sj.edition, found.how);
			}
		}
		return null;
	}

	// ---- Tags and counts -------------------------------------------------------

	function tagFor(rank) {
		if (rank.kind === "sjr") return "SJR " + (rank.tier <= 4 ? rank.label : "indexed");
		return "CORE " + rank.label;
	}

	// Only the tags tagFor writes: "CORE concepts" or "SJR notes" are the user's own.
	const RANK_TAG = /^(SJR (Q[1-4]|indexed)|CORE (A\*|A|B|C|Au [ABC]|Nat|Unr))$/;

	function isRankTag(tag) {
		return RANK_TAG.test(tag);
	}

	// "unranked": a venue found without a rank (no quartile, CORE Unranked, national,
	// Australasian). "unmatched": a journal or conference paper with no venue found.
	// "other": item types that never get a rank (preprints, books, theses).
	const BUCKETS = ["Q1", "Q2", "Q3", "Q4", "A*", "A", "B", "C", "unranked", "unmatched", "other"];

	function bucketOf(itemType, rank) {
		if (!rankable(itemType)) return "other";
		if (!rank) return "unmatched";
		return rank.tier <= 4 ? rank.label : "unranked";
	}

	// items: [{ itemType, rank }]
	function summarize(items) {
		let counts = Object.fromEntries(BUCKETS.map(b => [b, 0]));
		for (let { itemType, rank } of items) counts[bucketOf(itemType, rank)]++;
		return { counts, total: items.length };
	}

	// The column's data is one string, so the item tree sorts by it: tier first.
	function encodeCell(result) {
		if (!result) return "";
		return [result.tier, result.label, result.kind, result.detail.replace(/\|/g, "/")].join("|");
	}

	function decodeCell(data) {
		if (!data) return null;
		let [tier, label, kind, ...rest] = data.split("|");
		return { tier: Number(tier), label, kind, detail: rest.join("|") };
	}

	return {
		parseCSV, parseSCImago, parseCategories, parseCORE, buildIndex, matchItem, matchConference, matchJournal,
		contentWords, journalKeys, normISSNs, encodeCell, decodeCell, parsePins, rankable,
		tagFor, isRankTag, BUCKETS, bucketOf, summarize,
		CORE_EDITIONS, coreExportURL, checkCOREDownload, newestFile,
	};
})();

if (typeof module !== "undefined") module.exports = VenueRankCore;
