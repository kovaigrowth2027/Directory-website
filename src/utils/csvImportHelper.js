import { PAYMENT_PLANS } from './constants';
import { isValidEmail } from './validationHelper';

export const STAGING_CSV_COLUMNS = [
  'name',
  'business_type',
  'category_name',
  'short_profile',
  'description',
  'year_established',
  'employee_count',
  'phone',
  'whatsapp',
  'email',
  'website',
  'contact_person_name',
  'contact_person_designation',
  'address_line',
  'area',
  'city',
  'district',
  'pincode',
  'certifications',
  'keywords_primary',
  'keywords_secondary',
  'keywords_third',
  'payment_plan'
];

const PLACEHOLDER_VALUES = new Set([
  'not provided',
  'n/a',
  'na',
  'none',
  'nil',
  'null',
  '-',
  '--',
  'unknown',
  'not available',
  'not applicable'
]);

const SUSPENDED_OR_PARKED_URLS = [
  'suspended.page',
  'suspendedpage.cgi',
  'wp-admin/install.php',
  'findingresult.com',
  'pilot.search.dell.com'
];

const NON_COIMBATORE_CITIES = new Set([
  'bengaluru',
  'bangalore',
  'chennai',
  'mumbai',
  'hyderabad',
  'raipur',
  'rajkot',
  'vijayapura',
  'tiruvalla',
  'thrissur',
  'bhavnagar',
  'madurai',
  'thiruvarur'
]);

export function isPlaceholderValue(value = '') {
  const clean = String(value || '').trim().toLowerCase();
  return !clean || PLACEHOLDER_VALUES.has(clean);
}

export function sanitizeImportCell(value = '') {
  const cleaned = String(value ?? '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\\r\\n|\\n|\\r/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return isPlaceholderValue(cleaned) ? '' : cleaned;
}

export function sanitizeImportWebsite(value = '') {
  const cleaned = sanitizeImportCell(value);
  if (!cleaned) return '';
  if (/^\d+$/.test(cleaned) || !cleaned.includes('.')) return '';
  const lower = cleaned.toLowerCase();
  if (SUSPENDED_OR_PARKED_URLS.some((pat) => lower.includes(pat))) return '';
  return /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
}

/**
 * RFC-4180 CSV parser supporting quoted fields, escaped quotes (""), BOM, and multiline cells.
 */
export function parseCsvText(csvText = '') {
  const text = String(csvText || '').replace(/^\uFEFF/, '');
  if (!text.trim()) {
    return { headers: [], rows: [] };
  }

  const parsedRows = [];
  let row = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(current.trim());
      current = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(current.trim());
      if (row.some((cell) => cell !== '')) {
        parsedRows.push(row);
      }
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }
  row.push(current.trim());
  if (row.some((cell) => cell !== '')) {
    parsedRows.push(row);
  }

  if (parsedRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = parsedRows[0].map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < parsedRows.length; i += 1) {
    const vals = parsedRows[i];
    const rowObj = { _rowNumber: i + 1 };
    headers.forEach((h, idx) => {
      if (!h) return;
      rowObj[h] = String(vals[idx] ?? '').replace(/^"|"$/g, '').trim();
    });
    rows.push(rowObj);
  }

  return { headers, rows };
}

export function buildStagingCsvTemplate() {
  const sampleRow = [
    '"Sri Murugan Precision Pumps"',
    '"Manufacturer"',
    '"Engineering & Machine Tools"',
    '"ISO certified centrifugal & submersible pump manufacturer"',
    '"Custom CNC machined pump impellers and industrial pumping systems across Tamil Nadu."',
    '"2012"',
    '"45"',
    '"9842211223"',
    '"9842211223"',
    '"sales@muruganpumps.example"',
    '"https://muruganpumps.example"',
    '"Karthik Subramanian"',
    '"Managing Director"',
    '"42 Avinashi Industrial Estate"',
    '"Peelamedu"',
    '"Coimbatore"',
    '"Coimbatore"',
    '"641004"',
    '"ISO 9001:2015 | ZED Bronze"',
    '"submersible pump,cnc impeller,industrial pump"',
    '"water pump manufacturer,borewell pump,pump casting"',
    '"coimbatore pump supplier,agricultural pump"',
    '"free"'
  ];
  return `${STAGING_CSV_COLUMNS.join(',')}\n${sampleRow.join(',')}`;
}

export function parseCertificationsField(rawValue = '') {
  return String(rawValue || '')
    .split(/[;|]+/)
    .map((entry) => sanitizeImportCell(entry))
    .filter(Boolean);
}

/**
 * Validates CSV headers and rows against staging_companies_csv rules.
 * Sanitizes "Not provided" sentinels, literal \n sequences, parked URLs, and numeric anomalies,
 * while strictly flagging shifted/location-less rows (e.g., "Unknown Business") and outstation cities.
 */
