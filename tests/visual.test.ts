import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type Browser, chromium, type Page } from "playwright";
import { BASE_URL, BROWSER_OPTIONS, CONTEXT_OPTIONS } from "./test-config";

/**
 * Visual Regression Tests
 *
 * Note: Some tests here verify DEMO-specific behavior (theme switcher buttons,
 * inline styles). These are marked with comments.
 */
describe("Visual Regression Tests", () => {
	let browser: Browser;
	let page: Page;

	beforeAll(async () => {
		browser = await chromium.launch(BROWSER_OPTIONS);
		const context = await browser.newContext(CONTEXT_OPTIONS);
		page = await context.newPage();
	});

	afterAll(async () => {
		await browser.close();
	});

	test("page should load without errors", async () => {
		const response = await page.goto(BASE_URL);
		expect(response?.status()).toBe(200);
	});

	test("header buttons should use flexbox layout", async () => {
		await page.goto(BASE_URL);

		const headerContainer = await page
			.locator("header p:has(button)")
			.evaluate((el) => {
				const styles = window.getComputedStyle(el);
				return {
					display: styles.display,
					gap: styles.gap,
				};
			});

		expect(headerContainer.display).toBe("flex");
		expect(headerContainer.gap).toBe("8px");
	});

	test("form inputs should be full width in demo (via custom style)", async () => {
		await page.goto(BASE_URL);

		// Note: The demo page adds width: 100% via inline <style> tag
		// The framework itself doesn't enforce width: 100%
		const inputWidths = await page.evaluate(() => {
			const inputs = document.querySelectorAll(
				'fieldset input[type="text"], fieldset input[type="email"]',
			);
			return Array.from(inputs).map((input) => {
				const el = input as HTMLElement;
				const parent = el.parentElement!;
				return (el.offsetWidth / parent.offsetWidth) * 100;
			});
		});

		for (const width of inputWidths) {
			expect(width).toBeGreaterThan(98); // Should be 100% in demo
		}
	});

	test("range slider should be full width", async () => {
		await page.goto(BASE_URL);

		const rangeWidth = await page
			.locator('input[type="range"]')
			.first()
			.evaluate((el: HTMLElement) => {
				const parent = el.parentElement!;
				return (el.offsetWidth / parent.offsetWidth) * 100;
			});

		expect(rangeWidth).toBeGreaterThan(98);
	});

	test("color picker should be circular", async () => {
		await page.goto(BASE_URL);

		const colorPicker = await page
			.locator('input[type="color"]')
			.first()
			.evaluate((el) => {
				const styles = window.getComputedStyle(el);
				const htmlEl = el as HTMLElement;
				return {
					borderRadius: styles.borderRadius,
					width: htmlEl.offsetWidth,
					height: htmlEl.offsetHeight,
				};
			});

		expect(colorPicker.borderRadius).toContain("9999px");
		expect(colorPicker.width).toBe(32);
		expect(colorPicker.height).toBe(32);
	});

	test("form inputs should use the medium corner radius", async () => {
		await page.goto(BASE_URL);

		const firstInput = await page
			.locator('fieldset input[type="text"]')
			.first()
			.evaluate((el) => {
				const styles = window.getComputedStyle(el);
				const radiusMd = getComputedStyle(document.documentElement)
					.getPropertyValue("--radius-md")
					.trim();
				return {
					radiusMd: parseFloat(radiusMd),
					borderTopLeftRadius: parseFloat(styles.borderTopLeftRadius),
					borderBottomRightRadius: parseFloat(styles.borderBottomRightRadius),
				};
			});

		expect(firstInput.radiusMd).toBeGreaterThan(0);
		expect(firstInput.borderTopLeftRadius).toBe(firstInput.radiusMd);
		expect(firstInput.borderBottomRightRadius).toBe(firstInput.radiusMd);
	});

	// DEMO-specific: theme select sets data-theme, CSS supplies the colors
	test("theme switcher should work", async () => {
		await page.goto(BASE_URL);

		const bodyBackground = () =>
			page.evaluate(() => getComputedStyle(document.body).backgroundColor);

		await page.selectOption("#theme-select", "dark");
		expect(
			await page.evaluate(() => document.documentElement.dataset.theme),
		).toBe("dark");
		expect(await bodyBackground()).toBe("rgb(28, 28, 30)"); // dark --background #1c1c1e;

		await page.selectOption("#theme-select", "light");
		expect(
			await page.evaluate(() => document.documentElement.dataset.theme),
		).toBe("light");
		expect(await bodyBackground()).toBe("rgb(245, 245, 247)"); // light --background #f5f5f7;

		await page.selectOption("#theme-select", "auto");
		expect(
			await page.evaluate(() =>
				document.documentElement.hasAttribute("data-theme"),
			),
		).toBe(false);
	});

	test("all viewports should render correctly", async () => {
		const viewports = [
			{ width: 375, height: 667, name: "iPhone SE" },
			{ width: 768, height: 1024, name: "iPad" },
			{ width: 1920, height: 1080, name: "Desktop" },
		];

		for (const vp of viewports) {
			await page.setViewportSize({ width: vp.width, height: vp.height });
			await page.goto(BASE_URL);

			// Check that form inputs are still full width
			const inputWidth = await page
				.locator('fieldset input[type="text"]')
				.first()
				.evaluate((el: HTMLElement) => {
					const parent = el.parentElement!;
					return (el.offsetWidth / parent.offsetWidth) * 100;
				});

			expect(inputWidth).toBeGreaterThan(98);
		}
	});
});
