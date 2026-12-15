const mongoose = require('mongoose');
require('dotenv').config();

const uri = process.env.MONGO_URI;

if (!uri) {
  console.error('MONGO_URI is required');
  process.exit(1);
}

mongoose.set('strictQuery', false);

mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true }).catch(err => {
  console.error('MongoDB connection error', err);
  process.exit(1);
});

mongoose.connection.on('connected', () => {
  console.log('MongoDB Atlas connected');
});

mongoose.connection.on('error', err => {
  console.error('MongoDB connection error', err);
});

module.exports = mongoose;
