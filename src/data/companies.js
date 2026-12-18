import { DEFAULT_TIMINGS, LISTING_STATUSES } from '../utils/constants';
import { createBannerSvg, createCertificateSvg, createLogoSvg } from '../utils/imageHelper';
import industryTextilesImg from '../assets/images/industry-textiles.jpg';
import industryManufacturingImg from '../assets/images/industry-manufacturing.jpg';

/**
 * Normalized relational mock records structured for future Supabase table mapping:
 * - companiesData -> companies table
 * - companyBranchesData -> company_branches table
 * - companyContactsData -> company_contacts table
 * - companyCertificationsData -> company_certifications table
 * - keywordPlacementsData -> paid_keyword_placements table
 */

export const companiesData = [
  {
    id: '20000000-0000-4000-8000-000000000001',
    ownerId: '40000000-0000-4000-8000-000000000002',
    name: 'Kovai Precision Engineering Works',
    slug: 'kovai-precision-engineering-works',
    shortProfile: 'ISO 9001 certified 5-axis CNC machining and industrial pump shaft manufacturer in Coimbatore.',
    description:
      'Established in 2004 in SIDCO Industrial Estate, Coimbatore, Kovai Precision Engineering Works supplies high-tolerance machined components, cast iron pump casings, and aerospace sub-assemblies across India and Southeast Asia. Our 28,000 sq.ft facility operates 24 CNC turning and VMC machining centers with coordinate measuring machine (CMM) inspection.',
    yearEstablished: 2004,
    businessType: 'Manufacturer',
    employeeCount: '85–120 Employees',
    website: 'https://kovaiprecision.example.in',
    email: 'sales@kovaiprecision.example.in',
    phone: '+91 422 267 4410',
    whatsapp: '+91 98422 67410',
    logoUrl: createLogoSvg('Kovai Precision'),
    coverUrl: industryManufacturingImg,
    officeImages: [
      createBannerSvg('Shop Floor — 5-Axis VMC Bay', 'SIDCO Industrial Estate, Kurichi', 'kovai-floor'),
      createBannerSvg('CMM Metrology Lab', 'Zero-Defect Quality Control', 'kovai-lab')
    ],
    galleryImages: [
      createBannerSvg('Precision Impeller Shafts', 'SS 316 & Alloy Steel Grades', 'kovai-gal-1'),
      createBannerSvg('Export Dispatch Wing', 'Daily Dispatches Across South India', 'kovai-gal-2')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000001',
      '10000000-0000-4000-8000-000000000035'
    ],
    subcategoryIds: [
      '10000000-0000-4000-8000-000000000102'
    ],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Lakshmi Narayanan (Admin)',
    verifiedAt: '2026-01-15T10:20:00.000Z',
    isFeatured: true,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.8,
    reviewCount: 64,
    profileViews: 1840,
    paymentPlan: 'platinum',
    isPaid: true,
    paidUntil: '2027-06-30',
    keywords: {
      primary: ['CNC Machining', 'Textile Machineries', 'Pump Impellers'],
      secondary: ['VMC Job Work', 'SS 316 Shafts', 'Spinning Spares', 'Kurichi SIDCO'],
      third: ['Centrifugal Pump Housing', 'CMM Inspection', 'Precision Engineering Coimbatore']
    },
    createdAt: '2026-01-12T09:30:00.000Z',
    updatedAt: '2026-11-20T14:15:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Coromandel PackTech Pvt Ltd',
    slug: 'coromandel-packtech-pvt-ltd',
    shortProfile: 'Heavy-duty 5-ply & 7-ply corrugated boxes, die-cut cartons, and BOPP export packaging in Coimbatore.',
    description:
      'Coromandel PackTech Pvt Ltd operates an automated corrugation plant in Neelambur, Coimbatore, producing 1,400 tonnes of custom corrugated packaging per month for machinery, textiles, electronics, and pharmaceutical exporters across Coimbatore.',
    yearEstablished: 2011,
    businessType: 'Manufacturer',
    employeeCount: '110 Employees',
    website: 'https://coromandelpacktech.example.in',
    email: 'enquiry@coromandelpack.example.in',
    phone: '+91 44 2716 3320',
    whatsapp: '+91 98401 33201',
    logoUrl: createLogoSvg('Coromandel Pack'),
    coverUrl: industryManufacturingImg,
    officeImages: [
      createBannerSvg('Automated Corrugation Line', 'Sriperumbudur Industrial Corridor', 'coro-line')
    ],
    galleryImages: [
      createBannerSvg('7-Ply Export Cartons', 'ECT & Bursting Strength Tested', 'coro-box')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000005',
      '10000000-0000-4000-8000-000000000015'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Coimbatore Field Verification Team',
    verifiedAt: '2026-02-09T14:40:00.000Z',
    isFeatured: true,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.7,
    reviewCount: 48,
    profileViews: 1520,
    paymentPlan: 'gold',
    isPaid: true,
    paidUntil: '2027-05-31',
    keywords: {
      primary: ['Corrugated Boxes', 'Garment Packaging', 'Export Cartons'],
      secondary: ['7-Ply Boxes', 'Die-Cut Cartons', 'BOPP Packaging', 'Flexo Printing'],
      third: ['Neelambur Packaging', 'FMCG Cartons', 'Apparel Boxes Coimbatore']
    },
    createdAt: '2026-02-05T11:00:00.000Z',
    updatedAt: '2026-11-28T10:00:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    ownerId: '40000000-0000-4000-8000-000000000005',
    name: 'Noyyal Knitwear & Apparel Exports',
    slug: 'noyyal-knitwear-apparel-exports',
    shortProfile: 'GOTS-certified organic cotton knitwear, custom OEM apparel, and bulk corporate tees in Coimbatore–Sulur.',
    description:
      'Located in Sulur Apparel Corridor, Coimbatore, Noyyal Knitwear & Apparel Exports handles end-to-end knitting, compact dyeing, rotary printing, and garment stitching for domestic and export retail brands.',
    yearEstablished: 2008,
    businessType: 'Exporter / Importer',
    employeeCount: '220 Employees',
    website: 'https://noyyalknitwear.example.in',
    email: 'exports@noyyalknit.example.in',
    phone: '+91 421 247 8912',
    whatsapp: '+91 98940 78912',
    logoUrl: createLogoSvg('Noyyal Knit'),
    coverUrl: industryTextilesImg,
    officeImages: [
      createBannerSvg('Apparel Sampling & CAD Studio', 'Tiruppur Apparel Park', 'noyyal-cad')
    ],
    galleryImages: [
      createBannerSvg('Combed Cotton Knit Fabrics', 'OEKO-TEX Standard 100', 'noyyal-fab')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000003',
      '10000000-0000-4000-8000-000000000037'
    ],
    subcategoryIds: ['10000000-0000-4000-8000-000000000301'],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Lakshmi Narayanan (Admin)',
    verifiedAt: '2026-01-23T11:15:00.000Z',
    isFeatured: true,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.9,
    reviewCount: 82,
    profileViews: 2150,
    paymentPlan: 'platinum',
    isPaid: true,
    paidUntil: '2027-07-31',
    keywords: {
      primary: ['Garments Mfrs', 'Knitwear Exports', 'Textiles Coimbatore'],
      secondary: ['Organic Cotton T-Shirts', 'Private Label Apparel', 'Compact Dyeing', 'Sulur Garments'],
      third: ['GOTS Certified Apparel', 'Polo Shirts Bulk', 'Corporate Tees Coimbatore']
    },
    createdAt: '2026-01-20T08:45:00.000Z',
    updatedAt: '2026-12-01T16:10:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    ownerId: '40000000-0000-4000-8000-000000000002',
    name: 'Cauvery Polymers & Plastic Mouldings',
    slug: 'cauvery-polymers-plastic-mouldings',
    shortProfile: 'Injection-moulded HDPE crates, automotive polymer trims, and food-grade containers in Coimbatore.',
    description:
      'Cauvery Polymers operates 14 microprocessor-controlled injection moulding machines ranging from 80T to 650T clamping force in Singanallur, Coimbatore, serving dairy, textile bobbin, and appliance manufacturers.',
    yearEstablished: 2014,
    businessType: 'Manufacturer',
    employeeCount: '65 Employees',
    website: 'https://cauverypolymers.example.in',
    email: 'info@cauverypolymers.example.in',
    phone: '+91 4294 234 550',
    whatsapp: '+91 94430 34550',
    logoUrl: createLogoSvg('Cauvery Polymers'),
    coverUrl: createBannerSvg('Cauvery Polymers', 'Injection Moulded Plastics • Erode', 'cauvery-04'),
    officeImages: [
      createBannerSvg('Injection Moulding Bay', 'SIPCOT Perundurai, Erode', 'cauvery-bay')
    ],
    galleryImages: [
      createBannerSvg('Food-Grade HDPE Containers', 'Virgin Polymer Compliance', 'cauvery-hdpe')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000015',
      '10000000-0000-4000-8000-000000000005'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: false,
    verifiedBy: 'Coimbatore Field Verification Team',
    verifiedAt: '2026-03-18T09:30:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.5,
    reviewCount: 29,
    profileViews: 890,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Plastic Moulding', 'HDPE Crates', 'Garment Bobbins'],
      secondary: ['Injection Moulding', 'Food Grade Containers', 'Singanallur'],
      third: ['Textile Plastic Trays', 'Industrial Crates Coimbatore']
    },
    createdAt: '2026-03-14T10:20:00.000Z',
    updatedAt: '2026-11-15T11:30:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Madras Cloud & ERP Systems',
    slug: 'madras-cloud-erp-systems',
    shortProfile: 'Manufacturing ERP software, GST billing automation, and office IT systems in Saravanampatti, Coimbatore.',
    description:
      'Headquartered in Saravanampatti IT Park, Coimbatore, Madras Cloud & ERP Systems builds tailored production planning, inventory, and dealer-portal software for Coimbatore foundries and textile mills.',
    yearEstablished: 2016,
    businessType: 'Service Provider',
    employeeCount: '95 Employees',
    website: 'https://madrascloud.example.in',
    email: 'hello@madrascloud.example.in',
    phone: '+91 44 4812 9040',
    whatsapp: '+91 98409 81290',
    logoUrl: createLogoSvg('Madras Cloud'),
    coverUrl: createBannerSvg('Madras Cloud & ERP Systems', 'Enterprise Software • Chennai', 'madras-05'),
    officeImages: [
      createBannerSvg('Engineering Workspace', 'Taramani IT Corridor, Chennai', 'madras-off')
    ],
    galleryImages: [
      createBannerSvg('Plant Production Dashboard UI', 'Real-Time Shop Floor Analytics', 'madras-ui')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000033',
      '10000000-0000-4000-8000-000000000015'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS.map((t) =>
      t.day === 'Saturday' ? { ...t, isClosed: true } : t
    ),
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Lakshmi Narayanan (Admin)',
    verifiedAt: '2026-04-06T16:05:00.000Z',
    isFeatured: true,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.8,
    reviewCount: 41,
    profileViews: 1340,
    paymentPlan: 'gold',
    isPaid: true,
    paidUntil: '2027-04-30',
    keywords: {
      primary: ['Office Automation', 'Manufacturing ERP', 'IT Services Coimbatore'],
      secondary: ['GST Billing Software', 'Textile ERP', 'Cloud Systems', 'Saravanampatti'],
      third: ['Dealer Portal Software', 'BOM Tracking', 'Foundry ERP Coimbatore']
    },
    createdAt: '2026-04-02T09:15:00.000Z',
    updatedAt: '2026-12-03T12:00:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000006',
    ownerId: '40000000-0000-4000-8000-000000000005',
    name: 'Salem Switchgear & Power Controls',
    slug: 'salem-switchgear-power-controls',
    shortProfile: 'CPRI-tested PCC, MCC, APFC electrical panels, and industrial busducts in Kalapatti, Coimbatore.',
    description:
      'Salem Switchgear & Power Controls engineers custom LT/HT power distribution boards, PLC automation cabinets, and capacitor banks for textile mills and engineering plants across Coimbatore.',
    yearEstablished: 2006,
    businessType: 'Manufacturer',
    employeeCount: '52 Employees',
    website: 'https://salemswitchgear.example.in',
    email: 'projects@salemswitchgear.example.in',
    phone: '+91 427 244 7120',
    whatsapp: '+91 94432 47120',
    logoUrl: createLogoSvg('Salem Switchgear'),
    coverUrl: createBannerSvg('Salem Switchgear Controls', 'CPRI Tested Panels • Salem', 'salem-06'),
    officeImages: [
      createBannerSvg('Panel Assembly & Wiring Bay', 'Five Roads Industrial Area, Salem', 'salem-bay')
    ],
    galleryImages: [
      createBannerSvg('4000A PCC Panel Assembly', 'IP54 Powder-Coated Enclosures', 'salem-pcc')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000035',
      '10000000-0000-4000-8000-000000000015'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: false,
    verifiedBy: 'R. Karthikeyan (Quality Auditor)',
    verifiedAt: '2026-04-22T12:00:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.6,
    reviewCount: 33,
    profileViews: 780,
    paymentPlan: 'silver',
    isPaid: true,
    paidUntil: '2027-03-31',
    keywords: {
      primary: ['Electrical Panels', 'APFC Panels', 'Industrial Switchgear'],
      secondary: ['PCC MCC Boards', 'PLC Automation', 'Kalapatti'],
      third: ['Textile Mill Power Control', 'CPRI Tested Panels']
    },
    createdAt: '2026-04-18T11:10:00.000Z',
    updatedAt: '2026-11-18T09:40:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000007',
    ownerId: '40000000-0000-4000-8000-000000000002',
    name: 'Hosur EV Dynamics & Auto Components',
    slug: 'hosur-ev-dynamics-auto-components',
    shortProfile: 'Tier-1 aluminum die-cast housings, EV battery enclosures, and precision fasteners in Avinashi Road, Coimbatore.',
    description:
      'Situated near Neelambur–Avinashi Road, Coimbatore, Hosur EV Dynamics manufactures high-pressure aluminum die castings, CNC motor housings, and thermal plates for EV OEMs.',
    yearEstablished: 2018,
    businessType: 'Manufacturer',
    employeeCount: '140 Employees',
    website: 'https://hosurevdynamics.example.in',
    email: 'rfq@hosurev.example.in',
    phone: '+91 4344 278 900',
    whatsapp: '+91 97890 78900',
    logoUrl: createLogoSvg('Hosur EV'),
    coverUrl: createBannerSvg('Hosur EV Dynamics', 'Die-Cast EV Enclosures • Hosur', 'hosur-07'),
    officeImages: [
      createBannerSvg('HPDC Foundry Line', 'SIPCOT Phase II, Hosur', 'hosur-hpdc')
    ],
    galleryImages: [
      createBannerSvg('Aluminum Battery Casing', 'IATF 16949 Certified Line', 'hosur-bat')
    ],
    categoryIds: ['10000000-0000-4000-8000-000000000009'],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Lakshmi Narayanan (Admin)',
    verifiedAt: '2026-05-12T10:45:00.000Z',
    isFeatured: true,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.9,
    reviewCount: 51,
    profileViews: 1690,
    paymentPlan: 'platinum',
    isPaid: true,
    paidUntil: '2027-08-31',
    keywords: {
      primary: ['Automobiles', 'EV Components', 'Die-Cast Housings'],
      secondary: ['CNC Turning', 'Battery Enclosures', 'Avinashi Road'],
      third: ['Aluminum Die Casting', 'Precision Auto Fasteners', 'OEM Auto Parts']
    },
    createdAt: '2026-05-09T13:20:00.000Z',
    updatedAt: '2026-12-08T15:30:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000008',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Vaigai Agro Foods & Spice Mills',
    slug: 'vaigai-agro-foods-spice-mills',
    shortProfile: 'FSSAI certified bulk chilli, turmeric, and cold-pressed coconut/sesame oil processor in Pollachi, Coimbatore.',
    description:
      'Vaigai Agro Foods operates cryogenic spice grinding and cold-pressed edible oil lines in Pollachi, Coimbatore District, supplying wholesale spices and oils across Coimbatore.',
    yearEstablished: 2001,
    businessType: 'Manufacturer',
    employeeCount: '74 Employees',
    website: 'https://vaigaiagro.example.in',
    email: 'trade@vaigaiagro.example.in',
    phone: '+91 452 248 6190',
    whatsapp: '+91 98421 48619',
    logoUrl: createLogoSvg('Vaigai Agro'),
    coverUrl: createBannerSvg('Vaigai Agro Foods', 'Cryogenic Spice Mills • Madurai', 'vaigai-08'),
    officeImages: [
      createBannerSvg('Sortex Cleaning Facility', 'Kappalur SIDCO, Madurai', 'vaigai-fac')
    ],
    galleryImages: [
      createBannerSvg('Bulk Export Spice Packs', '25kg & 50kg Moisture-Barrier Bags', 'vaigai-spices')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000014',
      '10000000-0000-4000-8000-000000000013'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Coimbatore Field Verification Team',
    verifiedAt: '2026-06-15T15:10:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.7,
    reviewCount: 38,
    profileViews: 1020,
    paymentPlan: 'silver',
    isPaid: true,
    paidUntil: '2027-04-15',
    keywords: {
      primary: ['Edibles', 'Eatables', 'Cold Pressed Oil'],
      secondary: ['Wholesale Spices', 'Turmeric Powder', 'Pollachi'],
      third: ['Sesame Oil', 'FSSAI Spice Mill', 'Bulk Food Commodities']
    },
    createdAt: '2026-06-11T07:50:00.000Z',
    updatedAt: '2026-11-29T12:15:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000009',
    ownerId: '40000000-0000-4000-8000-000000000005',
    name: 'Rockfort Heavy Fabricators & Boilers',
    slug: 'rockfort-heavy-fabricators-boilers',
    shortProfile: 'IBR-approved steam boilers, pressure vessels, and structural fabrication in Mettupalayam Road, Coimbatore.',
    description:
      'Serving Coimbatore industries since 1998, Rockfort Heavy Fabricators executes custom pressure vessels, heat exchangers, and PEB steel structures from Thudiyalur–Mettupalayam Road.',
    yearEstablished: 1998,
    businessType: 'Manufacturer',
    employeeCount: '130 Employees',
    website: 'https://rockfortfab.example.in',
    email: 'tenders@rockfortfab.example.in',
    phone: '+91 431 255 3011',
    whatsapp: '+91 94431 55301',
    logoUrl: createLogoSvg('Rockfort Fab'),
    coverUrl: createBannerSvg('Rockfort Heavy Fabricators', 'IBR Vessels & Boilers • Trichy', 'rockfort-09'),
    officeImages: [
      createBannerSvg('Heavy Welding Bay', 'Thuvakudi Industrial Estate, Trichy', 'rockfort-bay')
    ],
    galleryImages: [
      createBannerSvg('Custom Pressure Vessels', 'NDT & Radiography Inspected', 'rockfort-vessel')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000020',
      '10000000-0000-4000-8000-000000000007'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: false,
    verifiedBy: 'R. Karthikeyan (Quality Auditor)',
    verifiedAt: '2026-07-08T11:30:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.6,
    reviewCount: 22,
    profileViews: 710,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Constructions', 'Steam Boilers', 'Heavy Fabrication'],
      secondary: ['Pressure Vessels', 'PEB Steel', 'Mettupalayam'],
      third: ['IBR Boiler Fabricator', 'Textile Dyeing Boilers']
    },
    createdAt: '2026-07-04T10:00:00.000Z',
    updatedAt: '2026-11-25T17:45:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000010',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Pearl City Cold Chain & Logistics',
    slug: 'pearl-city-cold-chain-logistics',
    shortProfile: 'Temperature-controlled transport, parcel logistics, and cold storage hub in Avinashi Road, Coimbatore.',
    description:
      'Pearl City Cold Chain & Logistics operates 42 GPS-tracked reefer containers and a cold storage hub on Avinashi Road, Coimbatore, serving industrial freight corridors.',
    yearEstablished: 2015,
    businessType: 'Service Provider',
    employeeCount: '90 Employees',
    website: 'https://pearlcitylogistics.example.in',
    email: 'dispatch@pearlcitylog.example.in',
    phone: '+91 462 232 1190',
    whatsapp: '+91 98426 32119',
    logoUrl: createLogoSvg('Pearl Logistics'),
    coverUrl: createBannerSvg('Pearl City Logistics', 'Cold Chain & Freight • Tirunelveli', 'pearl-10'),
    officeImages: [
      createBannerSvg('Cold Storage Dockyard', 'Gangaikondan SIPCOT, Tirunelveli', 'pearl-dock')
    ],
    galleryImages: [
      createBannerSvg('GPS Reefer Container Fleet', '-20°C to +15°C Multi-Zone', 'pearl-fleet')
    ],
    categoryIds: ['10000000-0000-4000-8000-000000000038'],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: false,
    verifiedBy: 'Coimbatore Field Verification Team',
    verifiedAt: '2026-08-22T13:25:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.4,
    reviewCount: 19,
    profileViews: 630,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Transport', 'Cold Chain Logistics', 'Reefer Trucks'],
      secondary: ['Goods Carrier', 'Parcel Service', 'Avinashi Road'],
      third: ['Cold Storage Coimbatore', 'Freight Forwarding']
    },
    createdAt: '2026-08-19T14:30:00.000Z',
    updatedAt: '2026-12-05T11:20:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000011',
    ownerId: '40000000-0000-4000-8000-000000000005',
    name: 'Sivakasi Meridian Offset Printers',
    slug: 'sivakasi-meridian-offset-printers',
    shortProfile: 'High-volume 6-color UV offset printing, mono-cartons, product catalogs, and barcode labels in Gandhipuram, Coimbatore.',
    description:
      'Operating in Gandhipuram, Coimbatore, Meridian Offset Printers produces garment hangtags, mono-cartons, and corporate catalogs with Heidelberg Speedmaster presses.',
    yearEstablished: 2003,
    businessType: 'Manufacturer',
    employeeCount: '88 Employees',
    website: 'https://meridianprinters.example.in',
    email: 'print@meridianprint.example.in',
    phone: '+91 452 260 9821',
    whatsapp: '+91 94433 60982',
    logoUrl: createLogoSvg('Meridian Print'),
    coverUrl: createBannerSvg('Meridian Offset Printers', '6-Color UV Packaging • Madurai', 'meridian-11'),
    officeImages: [
      createBannerSvg('Heidelberg Press Room', 'Commercial Print & Packaging', 'meridian-press')
    ],
    galleryImages: [
      createBannerSvg('Spot UV Mono-Cartons', 'Pharma & FMCG Grade', 'meridian-carton')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000031',
      '10000000-0000-4000-8000-000000000010'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: false,
    verifiedBy: 'Lakshmi Narayanan (Admin)',
    verifiedAt: '2026-09-05T10:15:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.5,
    reviewCount: 27,
    profileViews: 740,
    paymentPlan: 'gold',
    isPaid: true,
    paidUntil: '2027-05-15',
    keywords: {
      primary: ['Media & Printing', 'Offset Printing', 'Garment Hangtags'],
      secondary: ['Barcode Labels', 'Mono-Cartons', 'Advertisement', 'Gandhipuram'],
      third: ['UV Packaging Print', 'Catalog Printers Coimbatore']
    },
    createdAt: '2026-09-02T09:00:00.000Z',
    updatedAt: '2026-12-09T10:45:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000012',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Vellore MedTech & Surgical Supplies',
    slug: 'vellore-medtech-surgical-supplies',
    shortProfile: 'CDSCO-compliant hospital diagnostic monitors, surgical kits, and lab consumables in RS Puram, Coimbatore.',
    description:
      'Vellore MedTech partners with multi-specialty hospitals and clinical labs across Coimbatore from RS Puram, supplying multipara monitors, autoclaves, and ISO 13485 surgical disposables.',
    yearEstablished: 2012,
    businessType: 'Supplier / Wholesaler',
    employeeCount: '42 Employees',
    website: 'https://velloremedtech.example.in',
    email: 'orders@velloremedtech.example.in',
    phone: '+91 416 224 5670',
    whatsapp: '+91 98942 24567',
    logoUrl: createLogoSvg('Vellore MedTech'),
    coverUrl: createBannerSvg('Vellore MedTech Supplies', 'Hospital Equipment • Vellore', 'vellore-12'),
    officeImages: [
      createBannerSvg('Biomedical Calibration Lab', 'Katpadi Main Road, Vellore', 'vellore-lab')
    ],
    galleryImages: [
      createBannerSvg('Patient Monitoring Systems', '24x7 Biomedical AMC Support', 'vellore-mon')
    ],
    categoryIds: [
      '10000000-0000-4000-8000-000000000036',
      '10000000-0000-4000-8000-000000000008',
      '10000000-0000-4000-8000-000000000032'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'R. Karthikeyan (Quality Auditor)',
    verifiedAt: '2026-10-18T11:45:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: null, // Intentionally unrated to verify conditional rating display
    reviewCount: 0,
    profileViews: 485,
    paymentPlan: 'silver',
    isPaid: true,
    paidUntil: '2027-03-20',
    keywords: {
      primary: ['Surgical Equipments', 'Hospitals', 'Medicals'],
      secondary: ['ICU Patient Monitors', 'Diagnostic Kits', 'RS Puram'],
      third: ['Autoclaves', 'Hospital Consumables Coimbatore']
    },
    createdAt: '2026-10-14T08:00:00.000Z',
    updatedAt: '2026-12-10T13:15:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000013',
    ownerId: '40000000-0000-4000-8000-000000000002',
    name: 'Thanjavur Delta Agri Implements',
    slug: 'thanjavur-delta-agri-implements',
    shortProfile: 'Agri machinery, coconut processing units, and drip irrigation kits in Pollachi, Coimbatore.',
    description:
      'Built for Coimbatore & Pollachi belt farmers, Thanjavur Delta Agri Implements fabricates rotary tillers, coconut dehusking equipment, and BIS-marked HDPE drip laterals.',
    yearEstablished: 2010,
    businessType: 'Manufacturer',
    employeeCount: '58 Employees',
    website: 'https://deltaagri.example.in',
    email: 'sales@deltaagri.example.in',
    phone: '+91 4362 271 840',
    whatsapp: '+91 94435 71840',
    logoUrl: createLogoSvg('Delta Agri'),
    coverUrl: createBannerSvg('Thanjavur Delta Agri', 'Agri Implements & Rice Mills', 'delta-13'),
    officeImages: [
      createBannerSvg('Farm Machinery Yard', 'Trichy–Thanjavur Highway', 'delta-yard')
    ],
    galleryImages: [
      createBannerSvg('Automated Grain Dryer', 'Stainless Steel Contact Parts', 'delta-dryer')
    ],
    categoryIds: ['10000000-0000-4000-8000-000000000025'],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: false,
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.3,
    reviewCount: 15,
    profileViews: 410,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Agri Implements', 'Drip Irrigation', 'General'],
      secondary: ['Coconut Dehusking', 'HDPE Pipes', 'Pollachi'],
      third: ['Farm Machinery Coimbatore']
    },
    createdAt: '2026-11-01T11:30:00.000Z',
    updatedAt: '2026-12-11T09:50:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000014',
    ownerId: '40000000-0000-4000-8000-000000000005',
    name: 'Dindigul Lock & Steel Fabrications',
    slug: 'dindigul-lock-steel-fabrications',
    shortProfile: 'Heavy-duty commercial security locks, building hardware, and PEB sheds in Thudiyalur, Coimbatore.',
    description:
      'Dindigul Lock & Steel Fabrications supplies warehouse security locks, building hardware, and pre-engineered factory steel trusses from Thudiyalur, Coimbatore.',
    yearEstablished: 1995,
    businessType: 'Manufacturer',
    employeeCount: '70 Employees',
    website: 'https://dindigullock.example.in',
    email: 'info@dindigullock.example.in',
    phone: '+91 451 243 2210',
    whatsapp: '+91 98424 32210',
    logoUrl: createLogoSvg('Dindigul Lock'),
    coverUrl: createBannerSvg('Dindigul Lock & Steel', 'Security Locks & PEB • Dindigul', 'dgl-14'),
    officeImages: [],
    galleryImages: [],
    categoryIds: [
      '10000000-0000-4000-8000-000000000007',
      '10000000-0000-4000-8000-000000000020'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: true,
    isTrusted: true,
    verifiedBy: 'Coimbatore Field Verification Team',
    verifiedAt: '2026-11-20T09:50:00.000Z',
    isFeatured: false,
    status: LISTING_STATUSES.APPROVED,
    rejectionReason: '',
    rating: 4.6,
    reviewCount: 24,
    profileViews: 560,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Building Materials', 'Constructions', 'PEB Sheds'],
      secondary: ['Industrial Locks', 'Structural Steel', 'Thudiyalur'],
      third: ['Warehouse Security Locks', 'Factory Trusses Coimbatore']
    },
    createdAt: '2026-11-18T10:15:00.000Z',
    updatedAt: '2026-12-14T16:00:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000015',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Guindy Embedded & PCB Solutions',
    slug: 'guindy-embedded-pcb-solutions',
    shortProfile: 'SMT PCB assembly, office automation controllers, and appliance electronics in Peelamedu, Coimbatore.',
    description:
      'Guindy Embedded & PCB Solutions offers turnkey surface-mount PCB assembly and electronic controller modules from Peelamedu, Coimbatore.',
    yearEstablished: 2019,
    businessType: 'Manufacturer',
    employeeCount: '48 Employees',
    website: 'https://guindypcb.example.in',
    email: 'build@guindypcb.example.in',
    phone: '+91 44 2250 7780',
    whatsapp: '+91 98407 50778',
    logoUrl: createLogoSvg('Guindy PCB'),
    coverUrl: createBannerSvg('Guindy Embedded & PCB', 'SMT Assembly & IoT • Chennai', 'guindy-15'),
    officeImages: [],
    galleryImages: [],
    categoryIds: [
      '10000000-0000-4000-8000-000000000033',
      '10000000-0000-4000-8000-000000000027'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: false,
    isFeatured: false,
    status: LISTING_STATUSES.PENDING,
    rejectionReason: '',
    rating: null,
    reviewCount: 0,
    profileViews: 190,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Office Automation', 'PCB Assembly', 'Electronics'],
      secondary: ['SMT Assembly', 'Peelamedu'],
      third: ['Industrial Controllers']
    },
    createdAt: '2026-12-12T09:10:00.000Z',
    updatedAt: '2026-12-16T11:30:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000016',
    ownerId: '40000000-0000-4000-8000-000000000005',
    name: 'Kongu SkillTech & CNC Academy',
    slug: 'kongu-skilltech-cnc-academy',
    shortProfile: 'NSDC-affiliated industrial CNC programming, PLC automation, and CAD/CAM training center in Coimbatore.',
    description:
      'Kongu SkillTech trains over 1,200 engineering graduates and shop-floor technicians annually on Fanuc/Siemens CNC controllers, SolidWorks, and industrial PLC wiring, with direct placement tie-ups across Peelamedu and Kurichi industrial estates.',
    yearEstablished: 2017,
    businessType: 'Service Provider',
    employeeCount: '28 Employees',
    website: 'https://konguskilltech.example.in',
    email: 'admissions@konguskill.example.in',
    phone: '+91 422 259 1140',
    whatsapp: '+91 98422 59114',
    logoUrl: createLogoSvg('Kongu SkillTech'),
    coverUrl: createBannerSvg('Kongu SkillTech Academy', 'CNC & PLC Training • Coimbatore', 'kongu-16'),
    officeImages: [],
    galleryImages: [],
    categoryIds: [
      '10000000-0000-4000-8000-000000000018',
      '10000000-0000-4000-8000-000000000026'
    ],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: false,
    isFeatured: false,
    status: LISTING_STATUSES.PENDING,
    rejectionReason: '',
    rating: 4.7,
    reviewCount: 18,
    profileViews: 245,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['Coaching Centers', 'CNC Training', 'Hobbies & Training'],
      secondary: ['CAD CAM Courses', 'PLC Automation', 'Peelamedu'],
      third: ['Industrial Skill Training Coimbatore']
    },
    createdAt: '2026-12-15T14:20:00.000Z',
    updatedAt: '2026-12-17T08:40:00.000Z'
  },
  {
    id: '20000000-0000-4000-8000-000000000017',
    ownerId: '40000000-0000-4000-8000-000000000004',
    name: 'Sunrise Unverified Traders (Sample Rejected)',
    slug: 'sunrise-unverified-traders',
    shortProfile: 'General hardware and industrial fasteners trader in Ambattur.',
    description: 'Wholesale industrial nuts, bolts, and general hardware supplies.',
    yearEstablished: 2022,
    businessType: 'Distributor / Dealer',
    employeeCount: '8 Employees',
    website: '',
    email: 'contact@sunrisetraders.example.in',
    phone: '+91 44 2625 1100',
    whatsapp: '+91 98400 11002',
    logoUrl: createLogoSvg('Sunrise Traders'),
    coverUrl: createBannerSvg('Sunrise Traders', 'Industrial Hardware • Chennai', 'sunrise-17'),
    officeImages: [],
    galleryImages: [],
    categoryIds: ['10000000-0000-4000-8000-000000000025'],
    subcategoryIds: [],
    timings: DEFAULT_TIMINGS,
    isVerified: false,
    isFeatured: false,
    status: LISTING_STATUSES.REJECTED,
    rejectionReason: 'Incomplete GST/address documentation and missing valid contact person details.',
    rating: null,
    reviewCount: 0,
    profileViews: 42,
    paymentPlan: 'free',
    isPaid: false,
    paidUntil: null,
    keywords: {
      primary: ['General', 'Hardware Fasteners'],
      secondary: ['Singanallur'],
      third: []
    },
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-12-02T15:00:00.000Z'
  }
];

export const companyBranchesData = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    companyId: '20000000-0000-4000-8000-000000000001',
    branchLabel: 'Head Office & Plant 1',
    isPrimary: true,
    addressLine: 'Plot C-42, SIDCO Industrial Estate, Kurichi',
    area: 'Kurichi SIDCO',
    city: 'Kurichi SIDCO',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641021',
    latitude: 10.9512,
    longitude: 76.9682
  },
  {
    id: '30000000-0000-4000-8000-000000000002',
    companyId: '20000000-0000-4000-8000-000000000001',
    branchLabel: 'Sales & Dispatch Hub',
    isPrimary: false,
    addressLine: '18 Avinashi Road, Peelamedu',
    area: 'Peelamedu',
    city: 'Peelamedu',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641004',
    latitude: 11.0247,
    longitude: 77.0028
  },
  {
    id: '30000000-0000-4000-8000-000000000003',
    companyId: '20000000-0000-4000-8000-000000000002',
    branchLabel: 'Neelambur Packaging Plant',
    isPrimary: true,
    addressLine: 'Plot B-17, L&T Bypass Road, Neelambur',
    area: 'Avinashi Road',
    city: 'Avinashi Road',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641062',
    latitude: 11.0698,
    longitude: 77.0924
  },
  {
    id: '30000000-0000-4000-8000-000000000004',
    companyId: '20000000-0000-4000-8000-000000000002',
    branchLabel: 'Gandhipuram Sales Office',
    isPrimary: false,
    addressLine: '45 Crosscut Road, Gandhipuram',
    area: 'Gandhipuram',
    city: 'Gandhipuram',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641012',
    latitude: 11.0183,
    longitude: 76.9686
  },
  {
    id: '30000000-0000-4000-8000-000000000005',
    companyId: '20000000-0000-4000-8000-000000000003',
    branchLabel: 'Apparel Export Unit',
    isPrimary: true,
    addressLine: 'No. 104, Trichy Road Industrial Park',
    area: 'Sulur',
    city: 'Sulur',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641402',
    latitude: 11.0251,
    longitude: 77.1264
  },
  {
    id: '30000000-0000-4000-8000-000000000006',
    companyId: '20000000-0000-4000-8000-000000000004',
    branchLabel: 'Singanallur Manufacturing Unit',
    isPrimary: true,
    addressLine: 'Plot E-29, Ondipudur Industrial Estate',
    area: 'Singanallur',
    city: 'Singanallur',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641005',
    latitude: 11.0031,
    longitude: 77.0412
  },
  {
    id: '30000000-0000-4000-8000-000000000007',
    companyId: '20000000-0000-4000-8000-000000000005',
    branchLabel: 'Coimbatore IT HQ',
    isPrimary: true,
    addressLine: 'Module 408, Keeranatham Tech Park',
    area: 'Saravanampatti',
    city: 'Saravanampatti',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641035',
    latitude: 11.0772,
    longitude: 76.9991
  },
  {
    id: '30000000-0000-4000-8000-000000000008',
    companyId: '20000000-0000-4000-8000-000000000006',
    branchLabel: 'Works & Showroom',
    isPrimary: true,
    addressLine: '122 Kalapatti Main Road, SITRA',
    area: 'Kalapatti',
    city: 'Kalapatti',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641048',
    latitude: 11.0598,
    longitude: 77.0392
  },
  {
    id: '30000000-0000-4000-8000-000000000009',
    companyId: '20000000-0000-4000-8000-000000000007',
    branchLabel: 'Die-Casting Plant',
    isPrimary: true,
    addressLine: 'Plot 86, Goldwins Industrial Zone',
    area: 'Avinashi Road',
    city: 'Avinashi Road',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641014',
    latitude: 11.0452,
    longitude: 77.0591
  },
  {
    id: '30000000-0000-4000-8000-000000000010',
    companyId: '20000000-0000-4000-8000-000000000008',
    branchLabel: 'Spice Mill & Oil Unit',
    isPrimary: true,
    addressLine: 'Plot A-14, Kovai Main Road',
    area: 'Pollachi',
    city: 'Pollachi',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '642001',
    latitude: 10.6609,
    longitude: 77.0048
  },
  {
    id: '30000000-0000-4000-8000-000000000011',
    companyId: '20000000-0000-4000-8000-000000000009',
    branchLabel: 'Fabrication Works',
    isPrimary: true,
    addressLine: 'Plot 52, Mettupalayam Industrial Road',
    area: 'Mettupalayam',
    city: 'Mettupalayam',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641301',
    latitude: 11.2997,
    longitude: 76.9378
  },
  {
    id: '30000000-0000-4000-8000-000000000012',
    companyId: '20000000-0000-4000-8000-000000000010',
    branchLabel: 'Cold Chain Hub',
    isPrimary: true,
    addressLine: 'Plot 9, KMCH Bypass Junction',
    area: 'Avinashi Road',
    city: 'Avinashi Road',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641014',
    latitude: 11.0411,
    longitude: 77.0432
  },
  {
    id: '30000000-0000-4000-8000-000000000013',
    companyId: '20000000-0000-4000-8000-000000000011',
    branchLabel: 'Gandhipuram Printing Complex',
    isPrimary: true,
    addressLine: '74 100 Feet Road, Gandhipuram',
    area: 'Gandhipuram',
    city: 'Gandhipuram',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641012',
    latitude: 11.0191,
    longitude: 76.9642
  },
  {
    id: '30000000-0000-4000-8000-000000000014',
    companyId: '20000000-0000-4000-8000-000000000012',
    branchLabel: 'RS Puram Distribution Centre',
    isPrimary: true,
    addressLine: '31 DB Road, RS Puram',
    area: 'RS Puram',
    city: 'RS Puram',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641002',
    latitude: 11.0089,
    longitude: 76.9498
  },
  {
    id: '30000000-0000-4000-8000-000000000015',
    companyId: '20000000-0000-4000-8000-000000000013',
    branchLabel: 'Pollachi Plant',
    isPrimary: true,
    addressLine: '88 Udumalai Road, Mahalingapuram',
    area: 'Pollachi',
    city: 'Pollachi',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '642002',
    latitude: 10.6542,
    longitude: 77.0181
  },
  {
    id: '30000000-0000-4000-8000-000000000016',
    companyId: '20000000-0000-4000-8000-000000000014',
    branchLabel: 'Thudiyalur Factory',
    isPrimary: true,
    addressLine: '19 Mettupalayam Road, Vadamadurai',
    area: 'Thudiyalur',
    city: 'Thudiyalur',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641017',
    latitude: 11.0792,
    longitude: 76.9401
  },
  {
    id: '30000000-0000-4000-8000-000000000017',
    companyId: '20000000-0000-4000-8000-000000000015',
    branchLabel: 'Peelamedu Electronics Unit',
    isPrimary: true,
    addressLine: 'Plot 33, CODISSIA Industrial Park',
    area: 'Peelamedu',
    city: 'Peelamedu',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641004',
    latitude: 11.0312,
    longitude: 77.0161
  },
  {
    id: '30000000-0000-4000-8000-000000000018',
    companyId: '20000000-0000-4000-8000-000000000016',
    branchLabel: 'Peelamedu Training Campus',
    isPrimary: true,
    addressLine: '210 Avinashi Road, Hope College',
    area: 'Peelamedu',
    city: 'Peelamedu',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641004',
    latitude: 11.0281,
    longitude: 77.0221
  },
  {
    id: '30000000-0000-4000-8000-000000000019',
    companyId: '20000000-0000-4000-8000-000000000017',
    branchLabel: 'Singanallur Depot',
    isPrimary: true,
    addressLine: '12 Trichy Road, Singanallur',
    area: 'Singanallur',
    city: 'Singanallur',
    district: 'Coimbatore',
    state: 'Tamil Nadu',
    pincode: '641005',
    latitude: null,
    longitude: null
  }
];

export const companyContactsData = [
  {
    id: '31000000-0000-4000-8000-000000000001',
    companyId: '20000000-0000-4000-8000-000000000001',
    name: 'Senthil Kumar Natarajan',
    designation: 'Managing Director',
    phone: '+91 98422 67410',
    email: 'senthil@kovaiprecision.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000002',
    companyId: '20000000-0000-4000-8000-000000000001',
    name: 'Deepika Balasubramanian',
    designation: 'Head of B2B Sales',
    phone: '+91 98422 67419',
    email: 'sales@kovaiprecision.example.in',
    isPrimary: false
  },
  {
    id: '31000000-0000-4000-8000-000000000003',
    companyId: '20000000-0000-4000-8000-000000000002',
    name: 'Raghavan Venkataraman',
    designation: 'VP - Key Accounts',
    phone: '+91 98401 33201',
    email: 'raghavan@coromandelpack.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000004',
    companyId: '20000000-0000-4000-8000-000000000003',
    name: 'Meenakshi Sundaram',
    designation: 'Director of Exports',
    phone: '+91 98940 78912',
    email: 'exports@noyyalknit.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000005',
    companyId: '20000000-0000-4000-8000-000000000004',
    name: 'Prakasham Doraisamy',
    designation: 'Plant Manager',
    phone: '+91 94430 34550',
    email: 'prakash@cauverypolymers.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000006',
    companyId: '20000000-0000-4000-8000-000000000005',
    name: 'Arvind Subramanian',
    designation: 'Solutions Architect',
    phone: '+91 98409 81290',
    email: 'arvind@madrascloud.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000007',
    companyId: '20000000-0000-4000-8000-000000000006',
    name: 'Karthikeyan Muthusamy',
    designation: 'Chief Electrical Engineer',
    phone: '+91 94432 47120',
    email: 'karthik@salemswitchgear.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000008',
    companyId: '20000000-0000-4000-8000-000000000007',
    name: 'Nithya Krishnamurthy',
    designation: 'OEM Program Lead',
    phone: '+91 97890 78900',
    email: 'nithya@hosurev.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000009',
    companyId: '20000000-0000-4000-8000-000000000008',
    name: 'Pandiarajan Chelladurai',
    designation: 'Export & Trade Manager',
    phone: '+91 98421 48619',
    email: 'trade@vaigaiagro.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000010',
    companyId: '20000000-0000-4000-8000-000000000009',
    name: 'Sivakumar Rajendran',
    designation: 'DGM Fabrication',
    phone: '+91 94431 55301',
    email: 'siva@rockfortfab.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000011',
    companyId: '20000000-0000-4000-8000-000000000010',
    name: 'Antony Xavier',
    designation: 'Operations Head',
    phone: '+91 98426 32119',
    email: 'antony@pearlcitylog.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000012',
    companyId: '20000000-0000-4000-8000-000000000011',
    name: 'Balamurugan S.',
    designation: 'Print Production Lead',
    phone: '+91 94433 60982',
    email: 'print@meridianprint.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000013',
    companyId: '20000000-0000-4000-8000-000000000012',
    name: 'Dr. Revathi Mohan',
    designation: 'Institutional Sales Head',
    phone: '+91 98942 24567',
    email: 'revathi@velloremedtech.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000014',
    companyId: '20000000-0000-4000-8000-000000000013',
    name: 'Selvaraj Ganesan',
    designation: 'Proprietor',
    phone: '+91 94435 71840',
    email: 'selvaraj@deltaagri.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000015',
    companyId: '20000000-0000-4000-8000-000000000014',
    name: 'Muruganandam P.',
    designation: 'Managing Partner',
    phone: '+91 98424 32210',
    email: 'info@dindigullock.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000016',
    companyId: '20000000-0000-4000-8000-000000000015',
    name: 'Vigneshwaran R.',
    designation: 'Founder',
    phone: '+91 98407 50778',
    email: 'build@guindypcb.example.in',
    isPrimary: true
  },
  {
    id: '31000000-0000-4000-8000-000000000017',
    companyId: '20000000-0000-4000-8000-000000000016',
    name: 'Anandhi Palanisamy',
    designation: 'Center Director',
    phone: '+91 98422 59114',
    email: 'admissions@konguskill.example.in',
    isPrimary: true
  }
];

export const companyCertificationsData = [
  {
    id: '32000000-0000-4000-8000-000000000001',
    companyId: '20000000-0000-4000-8000-000000000001',
    name: 'ISO 9001:2015 Quality Management',
    certificateNumber: 'TUV-IN-9001-48210',
    issuingAuthority: 'TUV Rheinland India',
    issueDate: '2024-03-15',
    expiryDate: '2027-03-14',
    imageUrl: createCertificateSvg('ISO 9001:2015 QMS', 'TUV Rheinland India', 'TUV-IN-9001-48210')
  },
  {
    id: '32000000-0000-4000-8000-000000000002',
    companyId: '20000000-0000-4000-8000-000000000001',
    name: 'ZED Gold MSME Certification',
    certificateNumber: 'ZED-TN-CBE-00941',
    issuingAuthority: 'Quality Council of India',
    issueDate: '2025-01-10',
    expiryDate: '2028-01-09',
    imageUrl: createCertificateSvg('MSME ZED Gold Certified', 'Quality Council of India', 'ZED-TN-CBE-00941')
  },
  {
    id: '32000000-0000-4000-8000-000000000003',
    companyId: '20000000-0000-4000-8000-000000000002',
    name: 'FSC Chain of Custody',
    certificateNumber: 'FSC-C149821',
    issuingAuthority: 'Forest Stewardship Council',
    issueDate: '2024-07-01',
    expiryDate: '2029-06-30',
    imageUrl: createCertificateSvg('FSC Chain of Custody', 'Forest Stewardship Council', 'FSC-C149821')
  },
  {
    id: '32000000-0000-4000-8000-000000000004',
    companyId: '20000000-0000-4000-8000-000000000003',
    name: 'GOTS Organic Textile Standard',
    certificateNumber: 'CU-841920-GOTS',
    issuingAuthority: 'Control Union Certifications',
    issueDate: '2025-04-01',
    expiryDate: '2027-03-31',
    imageUrl: createCertificateSvg('GOTS Certified Organic', 'Control Union', 'CU-841920-GOTS')
  },
  {
    id: '32000000-0000-4000-8000-000000000005',
    companyId: '20000000-0000-4000-8000-000000000007',
    name: 'IATF 16949:2016 Automotive QMS',
    certificateNumber: 'IATF-0491238-IND',
    issuingAuthority: 'BSI Assurance UK',
    issueDate: '2024-08-12',
    expiryDate: '2027-08-11',
    imageUrl: createCertificateSvg('IATF 16949:2016', 'BSI Assurance', 'IATF-0491238-IND')
  },
  {
    id: '32000000-0000-4000-8000-000000000006',
    companyId: '20000000-0000-4000-8000-000000000008',
    name: 'FSSAI Central License',
    certificateNumber: 'FSSAI-10018042003912',
    issuingAuthority: 'Food Safety & Standards Authority of India',
    issueDate: '2024-02-18',
    expiryDate: '2029-02-17',
    imageUrl: createCertificateSvg('FSSAI Central License', 'FSSAI India', '10018042003912')
  },
  {
    id: '32000000-0000-4000-8000-000000000007',
    companyId: '20000000-0000-4000-8000-000000000009',
    name: 'IBR Boiler Fabrication Approval',
    certificateNumber: 'IBR-TN-TRY-219',
    issuingAuthority: 'Directorate of Boilers, Tamil Nadu',
    issueDate: '2024-05-05',
    expiryDate: '2027-05-04',
    imageUrl: createCertificateSvg('IBR Approved Fabricator', 'TN Directorate of Boilers', 'IBR-TN-TRY-219')
  },
  {
    id: '32000000-0000-4000-8000-000000000008',
    companyId: '20000000-0000-4000-8000-000000000012',
    name: 'ISO 13485:2016 Medical Devices',
    certificateNumber: 'MED-13485-VLR-77',
    issuingAuthority: 'DNV Business Assurance',
    issueDate: '2025-02-01',
    expiryDate: '2028-01-31',
    imageUrl: createCertificateSvg('ISO 13485:2016', 'DNV Business Assurance', 'MED-13485-VLR-77')
  }
];

export const keywordPlacementsData = [
  {
    id: '50000000-0000-4000-8000-000000000001',
    companyId: '20000000-0000-4000-8000-000000000001',
    keyword: 'CNC Machining Coimbatore',
    priority: 1,
    startDate: '2026-10-01',
    expiryDate: '2027-03-31',
    isActive: true
  },
  {
    id: '50000000-0000-4000-8000-000000000002',
    companyId: '20000000-0000-4000-8000-000000000002',
    keyword: 'Corrugated Boxes Chennai',
    priority: 1,
    startDate: '2026-11-01',
    expiryDate: '2027-04-30',
    isActive: true
  },
  {
    id: '50000000-0000-4000-8000-000000000003',
    companyId: '20000000-0000-4000-8000-000000000007',
    keyword: 'EV Auto Components Hosur',
    priority: 2,
    startDate: '2026-11-15',
    expiryDate: '2027-05-15',
    isActive: true
  },
  {
    id: '50000000-0000-4000-8000-000000000004',
    companyId: '20000000-0000-4000-8000-000000000003',
    keyword: 'Organic Knitwear Exports',
    priority: 3,
    startDate: '2026-09-01',
    expiryDate: '2026-12-31',
    isActive: false
  }
];
