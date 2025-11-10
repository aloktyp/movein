const bcrypt = require('bcryptjs');

async function generateHashes() {
  const admin123Hash = await bcrypt.hash('admin123', 10);
  const operator123Hash = await bcrypt.hash('operator123', 10);
  
  console.log('Admin password hash:', admin123Hash);
  console.log('Operator password hash:', operator123Hash);
}

generateHashes();
