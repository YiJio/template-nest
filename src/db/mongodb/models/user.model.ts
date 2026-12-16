// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	email: { type: String, required: true, unique: true },
	username: { type: String, default: null },
	displayName: { type: String, default: null },
	passwordHash: { type: String, default: null },
	googleId: { type: String, default: null },
	emailVerified: { type: Boolean, default: false },
	totpSecret: { type: String, default: null },
	totpEnabled: { type: Boolean, default: false },
	totpLastStep: { type: Number, default: 0 },
}, {
	timestamps: true
});

export const User = mongoose.model('User', schema);
