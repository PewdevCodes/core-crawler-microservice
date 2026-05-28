const { crawlQueue , connection } = require('./queue');

async function startCrawl(rootUrl) {
    const rootHost = new URL(rootUrl).hostname;

    // Clear any previous crawl data for this host
    await connection.del(`visited:${rootHost}`);
    console.log(`Starting crawl for ${rootUrl} (host: ${rootHost})`);

    // Add the initial URL to the queue
    await crawlQueue.add('crawl', { 
        currentUrl: rootUrl, 
        rootHost: rootHost
    });

  console.log(`🚀 Triggered crawl for ${rootUrl}`);
  process.exit(0);
}

startCrawl('https://react.dev');