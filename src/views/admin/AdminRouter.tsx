import React from 'react';
import { useStore } from '../../context/StoreContext';
import { AdminLayout } from './AdminLayout';
import { DashboardPage } from './DashboardPage';
import { ProductsPage } from './ProductsPage';
import { ProductEditorPage } from './ProductEditorPage';
import { CategoriesPage } from './CategoriesPage';
import { CollectionsPage } from './CollectionsPage';
import { FilesMediaPage } from './FilesMediaPage';
import { VersionsReleasesPage } from './VersionsReleasesPage';
import { UsersManagementPage } from './UsersManagementPage';
import { OrdersPaymentsPage } from './OrdersPaymentsPage';
import { AnalyticsPage } from './AnalyticsPage';
import { ReportsReviewsPage } from './ReportsReviewsPage';
import { AdminSecurityPage } from './AdminSecurityPage';
import { StoreSettingsPage } from './StoreSettingsPage';
import { ADMIN_BTN_PRIMARY, AdminEmptyState } from './AdminShared';

export const AdminRouter: React.FC<{ pathname: string }> = ({ pathname }) => {
  const { navigate } = useStore();

  const renderContent = () => {
    if (pathname === '/security' || pathname === '/security/dashboard') {
      return <DashboardPage />;
    }
    if (pathname === '/security/products') {
      return <ProductsPage />;
    }
    if (pathname === '/security/products/new') {
      return <ProductEditorPage />;
    }
    const editMatch = pathname.match(/^\/security\/products\/([^/]+)\/edit$/);
    if (editMatch?.[1]) {
      return <ProductEditorPage productId={decodeURIComponent(editMatch[1])} />;
    }
    if (pathname === '/security/categories') {
      return <CategoriesPage />;
    }
    if (pathname === '/security/collections') {
      return <CollectionsPage />;
    }
    if (pathname === '/security/files') {
      return <FilesMediaPage />;
    }
    if (pathname === '/security/versions') {
      return <VersionsReleasesPage />;
    }
    if (pathname === '/security/users') {
      return <UsersManagementPage />;
    }
    if (pathname === '/security/orders') {
      return <OrdersPaymentsPage />;
    }
    if (pathname === '/security/analytics') {
      return <AnalyticsPage />;
    }
    if (pathname === '/security/reports') {
      return <ReportsReviewsPage />;
    }
    if (pathname === '/security/security') {
      return <AdminSecurityPage />;
    }
    if (pathname === '/security/settings') {
      return <StoreSettingsPage />;
    }

    return (
      <AdminEmptyState
        title="Admin section not found"
        description={`The route "${pathname}" does not match any Admin Panel page.`}
        action={
          <button
            type="button"
            onClick={() => navigate('/security/dashboard')}
            className={ADMIN_BTN_PRIMARY}
          >
            Return to Dashboard
          </button>
        }
      />
    );
  };

  return <AdminLayout>{renderContent()}</AdminLayout>;
};
