const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = async () => {
  // Mongoose reconnects by itself if the connection drops later on. These
  // listeners just make sure it is visible in the logs when that happens.
  mongoose.connection.on('disconnected', () => console.warn('⚠️  MongoDB disconnected - Mongoose will try to reconnect'));
  mongoose.connection.on('reconnected', () => console.log('✅ MongoDB reconnected'));
  mongoose.connection.on('error', (err) => console.error('❌ MongoDB error:', err.message));

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      // Give up with a clear error after 10s instead of hanging when the database is unreachable.
      serverSelectionTimeoutMS: 10000,
    });
    console.log('✅ MongoDB connected successfully');
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

module.exports = connectDB;