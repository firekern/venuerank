import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const C = require("../src/content/rank.js");

const fixture = name => readFileSync(new URL(`fixtures/${name}`, import.meta.url), "utf8");
const SCIMAGO = fixture("scimago.csv");
const CORE = fixture("core.csv");

const index = C.buildIndex({ scimago: C.parseSCImago(SCIMAGO), core: C.parseCORE(CORE) });

const journal = (publicationTitle, ISSN = "") => C.matchItem(index, { itemType: "journalArticle", publicationTitle, ISSN });
const conf = (proceedingsTitle, extra = "") => C.matchItem(index, { itemType: "conferencePaper", proceedingsTitle, extra });
const coreOf = venue => C.matchConference(index.core, venue)?.acronym;

test("SCImago: ; separated, quoted ISSN lists, the year from a column name", () => {
	let s = C.parseSCImago(SCIMAGO);
	assert.equal(s.entries.length, 7);
	assert.equal(s.edition, "SCImago 2025");
	assert.deepEqual(s.entries[3].issns, ["18543871", "03505596"]);
	assert.equal(s.entries[6].quartile, "");
});

test("a file of the wrong kind is refused, not read as zero rows", () => {
	assert.throws(() => C.parseSCImago(CORE), { code: "not-scimago", message: /Not a SCImago export/ });
	assert.throws(() => C.parseCORE(SCIMAGO), { code: "not-core", message: /Not a CORE export/ });
});

test("CORE: no header, ranks as labels and tiers", () => {
	let c = C.parseCORE("﻿" + CORE);
	assert.equal(c.edition, "ICORE2026");
	let by = Object.fromEntries(c.entries.map(e => [e.acronym, [e.label, e.tier]]));
	assert.deepEqual(by.ICSE, ["A*", 1]);
	assert.deepEqual(by.COMPSAC, ["B", 3]);
	assert.deepEqual(by.SAM, ["Au B", 5]);
	assert.deepEqual(by.AM, ["Nat", 5]);
});

test("journals by ISSN, with or without the hyphen", () => {
	assert.equal(journal("Whatever", "2327-4662").label, "Q1");
	assert.equal(journal("", "1854-3871").venue, "Informatica (Slovenia)");
});

test("journals by title as Scopus and Crossref write it", () => {
	assert.equal(journal("IEEE Internet of Things Journal").label, "Q1");
	assert.equal(journal("Sensors (Switzerland)").venue, "Sensors");
	assert.equal(journal("Sensors Switzerland").venue, "Sensors");
	assert.equal(journal("Informatica Slovenia").venue, "Informatica (Slovenia)");
	assert.equal(journal("IEEE ACM Transactions on Audio Speech and Language Processing").label, "Q1");
	assert.equal(journal("Computers, Materials &amp; Continua").label, "Q2");
	assert.equal(journal("Journal of Something Unknown"), null);
});

test("conferences by acronym in brackets or beside a year", () => {
	assert.equal(coreOf("IEEE INFOCOM 2023 - IEEE Conference on Computer Communications"), "INFOCOM");
	assert.equal(coreOf("Proceedings 2026 IEEE 50th Annual Computers Software and Applications Conference Compsac 2026"), "COMPSAC");
	assert.equal(coreOf("ACM SIGSAC Conference on Computer and Communications Security (CCS)"), "CCS");
	assert.equal(coreOf("CVPR 2024 (Oral)"), "CVPR");
	assert.equal(coreOf("CVPR"), "CVPR");
});

test("conferences by name, whatever the ordinal, year and publisher", () => {
	assert.equal(coreOf("Proceedings of the 45th International Conference on Software Engineering"), "ICSE");
	assert.equal(coreOf("Proceedings of the IEEE Computer Society Conference on Computer Vision and Pattern Recognition"), "CVPR");
	assert.equal(coreOf("Proceedings of the 39th IEEE/ACM International Conference on Automated Software Engineering"), "ASE");
});

test("a conference with the same words in another order is another conference", () => {
	assert.equal(coreOf("4th IEEE International Conference on Mobile Networks and Wireless Communications"), undefined);
});

test("a longer name that contains a ranked one is not that conference", () => {
	assert.equal(coreOf("International Conference on Software Engineering and Knowledge Engineering"), undefined);
});

