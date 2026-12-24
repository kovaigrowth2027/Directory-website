import { DEFAULT_TIMINGS, LISTING_STATUSES } from '../utils/constants';
import { slugify } from '../utils/formatHelper';
import { createBannerSvg, createLogoSvg } from '../utils/imageHelper';

export class AddressModel {
  constructor(data = {}) {
    this.id = data.id || `br-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.companyId = data.companyId || '';
    this.branchLabel = data.branchLabel || 'Head Office';
    this.isPrimary = Boolean(data.isPrimary ?? true);
    this.addressLine = data.addressLine || '';
    this.area = data.area || '';
    this.city = data.city || '';
    this.district = data.district || '';
    this.state = data.state || 'Tamil Nadu';
    this.pincode = data.pincode || '';
    this.latitude = data.latitude ?? null;
    this.longitude = data.longitude ?? null;
    this.mapUrl = data.mapUrl || '';
  }
}

export class ContactPersonModel {
  constructor(data = {}) {
    this.id = data.id || `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.companyId = data.companyId || '';
    this.name = data.name || '';
    this.designation = data.designation || '';
    this.phone = data.phone || '';
    this.email = data.email || '';
    this.isPrimary = Boolean(data.isPrimary ?? true);
  }
}

export class CertificationModel {
  constructor(data = {}) {
    this.id = data.id || `cert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.companyId = data.companyId || '';
    this.name = data.name || '';
    this.certificateNumber = data.certificateNumber || '';
    this.issuingAuthority = data.issuingAuthority || '';
    this.issueDate = data.issueDate || '';
    this.expiryDate = data.expiryDate || '';
    this.imageUrl = data.imageUrl || '';
  }
}

export class CompanyModel {
  constructor(data = {}) {
    this.id = data.id || `comp-${Date.now()}`;
    this.ownerId = data.ownerId || '';
    this.name = data.name || '';
    this.slug = data.slug || slugify(data.name || 'company');
    this.shortProfile = data.shortProfile || '';
    this.description = data.description || '';
    this.yearEstablished = data.yearEstablished || '';
    this.businessType = data.businessType || 'Manufacturer';
    this.employeeCount = data.employeeCount || '';
    this.website = data.website || '';
    this.email = data.email || '';
    this.phone = data.phone || '';
    this.whatsapp = data.whatsapp || '';
    this.logoUrl = data.logoUrl || createLogoSvg(data.name || 'TN');
    this.coverUrl =
      data.coverUrl ||
      createBannerSvg(data.name || 'Company', data.businessType || 'Tamil Nadu', data.id || data.name);
    this.galleryImages = Array.isArray(data.galleryImages) ? data.galleryImages : [];
    this.officeImages = Array.isArray(data.officeImages) ? data.officeImages : [];
    this.categoryIds = Array.isArray(data.categoryIds) ? data.categoryIds : [];
    this.subcategoryIds = Array.isArray(data.subcategoryIds) ? data.subcategoryIds : [];
    this.timings =
      Array.isArray(data.timings) && data.timings.length === 7
        ? data.timings
        : DEFAULT_TIMINGS.map((t) => ({ ...t }));
    this.isVerified = Boolean(data.isVerified);
    this.isTrusted = Boolean(data.isTrusted);
    this.verifiedBy = data.verifiedBy || '';
    this.verifiedAt = data.verifiedAt || null;
    this.isFeatured = Boolean(data.isFeatured);
    this.isSessionEntry = Boolean(data.isSessionEntry);
    this.paymentPlan = data.paymentPlan || 'free';
    this.isPaid = Boolean(data.isPaid || (this.paymentPlan && this.paymentPlan !== 'free'));
    this.paidUntil = data.paidUntil || null;
    this.keywords = {
      primary: Array.isArray(data.keywords?.primary) ? data.keywords.primary : [],
      secondary: Array.isArray(data.keywords?.secondary) ? data.keywords.secondary : [],
      third: Array.isArray(data.keywords?.third) ? data.keywords.third : []
    };
    this.aiTrustScore = typeof data.aiTrustScore === 'number' ? data.aiTrustScore : null;
    this.isClaimed = Boolean(data.isClaimed ?? Boolean(data.ownerId));
    this.claimedAt = data.claimedAt || null;
    this.importBatchId = data.importBatchId || null;
    this.correctionsRequested = Boolean(data.correctionsRequested);
    this.correctionNotes = data.correctionNotes || '';
    this.status = data.status || LISTING_STATUSES.PENDING;
    this.rejectionReason = data.rejectionReason || '';
    this.rating = typeof data.rating === 'number' ? data.rating : null;
    this.reviewCount = typeof data.reviewCount === 'number' ? data.reviewCount : 0;
    this.profileViews = typeof data.profileViews === 'number' ? data.profileViews : 0;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();

    // Hydrated relations (populated by service layer)
    this.branches = Array.isArray(data.branches)
      ? data.branches.map((b) => new AddressModel(b))
      : [];
    this.contacts = Array.isArray(data.contacts)
      ? data.contacts.map((c) => new ContactPersonModel(c))
      : [];
    this.certifications = Array.isArray(data.certifications)
      ? data.certifications.map((cert) => new CertificationModel(cert))
      : [];
    this.categories = Array.isArray(data.categories) ? data.categories : [];
    this.products = Array.isArray(data.products) ? data.products : [];
  }

  get primaryBranch() {
    return this.branches.find((b) => b.isPrimary) || this.branches[0] || new AddressModel();
  }

  get primaryContact() {
    return this.contacts.find((c) => c.isPrimary) || this.contacts[0] || new ContactPersonModel();
  }

  get allKeywords() {
    return [
      ...(this.keywords?.primary || []),
      ...(this.keywords?.secondary || []),
      ...(this.keywords?.third || [])
    ];
  }

  get completionPercentage() {
    const checks = [
      Boolean(this.name),
      Boolean(this.shortProfile && this.description),
      Boolean(this.phone && this.email),
      Boolean(this.branches.length > 0 && this.primaryBranch.city),
      Boolean(this.contacts.length > 0 && this.primaryContact.name),
      Boolean(this.categoryIds.length > 0),
      Boolean(this.products.length > 0),
      Boolean(this.certifications.length > 0),
      Boolean(this.galleryImages.length > 0 || this.officeImages.length > 0),
      Boolean(this.timings.length === 7)
    ];
    const passed = checks.filter(Boolean).length;
    return Math.round((passed / checks.length) * 100);
  }
}
