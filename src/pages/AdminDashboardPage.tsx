import React from 'react';
import { AdminRouter } from './admin/AdminRouter';

export const AdminDashboardPage: React.FC = () => {
  return <AdminRouter pathname="/security/dashboard" />;
};
