import { slugify } from '../utils/formatHelper';

export class CategoryModel {
  constructor(data = {}) {
    this.id = data.id || `cat-${Date.now()}`;
    this.name = data.name || '';
    this.slug = data.slug || slugify(data.name || 'category');
    this.parentId = data.parentId || null;
    this.iconName = data.iconName || 'Building2';
    this.description = data.description || '';
    this.subcategories = Array.isArray(data.subcategories) ? data.subcategories : [];
    this.businessCount = typeof data.businessCount === 'number' ? data.businessCount : 0;
  }

  get isParent() {
    return !this.parentId;
  }
}
