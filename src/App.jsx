import { Routes, Route } from 'react-router-dom'
import Header from './components/Header'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import { ToastProvider } from './components/Toast'
import Home from './pages/Home'
import ReadyBouquets from './pages/ReadyBouquets'
import Cart from './pages/Cart'
import Checkout from './pages/Checkout'
import Payment from './pages/Payment'
import OrderSuccess from './pages/OrderSuccess'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import Profile from './pages/Profile'
import NotFound from './pages/NotFound'
import AdminHome from './pages/admin/AdminHome'
import AdminOrders from './pages/admin/AdminOrders'
import AdminFlowers from './pages/admin/AdminFlowers'
import AdminStock from './pages/admin/AdminStock'
import AdminDecor from './pages/admin/AdminDecor'
import AdminCategories from './pages/admin/AdminCategories'
import AdminBouquets from './pages/admin/AdminBouquets'
import AdminUsers from './pages/admin/AdminUsers'
import AdminPayments from './pages/admin/AdminPayments'
import AdminFlorist from './pages/admin/AdminFlorist'

export default function App() {
  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/ready" element={<ReadyBouquets />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/pay/:id" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
            <Route path="/orders/:id/success" element={<ProtectedRoute><OrderSuccess /></ProtectedRoute>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute adminOnly><AdminHome /></ProtectedRoute>} />
            <Route path="/admin/orders" element={<ProtectedRoute adminOnly><AdminOrders /></ProtectedRoute>} />
            <Route path="/admin/florist" element={<ProtectedRoute adminOnly><AdminFlorist /></ProtectedRoute>} />
            <Route path="/admin/flowers" element={<ProtectedRoute adminOnly><AdminFlowers /></ProtectedRoute>} />
            <Route path="/admin/stock" element={<ProtectedRoute adminOnly><AdminStock /></ProtectedRoute>} />
            <Route path="/admin/decor" element={<ProtectedRoute adminOnly><AdminDecor /></ProtectedRoute>} />
            <Route path="/admin/categories" element={<ProtectedRoute adminOnly><AdminCategories /></ProtectedRoute>} />
            <Route path="/admin/bouquets" element={<ProtectedRoute adminOnly><AdminBouquets /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>} />
            <Route path="/admin/payments" element={<ProtectedRoute adminOnly><AdminPayments /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </ToastProvider>
  )
}