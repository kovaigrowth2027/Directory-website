import { createProductSvg } from '../utils/imageHelper';

export class ProductModel {
  constructor(data = {}) {
    this.id = data.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.companyId = data.companyId || '';
    this.categoryId = data.categoryId || '';
    this.type = data.type || 'Product'; // 'Product' | 'Service'
    this.name = data.name || '';
    this.description = data.description || '';
    this.priceRange = data.priceRange || '';
    this.unit = data.unit || '';
    this.moq = data.moq || '';
    this.imageUrl = data.imageUrl || createProductSvg(data.name || 'Product', data.type || 'B2B');
    this.isPopular = Boolean(data.isPopular);
  }
}
