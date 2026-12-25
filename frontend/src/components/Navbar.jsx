import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationsDropdown from './NotificationsDropdown';

export const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleReportClick = (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/report' } } });
    } else {
      navigate('/report');
    }
    setMenuOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header style={{ borderBottom: '2px solid #e5e7eb', background: '#fff' }} className="sticky top-0 z-40">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 text-blue-700 font-bold text-xl">
          🔍 FoundIt
        </Link>

        {/* Desktop nav */}
        <nav className="hidden sm:flex items-center gap-3">
          <Link
            to="/"
            className={`px-3 py-1.5 rounded text-sm font-medium ${
              location.pathname === '/' ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            Browse Items
          </Link>

          <button
            onClick={handleReportClick}
            className="px-3 py-1.5 bg-blue-600 text-white text-sm font-medium rounded hover:bg-blue-700"
          >
            + Report Item
          </button>

          {isAuthenticated ? (
            <>
              <Link
                to="/dashboard"
                className={`px-3 py-1.5 rounded text-sm font-medium ${
                  location.pathname === '/dashboard' ? 'bg-blue-100 text-blue-700' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Dashboard
              </Link>
              <NotificationsDropdown />
              <span className="text-sm text-gray-600">Hi, {user?.name?.split(' ')[0]}</span>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded">
                Login
              </Link>
              <Link to="/register" className="px-3 py-1.5 text-sm text-blue-600 border border-blue-300 rounded hover:bg-blue-50">
                Register
              </Link>
            </>
          )}
        </nav>

        {/* Mobile hamburger */}
        <button
          className="sm:hidden text-gray-700 text-2xl"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          ☰
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="sm:hidden border-t border-gray-200 bg-white px-4 py-3 flex flex-col gap-2">
          <Link to="/" onClick={() => setMenuOpen(false)} className="text-sm text-gray-700 py-1">Browse Items</Link>
          <button onClick={handleReportClick} className="text-left text-sm text-blue-600 py-1">+ Report Item</button>
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" onClick={() => setMenuOpen(false)} className="text-sm text-gray-700 py-1">Dashboard</Link>
              <button onClick={handleLogout} className="text-left text-sm text-red-600 py-1">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setMenuOpen(false)} className="text-sm text-gray-700 py-1">Login</Link>
              <Link to="/register" onClick={() => setMenuOpen(false)} className="text-sm text-blue-600 py-1">Register</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
