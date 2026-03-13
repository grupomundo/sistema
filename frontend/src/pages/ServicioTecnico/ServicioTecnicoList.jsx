import { useMemo, useState } from 'react';
import {
  FiTool,
  FiEdit2,
  FiTrash2,
  FiSearch,
  FiHash,
  FiCalendar,
  FiFileText,
  FiDollarSign,
  FiChevronDown,
  FiChevronUp,
  FiTag,
  FiSmartphone,
  FiCheckCircle,
  FiMapPin
} from 'react-icons/fi';
import '../Iphones/IphonesList.css';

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

const formatIMEI = (value) => {
  if (!value) return '';
  const numbers = value.replace(/\D/g, '');
  const limited = numbers.slice(0, 15);
  if (limited.length <= 2) return limited;
  if (limited.length <= 8) return `${limited.slice(0, 2)} ${limited.slice(2)}`;
  if (limited.length <= 14) return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
  return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
};

const opcionesEstado = [
  'pendiente',
  'falta repuesto',
  'en reparación',
  'finalizada',
  'sin solución',
  'cancelada'
];

export default function ServicioTecnicoList({
  servicios,
  loading,
  error,
  onEdit,
  onDelete,
  onFinalizar,
  observacionesPorServicio = {},
  loadingObservaciones = {},
  onLoadObservaciones,
  onAddObservacion,
  addingObservacion = {},
  tabActual
}) {
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [menuTarjetaAbierto, setMenuTarjetaAbierto] = useState(null);
  const [seguimientoAbierto, setSeguimientoAbierto] = useState({});
  const [nuevaObservacion, setNuevaObservacion] = useState({});

  const serviciosFiltrados = useMemo(() => {
    return servicios.filter((servicio) => {
      if (filtroBusqueda) {
        const busqueda = filtroBusqueda.toLowerCase();
        const matchBusqueda =
          servicio.modelo?.toLowerCase().includes(busqueda) ||
          servicio.imei?.toLowerCase().includes(busqueda) ||
          servicio.color?.toLowerCase().includes(busqueda) ||
          servicio.diagnostico?.toLowerCase().includes(busqueda) ||
          servicio.detalle_reparacion?.toLowerCase().includes(busqueda) ||
          servicio.cliente_nombre?.toLowerCase().includes(busqueda) ||
          servicio.cliente_apellido?.toLowerCase().includes(busqueda);
        if (!matchBusqueda) return false;
      }

      if (filtroEstado && servicio.estado !== filtroEstado) return false;

      return true;
    });
  }, [servicios, filtroBusqueda, filtroEstado]);

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroEstado('');
  };

  const toggleMenuTarjeta = (e, idServicio) => {
    e.stopPropagation();
    setMenuTarjetaAbierto((prev) => (prev === idServicio ? null : idServicio));
  };

  const toggleSeguimiento = idServicio => {
    setSeguimientoAbierto(prev => {
      const next = !prev[idServicio];
      if (next && onLoadObservaciones) {
        onLoadObservaciones(idServicio);
      }
      return { ...prev, [idServicio]: next };
    });
  };

  const handleAgregarObservacion = async idServicio => {
    const value = (nuevaObservacion[idServicio] || '').trim();
    if (!value || !onAddObservacion) return;
    await onAddObservacion(idServicio, value);
    setNuevaObservacion(prev => ({ ...prev, [idServicio]: '' }));
  };

  const subtituloTab = {
    propios: 'Equipos propios de stock en reparación',
    garantia: 'Equipos de clientes en garantía',
    externos: 'Servicios técnicos externos'
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading">Cargando servicios técnicos...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <p>{error}</p>
        <button onClick={limpiarFiltros} className="btn-primary">
          Limpiar filtros
        </button>
      </div>
    );
  }

  return (
    <div className="iphones-list-container">
      {tabActual && subtituloTab[tabActual] && (
        <p style={{ color: '#64748b', fontSize: '0.85rem', marginBottom: '1rem' }}>
          {subtituloTab[tabActual]}
        </p>
      )}

      <div className="iphones-search-filters">
        <div className="iphones-search">
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Buscar por modelo, IMEI, cliente, diagnóstico..."
              value={filtroBusqueda}
              onChange={(e) => setFiltroBusqueda(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        <div className="iphones-filters">
          <button
            onClick={limpiarFiltros}
            className="btn-clear-filters"
            title="Limpiar filtros"
          >
            Limpiar
          </button>
        </div>
      </div>

      <div className="filters-content expanded" style={{ marginBottom: '1.5rem' }}>
        <div className="filter-group">
          <label>Estado</label>
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            className="filter-select"
          >
            <option value="">Todos</option>
            {opcionesEstado.map((estado) => (
              <option key={estado} value={estado}>
                {estado}
              </option>
            ))}
          </select>
        </div>
        <div className="filter-group">
          <label>Resultados</label>
          <div className="filter-summary">
            {serviciosFiltrados.length} equipo{serviciosFiltrados.length !== 1 ? 's' : ''}
          </div>
        </div>
        <div className="filter-group">
          <label>Orden</label>
          <div className="filter-summary">
            Más recientes
          </div>
        </div>
      </div>

      {serviciosFiltrados.length === 0 ? (
        <div className="empty-state">
          <FiTool className="empty-icon" />
          <h3>No hay equipos en esta sección</h3>
          <p>
            {tabActual === 'propios' && 'Enviá un equipo desde el stock de iPhones para verlo aquí.'}
            {tabActual === 'garantia' && 'Ejecutá una garantía desde el módulo de ventas para verla aquí.'}
            {tabActual === 'externos' && 'Agregá un equipo externo para comenzar el registro.'}
          </p>
        </div>
      ) : (
        <div className="iphones-grid">
          {serviciosFiltrados.map((servicio) => {
            const idServicio = servicio.id_servicio || servicio.id;
            const estadoClass = servicio.estado?.toLowerCase().replace(/\s+/g, '-');
            const imagenSrc = obtenerImagenIphone(servicio.modelo, servicio.color);
            const descripcionImagen = `${servicio.modelo || 'iPhone'} ${servicio.color || ''}`.trim();
            const esFinalizado = servicio.estado === 'finalizada';
            return (
              <div key={idServicio} className="iphone-card">
                <div className="iphone-header">
                  <div className="iphone-title-section">
                    <h3>{servicio.modelo || 'iPhone'}</h3>
                    {servicio.color && <p className="iphone-color">{servicio.color}</p>}
                  </div>
                  <div className="iphone-header-right">
                    <span className={`iphone-estado estado-${estadoClass || 'pendiente'}`}>
                      {servicio.estado || 'pendiente'}
                    </span>
                    <div className="iphone-card-menu">
                      <button
                        className="iphone-menu-button"
                        onClick={(e) => toggleMenuTarjeta(e, idServicio)}
                        title="Opciones"
                      >
                        {menuTarjetaAbierto === idServicio ? <FiChevronUp /> : <FiChevronDown />}
                      </button>
                      {menuTarjetaAbierto === idServicio && (
                        <div className="iphone-menu-dropdown">
                          {onEdit && (
                            <button
                              className="iphone-menu-item"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuTarjetaAbierto(null);
                                onEdit(idServicio);
                              }}
                            >
                              <FiEdit2 />
                              Editar
                            </button>
                          )}
                          {onFinalizar && !esFinalizado && (
                            <button
                              className="iphone-menu-item"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuTarjetaAbierto(null);
                                onFinalizar(idServicio);
                              }}
                            >
                              <FiCheckCircle />
                              Finalizar reparación
                            </button>
                          )}
                          {onDelete && (
                            <button
                              className="iphone-menu-item iphone-menu-item-danger"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuTarjetaAbierto(null);
                                onDelete(idServicio);
                              }}
                            >
                              <FiTrash2 />
                              Eliminar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="iphone-media">
                  {imagenSrc ? (
                    <img
                      src={imagenSrc}
                      alt={descripcionImagen}
                      className="iphone-image"
                    />
                  ) : (
                    <div className="iphone-media-placeholder">
                      <FiSmartphone />
                      <span>Sin imagen</span>
                    </div>
                  )}
                </div>

                <div className="iphone-body">
                  {servicio.imei && (
                    <div className="iphone-info-row">
                      <FiHash className="info-icon" />
                      <span className="info-value">{formatIMEI(servicio.imei)}</span>
                    </div>
                  )}

                  {servicio.sucursal_nombre && (
                    <div className="iphone-info-row">
                      <FiMapPin className="info-icon" />
                      <span className="info-value">Origen: {servicio.sucursal_nombre}</span>
                    </div>
                  )}

                  {servicio.id_cliente && (
                    <div className="iphone-info-row">
                      <FiFileText className="info-icon" />
                      <span className="info-value">
                        Cliente: {servicio.cliente_nombre} {servicio.cliente_apellido}
                      </span>
                    </div>
                  )}

                  {servicio.fecha_ingreso && (
                    <div className="iphone-info-row">
                      <FiCalendar className="info-icon" />
                      <span className="info-value">
                        Ingreso: {new Date(servicio.fecha_ingreso).toLocaleDateString('es-AR', {
                          day: 'numeric',
                          month: 'long'
                        })}
                      </span>
                    </div>
                  )}

                  {servicio.observacion_inicial && (
                    <div className="iphone-info-row">
                      <FiFileText className="info-icon" />
                      <span className="info-value">Obs: {servicio.observacion_inicial}</span>
                    </div>
                  )}

                  {servicio.diagnostico && (
                    <div className="iphone-info-row">
                      <FiFileText className="info-icon" />
                      <span className="info-value">Diagnóstico: {servicio.diagnostico}</span>
                    </div>
                  )}

                  {servicio.detalle_reparacion && (
                    <div className="iphone-info-row">
                      <FiTool className="info-icon" />
                      <span className="info-value">Reparación: {servicio.detalle_reparacion}</span>
                    </div>
                  )}

                  {servicio.detalles && (
                    <div className="iphone-info-row">
                      <FiFileText className="info-icon" />
                      <span className="info-value">{servicio.detalles}</span>
                    </div>
                  )}

                  {servicio.costo_trabajo !== null && (
                    <div className="iphone-precio">
                      <FiDollarSign className="precio-icon" />
                      <span className="precio-value">
                        Costo interno: {Number(servicio.costo_trabajo).toFixed(0)} USD
                      </span>
                    </div>
                  )}

                  {servicio.precio_cobro !== null && (
                    <div className="iphone-precio">
                      <FiDollarSign className="precio-icon" />
                      <span className="precio-value">
                        Cobro cliente: {Number(servicio.precio_cobro).toFixed(0)} USD
                      </span>
                    </div>
                  )}

                  {esFinalizado && servicio.sucursal_destino_nombre && (
                    <div className="iphone-info-row">
                      <FiCheckCircle className="info-icon" style={{ color: '#16a34a' }} />
                      <span className="info-value" style={{ color: '#16a34a' }}>
                        Enviado a: {servicio.sucursal_destino_nombre}
                      </span>
                    </div>
                  )}

                  {esFinalizado && servicio.fecha_finalizacion && (
                    <div className="iphone-info-row">
                      <FiCalendar className="info-icon" style={{ color: '#16a34a' }} />
                      <span className="info-value" style={{ color: '#16a34a' }}>
                        Finalizado: {new Date(servicio.fecha_finalizacion).toLocaleDateString('es-AR', {
                          day: 'numeric',
                          month: 'long'
                        })}
                      </span>
                    </div>
                  )}

                  <div className="iphone-info-row" style={{ marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn-clear-filters"
                      onClick={() => toggleSeguimiento(idServicio)}
                    >
                      {seguimientoAbierto[idServicio] ? 'Ocultar notas' : 'Ver notas'}
                    </button>
                  </div>

                  {seguimientoAbierto[idServicio] && (
                    <div style={{ marginTop: '0.75rem' }}>
                      {loadingObservaciones[idServicio] ? (
                        <div className="loading">Cargando notas...</div>
                      ) : (
                        <>
                          {(observacionesPorServicio[idServicio] || []).map(obs => (
                            <div key={obs.id_observacion} className="iphone-info-row">
                              <FiFileText className="info-icon" />
                              <span className="info-value">
                                {obs.orden}. {obs.observacion}
                                {obs.fecha_hora
                                  ? ` (${new Date(obs.fecha_hora).toLocaleString('es-AR')})`
                                  : ''}
                              </span>
                            </div>
                          ))}
                          {(!observacionesPorServicio[idServicio] ||
                            observacionesPorServicio[idServicio].length === 0) && (
                            <div className="iphone-info-row">
                              <FiFileText className="info-icon" />
                              <span className="info-value">Sin notas aún</span>
                            </div>
                          )}
                        </>
                      )}
                      <div className="form-row" style={{ marginTop: '0.5rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Nueva nota"
                            value={nuevaObservacion[idServicio] || ''}
                            onChange={e =>
                              setNuevaObservacion(prev => ({
                                ...prev,
                                [idServicio]: e.target.value
                              }))
                            }
                          />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={addingObservacion[idServicio]}
                            onClick={() => handleAgregarObservacion(idServicio)}
                          >
                            {addingObservacion[idServicio] ? 'Guardando...' : 'Agregar'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
