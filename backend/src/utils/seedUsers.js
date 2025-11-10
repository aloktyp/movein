require('dotenv').config();
const mongoose = require('mongoose');
const UserModel = require('../models/UserModel');
const logger = require('../config/logger');

const seedUsers = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/alert-system');
    
    console.log('Connected to MongoDB');
    
    // Check if admin user exists
    const adminExists = await UserModel.findOne({ username: 'admin' });
    
    if (!adminExists) {
      const admin = new UserModel({
        username: 'admin',
        password: 'admin123',
        role: 'admin'
      });
      await admin.save();
      console.log('✅ Admin user created: admin / admin123');
    } else {
      console.log('ℹ️  Admin user already exists');
    }
    
    // Check if operator user exists
    const operatorExists = await UserModel.findOne({ username: 'operator' });
    
    if (!operatorExists) {
      const operator = new UserModel({
        username: 'operator',
        password: 'operator123',
        role: 'operator'
      });
      await operator.save();
      console.log('✅ Operator user created: operator / operator123');
    } else {
      console.log('ℹ️  Operator user already exists');
    }
    
    console.log('\n✅ User seeding completed!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding users:', error.message);
    process.exit(1);
  }
};

seedUsers();
