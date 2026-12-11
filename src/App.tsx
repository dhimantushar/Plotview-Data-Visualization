import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { PlotMap } from './components/map/PlotMap';
import { PlotDrawer } from './components/map/PlotDrawer';
import { PlotTable } from './components/plots/PlotTable';
import { PlotFormModal } from './components/plots/PlotFormModal';
import { DashboardView } from './components/dashboard/DashboardView';
import { BookingsView } from './components/bookings/BookingsView';
import { BookingModal } from './components/bookings/BookingModal';
import { PaymentsView } from './components/payments/PaymentsView';
import { RecordPaymentModal } from './components/payments/RecordPaymentModal';
import { CustomersView } from './components/customers/CustomersView';
import { MapStudioView } from './components/studio/MapStudioView';
import { ReportsView } from './components/reports/ReportsView';
import { UsersView } from './components/users/UsersView';
import { AuditLogsView } from './components/audit/AuditLogsView';
import { SettingsView } from './components/settings/SettingsView';
import { LegalDisclaimerModal } from './components/common/LegalDisclaimerModal';
import { AreaCalculatorModal } from './components/common/AreaCalculatorModal';
import { LoginModal } from './components/auth/LoginModal';
import { Plot, Booking, Project } from './types';
import { api } from './services/api';
import { formatINR } from './utils/currency';

