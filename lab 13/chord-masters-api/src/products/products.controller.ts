import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  findAll(@Query('category') category?: string, @Query('search') search?: string) {
    return this.products.findAll(category, search);
  }

  @Get('categories')
  categories() {
    return this.products.categories();
  }

  @Get(':id')
  findOne(@Param('id', PositiveIntPipe) id: number) {
    return this.products.findOne(id);
  }

  // ---- Admin Protected Routes (JwtAuthGuard -> RolesGuard -> PositiveIntPipe) ----
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() body: unknown) {
    return this.products.create(body);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  update(
    @Param('id', PositiveIntPipe) id: number,
    @Body() body: unknown,
  ) {
    return this.products.update(id, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  remove(@Param('id', PositiveIntPipe) id: number) {
    return this.products.remove(id);
  }
}
