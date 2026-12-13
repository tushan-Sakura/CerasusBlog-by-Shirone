/**
 * Run yCENzh/shirones' complete pre-publish pipeline against this exact
 * Shirone checkout. `pnpm all` covers the pipeline tests, template generation,
 * package build, packed-tarball/CLI validation, and override tests; it never
 * publishes. CI sets up Node and pnpm, while this script owns the temporary
 * cross-repository refs and removes them afterward.
 */

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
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
let syntheticPostPath = null;
const MATERIALIZED_CONTENT_PATHS = [
	"src/content",
	"src/data",
	"src/user/user-config.ts",
	"src/config/FooterConfig.html",
	"src/assets/images",
	"public/images",
	"public/assets/banner",
	"public/assets/music",
	"public/assets/projects",
];

function materializedContentPaths() {
	const paths = MATERIALIZED_CONTENT_PATHS.filter((path) =>
		existsSync(join(THEME_DIR, path)),
	);
	const animeDirectory = join(THEME_DIR, "public", "assets", "anime");
	if (!existsSync(animeDirectory)) return paths;

	for (const entry of readdirSync(animeDirectory, { withFileTypes: true })) {
		if (entry.isFile() && entry.name.toLowerCase().endsWith(".webp")) {
			paths.push(`public/assets/anime/${entry.name}`);
		}
	}
	return paths;
}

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
	const paths = materializedContentPaths();
	const postsDirectory = join(THEME_DIR, "src", "content", "posts");
	const hasTopLevelPost =
		existsSync(postsDirectory) &&
		readdirSync(postsDirectory, { withFileTypes: true }).some(
			(entry) => entry.isFile() && /\.(md|mdx)$/i.test(entry.name),
		);
	if (!hasTopLevelPost) {
		mkdirSync(postsDirectory, { recursive: true });
		syntheticPostPath = join(postsDirectory, "ci-package-validation.md");
		writeFileSync(
			syntheticPostPath,
			`---
title: CI package validation
published: 2026-01-01
description: Temporary content used only by the package validation pipeline.
---

This file is generated in a temporary CI-only branch.
`,
		);
		paths.push("src/content/posts/ci-package-validation.md");
	}
	if (paths.length > 0) {
		run("git", ["add", "--force", "--", ...paths], {
			cwd: THEME_DIR,
			env: identity,
		});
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
	if (syntheticPostPath) {
		rmSync(syntheticPostPath, { force: true });
	}
	await rm(TEMP_DIR, { recursive: true, force: true });
}