function MainApp() {
  const { role, isAuthenticated } = useAuth();
  const [currentTab, setCurrentTab] = useState<NavTab>(() => {
    try {
      const saved = sessionStorage.getItem('pv_active_tab') as NavTab | null;
      return saved || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  const handleSelectTab = (tab: NavTab) => {
    setCurrentTab(tab);
    try {
      sessionStorage.setItem('pv_active_tab', tab);
    } catch {
      // ignore
    }
  };

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Core Data
  const [plots, setPlots] = useState<Plot[]>([]);
  const [selectedPlot, setSelectedPlot] = useState<Plot | null>(null);
  const [selectedStudioPlotNumber, setSelectedStudioPlotNumber] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal States
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [plotForBooking, setPlotForBooking] = useState<Plot | null>(null);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [bookingForPayment, setBookingForPayment] = useState<Booking | null>(null);

  const [isAddPlotModalOpen, setIsAddPlotModalOpen] = useState(false);
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(false);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadPlots = async () => {
    setLoading(true);
    try {
      const [allPlots, allProjs] = await Promise.all([
        api.getPlots(),
        api.getProjects()
      ]);
      setPlots(allPlots);
      setProjects(allProjs);
    } catch (err) {
      console.error('Failed to load plots:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlots();
  }, []);

  // Reload inventory whenever user navigates to the 'plots', 'map', or 'map_studio' tab
  useEffect(() => {
    if (currentTab === 'plots' || currentTab === 'map' || currentTab === 'map_studio') {
      loadPlots();
    }
  }, [currentTab]);

  const handleSelectPlot = (plot: Plot) => {
    setSelectedPlot(plot);
  };

  const handleSelectPlotById = (plotId: string) => {
    const found = plots.find(p => p.id === plotId);
    if (found) {
      setSelectedPlot(found);
      handleSelectTab('map');
    }
  };

  const handleOpenBooking = (plot: Plot) => {
    setPlotForBooking(plot);
    setIsBookingModalOpen(true);
  };

  const handleOpenPayment = (booking: Booking) => {
    setBookingForPayment(booking);
    setIsPaymentModalOpen(true);
  };

  const handleBookingSuccess = (booking: Booking, updatedPlot: Plot) => {
    setPlots(prev => prev.map(p => (p.id === updatedPlot.id ? updatedPlot : p)));
    setSelectedPlot(updatedPlot);
    showToast(`Successfully reserved Plot ${updatedPlot.plotNumber} (${booking.bookingNumber})`);
  };

  const handlePaymentRecorded = (payment: any, updatedBooking: Booking) => {
    showToast(`Payment of ${formatINR(payment.amount)} recorded (${payment.receiptNumber})`);
  };

  const handlePlotCreated = (newPlot: Plot) => {
    setPlots(prev => [...prev, newPlot]);
    showToast(`Created Plot ${newPlot.plotNumber} in Colony ${newPlot.sector}`);
  };

  const handlePlotUpdated = (updated: Plot) => {
    setPlots(prev => prev.map(p => (p.id === updated.id ? updated : p)));
    setSelectedPlot(updated);
    showToast(`Plot ${updated.plotNumber} details updated`);
  };

  const handlePlotArchived = (plotId: string) => {
    setPlots(prev => prev.filter(p => p.id !== plotId));
    if (selectedPlot?.id === plotId) setSelectedPlot(null);
    showToast('Plot archived successfully');
  };

  const handleResetDemo = async () => {
    if (!confirm('Reset all plots, bookings, payments, and enquiries to original demonstration layout?')) return;
    try {
      await api.resetDemo();
      await loadPlots();
      setSelectedPlot(null);
      showToast('Reset system to demonstration township layout.');
    } catch (err: any) {
      showToast(err.message || 'Failed to reset demo');
    }
  };

  const currentProject = projects[0];

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 font-sans text-slate-100">
      {/* Top Navbar */}
      <Navbar
        onOpenDisclaimer={() => setIsDisclaimerOpen(true)}
        onResetDemo={handleResetDemo}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        activeProjectName={currentProject ? `${currentProject.name}` : undefined}
      />

      {/* Main Container */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Responsive Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={handleSelectTab}
          onOpenCalculator={() => setIsCalculatorOpen(true)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Dynamic View Panel */}
        <main className="flex-1 flex overflow-hidden relative">
          {currentTab === 'dashboard' && (
            <DashboardView
              onNavigateTab={handleSelectTab}
              onSelectPlotById={handleSelectPlotById}
            />
          )}

          {currentTab === 'map' && (
            <div className="flex-1 flex w-full h-full overflow-hidden relative">
              <PlotMap
                plots={plots}
                selectedPlot={selectedPlot}
                onSelectPlot={handleSelectPlot}
                onOpenBookingModal={handleOpenBooking}
                onNavigateStudio={() => handleSelectTab('map_studio')}
              />
              {selectedPlot && (
                <div className="absolute top-0 right-0 bottom-0 z-30 pointer-events-auto flex shadow-2xl">
                  <PlotDrawer
                    plot={selectedPlot}
                    onClose={() => setSelectedPlot(null)}
                    onOpenBooking={handleOpenBooking}
                    onOpenPayment={handleOpenPayment}
                    onOpenEnquiry={p => {
                      handleSelectTab('customers');
                    }}
                    onPlotUpdated={handlePlotUpdated}
                  />
                </div>
              )}
            </div>
          )}

          {currentTab === 'map_studio' && (
            <div
              className="flex-1 flex w-full h-full overflow-hidden relative"
              onClick={e => e.stopPropagation()}
              onMouseDown={e => e.stopPropagation()}
              onMouseUp={e => e.stopPropagation()}
            >
              <MapStudioView
                onNavigateToAllPlots={(plotNumber) => {
                  setSelectedStudioPlotNumber(plotNumber);
                  handleSelectTab('plots');
                }}
                onSelectStudioPlot={(plotNumber) => {
                  setSelectedStudioPlotNumber(plotNumber);
                }}
              />
            </div>
          )}

          {currentTab === 'plots' && (
            <div className="flex-1 flex w-full h-full overflow-hidden relative">
              <PlotTable
                plots={plots}
                highlightPlotNumber={selectedStudioPlotNumber}
                onClearHighlight={() => setSelectedStudioPlotNumber(null)}
                onSelectPlot={plot => {
                  setSelectedPlot(plot);
                  handleSelectTab('map');
                }}
                onOpenAddPlotModal={() => setIsAddPlotModalOpen(true)}
                onPlotArchived={handlePlotArchived}
              />
            </div>
          )}

          {currentTab === 'customers' && (
            <CustomersView onSelectPlotById={handleSelectPlotById} />
          )}

          {currentTab === 'bookings' && (
            <BookingsView
              onOpenPaymentModal={handleOpenPayment}
              onNavigateToPlot={handleSelectPlotById}
            />
          )}

          {currentTab === 'payments' && <PaymentsView />}

          {currentTab === 'reports' && <ReportsView />}

          {currentTab === 'users' && <UsersView />}

          {currentTab === 'audit' && <AuditLogsView />}

          {currentTab === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Modals */}
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => {
          setIsBookingModalOpen(false);
          setPlotForBooking(null);
        }}
        plot={plotForBooking}
        onBookingSuccess={handleBookingSuccess}
      />

      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setBookingForPayment(null);
        }}
        booking={bookingForPayment}
        onPaymentRecorded={handlePaymentRecorded}
      />

      <PlotFormModal
        isOpen={isAddPlotModalOpen}
        onClose={() => setIsAddPlotModalOpen(false)}
        onPlotCreated={handlePlotCreated}
        projectId={currentProject?.id || 'proj_green_valley'}
      />

      <LegalDisclaimerModal
        isOpen={isDisclaimerOpen}
        onClose={() => setIsDisclaimerOpen(false)}
      />

      <AreaCalculatorModal
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
      />

      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onSuccess={() => {
          showToast('Signed in successfully');
          loadPlots();
        }}
      />

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 border border-emerald-500/80 text-emerald-300 text-xs px-4 py-2.5 rounded-lg shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ToastProvider>
  );
}
