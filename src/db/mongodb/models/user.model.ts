// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	// null for people who only use WeChat
	email: { type: String, default: null },
	username: { type: String, default: null },
	displayName: { type: String, default: null },
	passwordHash: { type: String, default: null },
	emailVerified: { type: Boolean, default: false },
	totpSecret: { type: String, default: null },
	totpEnabled: { type: Boolean, default: false },
	totpLastStep: { type: Number, default: 0 },
}, {
	timestamps: true
});

// unique only when there is an email
schema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });

export const User = mongoose.model('User', schema);
