import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Layout & Auth
import { AppLayout } from './components/Layout/AppLayout';
import { PrivateRoute } from './components/Auth/PrivateRoute';
import { ErrorBoundary } from './components/UI/ErrorBoundary';

// Auth Pages
import { LoginPage } from './pages/Auth/LoginPage';
import { RegisterPage } from './pages/Auth/RegisterPage';

// Citizen Pages
import { DashboardPage } from './pages/Citizen/DashboardPage';
import { SubmitComplaintPage } from './pages/Citizen/SubmitComplaintPage';
import { MyComplaintsPage } from './pages/Citizen/MyComplaintsPage';
import { ComplaintDetailPage } from './pages/Citizen/ComplaintDetailPage';

// Admin Pages
import { OverviewPage } from './pages/Admin/OverviewPage';
import { AllComplaintsPage } from './pages/Admin/AllComplaintsPage';
import { UsersPage } from './pages/Admin/UsersPage';
import { AnalyticsPage } from './pages/Admin/AnalyticsPage';

// Staff Pages
import { StaffQueuePage } from './pages/Staff/StaffQueuePage';

// Shared Pages
import { MapPage } from './pages/MapPage';

export function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#0a1628',
            color: '#fff',
            border: '1px solid #1e3dbd',
          },
        }}
      />
      <Routes>
        {/* Public Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Citizen Routes */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute allowedRoles={['citizen']}>
              <AppLayout>
                <DashboardPage />
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/submit"
          element={
            <PrivateRoute allowedRoles={['citizen']}>
              <AppLayout>
                <SubmitComplaintPage />
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/my-complaints"
          element={
            <PrivateRoute allowedRoles={['citizen']}>
              <AppLayout>
                <MyComplaintsPage />
              </AppLayout>
            </PrivateRoute>
          }
        />

        {/* Admin Routes */}
        <Route
          path="/admin"
          element={
            <PrivateRoute allowedRoles={['admin']}>
              <AppLayout>
                <ErrorBoundary fallbackTitle="Admin Overview View Issue">
                  <OverviewPage />
                </ErrorBoundary>
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/complaints"
          element={
            <PrivateRoute allowedRoles={['admin']}>
              <AppLayout>
                <ErrorBoundary fallbackTitle="Complaints Management Issue">
                  <AllComplaintsPage />
                </ErrorBoundary>
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <PrivateRoute allowedRoles={['admin']}>
              <AppLayout>
                <ErrorBoundary fallbackTitle="User Directory Issue">
                  <UsersPage />
                </ErrorBoundary>
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/admin/analytics"
          element={
            <PrivateRoute allowedRoles={['admin']}>
              <AppLayout>
                <ErrorBoundary fallbackTitle="Analytics Dashboard Issue">
                  <AnalyticsPage />
                </ErrorBoundary>
              </AppLayout>
            </PrivateRoute>
          }
        />

        {/* Staff Routes */}
        <Route
          path="/staff"
          element={
            <PrivateRoute allowedRoles={['staff']}>
              <AppLayout>
                <StaffQueuePage />
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/staff/complaints"
          element={
            <PrivateRoute allowedRoles={['staff']}>
              <AppLayout>
                <AllComplaintsPage />
              </AppLayout>
            </PrivateRoute>
          }
        />

        {/* Shared Protected Routes */}
        <Route
          path="/complaints/:id"
          element={
            <PrivateRoute>
              <AppLayout>
                <ComplaintDetailPage />
              </AppLayout>
            </PrivateRoute>
          }
        />
        <Route
          path="/map"
          element={
            <PrivateRoute>
              <AppLayout>
                <MapPage />
              </AppLayout>
            </PrivateRoute>
          }
        />

        {/* Default Redirect */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