test("an acronym that is also a word of its title does not catch every venue with that word", () => {
	assert.equal(coreOf("IEEE Wireless Communications and Networking Conference"), undefined);
	assert.equal(coreOf("IFIP Networking Conference (IFIP Networking)"), "NETWORKING");
});

test("an acronym beside a year must still agree with the title", () => {
	assert.equal(coreOf("SMC '19: The Second Conference of the Moroccan Classification Society"), undefined);
});

test("joined acronyms and the first of several", () => {
	assert.equal(coreOf("Asia Ccs 2026 Proceedings of the 21st ACM Asia Conference on Computer and Communications Security"), "AsiaCCS");
	assert.equal(coreOf("33rd Aaai Conference on Artificial Intelligence Aaai 2019 31st Innovative Applications of Artificial Intelligence Conference Iaai 2019"), "AAAI");
});

test("a workshop does not get the rank of its conference", () => {
	assert.equal(coreOf("IEEE International Conference on Pervasive Computing and Communications Workshops (PerCom Workshops)"), undefined);
	assert.equal(coreOf("IEEE International Conference on Pervasive Computing and Communications (PerCom)"), "PerCom");
});

test("item types: preprints have no rank, a journal article named like a conference finds CORE", () => {
	assert.equal(C.matchItem(index, { itemType: "preprint", publicationTitle: "CVPR 2024" }), null);
	let r = journal("CVPR 2024");
	assert.equal(r.kind, "core");
	assert.equal(r.label, "A*");
});

test("a conference without a CORE rank falls back to SCImago's proceedings, unless turned off", () => {
	let venue = "Proceedings IEEE Military Communications Conference MILCOM";
	assert.equal(conf(venue).kind, "sjr");
	assert.equal(conf(venue).label, "SJR");
	assert.equal(C.matchItem(index, { itemType: "conferencePaper", proceedingsTitle: venue }, { proceedingsInSCImago: false }), null);
});

test("a CORE: line in Extra pins the conference", () => {
	assert.equal(conf("Some Proceedings Nobody Can Match", "tex.x: y\nCORE: icse").label, "A*");
});

test("the cell string sorts by tier and survives a | in the detail", () => {
	let cells = [journal("Sensors"), conf("CVPR 2024"), journal("Informatica Slovenia")].map(C.encodeCell);
	assert.deepEqual([...cells].sort().map(c => C.decodeCell(c).label), ["A*", "Q2", "Q3"]);
	let odd = C.encodeCell({ tier: 1, label: "Q1", kind: "sjr", detail: "a|b" });
	assert.equal(C.decodeCell(odd).detail, "a/b");
	assert.equal(C.encodeCell(null), "");
});

test("SCImago: the source id, the H-index and every category with its own quartile", () => {
	let iot = C.parseSCImago(SCIMAGO).entries[0];
	assert.equal(iot.sourceId, "1");
	assert.equal(iot.hIndex, "150");
	assert.equal(iot.publisher, "IEEE");
	assert.deepEqual(iot.categories.map(c => c.quartile), ["Q1", "Q1", "Q1"]);
	assert.equal(iot.categories[1].name, "Hardware and Architecture");
});

test("categories: a quartile per category, and a category without one", () => {
	assert.deepEqual(C.parseCategories("Computer Networks and Communications (Q1); Hardware and Architecture (Q2)"), [
		{ name: "Computer Networks and Communications", quartile: "Q1" },
		{ name: "Hardware and Architecture", quartile: "Q2" },
	]);
	assert.deepEqual(C.parseCategories("Computer Networks"), [{ name: "Computer Networks", quartile: "" }]);
	// Brackets that are part of the name are not a quartile.
	assert.deepEqual(C.parseCategories("Medicine (miscellaneous) (Q4)"), [{ name: "Medicine (miscellaneous)", quartile: "Q4" }]);
	assert.deepEqual(C.parseCategories(""), []);
});

test("a SCImago file without the optional columns still loads", () => {
	let s = C.parseSCImago("Title;Issn;SJR Best Quartile\nSensors;14248220;Q2\n");
	assert.deepEqual(s.entries[0], { sourceId: "", title: "Sensors", type: "", publisher: "", issns: ["14248220"], sjr: "", hIndex: "", quartile: "Q2", categories: [] });
	assert.equal(C.matchItem(C.buildIndex({ scimago: s }), { itemType: "journalArticle", publicationTitle: "Sensors" }).url, "");
});

