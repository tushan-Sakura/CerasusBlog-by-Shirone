/**
 * Run yCENzh/shirones' complete pre-publish pipeline against this exact
 * Shirone checkout. `pnpm all` covers the pipeline tests, template generation,
 * package build, packed-tarball/CLI validation, and override tests; it never
 * publishes. CI sets up Node and pnpm, while this script owns the temporary
 * cross-repository refs and removes them afterward.
 */

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const THEME_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const PIPELINE_REPO = "https://github.com/yCENzh/shirones.git";
const PIPELINE_COMMIT = "4291a59d63b3aa3e4b9a5e954c9b518598573724";
const TEMP_BASE = process.env.RUNNER_TEMP || tmpdir();
const TEMP_DIR = await mkdtemp(join(TEMP_BASE, "shirones-pipeline-tests-"));
const PIPELINE_DIR = join(TEMP_DIR, "shirones");
const THEME_REF = `ci/shirones-${randomUUID()}`;
let themeRefCreated = false;
const CONTENT_OWNED_PATHS = [
	"src/content",
	"src/data",
	"src/user/user-config.ts",
	"src/config/FooterConfig.html",
	"public/images",
	"public/assets/banner",
	"public/assets/music",
	"public/assets/projects",
	"public/assets/anime",
];

const EMPTY_USER_CONFIG = `/** Generated empty override module for package validation. */
export const userConfigOverrides: Readonly<Record<string, unknown>> = {};
export const userConfigSources: readonly string[] = [];
`;

const PACKAGE_VALIDATION_FILES = new Map([
	[
		"src/content/posts/ci-package-validation.md",
		`---
title: CI package validation
published: 2026-01-01
description: Temporary content used only by the package validation pipeline.
---

This file is generated in a temporary CI-only branch.
`,
	],
	["src/content/spec/about.md", "# About\n"],
	["src/content/moments/.gitkeep", ""],
	["src/content/series/.gitkeep", ""],
	["src/user/user-config.ts", EMPTY_USER_CONFIG],
	[
		"src/data/anime.ts",
		`import type { AnimeIdentity } from "../types/animeConfig.ts";

export type AnimeStatus =
\t| "watching"
\t| "completed"
\t| "planned"
\t| "onHold"
\t| "dropped";

export interface AnimeItem {
\ttitle: string;
\tcover?: string;
\tlink?: string;
\tstatus: AnimeStatus;
\trating: number;
\tprogress?: { watched: number; total: number };
\tdescription?: string;
\tyear: string;
\tstudio?: string;
\tgenres: string[];
\tperiod?: { start: string; end: string };
\tidentity?: AnimeIdentity;
}

export const animeData: AnimeItem[] = [
];
`,
	],
	[
		"src/data/compass.ts",
		`export interface CompassEntry {
\tlabel: string;
\thref: string;
\tnote?: string;
\ticon?: string;
\timage?: string;
}

export interface CompassShelf {
\tkey: string;
\tname: string;
\ticon?: string;
\tblurb?: string;
\tentries: CompassEntry[];
}

export const compassData: CompassShelf[] = [
];
`,
	],
	[
		"src/data/devices.ts",
		`import type { DeviceItem } from "@/types/devicesConfig";

export const devicesData: DeviceItem[] = [
];
`,
	],
	[
		"src/data/friends.ts",
		`export interface FriendItem {
\tid: number;
\ttitle: string;
\timgurl: string;
\tdesc: string;
\tsiteurl: string;
\ttags: string[];
}

export const friendsData: FriendItem[] = [
];

export function getFriendsList(): FriendItem[] {
\treturn friendsData;
}

export function getShuffledFriendsList(): FriendItem[] {
\treturn [];
}
`,
	],
	[
		"src/data/games.ts",
		`import type { GameItem } from "@/types/gamesConfig";

export const gamesData: GameItem[] = [
];
`,
	],
	[
		"src/data/music.ts",
		`import type { TrackDescriptor } from "@/types/musicConfig";

export const musicTracks: readonly TrackDescriptor[] = [
];
`,
	],
	[
		"src/data/projects.ts",
		`import type { ProjectItem } from "@/types/projectsConfig";

export const projectsData: ProjectItem[] = [
];
`,
	],
	[
		"src/data/skills.ts",
		`import type { SkillItem } from "@/types/skillsConfig";

export const skillsData: SkillItem[] = [
];
`,
	],
	[
		"src/data/timeline.ts",
		`import type { TimelineItem } from "@/types/timelineConfig";

export const timelineData: TimelineItem[] = [
];
`,
	],
]);

function run(command, args, { cwd, env } = {}) {
	let executable = command;
	let commandArgs = args;

	// pnpm's Windows shim is a .cmd file; invoke it through cmd.exe for local
	// runs on the repository's supported Windows development environment.
	if (command === "pnpm" && process.platform === "win32") {
		executable = process.env.ComSpec || "cmd.exe";
		commandArgs = ["/d", "/s", "/c", `pnpm.cmd ${args.join(" ")}`];
	}

	execFileSync(executable, commandArgs, {
		cwd,
		env: { ...process.env, ...env },
		stdio: "inherit",
	});
}

