import { Link, useLocation } from 'react-router-dom';
import {
  FiHome,
  FiBarChart2,
  FiDollarSign,
  FiSmartphone,
  FiUser,
  FiPackage,
  FiFileText,
  FiCreditCard,
  FiSettings,
  FiTool,
  FiFile,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { SiMercadopago } from 'react-icons/si';
import { ROUTES } from '../../utils/constants';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './Sidebar.css';

export default function Sidebar({ isMobileMenuOpen, onClose }) {
  const location = useLocation();
  const { user, sucursalId } = useAuth();
  const userRole = user?.rol;
  const isSuperAdmin = userRole === 'superadmin';
  const isAdmin = userRole === 'admin';
  const isVendedor = userRole === 'vendedor';
  
  const whatsappUrl =
    sucursalId === 1
      ? 'https://mc.grupomundo.cloud'
      : sucursalId === 2
      ? 'https://igo.grupomundo.cloud'
      : null;

  // Items base accesibles para todos los roles
  const baseItems = [
    { path: ROUTES.PANEL, icon: FiHome, label: 'Panel' },
    { path: ROUTES.IPHONES, icon: FiSmartphone, label: 'iPhones' },
    { path: ROUTES.SERVICIO_TECNICO, icon: FiTool, label: 'Servicio Técnico' },
    { path: ROUTES.MULTIMARCA, icon: FiSmartphone, label: 'Multimarca' },
    { path: ROUTES.PRODUCTOS, icon: FiPackage, label: 'Productos' },
    { path: ROUTES.CLIENTES, icon: FiUser, label: 'Clientes' },
    { path: ROUTES.PRESUPUESTOS, icon: FiFileText, label: 'Presupuestos' },
    { path: ROUTES.SENAS, icon: FiCreditCard, label: 'Señas' },
    { path: ROUTES.MERCADO_PAGO, icon: SiMercadopago, label: 'Mercado Pago' },
  ];

  const adminOnlyItems = (isSuperAdmin || isAdmin)
    ? [
        { path: ROUTES.CAJA, icon: FiBarChart2, label: 'Caja' },
        { path: ROUTES.VENTAS, icon: FiDollarSign, label: 'Ventas' },
        { path: ROUTES.CHEQUES, icon: FiFile, label: 'Cheques' },
      ]
    : [];

  const superAdminItems = isSuperAdmin
    ? [
        { path: ROUTES.CONFIGURACION, icon: FiSettings, label: 'Configuración' },
      ]
    : [];

  const userItems = [
    { path: ROUTES.MI_USUARIO, icon: FiUser, label: 'Mi usuario' },
  ];

  const whatsappItem = whatsappUrl
    ? [{ href: whatsappUrl, icon: FaWhatsapp, label: 'WhatsApp' }]
    : [];

  const menuItems = [
    ...baseItems,
    ...adminOnlyItems,
    ...whatsappItem,
    ...superAdminItems,
    ...userItems
  ];

  const handleItemClick = () => {
    if (onClose) {
      onClose();
    }
  };

  return (
    <>
      <div className={`sidebar-overlay ${isMobileMenuOpen ? 'sidebar-overlay-visible' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isMobileMenuOpen ? 'sidebar-open' : ''}`}>
        <ul className="sidebar-menu">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.path ? location.pathname === item.path : false;
            const content = (
              <>
                <Icon className="sidebar-icon" />
                <span>{item.label}</span>
              </>
            );

            return (
              <li key={item.path ?? item.href}>
                {item.href ? (
                  <a
                    href={item.href}
                    className="sidebar-item"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleItemClick}
                  >
                    {content}
                  </a>
                ) : (
                  <Link
                    to={item.path}
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={handleItemClick}
                  >
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </aside>
    </>
  );
}

