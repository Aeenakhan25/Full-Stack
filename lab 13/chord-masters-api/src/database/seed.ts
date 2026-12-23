import 'reflect-metadata';
import { hashPassword } from '../auth/password.util';
import { Product } from '../products/product.entity';
import { PRODUCT_SEED } from '../products/products.seed';
import { Review } from '../reviews/review.entity';
import { User } from '../users/user.entity';
import { AppDataSource } from './data-source';

const REVIEW_SEED = [
  {
    authorName: 'Adon',
    rating: 5,
    comment: 'The Neon Stratocaster is unreal. The action is perfect right out of the box and it looks absolutely insane on stage!',
  },
  {
    authorName: 'popper',
    rating: 5,
    comment: "I've been looking for a Studio Drum Kit that cuts through the mix. Chord Masters delivered. Shipping was fast too.",
  },
  {
    authorName: 'bilo',
    rating: 4.5,
    comment: 'Bought the Poly-Synth. The warm analog tones are exactly what my tracks were missing. Highly recommend this shop.',
  },
];

async function seedDatabase() {
  console.log('Seeding PostgreSQL database...');

  try {
    await AppDataSource.initialize();

    // 1. Seed default admin user
    const userRepo = AppDataSource.getRepository(User);
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@chordmasters.com').toLowerCase();
    const existingAdmin = await userRepo.findOne({ where: { email: adminEmail } });
    if (!existingAdmin) {
      await userRepo.save(
        userRepo.create({
          firstName: 'Store',
          lastName: 'Admin',
          email: adminEmail,
          passwordHash: hashPassword(process.env.ADMIN_PASSWORD || 'Admin@123'),
          role: 'admin',
        }),
      );
      console.log(`- Seeded admin user: ${adminEmail}`);
    } else {
      console.log(`- Admin user already exists: ${adminEmail}`);
    }

    // 2. Seed products
    const productRepo = AppDataSource.getRepository(Product);
    const existingProducts = await productRepo.count();
    if (existingProducts === 0) {
      await productRepo.save(PRODUCT_SEED.map((p) => productRepo.create(p)));
      console.log(`- Seeded ${PRODUCT_SEED.length} products.`);
    } else {
      console.log(`- Products table already has ${existingProducts} row(s); skipping.`);
    }

    // 3. Seed reviews
    const reviewRepo = AppDataSource.getRepository(Review);
    const existingReviews = await reviewRepo.count();
    if (existingReviews === 0) {
      await reviewRepo.save(REVIEW_SEED.map((r) => reviewRepo.create(r)));
      console.log(`- Seeded ${REVIEW_SEED.length} reviews.`);
    } else {
      console.log(`- Reviews table already has ${existingReviews} row(s); skipping.`);
    }

    console.log('Database seeding completed!');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error('Seeding failed:', message);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

void seedDatabase();
