/**
 * Pure, zero-dependency CSS build, validation, and minification utilities
 * for juice.css. Separated from scripts/build.ts for direct unit testing.
 */

export type ThemeName = "light" | "dark";

export interface DistributionSources {
	tokens: string;
	lightVars: string;
	darkVars: string;
	base: string;
}

export interface DistributionOutputs {
	themeOverrides: string;
	auto: string;
	light: string;
	dark: string;
	autoMin: string;
	lightMin: string;
	darkMin: string;
}

export interface CSSValidationResult {
	valid: boolean;
	errors: string[];
}

export interface ThemeParityResult {
	valid: boolean;
	missingInDark: string[];
	missingInLight: string[];
}

export interface VarUsage {
	name: string;
	hasFallback: boolean;
	fallback: string | null;
}

const NESTING_AT_RULES = new Set([
	"@media",
	"@supports",
	"@container",
	"@layer",
	"@document",
	"@scope",
	"@starting-style",
	"@keyframes",
	"@-webkit-keyframes",
]);

const MATH_FUNCTIONS = new Set(["calc", "min", "max", "clamp"]);

const isWhitespace = (ch: string): boolean =>
	ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === "\f";

const isIdentChar = (ch: string): boolean =>
	(ch >= "a" && ch <= "z") ||
	(ch >= "A" && ch <= "Z") ||
	(ch >= "0" && ch <= "9") ||
	ch === "-" ||
	ch === "_";

/**
 * Normalize CRLF and bare CR line endings to LF.
 */
export function normalizeLineEndings(content: string): string {
	return content.replace(/\r\n?/g, "\n");
}

/**
 * Indent every non-empty line in a CSS snippet.
 */
export function indentCSS(content: string, prefix = "\t"): string {
	return normalizeLineEndings(content)
		.split("\n")
		.map((line) => (line.trim().length > 0 ? `${prefix}${line}` : ""))
		.join("\n");
}

/**
 * Replace `:root` selectors (outside comments and strings) with `[data-theme="<theme>"]`.
 * Throws if no `:root` selector is found to catch malformed theme variable files early.
 */
export function toDataTheme(content: string, theme: ThemeName): string {
	const normalized = normalizeLineEndings(content);
	let result = "";
	let replacements = 0;
	let i = 0;

	while (i < normalized.length) {
		const ch = normalized.charAt(i);
		const next = normalized.charAt(i + 1);

		// Preserve comments verbatim
		if (ch === "/" && next === "*") {
			const end = normalized.indexOf("*/", i + 2);
			if (end === -1) {
				result += normalized.slice(i);
				break;
			}
			result += normalized.slice(i, end + 2);
			i = end + 2;
			continue;
		}

		// Preserve strings verbatim
		if (ch === '"' || ch === "'") {
			const quote = ch;
			let j = i + 1;
			while (j < normalized.length) {
				const c = normalized.charAt(j);
				if (c === "\\") {
					j += 2;
					continue;
				}
				if (c === quote) {
					j += 1;
					break;
				}
				j += 1;
			}
			result += normalized.slice(i, j);
			i = j;
			continue;
		}

		// Match standalone :root selector token
		if (
			ch === ":" &&
			normalized.slice(i, i + 5) === ":root" &&
			!isIdentChar(normalized.charAt(i + 5))
		) {
			result += `[data-theme="${theme}"]`;
			replacements += 1;
			i += 5;
			continue;
		}

		result += ch;
		i += 1;
	}

	if (replacements === 0) {
		throw new Error(
			`Expected at least one :root block when generating [data-theme="${theme}"] overrides`,
		);
	}

	return result;
}

/**
 * Strip comments and quoted strings (replacing them with spaces) for structural scanning.
 */
function stripCommentsAndStrings(css: string): string {
	let out = "";
	let i = 0;

	while (i < css.length) {
		const ch = css.charAt(i);
		const next = css.charAt(i + 1);

		if (ch === "/" && next === "*") {
			const end = css.indexOf("*/", i + 2);
			if (end === -1) {
				break;
			}
			out += " ";
			i = end + 2;
			continue;
		}

		if (ch === '"' || ch === "'") {
			const quote = ch;
			let j = i + 1;
			while (j < css.length) {
				const c = css.charAt(j);
				if (c === "\\") {
					j += 2;
					continue;
				}
				if (c === quote) {
					j += 1;
					break;
				}
				j += 1;
			}
			out += " ";
			i = j;
			continue;
		}

		out += ch;
		i += 1;
	}

	return out;
}

