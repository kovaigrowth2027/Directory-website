import {
  generateUuid,
  mockDataService,
  simulateDelay
} from './mockDataService';
import { slugify } from '../utils/formatHelper';

export const categoryService = {
  async getAllCategories() {
    await simulateDelay(80);
    const store = mockDataService.getStore();
    return store.categories.map((cat) => mockDataService.hydrateCategory(cat));
  },

  async getCategoryBySlug(slug) {
    await simulateDelay(80);
    const store = mockDataService.getStore();
    const parent = store.categories.find((c) => c.slug === slug);
    if (parent) return mockDataService.hydrateCategory(parent);

    // Also match subcategory slug
    for (const cat of store.categories) {
      const sub = (cat.subcategories || []).find((s) => s.slug === slug);
      if (sub) {
        return {
          ...sub,
          parentCategory: mockDataService.hydrateCategory(cat)
        };
      }
    }
    return null;
  },

  async saveCategory(categoryPayload) {
    await simulateDelay(120);
    const store = mockDataService.getStore();
    const slug = categoryPayload.slug || slugify(categoryPayload.name);

    if (categoryPayload.parentId) {
      // Child subcategory inside a parent
      const parent = store.categories.find(
        (c) => c.id === categoryPayload.parentId
      );
      if (!parent) throw new Error('Parent category not found');

      if (categoryPayload.id) {
        const existingSub = parent.subcategories.find(
          (s) => s.id === categoryPayload.id
        );
        if (existingSub) {
          existingSub.name = categoryPayload.name;
          existingSub.slug = slug;
        }
      } else {
        parent.subcategories.push({
          id: generateUuid('subcat'),
          name: categoryPayload.name,
          slug,
          parentId: parent.id
        });
      }
    } else if (categoryPayload.id) {
      const existing = store.categories.find((c) => c.id === categoryPayload.id);
      if (existing) {
        existing.name = categoryPayload.name;
        existing.slug = slug;
        existing.iconName = categoryPayload.iconName || existing.iconName;
        existing.description = categoryPayload.description || existing.description;
      }
    } else {
      store.categories.push({
        id: generateUuid('cat'),
        name: categoryPayload.name,
        slug,
        parentId: null,
        iconName: categoryPayload.iconName || 'Factory',
        description: categoryPayload.description || '',
        subcategories: []
      });
    }

    mockDataService.notify();
    return this.getAllCategories();
  },

  async deleteCategory(categoryId, parentId = null) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    if (parentId) {
      const parent = store.categories.find((c) => c.id === parentId);
      if (parent) {
        parent.subcategories = parent.subcategories.filter(
          (s) => s.id !== categoryId
        );
      }
    } else {
      store.categories = store.categories.filter((c) => c.id !== categoryId);
    }
    mockDataService.notify();
    return this.getAllCategories();
  }
};
