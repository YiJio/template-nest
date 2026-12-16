// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	userId: { type: String, required: true, index: true },
	name: { type: String, required: true },
	hash: { type: String, required: true, unique: true },
}, {
	timestamps: true
});

export const ApiKey = mongoose.model('ApiKey', schema);
