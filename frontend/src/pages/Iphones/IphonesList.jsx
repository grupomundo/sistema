import { useState, useMemo, useEffect } from 'react';
import { FiSmartphone, FiEdit2, FiTrash2, FiRefreshCw, FiSearch, FiFilter, FiPackage, FiBattery, FiHash, FiMapPin, FiDollarSign, FiCalendar, FiInfo, FiHardDrive, FiDroplet, FiBox, FiChevronDown, FiChevronUp, FiBarChart2, FiMoreVertical, FiTool } from 'react-icons/fi';
import modelosiPhoneService from '../../services/modelosiPhoneService';
import iphonesService from '../../services/iphonesService';
import sucursalService from '../../services/sucursalService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useDollarBlue } from '../../contexts/DollarBlueContext.jsx';
import './IphonesList.css';

const imagenesIphone = import.meta.glob('../../public/img/iPhone/*.jpg', {
  eager: true,
  import: 'default',
});

const normalizarClaveImagen = (valor = '') =>
  valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();

const mapaImagenesIphone = Object.entries(imagenesIphone).reduce((acc, [ruta, src]) => {
  const nombreArchivo = ruta.split('/').pop()?.replace('.jpg', '') ?? '';
  const clave = normalizarClaveImagen(nombreArchivo);
  if (clave) {
    acc[clave] = src;
  }
  return acc;
}, {});

const obtenerImagenIphone = (modelo = '', color = '') => {
  const claves = [];
  if (modelo && color) {
    claves.push(`${modelo}_${color}`);
    claves.push(`${modelo}${color}`);
  }
  if (modelo) {
    claves.push(modelo);
  }

  for (const clave of claves) {
    const normalizada = normalizarClaveImagen(clave);
    if (normalizada && mapaImagenesIphone[normalizada]) {
      return mapaImagenesIphone[normalizada];
    }
  }

  return null;
};

// Función para formatear IMEI con patrón 2-6-6-1
const formatIMEI = (value) => {
  if (!value) return '';
  // Solo permitir números
  const numbers = value.replace(/\D/g, '');
  
  // Limitar a 15 dígitos
  const limited = numbers.slice(0, 15);
  
  // Aplicar formato 2-6-6-1
  if (limited.length <= 2) {
    return limited;
  } else if (limited.length <= 8) {
    return `${limited.slice(0, 2)} ${limited.slice(2)}`;
  } else if (limited.length <= 14) {
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
  } else {
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
  }
};

