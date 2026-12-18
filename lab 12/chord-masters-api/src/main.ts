import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // 1. CORS Configuration (configurable via CORS_ORIGIN for separate frontend hosting)
  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
    : true;
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // 2. Global Route Prefix: /api
  app.setGlobalPrefix('api');

  // 3. Static Assets: Serves frontend HTML, CSS, JS, and image assets from public/
  app.useStaticAssets(join(__dirname, '..', 'public'));

  const port = process.env.PORT || 3000;
  await app.listen(port);

  console.log(`Chord Masters API running on: http://localhost:${port}/api`);
  console.log(`Chord Masters Web App running on: http://localhost:${port}`);
}

void bootstrap();
