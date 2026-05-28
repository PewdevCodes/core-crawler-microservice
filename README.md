# Baby Crawler 🕸️

A scalable, distributed web crawling and scraping engine built with Node.js, BullMQ, Redis, PostgreSQL, and Playwright.

This project demonstrates a production-ready approach to asynchronous task processing, headless browser navigation, and recursive domain traversal without memory leaks or race conditions.

---

## Features

- **Distributed Queuing**: Utilizes BullMQ backed by Redis for reliable task distribution and retries.
- **Deep Extraction**: Uses Playwright to render JavaScript-heavy pages and extract metrics (title, description, word count, accessibility issues).
- **Intelligent Routing**: Automatically discovers internal links, normalizes URLs to avoid duplication, and restricts traversal to the origin root host.
- **Idempotent Storage**: Prevents duplicate database entries efficiently via PostgreSQL `ON CONFLICT` constraints.
- **RESTful API**: Simple Express server to initiate jobs and query scraped results.
- **Progressive Examples**: Includes an educational `local-levelwise-crawlers` directory demonstrating the evolution from simple HTML parsing (Cheerio) to robust headless architecture.

---

## Architecture Overview

The system is decoupled into two primary components: an API server facing the client and a background worker processing the heavy-lifting browser tasks.

```mermaid
graph TD
    Client([Client / Web Frontend]) -->|POST /api/crawl| API[Express API Server]
    Client -->|GET /api/pages| API

    API -->|Add Job| RedisQueue[(BullMQ / Redis Queue)]
    API -->|Query Results| DB[(PostgreSQL)]

    Worker[Playwright Worker] -.->|Polls| RedisQueue
    Worker -->|Visits| Internet((Target Website))

    Worker -->|1. Scrape Extracted Data| DB
    Worker -->|2. Append Discovered Links| RedisQueue
```

1. **API Server:** Receives a crawl request and drops the initial URL into the BullMQ queue.
2. **Redis:** Maintains the job queue and a distributed `Set` of visited URLs (`visited:<rootHost>`) to ensure no page is processed twice.
3. **Worker:** Picks up the job, opens a headless Playwright browser, evaluates the DOM, saves metrics to Postgres, and queues any newly discovered internal URLs.

---

## Tech Stack

- **Runtime:** [Node.js](https://nodejs.org/) (Express.js)
- **Queuing & State:** [BullMQ](https://docs.bullmq.io/), [Redis](https://redis.io/)
- **Scraping Engine:** [Playwright](https://playwright.dev/), [Cheerio](https://cheerio.js.org/)
- **Database:** [PostgreSQL](https://www.postgresql.org/) (`pg`)

---

## Folder Structure

```text
.
├── server.js              # Express API server entry point
├── worker.js              # Consumer logic: Playwright scraping & job queuing
├── queue.js               # Redis & BullMQ connection setup
├── db.js                  # PostgreSQL pool initialization
├── start.js               # CLI utility to manually seed a crawl
├── flush.js               # CLI utility to purge Redis state
├── local-levelwise-crawlers/
│   ├── index.js             # Level 1: Basic Cheerio HTML parsing
│   ├── browser-crawler.js   # Level 2: Simple Playwright execution
│   └── traversal-crawler.js # Level 3: Recursive loop with limits
└── package.json           # Dependencies and project config
```

---

## Local Development Setup

### 1. Prerequisites

- **Node.js**: v18+ recommended.
- **Redis**: Running locally on port `6379`.
- **PostgreSQL**: Running locally or accessible via network.

### 2. Installation

```bash
git clone https://github.com/your-org/baby-crawler.git
cd baby-crawler
npm install
```

### 3. Environment Variables

Create a `.env` file in the root directory:

```env
# Database Configuration
DB_USER=postgres
DB_PASSWORD=yourpassword
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=crawler_db

# API Configuration
PORT=3000
```

### 4. Database Schema Summary

Ensure your PostgreSQL database defines the `pages` table. (Assumed schema based on queries):

```sql
CREATE TABLE pages (
    id SERIAL PRIMARY KEY,
    url VARCHAR UNIQUE NOT NULL,
    title VARCHAR,
    status_code INTEGER,
    description TEXT,
    word_count INTEGER,
    images_missing_alt INTEGER,
    crawled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 5. Running the Application

Because the architecture is decoupled, you must run the server and the worker as separate processes.

**Terminal 1 (Start the API):**

```bash
node server.js
```

**Terminal 2 (Start the Worker):**

```bash
node worker.js
```

_Tip: You can use `node flush.js` to wipe the Redis queues and visited state during development._

---

## API Endpoints

### `POST /api/crawl`

Initiates a new background crawl starting at the provided URL.

**Request:**

```json
{
  "url": "https://react.dev"
}
```

**Response (200 OK):**

```json
{
  "message": "🚀 Crawl started for https://react.dev"
}
```

### `GET /api/pages`

Returns the 50 most recently crawled pages from the database.

**Response (200 OK):**

```json
{
  "count": 2,
  "pages": [
    {
      "url": "https://react.dev",
      "title": "React – A JavaScript library for building user interfaces",
      "status_code": 200,
      "description": "A JavaScript library for building user interfaces",
      "word_count": 450,
      "images_missing_alt": 0,
      "crawled_at": "2023-10-27T10:00:00.000Z"
    }
  ]
}
```
---

## Known Limitations

1. **Memory constraints**: Currently, Playwright runs locally. High concurrency might exceed local RAM limitations. Future optimization requires separating the queue into containerized worker nodes.
2. **Bot Protection**: The basic headless browser configuration may be flagged by aggressive CDNs (Cloudflare, Cloudfront). Consider integrating stealth plugins.
3. **No rate formatting**: The crawler traverses as fast as `concurrency: 3` allows. A delay/rate-limiter per domain is needed for polite crawling of smaller servers.

---

## License

This project is licensed under the **ISC License**. Feel free to use and modify the code locally for personal or commercial projects.
