import { Product } from './product.entity';

type Seed = Pick<Product, 'name' | 'price' | 'category' | 'description' | 'imageUrl' | 'stock' | 'rating'>;

export const PRODUCT_SEED: Seed[] = [
  { name: 'Classic Acoustic', price: 850, category: 'Guitars', rating: 4.5, stock: 15, imageUrl: '/images/acoustic_guitar.jpg', description: 'Warm, resonant acoustic guitar with a solid spruce top.' },
  { name: 'Neon Stratocaster', price: 1299, category: 'Electric', rating: 5, stock: 10, imageUrl: '/images/electric_guitar.jpg', description: 'Stage-ready electric guitar with perfect action out of the box.' },
  { name: 'Funky P-Bass', price: 1100, category: 'Bass', rating: 4, stock: 8, imageUrl: '/images/bass_guitar.jpg', description: 'Punchy precision-style bass with a thick, round tone.' },
  { name: 'Studio Drum Kit', price: 2500, category: 'Drums', rating: 4.5, stock: 5, imageUrl: '/images/drum_kit.jpg', description: 'Five-piece studio kit that cuts through the mix.' },
  { name: 'Concert Grand Piano', price: 15000, category: 'Keys', rating: 5, stock: 2, imageUrl: '/images/grand_piano.jpg', description: 'Full-size concert grand with a rich, expressive sound.' },
  { name: 'Analog Poly-Synth', price: 2100, category: 'Keys', rating: 4.5, stock: 6, imageUrl: '/images/keyboard_synth.jpg', description: 'Warm analog polyphonic synthesizer.' },
  { name: 'Golden Concert Harp', price: 8450, category: 'Orchestra', rating: 5, stock: 3, imageUrl: '/images/harp.jpg', description: 'Gilded concert harp with 47 strings.' },
];
