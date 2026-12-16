// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	userId: { type: String, required: true, index: true },
	tokenHash: { type: String, required: true },
	revoked: { type: Boolean, default: false },
	expiresAt: { type: Date, required: true, expires: 0 },
}, {
	timestamps: true
});

export const Session = mongoose.model('Session', schema);
