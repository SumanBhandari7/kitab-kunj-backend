import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';
import { bookEntity } from 'src/model/book.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { categoryEntity } from 'src/model/Category.entity';
import { userEntity } from 'src/model/user.entity';
import { Brackets, ILike, In, Like, Repository } from 'typeorm';
import { PaginationDto } from 'src/helper/utils/pagination.dto';
import { viewEntity } from 'src/model/view.entity';
import { BookStatus } from 'src/helper/types/index.type';
import { reviewEntity } from 'src/model/review.entity';


@Injectable()
export class BookService {
  constructor(
    @InjectRepository(bookEntity)
    private bookRepo: Repository<bookEntity>,
    @InjectRepository(categoryEntity)
    private categoryRepo: Repository<categoryEntity>,
    @InjectRepository(viewEntity)
    private viewRepository: Repository<viewEntity>,
    @InjectRepository(userEntity)
    private userRepo: Repository<userEntity>,
    @InjectRepository(reviewEntity)
    private reviewRepo: Repository<reviewEntity>,
  ) { }
  async create(sellerId: string, createBookDto: CreateBookDto, photo: string) {
    const {
      title,
      description,
      price,
      condition,
      publisher,
      author,
      edition,
      categoryIds,
    } = createBookDto;

    // Fetch categories based on provided category IDs and verify them
    const categories = await this.categoryRepo.find({
      where: { id: In(categoryIds) },
    });

    if (categories.length !== categoryIds.length) {
      throw new BadRequestException('Some category IDs are invalid');
    }

    // Check if the seller exists
    const seller = await this.userRepo.findOne({ where: { id: sellerId } });
    if (!seller) {
      throw new NotFoundException('Seller not found');
    }

    const book = new bookEntity();
    book.author = author;
    book.categories = categories;
    book.condition = condition;
    book.description = description;
    book.edition = edition;
    book.photo = photo;
    book.price = price;
    book.publisher = publisher;
    book.title = title;
    book.user = seller;

    const savedBook = await this.bookRepo.save(book);

    return {
      message: 'Book added successfully.',
      data: savedBook,
    };
  }

async findOne(id: string, userId?: string) {
  const book = await this.bookRepo.findOne({
    where: { id, status: BookStatus.Available },
    relations: ['categories', 'reviews', 'reviews.user'],
  });

  if (!book) throw new BadRequestException('Book not found');

  // Save view if user is logged in
  if (userId) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (user) {
      const view = new viewEntity();
      view.userId = userId;
      view.user = user;
      view.book = book;
      await this.viewRepository.save(view);
    }
  }

  // Format reviews (only rating, comment, and username)
  const formattedReviews = book.reviews.map(review => ({
    rating: review.rating,
    comment: review.comment,
    username: review.user?.name,
  }));

  // Calculate average rating
  const averageRating =
    formattedReviews.length > 0
      ? formattedReviews.reduce((sum, r) => sum + r.rating, 0) / formattedReviews.length
      : 0;

