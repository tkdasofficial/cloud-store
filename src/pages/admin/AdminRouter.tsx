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
import { AdminEmptyState } from './AdminShared';

export const AdminRouter: React.FC<{ pathname: string }> = ({ pathname }) => {
  const { navigate } = useStore();

  const renderContent = () => {
    if (pathname === '/admin' || pathname === '/admin/dashboard') {
      return <DashboardPage />;
    }
    if (pathname === '/admin/products') {
      return <ProductsPage />;
    }
    if (pathname === '/admin/products/new') {
      return <ProductEditorPage />;
    }
    const editMatch = pathname.match(/^\/admin\/products\/([^/]+)\/edit$/);
    if (editMatch?.[1]) {
      return <ProductEditorPage productId={decodeURIComponent(editMatch[1])} />;
    }
    if (pathname === '/admin/categories') {
      return <CategoriesPage />;
    }
    if (pathname === '/admin/collections') {
      return <CollectionsPage />;
    }
    if (pathname === '/admin/files') {
      return <FilesMediaPage />;
    }
    if (pathname === '/admin/versions') {
      return <VersionsReleasesPage />;
    }
    if (pathname === '/admin/users') {
      return <UsersManagementPage />;
    }
    if (pathname === '/admin/orders') {
      return <OrdersPaymentsPage />;
    }
    if (pathname === '/admin/analytics') {
      return <AnalyticsPage />;
    }
    if (pathname === '/admin/reports') {
      return <ReportsReviewsPage />;
    }
    if (pathname === '/admin/security') {
      return <AdminSecurityPage />;
    }
    if (pathname === '/admin/settings') {
      return <StoreSettingsPage />;
    }

    return (
      <AdminEmptyState
        title="Admin section not found"
        description={`The route "${pathname}" does not match any Admin Panel page.`}
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/dashboard')}
            className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Return to Dashboard
          </button>
        }
      />
    );
  };

  return <AdminLayout>{renderContent()}</AdminLayout>;
};
