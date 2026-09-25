'use strict';
const { sequelize } = require('./src/models');

async function syncDatabase() {
  try {
    await sequelize.authenticate();
    console.log(' Connected to PostgreSQL');

    console.log('\n⏳ Checking database tables with sequelize.sync() ...');
    await sequelize.sync({ force: false });

    // Verify tables were created
    const [results] = await sequelize.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);

    console.log(`\n Created ${results.length} tables:`);
    results.forEach((r, i) => console.log(`   ${i + 1}. ${r.table_name}`));

    await sequelize.close();
    process.exit(0);
  } catch (err) {
    console.error(' Sync failed:', err.message);
    await sequelize.close();
    process.exit(1);
  }
}

syncDatabase();
