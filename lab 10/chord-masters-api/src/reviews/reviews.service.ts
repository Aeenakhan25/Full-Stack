import { BadRequestException, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './review.entity';
import { User } from '../users/user.entity';
import { requireNumber, requireObject, requireString } from '../common/validation';

@Injectable()
export class ReviewsService implements OnModuleInit {
  constructor(@InjectRepository(Review) private readonly repo: Repository<Review>) {}

  async onModuleInit() {
    if ((await this.repo.count()) > 0) return;
    await this.repo.save([
      this.repo.create({ authorName: 'Adon', rating: 5, comment: 'The Neon Stratocaster is unreal. The action is perfect right out of the box and it looks absolutely insane on stage!' }),
      this.repo.create({ authorName: 'popper', rating: 5, comment: "I've been looking for a Studio Drum Kit that cuts through the mix. Chord Masters delivered. Shipping was fast too." }),
      this.repo.create({ authorName: 'bilo', rating: 4.5, comment: 'Bought the Poly-Synth. The warm analog tones are exactly what my tracks were missing. Highly recommend this shop.' }),
    ]);
  }

  findAll() { return this.repo.find({ order: { id: 'DESC' } }); }

  create(user: User, body: unknown) {
    const b = requireObject(body);
    const rating = requireNumber(b.rating, 'rating', 0.5);
    if (rating > 5) throw new BadRequestException('rating must be between 0.5 and 5');
    return this.repo.save(
      this.repo.create({
        authorName: `${user.firstName} ${user.lastName.charAt(0)}.`,
        rating,
        comment: requireString(b.comment, 'comment', 3, 1000),
        userId: user.id,
      }),
    );
  }
}
