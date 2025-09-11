import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  FileTypeValidator,
  ParseFilePipe,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Req,
  Query,
  ParseUUIDPipe,
  Header,
} from '@nestjs/common';
import { BookService } from './book.service';
import { CreateBookDto } from './dto/create-book.dto';
// import { UpdateBookDto } from './dto/update-book.dto';
import {
  ApiTags,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiBody,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { roleType } from 'src/helper/types/index.type';
import { UploadService } from 'src/helper/utils/files_upload';
import { AtGuard } from 'src/middlewares/access_token/at.guard';
import { Roles } from 'src/middlewares/authorisation/roles.decorator';
import { RolesGuard } from 'src/middlewares/authorisation/roles.guard';
import { PaginationDto } from 'src/helper/utils/pagination.dto';
import { UpdateBookDto } from './dto/update-book.dto';
import { PhotoUpdateDto } from './dto/photoUpdate.dto';
import { AddReviewDto } from './dto/add-review.dto';

@ApiTags('Book')
@ApiResponse({ status: 201, description: 'Created Successfully' })
@ApiResponse({ status: 401, description: 'Unathorised request' })
@ApiResponse({ status: 400, description: 'Bad request' })
@ApiResponse({ status: 500, description: 'Server Error' })
@Controller('book')
export class BookController {
  constructor(
    private readonly bookService: BookService,
    private readonly uploadService: UploadService,
  ) { }

  @Post()
  @Roles(roleType.seller)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'add Book' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo'))
  async create(
    @Body() createBookDto: CreateBookDto,
    @Req() req: any,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: false,
        validators: [
          // new MaxFileSizeValidator({ maxSize: 1000 }),
          new FileTypeValidator({ fileType: /image\/(jpeg|png|jpg|webp)/ }),
        ],
      }),
    )
    file?: Express.Multer.File,
  ) {
    console.log(createBookDto);

    const id = req.user.id;
    const s3response = await this.uploadService.upload(file);

    return this.bookService.create(id, createBookDto, s3response);
  }



  @Get()
  @ApiOperation({ summary: 'get all books ' })
  findAll(@Query() paginationDto?: PaginationDto) {
    return this.bookService.findAll(paginationDto);
  }

  @Get('getAll')
  @Roles(roleType.seller)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'get all books by token ' })
  findAllBy(@Req() req: any, @Query() paginationDto?: PaginationDto) {
    const id = req.user.sub;
    return this.bookService.findAllBy(id, paginationDto);
  }

  @Get('recommendations')
  @Roles(roleType.customer)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get recommendations based on user interactions only' })
  @Header('Cache-Control', 'no-store')
  async getRecommendations(
    @Req() req: any,
    @Query('limit') limit?: string,
  ) {
    const userId = req.user?.id;
    if (!userId) {
      return { total: 0, results: [] };
    }

    let limitNumber = limit && parseInt(limit, 10) > 0 ? parseInt(limit, 10) : 10;
    if (limitNumber > 50) limitNumber = 50; // max limit to avoid heavy queries

    const recommendedBooks = await this.bookService.recommendBooks(userId, limitNumber);

    return {
      total: recommendedBooks.length,
      results: recommendedBooks,
    };
  }


  @Get('search')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Search books by title, author, publisher, or description' })
  async search(
    @Query('query') query: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const pageNumber = page ? parseInt(page, 10) : 1;
    const pageSizeNumber = pageSize ? parseInt(pageSize, 10) : 10;
    return this.bookService.searchBooks(query, pageNumber, pageSizeNumber);
  }


  @Get('getall-soldbooks')
  @Roles(roleType.seller)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'get all ordered books by seller' })
  findAllSold(@Req() req: any) {
    const id = req.user.id;
    return this.bookService.findAllSold(id);
  }

    @Get('best-sellers')
  @ApiOperation({ summary: 'Get best seller books by sales' })
 // @Header('Cache-Control', 'no-store')
  async getBestSellers(@Query('limit') limit?: string) {
    const parsedLimit = limit && !isNaN(Number(limit)) ? parseInt(limit, 10) : 10;

    return this.bookService.getBestSellers(parsedLimit);
  }


  @Get(':id')
  @ApiOperation({ summary: 'Get book by id and record view if logged in' })
  async findOne(@Param('id') id: string, @Req() req: any) {
    const userId = req.user?.id; // undefined for guests
    return this.bookService.findOne(id, userId);
  }




  @Get('get-by-category/:id')
  @ApiOperation({ summary: 'get all products by category ' })
  findAllByCategory(
    @Param('id') id: string,
    @Query() paginationDto?: PaginationDto,
  ) {
    return this.bookService.findAllByCategory(id, paginationDto);
  }

  @Patch(':id')
  @Roles(roleType.seller)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'update book info' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateBookDto: UpdateBookDto,
  ) {
    return this.bookService.update(id, updateBookDto);
  }

  @Patch('updatePhoto/:id')
  @Roles(roleType.seller)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'update book photo' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: PhotoUpdateDto })
  @UseInterceptors(FileInterceptor('photo'))
  async updatePhoto(
    @Param('id') id: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          // new MaxFileSizeValidator({ maxSize: 1000 }),
          new FileTypeValidator({ fileType: /image\/(jpeg|png|jpg|webp)/ }),
        ],
      }),
    )
    file?: Express.Multer.File,
  ) {
    const s3response = await this.uploadService.upload(file);
    return this.bookService.updatePhoto(id, s3response);
  }

  @Roles(roleType.seller)
  @UseGuards(AtGuard, RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'delete product' })
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.bookService.remove(id);
  }


@Post('review/:bookId')
@Roles(roleType.customer)
@UseGuards(AtGuard, RolesGuard)
@ApiBearerAuth('access-token')
@ApiOperation({ summary: 'Add review for a book by logged-in user' })
async addReview(
  @Param('bookId') bookId: string,
  @Req() req: any,
  @Body() addReviewDto: AddReviewDto,
) {
  const userId = req.user.id; // get userId from JWT token
  const { rating, comment } = addReviewDto;

  return this.bookService.addReview(userId, bookId, rating, comment);
}



}
