import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors(); // lets your HTML pages call the API from another origin
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`Chord Masters API running on http://localhost:${port}`);
}
bootstrap();