test("CORE: each row keeps the portal's id", () => {
	let icse = C.parseCORE(CORE).entries.find(e => e.acronym === "ICSE");
	assert.equal(icse.id, "1209");
});

test("a result says how it matched, its edition and the venue's page", () => {
	let byISSN = journal("Whatever", "2327-4662");
	assert.equal(byISSN.how, "issn");
	assert.equal(byISSN.edition, "SCImago 2025");
	assert.equal(byISSN.sjr.hIndex, "150");
	assert.equal(byISSN.url, "https://www.scimagojr.com/journalsearch.php?q=1&tip=sid");
	assert.equal(journal("Sensors (Switzerland)").how, "title");
	let icse = conf("Proceedings of the 45th International Conference on Software Engineering");
	assert.equal(icse.how, "name");
	assert.equal(icse.edition, "ICORE2026");
	assert.equal(icse.core.acronym, "ICSE");
	assert.equal(icse.url, "https://portal.core.edu.au/conf-ranks/1209/");
	assert.equal(conf("CVPR 2024").how, "acronym");
	assert.equal(conf("Anything", "CORE: ICSE").how, "pinned");
});

test("the Extra field: CORE, SJR and Rank lines", () => {
	assert.deepEqual(C.parsePins("tex.x: y\nCORE: icse\nSJR: IEEE Internet of Things Journal \nRank: None"),
		{ none: true, core: "icse", sjr: "IEEE Internet of Things Journal" });
	assert.deepEqual(C.parsePins(""), { none: false, core: null, sjr: null });
	assert.deepEqual(C.parsePins(undefined), { none: false, core: null, sjr: null });
	// "Rank: none" must be the whole line.
	assert.equal(C.parsePins("Rank: none of the above").none, false);
});

test("an SJR: line in Extra pins the journal by ISSN or by exact title", () => {
	let byISSN = journal("A Title That Matches Nothing");
	assert.equal(byISSN, null);
	let pinned = C.matchItem(index, { itemType: "journalArticle", publicationTitle: "Sensors", extra: "SJR: 1854-3871" });
	assert.equal(pinned.venue, "Informatica (Slovenia)");
	assert.equal(pinned.how, "pinned");
	let byTitle = C.matchItem(index, { itemType: "journalArticle", publicationTitle: "Sensors", extra: "SJR: Informatica (Netherlands)" });
	assert.equal(byTitle.venue, "Informatica (Netherlands)");
	// Also for a conference paper: its proceedings may be a SCImago series.
	let proc = C.matchItem(index, { itemType: "conferencePaper", proceedingsTitle: "CVPR 2024", extra: "SJR: IEEE Internet of Things Journal" });
	assert.equal(proc.kind, "sjr");
	// A pin that finds nothing leaves the normal matching in place.
	assert.equal(C.matchItem(index, { itemType: "journalArticle", publicationTitle: "Sensors", extra: "SJR: 0000-0000" }).venue, "Sensors");
});

test("Rank: none in Extra hides the badge, whatever else matches or is pinned", () => {
	assert.equal(C.matchItem(index, { itemType: "journalArticle", publicationTitle: "Sensors", extra: "Rank: none" }), null);
	assert.equal(conf("CVPR 2024", "CORE: ICSE\nrank:NONE"), null);
});

test("rank tags: one per rank, and only those count as rank tags", () => {
	assert.equal(C.tagFor(journal("Sensors")), "SJR Q2");
	assert.equal(C.tagFor(conf("Proceedings IEEE Military Communications Conference MILCOM")), "SJR indexed");
	assert.equal(C.tagFor(conf("CVPR 2024")), "CORE A*");
	for (let tag of ["SJR Q1", "SJR Q4", "SJR indexed", "CORE A*", "CORE A", "CORE C", "CORE Au B", "CORE Nat", "CORE Unr"]) {
		assert.ok(C.isRankTag(tag), tag);
	}
	for (let tag of ["CORE concepts", "SJR notes", "SJR Q5", "core A", "CORE A* ", "Q1"]) {
		assert.ok(!C.isRankTag(tag), tag);
	}
});

