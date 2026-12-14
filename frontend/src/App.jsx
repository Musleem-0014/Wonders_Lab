import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Shell Enhancements
import ErrorBoundary from './components/ErrorBoundary';

// Student pages
import StudentLogin from './pages/StudentLogin';
import StudentDashboard from './pages/StudentDashboard';
import SubjectSelection from './pages/SubjectSelection';
import ExamInterface from './pages/ExamInterface';
import ResultPage from './pages/ResultPage';

// Admin layout + pages
import AdminLayout from './pages/AdminLayout';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import StudentManagement from './pages/admin/StudentManagement';
import ExamSetup from './pages/admin/ExamSetup';
import QuestionList from './pages/admin/QuestionList';
import QuestionUpload from './pages/admin/QuestionUpload';
import AnalyticsDashboard from './pages/admin/AnalyticsDashboard';
import StudentReport from './pages/admin/StudentReport';

// ─── Route Guards ─────────────────────────────────────────────────────────────
const PrivateAdminRoute = ({ children }) => {
  return localStorage.getItem('admin_token') ? children : <Navigate to="/admin/login" replace />;
};

const PrivateStudentRoute = ({ children }) => {
  return localStorage.getItem('student_session') ? children : <Navigate to="/" replace />;
};

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <div className="min-h-screen bg-gray-50 text-gray-900 font-sans antialiased">
          {/* Global Toast Configuration */}
          <Toaster
            position="top-right"
            toastOptions={{
              className: 'font-semibold text-sm shadow-xl border border-gray-100 rounded-xl',
              duration: 4000
            }}
          />

          <Routes>
            {/* ── Student Routes ── */}
            <Route path="/" element={<StudentLogin />} />
            <Route path="/student/dashboard" element={<PrivateStudentRoute><StudentDashboard /></PrivateStudentRoute>} />
            <Route path="/student/subjects" element={<PrivateStudentRoute><SubjectSelection /></PrivateStudentRoute>} />
            <Route path="/student/exam" element={<PrivateStudentRoute><ExamInterface /></PrivateStudentRoute>} />
            <Route path="/student/result" element={<PrivateStudentRoute><ResultPage /></PrivateStudentRoute>} />

            {/* ── Admin Login ── */}
            <Route path="/admin/login" element={<AdminLogin />} />

            {/* ── Admin Protected Layout (shared sidebar) ── */}
            <Route
              path="/admin"
              element={
                <PrivateAdminRoute>
                  <AdminLayout />
                </PrivateAdminRoute>
              }
            >
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="students" element={<StudentManagement />} />
              <Route path="exams" element={<ExamSetup />} />
              <Route path="questions" element={<QuestionList />} />
              <Route path="upload" element={<QuestionUpload />} />
              <Route path="analytics" element={<AnalyticsDashboard />} />
              <Route path="analytics/student/:id" element={<StudentReport />} />
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
