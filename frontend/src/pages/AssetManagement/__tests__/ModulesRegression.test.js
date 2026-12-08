import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import api from '../../../api';
import AssetLayout from '../../../components/AssetLayout';
import AssetMaster from '../AssetMaster';
import AssetAllocation from '../AssetAllocation';
import AssetMaintenanceTab from '../AssetMaintenanceTab';
import AssetReportsTab from '../AssetReportsTab';
import AssetSettingsTab from '../AssetSettingsTab';

jest.mock('../../../components/SmartDatePicker', () => ({
  __esModule: true,
  default: ({ value, onChange, placeholderText }) => (
    <input
      aria-label={placeholderText || 'date-picker'}
      value={value || ''}
      onChange={(e) => onChange && onChange(new Date(e.target.value))}
    />
  ),
}));

jest.mock('../../../components/MaterialDatePicker', () => ({
  __esModule: true,
  default: ({ value, onChange, label }) => (
    <input
      aria-label={label || 'material-date-picker'}
      value={value || ''}
      onChange={(e) => onChange && onChange(e.target.value)}
    />
  ),
}));

// Mock api module to avoid ESM axios issues in Jest and return deterministic data
jest.mock('../../../api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
  },
  API_BASE_URL: 'http://localhost:8084/api',
}));

// Mock react-router-dom for clean isolated routing assertions
const mockNavigate = jest.fn();
let mockPathname = '/assets';
let mockSearch = '';

jest.mock(
  'react-router-dom',
  () => ({
    useLocation: () => ({ pathname: mockPathname, search: mockSearch }),
    useNavigate: () => mockNavigate,
    Link: ({ to, children, ...rest }) => (
      <a href={typeof to === 'string' ? to : '#'} {...rest}>
        {children}
      </a>
    ),
  }),
  { virtual: true }
);

const mockAssets = [
  {
    id: 1,
    assetId: 'AST-0001',
    assetTag: 'TAG-LP-101',
    serialNumber: 'SN-MBP-98214',
    category: { id: 1, name: 'Hardware' },
    subCategory: { id: 5, name: 'Laptops' },
    status: 'IN_STOCK',
    lifecycleState: 'IN_INVENTORY',
    conditionAtStock: 'EXCELLENT',
    price: 185000,
    location: 'Bangalore Tech Hub',
    active: true,
    dynamicValues: {
      'Asset Category': 'Hardware',
      'Asset Model Name': 'MacBook Pro 16',
      'Serial Number': 'SN-MBP-98214',
      Status: 'IN_STOCK',
      Location: 'Bangalore Tech Hub',
      Price: '185000',
      Vendor: '2',
    },
  },
];

const mockAllocations = [
  {
    id: 10,
    allocationId: 'ALOC-2026-001',
    allocationDate: '2026-01-15',
    conditionAtIssue: 'EXCELLENT',
    active: true,
    asset: {
      id: 2,
      assetTag: 'TAG-LP-102',
      serialNumber: 'SN-DELL-55210',
      status: 'ALLOCATED',
      assetModelName: 'Dell Latitude 7440',
      category: { id: 1, name: 'Hardware' },
      dynamicValues: { 'Asset Model Name': 'Dell Latitude 7440', Status: 'ALLOCATED' },
    },
    employee: {
      employeeId: 'EMP-1001',
      displayEmployeeId: '1001',
      firstName: 'Rohan',
      lastName: 'Sharma',
      email: 'rohan@scaloz.com',
    },
  },
];

const mockWorkOrders = [
  {
    id: 20,
    maintenanceId: 'WO-2026-0001',
    assetId: 1,
    title: 'Battery health check',
    type: 'PREVENTIVE',
    maintenanceType: 'PREVENTIVE',
    priority: 'MEDIUM',
    status: 'SCHEDULED',
    scheduledDate: '2026-11-15',
    dueDate: '2026-11-20',
    vendor: 'Dell Technologies Direct',
    estimatedCost: 2500,
    cost: 2500,
    assetTagSnapshot: 'TAG-LP-101',
    assetNameSnapshot: 'MacBook Pro 16',
  },
];

