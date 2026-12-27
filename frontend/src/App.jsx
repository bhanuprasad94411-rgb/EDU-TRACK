import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProfilePage from './pages/shared/ProfilePage';

import AdminDashboard from './pages/admin/AdminDashboard';
import ManageUsersPage from './pages/admin/ManageUsersPage';
import AdminCoursesPage from './pages/admin/AdminCoursesPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';

import InstructorDashboard from './pages/instructor/InstructorDashboard';
import InstructorCoursesPage from './pages/instructor/InstructorCoursesPage';
import InstructorMaterialsPage from './pages/instructor/InstructorMaterialsPage';
import AIQuestionGeneratorPage from './pages/instructor/AIQuestionGeneratorPage';
import InstructorAssessmentsPage from './pages/instructor/InstructorAssessmentsPage';
import InstructorAnalyticsPage from './pages/instructor/InstructorAnalyticsPage';

import StudentDashboard from './pages/student/StudentDashboard';
import StudentCoursesPage from './pages/student/StudentCoursesPage';
import StudentCourseDetailPage from './pages/student/StudentCourseDetailPage';
import StudentAssessmentsPage from './pages/student/StudentAssessmentsPage';
import AssessmentRunnerPage from './pages/student/AssessmentRunnerPage';
import ResultDetailPage from './pages/student/ResultDetailPage';
import StudentResultsPage from './pages/student/StudentResultsPage';
import StudentRecommendationsPage from './pages/student/StudentRecommendationsPage';
import StudentAnalyticsPage from './pages/student/StudentAnalyticsPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={`/${user.role}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/" element={<RootRedirect />} />

            {/* Distraction-free full-screen exam route (no sidebar or topbar) */}
            <Route
              path="/student/assessments/:id/take"
              element={
                <ProtectedRoute roles={['student']}>
                  <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '24px 20px' }}>
                    <div style={{ maxWidth: 1180, margin: '0 auto' }}>
                      <AssessmentRunnerPage />
                    </div>
                  </div>
                </ProtectedRoute>
              }
            />

            {/* Shared authenticated layout */}
            <Route
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/profile" element={<ProfilePage />} />

              {/* Admin routes */}
              <Route
                path="/admin"
                element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>}
              />
              <Route
                path="/admin/students"
                element={<ProtectedRoute roles={['admin']}><ManageUsersPage role="student" /></ProtectedRoute>}
              />
              <Route
                path="/admin/instructors"
                element={<ProtectedRoute roles={['admin']}><ManageUsersPage role="instructor" /></ProtectedRoute>}
              />
              <Route
                path="/admin/courses"
                element={<ProtectedRoute roles={['admin']}><AdminCoursesPage /></ProtectedRoute>}
              />
              <Route
                path="/admin/analytics"
                element={<ProtectedRoute roles={['admin']}><AdminAnalyticsPage /></ProtectedRoute>}
              />

              {/* Instructor routes */}
              <Route
                path="/instructor"
                element={<ProtectedRoute roles={['instructor']}><InstructorDashboard /></ProtectedRoute>}
              />
              <Route
                path="/instructor/courses"
                element={<ProtectedRoute roles={['instructor']}><InstructorCoursesPage /></ProtectedRoute>}
              />
              <Route
                path="/instructor/materials"
                element={<ProtectedRoute roles={['instructor']}><InstructorMaterialsPage /></ProtectedRoute>}
              />
              <Route
                path="/instructor/ai-questions"
                element={<ProtectedRoute roles={['instructor']}><AIQuestionGeneratorPage /></ProtectedRoute>}
              />
              <Route
                path="/instructor/assessments"
                element={<ProtectedRoute roles={['instructor']}><InstructorAssessmentsPage /></ProtectedRoute>}
              />
              <Route
                path="/instructor/analytics"
                element={<ProtectedRoute roles={['instructor']}><InstructorAnalyticsPage /></ProtectedRoute>}
              />

              {/* Student routes */}
              <Route
                path="/student"
                element={<ProtectedRoute roles={['student']}><StudentDashboard /></ProtectedRoute>}
              />
              <Route
                path="/student/courses"
                element={<ProtectedRoute roles={['student']}><StudentCoursesPage /></ProtectedRoute>}
              />
              <Route
                path="/student/courses/:id"
                element={<ProtectedRoute roles={['student']}><StudentCourseDetailPage /></ProtectedRoute>}
              />
              <Route
                path="/student/assessments"
                element={<ProtectedRoute roles={['student']}><StudentAssessmentsPage /></ProtectedRoute>}
              />
              <Route
                path="/student/results"
                element={<ProtectedRoute roles={['student']}><StudentResultsPage /></ProtectedRoute>}
              />
              <Route
                path="/student/results/:resultId"
                element={<ProtectedRoute roles={['student']}><ResultDetailPage /></ProtectedRoute>}
              />
              <Route
                path="/student/recommendations"
                element={<ProtectedRoute roles={['student']}><StudentRecommendationsPage /></ProtectedRoute>}
              />
              <Route
                path="/student/analytics"
                element={<ProtectedRoute roles={['student']}><StudentAnalyticsPage /></ProtectedRoute>}
              />
            </Route>

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
