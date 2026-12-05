
const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  googleId: { type: String, sparse: true, unique: true },
  username: { type: String, required: true, unique: true },
  password: { type: String },
  email: { type: String },
  readingData: {
    books: [Object],
    // A7: the to-read pile (to-read / currently-reading shelves). Optional so
    // 1.3.1 documents without it still load (GET defaults to []).
    toRead: [Object],
    stats: Object,
    goals: {
      yearly: { type: Number, default: 52 },
      monthly: { type: Number, default: 4 },
      pages: { type: Number }
    }
  },
  lastLogin: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
