import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import AdminLayout from '../layouts/AdminLayout.jsx';
import Login from '../pages/Login.jsx';
import { FullPageLoader } from '../components/common/States.jsx';
import ErrorBoundary from '../components/common/ErrorBoundary.jsx';

const Dashboard = lazy(() => import('../pages/Dashboard.jsx'));
const Students = lazy(() => import('../pages/Students.jsx'));
const StudentForm = lazy(() => import('../pages/StudentForm.jsx'));
const StudentProfile = lazy(() => import('../pages/StudentProfile.jsx'));
const Attendance = lazy(() => import('../pages/Attendance.jsx'));
const AttendanceSheet = lazy(() => import('../pages/AttendanceSheet.jsx'));
const Notes = lazy(() => import('../pages/Notes.jsx'));
const FormerStudents = lazy(() => import('../pages/FormerStudents.jsx'));
const Notifications = lazy(() => import('../pages/Notifications.jsx'));
const Settings = lazy(() => import('../pages/Settings.jsx'));

function RouteFallback() {
  return <FullPageLoader />;
}

function PageBoundary({ children }) {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<RouteFallback />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PageBoundary>
            <Login />
          </PageBoundary>
        }
      />
      <Route
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route
          index
          element={
            <PageBoundary>
              <Dashboard />
            </PageBoundary>
          }
        />
        <Route
          path="students"
          element={
            <PageBoundary>
              <Students />
            </PageBoundary>
          }
        />
        <Route
          path="students/new"
          element={
            <PageBoundary>
              <StudentForm mode="create" />
            </PageBoundary>
          }
        />
        <Route
          path="students/:id/edit"
          element={
            <PageBoundary>
              <StudentForm mode="edit" />
            </PageBoundary>
          }
        />
        <Route
          path="students/:id/form"
          element={
            <PageBoundary>
              <StudentForm mode="view" />
            </PageBoundary>
          }
        />
        <Route
          path="students/:id"
          element={
            <PageBoundary>
              <StudentProfile />
            </PageBoundary>
          }
        />
        <Route
          path="attendance"
          element={
            <PageBoundary>
              <Attendance />
            </PageBoundary>
          }
        />
        <Route
          path="attendance/sheet"
          element={
            <PageBoundary>
              <AttendanceSheet />
            </PageBoundary>
          }
        />
        <Route
          path="notes"
          element={
            <PageBoundary>
              <Notes />
            </PageBoundary>
          }
        />
        <Route
          path="former-students"
          element={
            <PageBoundary>
              <FormerStudents />
            </PageBoundary>
          }
        />
        <Route
          path="notifications"
          element={
            <PageBoundary>
              <Notifications />
            </PageBoundary>
          }
        />
        <Route
          path="settings"
          element={
            <PageBoundary>
              <Settings />
            </PageBoundary>
          }
        />
        <Route path="admin/profile" element={<Navigate to="/settings" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