const setupDefaultApiMocks = () => {
  api.get.mockImplementation((url) => {
    if (url.startsWith('/assets/maintenance/kpis')) {
      return Promise.resolve({
        data: { openCount: 1, overdueCount: 0, inProgressCount: 0, completedCount: 0, totalCount: 1, totalCost: 2500 },
      });
    }
    if (url.startsWith('/assets/maintenance/plans')) {
      return Promise.resolve({ data: [] });
    }
    if (url.startsWith('/assets/maintenance')) {
      return Promise.resolve({ data: mockWorkOrders });
    }
    if (url.startsWith('/assets/allocations')) {
      return Promise.resolve({ data: { content: mockAllocations, totalElements: 1 } });
    }
    if (url.startsWith('/assets/options/batch')) {
      return Promise.resolve({
        data: {
          STATUS: [{ id: 1, value: 'IN_STOCK' }, { id: 2, value: 'ALLOCATED' }],
          CONDITION: [{ id: 3, value: 'EXCELLENT' }, { id: 4, value: 'GOOD' }],
          LOCATION: [{ id: 5, value: 'Bangalore Tech Hub' }],
          TEMPLATE_COLUMN: [
            { id: 10, value: 'Asset Category', mandatory: true, sortOrder: 1 },
            { id: 11, value: 'Asset Model', mandatory: true, sortOrder: 2 },
            { id: 12, value: 'Serial No', mandatory: true, sortOrder: 3 },
            { id: 13, value: 'Location', mandatory: false, sortOrder: 4 },
            { id: 14, value: 'Status', mandatory: true, sortOrder: 5 },
          ],
        },
      });
    }
    if (url.startsWith('/assets/options/STATUS')) {
      return Promise.resolve({ data: [{ id: 1, type: 'STATUS', value: 'IN_STOCK', sortOrder: 1, mandatory: true }] });
    }
    if (url.startsWith('/assets/options/CONDITION')) {
      return Promise.resolve({ data: [{ id: 2, type: 'CONDITION', value: 'GOOD', sortOrder: 1, mandatory: true }] });
    }
    if (url.startsWith('/assets/options/TEMPLATE_COLUMN')) {
      return Promise.resolve({
        data: [
          { id: 10, type: 'TEMPLATE_COLUMN', value: 'Asset Category', mandatory: true, sortOrder: 1 },
          { id: 11, type: 'TEMPLATE_COLUMN', value: 'Serial No', mandatory: true, sortOrder: 2 },
        ],
      });
    }
    if (url.startsWith('/assets/options/')) {
      return Promise.resolve({ data: [] });
    }
    if (url.startsWith('/assets/categories')) {
      return Promise.resolve({
        data: [{ id: 1, name: 'Hardware', active: true, parentCategory: null, subCategories: [] }],
      });
    }
    if (url.startsWith('/assets')) {
      return Promise.resolve({ data: mockAssets });
    }
    if (url.startsWith('/employees')) {
      return Promise.resolve({
        data: [{ employeeId: 'EMP-1001', firstName: 'Rohan', lastName: 'Sharma', active: 'yes', department: 'Engineering' }],
      });
    }
    if (url.startsWith('/asset-vendors')) {
      return Promise.resolve({
        data: [{ id: 2, vendorId: 'VEND-002', vendorName: 'Apple India Commercial', status: 'ACTIVE' }],
      });
    }
    return Promise.resolve({ data: [] });
  });

  api.post.mockResolvedValue({ data: [] });
};

describe('Phase 0 Core Module Regression Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    sessionStorage.setItem('token', 'standalone-dev-token');
    sessionStorage.setItem('employeeId', 'rohan_EMP001');
    sessionStorage.setItem('employeeName', 'Rohan Admin');
    sessionStorage.setItem('role', 'ADMIN');
    mockPathname = '/assets';
    mockSearch = '';
    setupDefaultApiMocks();
  });

  test('1. Shell & Sidebar preserve all core navigation links including Procurement baseline', () => {
    render(
      <AssetLayout>
        <div>Content</div>
      </AssetLayout>
    );

    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Asset Register')).toBeInTheDocument();
    expect(screen.getByText('Allocations')).toBeInTheDocument();
    expect(screen.getByText('Maintenance')).toBeInTheDocument();
    expect(screen.getByText('Procurement')).toBeInTheDocument();
    expect(screen.getByText('Reports')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  test('2. Asset Register (AssetMaster) loads and renders asset rows', async () => {
    render(<AssetMaster onAssetChange={jest.fn()} />);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/assets', expect.any(Object));
    });

    expect(await screen.findByText('MacBook Pro 16')).toBeInTheDocument();
    expect(screen.getByText('SN-MBP-98214')).toBeInTheDocument();
  });

  test('3. Allocations (AssetAllocation) loads and displays active allocations', async () => {
    render(<AssetAllocation onAssetChange={jest.fn()} />);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/assets/allocations?size=500');
    });

    expect(await screen.findByText(/Dell Latitude 7440/i)).toBeInTheDocument();
    expect(screen.getByText(/Rohan Sharma/i)).toBeInTheDocument();
  });

  test('4. Maintenance (AssetMaintenanceTab) loads KPIs and work orders', async () => {
    render(<AssetMaintenanceTab onAssetChange={jest.fn()} />);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/assets/maintenance/kpis', expect.any(Object));
      expect(api.get).toHaveBeenCalledWith('/assets/maintenance', expect.any(Object));
    });

    expect(await screen.findByText('WO-2026-0001')).toBeInTheDocument();
    expect(screen.getByText('MacBook Pro 16')).toBeInTheDocument();
    expect(screen.getByText('Dell Technologies Direct')).toBeInTheDocument();
  });

  test('5. Reports (AssetReportsTab) renders report workspace and triggers CSV export', async () => {
    global.URL.createObjectURL = jest.fn(() => 'blob:mock');
    render(<AssetReportsTab />);

    expect(await screen.findByText('Asset Inventory & Utilization')).toBeInTheDocument();
    expect(screen.getByText('Report Generation Workspace')).toBeInTheDocument();
    expect(screen.getByText('Missing / Damaged Assets')).toBeInTheDocument();
    expect(screen.getByText('Allocation History')).toBeInTheDocument();

    const exportButtons = screen.getAllByRole('button', { name: /Export CSV/i });
    expect(exportButtons.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(exportButtons[1]);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/v1/reports/issues/export?format=csv', expect.any(Object));
    });
  });

  test('6. Settings (AssetSettingsTab) renders Dropdown Options & Columns management', async () => {
    mockPathname = '/settings/dropdowns';
    render(<AssetSettingsTab activeSubTab="dropdowns" />);

    expect(screen.getByText('Dropdown Options & Columns')).toBeInTheDocument();
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(expect.stringContaining('/assets/options/STATUS'), expect.any(Object));
    });
    expect(await screen.findByText('Asset Template Columns')).toBeInTheDocument();
  });
});
