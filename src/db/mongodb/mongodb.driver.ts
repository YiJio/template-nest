// packages
import mongoose from 'mongoose';
// db
import type { Driver, Repository, Row } from '../repository.js';
import * as models from './models/index.js';

const toRecord = <T>(doc: any): T | null => {
	if (!doc) return null;
	const { _id, __v, ...rest } = doc;
	return { id: String(_id), ...rest } as T;
};

const toFilter = ({ id, ...rest }: Record<string, any>) => (id ? { _id: id, ...rest } : rest);
const isId = (id: string) => mongoose.isValidObjectId(id);

const createRepository = <T extends Row>(name: string): Repository<T> => {
	const Model = (models as Record<string, mongoose.Model<any>>)[name];

	return {
		async create(data) { return toRecord<T>((await Model.create(data)).toObject())!; },
		async findById(id) { return isId(id) ? toRecord<T>(await Model.findById(id).lean()) : null; },
		async findOne(filter) { return toRecord<T>(await Model.findOne(toFilter(filter)).lean()); },
		async find(filter = {}) { return (await Model.find(toFilter(filter)).lean()).map((doc) => toRecord<T>(doc)!); },
		async updateById(id, patch, where = {}) {
			if (!isId(id)) return null;
			return toRecord<T>(await Model.findOneAndUpdate({ ...where, _id: id }, patch as object, { returnDocument: 'after' }).lean());
		},
		async deleteById(id) { return isId(id) && (await Model.deleteOne({ _id: id })).deletedCount === 1; },
		async deleteMany(filter) { return (await Model.deleteMany(toFilter(filter))).deletedCount; },
	};
};

const driver: Driver = {
	async connect() {
		if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set.');
		await mongoose.connect(process.env.MONGO_URI);
	},
	async disconnect() { await mongoose.disconnect(); },
	createRepository,
};

export default driver;