function createThemeRef() {
	console.log(
		`[shirones-validation] creating temporary theme ref ${THEME_REF}`,
	);
	const indexFile = join(TEMP_DIR, "theme-content.index");
	const identity = {
		GIT_INDEX_FILE: indexFile,
		GIT_AUTHOR_NAME: "github-actions[bot]",
		GIT_AUTHOR_EMAIL:
			"41898282+github-actions[bot]@users.noreply.github.com",
		GIT_COMMITTER_NAME: "github-actions[bot]",
		GIT_COMMITTER_EMAIL:
			"41898282+github-actions[bot]@users.noreply.github.com",
	};
	const gitEnv = { ...process.env, ...identity };

	run("git", ["read-tree", "HEAD"], { cwd: THEME_DIR, env: identity });
	run(
		"git",
		["rm", "--cached", "-r", "--ignore-unmatch", "--", ...CONTENT_OWNED_PATHS],
		{ cwd: THEME_DIR, env: identity },
	);
	if (existsSync(join(THEME_DIR, "src", "assets", "images"))) {
		run("git", ["add", "--force", "--", "src/assets/images"], {
			cwd: THEME_DIR,
			env: identity,
		});
	}
	for (const [path, contents] of PACKAGE_VALIDATION_FILES) {
		const blob = execFileSync("git", ["hash-object", "-w", "--stdin"], {
			cwd: THEME_DIR,
			env: gitEnv,
			input: contents,
			encoding: "utf8",
		}).trim();
		run(
			"git",
			["update-index", "--add", "--cacheinfo", "100644", blob, path],
			{ cwd: THEME_DIR, env: identity },
		);
	}
	const tree = execFileSync("git", ["write-tree"], {
		cwd: THEME_DIR,
		env: gitEnv,
		encoding: "utf8",
	}).trim();
	const commit = execFileSync(
		"git",
		[
			"commit-tree",
			tree,
			"-p",
			"HEAD",
			"-m",
			"ci: include materialized site content",
		],
		{
			cwd: THEME_DIR,
			env: gitEnv,
			encoding: "utf8",
		},
	).trim();
	run("git", ["branch", "--force", THEME_REF, commit], { cwd: THEME_DIR });
}

function patchForkOverrideExpectations() {
	const overrideTest = join(PIPELINE_DIR, "scripts", "override-test.mjs");
	const source = readFileSync(overrideTest, "utf8");
	const needle =
		"const unexpected = gap.filter((m) => !KNOWN_UNREACHABLE.has(m));";
	if (!source.includes(needle)) {
		throw new Error(
			"Shirones override-test changed; update the fork-specific reachable component allowlist.",
		);
	}
	const forkReachable = [
		"components-atoms-display-Badge",
		"components-atoms-display-Divider",
		"components-atoms-selection-Checkbox",
		"components-molecules-ArticleDiscoveryItem",
		"components-molecules-ImageWrapper",
		"components-molecules-SeriesCard",
		"components-organisms-EncryptedContent",
	];
	const replacement = `const FORK_REACHABLE = new Set(${JSON.stringify(
		forkReachable,
		null,
		"\t",
	)});
	const unexpected = gap.filter(
		(m) => !KNOWN_UNREACHABLE.has(m) && !FORK_REACHABLE.has(m),
	);`;
	writeFileSync(overrideTest, source.replace(needle, replacement));
}

try {
	createThemeRef();
	themeRefCreated = true;

	console.log(
		`[shirones-validation] fetching ${PIPELINE_REPO}@${PIPELINE_COMMIT}`,
	);
	run("git", ["init", "--quiet", PIPELINE_DIR], { cwd: TEMP_DIR });
	run("git", ["-C", PIPELINE_DIR, "remote", "add", "origin", PIPELINE_REPO], {
		cwd: TEMP_DIR,
	});
	run(
		"git",
		["-C", PIPELINE_DIR, "fetch", "--depth=1", "origin", PIPELINE_COMMIT],
		{ cwd: TEMP_DIR },
	);
	run("git", ["-C", PIPELINE_DIR, "checkout", "--detach", "FETCH_HEAD"], {
		cwd: TEMP_DIR,
	});
	const fetchedCommit = execFileSync(
		"git",
		["-C", PIPELINE_DIR, "rev-parse", "HEAD"],
		{ encoding: "utf8" },
	).trim();
	if (fetchedCommit !== PIPELINE_COMMIT) {
		throw new Error(
			`Expected Shirones ${PIPELINE_COMMIT}, fetched ${fetchedCommit}`,
		);
	}

	console.log("[shirones-validation] installing pipeline dependencies");
	run("pnpm", ["install", "--frozen-lockfile"], { cwd: PIPELINE_DIR });

	console.log(
		"[shirones-validation] running full package validation with `pnpm all`",
	);
	patchForkOverrideExpectations();
	run("pnpm", ["all"], {
		cwd: PIPELINE_DIR,
		env: {
			CONTENT_DIR: "",
			CONTENT_REPO_URL: "",
			SHIRONE_CONTENT_SYNC: "0",
			SHIRONES_UPSTREAM_REPO: pathToFileURL(THEME_DIR).href,
			SHIRONES_UPSTREAM_REF: THEME_REF,
		},
	});
} finally {
	if (themeRefCreated) {
		try {
			run("git", ["branch", "--delete", "--force", THEME_REF], {
				cwd: THEME_DIR,
			});
		} catch (error) {
			console.warn(
				`[shirones-validation] could not delete temporary ref: ${error.message}`,
			);
		}
	}
	await rm(TEMP_DIR, { recursive: true, force: true });
}
