import { USER_ROLES } from '../utils/constants';

export class UserModel {
  constructor(data = {}) {
    this.id = data.id || `usr-${Date.now()}`;
    this.fullName = data.fullName || '';
    this.email = data.email || '';
    this.mobile = data.mobile || '';
    this.role = data.role || USER_ROLES.CUSTOMER;
    this.city = data.city || 'Coimbatore';
    this.companyId = data.companyId || null;
    this.authProvider = data.authProvider === 'google' ? 'google' : 'mobile';
    this.accountSegment = data.accountSegment || (data.userIntent === 'business_owner' ? 'business' : data.userIntent === 'professional' ? 'professional' : 'customer');
    this.userIntent = data.userIntent || '';
    this.intentCompanyName = data.intentCompanyName || '';
    this.intentBusinessType = data.intentBusinessType || '';
    this.intentCategory = data.intentCategory || '';
    this.intentLookingFor = data.intentLookingFor || '';
    this.intentRequirementType = data.intentRequirementType || '';
    this.customerInterests = Array.isArray(data.customerInterests) ? data.customerInterests : [];
    this.discoveryScope = data.discoveryScope || '';
    this.decisionPriorities = Array.isArray(data.decisionPriorities) ? data.decisionPriorities : [];
    this.preferredActions = Array.isArray(data.preferredActions) ? data.preferredActions : [];
    this.areaLocality = data.areaLocality || '';
    this.pincode = data.pincode || '';
    this.businessGoals = Array.isArray(data.businessGoals) ? data.businessGoals : [];
    this.promotionReach = data.promotionReach || '';
    this.profession = data.profession || '';
    this.professionalServices = Array.isArray(data.professionalServices) ? data.professionalServices : [];
    this.serviceReach = data.serviceReach || '';
    this.professionalGoals = Array.isArray(data.professionalGoals) ? data.professionalGoals : [];
    this.onboardingAnswers = data.onboardingAnswers && typeof data.onboardingAnswers === 'object' ? data.onboardingAnswers : {};
    this.onboardingCompleted = Boolean(data.onboardingCompleted ?? false);
    this.referralSource = data.referralSource || '';
    this.referralDetail = data.referralDetail || '';
    this.profileCompleted = Boolean(data.profileCompleted ?? false);
    this.termsAcceptedAt = data.termsAcceptedAt || null;
    this.onboardingDismissed = Boolean(data.onboardingDismissed ?? false);
    this.createdAt = data.createdAt || new Date().toISOString();
    this.isActive = Boolean(data.isActive ?? true);
  }
}

export function shouldShowOnboardingForUser(user) {
  if (!user || user.role !== USER_ROLES.CUSTOMER) return false;
  if (user.authProvider === 'google') {
    return (!user.onboardingDismissed && !user.onboardingCompleted) || !user.termsAcceptedAt;
  }
  return !user.onboardingDismissed && !user.onboardingCompleted;
}
