import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db, hashPassword, verifyPassword, generateId } from './db.ts';
import type { User, UserRole } from './types.ts';

export const apiRouter = Router();

// Cryptographically secure in-memory session token store
export interface SessionRecord {
  userId: string;
  role: UserRole;
  createdAt: number;
  lastActiveAt: number;
  expiresAt: number;
}

export const sessions = new Map<string, SessionRecord>();

// Helper to generate cryptographically secure tokens
export function createSession(user: User): string {
  const token = `sess_${crypto.randomBytes(32).toString('hex')}`;
  const now = Date.now();
  sessions.set(token, {
    userId: user.id,
    role: user.role,
    createdAt: now,
    lastActiveAt: now,
    expiresAt: now + 7 * 86400000 // 7 days expiration
  });
  return token;
}

export function revokeSession(token: string): boolean {
  return sessions.delete(token);
}

export function revokeAllSessionsForUser(userId: string): void {
  for (const [token, record] of sessions.entries()) {
    if (record.userId === userId) {
      sessions.delete(token);
    }
  }
}

// Session authentication middleware: NEVER falls back to default admin on missing/invalid/expired token
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Check authorization header or cookie
  const authHeader = req.headers.authorization;
  let token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  let fromCookie = false;

  if (!token && req.cookies && req.cookies.pv_token) {
    token = req.cookies.pv_token;
    fromCookie = true;
  }

  // If no token: strictly unauthenticated (no admin fallback!)
  if (!token) {
    (req as any).currentUser = undefined;
    return next();
  }

  const session = sessions.get(token);
  // Expired or missing session
  if (!session || session.expiresAt < Date.now()) {
    if (session) sessions.delete(token);
    if (fromCookie) res.clearCookie('pv_token');
    (req as any).currentUser = undefined;
    return next();
  }

  // Verify that user exists in database
  const user = db.getUserById(session.userId);
  if (!user) {
    sessions.delete(token);
    if (fromCookie) res.clearCookie('pv_token');
    (req as any).currentUser = undefined;
    return next();
  }

  // Sliding session activity update
  session.lastActiveAt = Date.now();

  // CSRF Defense for cookie-based state-changing requests (POST, PUT, DELETE, PATCH)
  if (fromCookie && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    const xRequestedWith = req.headers['x-requested-with'];
    const origin = req.headers['origin'];
    const host = req.headers['host'];
    
    // If request has origin, ensure it matches host, or verify custom X-Requested-With header
    const originMatches = origin && host && origin.includes(host);
    if (!xRequestedWith && !originMatches && process.env.NODE_ENV === 'production') {
      res.status(403).json({ error: 'CSRF validation failed: missing custom request header or origin mismatch' });
      return;
    }
  }

  (req as any).currentUser = user;
  next();
}

// Authentication guard: enforces that a valid authenticated session exists
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = (req as any).currentUser as User | undefined;
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  next();
}

// Role authorization guard: enforces that an authenticated user has one of the allowed roles
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).currentUser as User | undefined;
    if (!user) {
      res.status(401).json({ error: 'Authentication required. Please log in.' });
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        error: `Access denied. Action requires one of: ${allowedRoles.join(', ')}. Current role: ${user.role}`
      });
      return;
    }
    next();
  };
}

// Helper to escape CSV values and protect against CSV / Spreadsheet formula injection
export function sanitizeCsvValue(val: any): string {
  if (val === null || val === undefined) return '""';
  let str = String(val).replace(/"/g, '""');
  // Formula injection defense: if string begins with =, +, -, @, or tab/return, prepend apostrophe
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str}"`;
}

// ================= AUTH ROUTES =================

