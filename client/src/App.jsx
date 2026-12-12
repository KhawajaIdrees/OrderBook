import { BrowserRouter as Router, Routes, Route, NavLink, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faBoxOpen,
  faChartColumn,
  faClipboardList,
  faCreditCard,
  faChevronDown,
  faGear,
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
import Settings from './pages/Settings';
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
  const { user } = useAuth();
  const storeName = user?.store_name?.trim() || 'Your store';
  const isDemoUser = user?.username === 'idrees';
  const displayStoreName = isDemoUser ? 'Demo Store' : storeName;
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const workspace = navigation.filter(item => item.to !== '/');

  useEffect(() => {
    let active = true;
    Promise.all([axios.get('/api/orders'), axios.get('/api/products')])
      .then(([ordersResponse, productsResponse]) => {
        if (!active) return;
        setOrders(ordersResponse.data);
        setProducts(productsResponse.data);
      })
      .catch((error) => console.error('Could not load store overview:', error));
    return () => {
      active = false;
    };
  }, []);

  const openOrders = orders.filter(order => !['Delivered', 'Cancelled'].includes(order.status)).length;
  const lowStockProducts = products.filter(product =>
    product.quantity_in_stock !== null
    && product.quantity_in_stock !== undefined
    && product.quantity_in_stock <= product.reorder_level
  );

  return (
    <section className="home-page">
      {isDemoUser && (
        <aside className="home-demo-notice">
          <strong>You’re using the demo account</strong>
          <Link to="/orders">Browse sample orders</Link>
        </aside>
      )}

      <div className="home-hero">
        <div className="home-hero-content">
          <span className="eyebrow">WELCOME TO YOUR STORE</span>
          <h1>{displayStoreName}</h1>
          <p className="home-hero-tagline">{isDemoUser ? 'Demo account' : 'Ready for business.'}</p>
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

      <div className="seller-overview-grid">
        <Link className="seller-overview-card" to="/orders">
          <span className="seller-overview-icon seller-overview-orders">
            <FontAwesomeIcon icon={faClipboardList} aria-hidden="true" />
          </span>
          <span><strong>{openOrders}</strong><span>Orders to fulfill</span></span>
          <FontAwesomeIcon className="workspace-arrow" icon={faArrowRight} aria-hidden="true" />
        </Link>
        <Link className="seller-overview-card" to="/products">
          <span className="seller-overview-icon seller-overview-stock">
            <FontAwesomeIcon icon={faBoxOpen} aria-hidden="true" />
          </span>
          <span><strong>{lowStockProducts.length}</strong><span>Products at or below reorder level</span></span>
          <FontAwesomeIcon className="workspace-arrow" icon={faArrowRight} aria-hidden="true" />
        </Link>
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

function ProtectedRoute({ children, personalOnly = false }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (personalOnly && user.username === 'idrees') return <Navigate to="/" replace />;
  return children;
}

function HomeOrLogin() {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (!user) return <Login />;
  return <Home />;
}

function AppShell() {
  const { user, logout, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState('');
  const onLoginPage = !user && (location.pathname === '/' || location.pathname === '/login');
  const storeName = user?.store_name?.trim() || 'Your store';
  const isDemoUser = user?.username === 'idrees';
  const displayStoreName = isDemoUser ? 'Demo Store' : storeName;

  const loginToDemo = async () => {
    setDemoBusy(true);
    setDemoError('');
    try {
      await login('idrees', '123');
      navigate('/');
    } catch (error) {
      setDemoError(error.response?.data?.error || 'Could not open the demo store. Check that the database is set up.');
    } finally {
      setDemoBusy(false);
    }
  };

  const returnToLogin = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className={`app-header-inner${onLoginPage ? ' is-login' : ''}`}>
          <Link className="app-brand" to="/" aria-label="OrderBook home">
            <img className="app-brand-logo" src="/orderbook-logo.png" alt="" />
          </Link>

          {onLoginPage ? (
            <div className="app-header-aside">
              <button
                type="button"
                className="app-header-demo-button"
                onClick={loginToDemo}
                disabled={demoBusy}
              >
                {demoBusy ? 'Opening demo...' : 'Try demo store'}
              </button>
              <a className="app-header-help" href="mailto:support@orderbook.local">Need help?</a>
              {demoError && <span className="app-header-demo-error" role="alert">{demoError}</span>}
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
                <div className="app-header-user-actions">
                  <details className="app-account-menu">
                    <summary className="app-account-trigger" aria-label={`Open ${isDemoUser ? 'demo account' : displayStoreName} menu`}>
                      <span className="app-account-store" title={displayStoreName}>
                        <span>{isDemoUser ? 'DEMO ACCOUNT' : 'WELCOME TO'}</span>
                        <strong>{displayStoreName}</strong>
                      </span>
                      <FontAwesomeIcon icon={faChevronDown} aria-hidden="true" />
                    </summary>
                    <div className="app-account-dropdown">
                      {isDemoUser ? (
                        <div className="app-account-dropdown-message">
                          <strong>Welcome to your demo account</strong>
                          <span>Use Login to switch to your personal account.</span>
                        </div>
                      ) : (
                        <>
                          <Link to="/settings" className="app-account-menu-item">
                            <FontAwesomeIcon icon={faGear} aria-hidden="true" />
                            <span>Settings</span>
                          </Link>
                          <button className="app-account-menu-item" type="button" onClick={logout}>
                            <FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" />
                            <span>Logout</span>
                          </button>
                        </>
                      )}
                    </div>
                  </details>
                  {isDemoUser && (
                    <button
                      type="button"
                      className="app-account-login-button"
                      onClick={returnToLogin}
                      aria-label="Log out of the demo and return to login"
                    >
                      Login
                    </button>
                  )}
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
          <Route path="/products" element={<ProtectedRoute><Products /></ProtectedRoute>} />
          <Route path="/customers" element={<ProtectedRoute><Customers /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
          <Route path="/orders/:id" element={<ProtectedRoute><OrderDetails /></ProtectedRoute>} />
          <Route path="/payments" element={<ProtectedRoute><Payments /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute personalOnly><Settings /></ProtectedRoute>} />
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