export default function IphonesList({ 
  iphones, 
  loading, 
  error, 
  onEdit, 
  onDelete, 
  onVerInfo,
  onRefresh,
  onEnviarAServicioTecnico,
  modoSeleccion = false,
  onActualizarEstadosMasivo,
  actualizandoEstados = false,
  onCambiarUbicacionMasivo
}) {
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroModelo, setFiltroModelo] = useState('');
  const [filtroColor, setFiltroColor] = useState('');
  const [filtroAlmacenamiento, setFiltroAlmacenamiento] = useState('');
  const [filtroBateria, setFiltroBateria] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('Disponible');
  const [filtroUbicacion, setFiltroUbicacion] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('Mas recientes');
  const [direccionOrden, setDireccionOrden] = useState('ascendente');
  const [imagenAmpliada, setImagenAmpliada] = useState(null);
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  const [estadisticasExpandidas, setEstadisticasExpandidas] = useState(false);
  const [modelosOrden, setModelosOrden] = useState([]);
  const [equiposSeleccionados, setEquiposSeleccionados] = useState(new Set());
  const [menuContextual, setMenuContextual] = useState(null);
  const [mostrarSelectorUbicacion, setMostrarSelectorUbicacion] = useState(false);
  const [mostrarSelectorEstado, setMostrarSelectorEstado] = useState(false);
  const [menuTarjetaAbierto, setMenuTarjetaAbierto] = useState(null);
  const [mostrarModalModelos, setMostrarModalModelos] = useState(false);
  const [valorStock, setValorStock] = useState([]);
  const [sucursales, setSucursales] = useState([]);

  const { user } = useAuth();
  const { usdBlue } = useDollarBlue();
  const esAdmin = user?.rol === 'admin' || user?.rol === 'superadmin';

  useEffect(() => {
    if (esAdmin) {
      iphonesService.getValorStock()
        .then(data => setValorStock(Array.isArray(data) ? data : []))
        .catch(() => setValorStock([]));
    }
  }, [esAdmin]);

  useEffect(() => {
    sucursalService.getAll()
      .then(data => setSucursales(Array.isArray(data) ? data : []))
      .catch(() => setSucursales([]));
  }, []);

  const ubicacionesDisponibles = useMemo(() => {
    const opciones = sucursales.map(s => s.direccion).filter(Boolean);
    opciones.push('Servicio Técnico');
    return opciones;
  }, [sucursales]);
  
  // Estados disponibles
  const estadosDisponibles = [
    'Disponible',
    'Vendido',
    'Vendido (cargar venta)',
    'Reservado',
    'Servicio Técnico'
  ];

  // Cargar el orden de los modelos
  useEffect(() => {
    const loadModelos = async () => {
      try {
        const data = await modelosiPhoneService.getAll();
        const modelosList = Array.isArray(data) ? data : [];
        // Extraer solo los nombres de los modelos y mantener el orden
        const nombresModelos = modelosList.map(m => typeof m === 'string' ? m : m?.modelo).filter(Boolean);
        setModelosOrden(nombresModelos);
      } catch (err) {
        console.error('Error al cargar modelos:', err);
      }
    };
    loadModelos();
  }, []);

  // Función para normalizar almacenamiento a número
  const normalizarAlmacenamiento = (almacenamiento) => {
    if (!almacenamiento) return 0;
    const numero = parseInt(almacenamiento.toString().replace(/[^0-9]/g, ''), 10);
    return isNaN(numero) ? 0 : numero;
  };

  // Función para normalizar batería a número
  const normalizarBateria = (bateria) => {
    if (!bateria) return 0;
    const numero = parseFloat(bateria.toString().replace('%', '').trim());
    return isNaN(numero) ? 0 : numero;
  };

  // Función para obtener el rango de batería
  const obtenerRangoBateria = (bateriaStr) => {
    if (!bateriaStr) return null;
    
    // Extraer el número del string (puede ser "100%", "95%", etc.)
    const numero = parseFloat(bateriaStr.toString().replace('%', '').trim());
    
    if (isNaN(numero)) return null;
    
    if (numero === 100) return '100%';
    // Menos de 100 pero más de 95 (incluye desde 95 hasta 99.99)
    if (numero >= 95 && numero < 100) return '95-99%';
    // Menos de 95 pero más de 90 (incluye desde 90.01 hasta 94.99, y también 90 exacto)
    if (numero >= 90 && numero < 95) return '90-94%';
    // Menos de 90 pero más de 85 (incluye desde 85.01 hasta 89.99, y también 85 exacto)
    if (numero >= 85 && numero < 90) return '85-89%';
    // Menos de 85 y más de 80 (incluye desde 80.01 hasta 84.99, y también 80 exacto)
    if (numero >= 80 && numero < 85) return '80-84%';
    // Menos de 80
    if (numero < 80) return 'Menos de 80%';
    
    return null;
  };

  // Filtrar y ordenar iPhones
  const iphonesFiltrados = useMemo(() => {
    let filtrados = iphones.filter((iphone) => {
      // Filtro de búsqueda general (modelo, IMEI, color, almacenamiento)
      if (filtroBusqueda) {
        const busqueda = filtroBusqueda.toLowerCase();
        const matchBusqueda = 
          iphone.modelo?.toLowerCase().includes(busqueda) ||
          iphone.imei?.toLowerCase().includes(busqueda) ||
          iphone.color?.toLowerCase().includes(busqueda) ||
          iphone.almacenamiento?.toLowerCase().includes(busqueda);
        if (!matchBusqueda) return false;
      }

      // Filtro por modelo
      if (filtroModelo && iphone.modelo?.toLowerCase() !== filtroModelo.toLowerCase()) return false;

      // Filtro por color
      if (filtroColor && iphone.color?.toLowerCase() !== filtroColor.toLowerCase()) return false;

      // Filtro por almacenamiento
      if (filtroAlmacenamiento && iphone.almacenamiento?.toLowerCase() !== filtroAlmacenamiento.toLowerCase()) return false;

      // Filtro por batería (por rango)
      if (filtroBateria) {
        const rangoBateria = obtenerRangoBateria(iphone.bateria);
        if (rangoBateria !== filtroBateria) return false;
      }

      // Filtro por estado
      if (filtroEstado && iphone.estado !== filtroEstado) return false;

      // Filtro por ubicación
      if (filtroUbicacion && iphone.ubicacion?.toLowerCase() !== filtroUbicacion.toLowerCase()) return false;

      return true;
    });

    // Ordenar según los criterios seleccionados
    if (ordenarPor && ordenarPor !== '') {
      filtrados = [...filtrados].sort((a, b) => {
        let comparacion = 0;

        switch (ordenarPor) {
          case 'Mas recientes':
            const fechaA = a.fecha_ingreso ? new Date(a.fecha_ingreso).getTime() : 0;
            const fechaB = b.fecha_ingreso ? new Date(b.fecha_ingreso).getTime() : 0;
            comparacion = fechaB - fechaA; // Más recientes primero por defecto
            break;

          case 'Modelo':
            const modeloA = (a.modelo || '').toLowerCase();
            const modeloB = (b.modelo || '').toLowerCase();
            comparacion = modeloA.localeCompare(modeloB);
            break;

          case 'Precio':
            const precioA = a.precio_usd ?? 0;
            const precioB = b.precio_usd ?? 0;
            comparacion = precioA - precioB;
            break;

          case 'Almacenamiento':
            const almacA = normalizarAlmacenamiento(a.almacenamiento);
            const almacB = normalizarAlmacenamiento(b.almacenamiento);
            comparacion = almacA - almacB;
            break;

          case 'Bateria':
            const batA = normalizarBateria(a.bateria);
            const batB = normalizarBateria(b.bateria);
            comparacion = batA - batB;
            break;

          default:
            return 0;
        }

        // Aplicar dirección de ordenamiento
        return direccionOrden === 'ascendente' ? comparacion : -comparacion;
      });
    }

    return filtrados;
  }, [iphones, filtroBusqueda, filtroModelo, filtroColor, filtroAlmacenamiento, filtroBateria, filtroEstado, filtroUbicacion, ordenarPor, direccionOrden]);

  const conteoPorModelo = useMemo(() => {
    const conteo = iphonesFiltrados.reduce((acc, iphone) => {
      const modelo = iphone.modelo || 'Sin modelo';
      acc[modelo] = (acc[modelo] || 0) + 1;
      return acc;
    }, {});

    if (modelosOrden.length > 0) {
      const resultado = modelosOrden
        .filter((modelo) => conteo[modelo])
        .map((modelo) => [modelo, conteo[modelo]]);

      const restantes = Object.keys(conteo)
        .filter((modelo) => !modelosOrden.includes(modelo))
        .sort((a, b) => a.localeCompare(b))
        .map((modelo) => [modelo, conteo[modelo]]);

      return [...resultado, ...restantes];
    }

    return Object.entries(conteo).sort((a, b) => a[0].localeCompare(b[0]));
  }, [iphonesFiltrados, modelosOrden]);

  // Obtener valores únicos para los filtros
  const modelosUnicos = [...new Set(iphones.map(i => i.modelo).filter(Boolean))];
  const coloresUnicos = [...new Set(iphones.map(i => i.color).filter(Boolean))];
  const almacenamientosUnicos = [...new Set(iphones.map(i => i.almacenamiento).filter(Boolean))];
  // Obtener rangos únicos de batería
  const rangosBateriaUnicos = useMemo(() => {
    const rangos = iphones
      .map(i => obtenerRangoBateria(i.bateria))
      .filter(Boolean);
    const rangosUnicos = [...new Set(rangos)];
    // Ordenar según el orden específico: 100%, 95-99%, 90-94%, 85-89%, 80-84%, Menos de 80%
    const orden = {
      '100%': 0,
      '95-99%': 1,
      '90-94%': 2,
      '85-89%': 3,
      '80-84%': 4,
      'Menos de 80%': 5
    };
    return rangosUnicos.sort((a, b) => (orden[a] ?? 99) - (orden[b] ?? 99));
  }, [iphones]);
  const ubicacionesUnicas = [...new Set(iphones.map(i => i.ubicacion).filter(Boolean))];

  // Calcular estadísticas (excluyendo equipos vendidos)
  const estadisticas = useMemo(() => {
    // Filtrar iPhones que no estén vendidos
    const iphonesNoVendidos = iphones.filter(iphone => 
      iphone.estado !== 'Vendido' && iphone.estado !== 'Vendido (cargar venta)'
    );
    
    const stats = {
      total: iphonesNoVendidos.length,
      porModelo: {},
      porEstado: {},
      porUbicacion: {},
      porAlmacenamiento: {},
      porBateria: {}
    };

    iphonesNoVendidos.forEach(iphone => {
      // Por modelo
      if (iphone.modelo) {
        stats.porModelo[iphone.modelo] = (stats.porModelo[iphone.modelo] || 0) + 1;
      }

      // Por estado
      const estado = iphone.estado || 'Sin estado';
      stats.porEstado[estado] = (stats.porEstado[estado] || 0) + 1;

      // Por ubicación
      if (iphone.ubicacion) {
        stats.porUbicacion[iphone.ubicacion] = (stats.porUbicacion[iphone.ubicacion] || 0) + 1;
      }

      // Por almacenamiento
      if (iphone.almacenamiento) {
        stats.porAlmacenamiento[iphone.almacenamiento] = (stats.porAlmacenamiento[iphone.almacenamiento] || 0) + 1;
      }

      // Por batería - agrupar por rangos
      if (iphone.bateria) {
        const rango = obtenerRangoBateria(iphone.bateria);
        if (rango) {
          stats.porBateria[rango] = (stats.porBateria[rango] || 0) + 1;
        }
      }
    });

    return stats;
  }, [iphones]);

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroModelo('');
    setFiltroColor('');
    setFiltroAlmacenamiento('');
    setFiltroBateria('');
    setFiltroEstado('Disponible');
    setFiltroUbicacion('');
    setOrdenarPor('Mas recientes');
    setDireccionOrden('descendente');
  };

  const abrirImagen = (src, alt) => {
    if (!src) return;
    setImagenAmpliada({ src, alt });
  };

  const cerrarImagen = () => setImagenAmpliada(null);

  // Funciones para selección múltiple
  const toggleSeleccionEquipo = (idEquipo) => {
    if (!modoSeleccion) return;
    
    setEquiposSeleccionados(prev => {
      const nuevo = new Set(prev);
      if (nuevo.has(idEquipo)) {
        nuevo.delete(idEquipo);
      } else {
        nuevo.add(idEquipo);
      }
      return nuevo;
    });
  };

  const limpiarSeleccion = () => {
    setEquiposSeleccionados(new Set());
    setMenuContextual(null);
    setMostrarSelectorUbicacion(false);
    setMostrarSelectorEstado(false);
  };

  const cerrarTodosLosSubmenus = () => {
    setMostrarSelectorUbicacion(false);
    setMostrarSelectorEstado(false);
  };

  // Efecto para limpiar selección cuando se desactiva el modo selección
  useEffect(() => {
    if (!modoSeleccion) {
      limpiarSeleccion();
    }
  }, [modoSeleccion]);

  const handleClickDerecho = (e, idEquipo) => {
    if (!modoSeleccion || equiposSeleccionados.size === 0) return;
    
    e.preventDefault();
    setMenuContextual({
      x: e.clientX,
      y: e.clientY,
      idEquipo
    });
  };

  const cerrarMenuContextual = () => {
    setMenuContextual(null);
  };

  const handleAccionMasiva = async (nuevoEstado) => {
    if (equiposSeleccionados.size === 0) return;
    
    const ids = Array.from(equiposSeleccionados);
    cerrarTodosLosSubmenus();
    
    if (onActualizarEstadosMasivo) {
      try {
        await onActualizarEstadosMasivo(ids, nuevoEstado);
        limpiarSeleccion();
        cerrarMenuContextual();
      } catch (error) {
        console.error('Error al actualizar estados:', error);
        // No limpiar selección ni cerrar menú si hay error para que el usuario pueda reintentar
      }
    }
  };

  const handleCambiarUbicacion = async (nuevaUbicacion) => {
    if (equiposSeleccionados.size === 0) return;
    
    const ids = Array.from(equiposSeleccionados);
    cerrarTodosLosSubmenus();
    
    if (onCambiarUbicacionMasivo) {
      try {
        await onCambiarUbicacionMasivo(ids, nuevaUbicacion);
        limpiarSeleccion();
        cerrarMenuContextual();
      } catch (error) {
        console.error('Error al cambiar ubicación:', error);
        // No limpiar selección ni cerrar menú si hay error para que el usuario pueda reintentar
      }
    }
  };

  // Cerrar menú contextual al hacer click fuera
  useEffect(() => {
    const handleClickFuera = (e) => {
      if (menuContextual && !e.target.closest('.menu-contextual')) {
        cerrarMenuContextual();
      }
      if (menuTarjetaAbierto && !e.target.closest('.iphone-card-menu')) {
        setMenuTarjetaAbierto(null);
      }
    };
    
    if (menuContextual || menuTarjetaAbierto) {
      document.addEventListener('click', handleClickFuera);
      return () => document.removeEventListener('click', handleClickFuera);
    }
  }, [menuContextual, menuTarjetaAbierto]);

  const toggleMenuTarjeta = (e, idEquipo) => {
    e.stopPropagation();
    setMenuTarjetaAbierto(menuTarjetaAbierto === idEquipo ? null : idEquipo);
  };

  if (loading) {
    return <div className="loading">Cargando iPhones...</div>;
  }

  if (error) {
    return (
      <div className="error-message">
        ❌ Error: {error}
      </div>
    );
  }

  return (
    <div className="iphones-list-container">
      {/* Búsqueda y Filtros */}
      <div className="iphones-search-filters">
        {/* Búsqueda General */}
        <div className="iphones-search">
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              id="filtro-busqueda"
              type="text"
              placeholder="Buscar por modelo, IMEI, color o almacenamiento..."
              value={filtroBusqueda}
              onChange={(e) => setFiltroBusqueda(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Filtros y Estadísticas */}
        <div className="iphones-filters">
            <button 
              onClick={() => setFiltrosExpandidos(!filtrosExpandidos)} 
              className="btn-toggle-filters"
              aria-label={filtrosExpandidos ? 'Ocultar filtros' : 'Mostrar filtros'}
            >
            <FiFilter className="filter-icon" />
            <span className="filters-text">Filtros por Equipo</span>
            {filtrosExpandidos ? <FiChevronUp className="chevron-icon" /> : <FiChevronDown className="chevron-icon" />}
            </button>
            <button 
              onClick={() => setEstadisticasExpandidas(!estadisticasExpandidas)} 
              className="btn-toggle-filters"
              aria-label={estadisticasExpandidas ? 'Ocultar estadísticas' : 'Mostrar estadísticas'}
            >
            <FiBarChart2 className="filter-icon" />
            <span className="filters-text">Estadísticas</span>
            {estadisticasExpandidas ? <FiChevronUp className="chevron-icon" /> : <FiChevronDown className="chevron-icon" />}
            </button>
          </div>
          <div className="iphones-count">
            <span className="iphones-count-text">
              Mostrando {iphonesFiltrados.length} equipo{iphonesFiltrados.length !== 1 ? 's' : ''}
            </span>
            <button
              type="button"
              className="iphones-info-button"
              onClick={() => setMostrarModalModelos(true)}
              aria-label="Ver cantidad por modelo"
              title="Ver cantidad por modelo"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="iphones-info-icon">
                <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <circle cx="12" cy="8.25" r="1.1" fill="currentColor" />
                <path d="M11.2 11.2h1.6v6h-1.6z" fill="currentColor" />
              </svg>
            </button>
          </div>
        </div>

      {/* Menú desplegable de filtros - en nueva línea */}
        <div className={`filters-content ${filtrosExpandidos ? 'expanded' : 'collapsed'}`}>
          <div className="filter-group">
            <label htmlFor="filtro-modelo">Modelo</label>
            <select
              id="filtro-modelo"
              value={filtroModelo}
              onChange={(e) => setFiltroModelo(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos los modelos</option>
              {modelosUnicos.map((modelo) => (
                <option key={modelo} value={modelo}>
                  {modelo}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="filtro-color">Color</label>
            <select
              id="filtro-color"
              value={filtroColor}
              onChange={(e) => setFiltroColor(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos los colores</option>
              {coloresUnicos.map((color) => (
                <option key={color} value={color}>
                  {color}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="filtro-almacenamiento">Almacenamiento</label>
            <select
              id="filtro-almacenamiento"
              value={filtroAlmacenamiento}
              onChange={(e) => setFiltroAlmacenamiento(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos los almacenamientos</option>
              {almacenamientosUnicos.map((almacenamiento) => (
                <option key={almacenamiento} value={almacenamiento}>
                  {almacenamiento}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="filtro-bateria">Batería</label>
            <select
              id="filtro-bateria"
              value={filtroBateria}
              onChange={(e) => setFiltroBateria(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos los rangos</option>
              {rangosBateriaUnicos.map((rango) => (
                <option key={rango} value={rango}>
                  {rango}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="filtro-estado">Estado</label>
            <select
              id="filtro-estado"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos los estados</option>
              <option value="Disponible">Disponible</option>
              <option value="Vendido">Vendido</option>
              <option value="Vendido (cargar venta)">Vendido (cargar venta)</option>
              <option value="Reservado">Reservado</option>
              <option value="Servicio Técnico">Servicio Técnico</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="filtro-ubicacion">Ubicación</label>
            <select
              id="filtro-ubicacion"
              value={filtroUbicacion}
              onChange={(e) => setFiltroUbicacion(e.target.value)}
              className="filter-select"
            >
              <option value="">Todas las ubicaciones</option>
              {ubicacionesUnicas.map((ubicacion) => (
                <option key={ubicacion} value={ubicacion}>
                  {ubicacion}
                </option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="ordenar-por">Ordenar por</label>
            <select
              id="ordenar-por"
              value={ordenarPor}
              onChange={(e) => setOrdenarPor(e.target.value)}
              className="filter-select"
            >
              <option value="Mas recientes">Más recientes</option>
              <option value="Modelo">Modelo</option>
              <option value="Precio">Precio</option>
              <option value="Almacenamiento">Almacenamiento</option>
              <option value="Bateria">Batería</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="direccion-orden">Dirección</label>
            <select
              id="direccion-orden"
              value={direccionOrden}
              onChange={(e) => setDireccionOrden(e.target.value)}
              className="filter-select"
            >
              <option value="descendente">Descendente</option>
              <option value="ascendente">Ascendente</option>
            </select>
          </div>
          <div className="filter-group filter-clear">
            <button onClick={limpiarFiltros} className="btn-clear-filters">
              <FiTrash2 className="trash-icon" />
              Limpiar filtros
            </button>
          </div>
      </div>

      {/* Menú desplegable de estadísticas */}
      <div className={`filters-content ${estadisticasExpandidas ? 'expanded' : 'collapsed'} statistics-container`}>
        <div className="statistics-container">
          <div className="statistics-header">
            <h3 className="statistics-title">Estadísticas de Equipos</h3>
            <span className="statistics-total">Total: {estadisticas.total} equipos</span>
          </div>
          
          <div className="statistics-grid">
            {/* Estadísticas por Modelo */}
            <div className="statistics-section statistics-section-modelo">
              <h4 className="statistics-section-title">Por Modelo</h4>
              <div className="statistics-list statistics-list-multiple-columns">
                {Object.keys(estadisticas.porModelo).length > 0 ? (
                  (() => {
                    // Crear mapa de orden basado en modelosOrden
                    const ordenMap = new Map();
                    modelosOrden.forEach((modelo, index) => {
                      ordenMap.set(modelo, index);
                    });

                    // Ordenar según el orden de modelosOrden
                    const modelosOrdenados = Object.entries(estadisticas.porModelo).sort((a, b) => {
                      const ordenA = ordenMap.get(a[0]) ?? Number.MAX_SAFE_INT;
                      const ordenB = ordenMap.get(b[0]) ?? Number.MAX_SAFE_INT;
                      if (ordenA !== ordenB) return ordenA - ordenB;
                      // Si no está en la lista, ordenar alfabéticamente
                      return a[0].localeCompare(b[0]);
                    });

                    return modelosOrdenados.map(([modelo, cantidad]) => (
                      <div key={modelo} className="statistics-item">
                        <span className="statistics-label">{modelo}</span>
                        <span className="statistics-value">{cantidad}</span>
                      </div>
                    ));
                  })()
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>

            {/* Secciones reorganizadas */}
            <div className="statistics-sections-row">
              {/* Columna izquierda: Almacenamiento, Estado, Ubicación */}
              <div className="statistics-sections-column">
                {/* Fila superior: Almacenamiento */}
                <div className="statistics-section statistics-section-small">
                  <h4 className="statistics-section-title">Por Almacenamiento</h4>
                  <div className="statistics-list statistics-list-horizontal">
                    {Object.keys(estadisticas.porAlmacenamiento).length > 0 ? (
                      Object.entries(estadisticas.porAlmacenamiento)
                        .sort((a, b) => b[1] - a[1])
                        .map(([almacenamiento, cantidad]) => (
                          <div key={almacenamiento} className="statistics-item">
                            <span className="statistics-label">{almacenamiento}</span>
                            <span className="statistics-value">{cantidad}</span>
                          </div>
                        ))
                    ) : (
                      <p className="statistics-empty">No hay datos</p>
                    )}
                  </div>
                </div>

                {/* Fila inferior: Estado y Ubicación lado a lado */}
                <div className="statistics-sections-row-top">
                  {/* Estadísticas por Estado */}
                  <div className="statistics-section statistics-section-small">
                    <h4 className="statistics-section-title">Por Estado</h4>
                    <div className="statistics-list statistics-list-horizontal statistics-list-estado">
                      {Object.keys(estadisticas.porEstado).length > 0 ? (
                        Object.entries(estadisticas.porEstado)
                          .sort((a, b) => b[1] - a[1])
                          .map(([estado, cantidad]) => (
                            <div key={estado} className="statistics-item">
                              <span className="statistics-label">{estado}</span>
                              <span className="statistics-value">{cantidad}</span>
                            </div>
                          ))
                      ) : (
                        <p className="statistics-empty">No hay datos</p>
                      )}
                    </div>
                  </div>

                  {/* Estadísticas por Ubicación */}
                  <div className="statistics-section statistics-section-small">
                    <h4 className="statistics-section-title">Por Ubicación</h4>
                    <div className="statistics-list statistics-list-horizontal">
                      {Object.keys(estadisticas.porUbicacion).length > 0 ? (
                        Object.entries(estadisticas.porUbicacion)
                          .sort((a, b) => b[1] - a[1])
                          .map(([ubicacion, cantidad]) => (
                            <div key={ubicacion} className="statistics-item">
                              <span className="statistics-label">{ubicacion}</span>
                              <span className="statistics-value">{cantidad}</span>
                            </div>
                          ))
                      ) : (
                        <p className="statistics-empty">No hay datos</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Columna derecha: Batería */}
              <div className="statistics-section statistics-section-small">
                <h4 className="statistics-section-title">Por Batería</h4>
                <div className="statistics-list statistics-list-two-columns">
                  {Object.keys(estadisticas.porBateria).length > 0 ? (
                    // Ordenar por rango específico: 100%, 95-99%, 90-94%, 85-89%, 80-84%, Menos de 80%
                    Object.entries(estadisticas.porBateria)
                      .sort((a, b) => {
                        const orden = {
                          '100%': 0,
                          '95-99%': 1,
                          '90-94%': 2,
                          '85-89%': 3,
                          '80-84%': 4,
                          'Menos de 80%': 5
                        };
                        return (orden[a[0]] ?? 99) - (orden[b[0]] ?? 99);
                      })
                      .map(([rango, cantidad]) => (
                        <div key={rango} className="statistics-item">
                          <span className="statistics-label">{rango}</span>
                          <span className="statistics-value">{cantidad}</span>
                        </div>
                      ))
                  ) : (
                    <p className="statistics-empty">No hay datos</p>
                  )}
                </div>
              </div>
            </div>

            {/* Valor de stock por sucursal - solo admin/superadmin */}
            {esAdmin && valorStock.length > 0 && (
              <div className="statistics-section" style={{ marginTop: '1rem', gridColumn: '1 / -1' }}>
                <h4 className="statistics-section-title">Valor de Stock</h4>
                <div className="statistics-list statistics-list-horizontal">
                  {valorStock.map(s => (
                    <div key={s.id_sucursal} className="statistics-item" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem', padding: '0.75rem', background: 'var(--color-primary-light, #eff6ff)', borderRadius: '8px' }}>
                      <span className="statistics-label" style={{ fontWeight: 600 }}>{s.nombre}</span>
                      <span className="statistics-value" style={{ fontSize: '1.05rem' }}>
                        USD {s.total_usd.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </span>
                      {usdBlue && (
                        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary, #6b7280)' }}>
                          ≈ ARS {(s.total_usd * usdBlue).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        </span>
                      )}
                      <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary, #9ca3af)' }}>
                        {s.cantidad} equipo{s.cantidad !== 1 ? 's' : ''}{s.id_sucursal === 'st' ? '' : ` disponible${s.cantidad !== 1 ? 's' : ''}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      </div>
      </div>

      {/* Listado de iPhones */}
      {iphonesFiltrados.length === 0 ? (
        <div className="empty-state">
          <FiSmartphone className="empty-icon" />
          <p>No hay iPhones registrados</p>
          <p className="empty-subtitle">
            {(filtroBusqueda || filtroModelo || filtroColor || filtroAlmacenamiento || filtroBateria || filtroEstado || filtroUbicacion)
              ? 'No se encontraron iPhones con los filtros aplicados'
              : 'Aún no hay iPhones registrados en el sistema'}
          </p>
        </div>
      ) : (
        <div className="iphones-grid">
          {modoSeleccion && equiposSeleccionados.size > 0 && (
            <div className="seleccion-info">
              <span className="seleccion-count">{equiposSeleccionados.size} equipo{equiposSeleccionados.size !== 1 ? 's' : ''} seleccionado{equiposSeleccionados.size !== 1 ? 's' : ''}</span>
              <span className="seleccion-hint">Click derecho para opciones</span>
            </div>
          )}
          {iphonesFiltrados.map((iphone) => {
            const idEquipo = iphone.id_equipo || iphone.id;
            const imagenSrc = obtenerImagenIphone(iphone.modelo, iphone.color);
            const descripcionImagen = `${iphone.modelo || 'iPhone'} ${iphone.color || ''}`.trim();
            const estaSeleccionado = modoSeleccion && equiposSeleccionados.has(idEquipo);
            return (
              <div 
                key={idEquipo} 
                className={`iphone-card ${modoSeleccion ? 'seleccionable' : ''} ${estaSeleccionado ? 'seleccionado' : ''}`}
                onClick={() => modoSeleccion && toggleSeleccionEquipo(idEquipo)}
                onContextMenu={(e) => handleClickDerecho(e, idEquipo)}
              >
                <div className="iphone-header">
                  {modoSeleccion && (
                    <div 
                      className={`iphone-seleccion-checkbox ${estaSeleccionado ? 'checked' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSeleccionEquipo(idEquipo);
                      }}
                    >
                      {estaSeleccionado && (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M11.6667 3.5L5.25 9.91667L2.33334 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                    </div>
                  )}
                  <div className="iphone-title-section">
                    <h3>{iphone.modelo || 'iPhone'}</h3>
                    {iphone.color && (
                      <p className="iphone-color" style={{ fontSize: '0.7rem' }}>{iphone.color}</p>
                    )}
                  </div>
                  <div className="iphone-header-right">
                    <span className={`iphone-estado estado-${iphone.estado?.toLowerCase().replace(/\s+/g, '-').replace(/[()]/g, '') || 'disponible'}`}>
                      {iphone.estado || 'Disponible'}
                    </span>
                    {!modoSeleccion && (
                      <div className="iphone-card-menu">
                        <button
                          className="iphone-menu-button"
                          onClick={(e) => toggleMenuTarjeta(e, idEquipo)}
                          title="Opciones"
                        >
                          <FiMoreVertical />
                        </button>
                        {menuTarjetaAbierto === idEquipo && (
                          <div className="iphone-menu-dropdown">
                            {onVerInfo && (
                              <button
                                className="iphone-menu-item"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMenuTarjetaAbierto(null);
                                  onVerInfo(iphone);
                                }}
                              >
                                <FiInfo />
                                <span>Información</span>
                              </button>
                            )}
                            {onEdit && (
                              <button
                                className="iphone-menu-item"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMenuTarjetaAbierto(null);
                                  onEdit(idEquipo);
                                }}
                              >
                                <FiEdit2 />
                                <span>Modificar</span>
                              </button>
                            )}
                            {onDelete && (
                              <button
                                className="iphone-menu-item iphone-menu-item-danger"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMenuTarjetaAbierto(null);
                                  onDelete(idEquipo);
                                }}
                              >
                                <FiTrash2 />
                                <span>Eliminar</span>
                              </button>
                            )}
                            {onEnviarAServicioTecnico &&
                              !String(iphone.estado || '')
                                .toLowerCase()
                                .includes('servicio') && (
                                <button
                                  className="iphone-menu-item"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMenuTarjetaAbierto(null);
                                    onEnviarAServicioTecnico(iphone);
                                  }}
                                >
                                  <FiTool />
                                  <span>Enviar a servicio técnico</span>
                                </button>
                              )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div
                  className={`iphone-media ${imagenSrc && !modoSeleccion ? 'clickable' : ''}`}
                  role={imagenSrc && !modoSeleccion ? 'button' : undefined}
                  tabIndex={imagenSrc && !modoSeleccion ? 0 : undefined}
                  onClick={(e) => {
                    if (modoSeleccion) {
                      e.stopPropagation();
                      return;
                    }
                    if (imagenSrc) {
                      abrirImagen(imagenSrc, descripcionImagen);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (modoSeleccion || !imagenSrc) return;
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      abrirImagen(imagenSrc, descripcionImagen);
                    }
                  }}
                >
                  {imagenSrc ? (
                    <img
                      src={imagenSrc}
                      alt={descripcionImagen}
                      loading="lazy"
                    />
                  ) : (
                    <div className="iphone-media-placeholder">
                      <FiSmartphone />
                      <span>Sin imagen</span>
                    </div>
                  )}
                </div>
                <div className="iphone-body">
                  {(iphone.almacenamiento || iphone.bateria) && (
                    <div className="iphone-info-row iphone-info-row-dual">
                      {iphone.almacenamiento && (
                        <div className="info-item-dual">
                          <FiHardDrive className="info-icon" />
                          <span className="info-value">{iphone.almacenamiento}</span>
                        </div>
                      )}
                      {iphone.bateria && (
                        <div className="info-item-dual">
                          <FiBattery className="info-icon" />
                          <span className="info-value">{iphone.bateria}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {iphone.imei && (
                    <div className="iphone-info-row">
                      <FiHash className="info-icon" />
                      <span className="info-value">{formatIMEI(iphone.imei)}</span>
                    </div>
                  )}

                  {iphone.fecha_ingreso && (
                    <div className="iphone-info-row">
                      <FiCalendar className="info-icon" />
                      <span className="info-value">
                        {new Date(iphone.fecha_ingreso).toLocaleDateString('es-AR', { 
                          day: 'numeric', 
                          month: 'long' 
                        })}
                      </span>
                    </div>
                  )}

                  {iphone.ubicacion && (
                    <div className="iphone-info-row">
                      <FiMapPin className="info-icon" />
                      <span className="info-value">
                        {(() => {
                          const suc = sucursales.find(s => s.direccion === iphone.ubicacion);
                          return suc ? `${suc.nombre} — ${suc.direccion}` : iphone.ubicacion;
                        })()}
                      </span>
                    </div>
                  )}

                  {iphone.detalles && (
                    <div className="iphone-info-row">
                      <FiInfo className="info-icon" />
                      <span className="info-value">{iphone.detalles}</span>
                    </div>
                  )}

                  {iphone.precio_usd !== null && (
                    <div className="iphone-precio">
                      <span className="precio-value">{Number(iphone.precio_usd).toFixed(0)}USD</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {imagenAmpliada && (
        <div className="iphone-image-modal" role="dialog" aria-modal="true">
          <div className="iphone-image-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="iphone-image-modal-close" onClick={cerrarImagen} aria-label="Cerrar imagen">
              ×
            </button>
            <p className="iphone-image-modal-caption">{imagenAmpliada.alt}</p>
            <img src={imagenAmpliada.src} alt={imagenAmpliada.alt} />
          </div>
        </div>
      )}

      {/* Menú contextual para acciones masivas */}
      {menuContextual && equiposSeleccionados.size > 0 && (
        <div 
          className="menu-contextual"
          style={{
            position: 'fixed',
            top: `${menuContextual.y}px`,
            left: `${menuContextual.x}px`,
            zIndex: 1000
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="menu-contextual-header">
            <span className="menu-contextual-title">{equiposSeleccionados.size} equipo(s)</span>
          </div>
          <div className="menu-contextual-section">
            <div 
              className="menu-contextual-item menu-contextual-item-submenu" 
              onClick={() => {
                setMostrarSelectorUbicacion(false);
                setMostrarSelectorEstado(true);
              }}
            >
              Cambiar estado
              <span className="menu-contextual-arrow">›</span>
            </div>
          </div>
          <div className="menu-contextual-section">
            <div 
              className="menu-contextual-item menu-contextual-item-submenu" 
              onClick={() => {
                setMostrarSelectorEstado(false);
                setMostrarSelectorUbicacion(true);
              }}
            >
              Cambiar ubicación
              <span className="menu-contextual-arrow">›</span>
            </div>
          </div>
          <div className="menu-contextual-section">
            <div className="menu-contextual-item menu-contextual-item-cancel" onClick={() => limpiarSeleccion()}>
              Cancelar selección
            </div>
          </div>
        </div>
      )}

      {/* Selector de estado */}
      {menuContextual && mostrarSelectorEstado && (
        <div 
          className="menu-contextual menu-contextual-submenu"
          style={{
            position: 'fixed',
            top: `${menuContextual.y}px`,
            left: `${menuContextual.x + 220}px`,
            zIndex: 1001
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="menu-contextual-header">
            <button 
              className="menu-contextual-back"
              onClick={() => {
                setMostrarSelectorEstado(false);
              }}
            >
              ‹
            </button>
            <span className="menu-contextual-title">Estado</span>
          </div>
          {estadosDisponibles.map((estado) => (
            <div 
              key={estado} 
              className="menu-contextual-item"
              onClick={() => handleAccionMasiva(estado)}
            >
              {estado}
            </div>
          ))}
        </div>
      )}

      {/* Selector de ubicación */}
      {menuContextual && mostrarSelectorUbicacion && (
        <div 
          className="menu-contextual menu-contextual-submenu"
          style={{
            position: 'fixed',
            top: `${menuContextual.y}px`,
            left: `${menuContextual.x + 220}px`,
            zIndex: 1001
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="menu-contextual-header">
            <button 
              className="menu-contextual-back"
              onClick={() => {
                setMostrarSelectorUbicacion(false);
              }}
            >
              ‹
            </button>
            <span className="menu-contextual-title">Ubicación</span>
          </div>
          {sucursales.map((s) => (
            <div 
              key={s.id_sucursal} 
              className="menu-contextual-item"
              onClick={() => handleCambiarUbicacion(s.direccion)}
            >
              {s.nombre} — {s.direccion}
            </div>
          ))}
          <div 
            className="menu-contextual-item"
            onClick={() => handleCambiarUbicacion('Servicio Técnico')}
          >
            Servicio Técnico
          </div>
          <div 
            className="menu-contextual-item menu-contextual-item-remove"
            onClick={() => handleCambiarUbicacion('')}
          >
            Sin ubicación
          </div>
        </div>
      )}

      {mostrarModalModelos && (
        <div
          className="iphones-info-modal"
          role="dialog"
          aria-modal="true"
          onClick={() => setMostrarModalModelos(false)}
        >
          <div
            className="iphones-info-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="iphones-info-modal-header">
              <h3 className="iphones-info-modal-title">
                Mostrando {iphonesFiltrados.length} equipo{iphonesFiltrados.length !== 1 ? 's' : ''}
              </h3>
              <button
                type="button"
                className="iphones-info-modal-close"
                onClick={() => setMostrarModalModelos(false)}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>
            <p style={{ fontSize: '0.75rem', color: '#b0b0b0', margin: '0 0 0.75rem', padding: '0 0.25rem' }}>
              La cantidad mostrada corresponde a los filtros seleccionados
            </p>
            <div className="iphones-info-modal-body">
              {conteoPorModelo.length > 0 ? (
                <div className="iphones-info-modal-list">
                  {conteoPorModelo.map(([modelo, cantidad]) => (
                    <div key={modelo} className="iphones-info-modal-item">
                      <span className="iphones-info-modal-model">{modelo}</span>
                      <span className="iphones-info-modal-count">{cantidad}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="iphones-info-modal-empty">No hay equipos con los filtros actuales.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

