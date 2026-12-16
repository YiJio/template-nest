// packages
import mysql from 'mysql2/promise';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
// db
import type { Driver, Repository, Row } from '../repository.js';

let pool: mysql.Pool;

const BOOLEANS = ['emailVerified', 'totpEnabled', 'revoked'];

// column names come from our own code, never from request input; still checked
const column = (name: string) => {
	if (!/^[A-Za-z]+$/.test(name)) throw new Error(`Invalid column: ${name}`);
	return `\`${name}\``;
};

const where = (filter: Record<string, any>) => {
	const parts: string[] = [];
	const values: any[] = [];
	for (const [key, value] of Object.entries(filter)) {
		if (value === null) parts.push(`${column(key)} IS NULL`);
		else { parts.push(`${column(key)} = ?`); values.push(value); }
	}
	return { sql: parts.length ? ` WHERE ${parts.join(' AND ')}` : '', values };
};

const createRepository = <T extends Row>(name: string): Repository<T> => {
	const table = `\`${name}\``;

	const find = async (filter: Record<string, any> = {}): Promise<T[]> => {
		const { sql, values } = where(filter);
		const [rows] = await pool.query<mysql.RowDataPacket[]>(`SELECT * FROM ${table}${sql}`, values);
		return rows.map((row) => {
			for (const key of BOOLEANS) if (key in row) row[key] = Boolean(row[key]);
			return row as unknown as T;
		});
	};

	const findById = async (id: string) => (await find({ id }))[0] ?? null;

	return {
		find,
		findById,
		async findOne(filter) { return (await find(filter))[0] ?? null; },
		async create(data) {
			const id = randomUUID();
			await pool.query(`INSERT INTO ${table} SET ?`, [{ ...data, id }]);
			return (await findById(id))!;
		},
		async updateById(id, patch, extra = {}) {
			const keys = Object.keys(patch);
			const clause = where({ ...extra, id });
			const [result] = await pool.query<mysql.ResultSetHeader>(
				`UPDATE ${table} SET ${keys.map((k) => `${column(k)} = ?`).join(', ')}${clause.sql}`,
				[...keys.map((k) => (patch as Record<string, any>)[k]), ...clause.values],
			);
			return result.affectedRows ? findById(id) : null;
		},
		async deleteById(id) {
			const [result] = await pool.query<mysql.ResultSetHeader>(`DELETE FROM ${table} WHERE id = ?`, [id]);
			return result.affectedRows === 1;
		},
		async deleteMany(filter) {
			const { sql, values } = where(filter);
			const [result] = await pool.query<mysql.ResultSetHeader>(`DELETE FROM ${table}${sql}`, values);
			return result.affectedRows;
		},
	};
};

const driver: Driver = {
	async connect() {
		if (!process.env.MYSQL_URL) throw new Error('MYSQL_URL is not set.');
		pool = mysql.createPool({ uri: process.env.MYSQL_URL, timezone: 'Z' });
		const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
		for (const statement of schema.split(';').map((s) => s.trim()).filter(Boolean)) {
			await pool.query(statement);
		}
	},
	async disconnect() { await pool?.end(); },
	createRepository,
};

export default driver;
