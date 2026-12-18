import { USER_ROLES } from '../utils/constants';

export class UserModel {
  constructor(data = {}) {
    this.id = data.id || `usr-${Date.now()}`;
    this.fullName = data.fullName || '';
    this.email = data.email || '';
    this.mobile = data.mobile || '';
    this.role = data.role || USER_ROLES.CUSTOMER;
    this.city = data.city || 'Chennai';
    this.companyId = data.companyId || null;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.isActive = Boolean(data.isActive ?? true);
  }
}
