// packages
import { PartialType } from '@nestjs/swagger';
// dto
import { CreateItemDto } from './create-item.dto.js';

export class UpdateItemDto extends PartialType(CreateItemDto) {}
