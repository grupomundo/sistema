import { Link } from 'react-router-dom';
import {
  FiBarChart2,
  FiDollarSign,
  FiSmartphone,
  FiPhone,
  FiUser,
  FiUsers,
  FiPackage,
  FiFileText,
  FiShield,
  FiBookmark,
  FiSettings,
  FiMapPin,
  FiArrowRight,
  FiHome,
  FiTool,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { SiMercadopago } from 'react-icons/si';
import { useAuth } from '../contexts/AuthContext.jsx';
import { ROUTES } from '../utils/constants';
import './Panel.css';

export default function Panel() {
  const { user, sucursalId } = useAuth();
  const userRole = user?.rol;
  const isSuperAdmin = userRole === 'superadmin';
  const isAdmin = userRole === 'admin';
  
  const whatsappUrl =
    sucursalId === 1
      ? 'https://mc.grupomundo.cloud'
      : sucursalId === 2
      ? 'https://igo.grupomundo.cloud'
      : null;

  // Módulos base accesibles para todos los roles
  const baseModules = [
    {
      path: ROUTES.IPHONES,
      icon: FiSmartphone,
      title: 'iPhone',
      description: 'Gestiona el catálogo de iPhone',
      color: '#10375E',
    },
    {
      path: ROUTES.SERVICIO_TECNICO,
      icon: FiTool,
      title: 'Servicio Técnico',
      description: 'Registra reparaciones y diagnósticos',
      color: '#10375E',
    },
    {
      path: ROUTES.MULTIMARCA,
      icon: FiPhone,
      title: 'Multimarca',
      description: 'Administra otros modelos de teléfonos',
      color: '#10375E',
    },
    {
      path: ROUTES.PRODUCTOS,
      icon: FiPackage,
      title: 'Productos',
      description: 'Controla el inventario de productos',
      color: '#10375E',
    },
    {
      path: ROUTES.CLIENTES,
      icon: FiUser,
      title: 'Clientes',
      description: 'Gestiona la información de clientes',
      color: '#10375E',
    },
    {
      path: ROUTES.PRESUPUESTOS,
      icon: FiFileText,
      title: 'Presupuestos',
      description: 'Crea y administra presupuestos',
      color: '#10375E',
    },
    {
      path: ROUTES.GARANTIAS,
      icon: FiShield,
      title: 'Garantías',
      description: 'Gestiona las garantías de productos',
      color: '#10375E',
    },
    {
      path: ROUTES.SENAS,
      icon: FiBookmark,
      title: 'Señas',
      description: 'Controla las señas registradas',
      color: '#10375E',
    },
    {
      path: ROUTES.MERCADO_PAGO,
      icon: SiMercadopago,
      title: 'Mercado Pago',
      description: 'Consulta movimientos y genera links de cobro',
      color: '#10375E',
    },
  ];

  const adminOnlyModules = (isSuperAdmin || isAdmin)
    ? [
        {
          path: ROUTES.CAJA,
          icon: FiBarChart2,
          title: 'Caja',
          description: 'Control financiero, movimientos y balance de caja',
          color: '#10375E',
        },
        {
          path: ROUTES.VENTAS,
          icon: FiDollarSign,
          title: 'Ventas',
          description: 'Gestiona las ventas y transacciones',
          color: '#10375E',
        },
      ]
    : [];

  const whatsappModule = whatsappUrl
    ? [
        {
          href: whatsappUrl,
          icon: FaWhatsapp,
          title: 'WhatsApp',
          description: 'Accede al portal de WhatsApp de tu sucursal',
          color: '#10375E',
        },
      ]
    : [];

  // Configuración, Usuarios, Sucursales: solo para superadmin
  const superAdminModules = isSuperAdmin
    ? [
        {
          path: ROUTES.CONFIGURACION,
          icon: FiSettings,
          title: 'Configuración',
          description: 'Ajusta la configuración general del sistema',
          color: '#10375E',
        },
        {
          path: ROUTES.USUARIOS,
          icon: FiUsers,
          title: 'Usuarios',
          description: 'Administra los usuarios y sus permisos',
          color: '#10375E',
        },
        {
          path: ROUTES.SUCURSALES,
          icon: FiMapPin,
          title: 'Sucursales',
          description: 'Gestiona la información de las sucursales',
          color: '#10375E',
        },
      ]
    : [];

  const userModules = [
    {
      path: ROUTES.MI_USUARIO,
      icon: FiUser,
      title: 'Mi usuario',
      description: 'Actualizá tu email o contraseña',
      color: '#10375E',
    },
  ];

  const modules = [
    ...baseModules,
    ...adminOnlyModules,
    ...whatsappModule,
    ...superAdminModules,
    ...userModules
  ];

  return (
    <div className="panel">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiHome className="page-icon" />
            Panel de control
          </h1>
          <p className="page-subtitle">Acceso rápido a todos los módulos del sistema</p>
        </div>
      </div>

      <div className="panel-grid">
        {modules.map((module, index) => {
          const Icon = module.icon;
          const key = module.path ?? module.href ?? index;
          const cardContent = (
            <div className="panel-card-content">
              <div
                className="panel-card-icon"
                style={{ backgroundColor: `${module.color}20`, color: module.color }}
              >
                <Icon />
              </div>
              <div className="panel-card-info">
                <h3>{module.title}</h3>
                <p>{module.description}</p>
              </div>
              <div className="panel-card-arrow">
                <FiArrowRight />
              </div>
            </div>
          );
          return (
            module.href ? (
              <a
                key={key}
                href={module.href}
                className="panel-card"
                target="_blank"
                rel="noopener noreferrer"
              >
                {cardContent}
              </a>
            ) : (
              <Link key={key} to={module.path} className="panel-card">
                {cardContent}
              </Link>
            )
          );
        })}
      </div>
    </div>
  );
}

