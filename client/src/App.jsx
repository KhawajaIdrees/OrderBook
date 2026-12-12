import { BrowserRouter as Router, Routes, Route, NavLink, Link, useLocation } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faBoxOpen,
  faChartColumn,
  faClipboardList,
  faCreditCard,
  faHouse,
  faRightFromBracket,
  faRightToBracket,
  faUsers
} from '@fortawesome/free-solid-svg-icons';
import Products from './pages/Products';
import Customers from './pages/Customers';
import Orders from './pages/Orders';
import OrderDetails from './pages/OrderDetails';
import Payments from './pages/Payments';
import Reports from './pages/Reports';
import Login from './pages/Login';
import { AuthProvider, useAuth } from './context/AuthContext';
import './App.css';

const navigation = [
  { to: '/', label: 'Home', icon: faHouse },
  { to: '/products', label: 'Products', icon: faBoxOpen },
  { to: '/customers', label: 'Customers', icon: faUsers },
  { to: '/orders', label: 'Orders', icon: faClipboardList },
  { to: '/payments', label: 'Payments', icon: faCreditCard },
  { to: '/reports', label: 'Reports', icon: faChartColumn }
];

function Home() {
  const workspace = navigation.filter(item => item.to !== '/');

  return (
    <section className="home-page">
      <div className="home-hero">
        <div className="home-hero-content">
          <span className="eyebrow">YOUR BUSINESS, IN ONE PLACE</span>
          <h1>Everything in its place. <span>Ready for business.</span></h1>
          <p>Manage your products, customers, orders and payments without losing track of the details.</p>
          <Link className="home-hero-link" to="/orders">
            Go to orders <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
          </Link>
        </div>
        <div className="home-hero-visual" aria-hidden="true">
          <div className="home-hero-glow" />
          <img src="/orderbook-logo.png" alt="" />
        </div>
      </div>

      <div className="home-section-heading">
        <div>
          <span className="eyebrow">WORKSPACE</span>
          <h2>Where would you like to go?</h2>
        </div>
      </div>

      <div className="workspace-grid">
        {workspace.map((item, index) => (
          <Link className="workspace-card" to={item.to} key={item.to}>
            <span className={`workspace-icon workspace-icon-${index}`}>
              <FontAwesomeIcon icon={item.icon} />
            </span>
            <span className="workspace-card-copy">
              <strong>{item.label}</strong>
              <span>Open {item.label.toLowerCase()}</span>
            </span>
            <FontAwesomeIcon className="workspace-arrow" icon={faArrowRight} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function HomeOrLogin() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Login />;
  return <Home />;
}

function AppShell() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const onLoginPage = !user && (location.pathname === '/' || location.pathname === '/login');

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className={`app-header-inner${onLoginPage ? ' is-login' : ''}`}>
          <Link className="app-brand" to="/" aria-label="OrderBook home">
            <img className="app-brand-logo" src="/orderbook-logo.png" alt="" />
          </Link>

          {onLoginPage ? (
            <div className="app-header-aside">
              <a className="app-header-help" href="mailto:support@orderbook.local">Need help?</a>
            </div>
          ) : (
            <>
              <nav className="app-navigation" aria-label="Main navigation">
                {navigation.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
                  >
                    <FontAwesomeIcon icon={item.icon} aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>

              {user ? (
                <div className="app-auth-slot">
                  <span className="app-user-name" title={user.email}>{user.name}</span>
                  <button className="app-login-button" type="button" onClick={logout}>
                    <FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              ) : (
                <Link className="app-login-button" to="/login">
                  <FontAwesomeIcon icon={faRightToBracket} aria-hidden="true" />
                  <span>Login</span>
                </Link>
              )}
            </>
          )}
        </div>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomeOrLogin />} />
          <Route path="/login" element={<Login />} />
          <Route path="/products" element={<Products />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetails />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/reports" element={<Reports />} />
        </Routes>
      </main>

      <footer className="app-footer">
        <span className="app-footer-brand"><img src="/orderbook-logo.png" alt="" /></span>
        <span>Thoughtful tools for your everyday business.</span>
      </footer>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </Router>
  );
}

export default App;
