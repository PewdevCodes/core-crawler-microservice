// flush.js
const { connection } = require('./queue');

async function flushEverything() {
    console.log('🧹 Connecting to Redis...');
    
    // This command tells Redis to instantly delete ALL data
    await connection.flushall();
    
    console.log('✅ Redis memory completely wiped! The ghost jobs are gone.');
    process.exit(0);
}

flushEverything();