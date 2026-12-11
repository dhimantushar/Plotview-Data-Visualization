import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type {
  DatabaseSchema,
  User,
  Project,
  Plot,
  Customer,
  Enquiry,
  Booking,
  Payment,
  AuditLog,
  SystemSettings,
  MeasurementUnit,
  UserRole,
  MapLayout,
  LayoutPlotMapping,
  PlotStatus
} from './types.ts';

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10);
}

export function verifyPassword(password: string, hash: string): boolean {
  if (!password || !hash) return false;
  // If hash starts with standard bcrypt identifier
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$') || hash.startsWith('$2y$')) {
    try {
      return bcrypt.compareSync(password, hash);
    } catch {
      return false;
    }
  }
  // Graceful migration fallback: verify legacy SHA-256 hash for existing demo accounts
  const legacyHash = crypto.createHash('sha256').update(password + '_plotview_salt_2026').digest('hex');
  return legacyHash === hash;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(8).toString('hex')}`;
}

const DEFAULT_SETTINGS: SystemSettings = {
  companyName: 'Apex Lands & Infrastructure Developers',
  companyAddress: 'Plot 42, Cyber Gateway Boulevard, Sector 84, Gurugram, Haryana - 122004',
  companyPhone: '+91 98765 43210',
  companyEmail: 'contact@apexlands.in',
  currencySymbol: '₹',
  preferredUnit: 'sq_yd',
  defaultReservationValidityDays: 14,
  receiptPrefix: 'PV-REC-',
  bookingPrefix: 'PV-BKG-',
  termsAndConditions: '1. Plot reservation is valid for 14 days from issuance.\n2. Balance must be cleared before registration deed execution.\n3. PlotView is an administrative inventory and booking tracking system.'
};

export function createInitialSeed(seedDemoPlots: boolean = false): DatabaseSchema {
  const adminId = 'usr_admin_01';
  const dealerId = 'usr_dealer_01';
  const customerId = 'usr_cust_01';

  const users: User[] = [
    {
      id: adminId,
      name: 'Victoria Vance (Administrator)',
      email: 'admin@plotview.internal',
      passwordHash: hashPassword('AdminPassword123!'),
      role: 'admin',
      phone: '+91 98765 01928',
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 30 * 86400000).toISOString()
    },
    {
      id: dealerId,
      name: 'Marcus Sterling (Senior Sales Dealer)',
      email: 'dealer@plotview.internal',
      passwordHash: hashPassword('DealerPassword123!'),
      role: 'dealer',
      phone: '+91 98765 04822',
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 25 * 86400000).toISOString()
    },
    {
      id: customerId,
      name: 'Rohan Sharma (Property Buyer)',
      email: 'customer@plotview.internal',
      passwordHash: hashPassword('CustomerPassword123!'),
      role: 'customer',
      phone: '+91 98765 09941',
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 20 * 86400000).toISOString()
    }
  ];

  if (!seedDemoPlots) {
    const projectId = 'proj_colony';
    const projects: Project[] = [
      {
        id: projectId,
        name: 'Colony Layout',
        code: 'CLNY-01',
        description: 'Master colony blueprint layout for demarcated residential and commercial plots.',
        location: 'Colony Site',
        totalAreaSqFt: 0,
        unit: 'sq_yd',
        baseRatePerUnit: 25000,
        totalPlots: 0,
        svgLayoutWidth: 1200,
        svgLayoutHeight: 800,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];

    return {
      users,
      projects,
      plots: [],
      customers: [],
      enquiries: [],
      bookings: [],
      payments: [],
      auditLogs: [],
      layouts: [],
      settings: DEFAULT_SETTINGS
    };
  }

  const projectId = 'proj_green_valley';
  const projects: Project[] = [
    {
      id: projectId,
      name: 'Green Valley Township — Phase 1',
      code: 'GVT-P1',
      description: 'Master-planned eco-smart residential and commercial layout featuring wide 40ft arterial avenues, landscaped green corridors, underground utilities, and premium clubhouse facilities.',
      location: 'Sector 84, Grand Northern Expressway, Hillview Enclave, Gurugram',
      totalAreaSqFt: 432000,
      unit: 'sq_yd',
      baseRatePerUnit: 25000, // ₹25,000 / sq yd
      totalPlots: 32,
      svgLayoutWidth: 1000,
      svgLayoutHeight: 700,
      status: 'active',
      createdAt: new Date(Date.now() - 40 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    }
  ];

  // We design 32 realistic plots across 4 sectors with carefully mapped SVG coordinates:
  // Sector A: Executive Avenue (A-01 to A-08) - top row
  // Sector B: Boulevard East (B-01 to B-08) - second row
  // Sector C: Parkside Gardens (C-01 to C-08) - third row
  // Sector D: Commercial Front (D-01 to D-08) - bottom arterial row
  const plots: Plot[] = [];

  // Helper to compute unit conversions
  const makePlot = (
    num: string,
    sec: string,
    lFt: number,
    wFt: number,
    rate: number,
    facing: Plot['facing'],
    status: Plot['status'],
    polyPoints: string,
    notes?: string
  ): Plot => {
    const areaSqFt = lFt * wFt;
    const areaSqYd = Math.round((areaSqFt / 9) * 10) / 10;
    const areaSqM = Math.round((areaSqFt / 10.7639) * 10) / 10;
    const askingPrice = Math.round(areaSqYd * rate);

    return {
      id: `plot_${sec.toLowerCase()}_${num.replace(/[^0-9]/g, '')}`,
      plotNumber: num,
      projectId,
      sector: sec,
      dimensions: { lengthFt: lFt, widthFt: wFt },
      areaSqFt,
      areaSqYd,
      areaSqM,
      displayUnit: 'sq_yd',
      askingPrice,
      ratePerUnit: rate,
      status,
      facing,
      geometry: { type: 'polygon', points: polyPoints },
      notes: notes || `Prime residential plot in Sector ${sec}`,
      isArchived: false,
      createdBy: adminId,
      updatedBy: adminId,
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString()
    };
  };

  // Sector A (Y: 60 to 180): 8 plots
  // Plots A-01 to A-08 along top row
  const secA = [
    { num: 'A-01', l: 60, w: 40, r: 28000, f: 'Corner' as const, s: 'sold' as const, pts: '60,60 160,60 160,180 60,180', notes: 'Premium dual-road corner plot facing sunrise' },
    { num: 'A-02', l: 60, w: 35, r: 25000, f: 'North' as const, s: 'available' as const, pts: '170,60 260,60 260,180 170,180' },
    { num: 'A-03', l: 60, w: 35, r: 25000, f: 'North' as const, s: 'reserved' as const, pts: '270,60 360,60 360,180 270,180', notes: 'Reserved under token payment by Rohan Sharma' },
    { num: 'A-04', l: 60, w: 35, r: 25000, f: 'North' as const, s: 'available' as const, pts: '370,60 460,60 460,180 370,180' },
    { num: 'A-05', l: 60, w: 35, r: 25000, f: 'North' as const, s: 'available' as const, pts: '540,60 630,60 630,180 540,180' },
    { num: 'A-06', l: 60, w: 35, r: 25000, f: 'North' as const, s: 'sold' as const, pts: '640,60 730,60 730,180 640,180', notes: 'Deed registered and full payment confirmed' },
    { num: 'A-07', l: 60, w: 35, r: 25000, f: 'North' as const, s: 'available' as const, pts: '740,60 830,60 830,180 740,180' },
    { num: 'A-08', l: 60, w: 45, r: 27500, f: 'Corner' as const, s: 'available' as const, pts: '840,60 940,60 940,180 840,180', notes: 'Spacious corner boundary with green verge' },
  ];
  secA.forEach(p => plots.push(makePlot(p.num, 'A', p.l, p.w, p.r, p.f, p.s, p.pts, p.notes)));

  // Sector B (Y: 215 to 335): 8 plots
  const secB = [
    { num: 'B-01', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'available' as const, pts: '60,215 160,215 160,335 60,335' },
    { num: 'B-02', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'available' as const, pts: '170,215 260,215 260,335 170,335' },
    { num: 'B-03', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'available' as const, pts: '270,215 360,215 360,335 270,335' },
    { num: 'B-04', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'blocked' as const, pts: '370,215 460,215 460,335 370,335', notes: 'Temporarily blocked for utility easement review' },
    { num: 'B-05', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'reserved' as const, pts: '540,215 630,215 630,335 540,335', notes: 'Reserved for institutional applicant' },
    { num: 'B-06', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'available' as const, pts: '640,215 730,215 730,335 640,335' },
    { num: 'B-07', l: 55, w: 35, r: 24000, f: 'South' as const, s: 'sold' as const, pts: '740,215 830,215 830,335 740,335' },
    { num: 'B-08', l: 55, w: 40, r: 26000, f: 'Corner' as const, s: 'available' as const, pts: '840,215 940,215 940,335 840,335' },
  ];
  secB.forEach(p => plots.push(makePlot(p.num, 'B', p.l, p.w, p.r, p.f, p.s, p.pts, p.notes)));

  // Sector C (Y: 370 to 490): 8 plots
  const secC = [
    { num: 'C-01', l: 50, w: 40, r: 26000, f: 'Corner' as const, s: 'available' as const, pts: '60,370 160,370 160,490 60,490', notes: 'Facing central park fountain' },
    { num: 'C-02', l: 50, w: 30, r: 23500, f: 'East' as const, s: 'available' as const, pts: '170,370 260,370 260,490 170,490' },
    { num: 'C-03', l: 50, w: 30, r: 23500, f: 'East' as const, s: 'available' as const, pts: '270,370 360,370 360,490 270,490' },
    { num: 'C-04', l: 50, w: 30, r: 23500, f: 'East' as const, s: 'sold' as const, pts: '370,370 460,370 460,490 370,490' },
    { num: 'C-05', l: 50, w: 30, r: 23500, f: 'East' as const, s: 'available' as const, pts: '540,370 630,370 630,490 540,490' },
    { num: 'C-06', l: 50, w: 30, r: 23500, f: 'East' as const, s: 'available' as const, pts: '640,370 730,370 730,490 640,490' },
    { num: 'C-07', l: 50, w: 30, r: 23500, f: 'East' as const, s: 'reserved' as const, pts: '740,370 830,370 830,490 740,490' },
    { num: 'C-08', l: 50, w: 40, r: 26000, f: 'Corner' as const, s: 'available' as const, pts: '840,370 940,370 940,490 840,490' },
  ];
  secC.forEach(p => plots.push(makePlot(p.num, 'C', p.l, p.w, p.r, p.f, p.s, p.pts, p.notes)));

  // Sector D: Commercial Frontage (Y: 525 to 645): 8 plots
  const secD = [
    { num: 'D-01', l: 60, w: 45, r: 35000, f: 'Commercial Front' as const, s: 'sold' as const, pts: '60,525 160,525 160,645 60,645', notes: 'High-visibility bank and retail frontage' },
    { num: 'D-02', l: 60, w: 40, r: 32000, f: 'Commercial Front' as const, s: 'available' as const, pts: '170,525 260,525 260,645 170,645' },
    { num: 'D-03', l: 60, w: 40, r: 32000, f: 'Commercial Front' as const, s: 'available' as const, pts: '270,525 360,525 360,645 270,645' },
    { num: 'D-04', l: 60, w: 40, r: 32000, f: 'Commercial Front' as const, s: 'available' as const, pts: '370,525 460,525 460,645 370,645' },
    { num: 'D-05', l: 60, w: 40, r: 32000, f: 'Commercial Front' as const, s: 'available' as const, pts: '540,525 630,525 630,645 540,645' },
    { num: 'D-06', l: 60, w: 40, r: 32000, f: 'Commercial Front' as const, s: 'reserved' as const, pts: '640,525 730,525 730,645 640,645', notes: 'Reserved for healthcare diagnostic clinic' },
    { num: 'D-07', l: 60, w: 40, r: 32000, f: 'Commercial Front' as const, s: 'available' as const, pts: '740,525 830,525 830,645 740,645' },
    { num: 'D-08', l: 60, w: 45, r: 36000, f: 'Corner' as const, s: 'sold' as const, pts: '840,525 940,525 940,645 840,645', notes: 'Grand entrance plaza commercial corner' },
  ];
  secD.forEach(p => plots.push(makePlot(p.num, 'D', p.l, p.w, p.r, p.f, p.s, p.pts, p.notes)));

  const customers: Customer[] = [
    {
      id: 'cust_01',
      name: 'Rohan Sharma',
      phone: '+1 555-019-9941',
      email: 'customer@plotview.internal',
      address: 'Suite 404, Green Heights, North District',
      enquirySource: 'Walk-in',
      interestedPlotId: 'plot_a_03',
      assignedStaffId: dealerId,
      notes: 'Interested in North-facing 250 sq yd plot for custom villa construction',
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 10 * 86400000).toISOString()
    },
    {
      id: 'cust_02',
      name: 'Elena Rostova',
      phone: '+1 555-019-3312',
      email: 'elena.rostova@example.com',
      address: '22 Elm Street, Westwood Meadows',
      enquirySource: 'Referral',
      interestedPlotId: 'plot_a_01',
      assignedStaffId: dealerId,
      notes: 'Completed full payment for A-01 corner plot. Registration scheduled.',
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
      id: 'cust_03',
      name: 'Devin Chen',
      phone: '+1 555-019-8874',
      email: 'dchen.ventures@example.com',
      address: '88 Tech Boulevard, Silicon Hill',
      enquirySource: 'Campaign',
      interestedPlotId: 'plot_d_01',
      assignedStaffId: adminId,
      notes: 'Commercial front retail showroom investor.',
      createdAt: new Date(Date.now() - 20 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 8 * 86400000).toISOString()
    },
    {
      id: 'cust_04',
      name: 'Priya & Aarav Patel',
      phone: '+1 555-019-6632',
      email: 'priya.patel@example.com',
      address: '14 Sunview Crescent, Riverfront',
      enquirySource: 'Website',
      interestedPlotId: 'plot_b_05',
      assignedStaffId: dealerId,
      notes: 'Evaluating Sector B plots. Site visit conducted last weekend.',
      createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400000).toISOString()
    },
    {
      id: 'cust_05',
      name: 'Samuel Thorne',
      phone: '+1 555-019-7719',
      email: 'sthorne.invest@example.com',
      address: '77 Heritage Way, Old Town',
      enquirySource: 'Exhibition',
      interestedPlotId: 'plot_c_07',
      assignedStaffId: dealerId,
      notes: 'Placed reservation token for Parkside Gardens C-07.',
      createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 2 * 86400000).toISOString()
    },
    {
      id: 'cust_06',
      name: 'Maya Lin',
      phone: '+1 555-019-4451',
      email: 'maya.lin.architect@example.com',
      address: '109 Studio Lofts, Design Row',
      enquirySource: 'Phone',
      interestedPlotId: 'plot_a_05',
      assignedStaffId: dealerId,
      notes: 'Architect looking for buildable plot with morning light',
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 3 * 86400000).toISOString()
    }
  ];

  const enquiries: Enquiry[] = [
    {
      id: 'enq_01',
      customerId: 'cust_01',
      customerName: 'Rohan Sharma',
      customerPhone: '+1 555-019-9941',
      projectId,
      plotId: 'plot_a_03',
      plotNumber: 'A-03',
      stage: 'converted',
      followUpDate: new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0],
      notes: 'Converted to reservation. Token amount ₹10,00,000 received.',
      assignedStaffId: dealerId,
      assignedStaffName: 'Marcus Sterling',
      budget: 6000000,
      createdAt: new Date(Date.now() - 14 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 10 * 86400000).toISOString()
    },
    {
      id: 'enq_02',
      customerId: 'cust_04',
      customerName: 'Priya & Aarav Patel',
      customerPhone: '+1 555-019-6632',
      projectId,
      plotId: 'plot_b_05',
      plotNumber: 'B-05',
      stage: 'negotiation',
      followUpDate: new Date(Date.now() + 2 * 86400000).toISOString().split('T')[0],
      notes: 'Site visit completed. Discussing payment installment options.',
      assignedStaffId: dealerId,
      assignedStaffName: 'Marcus Sterling',
      budget: 5500000,
      createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400000).toISOString()
    },
    {
      id: 'enq_03',
      customerId: 'cust_06',
      customerName: 'Maya Lin',
      customerPhone: '+1 555-019-4451',
      projectId,
      plotId: 'plot_a_05',
      plotNumber: 'A-05',
      stage: 'visit_scheduled',
      followUpDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
      notes: 'Scheduled on-site visit for Saturday 11:00 AM.',
      assignedStaffId: dealerId,
      assignedStaffName: 'Marcus Sterling',
      budget: 6500000,
      createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 1 * 86400000).toISOString()
    }
  ];

  // Bookings:
  // 1. Sold plot A-01 (Elena Rostova)
  // 2. Reserved plot A-03 (Rohan Sharma)
  // 3. Reserved plot B-05 (Priya & Aarav Patel)
  // 4. Sold plot D-01 (Devin Chen)
  // 5. Reserved plot C-07 (Samuel Thorne)
  const bookings: Booking[] = [
    {
      id: 'bkg_01',
      bookingNumber: 'PV-BKG-1001',
      plotId: 'plot_a_01',
      plotNumber: 'A-01',
      projectId,
      customerId: 'cust_02',
      customerName: 'Elena Rostova',
      customerPhone: '+1 555-019-3312',
      customerEmail: 'elena.rostova@example.com',
      agreedPrice: 7466700,
      tokenAmount: 1500000,
      totalPaid: 7466700,
      balanceAmount: 0,
      bookingDate: new Date(Date.now() - 25 * 86400000).toISOString(),
      status: 'sold',
      assignedStaffId: dealerId,
      assignedStaffName: 'Marcus Sterling',
      notes: 'Paid in full. Sale deed executed and registered.',
      createdBy: dealerId,
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
      id: 'bkg_02',
      bookingNumber: 'PV-BKG-1002',
      plotId: 'plot_a_03',
      plotNumber: 'A-03',
      projectId,
      customerId: 'cust_01',
      customerName: 'Rohan Sharma',
      customerPhone: '+1 555-019-9941',
      customerEmail: 'customer@plotview.internal',
      agreedPrice: 5833300,
      tokenAmount: 1000000,
      totalPaid: 1000000,
      balanceAmount: 4833300,
      bookingDate: new Date(Date.now() - 10 * 86400000).toISOString(),
      reservationExpiryDate: new Date(Date.now() + 4 * 86400000).toISOString(),
      status: 'reserved',
      assignedStaffId: dealerId,
      assignedStaffName: 'Marcus Sterling',
      notes: '14-day reservation against verified bank transfer token.',
      createdBy: dealerId,
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 10 * 86400000).toISOString()
    },
    {
      id: 'bkg_03',
      bookingNumber: 'PV-BKG-1003',
      plotId: 'plot_d_01',
      plotNumber: 'D-01',
      projectId,
      customerId: 'cust_03',
      customerName: 'Devin Chen',
      customerPhone: '+1 555-019-8874',
      customerEmail: 'dchen.ventures@example.com',
      agreedPrice: 10500000,
      tokenAmount: 2500000,
      totalPaid: 10500000,
      balanceAmount: 0,
      bookingDate: new Date(Date.now() - 18 * 86400000).toISOString(),
      status: 'sold',
      assignedStaffId: adminId,
      assignedStaffName: 'Victoria Vance',
      notes: 'Commercial showroom corner. Full settlement verified.',
      createdBy: adminId,
      createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 4 * 86400000).toISOString()
    },
    {
      id: 'bkg_04',
      bookingNumber: 'PV-BKG-1004',
      plotId: 'plot_c_07',
      plotNumber: 'C-07',
      projectId,
      customerId: 'cust_05',
      customerName: 'Samuel Thorne',
      customerPhone: '+1 555-019-7719',
      customerEmail: 'sthorne.invest@example.com',
      agreedPrice: 3916700,
      tokenAmount: 800000,
      totalPaid: 800000,
      balanceAmount: 3116700,
      bookingDate: new Date(Date.now() - 5 * 86400000).toISOString(),
      reservationExpiryDate: new Date(Date.now() + 9 * 86400000).toISOString(),
      status: 'reserved',
      assignedStaffId: dealerId,
      assignedStaffName: 'Marcus Sterling',
      notes: 'Parkside frontage plot reserved with token deposit.',
      createdBy: dealerId,
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    }
  ];

  // Link active bookings to plots
  plots.find(p => p.id === 'plot_a_01')!.activeBookingId = 'bkg_01';
  plots.find(p => p.id === 'plot_a_03')!.activeBookingId = 'bkg_02';
  plots.find(p => p.id === 'plot_d_01')!.activeBookingId = 'bkg_03';
  plots.find(p => p.id === 'plot_c_07')!.activeBookingId = 'bkg_04';

  const payments: Payment[] = [
    {
      id: 'pay_01',
      receiptNumber: 'PV-REC-1001',
      bookingId: 'bkg_01',
      plotId: 'plot_a_01',
      plotNumber: 'A-01',
      customerId: 'cust_02',
      customerName: 'Elena Rostova',
      amount: 1500000,
      paymentDate: new Date(Date.now() - 25 * 86400000).toISOString(),
      paymentMethod: 'bank_transfer',
      referenceNumber: 'TXN-WIRE-99218',
      status: 'verified',
      notes: 'Initial booking token transfer',
      recordedBy: dealerId,
      recordedByName: 'Marcus Sterling',
      createdAt: new Date(Date.now() - 25 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 25 * 86400000).toISOString()
    },
    {
      id: 'pay_02',
      receiptNumber: 'PV-REC-1002',
      bookingId: 'bkg_01',
      plotId: 'plot_a_01',
      plotNumber: 'A-01',
      customerId: 'cust_02',
      customerName: 'Elena Rostova',
      amount: 5966700,
      paymentDate: new Date(Date.now() - 5 * 86400000).toISOString(),
      paymentMethod: 'bank_transfer',
      referenceNumber: 'TXN-WIRE-99882',
      status: 'verified',
      notes: 'Final balance clearing payment prior to sale registration',
      recordedBy: adminId,
      recordedByName: 'Victoria Vance',
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
      id: 'pay_03',
      receiptNumber: 'PV-REC-1003',
      bookingId: 'bkg_02',
      plotId: 'plot_a_03',
      plotNumber: 'A-03',
      customerId: 'cust_01',
      customerName: 'Rohan Sharma',
      amount: 1000000,
      paymentDate: new Date(Date.now() - 10 * 86400000).toISOString(),
      paymentMethod: 'upi',
      referenceNumber: 'UPI-REF-4820199',
      status: 'verified',
      notes: 'Advance reservation token',
      recordedBy: dealerId,
      recordedByName: 'Marcus Sterling',
      createdAt: new Date(Date.now() - 10 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 10 * 86400000).toISOString()
    },
    {
      id: 'pay_04',
      receiptNumber: 'PV-REC-1004',
      bookingId: 'bkg_03',
      plotId: 'plot_d_01',
      plotNumber: 'D-01',
      customerId: 'cust_03',
      customerName: 'Devin Chen',
      amount: 10500000,
      paymentDate: new Date(Date.now() - 18 * 86400000).toISOString(),
      paymentMethod: 'bank_transfer',
      referenceNumber: 'TXN-CHQ-772183',
      status: 'verified',
      notes: 'Full payment for commercial plot D-01',
      recordedBy: adminId,
      recordedByName: 'Victoria Vance',
      createdAt: new Date(Date.now() - 18 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 18 * 86400000).toISOString()
    },
    {
      id: 'pay_05',
      receiptNumber: 'PV-REC-1005',
      bookingId: 'bkg_04',
      plotId: 'plot_c_07',
      plotNumber: 'C-07',
      customerId: 'cust_05',
      customerName: 'Samuel Thorne',
      amount: 800000,
      paymentDate: new Date(Date.now() - 5 * 86400000).toISOString(),
      paymentMethod: 'cheque',
      referenceNumber: 'CHQ-002931-HDFC',
      status: 'verified',
      notes: 'Token reservation deposit',
      recordedBy: dealerId,
      recordedByName: 'Marcus Sterling',
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      updatedAt: new Date(Date.now() - 5 * 86400000).toISOString()
    }
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'log_01',
      actorId: adminId,
      actorName: 'Victoria Vance',
      actorRole: 'admin',
      action: 'PROJECT_INITIALIZED',
      entityType: 'project',
      entityId: projectId,
      details: 'Created master layout project Green Valley Township — Phase 1 with 32 vector-mapped plots',
      timestamp: new Date(Date.now() - 40 * 86400000).toISOString()
    },
    {
      id: 'log_02',
      actorId: dealerId,
      actorName: 'Marcus Sterling',
      actorRole: 'dealer',
      action: 'BOOKING_RESERVED',
      entityType: 'booking',
      entityId: 'bkg_02',
      details: 'Created reservation PV-BKG-1002 for Plot A-03 for customer Rohan Sharma with ₹10,00,000 token',
      timestamp: new Date(Date.now() - 10 * 86400000).toISOString()
    },
    {
      id: 'log_03',
      actorId: adminId,
      actorName: 'Victoria Vance',
      actorRole: 'admin',
      action: 'PAYMENT_RECORDED',
      entityType: 'payment',
      entityId: 'pay_02',
      details: 'Recorded final balance payment PV-REC-1002 of ₹59,66,700 for Plot A-01',
      timestamp: new Date(Date.now() - 5 * 86400000).toISOString()
    },
    {
      id: 'log_04',
      actorId: adminId,
      actorName: 'Victoria Vance',
      actorRole: 'admin',
      action: 'PLOT_MARKED_SOLD',
      entityType: 'plot',
      entityId: 'plot_a_01',
      details: 'Plot A-01 marked as SOLD following deed execution for Elena Rostova',
      timestamp: new Date(Date.now() - 5 * 86400000).toISOString()
    }
  ];

  const initialLayouts: MapLayout[] = [
    {
      id: 'layout_green_valley_master',
      name: 'Green Valley Township — Master Blueprint Layout',
      description: 'Master architectural colony blueprint for Sector 84, featuring arterial road networks, demarcated residential sectors, and commercial frontages.',
      projectId,
      projectName: 'Green Valley Township — Phase 1',
      mapImage: null,
      canvasWidth: 1000,
      canvasHeight: 700,
      scaleConfig: {
        pixelsPerFoot: 1.0,
        unit: 'sq_yd'
      },
      plots: plots.map(p => {
        let x = 100;
        let y = 70;
        let w = 80;
        let h = 90;
        if (p.geometry && p.geometry.points) {
          const pts = p.geometry.points.split(' ').map(pair => pair.split(',').map(Number));
          const xs = pts.map(pt => pt[0]).filter(n => !isNaN(n));
          const ys = pts.map(pt => pt[1]).filter(n => !isNaN(n));
          if (xs.length && ys.length) {
            x = Math.min(...xs);
            y = Math.min(...ys);
            w = Math.max(20, Math.max(...xs) - x);
            h = Math.max(20, Math.max(...ys) - y);
          }
        }
        return {
          id: `layout_plot_${p.id}`,
          plotId: p.id,
          plotNumber: p.plotNumber,
          sector: p.sector,
          geometry: {
            type: 'rect' as const,
            x,
            y,
            width: w,
            height: h
          },
          dimensions: {
            lengthFt: p.dimensions.lengthFt,
            widthFt: p.dimensions.widthFt
          },
          areaSqFt: p.areaSqFt,
          areaSqYd: p.areaSqYd,
          areaSqM: p.areaSqM,
          askingPrice: p.askingPrice,
          ratePerUnit: p.ratePerUnit,
          status: p.status,
          facing: p.facing,
          notes: p.notes
        };
      }),
      createdBy: adminId,
      updatedBy: adminId,
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  return {
    users,
    projects,
    plots,
    customers,
    enquiries,
    bookings,
    payments,
    auditLogs,
    layouts: initialLayouts,
    settings: DEFAULT_SETTINGS
  };
}

export class DatabaseEngine {
  private data: DatabaseSchema;
  private isLoaded = false;
  private lockPromise: Promise<void> = Promise.resolve();
  private dbFile: string;
  private dbTmpFile: string;
  private dbBakFile: string;
  private dataDir: string;

  constructor(customDbPath?: string, seedDemoData?: boolean) {
    this.dbFile = customDbPath || process.env.PLOTVIEW_DB_FILE || path.join(path.resolve(process.cwd(), 'data'), 'plotview-db.json');
    this.dataDir = path.dirname(this.dbFile);
    this.dbTmpFile = `${this.dbFile}.tmp`;
    this.dbBakFile = `${this.dbFile}.bak`;
    const shouldSeedDemo = seedDemoData !== undefined ? seedDemoData : !!customDbPath;
    this.data = createInitialSeed(shouldSeedDemo);
    this.init(shouldSeedDemo);
  }

  private init(shouldSeedDemo: boolean = false) {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }

      // 1. Primary DB file check
      if (fs.existsSync(this.dbFile)) {
        const raw = fs.readFileSync(this.dbFile, 'utf-8');
        if (raw && raw.trim().length > 0) {
          this.data = JSON.parse(raw);
          if (shouldSeedDemo && (!this.data.layouts || !Array.isArray(this.data.layouts) || this.data.layouts.length === 0)) {
            const seed = createInitialSeed(true);
            this.data.layouts = seed.layouts;
            this.saveSync();
          }
          if (!this.data.layouts) {
            this.data.layouts = [];
          }
          this.isLoaded = true;
          return;
        }
      }

      // 2. Recovery from backup file if primary was damaged or empty
      if (fs.existsSync(this.dbBakFile)) {
        const rawBak = fs.readFileSync(this.dbBakFile, 'utf-8');
        if (rawBak && rawBak.trim().length > 0) {
          console.warn('[PlotView DB] Primary database file damaged/empty; recovered successfully from backup.');
          this.data = JSON.parse(rawBak);
          this.saveSync();
          this.isLoaded = true;
          return;
        }
      }

      // 3. Recovery from temporary file if process crashed during atomic rename
      if (fs.existsSync(this.dbTmpFile)) {
        const rawTmp = fs.readFileSync(this.dbTmpFile, 'utf-8');
        if (rawTmp && rawTmp.trim().length > 0) {
          console.warn('[PlotView DB] Recovered uncommitted state from temporary write file.');
          this.data = JSON.parse(rawTmp);
          this.saveSync();
          this.isLoaded = true;
          return;
        }
      }

      // 4. Default to initial seed
      this.data = createInitialSeed(shouldSeedDemo);
      this.saveSync();
      this.isLoaded = true;
    } catch (err) {
      console.error('[PlotView DB] Failed to parse database file, attempting backup recovery or seeding:', err);
      try {
        if (fs.existsSync(this.dbBakFile)) {
          this.data = JSON.parse(fs.readFileSync(this.dbBakFile, 'utf-8'));
          this.saveSync();
          this.isLoaded = true;
          return;
        }
      } catch {}
      this.data = createInitialSeed(shouldSeedDemo);
      this.saveSync();
      this.isLoaded = true;
    }
  }

  private saveSync() {
    try {
      if (!fs.existsSync(this.dataDir)) {
        fs.mkdirSync(this.dataDir, { recursive: true });
      }

      const serialized = JSON.stringify(this.data, null, 2);
      fs.writeFileSync(this.dbTmpFile, serialized, 'utf-8');

      // Keep backup before replacing active file
      if (fs.existsSync(this.dbFile)) {
        try {
          fs.copyFileSync(this.dbFile, this.dbBakFile);
        } catch {}
      }

      // Atomic file replacement via rename
      fs.renameSync(this.dbTmpFile, this.dbFile);
    } catch (err) {
      console.error('[PlotView DB] Critical failure writing database file:', err);
      throw err;
    }
  }

  public reloadFromDisk(): void {
    if (fs.existsSync(this.dbFile)) {
      const raw = fs.readFileSync(this.dbFile, 'utf-8');
      this.data = JSON.parse(raw);
    }
  }

  public upgradeUserPassword(userId: string, newHash: string): void {
    const user = this.data.users.find(u => u.id === userId);
    if (user) {
      user.passwordHash = newHash;
      user.updatedAt = new Date().toISOString();
      this.saveSync();
    }
  }

  public syncPlotStatusToLayouts(plotId: string, plotNumber: string, status: PlotStatus, activeBookingId?: string): void {
    if (!this.data.layouts) return;
    for (const layout of this.data.layouts) {
      if (!layout.plots) continue;
      for (const lp of layout.plots) {
        if ((lp.plotId && lp.plotId === plotId) || (lp.plotNumber && plotNumber && lp.plotNumber.toLowerCase() === plotNumber.toLowerCase())) {
          lp.plotId = plotId;
          lp.status = status;
          lp.activeBookingId = activeBookingId;
        }
      }
    }
  }

  private async withLock<T>(fn: () => T | Promise<T>): Promise<T> {
    let releaseLock: () => void = () => {};
    const previousLock = this.lockPromise;
    this.lockPromise = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    await previousLock;

    // Snapshot state for atomic rollback if business logic or write fails
    const snapshot = JSON.stringify(this.data);

    try {
      const result = await fn();
      this.saveSync();
      return result;
    } catch (err) {
      // Revert in-memory state on failed transaction (ACID rollback)
      this.data = JSON.parse(snapshot);
      throw err;
    } finally {
      releaseLock();
    }
  }

  // Auth & Users
  getUsers(): User[] {
    return this.data.users.map(({ passwordHash, ...u }) => u as unknown as User);
  }

  getUserById(id: string): User | undefined {
    const user = this.data.users.find(u => u.id === id);
    if (!user) return undefined;
    const { passwordHash, ...safeUser } = user;
    return safeUser as unknown as User;
  }

  getUserByEmail(email: string): User | undefined {
    const user = this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) return undefined;
    const { passwordHash, ...safeUser } = user;
    return safeUser as unknown as User;
  }

  getUserByEmailWithPassword(email: string): User | undefined {
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  async createUser(actor: { id: string; name: string; role: UserRole }, user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    return this.withLock(() => {
      const existing = this.data.users.find(u => u.email.toLowerCase() === user.email.toLowerCase());
      if (existing) {
        throw new Error('User with this email already exists');
      }

      const newUser: User = {
        ...user,
        id: generateId('usr'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this.data.users.push(newUser);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'USER_CREATED',
        entityType: 'user',
        entityId: newUser.id,
        details: `Created new user ${newUser.name} (${newUser.email}) with role ${newUser.role}`,
        timestamp: new Date().toISOString()
      });

      const { passwordHash, ...safe } = newUser;
      return safe as unknown as User;
    });
  }

  async updateUserRole(actor: { id: string; name: string; role: UserRole }, userId: string, newRole: UserRole): Promise<User> {
    return this.withLock(() => {
      const user = this.data.users.find(u => u.id === userId);
      if (!user) throw new Error('User not found');

      const oldRole = user.role;
      user.role = newRole;
      user.updatedAt = new Date().toISOString();

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'USER_ROLE_UPDATED',
        entityType: 'user',
        entityId: user.id,
        details: `Changed role of ${user.name} from ${oldRole} to ${newRole}`,
        timestamp: new Date().toISOString()
      });

      const { passwordHash, ...safe } = user;
      return safe as unknown as User;
    });
  }

  // Projects
  getProjects(): Project[] {
    return this.data.projects;
  }

  getProjectById(id: string): Project | undefined {
    return this.data.projects.find(p => p.id === id);
  }

  async createProject(actor: { id: string; name: string; role: UserRole }, proj: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project> {
    return this.withLock(() => {
      const newProj: Project = {
        ...proj,
        id: generateId('proj'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      this.data.projects.push(newProj);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PROJECT_CREATED',
        entityType: 'project',
        entityId: newProj.id,
        details: `Created project layout "${newProj.name}" (${newProj.code})`,
        timestamp: new Date().toISOString()
      });

      return newProj;
    });
  }

  // Plots
  getPlots(projectId?: string): Plot[] {
    let result = this.data.plots.filter(p => !p.isArchived);
    if (projectId) {
      result = result.filter(p => p.projectId === projectId);
    }
    return result;
  }

  getAllPlotsWithArchived(projectId?: string): Plot[] {
    let result = this.data.plots;
    if (projectId) {
      result = result.filter(p => p.projectId === projectId);
    }
    return result;
  }

  getPlotById(id: string): Plot | undefined {
    return this.data.plots.find(p => p.id === id);
  }

  async createPlot(actor: { id: string; name: string; role: UserRole }, plotData: Omit<Plot, 'id' | 'isArchived' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>): Promise<Plot> {
    return this.withLock(() => {
      // Check duplicate plot number in project
      const duplicate = this.data.plots.find(
        p => p.projectId === plotData.projectId && p.plotNumber.toLowerCase() === plotData.plotNumber.toLowerCase() && !p.isArchived
      );
      if (duplicate) {
        throw new Error(`Plot with number "${plotData.plotNumber}" already exists in this project`);
      }

      const newPlot: Plot = {
        ...plotData,
        id: generateId('plot'),
        isArchived: false,
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this.data.plots.push(newPlot);

      // Update project totalPlots count
      const proj = this.data.projects.find(p => p.id === newPlot.projectId);
      if (proj) {
        proj.totalPlots = this.data.plots.filter(p => p.projectId === proj.id && !p.isArchived).length;
      }

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PLOT_CREATED',
        entityType: 'plot',
        entityId: newPlot.id,
        details: `Created Plot ${newPlot.plotNumber} in Sector ${newPlot.sector} (${newPlot.areaSqYd} sq yd, price ₹${newPlot.askingPrice})`,
        timestamp: new Date().toISOString()
      });

      return newPlot;
    });
  }

  async updatePlot(actor: { id: string; name: string; role: UserRole }, plotId: string, updates: Partial<Plot>): Promise<Plot> {
    return this.withLock(() => {
      const plot = this.data.plots.find(p => p.id === plotId);
      if (!plot) throw new Error('Plot not found');

      // Check duplicate plot number if changing
      if (updates.plotNumber && updates.plotNumber.toLowerCase() !== plot.plotNumber.toLowerCase()) {
        const dup = this.data.plots.find(
          p => p.id !== plotId && p.projectId === plot.projectId && p.plotNumber.toLowerCase() === updates.plotNumber!.toLowerCase() && !p.isArchived
        );
        if (dup) throw new Error(`Another plot with number "${updates.plotNumber}" already exists in this project`);
      }

      Object.assign(plot, updates, {
        updatedBy: actor.id,
        updatedAt: new Date().toISOString()
      });

      this.syncPlotStatusToLayouts(plot.id, plot.plotNumber, plot.status, plot.activeBookingId);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PLOT_UPDATED',
        entityType: 'plot',
        entityId: plot.id,
        details: `Updated details for Plot ${plot.plotNumber} (Status: ${plot.status}, Price: ₹${plot.askingPrice})`,
        timestamp: new Date().toISOString()
      });

      return plot;
    });
  }

  async archivePlot(actor: { id: string; name: string; role: UserRole }, plotId: string): Promise<Plot> {
    return this.withLock(() => {
      const plot = this.data.plots.find(p => p.id === plotId);
      if (!plot) throw new Error('Plot not found');

      if (plot.status === 'reserved' || plot.status === 'sold') {
        throw new Error(`Cannot archive plot in ${plot.status.toUpperCase()} state. Please release or cancel active bookings first.`);
      }

      plot.isArchived = true;
      plot.updatedBy = actor.id;
      plot.updatedAt = new Date().toISOString();

      const proj = this.data.projects.find(p => p.id === plot.projectId);
      if (proj) {
        proj.totalPlots = this.data.plots.filter(p => p.projectId === proj.id && !p.isArchived).length;
      }

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PLOT_ARCHIVED',
        entityType: 'plot',
        entityId: plot.id,
        details: `Archived Plot ${plot.plotNumber}`,
        timestamp: new Date().toISOString()
      });

      return plot;
    });
  }

  // Customers
  getCustomers(): Customer[] {
    return this.data.customers;
  }

  getCustomerById(id: string): Customer | undefined {
    return this.data.customers.find(c => c.id === id);
  }

  async createCustomer(actor: { id: string; name: string; role: UserRole }, customerData: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer> {
    return this.withLock(() => {
      const newCust: Customer = {
        ...customerData,
        id: generateId('cust'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this.data.customers.push(newCust);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'CUSTOMER_CREATED',
        entityType: 'customer',
        entityId: newCust.id,
        details: `Added new customer ${newCust.name} (Phone: ${newCust.phone})`,
        timestamp: new Date().toISOString()
      });

      return newCust;
    });
  }

  async updateCustomer(actor: { id: string; name: string; role: UserRole }, customerId: string, updates: Partial<Customer>): Promise<Customer> {
    return this.withLock(() => {
      const cust = this.data.customers.find(c => c.id === customerId);
      if (!cust) throw new Error('Customer not found');

      Object.assign(cust, updates, { updatedAt: new Date().toISOString() });

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'CUSTOMER_UPDATED',
        entityType: 'customer',
        entityId: cust.id,
        details: `Updated customer information for ${cust.name}`,
        timestamp: new Date().toISOString()
      });

      return cust;
    });
  }

  // Enquiries
  getEnquiries(projectId?: string): Enquiry[] {
    let result = this.data.enquiries;
    if (projectId) result = result.filter(e => e.projectId === projectId);
    return result;
  }

  async createEnquiry(actor: { id: string; name: string; role: UserRole }, enquiryData: Omit<Enquiry, 'id' | 'createdAt' | 'updatedAt'>): Promise<Enquiry> {
    return this.withLock(() => {
      const newEnq: Enquiry = {
        ...enquiryData,
        id: generateId('enq'),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this.data.enquiries.unshift(newEnq);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ENQUIRY_CREATED',
        entityType: 'enquiry',
        entityId: newEnq.id,
        details: `Logged enquiry from ${newEnq.customerName} for Plot ${newEnq.plotNumber || 'Unassigned'} (Stage: ${newEnq.stage})`,
        timestamp: new Date().toISOString()
      });

      return newEnq;
    });
  }

  async updateEnquiryStage(actor: { id: string; name: string; role: UserRole }, enquiryId: string, stage: Enquiry['stage'], notes?: string): Promise<Enquiry> {
    return this.withLock(() => {
      const enq = this.data.enquiries.find(e => e.id === enquiryId);
      if (!enq) throw new Error('Enquiry not found');

      enq.stage = stage;
      if (notes) enq.notes = `${enq.notes}\n[${new Date().toISOString().split('T')[0]}]: ${notes}`;
      enq.updatedAt = new Date().toISOString();

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'ENQUIRY_STAGE_CHANGED',
        entityType: 'enquiry',
        entityId: enq.id,
        details: `Updated enquiry stage for ${enq.customerName} to "${stage}"`,
        timestamp: new Date().toISOString()
      });

      return enq;
    });
  }

  // Bookings & Transactions
  getBookings(projectId?: string): Booking[] {
    let result = this.data.bookings;
    if (projectId) result = result.filter(b => b.projectId === projectId);
    return result;
  }

  getBookingById(id: string): Booking | undefined {
    return this.data.bookings.find(b => b.id === id);
  }

  /**
   * CRITICAL ATOMIC RESERVATION TRANSACTION
   * Checks plot status under mutex lock to strictly prevent double-booking.
   * If available -> sets plot to 'reserved', generates booking record, updates balances.
   */
  async createReservation(
    actor: { id: string; name: string; role: UserRole },
    params: {
      plotId: string;
      customerId: string;
      agreedPrice?: number;
      tokenAmount?: number;
      validityDays?: number;
      notes?: string;
    }
  ): Promise<{ booking: Booking; plot: Plot }> {
    return this.withLock(() => {
      const plot = this.data.plots.find(p => p.id === params.plotId);
      if (!plot) {
        throw new Error(`Plot not found: ${params.plotId}`);
      }

      // Mandatory Rule 1 & 2: A sold plot cannot be booked; no conflicting active reservations!
      if (plot.status === 'sold') {
        throw new Error(`Conflict: Plot ${plot.plotNumber} is already SOLD and cannot be booked.`);
      }
      if (plot.status === 'reserved') {
        throw new Error(`Conflict: Plot ${plot.plotNumber} is currently RESERVED by another client.`);
      }
      if (plot.status === 'blocked') {
        throw new Error(`Conflict: Plot ${plot.plotNumber} is marked as BLOCKED / unavailable.`);
      }

      const customer = this.data.customers.find(c => c.id === params.customerId);
      if (!customer) {
        throw new Error(`Customer record not found`);
      }

      const price = Number(params.agreedPrice || plot.askingPrice);
      const token = Number(params.tokenAmount || 0);
      if (price <= 0) {
        throw new Error(`Agreed price must be greater than zero`);
      }
      if (token < 0 || token > price) {
        throw new Error(`Token amount cannot be negative or exceed agreed price`);
      }

      const validityDays = params.validityDays || this.data.settings.defaultReservationValidityDays || 14;
      const expiryDate = new Date(Date.now() + validityDays * 86400000).toISOString();

      const bookingIndex = this.data.bookings.length + 1001;
      const bookingNumber = `${this.data.settings.bookingPrefix}${bookingIndex}`;

      const newBooking: Booking = {
        id: generateId('bkg'),
        bookingNumber,
        plotId: plot.id,
        plotNumber: plot.plotNumber,
        projectId: plot.projectId,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerEmail: customer.email,
        agreedPrice: price,
        tokenAmount: token,
        totalPaid: token,
        balanceAmount: price - token,
        bookingDate: new Date().toISOString(),
        reservationExpiryDate: expiryDate,
        status: 'reserved',
        assignedStaffId: actor.id,
        assignedStaffName: actor.name,
        notes: params.notes,
        createdBy: actor.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Atomic plot update
      plot.status = 'reserved';
      plot.activeBookingId = newBooking.id;
      plot.updatedBy = actor.id;
      plot.updatedAt = new Date().toISOString();

      this.syncPlotStatusToLayouts(plot.id, plot.plotNumber, 'reserved', newBooking.id);

      this.data.bookings.unshift(newBooking);

      // If token amount > 0, generate initial token payment record
      if (token > 0) {
        const payIndex = this.data.payments.length + 1001;
        const receiptNumber = `${this.data.settings.receiptPrefix}${payIndex}`;
        const tokenPayment: Payment = {
          id: generateId('pay'),
          receiptNumber,
          bookingId: newBooking.id,
          plotId: plot.id,
          plotNumber: plot.plotNumber,
          customerId: customer.id,
          customerName: customer.name,
          amount: token,
          paymentDate: new Date().toISOString(),
          paymentMethod: 'bank_transfer',
          referenceNumber: `TOKEN-${Date.now().toString(36).toUpperCase()}`,
          status: 'verified',
          notes: 'Initial Reservation Token Deposit',
          recordedBy: actor.id,
          recordedByName: actor.name,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        this.data.payments.unshift(tokenPayment);
      }

      // Audit Log
      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'BOOKING_RESERVED',
        entityType: 'booking',
        entityId: newBooking.id,
        details: `Reserved Plot ${plot.plotNumber} for customer ${customer.name} (Agreed: ₹${price}, Token: ₹${token}, Expires: ${expiryDate.split('T')[0]})`,
        timestamp: new Date().toISOString()
      });

      return { booking: newBooking, plot };
    });
  }

  /**
   * CANCEL OR RELEASE RESERVATION
   * Preserves booking history! Plot returns to 'available'. Payments remain logged.
   */
  async cancelReservation(
    actor: { id: string; name: string; role: UserRole },
    bookingId: string,
    reason: string
  ): Promise<{ booking: Booking; plot: Plot }> {
    return this.withLock(() => {
      const booking = this.data.bookings.find(b => b.id === bookingId);
      if (!booking) throw new Error('Booking not found');

      if (booking.status === 'sold') {
        throw new Error('Cannot cancel a completed sale booking directly. Use deed cancellation workflow.');
      }
      if (booking.status === 'cancelled') {
        throw new Error('Booking is already cancelled');
      }

      const plot = this.data.plots.find(p => p.id === booking.plotId);
      if (!plot) throw new Error('Associated plot not found');

      booking.status = 'cancelled';
      booking.notes = `${booking.notes || ''}\n[CANCELLED by ${actor.name} on ${new Date().toISOString().split('T')[0]}]: ${reason}`;
      booking.updatedAt = new Date().toISOString();

      // Return plot to available
      plot.status = 'available';
      plot.activeBookingId = undefined;
      plot.updatedBy = actor.id;
      plot.updatedAt = new Date().toISOString();

      this.syncPlotStatusToLayouts(plot.id, plot.plotNumber, 'available', undefined);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'BOOKING_CANCELLED',
        entityType: 'booking',
        entityId: booking.id,
        details: `Cancelled reservation ${booking.bookingNumber} for Plot ${plot.plotNumber}. Reason: ${reason}. Historical payments preserved.`,
        timestamp: new Date().toISOString()
      });

      return { booking, plot };
    });
  }

  /**
   * COMPLETE SALE WORKFLOW
   * Enforces verified authorization before marking plot as SOLD.
   */
  async completeSale(
    actor: { id: string; name: string; role: UserRole },
    bookingId: string,
    notes?: string
  ): Promise<{ booking: Booking; plot: Plot }> {
    return this.withLock(() => {
      const booking = this.data.bookings.find(b => b.id === bookingId);
      if (!booking) throw new Error('Booking not found');

      if (booking.status === 'sold') {
        throw new Error('Booking is already marked as SOLD');
      }
      if (booking.status === 'cancelled') {
        throw new Error('Cannot complete sale on a CANCELLED booking');
      }
      if (booking.status !== 'reserved') {
        throw new Error(`Cannot complete sale: Only active RESERVED bookings can be finalized (current status: ${booking.status})`);
      }

      const plot = this.data.plots.find(p => p.id === booking.plotId);
      if (!plot) throw new Error('Associated plot not found');

      booking.status = 'sold';
      if (notes) booking.notes = `${booking.notes || ''}\n[SALE COMPLETED by ${actor.name} on ${new Date().toISOString().split('T')[0]}]: ${notes}`;
      booking.updatedAt = new Date().toISOString();

      plot.status = 'sold';
      plot.activeBookingId = booking.id;
      plot.updatedBy = actor.id;
      plot.updatedAt = new Date().toISOString();

      this.syncPlotStatusToLayouts(plot.id, plot.plotNumber, 'sold', booking.id);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PLOT_MARKED_SOLD',
        entityType: 'plot',
        entityId: plot.id,
        details: `Completed sale deed workflow for Plot ${plot.plotNumber} to ${booking.customerName} (Agreed Price: ₹${booking.agreedPrice}, Total Paid: ₹${booking.totalPaid})`,
        timestamp: new Date().toISOString()
      });

      return { booking, plot };
    });
  }

  // Payments & Receipts
  getPayments(bookingId?: string): Payment[] {
    let result = this.data.payments;
    if (bookingId) result = result.filter(p => p.bookingId === bookingId);
    return result;
  }

  getPaymentById(id: string): Payment | undefined {
    return this.data.payments.find(p => p.id === id);
  }

  async recordPayment(
    actor: { id: string; name: string; role: UserRole },
    params: {
      bookingId: string;
      amount: number;
      paymentDate: string;
      paymentMethod: Payment['paymentMethod'];
      referenceNumber: string;
      notes?: string;
    }
  ): Promise<{ payment: Payment; booking: Booking }> {
    return this.withLock(() => {
      const booking = this.data.bookings.find(b => b.id === params.bookingId);
      if (!booking) throw new Error('Booking not found');

      // Reject payments on cancelled bookings
      if (booking.status === 'cancelled') {
        throw new Error('Cannot record payment for a CANCELLED booking');
      }

      const amount = Math.round(Number(params.amount) * 100) / 100;
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Payment amount must be greater than zero');
      }

      // Overpayment guard
      if (amount > booking.balanceAmount + 0.001) {
        throw new Error(`Payment amount (₹${amount}) exceeds the remaining balance (₹${booking.balanceAmount})`);
      }

      const ref = (params.referenceNumber || '').trim();
      if (!ref) {
        throw new Error('Payment reference identifier is required');
      }

      // Duplicate payment submission prevention
      const existingRef = this.data.payments.find(
        p => p.status === 'verified' && p.referenceNumber.toLowerCase() === ref.toLowerCase()
      );
      if (existingRef) {
        throw new Error(`Duplicate payment rejected: Reference number "${ref}" is already recorded on receipt ${existingRef.receiptNumber}`);
      }

      const payIndex = this.data.payments.length + 1001;
      const receiptNumber = `${this.data.settings.receiptPrefix}${payIndex}`;

      const newPayment: Payment = {
        id: generateId('pay'),
        receiptNumber,
        bookingId: booking.id,
        plotId: booking.plotId,
        plotNumber: booking.plotNumber,
        customerId: booking.customerId,
        customerName: booking.customerName,
        amount,
        paymentDate: params.paymentDate || new Date().toISOString(),
        paymentMethod: params.paymentMethod,
        referenceNumber: ref,
        status: 'verified',
        notes: params.notes,
        recordedBy: actor.id,
        recordedByName: actor.name,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this.data.payments.unshift(newPayment);

      // Decimal-safe recalculation of booking totalPaid and balance
      const verifiedPayments = this.data.payments.filter(
        p => p.bookingId === booking.id && p.status === 'verified'
      );
      const totalPaidSum = verifiedPayments.reduce((sum, p) => sum + p.amount, 0);
      booking.totalPaid = Math.round(totalPaidSum * 100) / 100;
      booking.balanceAmount = Math.max(0, Math.round((booking.agreedPrice - booking.totalPaid) * 100) / 100);
      booking.updatedAt = new Date().toISOString();

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PAYMENT_RECORDED',
        entityType: 'payment',
        entityId: newPayment.id,
        details: `Recorded payment receipt ${receiptNumber} of ₹${amount} via ${params.paymentMethod} (Ref: ${ref}) for Plot ${booking.plotNumber}. Remaining Balance: ₹${booking.balanceAmount}`,
        timestamp: new Date().toISOString()
      });

      return { payment: newPayment, booking };
    });
  }

  async reversePayment(
    actor: { id: string; name: string; role: UserRole },
    paymentId: string,
    reason: string
  ): Promise<{ payment: Payment; booking: Booking }> {
    return this.withLock(() => {
      const payment = this.data.payments.find(p => p.id === paymentId);
      if (!payment) throw new Error('Payment not found');

      if (payment.status === 'reversed') {
        throw new Error('Payment is already reversed');
      }

      if (!reason || !reason.trim()) {
        throw new Error('Reversal reason is required for accounting audit');
      }

      const booking = this.data.bookings.find(b => b.id === payment.bookingId);
      if (!booking) throw new Error('Associated booking not found');

      payment.status = 'reversed';
      payment.reversalReason = reason.trim();
      payment.updatedAt = new Date().toISOString();

      // Recalculate with decimal safety
      const verifiedPayments = this.data.payments.filter(
        p => p.bookingId === booking.id && p.status === 'verified'
      );
      const totalPaidSum = verifiedPayments.reduce((sum, p) => sum + p.amount, 0);
      booking.totalPaid = Math.round(totalPaidSum * 100) / 100;
      booking.balanceAmount = Math.max(0, Math.round((booking.agreedPrice - booking.totalPaid) * 100) / 100);
      booking.updatedAt = new Date().toISOString();

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'PAYMENT_REVERSED',
        entityType: 'payment',
        entityId: payment.id,
        details: `Reversed payment receipt ${payment.receiptNumber} (₹${payment.amount}). Reason: ${reason}. Updated booking balance: ₹${booking.balanceAmount}`,
        timestamp: new Date().toISOString()
      });

      return { payment, booking };
    });
  }

  // Audit Logs
  getAuditLogs(limit = 100): AuditLog[] {
    return this.data.auditLogs.slice(0, limit);
  }

  // Settings
  getSettings(): SystemSettings {
    return this.data.settings;
  }

  async updateSettings(actor: { id: string; name: string; role: UserRole }, updates: Partial<SystemSettings>): Promise<SystemSettings> {
    return this.withLock(() => {
      Object.assign(this.data.settings, updates);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'SETTINGS_UPDATED',
        entityType: 'setting',
        entityId: 'global_settings',
        details: `System configuration preferences updated by ${actor.name}`,
        timestamp: new Date().toISOString()
      });

      return this.data.settings;
    });
  }

  // ================= MAP STUDIO LAYOUTS =================
  getLayouts(projectId?: string): MapLayout[] {
    if (!this.data.layouts) this.data.layouts = [];
    let list = this.data.layouts;
    if (projectId) {
      list = list.filter(l => l.projectId === projectId);
    }
    // Synchronize plot statuses with live authoritative plot records
    return list.map(layout => {
      const updatedPlots = (layout.plots || []).map(lp => {
        const livePlot = this.data.plots.find(
          p => (lp.plotId && p.id === lp.plotId) || (p.plotNumber && lp.plotNumber && p.plotNumber.toLowerCase() === lp.plotNumber.toLowerCase())
        );
        if (livePlot) {
          return {
            ...lp,
            plotId: livePlot.id,
            status: livePlot.status,
            askingPrice: livePlot.askingPrice,
            activeBookingId: livePlot.activeBookingId
          };
        }
        return lp;
      });
      return {
        ...layout,
        colony: layout.colony || layout.projectName || 'Green Valley',
        plots: updatedPlots
      };
    });
  }

  getLayoutById(id: string): MapLayout | undefined {
    if (!this.data.layouts) this.data.layouts = [];
    const layout = this.data.layouts.find(l => l.id === id);
    if (!layout) return undefined;
    const updatedPlots = (layout.plots || []).map(lp => {
      const livePlot = this.data.plots.find(
        p => (lp.plotId && p.id === lp.plotId) || (p.plotNumber && lp.plotNumber && p.plotNumber.toLowerCase() === lp.plotNumber.toLowerCase())
      );
      if (livePlot) {
        return {
          ...lp,
          plotId: livePlot.id,
          status: livePlot.status,
          askingPrice: livePlot.askingPrice,
          activeBookingId: livePlot.activeBookingId
        };
      }
      return lp;
    });
    return {
      ...layout,
      colony: layout.colony || layout.projectName || 'Green Valley',
      plots: updatedPlots
    };
  }

  async createLayout(
    actor: { id: string; name: string; role: UserRole },
    layoutData: Omit<MapLayout, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
  ): Promise<MapLayout> {
    return this.withLock(() => {
      if (!this.data.layouts) this.data.layouts = [];
      const id = generateId('layout');
      const now = new Date().toISOString();

      const project = this.data.projects.find(p => p.id === layoutData.projectId);
      const newLayout: MapLayout = {
        ...layoutData,
        id,
        name: layoutData.name.trim(),
        colony: layoutData.colony ? layoutData.colony.trim() : (project ? project.name : 'Main Colony'),
        projectName: project ? project.name : layoutData.projectName || 'Default Project',
        plots: layoutData.plots || [],
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now
      };

      this.data.layouts.unshift(newLayout);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'LAYOUT_CREATED',
        entityType: 'layout',
        entityId: newLayout.id,
        details: `Created Map Studio layout "${newLayout.name}" for colony "${newLayout.colony}" with ${newLayout.plots.length} demarcated plots`,
        timestamp: now
      });

      return newLayout;
    });
  }

  async updateLayout(
    actor: { id: string; name: string; role: UserRole },
    id: string,
    updates: Partial<MapLayout>
  ): Promise<MapLayout> {
    return this.withLock(() => {
      if (!this.data.layouts) this.data.layouts = [];
      const layout = this.data.layouts.find(l => l.id === id);
      if (!layout) {
        throw new Error(`Layout not found: ${id}`);
      }

      const now = new Date().toISOString();

      // Guard: preserve authoritative booked ('reserved' / 'sold') or unavailable ('blocked') status
      if (updates.plots && Array.isArray(updates.plots)) {
        for (const lp of updates.plots) {
          const live = this.data.plots.find(
            p => (lp.plotId && p.id === lp.plotId) || (p.plotNumber && lp.plotNumber && p.plotNumber.toLowerCase() === lp.plotNumber.toLowerCase())
          );
          if (live && live.status !== 'available' && lp.status === 'available') {
            // Prevent Map Studio from silently reverting booked / unavailable status back to available
            lp.status = live.status;
            lp.activeBookingId = live.activeBookingId;
          } else if (live && lp.status && lp.status !== live.status) {
            // If user explicitly updated status in Map Studio inspector (e.g. marked as blocked)
            live.status = lp.status;
            live.updatedAt = now;
          }
        }
      }

      Object.assign(layout, updates, {
        updatedBy: actor.id,
        updatedAt: now
      });

      if (updates.colony) {
        layout.colony = updates.colony.trim();
      }

      if (updates.projectId) {
        const project = this.data.projects.find(p => p.id === updates.projectId);
        if (project) layout.projectName = project.name;
      }

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'LAYOUT_UPDATED',
        entityType: 'layout',
        entityId: layout.id,
        details: `Updated Map Studio layout "${layout.name}" (Colony: ${layout.colony || 'N/A'}, ${layout.plots.length} plots total)`,
        timestamp: now
      });

      return layout;
    });
  }

  async deleteLayout(actor: { id: string; name: string; role: UserRole }, id: string): Promise<boolean> {
    return this.withLock(() => {
      if (!this.data.layouts) this.data.layouts = [];
      const index = this.data.layouts.findIndex(l => l.id === id);
      if (index === -1) {
        throw new Error(`Layout not found: ${id}`);
      }

      const deleted = this.data.layouts.splice(index, 1)[0];

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'LAYOUT_DELETED',
        entityType: 'layout',
        entityId: id,
        details: `Deleted Map Studio layout "${deleted.name}"`,
        timestamp: new Date().toISOString()
      });

      return true;
    });
  }

  async duplicateLayout(actor: { id: string; name: string; role: UserRole }, id: string): Promise<MapLayout> {
    return this.withLock(() => {
      if (!this.data.layouts) this.data.layouts = [];
      const source = this.data.layouts.find(l => l.id === id);
      if (!source) {
        throw new Error(`Layout not found: ${id}`);
      }

      const newId = generateId('layout');
      const now = new Date().toISOString();

      const duplicated: MapLayout = {
        ...JSON.parse(JSON.stringify(source)),
        id: newId,
        name: `${source.name} (Copy)`,
        createdBy: actor.id,
        updatedBy: actor.id,
        createdAt: now,
        updatedAt: now
      };

      this.data.layouts.unshift(duplicated);

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'LAYOUT_DUPLICATED',
        entityType: 'layout',
        entityId: newId,
        details: `Duplicated layout "${source.name}" to "${duplicated.name}"`,
        timestamp: now
      });

      return duplicated;
    });
  }

  async syncLayoutPlotsWithInventory(
    actor: { id: string; name: string; role: UserRole },
    layoutId: string
  ): Promise<{ layout: MapLayout; createdCount: number; updatedCount: number }> {
    return this.withLock(() => {
      if (!this.data.layouts) this.data.layouts = [];
      const layout = this.data.layouts.find(l => l.id === layoutId);
      if (!layout) throw new Error(`Layout not found: ${layoutId}`);

      let createdCount = 0;
      let updatedCount = 0;

      for (const layoutPlot of layout.plots) {
        const existingPlot = this.data.plots.find(
          p => (layoutPlot.plotId && p.id === layoutPlot.plotId) ||
               (p.projectId === layout.projectId && p.plotNumber.toLowerCase() === layoutPlot.plotNumber.toLowerCase() && !p.isArchived)
        );

        if (existingPlot) {
          existingPlot.sector = layoutPlot.sector || existingPlot.sector;
          existingPlot.dimensions = layoutPlot.dimensions || existingPlot.dimensions;
          existingPlot.areaSqFt = layoutPlot.areaSqFt || existingPlot.areaSqFt;
          existingPlot.areaSqYd = layoutPlot.areaSqYd || existingPlot.areaSqYd;
          if (layoutPlot.askingPrice) existingPlot.askingPrice = layoutPlot.askingPrice;
          if (layoutPlot.ratePerUnit) existingPlot.ratePerUnit = layoutPlot.ratePerUnit;
          if (layoutPlot.facing) existingPlot.facing = layoutPlot.facing;

          if (layoutPlot.geometry.type === 'polygon' && layoutPlot.geometry.points) {
            existingPlot.geometry = { type: 'polygon', points: layoutPlot.geometry.points };
          } else if (layoutPlot.geometry.type === 'rect') {
            const { x = 0, y = 0, width = 80, height = 60 } = layoutPlot.geometry;
            existingPlot.geometry = {
              type: 'polygon',
              points: `${x},${y} ${x + width},${y} ${x + width},${y + height} ${x},${y + height}`
            };
          }

          existingPlot.updatedBy = actor.id;
          existingPlot.updatedAt = new Date().toISOString();
          layoutPlot.plotId = existingPlot.id;
          layoutPlot.status = existingPlot.status;
          updatedCount++;
        } else {
          const newPlotId = generateId('plot');
          let geomPoints = '';
          if (layoutPlot.geometry.type === 'polygon' && layoutPlot.geometry.points) {
            geomPoints = layoutPlot.geometry.points;
          } else {
            const { x = 0, y = 0, width = 80, height = 60 } = layoutPlot.geometry;
            geomPoints = `${x},${y} ${x + width},${y} ${x + width},${y + height} ${x},${y + height}`;
          }

          const newPlot: Plot = {
            id: newPlotId,
            plotNumber: layoutPlot.plotNumber,
            projectId: layout.projectId,
            sector: layoutPlot.sector || layout.projectName || 'Green Valley',
            dimensions: layoutPlot.dimensions || { lengthFt: 50, widthFt: 30 },
            areaSqFt: layoutPlot.areaSqFt || 1500,
            areaSqYd: layoutPlot.areaSqYd || 166.7,
            areaSqM: Math.round(((layoutPlot.areaSqFt || 1500) / 10.7639) * 10) / 10,
            displayUnit: 'sq_yd',
            askingPrice: layoutPlot.askingPrice || 5000000,
            ratePerUnit: layoutPlot.ratePerUnit || 30000,
            status: layoutPlot.status || 'available',
            facing: layoutPlot.facing || 'North',
            geometry: { type: 'polygon', points: geomPoints },
            notes: layoutPlot.notes || `Created via Map Studio (${layout.name})`,
            isArchived: false,
            createdBy: actor.id,
            updatedBy: actor.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };

          this.data.plots.push(newPlot);
          layoutPlot.plotId = newPlot.id;
          createdCount++;
        }
      }

      const proj = this.data.projects.find(p => p.id === layout.projectId);
      if (proj) {
        proj.totalPlots = this.data.plots.filter(p => p.projectId === proj.id && !p.isArchived).length;
      }

      layout.updatedBy = actor.id;
      layout.updatedAt = new Date().toISOString();

      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'LAYOUT_SYNCED_INVENTORY',
        entityType: 'layout',
        entityId: layout.id,
        details: `Synchronized layout "${layout.name}" to inventory: ${createdCount} created, ${updatedCount} updated`,
        timestamp: new Date().toISOString()
      });

      return { layout, createdCount, updatedCount };
    });
  }

  // Reset to clean database
  async resetToDemoData(actor: { id: string; name: string; role: UserRole }): Promise<void> {
    return this.withLock(() => {
      this.data = createInitialSeed(false);
      this.data.auditLogs.unshift({
        id: generateId('log'),
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'DEMO_DATA_CLEARED',
        entityType: 'setting',
        entityId: 'system',
        details: `Cleared demo plots, layouts, and bookings. Initialized clean inventory.`,
        timestamp: new Date().toISOString()
      });
    });
  }
}

export const db = new DatabaseEngine();
