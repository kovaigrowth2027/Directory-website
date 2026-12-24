import { ENQUIRY_STATUSES, USER_ROLES } from '../utils/constants';

export const mockUsersData = [
  {
    id: '40000000-0000-4000-8000-000000000001',
    fullName: 'Karthik Venkat',
    email: 'buyer@demo.kovaigrowth.in',
    mobile: '+91 98400 11223',
    role: USER_ROLES.CUSTOMER,
    city: 'Chennai',
    companyId: null,
    referralSource: 'Field Staff Visit',
    profileCompleted: true,
    onboardingDismissed: true,
    termsAcceptedAt: '2026-05-10T09:00:00.000Z',
    isActive: true,
    createdAt: '2026-05-10T09:00:00.000Z'
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    fullName: 'Senthil Kumar Natarajan',
    email: 'owner@demo.kovaigrowth.in',
    mobile: '+91 98422 67410',
    role: USER_ROLES.OWNER,
    city: 'Coimbatore',
    companyId: '20000000-0000-4000-8000-000000000001',
    referralSource: 'Company Staff Referral',
    profileCompleted: true,
    onboardingDismissed: true,
    termsAcceptedAt: '2026-01-12T09:30:00.000Z',
    isActive: true,
    createdAt: '2026-01-12T09:30:00.000Z'
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    fullName: 'Lakshmi Narayanan',
    email: 'admin@demo.kovaigrowth.in',
    mobile: '+91 98401 99887',
    role: USER_ROLES.ADMIN,
    city: 'Chennai',
    companyId: null,
    referralSource: 'Company Staff Referral',
    profileCompleted: true,
    onboardingDismissed: true,
    termsAcceptedAt: '2026-01-01T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-01T08:00:00.000Z'
  },
  {
    id: '40000000-0000-4000-8000-000000000004',
    fullName: 'Raghavan Venkataraman',
    email: 'raghavan@coromandelpack.example.in',
    mobile: '+91 98401 33201',
    role: USER_ROLES.OWNER,
    city: 'Chennai',
    companyId: '20000000-0000-4000-8000-000000000002',
    isActive: true,
    createdAt: '2026-02-05T11:00:00.000Z'
  },
  {
    id: '40000000-0000-4000-8000-000000000005',
    fullName: 'Meenakshi Sundaram',
    email: 'exports@noyyalknit.example.in',
    mobile: '+91 98940 78912',
    role: USER_ROLES.OWNER,
    city: 'Tiruppur',
    companyId: '20000000-0000-4000-8000-000000000003',
    isActive: true,
    createdAt: '2026-01-20T08:45:00.000Z'
  },
  {
    id: '40000000-0000-4000-8000-000000000006',
    fullName: 'Divya Rajasekaran',
    email: 'divya.procurement@example.in',
    mobile: '+91 98412 44556',
    role: USER_ROLES.CUSTOMER,
    city: 'Madurai',
    companyId: null,
    isActive: true,
    createdAt: '2026-08-22T12:15:00.000Z'
  }
];

export const mockEnquiriesData = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    companyId: '20000000-0000-4000-8000-000000000001',
    companyName: 'Kovai Precision Engineering Works',
    productId: '60000000-0000-4000-8000-000000000001',
    productName: '5-Axis CNC Machined Pump Impeller',
    customerId: '40000000-0000-4000-8000-000000000001',
    customerName: 'Karthik Venkat',
    phone: '+91 98400 11223',
    email: 'buyer@demo.kovaigrowth.in',
    subject: 'RFQ for 150 Nos SS316 Impellers',
    message: 'Looking for batch supply of 150 CNC machined SS316 impellers per drawing. Please share lead time and per-unit quotation.',
    status: ENQUIRY_STATUSES.NEW,
    createdAt: '2026-12-16T10:25:00.000Z'
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    companyId: '20000000-0000-4000-8000-000000000001',
    companyName: 'Kovai Precision Engineering Works',
    productId: '60000000-0000-4000-8000-000000000002',
    productName: 'Cast Iron Centrifugal Pump Housing',
    customerId: '40000000-0000-4000-8000-000000000006',
    customerName: 'Divya Rajasekaran',
    phone: '+91 98412 44556',
    email: 'divya.procurement@example.in',
    subject: 'Monthly requirement of FG260 Pump Casings',
    message: 'We need 40 units/month of FG 260 pump housings delivered to Madurai. Please confirm machining tolerance capability.',
    status: ENQUIRY_STATUSES.CONTACTED,
    createdAt: '2026-12-12T15:40:00.000Z'
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    companyId: '20000000-0000-4000-8000-000000000002',
    companyName: 'Coromandel PackTech Pvt Ltd',
    productId: '60000000-0000-4000-8000-000000000003',
    productName: '7-Ply Export Grade Corrugated Box',
    customerId: '40000000-0000-4000-8000-000000000001',
    customerName: 'Karthik Venkat',
    phone: '+91 98400 11223',
    email: 'buyer@demo.kovaigrowth.in',
    subject: 'Export cartons for Chennai port shipment',
    message: 'Require 2,000 numbers of 7-ply kraft cartons (600x400x400mm) with 2-color flexo print by January 5.',
    status: ENQUIRY_STATUSES.IN_PROGRESS,
    createdAt: '2026-12-10T09:15:00.000Z'
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    companyId: '20000000-0000-4000-8000-000000000007',
    companyName: 'Hosur EV Dynamics & Auto Components',
    productId: '60000000-0000-4000-8000-000000000009',
    productName: 'Die-Cast Aluminum EV Battery Enclosure',
    customerId: '40000000-0000-4000-8000-000000000001',
    customerName: 'Karthik Venkat',
    phone: '+91 98400 11223',
    email: 'buyer@demo.kovaigrowth.in',
    subject: 'Prototype tooling quote for EV enclosure',
    message: 'Sharing NDA request for 3kWh battery pack aluminum die-cast housing prototype in Q1.',
    status: ENQUIRY_STATUSES.CLOSED,
    createdAt: '2026-11-25T11:30:00.000Z'
  }
];

export const initialFavouritesData = [
  '20000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000007'
];

export const initialRecentlyViewedIds = [
  '20000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000005',
  '20000000-0000-4000-8000-000000000008'
];
