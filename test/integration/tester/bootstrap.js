// Runs inside the throwaway Zotero that test/integration/run.sh starts: drives Venue
// Rank, saves screenshots and results.json, then quits Zotero.

var results = { checks: [], errors: [] };
var outDir;
var fixtures;

function check(name, ok, detail) {
	results.checks.push({ name, ok: !!ok, detail: detail === undefined ? null : detail });
	Zotero.debug("[vr-tester] " + (ok ? "PASS " : "FAIL ") + name + (detail !== undefined ? " — " + JSON.stringify(detail) : ""));
}

function skip(name, reason) {
	results.checks.push({ name, ok: true, skipped: reason, detail: null });
	Zotero.debug("[vr-tester] SKIP " + name + " — " + reason);
}

async function waitFor(fn, label, timeout = 30000) {
	let start = Date.now();
	while (Date.now() - start < timeout) {
		let value = await fn();
		if (value) return value;
		await Zotero.Promise.delay(150);
	}
	throw new Error("Timed out waiting for " + label);
}

async function snapshot(win, name, el, bottom) {
	let rect = el ? el.getBoundingClientRect() : { x: 0, y: 0, width: win.innerWidth, height: win.innerHeight };
	// Cut at a given bottom edge, so a short list is not followed by empty space.
	if (bottom) rect = { x: rect.x, y: rect.y, width: rect.width, height: Math.min(rect.height, bottom - rect.y) };
	let scale = 2;
	let canvas = win.document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
	canvas.width = Math.ceil(rect.width * scale);
	canvas.height = Math.ceil(rect.height * scale);
	let ctx = canvas.getContext("2d");
	ctx.scale(scale, scale);
	ctx.drawWindow(win, rect.x, rect.y, rect.width, rect.height, "rgb(255,255,255)");
	let blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
	await IOUtils.write(PathUtils.join(outDir, name + ".png"), new Uint8Array(await blob.arrayBuffer()));
}

function env(name) {
	return Components.classes["@mozilla.org/process/environment;1"]
		.getService(Components.interfaces.nsIEnvironment).get(name);
}

const AUTHORS = [["Ada", "Rossi"], ["Wei", "Zhang"], ["Priya", "Natarajan"], ["Lukas", "Becker"], ["Sofia", "Marino"], ["Tomás", "Ortega"], ["Hana", "Kobayashi"], ["Omar", "Haddad"]];

const ITEMS = [
	["journalArticle", "Deep learning for intrusion detection in IoT networks", { publicationTitle: "IEEE Internet of Things Journal" }, "SJR Q1"],
	["journalArticle", "A lightweight anomaly detector for wearable sensors", { publicationTitle: "Sensors (Switzerland)" }, "SJR Q2"],
	["journalArticle", "Federated learning on medical devices", { publicationTitle: "Informatica", ISSN: "1854-3871" }, "SJR Q3"],
	["conferencePaper", "Testing deep learning libraries", { proceedingsTitle: "Proceedings of the 45th International Conference on Software Engineering" }, "CORE A*"],
	["conferencePaper", "Attacks on smart home hubs", { proceedingsTitle: "ACM SIGSAC Conference on Computer and Communications Security (CCS)" }, "CORE A*"],
	["conferencePaper", "Scheduling IoT firmware updates", { proceedingsTitle: "Proceedings 2026 IEEE 50th Annual Computers Software and Applications Conference Compsac 2026" }, "CORE B"],
	["conferencePaper", "Edge caching for pervasive health", { proceedingsTitle: "IEEE International Conference on Pervasive Computing and Communications Workshops (PerCom Workshops)" }, null],
	["preprint", "A survey of IoMT datasets", { repository: "arXiv" }, null],
	// Pinned through Extra: a journal whose title matches nothing, and a badge turned off.
	["journalArticle", "Energy-aware routing for sensor meshes", { publicationTitle: "Informatica: An International Journal", extra: "SJR: 1854-3871" }, "SJR Q3"],
	["journalArticle", "Privacy budgets in smart homes", { publicationTitle: "IEEE Internet of Things Journal", extra: "Rank: none" }, null],
];

async function makeItem(type, title, fields, i) {
	let item = new Zotero.Item(type);
	item.setField("title", title);
	for (let [k, v] of Object.entries(fields)) item.setField(k, v);
	let [firstName, lastName] = AUTHORS[i % AUTHORS.length];
	item.setCreators([{ firstName, lastName, creatorType: "author" }]);
	item.setField("date", String(2022 + (i % 4)));
	await item.saveTx();
	return item;
}

function rankTags(item) {
	return item.getTags().map(t => t.tag).filter(t => VenueRankCoreOf().isRankTag(t));
}

