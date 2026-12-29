import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
	composeDistributionCSS,
	extractCustomProperties,
	extractVarUsages,
	validateCSS,
	validateThemeParity,
} from "../scripts/build-utils";

const readText = (path: string): string => readFileSync(path, "utf-8");

describe("CSS Architecture & Distribution Integrity", () => {
	const tokens = readText("src/lib/tokens.css");
	const lightVars = readText("src/lib/variables-light.css");
	const darkVars = readText("src/lib/variables-dark.css");
	const base = readText("src/lib/base.css");

	test("all source CSS modules pass structural validation", () => {
		for (const [label, css] of [
			["src/lib/tokens.css", tokens],
			["src/lib/variables-light.css", lightVars],
			["src/lib/variables-dark.css", darkVars],
			["src/lib/base.css", base],
		] as const) {
			const result = validateCSS(css, label);
			expect(result).toEqual({ valid: true, errors: [] });
		}
	});

	test("light and dark variable files have 100% custom property parity", () => {
		const parity = validateThemeParity(lightVars, darkVars);
		expect(parity).toEqual({
			valid: true,
			missingInDark: [],
			missingInLight: [],
		});
	});

	test("light and dark variable files declare matching color-scheme", () => {
		expect(lightVars).toContain("color-scheme: light;");
		expect(darkVars).toContain("color-scheme: dark;");
	});

	test("every CSS custom property referenced in base.css resolves in light and dark themes", () => {
		const tokenProps = new Set(extractCustomProperties(tokens));
		const lightProps = new Set([
			...tokenProps,
			...extractCustomProperties(lightVars),
		]);
		const darkProps = new Set([
			...tokenProps,
			...extractCustomProperties(darkVars),
		]);

		const usages = extractVarUsages(base);
		expect(usages.length).toBeGreaterThan(20);

		const unresolvedInLight: string[] = [];
		const unresolvedInDark: string[] = [];

		for (const usage of usages) {
			if (!lightProps.has(usage.name) && !usage.hasFallback) {
				unresolvedInLight.push(usage.name);
			}
			if (!darkProps.has(usage.name) && !usage.hasFallback) {
				unresolvedInDark.push(usage.name);
			}
		}

		expect(unresolvedInLight).toEqual([]);
		expect(unresolvedInDark).toEqual([]);
	});

	test("committed out/ bundles and theme-overrides.css match composed outputs", () => {
		const composed = composeDistributionCSS({
			tokens,
			lightVars,
			darkVars,
			base,
		});

		expect(readText("src/demo/theme-overrides.css")).toBe(
			composed.themeOverrides,
		);
		expect(readText("out/juice.css")).toBe(composed.auto);
		expect(readText("out/juice-light.css")).toBe(composed.light);
		expect(readText("out/juice-dark.css")).toBe(composed.dark);
		expect(readText("out/juice.min.css")).toBe(composed.autoMin);
		expect(readText("out/juice-light.min.css")).toBe(composed.lightMin);
		expect(readText("out/juice-dark.min.css")).toBe(composed.darkMin);
	});

	test("standalone dark bundle includes shared design tokens", () => {
		const darkCSS = readText("out/juice-dark.css");
		const darkMinCSS = readText("out/juice-dark.min.css");

		const requiredTokens = [
			"--font-sans",
			"--font-mono",
			"--font-size-body",
			"--line-height-base",
			"--space-5",
			"--content-max-width",
			"--radius-md",
			"--border-base",
			"--tap-target-min",
			"--focus-ring-width",
			"--animation-duration",
			"--z-tooltip",
			"--print-bg",
		];

		for (const token of requiredTokens) {
			expect(darkCSS).toContain(`${token}:`);
			expect(darkMinCSS).toContain(`${token}:`);
		}
	});

	test("minified outputs are valid, strictly smaller, and preserve calc() spacing", () => {
		const pairs: Array<[string, string]> = [
			["out/juice.css", "out/juice.min.css"],
			["out/juice-light.css", "out/juice-light.min.css"],
			["out/juice-dark.css", "out/juice-dark.min.css"],
		];

		for (const [rawPath, minPath] of pairs) {
			const raw = readText(rawPath);
			const min = readText(minPath);

			expect(validateCSS(raw, rawPath)).toEqual({ valid: true, errors: [] });
			expect(validateCSS(min, minPath)).toEqual({ valid: true, errors: [] });
			expect(min.length).toBeLessThan(raw.length);
			expect(min.length).toBeLessThan(25_000);
			// Ensure calc() operator whitespace survived minification
			expect(min).toContain("calc(-1 * var(--space-3) - var(--border-base))");
		}
	});

	test("distribution includes accessibility, print, logical, and opt-in layout primitives", () => {
		const autoCSS = readText("out/juice.css");
		const autoMinCSS = readText("out/juice.min.css");

		// Accessibility & media queries
		expect(autoCSS).toContain("@media (prefers-reduced-motion: reduce)");
		expect(autoMinCSS).toContain("@media (prefers-reduced-motion:reduce)");
		expect(autoCSS).toContain("@media (forced-colors: active)");
		expect(autoMinCSS).toContain("@media (forced-colors:active)");
		expect(autoCSS).toContain("@media print");
		expect(autoCSS).toContain("var(--print-bg)");
		expect(autoCSS).toContain("var(--print-text)");
		expect(autoCSS).toContain(":focus-visible");
		expect(autoCSS).toContain('aria-invalid="true"');
		expect(autoCSS).toContain(":user-invalid");

		// Screen-reader & skip-link utilities
		expect(autoCSS).toContain(".sr-only");
		expect(autoCSS).toContain(".visually-hidden");
		expect(autoCSS).toContain("[data-visually-hidden]");
		expect(autoCSS).toContain(".skip-link");

		// Container & logical spacing helpers
		expect(autoCSS).toContain("[data-container]");
		expect(autoCSS).toContain("container-type: inline-size;");
		expect(autoCSS).toContain("[data-stack]");
		expect(autoCSS).toContain("[data-cluster]");
		expect(autoCSS).toContain("margin-inline: auto;");
		expect(autoCSS).toContain("padding-inline-start:");
		expect(autoCSS).toContain("border-inline-start:");
		expect(autoCSS).toContain("text-align: start;");
		expect(autoCSS).toContain("accent-color: var(--links);");
	});
});
