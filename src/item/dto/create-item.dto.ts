// packages
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class CreateItemDto {
	@Length(1, 200)
	title: string;

	@IsOptional()
	@IsString()
	@MaxLength(5000)
	description?: string;
}
