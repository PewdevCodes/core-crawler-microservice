const { chromium } = require('playwright');

async function crawlLevelTwo(url) {
    console.log('Crawling level two:', url);

    // start a hidden browser
    const browser = await chromium.launch({ headless: true });

    // open a new tab
    const page = await browser.newPage();

    try {
        // Go to the URL and wait for the network to settle (scripts finish loading)
        await page.goto(url, { waitUntil: 'networkidle' });

        // Extract the page title
        const title = await page.title();
        console.log('Title:', title);

        // Playwright evaluates JavaScript INSIDE the browser tab, so we can directly access the DOM
        const links = await page.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll('a'));
        return anchors
        .map(a => a.href)
        .filter(href => href.startsWith('http'));
    });

    console.log(`\n🔗 Found ${links.length} links.`);
    console.log('First 3 links:', links.slice(0, 3));
    } catch (error) {
        console.error(`Failed to crawl ${url}:`, error.message);
    } finally {
        // close the browser
        await browser.close();
        console.log(` Browser closed.`);
    }
}

crawlLevelTwo('https://github.com');