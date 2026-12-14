import { BrowserRouter as Router, Link, Route, Routes } from "react-router-dom";
import PropertyNavbar from "./components/PropertyNavbar";
import RentalHome from "./pages/RentalHome";

function App() {
  return (
    <Router>
      <div className="property-app">
        <PropertyNavbar />
        <main className="property-app-main">
          <Routes>
            <Route path="/" element={<RentalHome />} />
            <Route path="*" element={<div className="property-loading"><h1>Halaman tidak ditemukan</h1><a href="/">Kembali ke beranda</a></div>} />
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
