// in-memory driver: zero setup, data is lost on restart (development and tests only)
// packages
import { randomUUID } from 'node:crypto';
// config
import { env } from '../../config/env.js';
// db
import type { Driver, Repository, Row } from '../repository.js';

const matches = (row: Row, filter: object) => Object.entries(filter).every(([key, value]) => (row[key] ?? null) === value);

const createRepository = <T extends Row>(): Repository<T> => {
	const rows = new Map<string, T>();
	const all = (filter: object = {}) => [...rows.values()].filter((row) => matches(row, filter)).map((row) => ({ ...row }));

	return {
		async create(data) {
			const row = { ...data, id: randomUUID(), createdAt: new Date() } as unknown as T;
			rows.set(row.id, row);
			return { ...row };
		},
		async findById(id) { const row = rows.get(id); return row ? { ...row } : null; },
		async findOne(filter) { return all(filter)[0] ?? null; },
		async find(filter) { return all(filter); },
		async updateById(id, patch, where = {}) {
			const row = rows.get(id);
			if (!row || !matches(row, where)) return null;
			Object.assign(row, patch);
			return { ...row };
		},
		async deleteById(id) { return rows.delete(id); },
		async deleteMany(filter) {
			const found = all(filter);
			found.forEach((row) => rows.delete(row.id));
			return found.length;
		},
	};
};

const driver: Driver = {
	async connect() {
		if (env.isProduction) throw new Error('The memory driver cannot be used in production.');
	},
	async disconnect() {},
	createRepository,
};

export default driver;
