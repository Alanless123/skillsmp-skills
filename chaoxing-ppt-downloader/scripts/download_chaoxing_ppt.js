#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) {
      continue;
    }
    const key = arg.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) {
      result[key] = true;
      continue;
    }
    result[key] = value;
    i += 1;
  }
  return result;
}

function sanitize(name) {
  return name.replace(/[\\/:*?"<>|]/g, '_');
}

function usage() {
  console.log([
    'Usage:',
    '  node download_chaoxing_ppt.js --url <course-url> --out <output-dir> [--profile <profile-dir>] [--headless]',
    '',
    'Notes:',
    '  - Uses a persistent Chrome profile so login can be reused.',
    '  - If login is required, the script waits for manual login in the opened browser.',
  ].join('\n'));
}

async function waitForAuthenticatedCoursePage(page) {
  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    if (!/passport2\.chaoxing\.com\/login/.test(page.url())) {
      return;
    }
    await page.waitForTimeout(1000);
  }
  throw new Error('Timed out waiting for Chaoxing login in the Playwright browser.');
}

async function extractFiles(page) {
  const frames = page.frames().filter((frame) =>
    /pan-yz\.chaoxing\.com\/screen\/v2\/file_/i.test(frame.url()),
  );

  const items = [];
  for (const frame of frames) {
    const info = await frame.evaluate(() => {
      const name = document.querySelector('#fileInfoNameInput')?.value || '';
      const html = document.documentElement.outerHTML;
      const mDownload = html.match(/'download'\s*:\s*'([^']+)'/);
      const mObjectId = html.match(/'objectId'\s*:\s*'([^']+)'/);
      return {
        name,
        frameUrl: location.href,
        download: mDownload ? mDownload[1] : '',
        objectId: mObjectId ? mObjectId[1] : '',
      };
    }).catch(() => null);

    if (!info || !info.name || !info.download) {
      continue;
    }
    items.push(info);
  }

  const unique = [];
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.name)) {
      continue;
    }
    seen.add(item.name);
    unique.push(item);
  }
  return unique;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help || args.h) {
    usage();
    process.exit(0);
  }
  if (!args.url || !args.out) {
    usage();
    process.exit(1);
  }

  const { chromium } = require('playwright');

  const courseUrl = args.url;
  const outputDir = path.resolve(args.out);
  const profileDir = args.profile
    ? path.resolve(args.profile)
    : path.join(process.env.TEMP || process.cwd(), 'pw-chaoxing-download');
  const headless = Boolean(args.headless);

  fs.mkdirSync(outputDir, { recursive: true });
  fs.mkdirSync(profileDir, { recursive: true });

  const context = await chromium.launchPersistentContext(profileDir, {
    channel: 'chrome',
    headless,
    viewport: null,
    args: ['--start-maximized'],
  });

  try {
    const page = context.pages()[0] || await context.newPage();
    await page.goto(courseUrl, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await waitForAuthenticatedCoursePage(page);
    await page.waitForTimeout(12000);

    const files = await extractFiles(page);
    if (!files.length) {
      throw new Error('No Chaoxing file preview frames were found on the page.');
    }

    for (const file of files) {
      const outputPath = path.join(outputDir, sanitize(file.name));
      const response = await page.request.get(file.download, {
        headers: {
          referer: file.frameUrl,
          origin: 'https://pan-yz.chaoxing.com',
          'sec-fetch-site': 'cross-site',
          'sec-fetch-mode': 'navigate',
          'sec-fetch-dest': 'document',
          'upgrade-insecure-requests': '1',
        },
        timeout: 120000,
        failOnStatusCode: false,
      });

      if (!response.ok()) {
        throw new Error(`Download failed for ${file.name}: HTTP ${response.status()}`);
      }

      fs.writeFileSync(outputPath, await response.body());
      console.log(`saved\t${file.name}\t${outputPath}`);
    }
  } finally {
    await context.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
