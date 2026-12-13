// Zotero side of Venue Rank: the stored CSVs, the Rank column, the item pane
// section, the tag and summary commands and the settings pane. The matching
// itself is in rank.js.
var VenueRank = {
	PREF: "extensions.venuerank.",
	KINDS: {
		scimago: { file: "scimago.csv", parse: "parseSCImago", name: "SCImago" },
		core: { file: "core.csv", parse: "parseCORE", name: "CORE" },
	},
	FIELDS: ["ISSN", "publicationTitle", "proceedingsTitle", "conferenceName", "bookTitle", "extra"],
	HTML: "http://www.w3.org/1999/xhtml",
	SCIMAGO_PAGE: "https://www.scimagojr.com/journalrank.php",
	MENU_IDS: ["venuerank-separator", "venuerank-tag-items", "venuerank-untag-items",
		"venuerank-collection-separator", "venuerank-summary"],

	index: { scimago: null, core: null },
	// One entry per distinct venue signature: the item tree asks for every row on each render.
	memo: new Map(),
	columnKey: null,
	prefsPaneID: null,
	sectionID: null,
	notifierID: null,
	// The refresh function of each item pane section on screen, to redraw it when a table changes.
	sections: new Map(),
	// Items whose rank tag we just saved: their "modify" notification is our own write.
	selfWrites: new Set(),
	// The collection menu's popupshowing listener of each window, removed with the menu item.
	menuListeners: new WeakMap(),

	init({ id, version, rootURI }) {
		// core: rank.js, for the settings pane and the integration tests, which run in other scopes.
		Object.assign(this, { id, version, rootURI, core: VenueRankCore });
		// Zotero registers locale/<lang>/venuerank.ftl of every plugin itself.
		this.l10n = new Localization(["venuerank.ftl"], true);
	},

	t(id, args) {
		return this.l10n.formatValueSync(id, args);
	},

	log(msg) {
		Zotero.debug("[venuerank] " + msg);
	},

	pref(name) {
		return Zotero.Prefs.get(this.PREF + name, true);
	},

	setPref(name, value) {
		Zotero.Prefs.set(this.PREF + name, value, true);
	},

	dir() {
		return PathUtils.join(Zotero.DataDirectory.dir, "venuerank");
	},

	path(kind) {
		return PathUtils.join(this.dir(), this.KINDS[kind].file);
	},

	meta(kind) {
		let s = this.pref(kind + "Meta");
		return s ? JSON.parse(s) : null;
	},

	today() {
		return new Date().toISOString().slice(0, 10);
	},

	// rank.js throws errors with a code; their English text is for the log.
	errorText(e) {
		return e.code ? this.t("venuerank-error-" + e.code, e.args) : e.message;
	},

	// ---- Tables ----------------------------------------------------------------

	async loadTables() {
		let parsed = { scimago: null, core: null };
		for (let kind of Object.keys(this.KINDS)) {
			let path = this.path(kind);
			if (!(await IOUtils.exists(path))) continue;
			try {
				parsed[kind] = VenueRankCore[this.KINDS[kind].parse](await IOUtils.readUTF8(path));
			}
			catch (e) {
				// A stored table that no longer parses leaves the other one working.
				Zotero.logError(new Error(`Venue Rank: cannot read the stored ${this.KINDS[kind].name} table: ${e.message}`));
			}
		}
		this.index = VenueRankCore.buildIndex(parsed);
		this.log(`tables: SCImago ${this.index.scimago ? this.index.scimago.count : 0}, CORE ${this.index.core ? this.index.core.count : 0}`);
		this.changed();
	},

	// Callers parse before they store, so a wrong file never replaces a good one.
	async storeTable(kind, text, parsed, meta) {
		await IOUtils.makeDirectory(this.dir(), { createAncestors: true, ignoreExisting: true });
		await IOUtils.writeUTF8(this.path(kind), text);
		meta = { ...meta, edition: parsed.edition, count: parsed.entries.length, imported: this.today() };
		this.setPref(kind + "Meta", JSON.stringify(meta));
		await this.loadTables();
		return meta;
	},

	async importFile(kind, sourcePath) {
		let text = await IOUtils.readUTF8(sourcePath);
		let parsed = VenueRankCore[this.KINDS[kind].parse](text);
		return this.storeTable(kind, text, parsed, { file: PathUtils.filename(sourcePath), source: "file" });
	},

	async fetchText(url) {
		let xhr = await Zotero.HTTP.request("GET", url, { responseType: "text", timeout: 60000 });
		return xhr.response;
	},

	// The only network request Venue Rank makes, and only from this button.
	async downloadCORE(edition) {
		let url = VenueRankCore.coreExportURL(edition);
		let text;
		try {
			text = await this.fetchText(url);
		}
		catch (e) {
			throw Object.assign(new Error("Download failed: " + e.message, { cause: e }), { code: "download", args: { message: e.message } });
		}
		let parsed = VenueRankCore.checkCOREDownload(text, edition);
		return this.storeTable("core", text, parsed, { file: "portal.core.edu.au", source: "portal" });
	},

	downloadsDir() {
		return Services.dirsvc.get("DfltDwnld", Components.interfaces.nsIFile).path;
	},

	// The newest scimagojr*.csv in the Downloads folder, or null when there is none.
	async findSCImagoDownload() {
		let dir = this.downloadsDir();
		if (!(await IOUtils.exists(dir))) return null;
		let files = [];
		for (let path of await IOUtils.getChildren(dir)) {
			let name = PathUtils.filename(path);
			if (!/^scimagojr/i.test(name)) continue;
			let info = await IOUtils.stat(path);
			if (info.type === "regular") files.push({ name, mtime: info.lastModified });
		}
		let newest = VenueRankCore.newestFile(files);
		return newest && PathUtils.join(dir, newest);
	},

	async removeFile(kind) {
		await IOUtils.remove(this.path(kind), { ignoreAbsent: true });
		this.setPref(kind + "Meta", "");
		await this.loadTables();
	},

	changed() {
		this.memo.clear();
		if (this.columnKey) Zotero.ItemTreeManager.refreshColumns();
		for (let refresh of this.sections.values()) refresh();
	},

	// ---- Ranks -----------------------------------------------------------------

	fieldsOf(item) {
		let fields = { itemType: Zotero.ItemTypes.getName(item.itemTypeID) };
		for (let f of this.FIELDS) fields[f] = item.getField(f);
		return fields;
	},

	rankOf(item) {
		if (!item.isRegularItem()) return null;
		let fields = this.fieldsOf(item);
		let key = JSON.stringify(fields);
		if (!this.memo.has(key)) {
			let options = { proceedingsInSCImago: this.pref("proceedingsInSCImago") };
			this.memo.set(key, VenueRankCore.matchItem(this.index, fields, options));
		}
		return this.memo.get(key);
	},

	tooltip(rank) {
		if (rank.kind === "core") return rank.detail;
		let e = rank.sjr;
		let categories = e.categories.map(c => c.name + (c.quartile ? ` (${c.quartile})` : "")).join("; ");
		return `${rank.edition}: ${e.title}, ${e.quartile || this.t("venuerank-no-quartile")}`
			+ (e.sjr ? `, SJR ${e.sjr}` : "") + (categories ? "\n" + categories : "");
	},

	// Replaces an item's earlier rank tag; an item with no rank keeps whatever it has.
	async tagItems(items) {
		let regular = items.filter(item => item.isRegularItem());
		let tagged = 0;
		await Zotero.DB.executeTransaction(async () => {
			for (let item of regular) {
				let rank = this.rankOf(item);
				if (!rank) continue;
				tagged++;
				let want = VenueRankCore.tagFor(rank);
				let old = item.getTags().map(t => t.tag).filter(VenueRankCore.isRankTag);
				if (old.length === 1 && old[0] === want) continue;
				for (let tag of old) item.removeTag(tag);
				item.addTag(want);
				this.selfWrites.add(item.id);
				await item.save();
			}
		});
		return { tagged, total: regular.length };
	},

	async untagItems(items) {
		let count = 0;
		await Zotero.DB.executeTransaction(async () => {
			for (let item of items) {
				let old = item.getTags().map(t => t.tag).filter(VenueRankCore.isRankTag);
				if (!old.length) continue;
				for (let tag of old) item.removeTag(tag);
				this.selfWrites.add(item.id);
				await item.save();
				count++;
			}
		});
		return count;
	},

	// ---- Automatic tags ----------------------------------------------------------

	registerNotifier() {
		this.notifierID = Zotero.Notifier.registerObserver(
			{ notify: (event, type, ids) => this.onItemsChanged(event, ids) }, ["item"], "venuerank");
	},

	unregisterNotifier() {
		if (!this.notifierID) return;
		Zotero.Notifier.unregisterObserver(this.notifierID);
		this.notifierID = null;
	},

	async onItemsChanged(event, ids) {
		if (event !== "add" && event !== "modify") return;
		// Our own tag write comes back as a "modify": drop it, and the set with it,
		// before looking at the pref, so the set never holds a stale id.
		let fresh = ids.filter(id => !this.selfWrites.delete(id));
		if (!this.pref("autoTag") || !fresh.length) return;
		let items = Zotero.Items.get(fresh)
			.filter(item => item.isRegularItem() && !item.deleted && !item.isFeedItem && item.library.editable);
		if (!items.length) return;
		try {
			await this.tagItems(items);
		}
		catch (e) {
			Zotero.logError(e);
		}
	},

	// ---- Column ----------------------------------------------------------------

	async registerColumn() {
		let options = {
			dataKey: "venuerank",
			label: this.t("venuerank-column"),
			pluginID: this.id,
			// Zotero's own columns carry defaultIn, and then a column without it starts
			// hidden. Deprecated in Zotero 10, but still the only way to be shown at first.
			defaultIn: ["default"],
			flex: 0,
			width: "60",
			dataProvider: item => {
				let rank = this.rankOf(item);
				return VenueRankCore.encodeCell(rank && { ...rank, detail: this.tooltip(rank) });
			},
			renderCell: (index, data, column, isFirstColumn, doc) => this.renderCell(data, column, doc),
			zoteroPersist: ["width", "hidden", "sortDirection"],
		};
		let api = Zotero.ItemTreeManager;
		// Zotero 7 has only registerColumns, which is asynchronous there.
		this.columnKey = api.registerColumn ? api.registerColumn(options) : await api.registerColumns(options);
		this.log("registered column " + this.columnKey);
	},

	unregisterColumn() {
		if (!this.columnKey) return;
		let api = Zotero.ItemTreeManager;
		if (api.unregisterColumn) api.unregisterColumn(this.columnKey);
		else api.unregisterColumns(this.columnKey);
		this.columnKey = null;
	},

	badge(doc, rank) {
		let badge = doc.createElementNS(this.HTML, "span");
		badge.className = "venuerank-badge";
		badge.dataset.tier = rank.tier;
		badge.dataset.kind = rank.kind;
		badge.textContent = rank.label;
		return badge;
	},

	renderCell(data, column, doc) {
		let cell = doc.createElementNS(this.HTML, "span");
		cell.className = `cell ${column.className}`;
		let rank = VenueRankCore.decodeCell(data);
		if (!rank) return cell;
		cell.title = rank.detail;
		cell.append(this.badge(doc, rank));
		return cell;
	},

	// ---- Item pane section ---------------------------------------------------------

	registerSection() {
		let icon = this.rootURI + "icons/icon.svg";
		this.sectionID = Zotero.ItemPaneManager.registerSection({
			paneID: "venuerank-section",
			pluginID: this.id,
			header: { l10nID: "venuerank-section-header", icon },
			sidenav: { l10nID: "venuerank-section-sidenav", icon },
			onInit: ({ body, refresh }) => this.sections.set(body, refresh),
			onDestroy: ({ body }) => this.sections.delete(body),
			onItemChange: ({ item, setEnabled }) => {
				setEnabled(!!item && item.isRegularItem());
				return true;
			},
			onRender: ({ doc, body, item, setSectionSummary }) => {
				let rank = this.renderSection(doc, body, item);
				setSectionSummary(rank ? rank.label : "");
			},
		});
	},

	unregisterSection() {
		if (!this.sectionID) return;
		Zotero.ItemPaneManager.unregisterSection(this.sectionID);
		this.sectionID = null;
		this.sections.clear();
	},

	formatISSN(issn) {
		return issn.slice(0, 4) + "-" + issn.slice(4);
	},

	renderSection(doc, body, item) {
		let el = this.builder(doc);
		let root = el("div", { className: "venuerank-pane" });
		body.replaceChildren(root);
		if (!item || !item.isRegularItem()) return null;

		let fields = this.fieldsOf(item);
		let note = (id, ...extra) => root.append(el("p", { className: "venuerank-pane-note", textContent: this.t(id) }), ...extra);
		if (!this.index.scimago && !this.index.core) {
			let open = el("button", { textContent: this.t("venuerank-pane-open-settings") });
			open.addEventListener("click", () => Zotero.Utilities.Internal.openPreferences(this.prefsPaneID));
			note("venuerank-pane-no-tables", open);
			return null;
		}
		if (!VenueRankCore.rankable(fields.itemType)) {
			note("venuerank-pane-not-rankable");
			return null;
		}
		let rank = this.rankOf(item);
		if (!rank) {
			note(VenueRankCore.parsePins(fields.extra).none ? "venuerank-pane-hidden" : "venuerank-pane-unmatched");
			root.append(el("p", { className: "venuerank-pane-hint", textContent: this.t("venuerank-pane-pin-hint") }));
			return null;
		}

		root.append(el("div", { className: "venuerank-pane-head" },
			this.badge(doc, rank), el("span", { className: "venuerank-pane-venue", textContent: rank.venue })));
		let facts = el("dl", { className: "venuerank-facts" });
		let fact = (id, value) => {
			if (value) facts.append(el("dt", { textContent: this.t(id) }), el("dd", { textContent: value }));
		};
		if (rank.kind === "sjr") {
			let e = rank.sjr;
			fact("venuerank-pane-edition", rank.edition);
			fact("venuerank-pane-sjr", e.sjr);
			fact("venuerank-pane-hindex", e.hIndex);
			fact("venuerank-pane-issn", e.issns.map(this.formatISSN).join(", "));
			fact("venuerank-pane-publisher", e.publisher);
		}
		else {
			let e = rank.core;
			fact("venuerank-pane-acronym", e.acronym);
			fact("venuerank-pane-rank", e.rankRaw);
			fact("venuerank-pane-edition", rank.edition);
		}
		fact("venuerank-pane-matched", this.t("venuerank-how-" + rank.how));
		root.append(facts);

		if (rank.kind === "sjr" && rank.sjr.categories.length) {
			let list = el("ul", { className: "venuerank-categories" });
			for (let c of rank.sjr.categories) {
				let row = el("li", {}, el("span", { textContent: c.name }));
				if (c.quartile) {
					row.append(this.badge(doc, { tier: Number(c.quartile[1]), kind: "sjr", label: c.quartile }));
				}
				list.append(row);
			}
			root.append(el("h4", { textContent: this.t("venuerank-pane-categories") }), list);
		}
		if (rank.url) {
			let link = el("a", {
				className: "venuerank-pane-link",
				href: rank.url,
				textContent: this.t(rank.kind === "sjr" ? "venuerank-pane-open-scimago" : "venuerank-pane-open-core"),
			});
			link.addEventListener("click", event => {
				event.preventDefault();
				Zotero.launchURL(rank.url);
			});
			root.append(el("p", {}, link));
		}
		return rank;
	},

	// ---- Windows ---------------------------------------------------------------

	addToWindow(win) {
		let doc = win.document;
		win.MozXULElement.insertFTLIfNeeded("venuerank.ftl");
		let link = doc.createElementNS(this.HTML, "link");
		link.id = "venuerank-stylesheet";
		link.rel = "stylesheet";
		link.href = this.rootURI + "content/venuerank.css";
		doc.documentElement.appendChild(link);

		let menuitem = (id, l10nID, onCommand) => {
			let item = doc.createXULElement("menuitem");
			item.id = id;
			item.setAttribute("data-l10n-id", l10nID);
			item.addEventListener("command", onCommand);
			return item;
		};
		let separator = id => Object.assign(doc.createXULElement("menuseparator"), { id });
		doc.getElementById("zotero-itemmenu").append(
			separator("venuerank-separator"),
			menuitem("venuerank-tag-items", "venuerank-menu-tag", () => this.tagSelected(win)),
			menuitem("venuerank-untag-items", "venuerank-menu-untag", () => this.untagSelected(win)));

		let summary = menuitem("venuerank-summary", "venuerank-menu-summary", () => this.showSummary(win));
		let summarySeparator = separator("venuerank-collection-separator");
		let collectionMenu = doc.getElementById("zotero-collectionmenu");
		collectionMenu.append(summarySeparator, summary);
		// The same menu opens on the library, a saved search or the trash: only a collection has a summary.
		let onShowing = event => {
			if (event.target !== collectionMenu) return;
			let hidden = !win.ZoteroPane.getSelectedCollection();
			summary.hidden = hidden;
			summarySeparator.hidden = hidden;
		};
		collectionMenu.addEventListener("popupshowing", onShowing);
		this.menuListeners.set(win, onShowing);
	},

	removeFromWindow(win) {
		let doc = win.document;
		for (let id of ["venuerank-stylesheet", ...this.MENU_IDS]) {
			doc.getElementById(id)?.remove();
		}
		doc.querySelector('link[href="venuerank.ftl"]')?.remove();
		let onShowing = this.menuListeners.get(win);
		if (onShowing) {
			doc.getElementById("zotero-collectionmenu")?.removeEventListener("popupshowing", onShowing);
			this.menuListeners.delete(win);
		}
	},

	addToAllWindows() {
		for (let win of Zotero.getMainWindows()) {
			if (win.ZoteroPane) this.addToWindow(win);
		}
	},

	removeFromAllWindows() {
		for (let win of Zotero.getMainWindows()) {
			if (win.ZoteroPane) this.removeFromWindow(win);
		}
	},

	notify(headline, lines, ms = 5000) {
		let progress = new Zotero.ProgressWindow({ closeOnClick: true });
		progress.changeHeadline(headline);
		for (let line of lines) progress.addDescription(line);
		progress.show();
		progress.startCloseTimer(ms);
		return progress;
	},

	async tagSelected(win) {
		let line;
		try {
			if (!this.index.scimago && !this.index.core) {
				line = this.t("venuerank-load-first");
			}
			else {
				let { tagged, total } = await this.tagItems(win.ZoteroPane.getSelectedItems());
				line = this.t("venuerank-tags-done", { tagged, total, untagged: total - tagged });
			}
		}
		catch (e) {
			Zotero.logError(e);
			line = this.t("venuerank-tags-failed", { message: e.message });
		}
		this.notify(this.t("venuerank-tags-title"), [line]);
	},

	async untagSelected(win) {
		let count = await this.untagItems(win.ZoteroPane.getSelectedItems());
		this.notify(this.t("venuerank-tags-title"), [this.t("venuerank-untag-done", { count })]);
	},

	// The items a collection shows: with "Show items from subcollections" on, those too.
	collectionItems(collection) {
		let items = new Map();
		let visit = c => {
			for (let item of c.getChildItems(false)) items.set(item.id, item);
			if (Zotero.Prefs.get("recursiveCollections")) c.getChildCollections(false).forEach(visit);
		};
		visit(collection);
		return [...items.values()].filter(item => item.isRegularItem());
	},

	summaryOf(collection) {
		let items = this.collectionItems(collection);
		return VenueRankCore.summarize(items.map(item => ({
			itemType: Zotero.ItemTypes.getName(item.itemTypeID),
			rank: this.rankOf(item),
		})));
	},

	summaryLines({ counts, total }) {
		return [
			this.t("venuerank-summary-journals", { q1: counts.Q1, q2: counts.Q2, q3: counts.Q3, q4: counts.Q4 }),
			this.t("venuerank-summary-conferences", { astar: counts["A*"], a: counts.A, b: counts.B, c: counts.C }),
			this.t("venuerank-summary-rest", { unranked: counts.unranked, unmatched: counts.unmatched, other: counts.other }),
			this.t("venuerank-summary-total", { total }),
		];
	},

	showSummary(win) {
		let collection = win.ZoteroPane.getSelectedCollection();
		if (!collection) return null;
		let summary = this.summaryOf(collection);
		this.lastSummary = summary;
		return this.notify(this.t("venuerank-summary-title", { name: collection.name }), this.summaryLines(summary), 20000);
	},

	// ---- Settings pane ---------------------------------------------------------

	async registerPrefsPane() {
		this.prefsPaneID = await Zotero.PreferencePanes.register({
			pluginID: this.id,
			src: this.rootURI + "prefs.xhtml",
			label: this.t("venuerank-name"),
			image: this.rootURI + "icons/icon.svg",
			stylesheets: [this.rootURI + "content/venuerank.css"],
		});
	},

	builder(doc) {
		return (tag, props = {}, ...children) => {
			let node = doc.createElementNS(this.HTML, tag);
			Object.assign(node, props);
			node.append(...children);
			return node;
		};
	},

	async pickFile(win, title) {
		let { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
		let fp = new FilePicker();
		fp.init(win, title, fp.modeOpen);
		fp.appendFilter("CSV", "*.csv");
		fp.appendFilters(fp.filterAll);
		return (await fp.show()) === fp.returnOK ? fp.file : null;
	},

	renderPrefs(doc) {
		let root = doc.getElementById("venuerank-prefs-root");
		root.replaceChildren();
		let el = this.builder(doc);
		let button = (id, onClick) => {
			let b = el("button", { textContent: this.t(id) });
			b.dataset.action = id.replace("venuerank-pref-", "");
			b.addEventListener("click", onClick);
			return b;
		};

		let sources = {};
		for (let kind of Object.keys(this.KINDS)) {
			let name = this.KINDS[kind].name;
			let status = el("p", { className: "venuerank-status" });
			let error = el("p", { className: "venuerank-error" });
			// The index says what is in use; the pref only remembers where it came from,
			// and is empty for a file copied into the data directory by hand.
			let showStatus = () => {
				let table = this.index[kind];
				let meta = this.meta(kind);
				if (!table) {
					status.textContent = this.t("venuerank-pref-not-loaded");
				}
				else {
					let what = this.t(kind === "core" ? "venuerank-pref-status-conferences" : "venuerank-pref-status-journals",
						{ edition: table.edition, count: table.count });
					let from = !meta ? ""
						: meta.source === "portal" ? this.t("venuerank-pref-from-portal", { date: meta.imported })
							: this.t("venuerank-pref-from-file", { file: meta.file, date: meta.imported });
					status.textContent = from ? `${what}, ${from}` : what + ".";
				}
				remove.disabled = !table;
			};
			// Every action reports in the same two lines: what is loaded, and what went wrong.
			let run = async action => {
				error.textContent = "";
				try {
					await action();
				}
				catch (e) {
					Zotero.logError(e);
					error.textContent = this.errorText(e);
				}
				showStatus();
			};
			let loadFile = async () => {
				let path = await this.pickFile(doc.defaultView, this.t("venuerank-pref-choose", { name }));
				if (path) await this.importFile(kind, path);
			};
			let load = button("venuerank-pref-load", () => run(loadFile));
			let remove = button("venuerank-pref-remove", () => run(() => this.removeFile(kind)));
			let buttons = el("div", { className: "venuerank-buttons" });

			if (kind === "scimago") {
				let open = button("venuerank-pref-open-scimago", () => Zotero.launchURL(this.SCIMAGO_PAGE));
				let fromDownloads = button("venuerank-pref-import-downloads", () => run(async () => {
					let path = await this.findSCImagoDownload();
					if (path) {
						await this.importFile(kind, path);
						return;
					}
					error.textContent = this.t("venuerank-pref-no-download", { dir: this.downloadsDir() });
					let picked = await this.pickFile(doc.defaultView, this.t("venuerank-pref-choose", { name }));
					if (picked) {
						await this.importFile(kind, picked);
						error.textContent = "";
					}
				}));
				buttons.append(open, fromDownloads, load, remove);
			}
			else {
				let edition = el("select", { id: "venuerank-core-edition" });
				for (let e of VenueRankCore.CORE_EDITIONS) edition.append(el("option", { value: e, textContent: e }));
				edition.value = this.meta("core")?.edition && VenueRankCore.CORE_EDITIONS.includes(this.meta("core").edition)
					? this.meta("core").edition : VenueRankCore.CORE_EDITIONS[0];
				let download = button("venuerank-pref-download", () => run(async () => {
					download.disabled = true;
					status.textContent = this.t("venuerank-pref-downloading", { edition: edition.value });
					try {
						await this.downloadCORE(edition.value);
					}
					finally {
						download.disabled = false;
					}
				}));
				buttons.append(el("label", { className: "venuerank-edition" }, this.t("venuerank-pref-edition"), " ", edition),
					download, load, remove);
			}

			showStatus();
			sources[kind] = { status, error, showStatus };
			root.append(el("section", { className: "venuerank-source", id: "venuerank-source-" + kind },
				el("h2", { textContent: this.t(`venuerank-pref-${kind}-title`) }),
				el("p", { textContent: this.t(`venuerank-pref-${kind}-how`) }),
				buttons,
				status,
				error));
		}

		let checkbox = (id, pref) => {
			let box = el("input", { type: "checkbox", id: "venuerank-" + pref });
			box.checked = this.pref(pref);
			box.addEventListener("change", () => {
				this.setPref(pref, box.checked);
				this.changed();
			});
			return el("label", { className: "venuerank-check" }, box, " ", this.t(id));
		};
		root.append(el("section", { className: "venuerank-source" },
			el("h2", { textContent: this.t("venuerank-pref-shown-title") }),
			el("p", { textContent: this.t("venuerank-pref-shown-column") }),
			el("p", { textContent: this.t("venuerank-pref-shown-tags") }),
			el("p", { textContent: this.t("venuerank-pref-shown-pins") }),
			checkbox("venuerank-pref-proceedings", "proceedingsInSCImago"),
			checkbox("venuerank-pref-autotag", "autoTag")));
		return sources;
	},
};
