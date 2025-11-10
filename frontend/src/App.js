import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import AlertDetails from './pages/AlertDetails';
import CreateAlert from './pages/CreateAlert';
import AdminConfig from './pages/AdminConfig';
import './App.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    // Initialize state from localStorage to avoid redirect on refresh
    const token = localStorage.getItem('token');
    return !!token;
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Verify token is still valid
    const token = localStorage.getItem('token');
    setIsAuthenticated(!!token);
    setIsLoading(false);
  }, []);

  const PrivateRoute = ({ children }) => {
    if (isLoading) {
      return <div className="loading">Loading...</div>;
    }
    return isAuthenticated ? children : <Navigate to="/login" />;
  };

  return (
    <Router>
      <div className="App">
        <ToastContainer position="top-right" autoClose={3000} />
        <Routes>
          <Route path="/login" element={<Login setIsAuthenticated={setIsAuthenticated} />} />
          <Route
            path="/dashboard"
            element={
              <PrivateRoute>
                <Dashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/alert/:alertId"
            element={
              <PrivateRoute>
                <AlertDetails />
              </PrivateRoute>
            }
          />
          <Route
            path="/create-alert"
            element={
              <PrivateRoute>
                <CreateAlert />
              </PrivateRoute>
            }
          />
          <Route
            path="/admin/config"
            element={
              <PrivateRoute>
                <AdminConfig />
              </PrivateRoute>
            }
          />
          <Route path="/" element={<Navigate to="/dashboard" />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
