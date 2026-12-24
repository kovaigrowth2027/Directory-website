export function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());
}

export function isValidPhone(phone) {
  if (!phone) return false;
  const digits = String(phone).replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

export function normalizeIndianPhoneE164(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  } else if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return '';
  }
  return `+91${digits}`;
}

export function isValidIndianMobile(phone) {
  return Boolean(normalizeIndianPhoneE164(phone));
}

export function formatWhatsAppDigits(rawPhone) {
  const clean = String(rawPhone || '').trim();
  if (!clean) return '';
  const e164 = normalizeIndianPhoneE164(clean);
  if (e164) return e164.replace(/\D/g, '');
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 10 ? digits : '';
}

export function isValidPincode(pincode) {
  if (!pincode) return false;
  return /^[6]\d{5}$/.test(String(pincode).trim());
}

export function isValidUrl(url) {
  if (!url) return true; // optional unless required
  try {
    const parsed = new URL(url.startsWith('http') ? url : `https://${url}`);
    return Boolean(parsed.hostname.includes('.'));
  } catch {
    return false;
  }
}

export function validateEnquiryForm(values) {
  const errors = {};
  if (!values.customerName?.trim()) errors.customerName = 'Please enter your name.';
  if (!isValidPhone(values.phone)) errors.phone = 'Enter a valid 10-digit mobile number.';
  if (!isValidEmail(values.email)) errors.email = 'Enter a valid email address.';
  if (!values.subject?.trim()) errors.subject = 'Please provide an enquiry subject.';
  if (!values.message?.trim() || values.message.trim().length < 10) {
    errors.message = 'Please enter at least 10 characters describing your requirement.';
  }
  return errors;
}

export function validateDataEntryStep() {
  // All data entry fields are optional so users can save/preview partial or complete business entries freely
  return {};
}

export function validateWizardStep(step, data) {
  const errors = {};
  switch (step) {
    case 1:
      if (!data.account.fullName?.trim()) errors.fullName = 'Full name is required.';
      if (!isValidEmail(data.account.email)) errors.email = 'Valid email is required.';
      if (!isValidPhone(data.account.mobile)) errors.mobile = 'Valid 10-digit mobile number is required.';
      if (!data.account.password || data.account.password.length < 6) {
        errors.password = 'Password must be at least 6 characters.';
      }
      if (data.account.password !== data.account.confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }
      break;
    case 2:
      if (!data.company.name?.trim()) errors.companyName = 'Company name is required.';
      if (!data.company.shortProfile?.trim()) errors.shortProfile = 'Short company profile is required.';
      if (!data.company.description?.trim()) errors.description = 'Business description is required.';
      if (!data.company.yearEstablished || Number(data.company.yearEstablished) < 1900 || Number(data.company.yearEstablished) > 2026) {
        errors.yearEstablished = 'Enter a valid establishment year (1900–2026).';
      }
      if (!data.company.businessType) errors.businessType = 'Select a business type.';
      if (!isValidEmail(data.company.email)) errors.companyEmail = 'Valid company email is required.';
      if (!isValidPhone(data.company.phone)) errors.companyPhone = 'Valid company phone is required.';
      if (data.company.website && !isValidUrl(data.company.website)) {
        errors.website = 'Enter a valid website URL.';
      }
      break;
    case 3:
      if (!data.address.addressLine?.trim()) errors.addressLine = 'Address line is required.';
      if (!data.address.area?.trim()) errors.area = 'Area / locality is required.';
      if (!data.address.city?.trim()) errors.city = 'City is required.';
      if (!data.address.district?.trim()) errors.district = 'District is required.';
      if (!isValidPincode(data.address.pincode)) errors.pincode = 'Enter a valid 6-digit Tamil Nadu pincode (starts with 6).';
      break;
    case 4:
      if (!data.contactPerson.name?.trim()) errors.contactName = 'Contact person name is required.';
      if (!data.contactPerson.designation?.trim()) errors.designation = 'Designation is required.';
      if (!isValidPhone(data.contactPerson.phone)) errors.contactPhone = 'Valid contact number is required.';
      if (!isValidEmail(data.contactPerson.email)) errors.contactEmail = 'Valid contact email is required.';
      break;
    case 5:
      if (!data.categories || data.categories.length === 0) {
        errors.categories = 'Select at least one business category.';
      }
      break;
    case 6:
      if (!data.products || data.products.length === 0) {
        errors.products = 'Add at least one product or service.';
      } else {
        const invalidProd = data.products.some((p) => !p.name?.trim() || !p.description?.trim());
        if (invalidProd) errors.products = 'Each product/service must have a name and description.';
      }
      break;
    case 10:
      if (!data.acceptedTerms) {
        errors.acceptedTerms = 'You must accept the terms and conditions to submit.';
      }
      break;
    default:
      break;
  }
  return errors;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp'
]);

/**
 * Validates client-selected image uploads before base64 encoding or Storage upload.
 */
export function validateImageUpload(file, maxBytes = 2 * 1024 * 1024) {
  if (!file) {
    return { valid: false, error: 'No image file selected.' };
  }
  const mime = String(file.type || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      error: 'Only PNG, JPG/JPEG, or WebP images are allowed.'
    };
  }
  if (typeof file.size === 'number' && file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
    return {
      valid: false,
      error: `Image must be ${maxMb} MB or smaller.`
    };
  }
  return { valid: true, error: '' };
}