export function validateStagingCsv(parsed = { headers: [], rows: [] }, existingSignatures = new Set()) {
  const headers = Array.isArray(parsed.headers) ? parsed.headers : [];
  const rows = Array.isArray(parsed.rows) ? parsed.rows : [];

  const requiredColumns = ['name', 'city'];
  const missingHeaders = requiredColumns.filter((col) => !headers.includes(col));
  const missingTemplateHeaders = STAGING_CSV_COLUMNS.filter((col) => !headers.includes(col));
  const unknownHeaders = headers.filter((h) => h && !STAGING_CSV_COLUMNS.includes(h));

  const validRows = [];
  const invalidRows = [];
  const duplicateRows = [];
  const warningRows = [];
  const seenSignatures = new Set(existingSignatures);
  const currentYear = new Date().getFullYear() + 1;

  rows.forEach((raw, index) => {
    const rowNumber = raw._rowNumber || index + 2;
    const issues = [];
    const warnings = [];

    const rawName = sanitizeImportCell(raw.name || '');
    const name = rawName.replace(/^\.+/, '').trim();
    const city = sanitizeImportCell(raw.city || '');
    const district = sanitizeImportCell(raw.district || '');
    const rawDigits = String(sanitizeImportCell(raw.phone || '')).replace(/\D/g, '');
    const phoneDigits = rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;
    const rawEmail = sanitizeImportCell(raw.email || '');
    let email = rawEmail;
    const yearRaw = sanitizeImportCell(raw.year_established || '');
    const rawPincode = sanitizeImportCell(raw.pincode || '');
    let pincode = rawPincode;
    const rawWebsite = sanitizeImportCell(raw.website || '');
    const cleanWeb = sanitizeImportWebsite(raw.website || '');
    const rawDesig = sanitizeImportCell(raw.contact_person_designation || '');
    const cleanDesig = rawDesig && !/^\d+$/.test(rawDesig) ? rawDesig : '';
    let paymentPlan = sanitizeImportCell(raw.payment_plan || '').toLowerCase();

    if (!name || name.length < 2 || name.toLowerCase() === 'unknown business') {
      issues.push('Missing valid company "name" (blank or "Unknown Business").');
    }
    if (!city && !district) {
      issues.push('At least "city" or "district" must contain a real location.');
    }
    if (yearRaw) {
      const yr = Number(yearRaw);
      if (!Number.isInteger(yr) || yr < 1850 || yr > currentYear) {
        issues.push(`Invalid "year_established" (${yearRaw}).`);
      }
    }
    if (rawEmail && !isValidEmail(rawEmail)) {
      email = '';
      warnings.push(`Cleared invalid email "${rawEmail}".`);
    }
    if (rawPincode && !/^\d{6}$/.test(rawPincode)) {
      pincode = '';
      warnings.push(`Cleared invalid 6-digit pincode "${rawPincode}".`);
    }
    if (rawWebsite && !cleanWeb) {
      warnings.push(`Removed invalid or suspended URL "${rawWebsite}".`);
    }
    if (rawDesig && !cleanDesig) {
      warnings.push(`Cleared numeric designation "${rawDesig}".`);
    }
    if (rawDigits && rawDigits.length < 7) {
      warnings.push(`Short phone number "${raw.phone}".`);
    }
    if (city && NON_COIMBATORE_CITIES.has(city.toLowerCase())) {
      warnings.push(`Non-Coimbatore city "${city}" (review before publishing to Coimbatore directory).`);
    }
    if (paymentPlan && !PAYMENT_PLANS[paymentPlan]) {
      issues.push(
        `Invalid payment_plan "${paymentPlan}". Allowed: ${Object.keys(PAYMENT_PLANS).join(', ')}.`
      );
    }
    if (!paymentPlan) paymentPlan = 'free';

    if (issues.length > 0) {
      invalidRows.push({ rowNumber, name: name || rawName || '(Blank)', issues });
      return;
    }

    const signature = `${name.toLowerCase()}::${phoneDigits.length >= 7 ? phoneDigits : city.toLowerCase()}`;
    if (seenSignatures.has(signature)) {
      duplicateRows.push({
        rowNumber,
        name,
        reason: 'Duplicate company name + phone/city within import batch or existing listings.'
      });
      return;
    }
    seenSignatures.add(signature);

    if (warnings.length > 0) {
      warningRows.push({ rowNumber, name, warnings });
    }

    const normalized = {};
    STAGING_CSV_COLUMNS.forEach((col) => {
      normalized[col] = sanitizeImportCell(raw[col] ?? '');
    });
    normalized.name = name;
    normalized.city = city || district;
    normalized.district = district || city;
    normalized.email = email;
    normalized.website = cleanWeb;
    normalized.pincode = pincode;
    normalized.contact_person_designation = cleanDesig;
    normalized.certifications = parseCertificationsField(normalized.certifications).join(' | ');
    normalized.payment_plan = paymentPlan;
    if (!normalized.business_type) normalized.business_type = 'Manufacturer';

    validRows.push(normalized);
  });

  return {
    headers,
    totalRows: rows.length,
    validRows,
    invalidRows,
    duplicateRows,
    warningRows,
    missingHeaders,
    missingTemplateHeaders,
    unknownHeaders,
    isHeaderValid: missingHeaders.length === 0
  };
}
