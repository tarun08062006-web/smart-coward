/**
 * Local development starter
 * Spins up an in-memory MongoDB, sets the URI, then boots server.js
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

async function main() {
    console.log('🚀 Starting in-memory MongoDB...');
    const mongod = await MongoMemoryServer.create({
        instance: { port: 27017 }
    });

    const uri = mongod.getUri();
    console.log(`✅ In-memory MongoDB running at: ${uri}`);

    // Override environment so server.js and mongoose both use local DB
    process.env.MONGO_URI = uri;
    process.env.mongo_URL = uri;

    // Seed some sample data so the dashboard isn't empty
    const { MongoClient } = require('mongodb');
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db('home');
    const collection = db.collection('blogs');

    const shops = [
        { name: 'Zudio', latitude: 18.5204, longitude: 73.8567 },
        { name: 'Phoenix Mall', latitude: 18.5250, longitude: 73.8567 },
        { name: 'Kaka Halwai', latitude: 18.5369, longitude: 73.8567 },
        { name: 'Shaniwar Peth', latitude: 18.5650, longitude: 73.8567 },
        { name: 'Starbucks', latitude: 18.5850, longitude: 73.8567 },
    ];

    const sampleData = [];
    const now = Date.now();

    for (const shop of shops) {
        for (let i = 0; i < 20; i++) {
            sampleData.push({
                coordinates: { latitude: shop.latitude, longitude: shop.longitude },
                count: Math.floor(Math.random() * 50) + 5,
                timestamp: new Date(now - i * 5 * 60 * 1000), // every 5 min
            });
        }
    }

    await collection.insertMany(sampleData);
    console.log(`📊 Seeded ${sampleData.length} sample crowd readings`);
    await client.close();

    // Now boot the actual server
    console.log('🌐 Starting CrowdSense server...\n');
    require('./server.js');

    // Graceful shutdown
    process.on('SIGINT', async () => {
        console.log('\n🛑 Shutting down...');
        await mongod.stop();
        process.exit(0);
    });
}

main().catch(err => {
    console.error('❌ Failed to start:', err);
    process.exit(1);
});
