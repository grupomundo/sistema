import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Panel from './pages/Panel';
import Ventas from './pages/Ventas';
import Iphones from './pages/Iphones/Iphones';
import ServicioTecnico from './pages/ServicioTecnico/ServicioTecnico';
import Multimarca from './pages/Multimarca/Multimarca';
import Cheques from './pages/Cheques/Cheques';
import Clientes from './pages/Clientes';
import Productos from './pages/Productos';
import Caja from './pages/Caja.jsx';
import Presupuestos from './pages/Presupuestos';
import Senas from './pages/Senas';
import Configuracion from './pages/Configuracion.jsx';
import MiUsuario from './pages/MiUsuario.jsx';
import MercadoPago from './pages/MercadoPago.jsx';
import { ROUTES } from './utils/constants';
import Login from './pages/Login.jsx';
import RouteProtegida from './components/RouteProtegida.jsx';
import RoleBasedRoute from './components/RoleBasedRoute.jsx';
import SucursalLayout from './layouts/SucursalLayout.jsx';
import FaviconUpdater from './components/FaviconUpdater.jsx';
import './App.css';

export default function App() {
  return (
    <Router>
      <FaviconUpdater />
      <Routes>
        <Route path={ROUTES.LOGIN} element={<Login />} />

        <Route element={<RouteProtegida />}>
          <Route element={<SucursalLayout />}>
            {/* Rutas accesibles para todos los roles autenticados */}
            <Route path={ROUTES.PANEL} element={<Panel />} />
            <Route path={ROUTES.IPHONES} element={<Iphones />} />
            <Route path={ROUTES.SERVICIO_TECNICO} element={<ServicioTecnico />} />
            <Route path={ROUTES.MULTIMARCA} element={<Multimarca />} />
            <Route path={ROUTES.CLIENTES} element={<Clientes />} />
            <Route path={ROUTES.PRODUCTOS} element={<Productos />} />
            <Route path={ROUTES.PRESUPUESTOS} element={<Presupuestos />} />
            <Route path={ROUTES.SENAS} element={<Senas />} />
            <Route path={ROUTES.MERCADO_PAGO} element={<MercadoPago />} />
            <Route path={ROUTES.MI_USUARIO} element={<MiUsuario />} />
            
            {/* Rutas accesibles solo para superadmin y admin (no vendedor) */}
            <Route element={<RoleBasedRoute allowedRoles={['superadmin', 'admin']} restrictedMessage="Solo administradores pueden acceder a esta sección." />}>
              <Route path={ROUTES.VENTAS} element={<Ventas />} />
              <Route path={ROUTES.CAJA} element={<Caja />} />
              <Route path={ROUTES.CHEQUES} element={<Cheques />} />
            </Route>

            {/* Rutas accesibles solo para superadmin */}
            <Route element={<RoleBasedRoute allowedRoles={['superadmin']} restrictedMessage="Solo el superadministrador puede acceder a esta sección." />}>
              <Route path={ROUTES.CONFIGURACION} element={<Configuracion />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.PANEL} replace />} />
      </Routes>
    </Router>
  );
}
