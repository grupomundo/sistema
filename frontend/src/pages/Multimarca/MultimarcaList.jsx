import { useState, useMemo } from 'react';
import { 
  FiSmartphone, 
  FiEdit2, 
  FiTrash2, 
  FiSearch, 
  FiFilter, 
  FiChevronDown, 
  FiChevronUp, 
  FiBarChart2,
  FiHash,
  FiHardDrive,
  FiCpu,
  FiBattery,
  FiCalendar,
  FiInfo
} from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './MultimarcaList.css';

export default function MultimarcaList({ 
  equipos, 
  loading, 
  error, 
  onEdit, 
  onDelete, 
  onRefresh
}) {
  const { sucursalId } = useAuth();
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroMarca, setFiltroMarca] = useState('');
  const [filtroModelo, setFiltroModelo] = useState('');
  const [filtroAlmacenamiento, setFiltroAlmacenamiento] = useState('');
  const [filtroRam, setFiltroRam] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('Mas recientes');
  const [direccionOrden, setDireccionOrden] = useState('descendente');
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  const [estadisticasExpandidas, setEstadisticasExpandidas] = useState(false);

  const normalizarNumero = (valor) => {
    if (!valor) return 0;
    const numero = parseFloat(valor.toString().replace(/[^0-9.]/g, ''));
    return isNaN(numero) ? 0 : numero;
  };

  const normalizarBateria = (valor) => {
    if (!valor) return 0;
    const numero = parseFloat(valor.toString().replace('%', '').trim());
    return isNaN(numero) ? 0 : numero;
  };

  const equiposFiltrados = useMemo(() => {
    const filtrados = equipos.filter((equipo) => {
      if (filtroBusqueda) {
        const busqueda = filtroBusqueda.toLowerCase();
        const modelo = (equipo.modelo || '').toLowerCase();
        const marca = (equipo.marca || '').toLowerCase();
        const imei = (equipo.imei || '').toLowerCase();
        const almacenamiento = (equipo.almacenamiento || '').toLowerCase();
        const ram = (equipo.ram || '').toLowerCase();

        const coincideBusqueda = 
          modelo.includes(busqueda) ||
          marca.includes(busqueda) ||
          imei.includes(busqueda) ||
          almacenamiento.includes(busqueda) ||
          ram.includes(busqueda);

        if (!coincideBusqueda) return false;
      }

      if (filtroMarca && (equipo.marca || '').toLowerCase() !== filtroMarca.toLowerCase()) return false;
      if (filtroModelo && (equipo.modelo || '').toLowerCase() !== filtroModelo.toLowerCase()) return false;
      if (filtroAlmacenamiento && (equipo.almacenamiento || '').toLowerCase() !== filtroAlmacenamiento.toLowerCase()) return false;
      if (filtroRam && (equipo.ram || '').toLowerCase() !== filtroRam.toLowerCase()) return false;

      return true;
    });

    const ordenados = [...filtrados].sort((a, b) => {
      let comparacion = 0;

      switch (ordenarPor) {
        case 'Mas recientes': {
          const fechaA = a.fecha_ingreso ? new Date(a.fecha_ingreso).getTime() : 0;
          const fechaB = b.fecha_ingreso ? new Date(b.fecha_ingreso).getTime() : 0;
          comparacion = fechaA - fechaB;
          break;
        }
        case 'Precio': {
          const precioA = a.precio?.precio ?? 0;
          const precioB = b.precio?.precio ?? 0;
          comparacion = precioA - precioB;
          break;
        }
        case 'Almacenamiento': {
          const almacA = normalizarNumero(a.almacenamiento);
          const almacB = normalizarNumero(b.almacenamiento);
          comparacion = almacA - almacB;
          break;
        }
        case 'Bateria': {
          const batA = normalizarBateria(a.bateria);
          const batB = normalizarBateria(b.bateria);
          comparacion = batA - batB;
          break;
        }
        default:
          break;
      }

      return direccionOrden === 'ascendente' ? comparacion : -comparacion;
    });

    return ordenados;
  }, [
    equipos, 
    filtroBusqueda, 
    filtroMarca, 
    filtroModelo, 
    filtroAlmacenamiento, 
    filtroRam, 
    ordenarPor, 
    direccionOrden
  ]);

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroMarca('');
    setFiltroModelo('');
    setFiltroAlmacenamiento('');
    setFiltroRam('');
    setOrdenarPor('Mas recientes');
    setDireccionOrden('descendente');
  };

  const marcasUnicas = [...new Set(equipos.map(e => e.marca).filter(Boolean))];
  const modelosUnicos = [...new Set(equipos.map(e => e.modelo).filter(Boolean))];
  const almacenamientosUnicos = [...new Set(equipos.map(e => e.almacenamiento).filter(Boolean))];
  const ramsUnicas = [...new Set(equipos.map(e => e.ram).filter(Boolean))];

  const obtenerRangoBateria = (bateriaStr) => {
    if (!bateriaStr) return null;
    const numero = parseFloat(bateriaStr.toString().replace('%', '').trim());
    if (isNaN(numero)) return null;
    if (numero === 100) return '100%';
    if (numero >= 95) return '95-99%';
    if (numero >= 90) return '90-94%';
    if (numero >= 85) return '85-89%';
    if (numero >= 80) return '80-84%';
    return 'Menos de 80%';
  };

  const estadisticas = useMemo(() => {
    const stats = {
      total: equipos.length,
      porMarca: {},
      porModelo: {},
      porAlmacenamiento: {},
      porRam: {},
      porEstado: {},
      porBateria: {}
    };

    equipos.forEach((equipo) => {
      if (equipo.marca) stats.porMarca[equipo.marca] = (stats.porMarca[equipo.marca] || 0) + 1;
      if (equipo.modelo) stats.porModelo[equipo.modelo] = (stats.porModelo[equipo.modelo] || 0) + 1;
      if (equipo.almacenamiento) stats.porAlmacenamiento[equipo.almacenamiento] = (stats.porAlmacenamiento[equipo.almacenamiento] || 0) + 1;
      if (equipo.ram) stats.porRam[equipo.ram] = (stats.porRam[equipo.ram] || 0) + 1;
      const estado = equipo.estado || 'Sin estado';
      stats.porEstado[estado] = (stats.porEstado[estado] || 0) + 1;
      if (equipo.bateria) {
        const rango = obtenerRangoBateria(equipo.bateria);
        if (rango) {
          stats.porBateria[rango] = (stats.porBateria[rango] || 0) + 1;
        }
      }
    });

    return stats;
  }, [equipos]);

  if (loading) {
    return <div className="loading">Cargando equipos...</div>;
  }

  if (error) {
    return (
      <div className="error-message">
        ❌ Error: {error}
      </div>
    );
  }

  return (
    <div className="multimarca-list-container">
      <div className="multimarca-search-filters">
        <div className="multimarca-search">
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              id="filtro-busqueda"
              type="text"
              placeholder="Buscar por modelo, marca, IMEI, almacenamiento o RAM..."
              value={filtroBusqueda}
              onChange={(e) => setFiltroBusqueda(e.target.value)}
              className="search-input"
            />
          </div>
        </div>
        <div className="multimarca-filters">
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
      </div>

      <div className={`multimarca-filters-content ${filtrosExpandidos ? 'expanded' : 'collapsed'}`}>
        <div className="filter-group">
          <label htmlFor="filtro-marca">Marca</label>
          <select
            id="filtro-marca"
            value={filtroMarca}
            onChange={(e) => setFiltroMarca(e.target.value)}
            className="filter-select"
          >
            <option value="">Todas las marcas</option>
            {marcasUnicas.map((marca) => (
              <option key={marca} value={marca}>
                {marca}
              </option>
            ))}
          </select>
        </div>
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
          <label htmlFor="filtro-ram">RAM</label>
          <select
            id="filtro-ram"
            value={filtroRam}
            onChange={(e) => setFiltroRam(e.target.value)}
            className="filter-select"
          >
            <option value="">Todas las RAM</option>
            {ramsUnicas.map((ram) => (
              <option key={ram} value={ram}>
                {ram}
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
            Limpiar filtros
          </button>
        </div>
      </div>

      <div className={`multimarca-statistics-content ${estadisticasExpandidas ? 'expanded' : 'collapsed'}`}>
        <div className="statistics-container">
          <div className="statistics-header">
            <h3 className="statistics-title">Estadísticas de Equipos</h3>
            <span className="statistics-total">Total: {estadisticas.total} equipos</span>
          </div>
          <div className="statistics-grid">
            <div className="statistics-section">
              <h4 className="statistics-section-title">Por Marca</h4>
              <div className="statistics-list statistics-list-multiple-columns">
                {Object.keys(estadisticas.porMarca).length ? (
                  Object.entries(estadisticas.porMarca)
                    .sort((a, b) => b[1] - a[1])
                    .map(([marca, cantidad]) => (
                      <div key={marca} className="statistics-item">
                        <span className="statistics-label">{marca}</span>
                        <span className="statistics-value">{cantidad}</span>
                      </div>
                    ))
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>

            <div className="statistics-section">
              <h4 className="statistics-section-title">Por Modelo</h4>
              <div className="statistics-list statistics-list-multiple-columns">
                {Object.keys(estadisticas.porModelo).length ? (
                  Object.entries(estadisticas.porModelo)
                    .sort((a, b) => b[1] - a[1])
                    .map(([modelo, cantidad]) => (
                      <div key={modelo} className="statistics-item">
                        <span className="statistics-label">{modelo}</span>
                        <span className="statistics-value">{cantidad}</span>
                      </div>
                    ))
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>

            <div className="statistics-section statistics-section-small">
              <h4 className="statistics-section-title">Por Almacenamiento</h4>
              <div className="statistics-list statistics-list-horizontal">
                {Object.keys(estadisticas.porAlmacenamiento).length ? (
                  Object.entries(estadisticas.porAlmacenamiento)
                    .sort((a, b) => normalizarNumero(b[0]) - normalizarNumero(a[0]))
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

            <div className="statistics-section statistics-section-small">
              <h4 className="statistics-section-title">Por RAM</h4>
              <div className="statistics-list statistics-list-horizontal">
                {Object.keys(estadisticas.porRam).length ? (
                  Object.entries(estadisticas.porRam)
                    .sort((a, b) => normalizarNumero(b[0]) - normalizarNumero(a[0]))
                    .map(([ram, cantidad]) => (
                      <div key={ram} className="statistics-item">
                        <span className="statistics-label">{ram}</span>
                        <span className="statistics-value">{cantidad}</span>
                      </div>
                    ))
                ) : (
                  <p className="statistics-empty">No hay datos</p>
                )}
              </div>
            </div>

            <div className="statistics-section statistics-section-small">
              <h4 className="statistics-section-title">Por Estado</h4>
              <div className="statistics-list statistics-list-horizontal statistics-list-estado">
                {Object.keys(estadisticas.porEstado).length ? (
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

            <div className="statistics-section statistics-section-small">
              <h4 className="statistics-section-title">Por Batería</h4>
              <div className="statistics-list statistics-list-two-columns">
                {Object.keys(estadisticas.porBateria).length ? (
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
        </div>
      </div>

      {equiposFiltrados.length === 0 ? (
        <div className="empty-state">
          <FiSmartphone className="empty-icon" />
          <p>No hay equipos multimarca registrados</p>
          <p className="empty-subtitle">
            {(filtroBusqueda || filtroMarca || filtroModelo || filtroAlmacenamiento || filtroRam)
              ? 'No se encontraron equipos con los filtros aplicados'
              : 'Aún no hay equipos registrados en el sistema'}
          </p>
        </div>
      ) : (
        <div className="multimarca-grid">
          {equiposFiltrados.map((equipo) => {
            const idEquipo = equipo.id_multimarca || equipo.id;
            return (
              <div key={idEquipo} className="multimarca-card">
                <div className="multimarca-header">
                  <div className="multimarca-title-section">
                    <h3>{equipo.marca} {equipo.modelo}</h3>
                  </div>
                  <span className={`multimarca-estado estado-${equipo.estado?.toLowerCase().replace(' ', '-') || 'disponible'}`}>
                    {equipo.estado || 'Disponible'}
                  </span>
                </div>
                <div className="multimarca-body">
                  {(equipo.almacenamiento || equipo.ram) && (
                    <div className="multimarca-info-row multimarca-info-row-dual">
                      {equipo.almacenamiento && (
                        <div className="info-item-dual">
                          <FiHardDrive className="info-icon" />
                          <span className="info-value">{equipo.almacenamiento}</span>
                        </div>
                      )}
                      {equipo.ram && (
                        <div className="info-item-dual">
                          <FiCpu className="info-icon" />
                          <span className="info-value">{equipo.ram}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {equipo.bateria && (
                    <div className="multimarca-info-row">
                      <FiBattery className="info-icon" />
                      <span className="info-value">{equipo.bateria}</span>
                    </div>
                  )}

                  {equipo.imei && (
                    <div className="multimarca-info-row">
                      <FiHash className="info-icon" />
                      <span className="info-value">{equipo.imei}</span>
                    </div>
                  )}

                  {equipo.fecha_ingreso && (
                    <div className="multimarca-info-row">
                      <FiCalendar className="info-icon" />
                      <span className="info-value">
                        {new Date(equipo.fecha_ingreso).toLocaleDateString('es-AR', { 
                          day: 'numeric', 
                          month: 'long' 
                        })}
                      </span>
                    </div>
                  )}

                  {equipo.detalles && (
                    <div className="multimarca-info-row">
                      <FiInfo className="info-icon" />
                      <span className="info-value">{equipo.detalles}</span>
                    </div>
                  )}

                  {/* Mostrar precio de la sucursal actual o el disponible */}
                  {(() => {
                    const precios = equipo.precios ?? [];
                    const precioSucursal = precios.find(p => Number(p.id_sucursal) === Number(sucursalId));
                    const precioDisponible = precioSucursal || precios.find(p => p.precio && p.precio > 0);
                    const precioMostrar = precioDisponible?.precio ?? equipo.precio_valor ?? equipo.precio?.precio;
                    
                    if (precioMostrar !== null && precioMostrar !== undefined && precioMostrar > 0) {
                      return (
                        <div className="multimarca-precio">
                          <span className="precio-label">Precio:</span>
                          <span className="precio-value">${Number(precioMostrar).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
                <div className="multimarca-actions">
                  {onEdit && (
                    <button 
                      onClick={() => onEdit(idEquipo)} 
                      className="btn-action btn-edit"
                      title="Editar"
                    >
                      <FiEdit2 />
                    </button>
                  )}
                  {onDelete && (
                    <button 
                      onClick={() => onDelete(idEquipo)} 
                      className="btn-action btn-delete"
                      title="Eliminar"
                    >
                      <FiTrash2 />
                    </button>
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

