// packages
import mongoose from 'mongoose';

const schema = new mongoose.Schema({
	ownerId: { type: String, required: true, index: true },
	title: { type: String, required: true },
	description: { type: String, default: '' },
}, {
	timestamps: true
});

export const Item = mongoose.model('Item', schema);