test("a collection summary counts every item in one bucket", () => {
	let items = [
		{ itemType: "journalArticle", rank: journal("IEEE Internet of Things Journal") },
		{ itemType: "journalArticle", rank: journal("Sensors") },
		{ itemType: "journalArticle", rank: journal("Sensors Switzerland") },
		{ itemType: "conferencePaper", rank: conf("CVPR 2024") },
		{ itemType: "conferencePaper", rank: conf("Compsac 2026") },
		{ itemType: "conferencePaper", rank: conf("Proceedings IEEE Military Communications Conference MILCOM") },
		{ itemType: "conferencePaper", rank: C.matchItem(index, { itemType: "conferencePaper", proceedingsTitle: "x", extra: "CORE: SAM" }) },
		{ itemType: "journalArticle", rank: journal("Journal of Something Unknown") },
		{ itemType: "preprint", rank: null },
	];
	let { counts, total } = C.summarize(items);
	assert.equal(total, 9);
	assert.deepEqual(counts, { Q1: 1, Q2: 2, Q3: 0, Q4: 0, "A*": 1, A: 0, B: 1, C: 0, unranked: 2, unmatched: 1, other: 1 });
	assert.deepEqual(Object.keys(counts), C.BUCKETS);
	assert.equal(C.summarize([]).total, 0);
});

test("CORE download: one URL per portal edition, and only those", () => {
	assert.equal(C.CORE_EDITIONS[0], "ICORE2026");
	assert.equal(C.coreExportURL("ICORE2026"),
		"https://portal.core.edu.au/conf-ranks/?search=&by=all&source=ICORE2026&sort=atitle&page=1&do=Export");
	assert.match(C.coreExportURL("ERA2010"), /source=ERA2010&/);
	assert.throws(() => C.coreExportURL("CORE2099"), /Unknown CORE edition/);
	assert.throws(() => C.coreExportURL("ICORE2026&do=Delete"), /Unknown CORE edition/);
});

test("CORE download: refused unless it is the edition asked for", () => {
	assert.equal(C.checkCOREDownload(CORE, "ICORE2026").entries.length, 15);
	assert.throws(() => C.checkCOREDownload(CORE, "CORE2023"),
		{ code: "wrong-edition", args: { got: "ICORE2026", want: "CORE2023" }, message: /sent ICORE2026 instead of CORE2023/ });
	assert.throws(() => C.checkCOREDownload("<!DOCTYPE html><html>Login</html>", "ICORE2026"), /Not a CORE export/);
	assert.throws(() => C.checkCOREDownload("", "ICORE2026"), /Not a CORE export/);
});

test("the newest SCImago export in a folder, whatever the browser called the copy", () => {
	let files = [
		{ name: "scimagojr 2024.csv", mtime: 100 },
		{ name: "scimagojr 2025 (1).csv", mtime: 300 },
		{ name: "report.csv", mtime: 900 },
		{ name: "scimagojr 2025.xlsx", mtime: 800 },
		{ name: "SCImagoJR 2025.csv", mtime: 200 },
	];
	assert.equal(C.newestFile(files), "scimagojr 2025 (1).csv");
	assert.equal(C.newestFile(files.filter(f => !f.name.includes("(1)"))), "SCImagoJR 2025.csv");
	assert.equal(C.newestFile([{ name: "report.csv", mtime: 1 }]), null);
	assert.equal(C.newestFile([]), null);
});

// The real exports, when VENUERANK_DATA points at a folder holding scimagojr_*.csv and CORE.csv.
const data = process.env.VENUERANK_DATA;
test("the real SCImago and CORE exports", { skip: !data || !existsSync(data) }, () => {
	let { readdirSync } = require("node:fs");
	let sj = readdirSync(data).find(f => /^scimagojr.*\.csv$/i.test(f));
	let real = C.buildIndex({
		scimago: C.parseSCImago(readFileSync(`${data}/${sj}`, "utf8")),
		core: C.parseCORE(readFileSync(`${data}/CORE.csv`, "utf8")),
	});
	assert.ok(real.scimago.count > 20000);
	assert.ok(real.core.count > 500);
	let r = C.matchItem(real, { itemType: "journalArticle", publicationTitle: "IEEE Internet of Things Journal" });
	assert.equal(r.label, "Q1");
	assert.equal(C.matchItem(real, { itemType: "conferencePaper", proceedingsTitle: "NeurIPS 2023" }).label, "A*");
});
