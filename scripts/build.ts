#!/usr/bin/env bun

/**
 * juice.css Build Script
 * Leverages Bun's native APIs for optimal performance
 *
 * Generates two output directories:
 * - out/  : CSS distribution files only (committed to GitHub for CDN/direct usage)
 * - dist/ : Complete demo site (gitignored, for Cloudflare deployment)
 */

import { build, file, write } from "bun";
import { mkdir, rm } from "node:fs/promises";
import {
	composeDistributionCSS,
	injectVersion,
	validateCSS,
	validateThemeParity,
} from "./build-utils";

const formatKB = (content: string): string =>
	`${(Buffer.byteLength(content, "utf-8") / 1024).toFixed(2)} KB`;

console.log("📦 Building juice.css...");

// Clean dist/ and ensure output directories exist
await rm("dist", { recursive: true, force: true });
await Promise.all([
	mkdir("out", { recursive: true }),
	mkdir("dist", { recursive: true }),
]);

// Read and validate package.json version
const pkg = (await file("package.json").json()) as { version?: unknown };
if (typeof pkg.version !== "string" || pkg.version.trim().length === 0) {
	console.error("❌ Invalid or missing 'version' field in package.json");
	process.exit(1);
}
const version = pkg.version.trim();
console.log(`📌 Version: ${version}`);

// Read library source files in parallel
const [tokens, lightVars, darkVars, base] = await Promise.all([
	file("src/lib/tokens.css").text(),
	file("src/lib/variables-light.css").text(),
	file("src/lib/variables-dark.css").text(),
	file("src/lib/base.css").text(),
]);

// Guard against light/dark theme token drift
const parity = validateThemeParity(lightVars, darkVars);
if (!parity.valid) {
	console.error("❌ Light and dark theme variables are out of sync!");
	if (parity.missingInDark.length > 0) {
		console.error(
			`   Missing in variables-dark.css: ${parity.missingInDark.join(", ")}`,
		);
	}
	if (parity.missingInLight.length > 0) {
		console.error(
			`   Missing in variables-light.css: ${parity.missingInLight.join(", ")}`,
		);
	}
	process.exit(1);
}

// Compose all distribution CSS bundles and dev theme overrides
const outputs = composeDistributionCSS({
	tokens,
	lightVars,
	darkVars,
	base,
});

// Validate every generated CSS artifact before writing to disk
const validationTargets: Array<[string, string]> = [
	["src/demo/theme-overrides.css", outputs.themeOverrides],
	["out/juice.css", outputs.auto],
	["out/juice-light.css", outputs.light],
	["out/juice-dark.css", outputs.dark],
	["out/juice.min.css", outputs.autoMin],
	["out/juice-light.min.css", outputs.lightMin],
	["out/juice-dark.min.css", outputs.darkMin],
];

for (const [label, css] of validationTargets) {
	const result = validateCSS(css, label);
	if (!result.valid) {
		console.error(`❌ CSS validation failed for ${label}:`);
		for (const error of result.errors) {
			console.error(`   • ${error}`);
		}
		process.exit(1);
	}
}

// Write theme-overrides.css and all CSS bundles in parallel
await Promise.all([
	write("src/demo/theme-overrides.css", outputs.themeOverrides),
	// out/ - unminified
	write("out/juice.css", outputs.auto),
	write("out/juice-light.css", outputs.light),
	write("out/juice-dark.css", outputs.dark),
	// out/ - minified
	write("out/juice.min.css", outputs.autoMin),
	write("out/juice-light.min.css", outputs.lightMin),
	write("out/juice-dark.min.css", outputs.darkMin),
	// dist/ (for Cloudflare)
	write("dist/juice.css", outputs.auto),
	write("dist/juice-light.css", outputs.light),
	write("dist/juice-dark.css", outputs.dark),
]);

// Build HTML for dist/ - Bun automatically bundles all <script> and <link> tags
const distHTMLResult = await build({
	entrypoints: ["src/demo/index.html"],
	outdir: "dist",
	minify: true,
});

if (!distHTMLResult.success) {
	console.error("❌ Build failed!");
	for (const log of distHTMLResult.logs) {
		console.error(log);
	}
	process.exit(1);
}

// Inject version into dist/index.html (replace {{VERSION}} placeholders)
const distHTML = await file("dist/index.html").text();
const versionedHTML = injectVersion(distHTML, version);
await write("dist/index.html", versionedHTML);

console.log("✅ Build complete!");
console.log("\n📦 Distribution files (out/) - CSS only for GitHub/CDN:");
console.log(
	`   • out/juice.css (${formatKB(outputs.auto)}) / out/juice.min.css (${formatKB(outputs.autoMin)})`,
);
console.log(
	`   • out/juice-light.css (${formatKB(outputs.light)}) / out/juice-light.min.css (${formatKB(outputs.lightMin)})`,
);
console.log(
	`   • out/juice-dark.css (${formatKB(outputs.dark)}) / out/juice-dark.min.css (${formatKB(outputs.darkMin)})`,
);
console.log("\n🌐 Demo site files (dist/) - bundled by Bun:");
console.log("   • dist/index.html + JS/CSS assets (auto-hashed)");
