const { Queue } = require('bullmq');
const Redis = require('ioredis');

const connection = new Redis({
  host: '127.0.0.1',
  port: 6379,
  maxRetriesPerRequest: null
});

connection.on('connect', () => console.log('🟢 Connected to Redis!'));
connection.on('error', (err) => console.error('🔴 Redis connection error:', err.message));

const crawlQueue = new Queue('crawler-queue', { connection });

module.exports = { crawlQueue , connection }; 