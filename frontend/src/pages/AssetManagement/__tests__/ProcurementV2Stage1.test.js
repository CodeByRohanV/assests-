import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import api from '../../../api';
import AssetLayout from '../../../components/AssetLayout';
import AssetSettingsTab from '../AssetSettingsTab';
import SuppliersPage from '../ProcurementV2/SuppliersPage';
import {
  formatINR,
  formatINRCompact,
  formatDateIN,
  getCurrentFinancialYear,
  ProcurementPermissionsProvider,
} from '../../../utils/procurementV2';

jest.mock('../../../api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
  },
}));

const mockNavigate = jest.fn();
let mockPathname = '/procurement/purchases';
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

describe('Procurement V2 Stage 1 Frontend Tests', () => {
  const originalFlag = process.env.REACT_APP_PROCUREMENT_V2;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPathname = '/procurement/purchases';
    mockSearch = '';
    process.env.REACT_APP_PROCUREMENT_V2 = 'true';
  });

  afterAll(() => {
    process.env.REACT_APP_PROCUREMENT_V2 = originalFlag;
  });

  test('INR Indian digit grouping, Cr/L compact shorthand, and 15 Oct 2026 date formatting', () => {
    expect(formatINR(1188000)).toBe('₹11,88,000');
    expect(formatINR(960000)).toBe('₹9,60,000');
    expect(formatINRCompact(12600000)).toBe('₹1.26 Cr');
    expect(formatINRCompact(5240000)).toBe('₹52.4 L');
    expect(formatDateIN('2026-10-15')).toBe('15-10-2026');
    expect(getCurrentFinancialYear(new Date('2026-10-15'))).toBe('2026-27');
    expect(getCurrentFinancialYear(new Date('2026-03-31'))).toBe('2025-26');
  });

  test('Renders Procurement sidebar sub-items, Contracts link, and Settings tabs', async () => {
    process.env.REACT_APP_PROCUREMENT_V2 = 'true';
    mockPathname = '/procurement/purchases';

    api.get.mockImplementation((url) => {
      if (url === '/procurement-v2/me/permissions') {
        return Promise.resolve({
          data: {
            actorId: 'rohan_EMP001',
            roles: ['ADMIN'],
            permissions: ['finance:settings', 'supplier:manage', 'supplier:approve', 'books:retry'],
            legalEntities: [{ id: 1, code: 'ORION-IN', name: 'Orion Technologies Pvt Ltd' }],
            roleCatalog: [],
          },
        });
      }
      if (url === '/procurement-v2/settings') {
        return Promise.resolve({
          data: {
            quoteMandatoryThreshold: 100000,
            minQuotesRequired: 3,
            capitalisationThreshold: 5000,
            invoiceMatchTolerancePct: 2,
            overReceiptTolerancePct: 0,
            defaultResidualPct: 5,
            poApprovalBudgetOwnerLimit: 50000,
            poApprovalFinanceControllerLimit: 500000,
            booksAdapterMode: 'CSV_FALLBACK',
            booksCsvExportDir: './exports/scaloz-books',
            separationOfDutiesEnabled: true,
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    const { rerender } = render(
      <ProcurementPermissionsProvider>
        <AssetLayout>
          <div>Content</div>
        </AssetLayout>
      </ProcurementPermissionsProvider>
    );

    expect(screen.getByText('Procurement')).toBeInTheDocument();
    expect(screen.getByText('Purchases')).toBeInTheDocument();
    expect(screen.getByText('Depreciation')).toBeInTheDocument();
    expect(screen.getByText('Leases')).toBeInTheDocument();
    expect(screen.getByText('Disposal')).toBeInTheDocument();
    expect(screen.getByText('Contracts')).toBeInTheDocument();

    mockPathname = '/settings/procurement-finance';
    rerender(
      <ProcurementPermissionsProvider>
        <AssetLayout>
          <AssetSettingsTab activeSubTab="procurement-finance" />
        </AssetLayout>
      </ProcurementPermissionsProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Procurement Configuration')).toBeInTheDocument();
      expect(screen.getByText('Financial & Procurement Controls')).toBeInTheDocument();
    });
  });

  test('SuppliersPage loads directory, validates GSTIN, derives state, and displays masked banking', async () => {
    process.env.REACT_APP_PROCUREMENT_V2 = 'true';
    mockPathname = '/procurement/suppliers';

    api.get.mockImplementation((url, config) => {
      if (url === '/procurement-v2/me/permissions') {
        return Promise.resolve({
          data: {
            actorId: 'EMP-PROC-1',
            roles: ['PROCUREMENT_OFFICER'],
            permissions: ['supplier:manage', 'purchase:view_all'],
            legalEntities: [],
            roleCatalog: [],
          },
        });
      }
      if (url === '/procurement-v2/suppliers') {
        const size = config?.params?.size || 8;
        if (size === 1) {
          return Promise.resolve({ data: { totalElements: 1, content: [] } });
        }
        return Promise.resolve({
          data: {
            content: [
              {
                id: 10,
                vendorId: 'SUP-0001',
                vendorName: "O'Brien & Co. Tech Pvt Ltd",
                gstin: '29AAACD1234E1Z5',
                pan: 'AAACD1234E',
                stateName: 'Karnataka',
                paymentTermsLabel: 'Net 30',
                bankAccountMasked: 'XXXX1234',
                approvalStatus: 'APPROVED',
              },
            ],
            totalElements: 1,
            totalPages: 1,
          },
        });
      }
      if (url === '/procurement-v2/suppliers/duplicates') {
        return Promise.resolve({ data: { hasDuplicates: false, matches: [] } });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <ProcurementPermissionsProvider>
        <SuppliersPage />
      </ProcurementPermissionsProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('SUP-0001')).toBeInTheDocument();
      expect(screen.getByText("O'Brien & Co. Tech Pvt Ltd")).toBeInTheDocument();
      expect(screen.getByText('XXXX1234')).toBeInTheDocument();
    });

    // Open New Vendor drawer and test GSTIN auto-fill + client validation
    fireEvent.click(screen.getByRole('button', { name: /New Vendor/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /New Vendor/i })).toBeInTheDocument();
    });

    const nameInput = screen.getByPlaceholderText(/Dell India Pvt. Ltd./i);
    const gstinInput = screen.getByPlaceholderText('29AAACD1234E1Z5');
    fireEvent.change(nameInput, { target: { value: 'New Corporate Vendor (India)' } });
    fireEvent.change(gstinInput, { target: { value: 'INVALID' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit vendor/i }));

    expect(screen.getByText(/Invalid Indian GSTIN/i)).toBeInTheDocument();

    // Valid GSTIN derives state Karnataka (29) and PAN AAACD1234E
    fireEvent.change(gstinInput, { target: { value: '29AAACD1234E1Z5' } });
    expect(screen.getByDisplayValue('AAACD1234E')).toBeInTheDocument();
    expect(screen.getByDisplayValue('29 — Karnataka')).toBeInTheDocument();
  });
});
