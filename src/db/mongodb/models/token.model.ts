// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	type: { type: String, required: true },
	hash: { type: String, required: true, index: true },
	userId: { type: String, default: null },
	email: { type: String, default: null },
	expiresAt: { type: Date, required: true, expires: 0 },
}, {
	timestamps: true
});

export const Token = mongoose.model('Token', schema);
