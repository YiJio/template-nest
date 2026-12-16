// sample CRUD: rename "item" to your resource
// packages
import { Injectable, NotFoundException } from '@nestjs/common';
// db
import { DatabaseService } from '../db/database.service.js';
// dto
import type { CreateItemDto } from './dto/create-item.dto.js';
import type { UpdateItemDto } from './dto/update-item.dto.js';

@Injectable()
export class ItemService {
	constructor(private readonly db: DatabaseService) {}

	findAll(ownerId: string) {
		return this.db.items.find({ ownerId });
	}

	// people can only reach their own records
	async findOne(ownerId: string, id: string) {
		const item = await this.db.items.findById(id);
		if (!item || item.ownerId !== ownerId) throw new NotFoundException('Item not found.');
		return item;
	}

	create(ownerId: string, dto: CreateItemDto) {
		return this.db.items.create({ description: '', ...dto, ownerId });
	}

	async update(ownerId: string, id: string, dto: UpdateItemDto) {
		const found = await this.findOne(ownerId, id);
		const patch = { ...dto };
		return Object.keys(patch).length ? this.db.items.updateById(found.id, patch) : found;
	}

	async remove(ownerId: string, id: string) {
		const found = await this.findOne(ownerId, id);
		await this.db.items.deleteById(found.id);
	}
}
