export type UserRole = 'admin' | 'dealer' | 'customer';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string; // SHA-256 with salt
  role: UserRole;
  phone?: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export type MeasurementUnit = 'sq_ft' | 'sq_yd' | 'sq_m';
export type PlotStatus = 'available' | 'reserved' | 'sold' | 'blocked';
export type FacingDirection = 'North' | 'South' | 'East' | 'West' | 'North-East' | 'North-West' | 'South-East' | 'South-West' | 'Corner' | 'Commercial Front';

export interface PlotGeometry {
  type: 'polygon' | 'rect';
  points?: string; // e.g. "120,50 200,50 200,110 120,110"
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface Plot {
  id: string;
  plotNumber: string;
  projectId: string;
  sector: string;
  dimensions: {
    lengthFt: number;
    widthFt: number;
  };
  areaSqFt: number;
  areaSqYd: number; // 1 Sq Yd (Gaj) = 9 Sq Ft
  areaSqM: number;  // 1 Sq M = 10.7639104167 Sq Ft
  displayUnit: MeasurementUnit;
  askingPrice: number;
  ratePerUnit: number;
  status: PlotStatus;
  facing: FacingDirection;
  geometry: PlotGeometry;
  notes?: string;
  isArchived: boolean;
  activeBookingId?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  code: string;
  description: string;
  location: string;
  totalAreaSqFt: number;
  unit: MeasurementUnit;
  baseRatePerUnit: number;
  totalPlots: number;
  svgLayoutWidth: number;
  svgLayoutHeight: number;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  enquirySource: 'Walk-in' | 'Website' | 'Referral' | 'Phone' | 'Exhibition' | 'Campaign';
  interestedPlotId?: string;
  assignedStaffId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type EnquiryStage = 'new' | 'contacted' | 'visit_scheduled' | 'negotiation' | 'converted' | 'closed_lost';

export interface Enquiry {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  projectId: string;
  plotId?: string;
  plotNumber?: string;
  stage: EnquiryStage;
  followUpDate?: string;
  notes: string;
  assignedStaffId?: string;
  assignedStaffName?: string;
  budget?: number;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'reserved' | 'sold' | 'cancelled' | 'expired';

export interface Booking {
  id: string;
  bookingNumber: string;
  plotId: string;
  plotNumber: string;
  projectId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  agreedPrice: number;
  tokenAmount: number;
  totalPaid: number;
  balanceAmount: number;
  bookingDate: string;
  reservationExpiryDate?: string;
  status: BookingStatus;
  assignedStaffId?: string;
  assignedStaffName?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = 'bank_transfer' | 'upi' | 'cheque' | 'cash' | 'demand_draft';
export type PaymentStatus = 'verified' | 'reversed';

export interface Payment {
  id: string;
  receiptNumber: string;
  bookingId: string;
  plotId: string;
  plotNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string;
  status: PaymentStatus;
  notes?: string;
  recordedBy: string;
  recordedByName?: string;
  reversalReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: 'plot' | 'booking' | 'payment' | 'customer' | 'enquiry' | 'user' | 'project' | 'setting' | 'auth' | 'layout';
  entityId: string;
  details: string;
  ipAddress?: string;
  timestamp: string;
}

export interface LayoutPlotMapping {
  id?: string;
  plotId?: string; // Links to existing Plot in inventory
  plotNumber: string;
  sector: string;
  geometry: {
    type: 'rect' | 'polygon';
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    points?: string;
  };
  dimensions: {
    lengthFt: number;
    widthFt: number;
  };
  areaSqFt: number;
  areaSqYd: number;
  areaSqM?: number;
  askingPrice: number;
  ratePerUnit?: number;
  status: PlotStatus;
  facing?: FacingDirection;
  notes?: string;
  customerName?: string;
  activeBookingId?: string;
}

export interface MapLayout {
  id: string;
  name: string;
  colony?: string;
  description?: string;
  projectId: string;
  projectName?: string;
  mapImage: {
    url: string; // Base64 or hosted path
    originalFileName: string;
    fileType: string;
    width: number;
    height: number;
    pdfPageNumber?: number;
    totalPdfPages?: number;
  } | null;
  canvasWidth: number;
  canvasHeight: number;
  scaleConfig?: {
    pixelsPerFoot: number;
    unit: MeasurementUnit;
  };
  plots: LayoutPlotMapping[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SystemSettings {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  currencySymbol: string;
  preferredUnit: MeasurementUnit;
  defaultReservationValidityDays: number;
  receiptPrefix: string;
  bookingPrefix: string;
  termsAndConditions: string;
}

export interface DatabaseSchema {
  users: User[];
  projects: Project[];
  plots: Plot[];
  customers: Customer[];
  enquiries: Enquiry[];
  bookings: Booking[];
  payments: Payment[];
  auditLogs: AuditLog[];
  layouts: MapLayout[];
  settings: SystemSettings;
}