/**
 * Extract all unique CSS custom property declarations (`--name: ...`) in declaration order,
 * ignoring comments and string literals.
 */
export function extractCustomProperties(css: string): string[] {
	const cleaned = stripCommentsAndStrings(css);
	const seen = new Set<string>();
	const props: string[] = [];
	const regex = /(?:^|[;{]\s*)(--[a-zA-Z0-9_-]+)\s*:/gm;

	let match: RegExpExecArray | null = regex.exec(cleaned);
	while (match !== null) {
		const name = match[1];
		if (name && !seen.has(name)) {
			seen.add(name);
			props.push(name);
		}
		match = regex.exec(cleaned);
	}

	return props;
}

/**
 * Extract all `var(--name)` and `var(--name, fallback)` references from CSS,
 * ignoring comments and string literals.
 */
export function extractVarUsages(css: string): VarUsage[] {
	const cleaned = stripCommentsAndStrings(css);
	const usages: VarUsage[] = [];
	let i = 0;

	while (i < cleaned.length) {
		const idx = cleaned.indexOf("var(", i);
		if (idx === -1) {
			break;
		}

		// Ensure "var(" is not part of a longer identifier like "myvar("
		if (idx > 0 && isIdentChar(cleaned.charAt(idx - 1))) {
			i = idx + 4;
			continue;
		}

		// Find matching closing paren supporting nested var() calls
		let depth = 1;
		let j = idx + 4;
		while (j < cleaned.length && depth > 0) {
			const c = cleaned.charAt(j);
			if (c === "(") depth += 1;
			else if (c === ")") depth -= 1;
			j += 1;
		}

		if (depth !== 0) {
			i = idx + 4;
			continue;
		}

		const inner = cleaned.slice(idx + 4, j - 1).trim();
		const commaIndex = inner.indexOf(",");
		if (commaIndex === -1) {
			if (inner.startsWith("--")) {
				usages.push({ name: inner, hasFallback: false, fallback: null });
			}
		} else {
			const name = inner.slice(0, commaIndex).trim();
			const fallback = inner.slice(commaIndex + 1).trim();
			if (name.startsWith("--")) {
				usages.push({ name, hasFallback: true, fallback });
			}
		}

		// Advance past "var(" so nested var() fallbacks are also discovered
		i = idx + 4;
	}

	return usages;
}

/**
 * Verify that light and dark theme stylesheets define the exact same set of custom properties.
 */
export function validateThemeParity(
	lightCSS: string,
	darkCSS: string,
): ThemeParityResult {
	const lightProps = extractCustomProperties(lightCSS);
	const darkProps = extractCustomProperties(darkCSS);
	const lightSet = new Set(lightProps);
	const darkSet = new Set(darkProps);

	const missingInDark = lightProps.filter((prop) => !darkSet.has(prop));
	const missingInLight = darkProps.filter((prop) => !lightSet.has(prop));

	return {
		valid: missingInDark.length === 0 && missingInLight.length === 0,
		missingInDark,
		missingInLight,
	};
}

/**
 * Validate CSS structural integrity: non-empty content, balanced braces/parens/brackets,
 * and properly closed strings and block comments.
 */
export function validateCSS(css: string, label = "CSS"): CSSValidationResult {
	const errors: string[] = [];

	if (css.trim().length === 0) {
		return { valid: false, errors: [`${label} is empty`] };
	}

	let braceDepth = 0;
	let parenDepth = 0;
	let bracketDepth = 0;
	let i = 0;

	while (i < css.length) {
		const ch = css.charAt(i);
		const next = css.charAt(i + 1);

		// Block comment
		if (ch === "/" && next === "*") {
			const end = css.indexOf("*/", i + 2);
			if (end === -1) {
				errors.push(`${label} has an unclosed block comment`);
				break;
			}
			i = end + 2;
			continue;
		}

		// Quoted string
		if (ch === '"' || ch === "'") {
			const quote = ch;
			let closed = false;
			let j = i + 1;
			while (j < css.length) {
				const c = css.charAt(j);
				if (c === "\\") {
					j += 2;
					continue;
				}
				if (c === quote) {
					closed = true;
					j += 1;
					break;
				}
				j += 1;
			}
			if (!closed) {
				errors.push(`${label} has an unclosed ${quote} string`);
				break;
			}
			i = j;
			continue;
		}

		if (ch === "{") braceDepth += 1;
		else if (ch === "}") {
			braceDepth -= 1;
			if (braceDepth < 0) {
				errors.push(`${label} has an unexpected closing '}'`);
				braceDepth = 0;
			}
		} else if (ch === "(") parenDepth += 1;
		else if (ch === ")") {
			parenDepth -= 1;
			if (parenDepth < 0) {
				errors.push(`${label} has an unexpected closing ')'`);
				parenDepth = 0;
			}
		} else if (ch === "[") bracketDepth += 1;
		else if (ch === "]") {
			bracketDepth -= 1;
			if (bracketDepth < 0) {
				errors.push(`${label} has an unexpected closing ']'`);
				bracketDepth = 0;
			}
		}

		i += 1;
	}

	if (braceDepth > 0) {
		errors.push(`${label} has ${braceDepth} unclosed '{'`);
	}
	if (parenDepth > 0) {
		errors.push(`${label} has ${parenDepth} unclosed '('`);
	}
	if (bracketDepth > 0) {
		errors.push(`${label} has ${bracketDepth} unclosed '['`);
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Determine whether the current prelude represents a nesting at-rule block
 * (e.g. `@media`, `@supports`, `@container`) whose body contains style rules.
 */
function isNestingAtRulePrelude(prelude: string): boolean {
	const trimmed = prelude.trimStart();
	if (!trimmed.startsWith("@")) {
		return false;
	}
	let end = 1;
	while (end < trimmed.length && isIdentChar(trimmed.charAt(end))) {
		end += 1;
	}
	const keyword = trimmed.slice(0, end).toLowerCase();
	return NESTING_AT_RULES.has(keyword);
}

/**
 * Extract the trailing CSS identifier immediately before the current output end.
 */
function trailingIdentifier(output: string): string {
	let end = output.length;
	while (end > 0 && isIdentChar(output.charAt(end - 1))) {
		end -= 1;
	}
	return output.slice(end).toLowerCase();
}

/**
 * Tokenizer-aware CSS minifier.
 *
 * Preserves:
 * - Quoted strings and escape sequences verbatim
 * - Unquoted `url(...)` values verbatim
 * - Required whitespace around `+` and `-` inside `calc()`, `min()`, `max()`, `clamp()`
 * - Descendant combinator spaces before `:` in selectors (e.g. `nav :focus-visible`)
 * - Spaces between at-rule keywords (`@media`, `and`, `not`, `or`) and `(`
 */
export function minifyCSS(css: string): string {
	const normalized = normalizeLineEndings(css);
	const blockStack: Array<"rules" | "declarations"> = [];
	const parenStack: Array<{ isMath: boolean; isAtRuleFeature: boolean }> = [];

	let out = "";
	let currentPrelude = "";
	let pendingSpace = false;
	let i = 0;

	const currentBlock = (): "rules" | "declarations" =>
		blockStack[blockStack.length - 1] ?? "rules";

	const inMathParen = (): boolean =>
		parenStack.length > 0 &&
		(parenStack[parenStack.length - 1]?.isMath ?? false);

	const inAtRuleFeatureParen = (): boolean =>
		parenStack.length > 0 &&
		(parenStack[parenStack.length - 1]?.isAtRuleFeature ?? false);

	const allowsTrailingSpace = (lastOut: string): boolean =>
		lastOut !== "" &&
		lastOut !== "{" &&
		lastOut !== "}" &&
		lastOut !== ";" &&
		lastOut !== "," &&
		lastOut !== "(" &&
		lastOut !== ">" &&
		lastOut !== "~" &&
		!(lastOut === "+" && !inMathParen()) &&
		!(
			lastOut === ":" &&
			(currentBlock() === "declarations" || inAtRuleFeatureParen())
		);

	const emitPendingSpace = () => {
		if (pendingSpace && allowsTrailingSpace(out.charAt(out.length - 1))) {
			out += " ";
			if (currentBlock() === "rules") {
				currentPrelude += " ";
			}
		}
		pendingSpace = false;
	};

	while (i < normalized.length) {
		const ch = normalized.charAt(i);
		const next = normalized.charAt(i + 1);

		// 1. Block comments (outside strings/urls)
		if (ch === "/" && next === "*") {
			const end = normalized.indexOf("*/", i + 2);
			if (end === -1) {
				break;
			}
			// Comments separate tokens; mark whitespace so adjacent identifiers don't fuse
			if (out.length > 0) {
				pendingSpace = true;
			}
			i = end + 2;
			continue;
		}

		// 2. Collapse runs of whitespace
		if (isWhitespace(ch)) {
			if (out.length > 0) {
				pendingSpace = true;
			}
			i += 1;
			while (i < normalized.length && isWhitespace(normalized.charAt(i))) {
				i += 1;
			}
			continue;
		}

		// 3. Quoted strings (verbatim)
		if (ch === '"' || ch === "'") {
			emitPendingSpace();
			const quote = ch;
			let j = i + 1;
			while (j < normalized.length) {
				const c = normalized.charAt(j);
				if (c === "\\") {
					j += 2;
					continue;
				}
				if (c === quote) {
					j += 1;
					break;
				}
				j += 1;
			}
			const literal = normalized.slice(i, j);
			out += literal;
			if (currentBlock() === "rules") {
				currentPrelude += literal;
			}
			i = j;
			continue;
		}

		// 4. Opening brace `{`
		if (ch === "{") {
			pendingSpace = false;
			out += "{";
			const nextBlock = isNestingAtRulePrelude(currentPrelude)
				? "rules"
				: "declarations";
			blockStack.push(nextBlock);
			currentPrelude = "";
			i += 1;
			continue;
		}

		// 5. Closing brace `}`
		if (ch === "}") {
			pendingSpace = false;
			// Strip redundant trailing semicolons before `}`
			while (out.endsWith(";")) {
				out = out.slice(0, -1);
			}
			out += "}";
			blockStack.pop();
			currentPrelude = "";
			i += 1;
			continue;
		}

		// 6. Semicolon `;`
		if (ch === ";") {
			pendingSpace = false;
			if (!out.endsWith(";") && !out.endsWith("{") && !out.endsWith("}")) {
				out += ";";
			}
			if (currentBlock() === "rules") {
				currentPrelude = "";
			}
			i += 1;
			continue;
		}

		// 7. Comma `,`
		if (ch === ",") {
			pendingSpace = false;
			out += ",";
			if (currentBlock() === "rules") {
				currentPrelude += ",";
			}
			i += 1;
			continue;
		}

		// 8. Selector combinators `>`, `~`, and `+` (outside math functions)
		if (ch === ">" || ch === "~" || (ch === "+" && !inMathParen())) {
			pendingSpace = false;
			out += ch;
			if (currentBlock() === "rules") {
				currentPrelude += ch;
			}
			i += 1;
			continue;
		}

		// 9. Math operators `+` and `-` inside `calc()`, `min()`, `max()`, `clamp()`
		if ((ch === "+" || ch === "-") && inMathParen()) {
			emitPendingSpace();
			out += ch;
			i += 1;
			continue;
		}

		// 10. Colon `:`
		if (ch === ":") {
			const stripBefore =
				currentBlock() === "declarations" || inAtRuleFeatureParen();
			if (stripBefore) {
				pendingSpace = false;
			} else {
				// Selector context: preserve descendant combinator space (e.g. `nav :focus-visible`)
				emitPendingSpace();
			}
			out += ":";
			if (currentBlock() === "rules") {
				currentPrelude += ":";
			}
			// Consume whitespace after `:` in declarations and at-rule feature queries
			if (stripBefore) {
				i += 1;
				while (i < normalized.length && isWhitespace(normalized.charAt(i))) {
					i += 1;
				}
			} else {
				i += 1;
			}
			continue;
		}

		// 11. Opening paren `(`
		if (ch === "(") {
			const prevIdent = pendingSpace ? "" : trailingIdentifier(out);

			// Preserve space before `(` after at-rule keywords (`@media (`, `and (`, `not (`, `or (`)
			if (pendingSpace) {
				emitPendingSpace();
			}

			out += "(";
			if (currentBlock() === "rules") {
				currentPrelude += "(";
			}

			// Handle unquoted `url(...)` verbatim
			if (prevIdent === "url") {
				let j = i + 1;
				while (j < normalized.length && isWhitespace(normalized.charAt(j))) {
					j += 1;
				}
				const firstChar = normalized.charAt(j);
				if (firstChar !== '"' && firstChar !== "'") {
					let k = j;
					while (k < normalized.length) {
						const c = normalized.charAt(k);
						if (c === "\\") {
							k += 2;
							continue;
						}
						if (c === ")") {
							break;
						}
						k += 1;
					}
					const body = normalized.slice(j, k).trim();
					out += body;
					if (k < normalized.length && normalized.charAt(k) === ")") {
						out += ")";
						i = k + 1;
					} else {
						i = k;
					}
					continue;
				}
			}

			const parentIsMath = inMathParen();
			const isMath =
				MATH_FUNCTIONS.has(prevIdent) || (parentIsMath && prevIdent === "");
			const isAtRuleFeature =
				currentBlock() === "rules" && currentPrelude.trimStart().startsWith("@");

			parenStack.push({ isMath, isAtRuleFeature });

			// Strip spaces immediately following `(`
			i += 1;
			while (i < normalized.length && isWhitespace(normalized.charAt(i))) {
				i += 1;
			}
			continue;
		}

		// 12. Closing paren `)`
		if (ch === ")") {
			pendingSpace = false;
			out += ")";
			if (currentBlock() === "rules") {
				currentPrelude += ")";
			}
			parenStack.pop();
			i += 1;
			continue;
		}

		// 13. Any other token character
		emitPendingSpace();

		out += ch;
		if (currentBlock() === "rules") {
			currentPrelude += ch;
		}
		i += 1;
	}

	return out.trim();
}

/**
 * Compose all distribution CSS bundles (unminified and minified) and dev theme overrides
 * from the modular source files. Ensures standalone light and dark builds both include
 * shared design tokens from `tokens.css`.
 */
export function composeDistributionCSS(
	sources: DistributionSources,
): DistributionOutputs {
	const tokens = normalizeLineEndings(sources.tokens).trim();
	const lightVars = normalizeLineEndings(sources.lightVars).trim();
	const darkVars = normalizeLineEndings(sources.darkVars).trim();
	const base = normalizeLineEndings(sources.base).trim();

	const dataThemeLight = toDataTheme(lightVars, "light");
	const dataThemeDark = toDataTheme(darkVars, "dark");

	const themeOverrides = `/**
 * Theme overrides for manual theme switching via data-theme attribute
 * Auto-generated from variables-light.css and variables-dark.css
 * DO NOT EDIT DIRECTLY - regenerate with: bun run build
 */

/* Force light theme */
${dataThemeLight}

/* Force dark theme */
${dataThemeDark}
`;

	const auto = `${tokens}

${lightVars}

@media (prefers-color-scheme: dark) {
${indentCSS(darkVars)}
}

/* Manual theme overrides via data-theme attribute */
${dataThemeLight}

${dataThemeDark}

${base}
`;

	const light = `${tokens}

${lightVars}

${base}
`;

	const dark = `${tokens}

${darkVars}

${base}
`;

	return {
		themeOverrides,
		auto,
		light,
		dark,
		autoMin: minifyCSS(auto),
		lightMin: minifyCSS(light),
		darkMin: minifyCSS(dark),
	};
}

/**
 * Inject a validated package version into `{{VERSION}}` placeholders in HTML.
 */
export function injectVersion(html: string, version: string): string {
	const trimmed = version.trim();
	if (trimmed.length === 0) {
		throw new Error("Package version must be a non-empty string");
	}
	return html.replaceAll("{{VERSION}}", trimmed);
}
