export type Language = 'en' | 'so';

export type CategoryId =
  | 'led-lights'
  | 'mini-projectors'
  | 'decorative-lamps'
  | 'wall-art'
  | 'frames'
  | 'artificial-flowers'
  | 'pillows'
  | 'home-accessories';

export interface Product {
  id: string;
  sku: string;
  category: CategoryId;
  nameEn: string;
  nameSo: string;
  descriptionEn: string;
  descriptionSo: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string;
  inStock: boolean;
  featured: boolean;
  dimensions: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  nameEn: string;
  nameSo: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
  notes: string;
  language: Language;
  items: OrderItem[];
  subtotal: number;
  status: OrderStatus;
  whatsappUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminStatus {
  configured: boolean;
  envManaged: boolean;
  authenticated: boolean;
}