apiRouter.post('/auth/login', (req: Request, res: Response): void => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required' });
    return;
  }

  const user = db.getUserByEmailWithPassword(String(email).trim());
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  // Transparent migration: if user is still using legacy SHA-256 hash, upgrade to bcrypt on login
  if (!user.passwordHash.startsWith('$2a$') && !user.passwordHash.startsWith('$2b$')) {
    try {
      db.upgradeUserPassword(user.id, hashPassword(password));
    } catch (e) {
      console.warn('Failed to upgrade legacy password hash:', e);
    }
  }

  const token = createSession(user);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('pv_token', token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    maxAge: 7 * 86400000
  });

  const { passwordHash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

// Role simulation endpoint: strictly disabled in production environments unless explicit demo flag is set
apiRouter.post('/auth/quick-switch', (req: Request, res: Response): void => {
  const isDemoAllowed = process.env.NODE_ENV !== 'production' || process.env.ENABLE_DEMO_SWITCH === 'true';
  if (!isDemoAllowed) {
    res.status(403).json({
      error: 'Role simulation is disabled in production environments. Please log in with authorized credentials.'
    });
    return;
  }

  const { role } = req.body;
  if (!role || !['admin', 'dealer', 'customer'].includes(role)) {
    res.status(400).json({ error: 'Valid role is required (admin, dealer, or customer)' });
    return;
  }

  const targetUser = db.getUsers().find(u => u.role === role);
  if (!targetUser) {
    res.status(404).json({ error: `No user with role ${role} found` });
    return;
  }

  const fullUser = db.getUserById(targetUser.id);
  if (!fullUser) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const token = createSession(fullUser);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('pv_token', token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    maxAge: 7 * 86400000
  });

  res.json({ token, user: targetUser });
});

apiRouter.post('/auth/logout', (req: Request, res: Response): void => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : req.cookies?.pv_token;
  if (token) {
    revokeSession(token);
  }
  res.clearCookie('pv_token');
  res.json({ success: true, message: 'Logged out successfully' });
});

// Protected: returns 401 if not logged in
apiRouter.get('/auth/me', requireAuth, (req: Request, res: Response): void => {
  const user = (req as any).currentUser;
  res.json({ user });
});

// ================= PROJECT ROUTES =================

apiRouter.get('/projects', (req: Request, res: Response): void => {
  res.json(db.getProjects());
});

