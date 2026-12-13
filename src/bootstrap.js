var VenueRank;
var VenueRankCore;

function install() {}

async function startup({ id, version, rootURI }) {
	Services.scriptloader.loadSubScript(rootURI + "content/rank.js");
	Services.scriptloader.loadSubScript(rootURI + "content/plugin.js");
	VenueRank.init({ id, version, rootURI });
	// The settings pane runs in the Settings window and reaches the plugin through Zotero.
	Zotero.VenueRank = VenueRank;
	await VenueRank.loadTables();
	await VenueRank.registerColumn();
	VenueRank.registerSection();
	VenueRank.registerNotifier();
	VenueRank.addToAllWindows();
	await VenueRank.registerPrefsPane();
	VenueRank.log("started " + version);
}

function onMainWindowLoad({ window }) {
	VenueRank.addToWindow(window);
}

function onMainWindowUnload({ window }) {
	VenueRank.removeFromWindow(window);
}

function shutdown() {
	if (!VenueRank) return;
	VenueRank.unregisterNotifier();
	VenueRank.unregisterColumn();
	VenueRank.unregisterSection();
	VenueRank.removeFromAllWindows();
	delete Zotero.VenueRank;
	VenueRank = undefined;
	VenueRankCore = undefined;
}

function uninstall() {}
