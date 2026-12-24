export const APP_NAME = 'KovaiGrowth';
export const APP_TAGLINE = 'Coimbatore Business Directory';

export const TN_CITIES = [
  { name: 'Peelamedu', district: 'Coimbatore', code: 'PLD', hub: 'IT Parks, Colleges & Hospitals' },
  { name: 'Kurichi SIDCO', district: 'Coimbatore', code: 'KRC', hub: 'CNC, Pumps & Textile Machineries' },
  { name: 'Gandhipuram', district: 'Coimbatore', code: 'GDP', hub: 'Commerce, Banks & Printing' },
  { name: 'RS Puram', district: 'Coimbatore', code: 'RSP', hub: 'Retail, Cloth Stores & Clinics' },
  { name: 'Saravanampatti', district: 'Coimbatore', code: 'SVP', hub: 'Office Automation & Coaching' },
  { name: 'Singanallur', district: 'Coimbatore', code: 'SGN', hub: 'Spinning Mills & Yarn' },
  { name: 'Avinashi Road', district: 'Coimbatore', code: 'AVR', hub: 'Automobiles, Lodging & Events' },
  { name: 'Sulur', district: 'Coimbatore', code: 'SLR', hub: 'Garments, Weaving & Transport' },
  { name: 'Kalapatti', district: 'Coimbatore', code: 'KLP', hub: 'Industrial Engineering & Motors' },
  { name: 'Thudiyalur', district: 'Coimbatore', code: 'TDL', hub: 'Surgical & Healthcare' },
  { name: 'Pollachi', district: 'Coimbatore', code: 'PLC', hub: 'Edibles, Coconut & Transport' },
  { name: 'Mettupalayam', district: 'Coimbatore', code: 'MTP', hub: 'Textiles & Building Materials' }
];

export const COIMBATORE_AREAS = TN_CITIES;

export const BUSINESS_TYPES = [
  'Business',
  'Business / Supplier',
  'Manufacturer',
  'Retailer',
  'Wholesaler / Distributor',
  'Service Provider',
  'Company',
  'Supplier / Wholesaler',
  'Exporter / Importer',
  'Distributor / Dealer',
  'Professional Consultant'
];

export const LISTING_STATUSES = {
  APPROVED: 'approved',
  PENDING: 'pending',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended'
};

export const ENQUIRY_STATUSES = {
  NEW: 'new',
  CONTACTED: 'contacted',
  IN_PROGRESS: 'in_progress',
  CLOSED: 'closed'
};

export const USER_ROLES = {
  CUSTOMER: 'customer',
  OWNER: 'owner',
  STAFF: 'staff',
  ADMIN: 'admin'
};

export const KEYWORD_LIMITS = {
  primary: 3,
  secondary: 5,
  third: 10
};

export const PAYMENT_PLANS = {
  free: { id: 'free', label: 'Free Listing', weight: 0, badge: 'Free' },
  silver: { id: 'silver', label: 'Silver Paid', weight: 1, badge: 'Silver' },
  gold: { id: 'gold', label: 'Gold Paid', weight: 2, badge: 'Gold' },
  platinum: { id: 'platinum', label: 'Platinum Paid', weight: 3, badge: 'Platinum' }
};

export const DAYS_OF_WEEK = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday'
];

export const POPULAR_SEARCHES = [
  'Textile & Garments',
  'Engineering & Industrial',
  'Jewellery',
  'Building Materials',
  'Electrical & Electronics',
  'Healthcare & Medical'
];

export const DEFAULT_TIMINGS = [
  { day: 'Monday', openTime: '09:00', closeTime: '18:30', isClosed: false },
  { day: 'Tuesday', openTime: '09:00', closeTime: '18:30', isClosed: false },
  { day: 'Wednesday', openTime: '09:00', closeTime: '18:30', isClosed: false },
  { day: 'Thursday', openTime: '09:00', closeTime: '18:30', isClosed: false },
  { day: 'Friday', openTime: '09:00', closeTime: '18:30', isClosed: false },
  { day: 'Saturday', openTime: '09:00', closeTime: '14:00', isClosed: false },
  { day: 'Sunday', openTime: '00:00', closeTime: '00:00', isClosed: true }
];

export const REFERRAL_SOURCE_OPTIONS = [
  'Friends & Family',
  'WhatsApp',
  'Instagram',
  'Facebook',
  'Google Search',
  'Google Play Store',
  'Business Referral',
  'Newspaper / Magazine',
  'Field Staff Visit',
  'Telecaller / Phone Call',
  'Other'
];