// rank.js lives in the plugin's scope; the plugin hands it out with itself.
function VenueRankCoreOf() {
	return Zotero.VenueRank.core;
}


async function showInItemPane(win, VR, item) {
	await win.ZoteroPane.selectItem(item.id);
	let details = await waitFor(() => win.document.querySelector("#zotero-item-pane item-details"), "the item pane");
	// The section is the last one, and Zotero renders a section once it is in view:
	// scrolled to, as a click on its side-nav icon does.
	await waitFor(() => details.getEnabledPane(VR.sectionID), "the section in the item pane", 15000);
	await details.scrollToPane(VR.sectionID, "instant");
	let body = await waitFor(() => {
		// The pane id holds backslashes, so a [data-pane=…] selector would not find it.
		let b = details.getEnabledPane(VR.sectionID)?.querySelector(".venuerank-pane");
		return b && b.childElementCount && b;
	}, "the Venue Rank section", 15000).catch(e => {
		let pane = details.getEnabledPane(VR.sectionID);
		throw new Error(e.message + ": " + (pane ? pane.outerHTML.slice(0, 1500) : "no pane"));
	});
	await Zotero.Promise.delay(400);
	return body;
}

async function run() {
	outDir = Zotero.Prefs.get("extensions.venuerank-tester.outDir", true);
	fixtures = Zotero.Prefs.get("extensions.venuerank-tester.fixtures", true);
	let italian = (Zotero.Prefs.get("intl.locale.requested", true) || "").startsWith("it");
	let headless = env("MOZ_HEADLESS") === "1";
	try {
		let VR = await waitFor(() => Zotero.VenueRank, "Venue Rank startup");
		// Zotero.VenueRank is set before startup awaits the column, the section and the
		// menus; a slow Zotero (8 in CI) let the checks below run in between.
		await waitFor(() => VR.columnKey && VR.sectionID
			&& Zotero.getMainWindow()?.document.getElementById("venuerank-tag-items"), "the end of startup").catch(() => null);
		let C = VenueRankCoreOf();
		let win = await waitFor(() => {
			let w = Zotero.getMainWindow();
			return w && w.ZoteroPane && w.ZoteroPane.itemsView && w;
		}, "the main window");
		// One size for every run, so the README screenshots line up.
		if (!headless) {
			win.resizeTo(1400, 660);
			await Zotero.Promise.delay(500);
		}
		check("the Rank column is registered", VR.columnKey && Zotero.ItemTreeManager.isCustomColumn(VR.columnKey), VR.columnKey);
		check("the item pane section is registered", !!VR.sectionID, VR.sectionID);
		let tagMenu = win.document.getElementById("venuerank-tag-items");
		let menuLabel = await waitFor(() => tagMenu && tagMenu.getAttribute("label"), "the menu label", 10000).catch(() => null);
		check("the item menu has Add Rank Tags, translated",
			menuLabel === (italian ? "Aggiungi tag di ranking (SJR / CORE)" : "Add Rank Tags (SJR / CORE)"), menuLabel);
		check("the item menu has Remove Rank Tags and the collection menu the summary",
			!!win.document.getElementById("venuerank-untag-items") && !!win.document.getElementById("venuerank-summary"));
		check("strings come from the Fluent file of Zotero's language",
			VR.t("venuerank-pref-download") === (italian ? "Scarica" : "Download"), VR.t("venuerank-pref-download"));

		let refused = null;
		try {
			await VR.importFile("core", PathUtils.join(fixtures, "scimago.csv"));
		}
		catch (e) {
			refused = VR.errorText(e);
		}
		check("a SCImago file loaded as CORE is refused, in words of the user's language, and nothing is stored",
			refused && (italian ? /non è un export di CORE/ : /not a CORE export/).test(refused) && !(await IOUtils.exists(VR.path("core"))), refused);

		// The CORE download, with the network answered by the fixture: the same code
		// path as the button, from the URL it asks for to the stored file.
		let coreText = await IOUtils.readUTF8(PathUtils.join(fixtures, "core.csv"));
		let asked = [];
		let realFetch = VR.fetchText;
		VR.fetchText = async url => {
			asked.push(url);
			return coreText;
		};
		let wrongEdition = null;
		try {
			await VR.downloadCORE("CORE2023");
		}
		catch (e) {
			wrongEdition = e.code;
		}
		check("a download of another edition than the one asked for is refused and not stored",
			wrongEdition === "wrong-edition" && !(await IOUtils.exists(VR.path("core"))), wrongEdition);
		let cm = await VR.downloadCORE("ICORE2026");
		check("Download fetches the edition's export from the CORE portal and stores it",
			asked.at(-1) === C.coreExportURL("ICORE2026") && cm.count === 15 && cm.source === "portal" && cm.edition === "ICORE2026"
				&& (await IOUtils.exists(VR.path("core"))), { asked, cm });
		VR.fetchText = async () => "<!DOCTYPE html><html><body>Maintenance</body></html>";
		let htmlRefused = null;
		try {
			await VR.downloadCORE("ICORE2026");
		}
		catch (e) {
			htmlRefused = e.code;
		}
		check("an HTML page instead of the export leaves the stored table in use",
			htmlRefused === "not-core" && VR.index.core && VR.index.core.count === 15, htmlRefused);
		VR.fetchText = realFetch;

		// "Import from Downloads", with a Downloads folder of our own.
		let downloads = PathUtils.join(PathUtils.tempDir, "venuerank-downloads-" + Date.now());
		await IOUtils.makeDirectory(downloads);
		let scimagoText = await IOUtils.readUTF8(PathUtils.join(fixtures, "scimago.csv"));
		await IOUtils.writeUTF8(PathUtils.join(downloads, "scimagojr 2024.csv"), "not, a, scimago, file");
		await IOUtils.setModificationTime(PathUtils.join(downloads, "scimagojr 2024.csv"), Date.now() - 86400000);
		await IOUtils.writeUTF8(PathUtils.join(downloads, "scimagojr 2025.csv"), scimagoText);
		await IOUtils.writeUTF8(PathUtils.join(downloads, "notes.csv"), "x");
		VR.downloadsDir = () => downloads;
		let found = await VR.findSCImagoDownload();
		check("Import from Downloads finds the newest scimagojr*.csv", found && found.endsWith("scimagojr 2025.csv"), found);

		// The settings pane: the two buttons that load without a file picker.
		Zotero.Utilities.Internal.openPreferences(VR.prefsPaneID);
		let prefsWin = await waitFor(() => Services.wm.getMostRecentWindow("zotero:pref"), "the Settings window");
		let root = await waitFor(() => {
			let r = prefsWin.document.getElementById("venuerank-prefs-root");
			return r && r.querySelector(".venuerank-status") && r;
		}, "the Venue Rank pane");
		let scimagoSection = root.querySelector("#venuerank-source-scimago");
		scimagoSection.querySelector('[data-action="import-downloads"]').click();
		let scimagoStatus = await waitFor(() => {
			let s = scimagoSection.querySelector(".venuerank-status").textContent;
			return /SCImago 2025/.test(s) && s;
		}, "the SCImago status").catch(() => scimagoSection.querySelector(".venuerank-status").textContent);
		check("Settings: Import from Downloads loads the newest export and says so",
			/SCImago 2025: 7/.test(scimagoStatus) && /scimagojr 2025\.csv/.test(scimagoStatus) && VR.index.scimago, scimagoStatus);

		let coreSection = root.querySelector("#venuerank-source-core");
		VR.fetchText = async url => {
			asked.push(url);
			return coreText;
		};
		check("Settings: the edition picker offers every portal edition, newest first",
			[...coreSection.querySelectorAll("option")].map(o => o.value).join() === C.CORE_EDITIONS.join());
		coreSection.querySelector("select").value = "CORE2023";
		coreSection.querySelector('[data-action="download"]').click();
		let coreError = await waitFor(() => coreSection.querySelector(".venuerank-error").textContent, "the CORE error")
			.catch(() => "");
		check("Settings: a wrong edition is reported inline and the table stays",
			(italian ? /CORE2023/ : /sent ICORE2026 instead of CORE2023/).test(coreError) && VR.index.core.count === 15, coreError);
		coreSection.querySelector("select").value = "ICORE2026";
		coreSection.querySelector('[data-action="download"]').click();
		let coreStatus = await waitFor(() => {
			let s = coreSection.querySelector(".venuerank-status").textContent;
			return !coreSection.querySelector(".venuerank-error").textContent && /ICORE2026: 15/.test(s) && s;
		}, "the CORE status").catch(() => coreSection.querySelector(".venuerank-status").textContent);
		check("Settings: Download stores the edition and says where it came from",
			(italian ? /portale CORE/ : /CORE portal/).test(coreStatus), coreStatus);
		VR.fetchText = realFetch;
		await Zotero.Promise.delay(500);
		await snapshot(prefsWin, "settings");
		prefsWin.close();

		let items = [];
		for (let [i, [type, title, fields]] of ITEMS.entries()) items.push(await makeItem(type, title, fields, i));
		let got = items.map(item => VR.rankOf(item));
		let want = ITEMS.map(spec => spec[3]);
		check("each item gets the rank of its venue, pins and Rank: none included",
			got.every((r, i) => (r ? C.tagFor(r) : null) === want[i]),
			got.map(r => (r ? C.tagFor(r) : null)));
		check("a pinned journal says it was pinned", got[8] && got[8].how === "pinned" && got[8].venue === "Informatica (Slovenia)");

		// The items list draws the badges only in a real window.
		await win.ZoteroPane.collectionsView.selectLibrary(Zotero.Libraries.userLibraryID);
		await waitFor(() => win.ZoteroPane.itemsView.rowCount >= ITEMS.length, "the rows");
		let badges = await waitFor(() => {
			let found = [...win.document.querySelectorAll("#zotero-items-tree .venuerank-badge")];
			return found.length >= 7 && found;
		}, "the badges", 10000).catch(() => []);
		if (headless && !badges.length) {
			skip("the items list shows a badge for each ranked item", "a headless window draws no rows");
		}
		else {
			check("the items list shows a badge for each ranked item",
				badges.map(b => b.textContent).sort().join(" ") === "A* A* B Q1 Q2 Q3 Q3",
				badges.map(b => b.textContent));
			check("a badge's tooltip names the venue it matched",
				/IEEE Internet of Things Journal/.test(badges.map(b => b.parentElement.title).join("\n")));
		}

		// The item pane section, on a journal, a conference and two items without a badge.
		let body = await showInItemPane(win, VR, items[0]);
		let categories = [...body.querySelectorAll(".venuerank-categories li")].map(li => li.textContent);
		let factText = [...body.querySelectorAll(".venuerank-facts dd")].map(dd => dd.textContent);
		check("item pane: the journal's badge, edition, SJR, H-index and ISSN",
			body.querySelector(".venuerank-badge")?.textContent === "Q1"
				&& ["SCImago 2025", "3,382", "150", "2327-4662"].every(v => factText.includes(v)), factText);
		check("item pane: every subject category with its own quartile",
			categories.length === 3 && categories.every(c => c.endsWith("Q1")) && /Hardware and Architecture/.test(categories[1]), categories);
		check("item pane: a link to the journal on SCImago",
			body.querySelector(".venuerank-pane-link")?.href === "https://www.scimagojr.com/journalsearch.php?q=1&tip=sid");
		check("item pane: how it matched", factText.includes(VR.t("venuerank-how-title")), factText);
		let details = win.document.querySelector("#zotero-item-pane item-details");
		await snapshot(win, "item-pane-journal", details.getEnabledPane(VR.sectionID));
		let lastRow = [...win.document.querySelectorAll("#zotero-items-tree .row")].at(-1);
		await snapshot(win, "items-list", win.document.getElementById("zotero-items-pane"),
			lastRow && lastRow.getBoundingClientRect().bottom + 12);
		await snapshot(win, "main-window");

		body = await showInItemPane(win, VR, items[3]);
		factText = [...body.querySelectorAll(".venuerank-facts dd")].map(dd => dd.textContent);
		check("item pane: the conference's acronym, CORE rank, edition and portal link",
			["ICSE", "A*", "ICORE2026", VR.t("venuerank-how-name")].every(v => factText.includes(v))
				&& body.querySelector(".venuerank-pane-link")?.href === "https://portal.core.edu.au/conf-ranks/1209/", factText);
		await snapshot(win, "item-pane-conference", details.getEnabledPane(VR.sectionID));

		body = await showInItemPane(win, VR, items[9]);
		check("item pane: Rank: none says why there is no badge",
			!body.querySelector(".venuerank-badge") && body.textContent.includes("Rank: none"), body.textContent);
		body = await showInItemPane(win, VR, items[8]);
		check("item pane: an SJR: pin shows as the reason",
			body.querySelector(".venuerank-badge")?.textContent === "Q3" && body.textContent.includes(VR.t("venuerank-how-pinned")), body.textContent);

		// Tags: the command twice, and Remove Rank Tags keeps the user's own tags.
		let first = await VR.tagItems(items);
		await VR.tagItems(items);
		let tags = items.map(rankTags);
		check("Add Rank Tags writes one rank tag per ranked item, also when run twice",
			first.tagged === 7 && tags.every((t, i) => (want[i] ? t.length === 1 && t[0] === want[i] : t.length === 0)), tags);
		items[0].addTag("CORE concepts");
		await items[0].saveTx();
		let removed = await VR.untagItems(items);
		check("Remove Rank Tags takes off only the rank tags",
			removed === 7 && items.every(item => !rankTags(item).length) && items[0].hasTag("CORE concepts"), removed);

		items[1].setField("publicationTitle", "IEEE Internet of Things Journal");
		await items[1].saveTx();
		check("an edited venue gets its new rank", VR.rankOf(items[1]).label === "Q1");

		// Automatic tags: off by default, then on for a new and an edited item, without a loop.
		check("automatic tags are off by default", VR.pref("autoTag") === false);
		let quiet = await makeItem("journalArticle", "Tags stay off by default", { publicationTitle: "Sensors" }, 1);
		await Zotero.Promise.delay(800);
		check("with automatic tags off, a new item gets no tag", rankTags(quiet).length === 0, rankTags(quiet));
		VR.setPref("autoTag", true);
		let modifies = 0;
		let counter = Zotero.Notifier.registerObserver({
			notify: (event, type, ids) => {
				if (event === "modify") modifies += ids.length;
			},
		}, ["item"], "vr-tester");
		let fresh = await makeItem("journalArticle", "Adaptive sampling for body sensor networks", { publicationTitle: "Sensors (Switzerland)" }, 2);
		let autoTag = await waitFor(() => rankTags(fresh).join(), "the automatic tag", 10000).catch(() => "");
		check("with automatic tags on, a new item gets its rank tag", autoTag === "SJR Q2", autoTag);
		fresh.setField("publicationTitle", "IEEE Internet of Things Journal");
		await fresh.saveTx();
		let retag = await waitFor(() => rankTags(fresh).join() === "SJR Q1" && "SJR Q1", "the new tag", 10000).catch(() => rankTags(fresh).join());
		modifies = 0;
		await Zotero.Promise.delay(2000);
		check("an edited item's tag follows its new venue, and nothing keeps saving it",
			retag === "SJR Q1" && modifies === 0, { retag, modifiesAfterSettling: modifies });
		Zotero.Notifier.unregisterObserver(counter);
		VR.setPref("autoTag", false);

		// The collection summary.
		let collection = new Zotero.Collection({ name: "Thesis related work" });
		await collection.saveTx();
		await Zotero.DB.executeTransaction(async () => {
			for (let item of items) {
				item.addToCollection(collection.id);
				await item.save();
			}
		});
		let { counts, total } = VR.summaryOf(collection);
		check("the collection summary counts each badge, the unranked and the unmatched",
			total === 10 && counts.Q1 === 2 && counts.Q3 === 2 && counts["A*"] === 2 && counts.B === 1
				&& counts.unmatched === 2 && counts.other === 1 && counts.Q2 === 0, { counts, total });
		await win.ZoteroPane.collectionsView.selectCollection(collection.id);
		await waitFor(() => win.ZoteroPane.getSelectedCollection()?.id === collection.id, "the collection");
		let menu = win.document.getElementById("zotero-collectionmenu");
		let shown = new Promise(resolve => menu.addEventListener("popupshown", resolve, { once: true }));
		menu.openPopup(win.document.getElementById("zotero-collections-tree"), "overlap", 40, 40);
		await Promise.race([shown, Zotero.Promise.delay(3000)]);
		check("the collection menu shows Venue Rank Summary on a collection",
			!win.document.getElementById("venuerank-summary").hidden);
		menu.hidePopup();
		VR.showSummary(win);
		let summaryWin = await waitFor(() => {
			for (let w of Services.wm.getEnumerator(null)) {
				if (w.location.href.includes("progressWindow") && w.document.readyState === "complete"
					&& w.document.documentElement.textContent.includes("Q1")) return w;
			}
			return null;
		}, "the summary window", 10000).catch(() => null);
		// The headline is an attribute of its label, so the markup is searched, not only the text.
		let summaryText = summaryWin ? summaryWin.document.documentElement.outerHTML : "";
		check("the summary window lists the counts",
			/Q1 2/.test(summaryText) && /A\* 2/.test(summaryText) && /Thesis related work/.test(summaryText), summaryWin && summaryWin.document.documentElement.textContent);
		if (summaryWin) {
			await Zotero.Promise.delay(600);
			await snapshot(summaryWin, "summary");
		}

		await VR.removeFile("core");
		check("removing the CORE table drops the conference ranks", VR.rankOf(items[3]) === null);
	}
	catch (e) {
		results.errors.push(String(e) + "\n" + e.stack);
	}
	await IOUtils.writeUTF8(PathUtils.join(outDir, "results.json"), JSON.stringify(results, null, 2));
	Zotero.Utilities.Internal.quit();
}

function startup() {
	Zotero.uiReadyPromise.then(run);
}

function shutdown() {}
function install() {}
function uninstall() {}
