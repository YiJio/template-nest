// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	userId: { type: String, required: true, index: true },
	provider: { type: String, required: true },
	providerId: { type: String, required: true },
}, {
	timestamps: true
});

schema.index({ provider: 1, providerId: 1 }, { unique: true });

export const Identity = mongoose.model('Identity', schema);
