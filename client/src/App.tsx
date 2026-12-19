import React from "react";
import { BrowserRouter as Router, Routes, Route, Link } from "react-router-dom";
import PropertyNavbar from "./components/PropertyNavbar";
import RentalHome from "./pages/RentalHome";
import PropertyDetail from "./pages/PropertyDetail";
import RentalDashboard from "./pages/RentalDashboard";
import ProfilePage from "./pages/ProfilePage";
import ForgotPassword from "./pages/ForgotPassword";
import ConfirmResetPassword from "./pages/ConfirmResetPassword";
import Login from "./pages/Login";
import Register from "./pages/Register";

/** Mengatur routing katalog, detail properti, autentikasi, dan dashboard rental. */
function App() {
  return (
    <Router>
      <div className="property-app">
        <PropertyNavbar />
        <main className="property-app-main">
          <Routes>
            <Route path="/" element={<RentalHome />} />
            <Route path="/properties/:id" element={<PropertyDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/login/:role" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/register/:role" element={<Register />} />
            <Route path="/dashboard" element={<RentalDashboard />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ConfirmResetPassword />} />
            <Route
              path="*"
              element={<div className="property-loading"><h1>Halaman tidak ditemukan</h1><a href="/">Kembali ke beranda</a></div>}
            />
          </Routes>
        </main>
        <footer className="property-footer">
          <Link to="/">property<span>hub</span></Link><span>Penginapan yang pas, untuk perjalanan yang berarti.</span><span>© {new Date().getFullYear()} PropertyHub</span>
        </footer>
      </div>
    </Router>
  );
}

export default App;
