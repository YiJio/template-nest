// every driver returns plain objects with a string `id`
export type Row = Record<string, any> & { id: string };

export interface Repository<T extends Row = Row> {
	create(data: Partial<T>): Promise<T>;
	findById(id: string): Promise<T | null>;
	findOne(filter: Partial<T>): Promise<T | null>;
	find(filter?: Partial<T>): Promise<T[]>;
	/** `where` adds conditions that must still hold, for one-time updates */
	updateById(id: string, patch: Partial<T>, where?: Partial<T>): Promise<T | null>;
	deleteById(id: string): Promise<boolean>;
	deleteMany(filter: Partial<T>): Promise<number>;
}

export interface Driver {
	connect(): Promise<void>;
	disconnect(): Promise<void>;
	createRepository<T extends Row>(name: string): Repository<T>;
}
