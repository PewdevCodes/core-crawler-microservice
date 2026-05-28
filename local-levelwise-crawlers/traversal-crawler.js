const { chromium } = require('playwright');

function normalizeUrl(url) {
    try {
        const u = new URL(url);
        u.hash = ''; // remove fragment
        return u.toString().replace(/\/$/, ''); // remove trailing slash
    } catch {
        return null; // invalid URL
    }
}

async function crawlLevelThree(rootUrl, maxPages = 5) {
  console.log(`🚀 Starting crawl at: ${rootUrl}`);
  
  const browser = await chromium.launch({ headless: true });
  // A browser context is like an incognito window — it shares cookies/cache for the whole crawl
  const context = await browser.newContext();
  
  // 2. The Brain: Setup our Queue and Visited trackers
  const queue = [normalizeUrl(rootUrl)];
  const visited = new Set();
  
  // We only want to crawl THIS website, not wander off to Twitter or Google
  const rootHost = new URL(rootUrl).hostname; 

  try {
    // 3. The Engine Loop: Keep going while we have links AND haven't hit our limit
    while (queue.length > 0 && visited.size < maxPages) {
      const currentUrl = queue.shift(); // Take the first link out of the queue

      // Double-check we haven't visited it (in case it was queued twice)
      if (visited.has(currentUrl)) continue;
      visited.add(currentUrl);

      console.log(`\n[${visited.size}/${maxPages}] Crawling: ${currentUrl}`);
      
      // Open a new tab for this specific page
      const page = await context.newPage();
      
      try {
        // 'domcontentloaded' is faster than waiting for all images to load
        await page.goto(currentUrl, { waitUntil: 'domcontentloaded', timeout: 10000 });
        
        const title = await page.title();
        console.log(`📌 Title: ${title}`);

        // Extract all raw links from the page
        const rawLinks = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('a[href]')).map(a => a.href);
        });

        // 4. Filter the links and add the good ones to the queue
        let newLinksFound = 0;
        for (const rawLink of rawLinks) {
          const cleanLink = normalizeUrl(rawLink);
          
          try {
            const linkHost = new URL(cleanLink).hostname;
            
            // The Golden Rules for Queuing a Link:
            // - It must belong to the same website
            // - We must not have visited it already
            // - It must not already be waiting in the queue
            if (
              linkHost === rootHost && 
              !visited.has(cleanLink) && 
              !queue.includes(cleanLink)
            ) {
              queue.push(cleanLink);
              newLinksFound++;
            }
          } catch (e) {
            // Ignore invalid URLs
          }
        }
        console.log(`🔗 Queued ${newLinksFound} new internal links.`);
        
      } catch (err) {
        console.log(`⚠️ Failed to load ${currentUrl}: ${err.message}`);
      } finally {
        // 5. CRITICAL: Close the tab! If we don't, 500 open tabs will crash your computer.
        await page.close(); 
      }
    }
  } finally {
    await browser.close();
    console.log(`\n🛑 Crawl finished. Total pages visited: ${visited.size}`);
  }
}