const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

test.describe('SPAIA B.LEAGUE visual regression (multi-set)', () => {
  // config.jsonを読み込む
  const configPath = path.resolve(__dirname, '../bleague-config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

  async function blockAdsAndTrackers(page) {
    const blockPatterns = [
      'doubleclick.net','googlesyndication.com','adservice.google.com',
      'googletagmanager.com','google-analytics.com','facebook.net',
      'yads.yahoo.co.jp','adnxs.com','scorecardresearch.com','quantserve.com',
      '/ads?','/banner'
    ];
    const blockRe = new RegExp(blockPatterns.join('|'), 'i');
    await page.route('**/*', route => {
      const url = route.request().url();
      // 文字崩れ回避で一部CDNは通す
      if (url.includes('fonts.googleapis.com') || url.includes('jsdelivr.net')) {
        return route.continue();
      }
      if (blockRe.test(url)) return route.abort();
      return route.continue();
    });
  }

  async function hideAds(page) {
    // CSSで広告枠を非表示
    await page.addStyleTag({
      content: `
       // [class*="j-columns-pane"] { display: none !important; }
       // [class*="dfp"] { display: none !important; }
       // [class*="mini-league-table-pane"] { display: none !important; }
       // [class*="league-table-pane"] { display: none !important; }
      `
    });
  }


  // sets 配列をループ
  for (const set of config.sets) {
    const baseKeys = Object.keys(set.base);
    if (baseKeys.length < 2) throw new Error(`"${set.name}" の base に少なくとも2つのキーが必要です`);
    const [leftKey, rightKey] = baseKeys;
    const leftBase  = set.base[leftKey];
    const rightBase = set.base[rightKey];
    const paths = set.paths;

    for (const subPath of paths) {
      test(`Compare: ${set.name} - ${subPath || 'root'}`, async ({ page }, testInfo) => {
        const SNAP_NAME = `${set.name}-${subPath || 'root'}.png`;

        // ヘッダーを非表示
        async function hideHeader(p) {
          await p.evaluate(() => {
            const headerSelectors = ['header', '.site-header', '#global-header', '[role="banner"]'];
            for (const sel of headerSelectors) {
              document.querySelectorAll(sel).forEach(el => (el.style.display = 'none'));
            }
          });
        }

        // アニメーションとフォント読み込みを安定化
        async function stabilize(p) {
          try { await p.waitForFunction(() => document.fonts && document.fonts.ready); } catch {}
          await p.addStyleTag({
            content: `
              * { animation: none !important; transition: none !important; }
              html { scroll-behavior: auto !important; }
            `,
          });
        }

        // 1) 左側（基準）
        const leftURL = new URL(subPath, leftBase).toString();
        await test.step(`Capture ${leftKey.toUpperCase()} (${leftURL})`, async () => {
          await blockAdsAndTrackers(page);
          await page.goto(leftURL, { waitUntil: 'networkidle' });
          await stabilize(page);
          await hideHeader(page);
          await hideAds(page);
          await page.waitForTimeout(500);

          const baselinePath = testInfo.snapshotPath(SNAP_NAME);
          await page.screenshot({
            path: baselinePath,
            fullPage: true,
          });
        });

        // 2) 右側（比較）
        const rightURL = new URL(subPath, rightBase).toString();
        await test.step(`Compare ${rightKey.toUpperCase()} (${rightURL})`, async () => {
          await blockAdsAndTrackers(page);
          await page.goto(rightURL, { waitUntil: 'networkidle' });
          await stabilize(page);
          await hideHeader(page);
          await hideAds(page);
          await page.waitForTimeout(500);

          await expect(await page.screenshot({
            fullPage: true,
          })).toMatchSnapshot({
            name: SNAP_NAME,
            maxDiffPixelRatio: 0.0001,
          });
        });
      });
    }
  }
});

