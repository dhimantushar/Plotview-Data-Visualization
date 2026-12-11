import {
  Plot,
  Project,
  Customer,
  Enquiry,
  Booking,
  Payment,
  AuditLog,
  SystemSettings,
  ReportSummary,
  User,
  UserRole,
  MapLayout
} from '../types';

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('pv_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`/api${endpoint}`, {
    ...options,
    credentials: 'same-origin',
    headers
  });

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('pv_token');
    }
    let errorMsg = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data.error) errorMsg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new ApiError(errorMsg, response.status);
  }

  return response.json();
}

export const api = {
  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const data = await request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    localStorage.setItem('pv_token', data.token);
    return data;
  },

  async quickSwitch(role: UserRole): Promise<{ token: string; user: User }> {
    const data = await request<{ token: string; user: User }>('/auth/quick-switch', {
      method: 'POST',
      body: JSON.stringify({ role })
    });
    localStorage.setItem('pv_token', data.token);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await request('/auth/logout', { method: 'POST' });
    } finally {
      localStorage.removeItem('pv_token');
    }
  },

  async getMe(): Promise<{ user: User }> {
    return request<{ user: User }>('/auth/me');
  },

  // Projects
  async getProjects(): Promise<Project[]> {
    return request<Project[]>('/projects');
  },

  async createProject(data: Partial<Project>): Promise<Project> {
    return request<Project>('/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Plots
  async getPlots(params?: {
    projectId?: string;
    sector?: string;
    status?: string;
    minPrice?: number;
    maxPrice?: number;
    minArea?: number;
    maxArea?: number;
    facing?: string;
    search?: string;
  }): Promise<Plot[]> {
    const query = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          query.append(key, String(val));
        }
      });
    }
    const qs = query.toString();
    return request<Plot[]>(`/plots${qs ? `?${qs}` : ''}`);
  },

  async getPlotDetails(id: string): Promise<{ plot: Plot; booking?: Booking }> {
    return request<{ plot: Plot; booking?: Booking }>(`/plots/${id}`);
  },

  async createPlot(data: Partial<Plot>): Promise<Plot> {
    return request<Plot>('/plots', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updatePlot(id: string, updates: Partial<Plot>): Promise<Plot> {
    return request<Plot>(`/plots/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  },

  async archivePlot(id: string): Promise<{ success: boolean; plot: Plot }> {
    return request<{ success: boolean; plot: Plot }>(`/plots/${id}`, {
      method: 'DELETE'
    });
  },

  // Customers
  async getCustomers(): Promise<Customer[]> {
    return request<Customer[]>('/customers');
  },

  async getCustomerDetails(id: string): Promise<{ customer: Customer; bookings: Booking[]; enquiries: Enquiry[] }> {
    return request<{ customer: Customer; bookings: Booking[]; enquiries: Enquiry[] }>(`/customers/${id}`);
  },

  async createCustomer(data: Partial<Customer>): Promise<Customer> {
    return request<Customer>('/customers', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateCustomer(id: string, data: Partial<Customer>): Promise<Customer> {
    return request<Customer>(`/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Enquiries
  async getEnquiries(projectId?: string): Promise<Enquiry[]> {
    return request<Enquiry[]>(`/enquiries${projectId ? `?projectId=${projectId}` : ''}`);
  },

  async createEnquiry(data: Partial<Enquiry>): Promise<Enquiry> {
    return request<Enquiry>('/enquiries', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateEnquiryStage(id: string, stage: Enquiry['stage'], notes?: string): Promise<Enquiry> {
    return request<Enquiry>(`/enquiries/${id}/stage`, {
      method: 'PUT',
      body: JSON.stringify({ stage, notes })
    });
  },

  // Bookings
  async getBookings(projectId?: string): Promise<Booking[]> {
    return request<Booking[]>(`/bookings${projectId ? `?projectId=${projectId}` : ''}`);
  },

  async getBookingDetails(id: string): Promise<{ booking: Booking; payments: Payment[]; plot?: Plot }> {
    return request<{ booking: Booking; payments: Payment[]; plot?: Plot }>(`/bookings/${id}`);
  },

  async reservePlot(data: {
    plotId: string;
    customerId: string;
    agreedPrice?: number;
    tokenAmount?: number;
    validityDays?: number;
    notes?: string;
  }): Promise<{ booking: Booking; plot: Plot }> {
    return request<{ booking: Booking; plot: Plot }>('/bookings/reserve', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async cancelReservation(bookingId: string, reason: string): Promise<{ booking: Booking; plot: Plot }> {
    return request<{ booking: Booking; plot: Plot }>(`/bookings/${bookingId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },

  async completeSale(bookingId: string, notes?: string): Promise<{ booking: Booking; plot: Plot }> {
    return request<{ booking: Booking; plot: Plot }>(`/bookings/${bookingId}/complete-sale`, {
      method: 'POST',
      body: JSON.stringify({ notes })
    });
  },

  // Payments
  async getPayments(bookingId?: string): Promise<Payment[]> {
    return request<Payment[]>(`/payments${bookingId ? `?bookingId=${bookingId}` : ''}`);
  },

  async getPaymentDetails(id: string): Promise<{ payment: Payment; booking: Booking; settings: SystemSettings }> {
    return request<{ payment: Payment; booking: Booking; settings: SystemSettings }>(`/payments/${id}`);
  },

  async recordPayment(data: {
    bookingId: string;
    amount: number;
    paymentDate: string;
    paymentMethod: Payment['paymentMethod'];
    referenceNumber: string;
    notes?: string;
  }): Promise<{ payment: Payment; booking: Booking }> {
    return request<{ payment: Payment; booking: Booking }>('/payments', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async reversePayment(paymentId: string, reason: string): Promise<{ payment: Payment; booking: Booking }> {
    return request<{ payment: Payment; booking: Booking }>(`/payments/${paymentId}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },

  // Reports
  async getSummaryReport(): Promise<ReportSummary> {
    return request<ReportSummary>('/reports/summary');
  },

  async downloadCsv(type: 'plots' | 'bookings' | 'payments'): Promise<void> {
    const token = localStorage.getItem('pv_token');
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`/api/reports/export-csv?type=${type}`, { headers });
    if (!res.ok) throw new Error('Failed to export CSV report');
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plotview_${type}_report_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  },

  // Users
  async getUsers(): Promise<User[]> {
    return request<User[]>('/users');
  },

  async createUser(data: any): Promise<User> {
    return request<User>('/users', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateUserRole(id: string, role: UserRole): Promise<User> {
    return request<User>(`/users/${id}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role })
    });
  },

  // Audit Logs
  async getAuditLogs(limit = 100): Promise<AuditLog[]> {
    return request<AuditLog[]>(`/audit-logs?limit=${limit}`);
  },

  // Settings
  async getSettings(): Promise<SystemSettings> {
    return request<SystemSettings>('/settings');
  },

  async updateSettings(data: Partial<SystemSettings>): Promise<SystemSettings> {
    return request<SystemSettings>('/settings', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Map Studio Layouts
  async getLayouts(projectId?: string): Promise<MapLayout[]> {
    const q = projectId ? `?projectId=${projectId}` : '';
    return request<MapLayout[]>(`/layouts${q}`);
  },

  async getLayout(id: string): Promise<MapLayout> {
    return request<MapLayout>(`/layouts/${id}`);
  },

  async createLayout(data: Partial<MapLayout>): Promise<MapLayout> {
    return request<MapLayout>('/layouts', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateLayout(id: string, data: Partial<MapLayout>): Promise<MapLayout> {
    return request<MapLayout>(`/layouts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async deleteLayout(id: string): Promise<{ success: boolean; message: string }> {
    return request<{ success: boolean; message: string }>(`/layouts/${id}`, {
      method: 'DELETE'
    });
  },

  async duplicateLayout(id: string): Promise<MapLayout> {
    return request<MapLayout>(`/layouts/${id}/duplicate`, {
      method: 'POST'
    });
  },

  async syncLayout(id: string): Promise<{ layout: MapLayout; createdCount: number; updatedCount: number }> {
    return request<{ layout: MapLayout; createdCount: number; updatedCount: number }>(`/layouts/${id}/sync`, {
      method: 'POST'
    });
  },

  // File Upload
  async uploadMapImage(
    dataUrl: string,
    fileName: string,
    fileType: string
  ): Promise<{ url: string; fileName: string; fileType: string; size: number }> {
    return request<{ url: string; fileName: string; fileType: string; size: number }>('/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, fileName, fileType })
    });
  },

  // Demo reset
  async resetDemo(): Promise<void> {
    await request('/demo/reset', { method: 'POST' });
  }
};
