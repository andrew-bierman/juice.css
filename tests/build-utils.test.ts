import { describe, expect, test } from "bun:test";
import {
	composeDistributionCSS,
	extractCustomProperties,
	extractVarUsages,
	indentCSS,
	injectVersion,
	minifyCSS,
	normalizeLineEndings,
	toDataTheme,
	validateCSS,
	validateThemeParity,
} from "../scripts/build-utils";

describe("Build Utilities", () => {
	describe("normalizeLineEndings", () => {
		test("normalizes CRLF and bare CR to LF", () => {
			expect(normalizeLineEndings("a\r\nb\rc\n")).toBe("a\nb\nc\n");
		});
	});

	describe("indentCSS", () => {
		test("indents non-empty lines and keeps blank lines empty", () => {
			const input = ":root {\r\n\t--a: 1;\r\n\r\n\t--b: 2;\r\n}";
			expect(indentCSS(input)).toBe("\t:root {\n\t\t--a: 1;\n\n\t\t--b: 2;\n\t}");
		});

		test("supports custom indentation prefix", () => {
			expect(indentCSS("a {}\nb {}", "  ")).toBe("  a {}\n  b {}");
		});
	});

	describe("toDataTheme", () => {
		test("replaces :root selector for light and dark themes", () => {
			const css = ":root {\n\t--bg: #fff;\n}";
			expect(toDataTheme(css, "light")).toBe('[data-theme="light"] {\n\t--bg: #fff;\n}');
			expect(toDataTheme(css, "dark")).toBe('[data-theme="dark"] {\n\t--bg: #fff;\n}');
		});

		test("replaces multiple :root blocks while ignoring comments and strings", () => {
			const css = [
				"/* :root inside comment should stay untouched */",
				":root {",
				'\t--note: ":root inside string";',
				"}",
				":root {",
				"\t--extra: 1;",
				"}",
			].join("\n");

			const transformed = toDataTheme(css, "dark");
			expect(transformed).toContain("/* :root inside comment should stay untouched */");
			expect(transformed).toContain('--note: ":root inside string";');
			expect(transformed.match(/\[data-theme="dark"\]/g)?.length).toBe(2);
		});

		test("does not match longer pseudo-classes starting with :root", () => {
			const css = ":root-custom {}\n:root { --ok: 1; }";
			const transformed = toDataTheme(css, "light");
			expect(transformed).toContain(":root-custom {}");
			expect(transformed).toContain('[data-theme="light"] { --ok: 1; }');
		});

		test("throws when no :root block exists", () => {
			expect(() => toDataTheme("body { color: red; }", "dark")).toThrow(
				'Expected at least one :root block when generating [data-theme="dark"] overrides',
			);
		});
	});

	describe("extractCustomProperties & validateThemeParity", () => {
		test("extracts custom properties while ignoring comments and strings", () => {
			const css = `
				/* --commented-out: #000; */
				:root {
					--background: #fff;
					--text-main: #111;
					--note: "--fake-prop: red;";
					--background: #eee;
				}
			`;
			expect(extractCustomProperties(css)).toEqual([
				"--background",
				"--text-main",
				"--note",
			]);
		});

		test("reports matching light and dark themes as valid", () => {
			const light = ":root { --bg: #fff; --fg: #000; }";
			const dark = ":root { --fg: #fff; --bg: #000; }";
			expect(validateThemeParity(light, dark)).toEqual({
				valid: true,
				missingInDark: [],
				missingInLight: [],
			});
		});

		test("detects missing variables in either theme", () => {
			const light = ":root { --bg: #fff; --only-light: #aaa; }";
			const dark = ":root { --bg: #000; --only-dark: #222; }";
			expect(validateThemeParity(light, dark)).toEqual({
				valid: false,
				missingInDark: ["--only-light"],
				missingInLight: ["--only-dark"],
			});
		});
	});

	describe("extractVarUsages", () => {
		test("extracts plain and fallback var() references including nested fallbacks", () => {
			const css = `
				/* var(--ignored-comment) */
				.box {
					color: var(--text-main);
					gap: var(--stack-gap, var(--space-4));
					content: "var(--ignored-string)";
				}
			`;
			expect(extractVarUsages(css)).toEqual([
				{ name: "--text-main", hasFallback: false, fallback: null },
				{ name: "--stack-gap", hasFallback: true, fallback: "var(--space-4)" },
				{ name: "--space-4", hasFallback: false, fallback: null },
			]);
		});
	});

	describe("validateCSS", () => {
		test("accepts valid CSS including braces inside strings and comments", () => {
			const css = `
				/* { unclosed comment brace is fine */
				:root {
					--arrow: url("data:image/svg+xml,<svg>{[(");
					--quote: "'";
				}
			`;
			expect(validateCSS(css, "test.css")).toEqual({
				valid: true,
				errors: [],
			});
		});

		test("rejects empty CSS", () => {
			const result = validateCSS("   \n\t  ", "empty.css");
			expect(result.valid).toBe(false);
			expect(result.errors).toContain("empty.css is empty");
		});

		test("detects unbalanced braces, parens, brackets, strings, and comments", () => {
			expect(validateCSS("a { color: red;", "a.css").valid).toBe(false);
			expect(validateCSS("a { color: red; }}", "b.css").valid).toBe(false);
			expect(validateCSS("a { width: calc(100%; }", "c.css").valid).toBe(false);
			expect(validateCSS("a[href { color: red; }", "d.css").valid).toBe(false);
			expect(validateCSS('a { content: "unclosed; }', "e.css").valid).toBe(
				false,
			);
			expect(validateCSS("/* unclosed comment", "f.css").valid).toBe(false);
		});
	});

	describe("minifyCSS", () => {
		test("strips comments outside strings and preserves comments inside strings", () => {
			const css = `
				/* Strip this comment */
				a {
					content: "/* Keep this comment */";
					color: var(--links);
				}
			`;
			expect(minifyCSS(css)).toBe(
				'a{content:"/* Keep this comment */";color:var(--links)}',
			);
		});

		test("preserves required spaces around + and - in calc(), min(), max(), clamp()", () => {
			const css = `
				.box {
					margin-top: calc(-1 * var(--space-3) - var(--border-base));
					width: calc(100% + 2rem);
					padding: clamp(1rem, 2vw + 0.5rem, 3rem);
					height: min(100vh - 4rem, 800px);
				}
			`;
			const min = minifyCSS(css);
			expect(min).toContain("calc(-1 * var(--space-3) - var(--border-base))");
			expect(min).toContain("calc(100% + 2rem)");
			expect(min).toContain("clamp(1rem,2vw + 0.5rem,3rem)");
			expect(min).toContain("min(100vh - 4rem,800px)");
		});

		test("preserves descendant combinator space before pseudo-classes", () => {
			const css = `
				nav :focus-visible,
				form :is(input, select) {
					outline: 3px solid var(--focus);
				}
			`;
			expect(minifyCSS(css)).toBe(
				"nav :focus-visible,form :is(input,select){outline:3px solid var(--focus)}",
			);
		});

		test("compacts sibling combinators while preserving media query keywords", () => {
			const css = `
				details + details {
					border-top: none;
				}
				@media screen and (prefers-reduced-motion: reduce) {
					:root {
						--animation-duration: 0.01ms;
					}
				}
			`;
			expect(minifyCSS(css)).toBe(
				"details+details{border-top:none}@media screen and (prefers-reduced-motion:reduce){:root{--animation-duration:0.01ms}}",
			);
		});

		test("preserves data-URI strings, unquoted urls, and escaped typographic quotes", () => {
			const css = `
				:root {
					--arrow: url("data:image/svg+xml;charset=utf-8,%3Csvg%3E %3C/svg%3E");
					--icon: url(https://example.com/a:b;c.svg);
				}
				q {
					quotes: "\\201C" "\\201D" "\\2018" "\\2019";
				}
			`;
			const min = minifyCSS(css);
			expect(min).toContain(
				'--arrow:url("data:image/svg+xml;charset=utf-8,%3Csvg%3E %3C/svg%3E")',
			);
			expect(min).toContain("--icon:url(https://example.com/a:b;c.svg)");
			expect(min).toContain('q{quotes:"\\201C" "\\201D" "\\2018" "\\2019"}');
		});

		test("removes spaces immediately inside parentheses and redundant semicolons", () => {
			const css = `
				input:not( [type="color"] ) {
					display: block;;
				}
			`;
			expect(minifyCSS(css)).toBe('input:not([type="color"]){display:block}');
		});

		test("handles unclosed comments safely without throwing", () => {
			expect(minifyCSS("a { color: red; } /* dangling")).toBe("a{color:red}");
		});
	});

	describe("composeDistributionCSS (snapshot fixtures)", () => {
		const fixtureSources = {
			tokens: "/* tokens */\n:root {\n\t--space-4: 1rem;\n}",
			lightVars: ":root {\n\tcolor-scheme: light;\n\t--bg: #ffffff;\n}",
			darkVars: ":root {\n\tcolor-scheme: dark;\n\t--bg: #000000;\n}",
			base: "body {\n\tpadding: var(--space-4);\n\tbackground: var(--bg);\n}",
		};

		test("includes shared tokens in auto, light, and standalone dark outputs", () => {
			const outputs = composeDistributionCSS(fixtureSources);

			expect(outputs.light).toBe(
				[
					"/* tokens */",
					":root {",
					"\t--space-4: 1rem;",
					"}",
					"",
					":root {",
					"\tcolor-scheme: light;",
					"\t--bg: #ffffff;",
					"}",
					"",
					"body {",
					"\tpadding: var(--space-4);",
					"\tbackground: var(--bg);",
					"}",
					"",
				].join("\n"),
			);

			expect(outputs.dark).toBe(
				[
					"/* tokens */",
					":root {",
					"\t--space-4: 1rem;",
					"}",
					"",
					":root {",
					"\tcolor-scheme: dark;",
					"\t--bg: #000000;",
					"}",
					"",
					"body {",
					"\tpadding: var(--space-4);",
					"\tbackground: var(--bg);",
					"}",
					"",
				].join("\n"),
			);

			expect(outputs.lightMin).toBe(
				":root{--space-4:1rem}:root{color-scheme:light;--bg:#ffffff}body{padding:var(--space-4);background:var(--bg)}",
			);
			expect(outputs.darkMin).toBe(
				":root{--space-4:1rem}:root{color-scheme:dark;--bg:#000000}body{padding:var(--space-4);background:var(--bg)}",
			);
			expect(outputs.autoMin).toBe(
				':root{--space-4:1rem}:root{color-scheme:light;--bg:#ffffff}@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#000000}}[data-theme="light"]{color-scheme:light;--bg:#ffffff}[data-theme="dark"]{color-scheme:dark;--bg:#000000}body{padding:var(--space-4);background:var(--bg)}',
			);
		});

		test("themeOverrides only contains theme color blocks without duplicating static tokens", () => {
			const outputs = composeDistributionCSS(fixtureSources);

			expect(outputs.themeOverrides).toContain('[data-theme="light"]');
			expect(outputs.themeOverrides).toContain('[data-theme="dark"]');
			expect(outputs.themeOverrides).not.toContain("--space-4");
		});
	});

	describe("injectVersion", () => {
		test("replaces all {{VERSION}} placeholders", () => {
			const html = "<small>v{{VERSION}}</small><link href='@{{VERSION}}'>";
			expect(injectVersion(html, "1.2.3")).toBe(
				"<small>v1.2.3</small><link href='@1.2.3'>",
			);
		});

		test("throws on blank version string", () => {
			expect(() => injectVersion("v{{VERSION}}", "   ")).toThrow(
				"Package version must be a non-empty string",
			);
		});
	});
});
