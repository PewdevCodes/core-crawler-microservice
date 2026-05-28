const { Worker } = require('bullmq');
const { crawlQueue, connection } = require('./queue');
const { chromium } = require('playwright');
const db = require('./db');

// ==========================================
// Helper: Clean URLs to prevent duplicates
// ==========================================
function normalizeUrl(url) {
  try {
    const u = new URL(url);
    u.hash = ''; // remove fragment
    return u.toString().replace(/\/$/, ''); // remove trailing slash
  } catch {
    return null; // invalid URL
  }
}

console.log('👷 Worker started, waiting for jobs...');

// ==========================================
// Core Worker Logic
// ==========================================
const worker = new Worker('crawler-queue', async (job) => {
  console.log('\n📦 Raw job data received:', job.data);
  const { currentUrl, rootHost } = job.data; 

  // Safety check: throw away broken/empty jobs
  if (!currentUrl) {
    console.log('🗑️ Throwing away malformed job...');
    return;
  }

  // Check Redis memory
  const hasVisited = await connection.sismember(`visited:${rootHost}`, currentUrl);
  if (hasVisited) {
    console.log(`⏩ Already visited ${currentUrl}, skipping.`);
    return;
  }

  // Mark as visited immediately
  await connection.sadd(`visited:${rootHost}`, currentUrl);
  console.log(`🕷️ Crawling: ${currentUrl}`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  try {
    // 1. Catch the HTTP Status Code (e.g., 200 OK, or 404 Not Found)
    let statusCode = null;
    page.on('response', (response) => {
      // We only care about the main HTML page, not images/scripts
      if (response.url() === currentUrl) {
        statusCode = response.status();
      }
    });

    // Go to the page
    await page.goto(currentUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });

    // ==========================================
    // 2. The Deep Extraction Block
    // ==========================================
    const pageData = await page.evaluate(() => {
      
      // Get Title
      const title = document.title || null;
      
      // Get Meta Description
      const descElement = document.querySelector('meta[name="description"]');
      const description = descElement ? descElement.getAttribute('content') : null;

      // Calculate Word Count
      const text = document.body?.innerText || '';
      const wordCount = text.split(/\s+/).filter(word => word.length > 0).length;

      // Check Images for missing Alt text
      const images = Array.from(document.querySelectorAll('img'));
      const imagesMissingAlt = images.filter(img => {
        const alt = img.getAttribute('alt');
        return alt === null || alt.trim() === ''; 
      }).length;

      // Extract Links
      const links = Array.from(document.querySelectorAll('a[href]')).map(a => a.href);

      return { title, description, wordCount, imagesMissingAlt, links };
    });

    console.log(`📌 Scraped: ${pageData.title} (${pageData.wordCount} words)`);

    // ==========================================
    // 3. Save to Database
    // ==========================================
    try {
      await db.query(
        `INSERT INTO pages 
          (url, title, status_code, description, word_count, images_missing_alt) 
         VALUES 
          ($1, $2, $3, $4, $5, $6) 
         ON CONFLICT (url) DO NOTHING`,
        [
          currentUrl, 
          pageData.title, 
          statusCode, 
          pageData.description, 
          pageData.wordCount, 
          pageData.imagesMissingAlt
        ]
      );
      console.log('💾 Enriched data saved to database!');
    } catch (dbErr) {
      console.error('❌ DB Save Error:', dbErr.message);
    }

    // ==========================================
    // 4. Queue up new internal links
    // ==========================================
    let newJobsCount = 0;
    
    for (const rawLink of pageData.links) {
      const cleanLink = normalizeUrl(rawLink);
      if (!cleanLink) continue;

      try {
        const linkHost = new URL(cleanLink).hostname;
        
        if (linkHost === rootHost) {
          const alreadyVisited = await connection.sismember(`visited:${rootHost}`, cleanLink);
          if (!alreadyVisited) {
            // Note: Make sure 'crawl-page' matches your server.js! 
            // In your provided code it was 'crawl', I kept it as 'crawl' to match your code.
            await crawlQueue.add('crawl', { currentUrl: cleanLink, rootHost });
            newJobsCount++;
          }
        }
      } catch (e) {
        // Ignore malformed links
      }
    }
    
    console.log(`🔗 Found ${pageData.links.length} total links, added ${newJobsCount} new jobs to the queue.`);

  } catch (err) {
    console.log(`⚠️ Crawl Failed for ${currentUrl}: ${err.message}`);
  } finally {
    await browser.close();
  }

}, {
  connection,
  concurrency: 3
});

// ==========================================
// Worker Event Listeners (For Debugging)
// ==========================================
worker.on('active', job => console.log(`⚡ Job grabbed from Queue! URL: ${job.data.currentUrl}`));
worker.on('completed', job => console.log(`✅ Job finished!`));
worker.on('failed', (job, err) => console.error(`❌ Job failed! Reason:`, err.message));
worker.on('error', err => console.error(`🔴 Core Worker Error:`, err.message));