  return {
    ...book,
    user: undefined, // remove seller info
    reviews: formattedReviews,
    averageRating: Number(averageRating.toFixed(1)), // round to 1 decimal
  };
}



  async findAllBy(id: string, paginationDto?: PaginationDto) {
    const { page, pageSize } = paginationDto;
    if (page && pageSize) {
      const [pagedProducts, total] = await this.bookRepo.findAndCount({
        where: { user: { id }, status: BookStatus.Available },
        relations: ['categories'],
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return { total, pagedProducts };
    } else {
      return await this.bookRepo.find({
        where: { categories: { user: { id } }, status: BookStatus.Available },
        relations: ['categories'],
      });
    }
  }

  async findAll(paginationDto?: PaginationDto) {
    const { page, pageSize } = paginationDto;
    if (page && pageSize) {
      const [pagedProducts, total] = await this.bookRepo.findAndCount({
        where: { status: BookStatus.Available },
        relations: ['categories'],
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return { total, pagedProducts };
    } else {
      return await this.bookRepo.find({
        where: { status: BookStatus.Available },
        relations: ['categories'],
      });
    }
  }

  async findAllByCategory(id: string, paginationDto?: PaginationDto) {
    const { page, pageSize } = paginationDto;
    if (page && pageSize) {
      const [pagedProducts, total] = await this.bookRepo.findAndCount({
        where: { categories: { id }, status: BookStatus.Available },
        relations: ['categories'],
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      return { total, pagedProducts };
    } else {
      return await this.bookRepo.find({
        where: { categories: { id }, status: BookStatus.Available },
        relations: ['categories'],
      });
    }
  }

  async findAllSold(id: string) {

    return await this.bookRepo.find({ where: { status: BookStatus.Sold, user: { id } } });

  }

  async searchBooks(query: string, page = 1, pageSize = 10) {
    const [results, total] = await this.bookRepo.findAndCount({
      where: [
        { title: ILike(`%${query}%`), status: BookStatus.Available },
        { author: ILike(`%${query}%`), status: BookStatus.Available },
        { description: ILike(`%${query}%`), status: BookStatus.Available },
        { publisher: ILike(`%${query}%`), status: BookStatus.Available },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
      relations: ['categories'],
    });

    return { total, results };
  }

  async update(id: string, updateBookDto: UpdateBookDto) {
    const product = await this.bookRepo.findOne({ where: { id } });
    const updatedProduct = Object.assign(product, updateBookDto);
    const response = await this.bookRepo.save(updatedProduct);
    return { ...response };
  }

  async updatePhoto(id: string, photo: string) {
    const product = await this.bookRepo.findOne({ where: { id } });
    product.photo = photo;
    return await this.bookRepo.save(product);
  }

  async recommendBooks(userId: string, limit = 10): Promise<bookEntity[]> {
    // 1️⃣ Get all books the user has viewed
    const userViews = await this.viewRepository.find({
      where: { userId },
      relations: ['book', 'book.categories'],
    });

    const viewedBooks = userViews.map(v => v.book);

    // 2️⃣ If no history, return top popular books globally
    if (viewedBooks.length === 0) {
      return this.bookRepo
        .createQueryBuilder('book')
        .leftJoin('book.views', 'view')
        .where('book.status = :status', { status: BookStatus.Available })
        .groupBy('book.id')
        .orderBy('COUNT(view.id)', 'DESC')
        .take(limit)
        .getMany();
    }

    // 3️⃣ Extract categories and authors from viewed books
    const categoryIds = new Set<string>();
    const authors = new Set<string>();
    viewedBooks.forEach(book => {
      book.categories?.forEach(cat => categoryIds.add(cat.id));
      if (book.author) authors.add(book.author);
    });

    // 4️⃣ Fetch recommended books based on category/author + popularity
    const recommendedBooks = await this.bookRepo
      .createQueryBuilder('book')
      .leftJoinAndSelect('book.categories', 'category')
      .leftJoin('book.views', 'view')
      .where('book.status = :status', { status: BookStatus.Available })
      .andWhere('(category.id IN (:...categoryIds) OR book.author IN (:...authors))', {
        categoryIds: Array.from(categoryIds),
        authors: Array.from(authors),
      })
      .andWhere('book.id NOT IN (:...viewedIds)', {
        viewedIds: viewedBooks.map(b => b.id),
      })
      .groupBy('book.id')
      .addSelect('COUNT(view.id)', 'viewCount')
      .orderBy('viewCount', 'DESC')
      .take(limit)
      .getMany();

    // 5️⃣ If no results, fallback to popular books globally
    if (recommendedBooks.length === 0) {
      return this.bookRepo
        .createQueryBuilder('book')
        .leftJoin('book.views', 'view')
        .where('book.status = :status', { status: BookStatus.Available })
        .groupBy('book.id')
        .orderBy('COUNT(view.id)', 'DESC')
        .take(limit)
        .getMany();
    }

    return recommendedBooks;
  }




  async remove(id: string) {
    const product = await this.bookRepo.findOne({ where: { id: id } });
    if (!product) {
      throw new NotFoundException(`Addon with id ${id} not found`);
    }
    return await this.bookRepo.remove(product);
  }

 async addReview(userId: string, bookId: string, rating: number, comment: string) {
  // Ensure rating is provided
  if (rating === null || rating === undefined) {
    throw new BadRequestException('Rating is required');
  }

  // 1. Find the user
  const user = await this.userRepo.findOne({ where: { id: userId } });
  if (!user) throw new NotFoundException('User not found');

  // 2. Find the book
  const book = await this.bookRepo.findOne({ where: { id: bookId } });
  if (!book) throw new NotFoundException('Book not found');

  // 3. Create a new review
  const review = this.reviewRepo.create({
    rating,
    comment: comment || '', // default empty string if comment is null
    user,
    book,
  });

  // 4. Save the review
  const savedReview = await this.reviewRepo.save(review);

  return {
    message: 'Review added successfully',
    data: savedReview,
  };
}

async getBestSellers(limit: number = 10) {
  try {
    const bestSellers = await this.bookRepo
      .createQueryBuilder('book')
      .leftJoin('book.orderItems', 'orderItem')
      .select('book.id', 'id')
      .addSelect('book.title', 'title')
      .addSelect('book.photo', 'photo')
      .addSelect('book.price', 'price')
      .addSelect('COUNT(orderItem.id)', 'totalSales')
      .groupBy('book.id')
      .orderBy('"totalSales"', 'DESC') 
      .limit(limit)
      .getRawMany();

    return {
      message: 'Best sellers fetched successfully',
      total: bestSellers.length,
      data: bestSellers,
    };
  } catch (error) {
    console.error('Error fetching best sellers:', error);
    throw new Error('Database error');
  }
}




}
