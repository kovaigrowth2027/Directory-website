export const ONBOARDING_Q1_OPTIONS = [
  {
    id: 'customer',
    segment: 'customer',
    title: "I'm looking for businesses & services",
    description: 'Find shops, companies and professionals.'
  },
  {
    id: 'business_owner',
    segment: 'business',
    title: "I'm a business owner",
    description: 'List and promote my business.'
  },
  {
    id: 'professional',
    segment: 'professional',
    title: "I'm a working professional",
    description: 'Showcase my professional services.'
  },
  {
    id: 'promotions',
    segment: 'customer',
    title: 'I want to explore local promotions',
    description: 'Discover offers and nearby deals.'
  }
];

export const PATH_A_INTEREST_OPTIONS = [
  'Shopping & Retail',
  'Restaurants & Food',
  'Hospitals & Healthcare',
  'Education & Training',
  'Home Services',
  'Automobile Services',
  'Real Estate',
  'Travel & Tourism',
  'Industrial & Manufacturing',
  'Professional Services',
  'Everything'
];

export const PATH_A_DISCOVERY_OPTIONS = [
  'Near my current location',
  'Within my PIN code',
  'Anywhere in Coimbatore',
  'Across Tamil Nadu',
  'Across India'
];

export const PATH_A_PRIORITY_OPTIONS = [
  'Nearby location',
  'Affordable pricing',
  'Customer reviews & ratings',
  'Trusted businesses',
  'Quick contact and response',
  'Variety of options'
];

export const PATH_A_ACTION_OPTIONS = [
  'Call businesses directly',
  'Connect through WhatsApp',
  'Send enquiries',
  'Discover offers and promotions',
  'Explore different businesses'
];

export const PATH_B_BUSINESS_TYPES = [
  'Retail Shop',
  'Wholesale Business',
  'Manufacturing Company',
  'Service Provider',
  'Distributor / Dealer',
  'Online Business',
  'Startup',
  'Other'
];

export const PATH_B_INDUSTRIES = [
  'Food & Restaurants',
  'Healthcare',
  'Education',
  'Construction & Real Estate',
  'Automobile',
  'Textile & Garments',
  'Electrical & Electronics',
  'Industrial & Engineering',
  'IT & Software',
  'Beauty & Lifestyle',
  'Other'
];

export const PATH_B_GOALS = [
  'Get more customers',
  'Increase business visibility',
  'Promote products and services',
  'Receive customer enquiries',
  'Reach nearby customers',
  'Build brand awareness'
];

export const PATH_B_PROMOTION_REACH = [
  'Reach customers within 1–3 km',
  'Reach customers within my PIN code',
  'Reach customers across my city',
  'Reach customers across Tamil Nadu',
  'Reach customers across India'
];

export const PATH_C_PROFESSIONS = [
  'Doctor',
  'Lawyer',
  'Architect',
  'Chartered Accountant',
  'Engineer',
  'Consultant',
  'Freelancer',
  'Trainer / Educator',
  'Other'
];

export const PATH_C_SERVICE_SUGGESTIONS = {
  Doctor: ['General Consultation', 'Diagnostic Advisory', 'Specialist Care', 'Health Checkups', 'Teleconsultation'],
  Lawyer: ['Legal Consultation', 'Property & Documentation', 'Corporate Compliance', 'Civil & Contract Advisory'],
  Architect: ['Residential & Commercial Planning', 'Interior Design', '3D Elevation & CAD', 'Municipal Approvals'],
  'Chartered Accountant': ['GST Return & Filing', 'Income Tax Audit', 'Company Registration', 'Bookkeeping & Advisory'],
  Engineer: ['Industrial Engineering', 'CNC / Product Design', 'Electrical & MEP Inspection', 'Quality Assurance'],
  Consultant: ['Business Growth Strategy', 'Operations Consulting', 'HR & Recruitment', 'Financial Advisory'],
  Freelancer: ['Web & App Development', 'Graphic & UI Design', 'Digital Marketing', 'Content & Branding'],
  'Trainer / Educator': ['Skill & Vocational Training', 'Corporate Workshops', 'Exam Coaching', 'Technical Courses'],
  Other: ['On-Site Service', 'Online Consultation', 'Project Contracting', 'Custom Advisory']
};

export const PATH_C_SERVICE_REACH = [
  'Near my location',
  'Within my PIN code',
  'Across Coimbatore',
  'Across Tamil Nadu',
  'Online / Across India'
];

export const PATH_C_GOALS = [
  'Get more clients',
  'Showcase my professional profile',
  'Receive enquiries',
  'Build professional connections',
  'Promote my services'
];

export const ONBOARDING_HEARD_FROM_OPTIONS = [
  'Friends & Family',
  'WhatsApp',
  'Instagram',
  'Facebook',
  'Google Search',
  'Google Play Store',
  'Business Referral',
  'Newspaper / Magazine',
  'Other'
];

export function resolveAccountSegment(userIntent) {
  if (userIntent === 'business_owner') return 'business';
  if (userIntent === 'professional') return 'professional';
  return 'customer';
}
