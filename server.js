const express = require('express');
const cors = require('cors');
const db = require('./db');
const { crawlQueue } = require('./queue');

const app = express();
app.use(cors());
app.use(express.json());

// ROUTE 1: Start a new crawl job
/*
app.post('/api/crawl', async (req , res)=> {
    const { url } = req.body;
    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }
    try {
        const rootHost = new URL(url).hostname;

        await crawlQueue.add('crawl', {
            curentUrl: url,
            rootHost: rootHost
        });

        res.json({ message: 'Crawl job added successfully!' });
    } catch (err) {
        console.error('Error adding crawl job:', err);
        res.status(500).json({ error: 'Failed to add crawl job' });
    }
}); */

app.post('/api/crawl', async (req, res) => {
  const { url } = req.body;

  // 1. Check if the user forgot to send a URL
  if (!url) {
    return res.status(400).json({ error: 'Please provide a URL to crawl.' });
  }

  try {
    // 2. Calculate the rootHost
    const rootHost = new URL(url).hostname;

    // 3. Add the job to BullMQ using the EXACT variable names the worker expects
    await crawlQueue.add('crawl-page', { 
      currentUrl: url,     
      rootHost: rootHost   
    });

    res.json({ message: `🚀 Crawl started for ${url}` });
  } catch (error) {
    res.status(400).json({ error: 'Invalid URL provided.' });
  }
});

// ROUTE 2: Get all crawled pages

app.get('/api/pages', async (req, res) => {
    try {
        const result = await db.query('SELECT * FROM pages ORDER BY crawled_at DESC LIMIT 50');

        res.json({
            count: result.rowCount,
            pages: result.rows
        });
    } catch (err) {
        console.error('Error fetching pages:', err);
        res.status(500).json({ error: 'Failed to fetch pages' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🌐 API Server running at http://localhost:${PORT}`);
  console.log(`➡️  GET  http://localhost:${PORT}/api/pages (View Data)`);
  console.log(`➡️  POST http://localhost:${PORT}/api/crawl (Start Job)`);
});
