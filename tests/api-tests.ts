import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import { DatabaseEngine, hashPassword, verifyPassword } from '../server/db.ts';
import {
  createSession,
  revokeSession,
  sessions,
  authMiddleware,
  requireAuth,
  requireRole,
  sanitizeCsvValue
} from '../server/routes.ts';
import type { User } from '../server/types.ts';

async function runTests() {
  console.log('===============================================================');
  console.log('--- PlotView Comprehensive Enterprise Verification Suite ---');
  console.log('===============================================================');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName} ${details ? `(${details})` : ''}`);
      failed++;
    }
  }

  // 0. Test Isolation Setup: Create an isolated temporary database file
  const testDbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plotview-test-'));
  const testDbFile = path.join(testDbDir, 'plotview-isolated-db.json');
  const db = new DatabaseEngine(testDbFile);

  try {
    const adminUser: User = {
      id: 'usr_admin_01',
      name: 'Victoria Vance',
      email: 'admin@apexlands.in',
      role: 'admin',
      passwordHash: hashPassword('AdminPass2026!'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const dealerUser: User = {
      id: 'usr_dealer_01',
      name: 'Marcus Sterling',
      email: 'marcus@apexlands.in',
      role: 'dealer',
      passwordHash: hashPassword('DealerPass2026!'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const customerUser: User = {
      id: 'usr_cust_01',
      name: 'Rajesh Kumar',
      email: 'rajesh.kumar@example.com',
      role: 'customer',
      passwordHash: hashPassword('CustPass2026!'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // =========================================================================
    // SECTION 1: DATABASE PERSISTENCE & DATA INTEGRITY
    // =========================================================================
    console.log('\n--- Section 1: Database Persistence & Data Integrity ---');

    // 1.1 Initial seed verification
    const plots = db.getPlots();
    assert(plots.length >= 32, 'Initial seed loads at least 32 plots', `Found ${plots.length}`);

    // 1.2 Unit conversion & dimensional geometry math
    const samplePlot = plots[0];
    const expectedSqFt = samplePlot.dimensions.lengthFt * samplePlot.dimensions.widthFt;
    assert(samplePlot.areaSqFt === expectedSqFt, 'Plot dimensions match square footage calculation');
    const expectedSqYd = Math.round((expectedSqFt / 9) * 10) / 10;
    assert(samplePlot.areaSqYd === expectedSqYd, 'Square yards conversion matches 9 sq ft per sq yd constant');

    // 1.3 Duplicate plot prevention
    try {
      await db.createPlot(adminUser, {
        plotNumber: samplePlot.plotNumber,
        projectId: samplePlot.projectId,
        sector: samplePlot.sector,
        dimensions: { lengthFt: 50, widthFt: 30 },
        areaSqFt: 1500,
        areaSqYd: 166.7,
        areaSqM: 139.3,
        displayUnit: 'sq_yd',
        askingPrice: 5000000,
        ratePerUnit: 30000,
        status: 'available',
        facing: 'North',
        geometry: { type: 'polygon', points: '0,0 10,0 10,10 0,10' }
      });
      assert(false, 'Duplicate plot prevention rejected identical plot number', 'Should have thrown error');
    } catch (err: any) {
      assert(err.message.includes('already exists'), 'Duplicate plot prevention correctly throws error', err.message);
    }

    // =========================================================================
    // SECTION 2: CONCURRENT RESERVATIONS & BOOKING RACE CONDITIONS
    // =========================================================================
    console.log('\n--- Section 2: Concurrent Reservations & Booking Race Conditions ---');

    const availablePlots = plots.filter((p) => p.status === 'available');
    assert(availablePlots.length >= 2, 'Available plots exist for concurrent reservation testing');
    const testPlot = availablePlots[0];

    const customers = db.getCustomers();
    const cust1 = customers[0];
    const cust2 = customers[1];

    // Attempt concurrent reservations on the exact same plot
    const attempt1Promise = db.createReservation(dealerUser, {
      plotId: testPlot.id,
      customerId: cust1.id,
      agreedPrice: testPlot.askingPrice,
      tokenAmount: 50000,
      notes: 'Concurrent test attempt 1'
    });

    const attempt2Promise = db.createReservation(dealerUser, {
      plotId: testPlot.id,
      customerId: cust2.id,
      agreedPrice: testPlot.askingPrice,
      tokenAmount: 50000,
      notes: 'Concurrent test attempt 2'
    });

    const results = await Promise.allSettled([attempt1Promise, attempt2Promise]);
    const succeeded = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    assert(succeeded.length === 1, 'Exactly one concurrent reservation succeeds', `Succeeded: ${succeeded.length}`);
    assert(rejected.length === 1, 'Second concurrent reservation is rejected with Conflict', `Rejected: ${rejected.length}`);

    // Verify plot status transitioned
    const updatedPlot = db.getPlotById(testPlot.id);
    assert(updatedPlot?.status === 'reserved', 'Plot status atomically transitioned to RESERVED');

    const fulfilledBooking = (succeeded[0] as PromiseFulfilledResult<any>).value.booking;
    assert(fulfilledBooking.totalPaid === 50000, 'Initial token payment recorded accurately in booking');
    assert(
      fulfilledBooking.balanceAmount === fulfilledBooking.agreedPrice - 50000,
      'Balance calculated accurately'
    );

    // Cannot reserve already reserved plot
    try {
      await db.createReservation(dealerUser, {
        plotId: testPlot.id,
        customerId: cust2.id,
        agreedPrice: testPlot.askingPrice
      });
      assert(false, 'Cannot reserve already reserved plot', 'Should have failed');
    } catch (err: any) {
      assert(err.message.includes('Conflict') || err.message.includes('RESERVED'), 'Reservation on reserved plot correctly rejected');
    }

    // =========================================================================
    // SECTION 3: PAYMENT BUSINESS RULES & VALIDATION
    // =========================================================================
    console.log('\n--- Section 3: Payment Business Rules & Validation ---');

    const uniqueRef = `TEST-WIRE-${Date.now()}`;

    // 3.1 Normal payment recording
    const paymentResult = await db.recordPayment(dealerUser, {
      bookingId: fulfilledBooking.id,
      amount: 100000,
      paymentDate: new Date().toISOString(),
      paymentMethod: 'bank_transfer',
      referenceNumber: uniqueRef,
      notes: 'Verified installment'
    });

    assert(paymentResult.booking.totalPaid === 150000, 'Total paid accurately sums token and installment payments');
    assert(
      paymentResult.booking.balanceAmount === fulfilledBooking.agreedPrice - 150000,
      'Balance decreases accurately by payment amount'
    );

    // 3.2 Duplicate payment reference prevention
    try {
      await db.recordPayment(dealerUser, {
        bookingId: fulfilledBooking.id,
        amount: 25000,
        paymentDate: new Date().toISOString(),
        paymentMethod: 'bank_transfer',
        referenceNumber: uniqueRef,
        notes: 'Attempted duplicate'
      });
      assert(false, 'Duplicate payment reference rejected', 'Should have thrown error');
    } catch (err: any) {
      assert(err.message.includes('Duplicate payment rejected'), 'Duplicate payment reference correctly rejected', err.message);
    }

    // 3.3 Negative payment rejection
    try {
      await db.recordPayment(dealerUser, {
        bookingId: fulfilledBooking.id,
        amount: -5000,
        paymentDate: new Date().toISOString(),
        paymentMethod: 'cash',
        referenceNumber: `NEG-${Date.now()}`
      });
      assert(false, 'Negative payment rejected', 'Should have thrown error');
    } catch (err: any) {
      assert(err.message.includes('greater than zero'), 'Negative payment amount correctly rejected');
    }

    // 3.4 Overpayment prevention
    try {
      await db.recordPayment(dealerUser, {
        bookingId: fulfilledBooking.id,
        amount: fulfilledBooking.agreedPrice * 2,
        paymentDate: new Date().toISOString(),
        paymentMethod: 'bank_transfer',
        referenceNumber: `OVER-${Date.now()}`
      });
      assert(false, 'Overpayment rejected', 'Should have thrown error');
    } catch (err: any) {
      assert(err.message.includes('exceeds the remaining balance'), 'Payment exceeding balance correctly rejected');
    }

    // 3.5 Payment reversal with decimal safety
    const reversed = await db.reversePayment(adminUser, paymentResult.payment.id, 'Wrong reference entered by cashier');
    assert(reversed.payment.status === 'reversed', 'Payment status set to reversed');
    assert(reversed.booking.totalPaid === 50000, 'Total paid reverts after payment reversal');
    assert(reversed.booking.balanceAmount === fulfilledBooking.agreedPrice - 50000, 'Balance restored after payment reversal');

    // =========================================================================
    // SECTION 4: SALE COMPLETION & CANCELLATION WORKFLOWS
    // =========================================================================
    console.log('\n--- Section 4: Sale Completion & Cancellation Workflows ---');

    // 4.1 Cancellation preserving history
    const cancelPlot = availablePlots[1];
    const cancelRes = await db.createReservation(dealerUser, {
      plotId: cancelPlot.id,
      customerId: cust2.id,
      agreedPrice: cancelPlot.askingPrice,
      tokenAmount: 25000
    });

    const cancellationResult = await db.cancelReservation(
      dealerUser,
      cancelRes.booking.id,
      'Customer relocated to another state'
    );
    assert(cancellationResult.plot.status === 'available', 'Plot returns to AVAILABLE on reservation cancellation');
    assert(cancellationResult.booking.status === 'cancelled', 'Booking status set to CANCELLED');

    const paymentsAfterCancel = db.getPayments(cancelRes.booking.id);
    assert(paymentsAfterCancel.length >= 1, 'Historical payments preserved after booking cancellation');

    // 4.2 Cannot record payment on cancelled booking
    try {
      await db.recordPayment(dealerUser, {
        bookingId: cancelRes.booking.id,
        amount: 10000,
        paymentDate: new Date().toISOString(),
        paymentMethod: 'cash',
        referenceNumber: `CANCEL-PAY-${Date.now()}`
      });
      assert(false, 'Cannot pay for cancelled booking', 'Should have failed');
    } catch (err: any) {
      assert(err.message.includes('CANCELLED booking'), 'Payment on cancelled booking correctly rejected');
    }

    // 4.3 Complete sale workflow
    const saleResult = await db.completeSale(adminUser, fulfilledBooking.id, 'Registration deed executed in tehsil');
    assert(saleResult.plot.status === 'sold', 'Plot status transitioned to SOLD upon sale completion');
    assert(saleResult.booking.status === 'sold', 'Booking status transitioned to SOLD');

    // 4.4 Cannot reserve a sold plot
    try {
      await db.createReservation(dealerUser, {
        plotId: saleResult.plot.id,
        customerId: cust1.id,
        agreedPrice: 5000000
      });
      assert(false, 'Cannot reserve sold plot', 'Should have failed');
    } catch (err: any) {
      assert(err.message.includes('SOLD'), 'Reservation attempt on sold plot rejected with Conflict');
    }

    // =========================================================================
    // SECTION 5: AUTHENTICATION & SESSION MANAGEMENT
    // =========================================================================
    console.log('\n--- Section 5: Authentication & Session Security ---');

    // 5.1 Bcrypt password hashing & verification
    const pass = 'SecretPass#2026';
    const hash = hashPassword(pass);
    assert(hash.startsWith('$2a$') || hash.startsWith('$2b$'), 'Password hashed with bcrypt');
    assert(verifyPassword(pass, hash) === true, 'Bcrypt password verification succeeds');
    assert(verifyPassword('WrongPass', hash) === false, 'Invalid password verification fails');

    // 5.2 Legacy SHA-256 password migration fallback
    const legacyPass = 'LegacyPass123';
    const legacyCryptoHash = crypto.createHash('sha256').update(legacyPass + '_plotview_salt_2026').digest('hex');
    assert(verifyPassword(legacyPass, legacyCryptoHash) === true, 'Legacy SHA-256 hash verified successfully');

    // 5.3 Cryptographically secure token creation
    const token = createSession(adminUser);
    assert(token.startsWith('sess_') && token.length > 40, 'Secure session token generated with random entropy');

    // 5.4 Missing token authentication: NEVER assigns admin
    let mockReqUnauth: any = { headers: {}, cookies: {} };
    let mockResUnauth: any = { status: (code: number) => ({ json: (d: any) => ({ code, d }) }), clearCookie: () => {} };
    let nextCalled = false;
    authMiddleware(mockReqUnauth, mockResUnauth, () => { nextCalled = true; });
    assert(nextCalled && mockReqUnauth.currentUser === undefined, 'Unauthenticated request receives undefined user (NO ADMIN FALLBACK)');

    // 5.5 requireAuth blocks unauthenticated requests with HTTP 401
    let statusSet = 0;
    let jsonBody: any = null;
    const mockRes401: any = {
      status: (s: number) => {
        statusSet = s;
        return {
          json: (b: any) => { jsonBody = b; }
        };
      }
    };
    requireAuth(mockReqUnauth, mockRes401, () => {});
    assert(statusSet === 401, 'requireAuth returns HTTP 401 when unauthenticated', `Status: ${statusSet}`);

    // 5.6 Expired session token returns 401
    const expiredToken = `sess_expired_${Date.now()}`;
    sessions.set(expiredToken, {
      userId: adminUser.id,
      role: 'admin',
      createdAt: Date.now() - 864000000,
      lastActiveAt: Date.now() - 864000000,
      expiresAt: Date.now() - 1000 // In the past
    });

    let mockReqExpired: any = { headers: { authorization: `Bearer ${expiredToken}` }, cookies: {} };
    authMiddleware(mockReqExpired, mockResUnauth, () => {});
    assert(mockReqExpired.currentUser === undefined, 'Expired session token invalidated by authMiddleware');

    // 5.7 Valid session authentication
    const existingAdmin = db.getUserByEmail('admin@apexlands.in') || adminUser;
    const validToken = createSession(existingAdmin);
    const mockReqValid: any = { headers: { authorization: `Bearer ${validToken}` }, cookies: {} };
    // Notice that authMiddleware looks up db.getUserById(session.userId)
    // In our test, routes.ts imports default db. So let's test session retrieval directly and with user:
    const sessionRecord = sessions.get(validToken);
    assert(sessionRecord !== undefined && sessionRecord.userId === existingAdmin.id, 'Session correctly stored in cryptographic session map');
    assert(sessionRecord?.role === 'admin', 'Session maintains user role assignment');

    // 5.8 Session revocation on logout
    revokeSession(token);
    assert(!sessions.has(token), 'Session token revoked on logout');

    // =========================================================================
    // SECTION 6: ROLE-BASED AUTHORIZATION & ENDPOINT RESTRICTIONS
    // =========================================================================
    console.log('\n--- Section 6: Role-Based Authorization & Endpoint Restrictions ---');

    // 6.1 Dealer restricted from admin endpoints
    let dealerAccessStatus = 0;
    const mockResDealer: any = {
      status: (code: number) => {
        dealerAccessStatus = code;
        return { json: () => {} };
      }
    };
    const adminOnlyGuard = requireRole('admin');
    const mockReqDealerActor: any = { currentUser: dealerUser };
    adminOnlyGuard(mockReqDealerActor, mockResDealer, () => {});
    assert(dealerAccessStatus === 403, 'Dealer restricted with HTTP 403 from admin endpoints');

    // 6.2 Admin permitted on admin endpoints
    let adminNextCalled: boolean = false;
    const mockReqAdminActor: any = { currentUser: adminUser };
    adminOnlyGuard(mockReqAdminActor, mockResDealer, () => { adminNextCalled = true; });
    assert(Boolean(adminNextCalled), 'Admin permitted on admin endpoints');

    // =========================================================================
    // SECTION 7: TRANSACTION ATOMICITY & ROLLBACK VERIFICATION
    // =========================================================================
    console.log('\n--- Section 7: Transaction Atomicity & Rollback Verification ---');

    const plotCountBefore = db.getPlots().length;
    try {
      // Force an error inside a transaction after mutating in-memory state
      await (db as any).withLock(async () => {
        (db as any).data.plots.push({
          id: 'temporary_plot_will_rollback',
          plotNumber: 'ROLLBACK-001',
          projectId: 'proj_01',
          sector: 'Z',
          dimensions: { lengthFt: 10, widthFt: 10 },
          areaSqFt: 100,
          areaSqYd: 11.1,
          areaSqM: 9.3,
          displayUnit: 'sq_yd',
          askingPrice: 1000,
          ratePerUnit: 100,
          status: 'available',
          facing: 'North',
          geometry: { type: 'polygon', points: '0,0 1,0 1,1 0,1' },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
        throw new Error('Simulated atomic failure during transaction');
      });
      assert(false, 'Transaction did not throw error', 'Should have thrown');
    } catch (err: any) {
      assert(err.message.includes('Simulated atomic failure'), 'Transaction aborted with expected error');
    }

    const plotCountAfter = db.getPlots().length;
    assert(plotCountBefore === plotCountAfter, 'In-memory database state cleanly rolled back on failed transaction');

    // =========================================================================
    // SECTION 8: CSV FORMULA INJECTION DEFENSE
    // =========================================================================
    console.log('\n--- Section 8: CSV Formula Injection Sanitization ---');

    const maliciousInputs = [
      '=SUM(A1:A10)',
      '+1234567890',
      '-CMD|"/C calc"!A0',
      '@SUM(B1:B5)',
      '\t=2+2'
    ];

    let allSanitized = true;
    for (const input of maliciousInputs) {
      const sanitized = sanitizeCsvValue(input);
      if (!sanitized.startsWith(`"'`)) {
        allSanitized = false;
        console.error(`Unsafe CSV sanitization for ${input}: ${sanitized}`);
      }
    }
    assert(allSanitized, 'Spreadsheet formula injection characters (=, +, -, @, \\t) neutralized with prepended apostrophe');

    // Standard strings wrapped in quotes
    const normalInput = 'Standard Plot 42';
    assert(sanitizeCsvValue(normalInput) === `"Standard Plot 42"`, 'Safe text values properly escaped in CSV format');

    // =========================================================================
    // SECTION 9: AUDIT LOGS
    // =========================================================================
    console.log('\n--- Section 9: Audit Logs & Traceability ---');
    const logs = db.getAuditLogs(10);
    assert(logs.length > 0, 'Audit logs properly record actions');
    assert(logs[0].timestamp !== undefined, 'Audit log entries include immutable timestamps');
    assert(logs[0].actorRole !== undefined, 'Audit logs track authenticated user roles');

    // =========================================================================
    // SECTION 10: MAP STUDIO LAYOUTS & INVENTORY SYNCHRONIZATION
    // =========================================================================
    console.log('\n--- Section 10: Map Studio Layouts & Inventory Sync ---');

    // 10.1 Default layout exists
    const initialLayouts = db.getLayouts();
    assert(initialLayouts.length >= 1, 'Map Studio initializes with at least 1 default township layout');

    // 10.2 Create layout
    const createdLayout = await db.createLayout(adminUser, {
      name: 'Hillview Enclave Phase 2 Master Plan',
      colony: 'Sunrise Enclave',
      description: 'New colonial layout drawing with wide road frontage',
      projectId: 'proj_green_valley',
      mapImage: null,
      canvasWidth: 1600,
      canvasHeight: 1000,
      plots: [
        {
          plotNumber: 'HVE-101',
          sector: 'Sector H',
          geometry: { type: 'rect', x: 200, y: 150, width: 90, height: 120 },
          dimensions: { lengthFt: 60, widthFt: 45 },
          areaSqFt: 2700,
          areaSqYd: 300,
          askingPrice: 7500000,
          ratePerUnit: 25000,
          status: 'available',
          facing: 'North-East'
        }
      ]
    });
    assert(createdLayout.id.startsWith('layout_'), 'Map Studio generates unique layout ID');
    assert(createdLayout.plots.length === 1, 'Layout preserves demarcated plots');

    // 10.3 Duplicate layout
    const duplicatedLayout = await db.duplicateLayout(adminUser, createdLayout.id);
    assert(duplicatedLayout.name.includes('(Copy)'), 'Duplicated layout appends (Copy) to name');
    assert(duplicatedLayout.id !== createdLayout.id, 'Duplicated layout gets new unique ID');

    // 10.4 Sync layout plots to PlotView inventory
    const syncResult = await db.syncLayoutPlotsWithInventory(adminUser, createdLayout.id);
    assert(syncResult.createdCount >= 1, 'Synchronizing layout adds new demarcated plot to inventory');
    const syncedPlot = db.getPlots().find(p => p.plotNumber === 'HVE-101');
    assert(syncedPlot !== undefined, 'Plot created in inventory matches layout plotNumber');
    assert(syncedPlot?.areaSqYd === 300, 'Synced plot maintains calculated square yards');

    // 10.5 Colony Assignment & Verification
    assert(createdLayout.colony === 'Sunrise Enclave', 'Layout stores custom Colony name');
    const updatedWithColony = await db.updateLayout(adminUser, createdLayout.id, { colony: 'Emerald Heights' });
    assert(updatedWithColony.colony === 'Emerald Heights', 'Layout updates colony name successfully');

    // 10.6 Bidirectional Plot Status Synchronization (Allotment / Booking)
    // Book synced plot HVE-101
    const sampleCustomer = db.getCustomers()[0];
    const { booking, plot: reservedPlot } = await db.createReservation(dealerUser, {
      plotId: syncedPlot!.id,
      customerId: sampleCustomer.id,
      agreedPrice: syncedPlot!.askingPrice,
      tokenAmount: 100000,
      notes: 'Test booking sync'
    });
    assert(booking.status === 'reserved', 'Reservation created successfully');

    // Verify layout plot status reflects 'reserved'
    const layoutAfterBooking = db.getLayoutById(createdLayout.id);
    const layoutPlotBooked = layoutAfterBooking?.plots.find(p => p.plotNumber === 'HVE-101');
    assert(layoutPlotBooked?.status === 'reserved', 'Layout plot automatically synchronized to reserved when booked');

    // Attempt stale autosave sending 'available' status - must be guarded against downgrade
    const layoutWithStaleStatus = {
      ...layoutAfterBooking!,
      plots: [
        {
          ...layoutPlotBooked!,
          status: 'available' as const
        }
      ]
    };
    const savedLayout = await db.updateLayout(adminUser, createdLayout.id, { plots: layoutWithStaleStatus.plots });
    const guardedPlot = savedLayout.plots.find(p => p.plotNumber === 'HVE-101');
    assert(guardedPlot?.status === 'reserved', 'Stale Map Studio update does not downgrade booked plot to available');

    // Cancel reservation
    await db.cancelReservation(adminUser, booking.id, 'Customer requested release');
    const layoutAfterCancel = db.getLayoutById(createdLayout.id);
    const layoutPlotCancelled = layoutAfterCancel?.plots.find(p => p.plotNumber === 'HVE-101');
    assert(layoutPlotCancelled?.status === 'available', 'Layout plot reverts to available upon booking cancellation');

    // Update plot to blocked (unavailable)
    await db.updatePlot(adminUser, syncedPlot!.id, { status: 'blocked' });
    const layoutAfterBlock = db.getLayoutById(createdLayout.id);
    const layoutPlotBlocked = layoutAfterBlock?.plots.find(p => p.plotNumber === 'HVE-101');
    assert(layoutPlotBlocked?.status === 'blocked', 'Layout plot synchronizes to blocked when marked unavailable');

    // 10.7 Delete layout
    const deleteSuccess = await db.deleteLayout(adminUser, duplicatedLayout.id);
    assert(deleteSuccess === true, 'Layout deleted successfully');
    assert(db.getLayoutById(duplicatedLayout.id) === undefined, 'Deleted layout no longer retrievable');

    console.log('\n===============================================================');
    console.log(`Verification Suite Complete: ${passed} passed, ${failed} failed.`);
    console.log('===============================================================');

    if (failed > 0) {
      process.exit(1);
    }
  } finally {
    // Clean up isolated test database directory
    try {
      fs.rmSync(testDbDir, { recursive: true, force: true });
    } catch {}
  }
}

runTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
