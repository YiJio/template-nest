// packages
import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
// db
import type { User } from '../db/types.js';
// auth
import { CurrentUser, Protected } from '../auth/auth.guard.js';
// item
import { CreateItemDto } from './dto/create-item.dto.js';
import { UpdateItemDto } from './dto/update-item.dto.js';
import { ItemService } from './item.service.js';

@ApiTags('Items')
@Protected()
@Controller('items')
export class ItemController {
	constructor(private readonly items: ItemService) {}

	@Get()
	@ApiOperation({ summary: 'List my items' })
	async findAll(@CurrentUser() user: User) {
		return { items: await this.items.findAll(user.id) };
	}

	@Get(':id')
	@ApiOperation({ summary: 'Get an item' })
	async findOne(@CurrentUser() user: User, @Param('id') id: string) {
		return { item: await this.items.findOne(user.id, id) };
	}

	@Post()
	@ApiOperation({ summary: 'Create an item' })
	async create(@CurrentUser() user: User, @Body() dto: CreateItemDto) {
		return { item: await this.items.create(user.id, dto) };
	}

	@Patch(':id')
	@ApiOperation({ summary: 'Update an item' })
	async update(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: UpdateItemDto) {
		return { item: await this.items.update(user.id, id, dto) };
	}

	// same as PATCH, for WeChat Mini Programs, whose wx.request has no PATCH
	@Put(':id')
	@ApiOperation({ summary: 'Update an item' })
	replace(@CurrentUser() user: User, @Param('id') id: string, @Body() dto: UpdateItemDto) {
		return this.update(user, id, dto);
	}

	@Delete(':id')
	@ApiOperation({ summary: 'Delete an item' })
	async remove(@CurrentUser() user: User, @Param('id') id: string) {
		await this.items.remove(user.id, id);
		return { success: true };
	}
}
