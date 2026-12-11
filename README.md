# PlotView — Digital Plot Visualization & Management System

> **A web-based digital real estate plot layout visualization, inventory tracking, and reservation management system designed for property dealers, real estate agencies, and plotted township managers.**

---

## 1. System Overview

PlotView replaces manual paper map registers, spreadsheets, and fragmented booking notes with an interactive vector layout connected to an authoritative database.

Authorized administrators and property dealers can visualize master-planned townships, inspect individual plot dimensions and facing, check availability in real time, manage customer enquiries, execute atomic reservations with double-booking race condition prevention, track installment payments, issue printable payment vouchers, and maintain an immutable compliance audit trail.

---

## 2. Key Architecture & Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Frontend Framework** | React 19, TypeScript, Vite | Single-page application with modular architecture |
| **Styling & Layout** | Tailwind CSS v4 | Dark SaaS theme, accessible contrast, responsive drawer |
| **Interactive Layout** | Scalable Vector Graphics (SVG) | Stable database plot IDs, pan-zoom, tooltip inspector |
| **Backend API** | Node.js, Express, TypeScript (`tsx`) | Validated RESTful endpoints mounted at `/api/*` |
| **Database & Persistence** | ACID-style Transactional File Store | Atomic file write swap (`.tmp` → rename), mutex locks |
| **Authentication & RBAC** | Session Tokens & Role Guards | Administrator, Dealer / Staff, Customer Buyer |
| **Security Controls** | SHA-256 password salting, CSV Formula Injection Neutralization (`'`), Mutex concurrency locks |
| **Automated Testing** | Integration Verification Suite (`tests/api-tests.ts`) | Concurrency race tests, unit math, audit checks |

---

## 3. Core Capabilities & Modules

1. **Interactive Vector Site Layout (Core Feature)**:
   - Configurable SVG layout with 32 individually mapped plots across 4 sectors:
     - **Sector A**: Executive Avenue (A-01 to A-08)
     - **Sector B**: Boulevard East (B-01 to B-08)
     - **Sector C**: Parkside Gardens (C-01 to C-08)
     - **Sector D**: Commercial Arterial Front (D-01 to D-08)
   - 40ft North Arterial Avenue, 50ft Central Grand Boulevard, Cross Parkway, Landscaped Park with central fountain, and Main Security Gateway.
   - Smooth pan & zoom controls (drag to pan, mousewheel, zoom in/out, fit to screen, reset).
   - Color + pattern + accessible text indicators: Available (green), Reserved (amber stripes), Sold (red), Blocked (slate crosshatch).
   - Real-time search with visual focus ring and auto-pan.
   - Plot Drawer with specifications, asking price, rate/unit, and active reservation details.

2. **Atomic Reservation Workflow & Double-Booking Prevention**:
   - Server-enforced mutex transaction lock prevents race conditions: if two agents attempt to reserve the same plot simultaneously, only one succeeds; the second receives HTTP 409 Conflict.
   - Preserves historical payment entries upon reservation cancellation.
   - Formal deed sale completion workflow.

3. **Area & Unit Conversion Engine**:
   - Accurately converts between Square Yards (Gaj), Square Feet, and Square Metres:
     - $1\text{ Sq. Yard} = 9\text{ Sq. Feet}$
     - $1\text{ Sq. Metre} \approx 10.7639\text{ Sq. Feet}$
   - Real-time dimension calculator (Length × Width in feet).

4. **Customer CRM & Enquiries Pipeline**:
   - 6-stage Kanban board: New Lead, Contacted, Site Visit Scheduled, Negotiation, Converted, Closed / Lost.
   - Link customer enquiries directly to target plots.
   - Directory list and customer contact management.

5. **Payments, Ledgers & Printable Receipts**:
   - Record token deposits and installment payments (Bank Wire, UPI, Cheque, Cash, Demand Draft).
   - Live recalculation of cumulative paid amount and outstanding balance.
   - Audited payment reversals with reason tracking.
   - Official printable payment receipt vouchers with letterhead, serial receipt numbers, and stamp areas (`window.print()`).

6. **Reports & Sanitized CSV Exports**:
   - KPI metrics: total inventory valuation, collections, outstanding balances, absorption rates.
   - Sector-by-sector inventory breakdown.
   - RFC 4180 CSV export for plots, bookings, and payments.
   - **Spreadsheet Formula Injection Defense**: prepends single quote `'` to any value starting with `=`, `+`, `-`, or `@`.

7. **Immutable Audit Register**:
   - Append-only compliance log recording timestamp, actor, role, event type, and details.

---

## 4. Default Demonstration Accounts (RBAC)

The system includes pre-seeded demonstration accounts with instant 1-click role simulation in the top navbar:

| Role | Email | Password | Permissions |
|---|---|---|---|
| **Administrator** | `admin@plotview.internal` | `AdminPassword123!` | Full authority: plots, deed sales, users, settings, audit trail |
| **Dealer / Staff** | `dealer@plotview.internal` | `DealerPassword123!` | Enquiries, atomic reservations, payments, map view |
| **Customer** | `customer@plotview.internal` | `CustomerPassword123!` | Public map, own booking status and payment vouchers |

---

## 5. Quick Start & Execution Commands

### Prerequisites
- Node.js 18+ or 20+
- npm 9+

### Running the Application

```bash
# 1. Install dependencies
npm install

# 2. Run automated backend test suite
npm test

# 3. Start development server (port 3000)
npm run dev

# 4. Build for production
npm run build
```

---

## 6. Directory Structure

```text
├── data/
│   └── plotview-db.json       # File-persisted ACID database
├── server/
│   ├── db.ts                  # Persistent database engine & transaction mutex
│   ├── routes.ts              # Express API endpoints & RBAC guards
│   └── types.ts               # Shared database schemas & entity models
├── src/
│   ├── components/
│   │   ├── audit/             # AuditLogsView
│   │   ├── bookings/          # BookingsView & BookingModal
│   │   ├── common/            # LegalDisclaimerModal & AreaCalculatorModal
│   │   ├── customers/         # CustomersView (CRM Kanban)
│   │   ├── dashboard/         # DashboardView
│   │   ├── layout/            # Navbar & Sidebar
│   │   ├── map/               # PlotMap (SVG) & PlotDrawer
│   │   ├── payments/          # PaymentsView, RecordPaymentModal & PrintableReceiptModal
│   │   ├── plots/             # PlotTable & PlotFormModal
│   │   ├── reports/           # ReportsView
│   │   ├── settings/          # SettingsView
│   │   └── users/             # UsersView
│   ├── context/               # AuthContext & role state
│   ├── services/              # API client layer
│   ├── types/                 # Frontend TypeScript interfaces
│   ├── App.tsx                # Root layout orchestrator
│   └── main.tsx               # Client entry point
├── tests/
│   └── api-tests.ts           # Automated backend verification test suite
├── server.ts                  # Express full-stack server & Vite middleware
├── package.json
└── vite.config.ts
```

---

## 7. Statutory Property Notice

PlotView is an administrative property inventory visualization and booking tracking tool. It does not replace statutory revenue land title registries, encumbrance verifications, or government land records.
