// Repository hygiene: docs, strings, versions and CI stay in step with the code.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const exists = path => existsSync(new URL("../" + path, import.meta.url));

// The message ids of a Fluent file: lines that start a message, not attributes or comments.
const ftlIds = text => [...text.matchAll(/^([a-z][a-z0-9-]*)\s*=/gm)].map(m => m[1]);

test("README opens with a real screenshot, has its sections, and every image it shows exists", () => {
	const readme = read("README.md");
	assert.ok(readme.trimStart().startsWith('<p align="center"><img src="docs/'), "the wide screenshot is the first thing");
	for (const heading of ["## Install", "## Privacy", "## Credits"]) {
		assert.ok(readme.includes(heading), "README section " + heading);
	}
	const images = [...readme.matchAll(/\]\((docs\/[^)]+)\)|src="(docs\/[^"]+)"/g)].map(m => m[1] || m[2]);
	assert.ok(images.length >= 4, "the features are shown, not only told");
	for (const image of images) assert.ok(exists(image), "missing " + image);
	assert.match(readme, /actions\/workflows\/ci\.yml\/badge\.svg|actions\/workflow\/status\/firekern\/venuerank\/ci\.yml/);
});

test("no file in the repository holds a home path or an e-mail address", () => {
	const tracked = execFileSync("git", ["ls-files"], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" })
		.split("\n").filter(Boolean).filter(path => exists(path) && !/\.(png|jpg|gif|xpi)$/.test(path));
	for (const path of tracked) {
		const text = read(path);
		assert.doesNotMatch(text, /\/Users\/[a-z]|\/home\/[a-z]+\/(?!\.cache)/i, path + " holds a home path");
		// The add-on id, venuerank@firekern.github.io, is an id and not an address.
		assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.(com|it|org|net|edu|me)\b/i, path + " holds an e-mail address");
	}
});

test("package and manifest versions match, and the changelog has the version", () => {
	const pkg = JSON.parse(read("package.json"));
	const manifest = JSON.parse(read("src/manifest.json"));
	assert.equal(pkg.version, manifest.version);
	assert.equal(pkg.scripts.build, "bash build.sh");
	assert.ok(read("CHANGELOG.md").includes("## " + pkg.version), "CHANGELOG.md has an entry for " + pkg.version);
});

test("CI runs the tests and builds the plugin", () => {
	const ci = read(".github/workflows/ci.yml");
	assert.match(ci, /npm test/);
	assert.match(ci, /npm run build/);
	assert.match(ci, /venuerank\.xpi/);
	for (const file of [".github/ISSUE_TEMPLATE/bug_report.yml", ".github/ISSUE_TEMPLATE/feature_request.yml",
		".github/pull_request_template.md", "CONTRIBUTING.md", ".editorconfig", "THIRD_PARTY_NOTICES.md",
		"test/integration/linux/Dockerfile", "test/integration/linux/entry.sh", "test/integration/linux/run.sh"]) {
		assert.ok(exists(file), file);
	}
});

test("a tag is the only thing that publishes a release, and it is checked against the versions", () => {
	const release = read(".github/workflows/release.yml");
	assert.match(release, /tags: \["v\*"\]/, "only tags release");
	assert.doesNotMatch(release, /branches:/, "no branch ever publishes");
	assert.match(release, /node scripts\/updates\.mjs/);
	assert.match(release, /gh release create/);
	assert.match(release, /exit 1/, "a tag that disagrees with the versions fails the job");
	// The release runs all of CI and publishes the .xpi CI built: the tests, the build and
	// the run inside Zotero gate it, and what ships is what was checked.
	assert.match(release, /uses: \.\/\.github\/workflows\/ci\.yml/);
	assert.match(release, /release:\n\s+needs: checks\n/, "nothing is published before the checks pass");
	assert.doesNotMatch(release, /npm run build/, "no second build of the same commit");
	const ci = read(".github/workflows/ci.yml");
	assert.match(ci, /workflow_call:/, "the release can call it");
	assert.match(ci, /zotero:\n\s+needs: test-and-build\n/, "the plugin runs inside Zotero once it is built");
	assert.match(ci, /XPI: 1/, "as the packaged .xpi a user installs");
	for (const version of ["7.", "8.", "9.", "10."]) {
		assert.ok(new RegExp('zotero: \\[.*"' + version.replace(".", "\\.")).test(ci), "Zotero " + version + "x is checked");
	}
});

