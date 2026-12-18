export const CATEGORIES = ['Guitars', 'Electric', 'Bass', 'Drums', 'Keys', 'Orchestra'] as const;
export type Category = (typeof CATEGORIES)[number];

export type Role = 'customer' | 'admin';

export const SHIPPING_FEE = 0; // storefront advertises FREE shipping
export const JWT_SECRET = (typeof process !== 'undefined' && process.env?.JWT_SECRET) || 'dev-secret-change-me';