apiRouter.get('/projects/:id', (req: Request, res: Response): void => {
  const project = db.getProjectById(req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.json(project);
});

apiRouter.post('/projects', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { name, code, description, location, totalAreaSqFt, unit, baseRatePerUnit, svgLayoutWidth, svgLayoutHeight } = req.body;

    if (!name || !code) {
      res.status(400).json({ error: 'Project name and code are required' });
      return;
    }

    const project = await db.createProject(actor, {
      name,
      code,
      description: description || '',
      location: location || '',
      totalAreaSqFt: Number(totalAreaSqFt) || 100000,
      unit: unit || 'sq_yd',
      baseRatePerUnit: Number(baseRatePerUnit) || 200,
      totalPlots: 0,
      svgLayoutWidth: Number(svgLayoutWidth) || 1000,
      svgLayoutHeight: Number(svgLayoutHeight) || 700,
      status: 'active'
    });

    res.status(201).json(project);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= PLOT ROUTES =================

apiRouter.get('/plots', (req: Request, res: Response): void => {
  const { projectId, sector, status, minPrice, maxPrice, minArea, maxArea, facing, search } = req.query;

  let plots = db.getPlots(projectId as string | undefined);

  if (sector) {
    plots = plots.filter(p => p.sector.toLowerCase() === String(sector).toLowerCase());
  }

  if (status && status !== 'all') {
    plots = plots.filter(p => p.status === status);
  }

  if (facing && facing !== 'all') {
    plots = plots.filter(p => p.facing === facing);
  }

  if (minPrice) {
    const min = Number(minPrice);
    if (!isNaN(min)) plots = plots.filter(p => p.askingPrice >= min);
  }

  if (maxPrice) {
    const max = Number(maxPrice);
    if (!isNaN(max)) plots = plots.filter(p => p.askingPrice <= max);
  }

  if (minArea) {
    const min = Number(minArea);
    if (!isNaN(min)) plots = plots.filter(p => p.areaSqYd >= min);
  }

  if (maxArea) {
    const max = Number(maxArea);
    if (!isNaN(max)) plots = plots.filter(p => p.areaSqYd <= max);
  }

  if (search) {
    const q = String(search).toLowerCase();
    plots = plots.filter(p =>
      p.plotNumber.toLowerCase().includes(q) ||
      p.sector.toLowerCase().includes(q) ||
      (p.notes && p.notes.toLowerCase().includes(q))
    );
  }

  res.json(plots);
});

apiRouter.get('/plots/:id', (req: Request, res: Response): void => {
  const plot = db.getPlotById(req.params.id);
  if (!plot) {
    res.status(404).json({ error: 'Plot not found' });
    return;
  }

  // Include active booking details if any (safely masked for non-staff or non-owner)
  let booking: any = undefined;
  if (plot.activeBookingId) {
    const fullBooking = db.getBookingById(plot.activeBookingId);
    if (fullBooking) {
      const actor = (req as any).currentUser;
      const isStaff = actor && (actor.role === 'admin' || actor.role === 'dealer');
      const isOwner = actor && actor.role === 'customer' && (fullBooking.customerId === actor.id || fullBooking.customerEmail === actor.email);
      if (isStaff || isOwner) {
        booking = fullBooking;
      } else {
        // Redact personal customer contact and financial details for public / other callers
        booking = {
          id: fullBooking.id,
          bookingNumber: fullBooking.bookingNumber,
          plotId: fullBooking.plotId,
          plotNumber: fullBooking.plotNumber,
          status: fullBooking.status,
          bookingDate: fullBooking.bookingDate,
          reservationExpiryDate: fullBooking.reservationExpiryDate
        };
      }
    }
  }

  res.json({ plot, booking });
});

apiRouter.post('/plots', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const {
      plotNumber,
      projectId,
      sector,
      lengthFt,
      widthFt,
      ratePerUnit,
      askingPrice,
      displayUnit,
      facing,
      notes,
      geometry
    } = req.body;

    if (!plotNumber || !projectId || !sector) {
      res.status(400).json({ error: 'Plot number, project ID, and sector are required' });
      return;
    }

    const lFt = Math.max(1, Number(lengthFt) || 50);
    const wFt = Math.max(1, Number(widthFt) || 30);
    const areaSqFt = lFt * wFt;
    const areaSqYd = Math.round((areaSqFt / 9) * 10) / 10;
    const areaSqM = Math.round((areaSqFt / 10.7639) * 10) / 10;

    const rate = Math.max(0, Number(ratePerUnit) || 25000);
    const calculatedPrice = Math.round(areaSqYd * rate);
    const finalAskingPrice = askingPrice !== undefined && Number(askingPrice) > 0 ? Number(askingPrice) : calculatedPrice;

    const newPlot = await db.createPlot(actor, {
      plotNumber: String(plotNumber).trim(),
      projectId,
      sector: String(sector).trim(),
      dimensions: { lengthFt: lFt, widthFt: wFt },
      areaSqFt,
      areaSqYd,
      areaSqM,
      displayUnit: displayUnit || 'sq_yd',
      askingPrice: finalAskingPrice,
      ratePerUnit: rate,
      status: 'available',
      facing: facing || 'North',
      geometry: geometry || { type: 'polygon', points: '100,100 190,100 190,200 100,200' },
      notes: notes || ''
    });

    res.status(201).json(newPlot);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.put('/plots/:id', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const plotId = req.params.id;

    // Only admins can change dimensions or asking prices
    const allowedUpdates: any = { ...req.body };
    if (actor.role === 'dealer') {
      delete allowedUpdates.askingPrice;
      delete allowedUpdates.ratePerUnit;
      delete allowedUpdates.dimensions;
    }

    const updated = await db.updatePlot(actor, plotId, allowedUpdates);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.delete('/plots/:id', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const archived = await db.archivePlot(actor, req.params.id);
    res.json({ success: true, plot: archived });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= CUSTOMER ROUTES =================

apiRouter.get('/customers', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  let customers = db.getCustomers();

  // If customer role, only return own customer record
  if (actor.role === 'customer') {
    customers = customers.filter(c => c.id === actor.id || c.email === actor.email || c.phone === actor.phone);
  }

  res.json(customers);
});

apiRouter.get('/customers/:id', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  const customer = db.getCustomerById(req.params.id);
  if (!customer) {
    res.status(404).json({ error: 'Customer not found' });
    return;
  }

  if (actor.role === 'customer' && customer.id !== actor.id && customer.email !== actor.email && customer.phone !== actor.phone) {
    res.status(403).json({ error: 'Access denied: You can only view your own customer profile.' });
    return;
  }

  // Also fetch customer bookings and enquiries
  const bookings = db.getBookings().filter(b => b.customerId === customer.id);
  const enquiries = db.getEnquiries().filter(e => e.customerId === customer.id);

  res.json({ customer, bookings, enquiries });
});

apiRouter.post('/customers', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { name, phone, email, address, enquirySource, interestedPlotId, notes } = req.body;

    if (!name || !phone) {
      res.status(400).json({ error: 'Customer name and phone number are required' });
      return;
    }

    const customer = await db.createCustomer(actor, {
      name: String(name).trim(),
      phone: String(phone).trim(),
      email: email ? String(email).trim() : undefined,
      address: address ? String(address).trim() : undefined,
      enquirySource: enquirySource || 'Walk-in',
      interestedPlotId,
      assignedStaffId: actor.role === 'customer' ? undefined : actor.id,
      notes: notes || ''
    });

    res.status(201).json(customer);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.put('/customers/:id', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const updated = await db.updateCustomer(actor, req.params.id, req.body);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= ENQUIRY ROUTES =================

apiRouter.get('/enquiries', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  let enquiries = db.getEnquiries(req.query.projectId as string | undefined);

  // Strict RBAC: customers only see enquiries associated with their profile
  if (actor.role === 'customer') {
    enquiries = enquiries.filter(e => e.customerId === actor.id || e.customerPhone === actor.phone);
  }

  res.json(enquiries);
});

apiRouter.post('/enquiries', requireAuth, async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { customerId, customerName, customerPhone, projectId, plotId, plotNumber, stage, followUpDate, notes, budget } = req.body;

    if (!customerName || !customerPhone || !projectId) {
      res.status(400).json({ error: 'Customer name, phone, and project ID are required' });
      return;
    }

    // If customer creating enquiry, bind to their own ID and do not allow arbitrary staff assignment
    const assignedStaffId = actor.role === 'customer' ? undefined : actor.id;
    const assignedStaffName = actor.role === 'customer' ? undefined : actor.name;
    const effectiveCustomerId = actor.role === 'customer' ? actor.id : (customerId || generateId('cust'));

    const enquiry = await db.createEnquiry(actor, {
      customerId: effectiveCustomerId,
      customerName: String(customerName).trim(),
      customerPhone: String(customerPhone).trim(),
      projectId,
      plotId,
      plotNumber,
      stage: stage || 'new',
      followUpDate,
      notes: notes || '',
      assignedStaffId,
      assignedStaffName,
      budget: budget ? Number(budget) : undefined
    });

    res.status(201).json(enquiry);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.put('/enquiries/:id/stage', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { stage, notes } = req.body;
    if (!stage) {
      res.status(400).json({ error: 'Enquiry stage is required' });
      return;
    }

    const updated = await db.updateEnquiryStage(actor, req.params.id, stage, notes);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= BOOKING & ATOMIC RESERVATION ROUTES =================

apiRouter.get('/bookings', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  let bookings = db.getBookings(req.query.projectId as string | undefined);

  if (actor.role === 'customer') {
    bookings = bookings.filter(b => b.customerId === actor.id || b.customerEmail === actor.email || b.customerPhone === actor.phone);
  }

  res.json(bookings);
});

apiRouter.get('/bookings/:id', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  const booking = db.getBookingById(req.params.id);
  if (!booking) {
    res.status(404).json({ error: 'Booking not found' });
    return;
  }

  if (actor.role === 'customer' && booking.customerId !== actor.id && booking.customerEmail !== actor.email) {
    res.status(403).json({ error: 'Access denied: You can only view your own bookings' });
    return;
  }

  const payments = db.getPayments(booking.id);
  const plot = db.getPlotById(booking.plotId);

  res.json({ booking, payments, plot });
});

/**
 * ATOMIC RESERVATION ENDPOINT
 * Checks plot status under lock; prevents double-booking race conditions.
 */
apiRouter.post('/bookings/reserve', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { plotId, customerId, agreedPrice, tokenAmount, validityDays, notes } = req.body;

    if (!plotId || !customerId) {
      res.status(400).json({ error: 'Both plotId and customerId are required' });
      return;
    }

    const result = await db.createReservation(actor, {
      plotId,
      customerId,
      agreedPrice: agreedPrice ? Number(agreedPrice) : undefined,
      tokenAmount: tokenAmount ? Number(tokenAmount) : undefined,
      validityDays: validityDays ? Number(validityDays) : undefined,
      notes
    });

    res.status(201).json(result);
  } catch (err: any) {
    const statusCode = err.message.includes('Conflict') ? 409 : 400;
    res.status(statusCode).json({ error: err.message });
  }
});

apiRouter.post('/bookings/:id/cancel', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      res.status(400).json({ error: 'Cancellation reason is required for audit compliance' });
      return;
    }

    const result = await db.cancelReservation(actor, req.params.id, reason.trim());
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.post('/bookings/:id/complete-sale', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { notes } = req.body;

    const result = await db.completeSale(actor, req.params.id, notes);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= PAYMENT ROUTES =================

apiRouter.get('/payments', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  let payments = db.getPayments(req.query.bookingId as string | undefined);

  if (actor.role === 'customer') {
    payments = payments.filter(p => p.customerId === actor.id);
  }

  res.json(payments);
});

apiRouter.get('/payments/:id', requireAuth, (req: Request, res: Response): void => {
  const actor = (req as any).currentUser;
  const payment = db.getPaymentById(req.params.id);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found' });
    return;
  }

  if (actor.role === 'customer' && payment.customerId !== actor.id) {
    res.status(403).json({ error: 'Access denied: You can only view receipts issued to you' });
    return;
  }

  const booking = db.getBookingById(payment.bookingId);
  const settings = db.getSettings();

  res.json({ payment, booking, settings });
});

apiRouter.post('/payments', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { bookingId, amount, paymentDate, paymentMethod, referenceNumber, notes } = req.body;

    if (!bookingId || !amount || !paymentMethod || !referenceNumber) {
      res.status(400).json({ error: 'Booking ID, amount, payment method, and reference number are required' });
      return;
    }

    const result = await db.recordPayment(actor, {
      bookingId,
      amount: Number(amount),
      paymentDate: paymentDate || new Date().toISOString(),
      paymentMethod,
      referenceNumber: String(referenceNumber).trim(),
      notes
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.post('/payments/:id/reverse', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { reason } = req.body;
    if (!reason || !reason.trim()) {
      res.status(400).json({ error: 'Reversal reason is required for accounting audit' });
      return;
    }

    const result = await db.reversePayment(actor, req.params.id, reason.trim());
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= REPORTS & ANALYTICS =================

apiRouter.get('/reports/summary', (req: Request, res: Response): void => {
  const actor = (req as any).currentUser as User | undefined;
  const plots = db.getPlots();
  const bookings = db.getBookings();
  const payments = db.getPayments().filter(p => p.status === 'verified');
  const customers = db.getCustomers();
  const enquiries = db.getEnquiries();

  const totalPlots = plots.length;
  const availablePlots = plots.filter(p => p.status === 'available').length;
  const reservedPlots = plots.filter(p => p.status === 'reserved').length;
  const soldPlots = plots.filter(p => p.status === 'sold').length;
  const blockedPlots = plots.filter(p => p.status === 'blocked').length;

  const totalInventoryValue = plots.reduce((sum, p) => sum + p.askingPrice, 0);

  const isElevated = actor && (actor.role === 'admin' || actor.role === 'dealer');

  const totalAgreedBookingsValue = bookings
    .filter(b => b.status === 'reserved' || b.status === 'sold')
    .reduce((sum, b) => sum + b.agreedPrice, 0);

  const totalCollections = payments.reduce((sum, p) => sum + p.amount, 0);

  const activeBookings = bookings.filter(b => b.status === 'reserved');
  const totalOutstandingBalance = bookings
    .filter(b => b.status === 'reserved' || b.status === 'sold')
    .reduce((sum, b) => sum + b.balanceAmount, 0);

  res.json({
    plots: {
      total: totalPlots,
      available: availablePlots,
      reserved: reservedPlots,
      sold: soldPlots,
      blocked: blockedPlots,
      totalInventoryValue
    },
    bookings: {
      total: isElevated ? bookings.length : (actor ? bookings.filter(b => b.customerId === actor.id || b.customerEmail === actor.email).length : 0),
      active: isElevated ? activeBookings.length : (actor ? activeBookings.filter(b => b.customerId === actor.id || b.customerEmail === actor.email).length : 0),
      sold: isElevated ? bookings.filter(b => b.status === 'sold').length : 0,
      cancelled: isElevated ? bookings.filter(b => b.status === 'cancelled').length : 0,
      totalAgreedValue: isElevated ? totalAgreedBookingsValue : 0
    },
    financials: {
      totalCollections: isElevated ? totalCollections : 0,
      totalOutstandingBalance: isElevated ? totalOutstandingBalance : 0
    },
    crm: {
      totalCustomers: isElevated ? customers.length : 0,
      totalEnquiries: isElevated ? enquiries.length : (actor ? enquiries.filter(e => e.customerId === actor.id || e.customerPhone === actor.phone).length : 0),
      convertedEnquiries: isElevated ? enquiries.filter(e => e.stage === 'converted').length : 0
    }
  });
});

apiRouter.get('/reports/export-csv', requireRole('admin', 'dealer'), (req: Request, res: Response): void => {
  const type = req.query.type || 'plots';

  if (type === 'plots') {
    const plots = db.getPlots();
    const headers = ['Plot Number', 'Colony', 'Status', 'Area (Sq Yd)', 'Area (Sq Ft)', 'Length (Ft)', 'Width (Ft)', 'Facing', 'Rate / Sq Yd (₹)', 'Asking Price (₹)', 'Notes'];
    const rows = plots.map(p => [
      sanitizeCsvValue(p.plotNumber),
      sanitizeCsvValue(p.sector),
      sanitizeCsvValue(p.status.toUpperCase()),
      sanitizeCsvValue(p.areaSqYd),
      sanitizeCsvValue(p.areaSqFt),
      sanitizeCsvValue(p.dimensions.lengthFt),
      sanitizeCsvValue(p.dimensions.widthFt),
      sanitizeCsvValue(p.facing),
      sanitizeCsvValue(p.ratePerUnit),
      sanitizeCsvValue(p.askingPrice),
      sanitizeCsvValue(p.notes || '')
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="plotview_plots_report.csv"');
    res.send(csv);
    return;
  }

  if (type === 'bookings') {
    const bookings = db.getBookings();
    const headers = ['Booking Number', 'Plot Number', 'Customer Name', 'Phone', 'Status', 'Agreed Price (₹)', 'Total Paid (₹)', 'Balance (₹)', 'Booking Date', 'Expiry Date'];
    const rows = bookings.map(b => [
      sanitizeCsvValue(b.bookingNumber),
      sanitizeCsvValue(b.plotNumber),
      sanitizeCsvValue(b.customerName),
      sanitizeCsvValue(b.customerPhone),
      sanitizeCsvValue(b.status.toUpperCase()),
      sanitizeCsvValue(b.agreedPrice),
      sanitizeCsvValue(b.totalPaid),
      sanitizeCsvValue(b.balanceAmount),
      sanitizeCsvValue(b.bookingDate.split('T')[0]),
      sanitizeCsvValue(b.reservationExpiryDate ? b.reservationExpiryDate.split('T')[0] : 'N/A')
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="plotview_bookings_report.csv"');
    res.send(csv);
    return;
  }

  if (type === 'payments') {
    const payments = db.getPayments();
    const headers = ['Receipt Number', 'Plot Number', 'Customer Name', 'Amount (₹)', 'Payment Mode', 'Reference ID', 'Status', 'Date', 'Recorded By'];
    const rows = payments.map(p => [
      sanitizeCsvValue(p.receiptNumber),
      sanitizeCsvValue(p.plotNumber),
      sanitizeCsvValue(p.customerName),
      sanitizeCsvValue(p.amount),
      sanitizeCsvValue(p.paymentMethod),
      sanitizeCsvValue(p.referenceNumber),
      sanitizeCsvValue(p.status.toUpperCase()),
      sanitizeCsvValue(p.paymentDate.split('T')[0]),
      sanitizeCsvValue(p.recordedByName || p.recordedBy)
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="plotview_payments_report.csv"');
    res.send(csv);
    return;
  }

  res.status(400).json({ error: 'Invalid export type. Supported: plots, bookings, payments' });
});

// ================= USER ADMINISTRATION =================

apiRouter.get('/users', requireRole('admin'), (req: Request, res: Response): void => {
  res.json(db.getUsers());
});

apiRouter.post('/users', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { name, email, password, role, phone } = req.body;

    if (!name || !email || !password || !role) {
      res.status(400).json({ error: 'Name, email, password, and role are required' });
      return;
    }

    const newUser = await db.createUser(actor, {
      name: String(name).trim(),
      email: String(email).trim(),
      passwordHash: hashPassword(password),
      role: role as UserRole,
      phone: phone ? String(phone).trim() : undefined
    });

    res.status(201).json(newUser);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.put('/users/:id/role', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { role } = req.body;
    if (!role) {
      res.status(400).json({ error: 'Role is required' });
      return;
    }

    const updated = await db.updateUserRole(actor, req.params.id, role);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= AUDIT LOGS =================

apiRouter.get('/audit-logs', requireRole('admin'), (req: Request, res: Response): void => {
  const limit = req.query.limit ? Number(req.query.limit) : 100;
  res.json(db.getAuditLogs(limit));
});

// ================= SETTINGS =================

apiRouter.get('/settings', requireAuth, (req: Request, res: Response): void => {
  res.json(db.getSettings());
});

apiRouter.put('/settings', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const updated = await db.updateSettings(actor, req.body);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= MAP STUDIO LAYOUT ROUTES =================

apiRouter.get('/layouts', requireAuth, (req: Request, res: Response): void => {
  const projectId = req.query.projectId as string | undefined;
  res.json(db.getLayouts(projectId));
});

apiRouter.get('/layouts/:id', requireAuth, (req: Request, res: Response): void => {
  const layout = db.getLayoutById(req.params.id);
  if (!layout) {
    res.status(404).json({ error: 'Layout not found' });
    return;
  }
  res.json(layout);
});

apiRouter.post('/layouts', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const { name, colony, projectId, description, mapImage, canvasWidth, canvasHeight, scaleConfig, plots } = req.body;

    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Layout name is required' });
      return;
    }
    const targetProjectId = projectId || db.getProjects()[0]?.id || 'proj_colony';

    const newLayout = await db.createLayout(actor, {
      name: name.trim(),
      colony: colony ? String(colony).trim() : undefined,
      description: description || '',
      projectId: targetProjectId,
      mapImage: mapImage || null,
      canvasWidth: Number(canvasWidth) || 1200,
      canvasHeight: Number(canvasHeight) || 800,
      scaleConfig,
      plots: Array.isArray(plots) ? plots : []
    });

    res.status(201).json(newLayout);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.put('/layouts/:id', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const updated = await db.updateLayout(actor, req.params.id, req.body);
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.delete('/layouts/:id', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    await db.deleteLayout(actor, req.params.id);
    res.json({ success: true, message: 'Layout deleted successfully' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.post('/layouts/:id/duplicate', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const duplicated = await db.duplicateLayout(actor, req.params.id);
    res.status(201).json(duplicated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.post('/layouts/:id/sync', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    const result = await db.syncLayoutPlotsWithInventory(actor, req.params.id);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ================= FAST FILE UPLOAD =================

apiRouter.post('/upload', requireRole('admin', 'dealer'), async (req: Request, res: Response): Promise<void> => {
  try {
    const { dataUrl, fileName, fileType } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Missing or invalid dataUrl payload' });
      return;
    }

    // Match base64 data URL: e.g. data:image/png;base64,.... or data:application/pdf;base64,...
    const matches = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
    if (!matches) {
      res.status(400).json({ error: 'Invalid data URL format. Expected base64 encoding.' });
      return;
    }

    const mimeType = matches[1].toLowerCase();
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');

    // Determine extension safely
    let ext = 'jpg';
    if (mimeType.includes('png')) ext = 'png';
    else if (mimeType.includes('webp')) ext = 'webp';
    else if (mimeType.includes('svg')) ext = 'svg';
    else if (mimeType.includes('pdf')) ext = 'pdf';
    else if (fileName && /\.(png|jpe?g|webp|svg|pdf)$/i.test(fileName)) {
      ext = fileName.split('.').pop()!.toLowerCase();
    }

    const uploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const safeBaseName = (fileName || 'blueprint')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 30);
    const uniqueFileName = `${safeBaseName}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const filePath = path.join(uploadsDir, uniqueFileName);

    await fs.promises.writeFile(filePath, buffer);

    res.json({
      url: `/uploads/${uniqueFileName}`,
      fileName: fileName || uniqueFileName,
      fileType: mimeType,
      size: buffer.length
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to save uploaded file' });
  }
});

// ================= DEMO RESET =================

apiRouter.post('/demo/reset', requireRole('admin'), async (req: Request, res: Response): Promise<void> => {
  try {
    const actor = (req as any).currentUser;
    await db.resetToDemoData(actor);
    res.json({ success: true, message: 'Reset all plots, bookings, and demo data successfully.' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