test("the update manifest points at the release the tag will create", () => {
	const manifest = JSON.parse(read("src/manifest.json"));
	assert.equal(manifest.applications.zotero.id, "venuerank@firekern.github.io");
	assert.match(manifest.applications.zotero.update_url, /^https:\/\/github\.com\/firekern\/venuerank\/releases\/latest\/download\/updates\.json$/);
	assert.equal(manifest.applications.zotero.strict_max_version, "10.*");
	execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/updates.mjs", import.meta.url))], { env: { ...process.env, GITHUB_REPOSITORY: "" } });
	const updates = JSON.parse(read("updates.json")).addons[manifest.applications.zotero.id].updates[0];
	assert.equal(updates.version, manifest.version);
	assert.equal(updates.update_link, `https://github.com/firekern/venuerank/releases/download/v${manifest.version}/venuerank.xpi`);
});

test("the project is MIT licensed", () => {
	assert.match(read("LICENSE"), /^MIT License/);
	assert.match(read("LICENSE"), /Copyright \(c\) \d{4} .+/);
	assert.equal(JSON.parse(read("package.json")).license, "MIT");
});

test("the plugin bundles no third-party file, and the notices say where the rankings come from", () => {
	const notices = read("THIRD_PARTY_NOTICES.md");
	for (const name of ["SCImago", "CORE", "test/fixtures/scimago.csv", "test/fixtures/core.csv", "src/icons/icon.svg"]) {
		assert.ok(notices.includes(name), name + " credited");
	}
	const shipped = readdirSync(new URL("../src/", import.meta.url), { recursive: true }).filter(f => /\.(js|css|svg|ftl|xhtml|json)$/.test(f));
	assert.deepEqual(shipped.filter(f => !/^(bootstrap\.js|prefs\.js|prefs\.xhtml|manifest\.json|content\/(rank|plugin)\.js|content\/venuerank\.css|icons\/icon\.svg|locale\/(en-US|it-IT)\/venuerank\.ftl)$/.test(f)), [],
		"a new file in src/ is either the plugin's own or listed in THIRD_PARTY_NOTICES.md");
	// The rankings are loaded by the user: nothing in the package is a table.
	assert.ok(!shipped.some(f => f.endsWith(".csv")));
});

test("English and Italian have the same messages, and every id the plugin uses exists", () => {
	const en = ftlIds(read("src/locale/en-US/venuerank.ftl"));
	const it = ftlIds(read("src/locale/it-IT/venuerank.ftl"));
	assert.deepEqual([...it].sort(), [...en].sort());
	assert.equal(new Set(en).size, en.length, "no id twice");
	const source = read("src/content/plugin.js");
	// Every way plugin.js hands a message id over: t(), its helpers, l10nID, menu items, a ternary.
	const calls = [
		/\b(?:t|note|button|checkbox)\(\s*"(venuerank-[a-z0-9-]*[a-z0-9])"/g,
		/l10nID: "(venuerank-[a-z0-9-]*[a-z0-9])"/g,
		/menuitem\("[a-z-]+", "(venuerank-[a-z0-9-]*[a-z0-9])"/g,
		/\? "(venuerank-[a-z0-9-]*[a-z0-9])"\s*: "(venuerank-[a-z0-9-]*[a-z0-9])"/g,
	];
	const used = new Set(calls.flatMap(re => [...source.matchAll(re)].flatMap(m => m.slice(1).filter(Boolean))));
	assert.ok(used.size > 40, "the id patterns still find the plugin's strings: " + used.size);
	for (const id of used) assert.ok(en.includes(id), id + " is in the .ftl files");
	// Ids built at run time from a prefix: every value they can take.
	for (const code of ["not-scimago", "not-core", "wrong-edition", "download"]) assert.ok(en.includes("venuerank-error-" + code));
	for (const how of ["issn", "title", "acronym", "name", "pinned"]) assert.ok(en.includes("venuerank-how-" + how));
	for (const kind of ["scimago", "core"]) {
		assert.ok(en.includes(`venuerank-pref-${kind}-title`) && en.includes(`venuerank-pref-${kind}-how`));
	}
});

test("the repository holds no agent files or transcripts", () => {
	for (const path of [".claude", "CLAUDE.md", "AGENTS.md", "HUMANS.md"]) assert.ok(!exists(path), path);
});
