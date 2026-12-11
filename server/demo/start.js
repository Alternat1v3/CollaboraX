/**
 * `npm run demo`: an in-memory MongoDB with seeded data, so the app runs with
 * no database account and nothing is written anywhere permanent.
 * Every demo account uses the password demo1234.
 */
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { seed } = require('./seed');

(async () => {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri('collaborax-demo');

  await mongoose.connect(uri);
  const { users } = await seed();
  await mongoose.disconnect();

  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = 'collaborax-demo-only-secret';
  process.env.DEMO_MODE = '1';
  process.env.PORT = process.env.DEMO_PORT || '8000';
  console.log(`Demo data loaded. Sign in as any of: ${users.join(', ')} (password demo1234)`);

  require('../../server.js');

  const stop = async () => {
    await mongoose.disconnect().catch(() => {});
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})();
