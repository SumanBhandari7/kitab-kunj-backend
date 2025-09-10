import { IsInt, Min, Max, IsString, IsOptional } from 'class-validator';

export class AddReviewDto {
  @IsInt()
  @Min(1, { message: 'Rating must be at least 1' })
  @Max(5, { message: 'Rating cannot be more than 5' })
  rating: number;

  @IsString()
  @IsOptional() // comment can be empty
  comment?: string;
}
