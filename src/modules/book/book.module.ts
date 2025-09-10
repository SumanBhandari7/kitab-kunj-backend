import { Module } from '@nestjs/common';
import { BookService } from './book.service';
import { BookController } from './book.controller';
import { bookEntity } from 'src/model/book.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { categoryEntity } from 'src/model/Category.entity';
import { userEntity } from 'src/model/user.entity';
import { JwtService } from '@nestjs/jwt';
import { AtStrategy } from 'src/middlewares/access_token/at.strategy';
import { RtStrategy } from 'src/middlewares/refresh_token/rt.strategy';
import { UploadService } from 'src/helper/utils/files_upload';
import { viewEntity } from 'src/model/view.entity';
import { reviewEntity } from 'src/model/review.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      categoryEntity,
      userEntity,
      bookEntity,
      viewEntity,
      reviewEntity,
    ]),
  ],
  controllers: [BookController],
  providers: [BookService, AtStrategy, RtStrategy, JwtService, UploadService],
})
export class BookModule {}
