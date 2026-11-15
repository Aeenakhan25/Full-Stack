import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { parseId } from '../common/validation';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService, private readonly auth: AuthService) {}

  @Get()
  findAll(@Query('category') category?: string, @Query('search') search?: string) {
    return this.products.findAll(category, search);
  }

  @Get('categories')
  categories() { return this.products.categories(); }

  @Get(':id')
  findOne(@Param('id') id: string) { return this.products.findOne(parseId(id)); }

  // ---- admin only ----
  @Post()
  async create(@Headers('authorization') authorization: string, @Body() body: unknown) {
    await this.auth.authenticateAdmin(authorization);
    return this.products.create(body);
  }

  @Patch(':id')
  async update(@Headers('authorization') authorization: string, @Param('id') id: string, @Body() body: unknown) {
    await this.auth.authenticateAdmin(authorization);
    return this.products.update(parseId(id), body);
  }

  @Delete(':id')
  async remove(@Headers('authorization') authorization: string, @Param('id') id: string) {
    await this.auth.authenticateAdmin(authorization);
    return this.products.remove(parseId(id));
  }
}
