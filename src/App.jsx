import React, { Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Link,
  Navigate,
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleRoute from "./components/RoleRoute";
import {
  ADMIN_MANAGER_ROLES,
  ADMIN_ROLES,
  CAR_INTAKE_ROLES,
  FRONT_DESK_GUIDE_ROLES,
  FRONT_DESK_ROLES,
  SCRAPER_GUIDE_ROLES,
  SCRAP_CAR_ROLES,
  SCRAP_PURCHASE_ROLES,
  STAFF_GUIDE_ROLES,
} from "./utils/routeRoles";
import Layout from "./components/layout/Layout";
import ErrorBoundary from "./components/ErrorBoundary";
import { Spin } from "antd";
import Requests from "./pages/Requests";
import AddPartRequest from "./pages/AddPartRequest";
import JunkCarRequests from "./pages/JunkCarRequests";
import AddJunkCarRequest from "./pages/AddJunkCarRequest";
import Inbox from "./pages/Inbox";                               //added by shiva

const Dashboard = React.lazy(() => import("./pages/Dashboard"));
const CarIntake = React.lazy(() => import("./pages/CarIntake"));
const CarIntakeList = React.lazy(() => import("./pages/CarIntakeList"));
const ReadyToScrapList = React.lazy(() => import("./pages/ReadyToScrapList"));      //Added by shiva
const CarIntakeDetails = React.lazy(() => import("./pages/CarIntakeDetails"));
const Login = React.lazy(() => import("./pages/Login"));

import { ConfigProvider, theme } from "antd";
const Make = React.lazy(() => import("./pages/Make"));
const Model = React.lazy(() => import("./pages/Model"));
const Trim = React.lazy(() => import("./pages/Trim"));
const Part = React.lazy(() => import("./pages/Part"));
const Element = React.lazy(() => import("./pages/Element"));
const ElementHub = React.lazy(() => import("./pages/Element/Hub"));
const PartInventoryAdd = React.lazy(() => import("./pages/PartInventory/Add"));
const AddInventoryPage = React.lazy(() =>
  import("./pages/PartInventory/AddInventoryPage")
);
const PartInventoryList = React.lazy(() =>
  import("./pages/PartInventory/List")
);
const AssetTags = React.lazy(() =>
  import("./pages/AssetTags/List")
);
const PartInventoryMaster = React.lazy(() =>
  import("./pages/PartInventory/MasterList")
);
const Dashboard2 = React.lazy(() => import("./pages/Dashboard2"));
const ViewPartsPage = React.lazy(() => import("./pages/ViewPartsPage"));
const CarInventoryList = React.lazy(() => import("./pages/CarInventory/List"));
const AddScrap = React.lazy(() => import("./pages/Scrap/Add"));
const ScrapList = React.lazy(() => import("./pages/Scrap/List"));
const ScrapPurchase = React.lazy(() => import("./pages/ScrapPurchase"));
const SoldProducts = React.lazy(() => import("./pages/SoldProducts"));
const SellerRegister = React.lazy(() => import("./pages/Seller/Register"));
const SellerList = React.lazy(() => import("./pages/Seller/List"));
const BuyerRegister = React.lazy(() => import("./pages/Buyer/Register"));
const BuyerList = React.lazy(() => import("./pages/Buyer/List"));
const AddWaiver = React.lazy(() =>
  import("./pages/Waiver").then((mod) => ({ default: mod.AddWaiver }))
);
const WaiverList = React.lazy(() =>
  import("./pages/Waiver").then((mod) => ({ default: mod.WaiverList }))
);
const WaiverDetails = React.lazy(() =>
  import("./pages/Waiver").then((mod) => ({ default: mod.WaiverDetails }))
);
const CheckedInList = React.lazy(() => import("./pages/CheckIn/CheckedInList"));
const AllCheckins = React.lazy(() => import("./pages/CheckIn/AllCheckins"));
const CarIntakeGuide = React.lazy(() => import("./pages/Guide/CarIntakeGuide"));
const CheckInGuide = React.lazy(() => import("./pages/Guide/CheckInGuide"));
const AdminGuide = React.lazy(() => import("./pages/Guide/AdminGuide"));
const ManagerGuide = React.lazy(() => import("./pages/Guide/ManagerGuide"));
const FrontDeskGuide = React.lazy(() => import("./pages/Guide/FrontDeskGuide"));
const StaffGuide = React.lazy(() => import("./pages/Guide/StaffGuide"));
const ScraperGuide = React.lazy(() => import("./pages/Guide/ScraperGuide"));
const CustomerRegister = React.lazy(() => import("./pages/Customer/Register"));
const CustomerList = React.lazy(() => import("./pages/Customer/List"));

const UserList = React.lazy(() => import("./pages/Users/UserList"));
const AddUser = React.lazy(() => import("./pages/Users/AddUser"));
const EntryFeeSetting = React.lazy(() => import("./pages/Admin/EntryFeeSetting"));
const ErrorCodes = React.lazy(() => import("./pages/ErrorCodes"));
const MarketplaceListings = React.lazy(() => import("./pages/MarketplaceListings"));
const UnifiedInbox = React.lazy(() => import("./pages/UnifiedInbox"));
const Orders = React.lazy(() => import("./pages/Orders"));
const IntegrationManager = React.lazy(() => import("./pages/IntegrationManager"));
const EbayCatalogSync = React.lazy(() => import("./pages/EbayCatalogSyncStatus"));
// Analytics commented out (not deleted) — see Sidebar.jsx. Page code is
// unchanged in src/pages/Analytics.jsx.
// const Analytics = React.lazy(() => import("./pages/Analytics"));

// Create placeholder components for other routes
const PlaceholderPage = ({ title }) => (
  <div className="page-title-box">
    <div className="container-fluid">
      <div className="row align-items-center">
        <div className="col-sm-6">
          <div className="page-title">
            <h4>{title}</h4>
            <ol className="breadcrumb m-0">
              <li className="breadcrumb-item">
                <a href="javascript: void(0);">Scrap Yard</a>
              </li>
              <li className="breadcrumb-item active">{title}</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
    <div className="row">
      <div className="col-12">
        <div className="card">
          <div className="card-body">
            <h4 className="card-title">{title}</h4>
            <p>This page is under development.</p>
          </div>
        </div>
      </div>
    </div>
  </div>
);

// Auth placeholder component (standalone without layout)
const AuthPlaceholderPage = ({ title }) => {
  React.useEffect(() => {
    // Fix body styles for auth page
    document.body.style.display = "block";
    document.body.style.placeItems = "initial";
    document.body.style.minHeight = "100vh";
    document.body.style.margin = "0";
    document.body.style.padding = "0";

    // Also fix the root element
    const rootElement = document.getElementById("root");
    rootElement.style.display = "block";
    rootElement.style.placeItems = "initial";
    rootElement.style.minHeight = "100vh";
    rootElement.style.width = "100%";
  }, []);

  return (
    <div className="authentication-bg bg-primary">
      <div className="home-center">
        <div className="home-desc-center">
          <div className="container">
            <div className="home-btn">
              <Link to="/" className="text-white router-link-active">
                <i className="fas fa-home h2"></i>
              </Link>
            </div>
            <div className="row justify-content-center">
              <div className="col-md-8 col-lg-6 col-xl-5">
                <div className="card">
                  <div className="card-body">
                    <div className="px-2 py-3">
                      <div className="text-center">
                        <Link to="/">
                          <img
                            src="assets/images/logo-dark.png"
                            height="45"
                            alt="logo"
                          />
                        </Link>
                        <h5 className="text-primary mb-2 mt-4">{title}</h5>
                        <p className="text-muted">
                          This page is under development.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-5 text-center text-white">
                  <p>
                    <Link to="/auth-login" className="fw-bold text-white">
                      ← Back to Login
                    </Link>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Dropdowns, date pickers and tooltips open inside the scrolling page area
// (.page-content), so they move with their field when the page scrolls and
// stay under the fixed header instead of floating over other content.
// Modals, drawers and image previews (no trigger element) stay on <body>.
const getPopupContainer = (trigger) =>
  (trigger && trigger.closest && trigger.closest(".page-content")) || document.body;

function App() {
  return (
    <ConfigProvider
      getPopupContainer={getPopupContainer}
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorBgContainer: "#1F293D",
          colorBgLayout: "#1F293D",
          colorBgElevated: "#1F293D",
          colorPrimaryActive: "#525BE5",
        },
        components: {
          Modal: {
            contentBg: "#1F293D",
            headerBg: "#1F293D",
            algorithm: true,
          },
          Card: {
            algorithm: true,
          },
          // Button: { algorithm: true, colorPrimary: "#525BE5" },
        },
      }}
    >
      <AuthProvider>
        <Router>
          <Routes>
            {/* Authentication Routes (without main layout) */}
            <Route
              path="/auth-login"
              element={
                <Suspense
                  fallback={
                    <div style={{ textAlign: "center", padding: 40 }}>
                      <Spin size="large" />
                    </div>
                  }
                >
                  <Login />
                </Suspense>
              }
            />
            <Route
              path="/auth-register"
              element={<AuthPlaceholderPage title="Register" />}
            />
            <Route
              path="/auth-recoverpw"
              element={<AuthPlaceholderPage title="Recover Password" />}
            />
            <Route
              path="/auth-lock-screen"
              element={<AuthPlaceholderPage title="Lock Screen" />}
            />

            {/* Main App Routes (with layout and authentication) */}
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={
                        <div style={{ textAlign: "center", padding: 40 }}>
                          <Spin size="large" />
                        </div>
                      }
                    >
                      <Routes>
                        <Route path="/" element={<Dashboard2 />} />
                        <Route path="/dashboard" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><ErrorBoundary>
                              <Dashboard />
                            </ErrorBoundary></RoleRoute>} />
                        <Route path="/make" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Make /></RoleRoute>} />
                        <Route path="/inventory/parts" element={<RoleRoute roles={CAR_INTAKE_ROLES}><ViewPartsPage /></RoleRoute>} />
                        <Route path="/model" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Model /></RoleRoute>} />
                        <Route path="/trim" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Trim /></RoleRoute>} />
                        <Route path="/inventory/add" element={<RoleRoute roles={CAR_INTAKE_ROLES}><AddInventoryPage /></RoleRoute>} />
                        <Route path="/element" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Element /></RoleRoute>} />
                        <Route path="/element-hub" element={<RoleRoute roles={SCRAP_CAR_ROLES}><ElementHub /></RoleRoute>} />
                        <Route path="/part" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Part /></RoleRoute>} />
                        <Route path="/car-intake" element={<RoleRoute roles={CAR_INTAKE_ROLES}><CarIntake /></RoleRoute>} />
                        {/* By Shiva */}
                        <Route path="/part-requests" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Requests /></RoleRoute>} />  
                        <Route path="/add-part-request" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><AddPartRequest /></RoleRoute>} />
                        <Route path="/inbox" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Inbox /></RoleRoute>} />
                        <Route path="/junk-car-requests" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><JunkCarRequests /></RoleRoute>} />
                        <Route path="/add-junk-car-request" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><AddJunkCarRequest /></RoleRoute>} />
                        {/* end here  */}

                        <Route path="/car-intake-list" element={<RoleRoute roles={CAR_INTAKE_ROLES}><CarIntakeList /></RoleRoute>} />

                        {/* ReadyToScrap Route by shiva */}
                        <Route
                          path="/ready-to-scrap"
                        element={<RoleRoute roles={SCRAP_CAR_ROLES}><ReadyToScrapList /></RoleRoute>}
                        />
                        {/* end here */}
                        
                        {/* Keep details on a specific details route, and use /car-intake/:id for edit (reuse form) */}
                        <Route path="/car-intake/:id" element={<RoleRoute roles={CAR_INTAKE_ROLES}><CarIntake /></RoleRoute>} />
                        <Route
                          path="/car-intake/:id/details"
                          element={<CarIntakeDetails />}
                        />
                        <Route path="/add-inventory" element={<RoleRoute roles={CAR_INTAKE_ROLES}><PartInventoryAdd /></RoleRoute>} />
                        <Route path="/inventory-list" element={<RoleRoute roles={CAR_INTAKE_ROLES}><PartInventoryList /></RoleRoute>} />
                        <Route path="/inventory-master" element={<RoleRoute roles={CAR_INTAKE_ROLES}><PartInventoryMaster /></RoleRoute>} />
                        <Route path="/sold-products" element={<RoleRoute roles={CAR_INTAKE_ROLES}><SoldProducts /></RoleRoute>} />
                        <Route path="/inventory-tags" element={<RoleRoute roles={CAR_INTAKE_ROLES}><AssetTags /></RoleRoute>} />
                        <Route path="/car-inventory" element={<RoleRoute roles={CAR_INTAKE_ROLES}><CarInventoryList /></RoleRoute>} />
                        <Route path="/add-scrap" element={<RoleRoute roles={SCRAP_CAR_ROLES}><AddScrap /></RoleRoute>} />
                        <Route path="/scrap-list" element={<RoleRoute roles={SCRAP_CAR_ROLES}><ScrapList /></RoleRoute>} />
                        {/* Scrap Material Purchase (independent module) */}
                        <Route
                          path="/scrap-purchase"
                          element={<RoleRoute roles={SCRAP_PURCHASE_ROLES}><ScrapPurchase /></RoleRoute>}
                        />
                        <Route path="/customer/list" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerList /></RoleRoute>} />
                        <Route path="/customer/register" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerRegister /></RoleRoute>} />
                        {/* Legacy Routes - redirected to Customer */}
                        <Route path="/seller/list" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerList /></RoleRoute>} />
                        <Route path="/seller/register" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerRegister /></RoleRoute>} />
                        <Route path="/buyer/list" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerList /></RoleRoute>} />
                        <Route path="/buyer/register" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerRegister /></RoleRoute>} />
                        <Route path="/buyer/edit/:id" element={<RoleRoute roles={FRONT_DESK_ROLES}><CustomerRegister /></RoleRoute>} />
                        <Route path="/waivers" element={<RoleRoute roles={FRONT_DESK_ROLES}><WaiverList /></RoleRoute>} />
                        <Route path="/waivers/add" element={<RoleRoute roles={FRONT_DESK_ROLES}><AddWaiver /></RoleRoute>} />
                        <Route path="/waivers/:id" element={<RoleRoute roles={FRONT_DESK_ROLES}><WaiverDetails /></RoleRoute>} />
                        <Route path="/checkins" element={<RoleRoute roles={FRONT_DESK_ROLES}><CheckedInList /></RoleRoute>} />
                        <Route path="/checkins/all" element={<RoleRoute roles={FRONT_DESK_ROLES}><AllCheckins /></RoleRoute>} />

                        {/* Guide Routes */}
                        <Route path="/guide/car-intake" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><CarIntakeGuide /></RoleRoute>} />
                        <Route path="/guide/check-in" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><CheckInGuide /></RoleRoute>} />
                        <Route path="/guide/admin" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><AdminGuide /></RoleRoute>} />
                        <Route path="/guide/manager" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><ManagerGuide /></RoleRoute>} />
                        <Route path="/guide/front-desk" element={<RoleRoute roles={FRONT_DESK_GUIDE_ROLES}><FrontDeskGuide /></RoleRoute>} />
                        <Route path="/guide/staff" element={<RoleRoute roles={STAFF_GUIDE_ROLES}><StaffGuide /></RoleRoute>} />
                        <Route path="/guide/scraper" element={<RoleRoute roles={SCRAPER_GUIDE_ROLES}><ScraperGuide /></RoleRoute>} />

                        {/* User Management */}
                        <Route path="/users/list" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><UserList /></RoleRoute>} />
                        <Route path="/users/add" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><AddUser /></RoleRoute>} />
                        <Route path="/users/edit/:id" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><AddUser /></RoleRoute>} />
                        <Route path="/entry-fee" element={<RoleRoute roles={ADMIN_ROLES}><EntryFeeSetting /></RoleRoute>} />
                        <Route path="/error-codes" element={<ErrorCodes />} />
                        {/* Social & Marketplace Integration Routes */}
                        <Route path="/marketplace-leads" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><MarketplaceListings /></RoleRoute>} />
                        <Route path="/unified-inbox" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><UnifiedInbox /></RoleRoute>} />
                        <Route path="/orders" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><Orders /></RoleRoute>} />
                        <Route path="/integrations" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><IntegrationManager /></RoleRoute>} />
                        <Route path="/ebay-catalog-sync" element={<RoleRoute roles={ADMIN_MANAGER_ROLES}><EbayCatalogSync /></RoleRoute>} />
                        {/* <Route path="/analytics" element={<Analytics />} /> */}
                      </Routes>
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </Router>
      </AuthProvider>
    </ConfigProvider>
  );
}

export default App;