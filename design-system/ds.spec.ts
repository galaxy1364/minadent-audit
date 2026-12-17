// Playwright — آزمون‌های مرورگری سیستم طراحی. نوشته‌شده؛ در محیط من اجرا نشده (مرورگر/شبکه نداشتم). با: npx playwright test ds.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const PAGES = ['/', '/patients', '/appointments', '/finance', '/cheques', '/lab', '/implants', '/reminders', '/settings']; // با مسیرهای واقعی جایگزین شود
const WIDTHS = [320, 360, 390, 420, 768, 1440];

for (const path of PAGES) for (const w of WIDTHS) {
  test.describe(`${path} @${w}`, () => {
    test.use({ viewport: { width: w, height: w < 600 ? 800 : 900 } });

    test('DS-A01 هدف لمسی ≥ ۴۸ (کنترل‌های تعاملی)', async ({ page }) => {
      await page.goto(path);
      const bad = await page.$$eval('button, [role=button], a[href], input, select, textarea, [role=tab], [role=menuitem]', els =>
        els.filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width>0 && cs.visibility!=='hidden' && (r.height < 48 || r.width < 48) && !e.closest('[data-inline-link]'); })
            .map(e => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
      expect(bad, bad.join('\n')).toEqual([]);
    });
    test('DS-A02 فونت فیلدها ≥ ۱۶px (جلوگیری از زوم iOS)', async ({ page }) => {
      await page.goto(path);
      const bad = await page.$$eval('input, select, textarea', els => els.filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.outerHTML.slice(0,80)));
      expect(bad).toEqual([]);
    });
    test('DS-A03 Reflow: بدون اسکرول افقی و بدون اسکرول صفحه', async ({ page }) => {
      await page.goto(path);
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
      expect(m.sw).toBeLessThanOrEqual(m.cw); expect(m.sh).toBeLessThanOrEqual(m.ch);
    });
    test('DS-A04 axe: صفر Critical/Serious (روشن و تاریک)', async ({ page }) => {
      for (const scheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: scheme }); await page.goto(path);
        const r = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag22aa']).analyze();
        expect(r.violations.filter(v => ['critical','serious'].includes(v.impact || '')), `${scheme}`).toEqual([]);
      }
    });
    test('DS-A05 بصری: اسکرین‌شات مرجع روشن/تاریک', async ({ page }) => {
      for (const scheme of ['light', 'dark'] as const) { await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' }); await page.goto(path);
        await expect(page).toHaveScreenshot(`${path.replace(/\W/g,'_')}-${w}-${scheme}.png`, { maxDiffPixelRatio: 0.002, animations: 'disabled' }); }
    });
  });
}

test.describe('تایپوگرافی و زبان', () => {
  test('DS-T01 lang=fa و dir=rtl روی html', async ({ page }) => { await page.goto('/'); expect(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dir])).toEqual(['fa','rtl']); });
  test('DS-T02 فونت واقعاً بارگذاری شد (نه جایگزین سیستمی)', async ({ page }) => { await page.goto('/'); await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('16px Vazirmatn', 'سلام ۱۲۳'))).toBe(true); });
  test('DS-T03 بدون letter-spacing، italic و text-transform روی متن فارسی', async ({ page }) => { await page.goto('/');
    const bad = await page.$$eval('body *', els => els.filter(e => /[\u0600-\u06FF]/.test(e.textContent || '') && e.children.length === 0).filter(e => { const c = getComputedStyle(e);
      return (c.letterSpacing !== 'normal' && parseFloat(c.letterSpacing) !== 0) || c.fontStyle === 'italic' || c.textTransform !== 'none'; }).map(e => e.outerHTML.slice(0,80)));
    expect(bad).toEqual([]); });
  test('DS-T04 ارقام هم‌عرض: عرض همه ارقام ۰–۹ در کلاس .num یکسان', async ({ page }) => { await page.goto('/');
    const widths = await page.evaluate(() => { const s = document.createElement('span'); s.className = 'num'; s.style.cssText='position:absolute;visibility:hidden;white-space:nowrap'; document.body.appendChild(s);
      return '۰۱۲۳۴۵۶۷۸۹'.split('').map(d => { s.textContent = d.repeat(10); return Math.round(s.getBoundingClientRect().width*100)/100; }); });
    expect(new Set(widths).size).toBe(1); });
  test('DS-T05 حلقه فوکوس ≥ ۳px و قابل‌مشاهده با Tab', async ({ page }) => { await page.goto('/'); await page.keyboard.press('Tab');
    const w = await page.evaluate(() => { const c = getComputedStyle(document.activeElement as Element); return parseFloat(c.outlineWidth) || parseFloat(c.boxShadow.split(' ').find(x => /px$/.test(x)) || '0'); });
    expect(w).toBeGreaterThanOrEqual(3); });
  test('DS-T06 متن دوجهته: «Amoxicillin 500mg» و شماره تلفن داخل جمله فارسی با bdi یا dir مناسب', async ({ page }) => { await page.goto('/patients');
    const n = await page.$$eval('[data-test=mixed-text]', els => els.filter(e => !e.querySelector('bdi, [dir]')).length); expect(n).toBe(0); });
});

test.describe('ترجیحات سیستم', () => {
  test('DS-P01 Reduce Motion: هیچ انیمیشن/ترنزیشن فعالی نباشد', async ({ page }) => { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/');
    const active = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length); expect(active).toBe(0); });
  test('DS-P02 Forced Colors: محتوا قابل‌خواندن و کنترل‌ها دارای کادر', async ({ page }) => { await page.emulateMedia({ forcedColors: 'active' }); await page.goto('/');
    await expect(page).toHaveScreenshot('forced-colors.png', { maxDiffPixelRatio: 0.01 }); });
  test('DS-P03 زوم ۴۰۰٪ معادل عرض ۳۲۰: بدون اسکرول افقی', async ({ page }) => { await page.setViewportSize({ width: 320, height: 640 }); await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true); });
  test('DS-P04 چاپ: PDF با فونت‌های جاسازی‌شده تولید می‌شود', async ({ page }) => { await page.goto('/print/invoice/sample'); const pdf = await page.pdf({ format: 'A4' }); expect(pdf.length).toBeGreaterThan(5000); /* سپس: pdffonts فایل را بررسی کنید */ });
});
