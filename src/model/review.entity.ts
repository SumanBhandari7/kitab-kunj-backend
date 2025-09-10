import { Entity, Column, ManyToOne } from 'typeorm';
import { parentEntity } from '.';
import { userEntity } from './user.entity';
import { bookEntity } from './book.entity';

@Entity('Review')
export class reviewEntity extends parentEntity {
  @Column({ type: 'int', width: 1 })
  rating: number;

  @Column({ type: 'text' })
  comment: string;

  @ManyToOne(() => userEntity, (user) => user.reviews, { onDelete: 'CASCADE', eager: true })
  user: userEntity; // <-- eager load ensures username is automatically loaded

  @ManyToOne(() => bookEntity, (book) => book.reviews, { onDelete: 'CASCADE' })
  book: bookEntity;
}
