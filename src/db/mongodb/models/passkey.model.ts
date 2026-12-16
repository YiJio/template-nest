// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	userId: { type: String, required: true, index: true },
	credentialId: { type: String, required: true, unique: true },
	publicKey: { type: String, required: true },
	counter: { type: Number, default: 0 },
}, {
	timestamps: true
});

export const Passkey = mongoose.model('Passkey', schema);
