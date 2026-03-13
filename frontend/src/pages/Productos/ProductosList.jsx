import { useState, useMemo } from 'react';
import { FiPackage, FiEdit2, FiTrash2, FiSearch, FiFilter, FiChevronDown, FiChevronUp, FiBarChart2 } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './ProductosList.css';

export default function ProductosList({ 
  productos, 
  loading, 
  error, 
  onEdit, 
  onDelete, 
  onRefresh,
  onManagePrecios,
}) {
  const { sucursalId } = useAuth();
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:3000';
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroNombre, setFiltroNombre] = useState('');
  const [filtroMarca, setFiltroMarca] = useState('');
  const [filtroStock, setFiltroStock] = useState('');
  const [filtroPrecioMin, setFiltroPrecioMin] = useState('');
  const [filtroPrecioMax, setFiltroPrecioMax] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('Mas recientes');
  const [direccionOrden, setDireccionOrden] = useState('descendente');
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  const [estadisticasExpandidas, setEstadisticasExpandidas] = useState(false);

  // Determinar estado del producto
  const getEstadoProducto = (producto) => {
    if (producto.vendido) return 'vendido';
    if (producto.disponible === false) return 'no-disponible';
    if (producto.stock !== null && producto.stock !== undefined && producto.stock <= 0) return 'sin-stock';
    return 'disponible';
  };

  const obtenerPrecioProducto = (producto) => {
    const precios = Array.isArray(producto?.precios) ? producto.precios : [];
    const sucursalActual = sucursalId ? Number(sucursalId) : null;
    const precioSucursal = sucursalActual
      ? precios.find((p) => Number(p.id_sucursal) === sucursalActual && p.precio_venta !== null && p.precio_venta !== undefined)
      : null;
    const precioAlternativo = precios.find((p) => p.precio_venta !== null && p.precio_venta !== undefined);

    const precioPreferido =
      precioSucursal && Number(precioSucursal.precio_venta) > 0
        ? precioSucursal
        : precioAlternativo && Number(precioAlternativo.precio_venta) > 0
          ? precioAlternativo
          : null;

    const valor =
      precioPreferido?.precio_venta ??
      producto?.precio_venta ??
      producto?.precio?.precio_venta ??
      null;
    const numero = Number(valor);
    return {
      valor: Number.isNaN(numero) ? null : numero,
      moneda: (precioPreferido?.moneda ?? producto?.moneda ?? producto?.precio?.moneda ?? 'ARS').toUpperCase(),
    };
  };

  const obtenerPrecioVenta = (producto) => obtenerPrecioProducto(producto).valor;

  const formatearPrecio = (valor) =>
    new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(valor);

  const normalizarTexto = (valor) => (valor || '').toString().toLowerCase().trim();

  // Filtrar y ordenar productos
  const productosFiltrados = useMemo(() => {
    let filtrados = productos.filter((producto) => {
        if (filtroBusqueda) {
        const busqueda = normalizarTexto(filtroBusqueda);
        const campos = [
          producto.nombre,
          producto.descripcion,
          producto.categoria,
          producto.marca,
        ];
        const coincideBusqueda = campos.some((campo) => normalizarTexto(campo).includes(busqueda));
        if (!coincideBusqueda) return false;
      }

      if (filtroNombre && !normalizarTexto(producto.nombre).includes(normalizarTexto(filtroNombre))) {
        return false;
      }

      if (filtroMarca && normalizarTexto(producto.marca) !== normalizarTexto(filtroMarca)) {
            return false;
          }

      if (filtroStock) {
        const stockVal = Number(producto.stock ?? 0);
        if (filtroStock === 'mas10' && !(stockVal > 10)) return false;
        if (filtroStock === '5-10' && !(stockVal >= 5 && stockVal <= 10)) return false;
        if (filtroStock === 'menos5' && !(stockVal < 5)) return false;
      }

      const precio = obtenerPrecioVenta(producto);
      if (filtroPrecioMin !== '' && precio !== null && precio < Number(filtroPrecioMin)) return false;
      if (filtroPrecioMax !== '' && precio !== null && precio > Number(filtroPrecioMax)) return false;
      if ((filtroPrecioMin !== '' || filtroPrecioMax !== '') && precio === null) return false;

        return true;
    });

    filtrados = [...filtrados].sort((a, b) => {
      let comparacion = 0;
      switch (ordenarPor) {
        case 'Nombre':
          comparacion = normalizarTexto(a.nombre).localeCompare(normalizarTexto(b.nombre), 'es', { sensitivity: 'base' });
          break;
        case 'Marca':
          comparacion = normalizarTexto(a.marca).localeCompare(normalizarTexto(b.marca), 'es', { sensitivity: 'base' });
          break;
        case 'Precio': {
          const precioA = obtenerPrecioVenta(a);
          const precioB = obtenerPrecioVenta(b);
          comparacion = (precioA ?? 0) - (precioB ?? 0);
          break;
        }
        case 'Cantidad': {
          const stockA = Number(a.stock ?? 0);
          const stockB = Number(b.stock ?? 0);
          comparacion = stockA - stockB;
          break;
        }
        case 'Mas recientes':
        default: {
          const fechaA = new Date(a.fechaCarga || a.createdAt || 0).getTime();
          const fechaB = new Date(b.fechaCarga || b.createdAt || 0).getTime();
          comparacion = fechaA - fechaB;
          break;
        }
      }

      return direccionOrden === 'ascendente' ? comparacion : -comparacion;
    });

    return filtrados;
  }, [
    productos,
    filtroBusqueda,
    filtroNombre,
    filtroMarca,
    filtroStock,
    filtroPrecioMin,
    filtroPrecioMax,
    ordenarPor,
    direccionOrden,
  ]);

  const estadisticas = useMemo(() => {
    const estadoLabelMap = {
      disponible: 'Disponible',
      vendido: 'Vendido',
      'no-disponible': 'No disponible',
      'sin-stock': 'Sin stock',
    };

    const data = {
      total: productos.length,
      porMarca: {},
      porCategoria: {},
      porEstado: {},
      porStock: {},
      porMoneda: {},
    };

    productos.forEach((producto) => {
      const marca = producto.marca || 'Sin marca';
      data.porMarca[marca] = (data.porMarca[marca] || 0) + 1;

      const categoria = producto.categoria || 'Sin categoría';
      data.porCategoria[categoria] = (data.porCategoria[categoria] || 0) + 1;

      const estadoKey = getEstadoProducto(producto);
      const estado = estadoLabelMap[estadoKey] || estadoKey;
      data.porEstado[estado] = (data.porEstado[estado] || 0) + 1;

      const stockVal = Number(producto.stock);
      let rangoStock = 'Sin dato';
      if (!Number.isNaN(stockVal)) {
        if (stockVal <= 0) rangoStock = 'Sin stock';
        else if (stockVal < 5) rangoStock = 'Menos de 5';
        else if (stockVal <= 10) rangoStock = 'Entre 5 y 10';
        else rangoStock = 'Más de 10';
      }
      data.porStock[rangoStock] = (data.porStock[rangoStock] || 0) + 1;

      const { moneda } = obtenerPrecioProducto(producto);
      data.porMoneda[moneda] = (data.porMoneda[moneda] || 0) + 1;
      });

    return data;
  }, [productos]);

  const marcasUnicas = useMemo(
    () => [...new Set(productos.map((p) => p.marca).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
    [productos]
  );

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroNombre('');
    setFiltroMarca('');
    setFiltroStock('');
    setFiltroPrecioMin('');
    setFiltroPrecioMax('');
    setOrdenarPor('Mas recientes');
    setDireccionOrden('descendente');
  };

  if (loading) {
    return <div className="loading">Cargando productos...</div>;
  }

  if (error) {
    return (
      <div className="error-message">
        ❌ Error: {error}
      </div>
    );
  }

  return (
    <div className="productos-list-container">
      {/* Búsqueda y botones para menús */}
      <div className="productos-search-filters">
        <div className="productos-search">
            <div className="search-box">
              <FiSearch className="search-icon" />
              <input
                id="filtro-busqueda"
                type="text"
                placeholder="Buscar por nombre, descripción, categoría o marca..."
                value={filtroBusqueda}
                onChange={(e) => setFiltroBusqueda(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        <div className="productos-filters">
          <button
            onClick={() => setFiltrosExpandidos(!filtrosExpandidos)}
            className="btn-toggle-filters"
            aria-label={filtrosExpandidos ? 'Ocultar filtros' : 'Mostrar filtros'}
          >
            <FiFilter className="filter-icon" />
            <span className="filters-text">Filtros por Producto</span>
            {filtrosExpandidos ? (
              <FiChevronUp className="chevron-icon" />
            ) : (
              <FiChevronDown className="chevron-icon" />
            )}
          </button>
          <button
            onClick={() => setEstadisticasExpandidas(!estadisticasExpandidas)}
            className="btn-toggle-filters"
            aria-label={estadisticasExpandidas ? 'Ocultar estadísticas' : 'Mostrar estadísticas'}
          >
            <FiBarChart2 className="filter-icon" />
            <span className="filters-text">Estadísticas</span>
            {estadisticasExpandidas ? (
              <FiChevronUp className="chevron-icon" />
            ) : (
              <FiChevronDown className="chevron-icon" />
            )}
          </button>
        </div>
      </div>

      {/* Menú de filtros */}
      <div className={`filters-content ${filtrosExpandidos ? 'expanded' : 'collapsed'}`}>
        <div className="filter-group filter-nombre">
          <label htmlFor="filtro-nombre">Nombre</label>
          <input
            id="filtro-nombre"
            type="text"
            placeholder="Buscar por nombre..."
            value={filtroNombre}
            onChange={(e) => setFiltroNombre(e.target.value)}
            className="filter-input"
          />
        </div>

        <div className="filter-group filter-marca">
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

        <div className="filter-group filter-stock">
          <label htmlFor="filtro-stock">Stock</label>
          <select
            id="filtro-stock"
            value={filtroStock}
            onChange={(e) => setFiltroStock(e.target.value)}
            className="filter-select"
          >
            <option value="">Todo el stock</option>
            <option value="mas10">Más de 10</option>
            <option value="5-10">Entre 5 y 10</option>
            <option value="menos5">Menos de 5</option>
          </select>
        </div>

        <div className="filter-group filter-precio-min">
          <label htmlFor="filtro-precio-min">Precio mín</label>
          <input
            id="filtro-precio-min"
            type="number"
            min="0"
            placeholder="0"
            value={filtroPrecioMin}
            onChange={(e) => setFiltroPrecioMin(e.target.value)}
                className="filter-input"
              />
            </div>

        <div className="filter-group filter-precio-max">
          <label htmlFor="filtro-precio-max">Precio máx</label>
          <input
            id="filtro-precio-max"
            type="number"
            placeholder="Sin límite"
            value={filtroPrecioMax}
            onChange={(e) => setFiltroPrecioMax(e.target.value)}
            className="filter-input"
          />
          </div>

        <div className="filter-group filter-ordenar">
          <label htmlFor="ordenar-por">Ordenar por</label>
            <select
            id="ordenar-por"
            value={ordenarPor}
            onChange={(e) => setOrdenarPor(e.target.value)}
              className="filter-select"
            >
            <option value="Mas recientes">Más recientes</option>
            <option value="Nombre">Nombre</option>
            <option value="Marca">Marca</option>
            <option value="Precio">Precio</option>
            <option value="Cantidad">Cantidad</option>
            </select>
          </div>

        <div className="filter-group filter-direccion">
          <label htmlFor="direccion-orden">Dirección</label>
            <select
            id="direccion-orden"
            value={direccionOrden}
            onChange={(e) => setDireccionOrden(e.target.value)}
              className="filter-select"
            >
            <option value="ascendente">Ascendente</option>
            <option value="descendente">Descendente</option>
            </select>
        </div>

        <div className="filter-group filter-clear">
          <button onClick={limpiarFiltros} className="btn-clear-filters">
            <FiTrash2 className="trash-icon" />
            Limpiar filtros
          </button>
        </div>
      </div>

      {/* Menú de estadísticas */}
      <div className={`filters-content ${estadisticasExpandidas ? 'expanded' : 'collapsed'} statistics-container`} >
        <div className="statistics-container">
          <div className="statistics-header">
            <h3 className="statistics-title">Estadísticas de Productos</h3>
            <span className="statistics-total">{estadisticas.total} productos</span>
          </div>

          <div className="statistics-bento-grid">
            {/* Tabla Por Marca - Ocupa 2 columnas */}
            <div className="statistics-table-wrapper bento-large">
              <h4 className="statistics-table-title">Por Marca</h4>
              <div className="statistics-table-container">
                <table className="statistics-table">
                  <thead>
                    <tr>
                      <th>Marca</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(estadisticas.porMarca).length > 0 ? (
                      Object.entries(estadisticas.porMarca)
                        .sort((a, b) => b[1] - a[1])
                        .map(([marca, cantidad]) => (
                          <tr key={marca}>
                            <td>{marca}</td>
                            <td className="statistics-count">{cantidad}</td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan="2" className="statistics-empty">No hay datos</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabla Por Categoría */}
            <div className="statistics-table-wrapper bento-small">
              <h4 className="statistics-table-title">Por Categoría</h4>
              <div className="statistics-table-container">
                <table className="statistics-table">
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(estadisticas.porCategoria).length > 0 ? (
                      Object.entries(estadisticas.porCategoria)
                        .sort((a, b) => b[1] - a[1])
                        .map(([categoria, cantidad]) => (
                          <tr key={categoria}>
                            <td>{categoria}</td>
                            <td className="statistics-count">{cantidad}</td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan="2" className="statistics-empty">No hay datos</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabla Por Estado */}
            <div className="statistics-table-wrapper bento-small">
              <h4 className="statistics-table-title">Por Estado</h4>
              <div className="statistics-table-container">
                <table className="statistics-table">
                  <thead>
                    <tr>
                      <th>Estado</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(estadisticas.porEstado).length > 0 ? (
                      Object.entries(estadisticas.porEstado)
                        .sort((a, b) => b[1] - a[1])
                        .map(([estado, cantidad]) => (
                          <tr key={estado}>
                            <td>{estado}</td>
                            <td className="statistics-count">{cantidad}</td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan="2" className="statistics-empty">No hay datos</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabla Por Stock */}
            <div className="statistics-table-wrapper bento-small">
              <h4 className="statistics-table-title">Por Stock</h4>
              <div className="statistics-table-container">
                <table className="statistics-table">
                  <thead>
                    <tr>
                      <th>Rango</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(estadisticas.porStock).length > 0 ? (
                      Object.entries(estadisticas.porStock)
                        .sort((a, b) => b[1] - a[1])
                        .map(([rango, cantidad]) => (
                          <tr key={rango}>
                            <td>{rango}</td>
                            <td className="statistics-count">{cantidad}</td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan="2" className="statistics-empty">No hay datos</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabla Por Moneda */}
            <div className="statistics-table-wrapper bento-small">
              <h4 className="statistics-table-title">Por Moneda</h4>
              <div className="statistics-table-container">
                <table className="statistics-table">
                  <thead>
                    <tr>
                      <th>Moneda</th>
                      <th>Cantidad</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(estadisticas.porMoneda).length > 0 ? (
                      Object.entries(estadisticas.porMoneda)
                        .sort((a, b) => b[1] - a[1])
                        .map(([moneda, cantidad]) => (
                          <tr key={moneda}>
                            <td>{moneda}</td>
                            <td className="statistics-count">{cantidad}</td>
                          </tr>
                        ))
                    ) : (
                      <tr>
                        <td colSpan="2" className="statistics-empty">No hay datos</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Listado de Productos */}
      {productosFiltrados.length === 0 ? (
        <div className="empty-state">
          <FiPackage className="empty-icon" />
          <p>No hay productos registrados</p>
          <p className="empty-subtitle">
            {(filtroBusqueda || filtroNombre || filtroMarca || filtroStock || filtroPrecioMin !== '' || filtroPrecioMax !== '')
              ? 'No se encontraron productos con los filtros aplicados'
              : 'Aún no hay productos registrados en el sistema'}
          </p>
        </div>
      ) : (
        <div className="productos-grid">
          {productosFiltrados.map((producto) => {
            const estado = getEstadoProducto(producto);
            const idProducto = producto.id_producto || producto.id;
            const { valor: precioValor, moneda } = obtenerPrecioProducto(producto);
            const imagenUrl = producto.imagen ? `${apiBase}/productos-img/${producto.imagen}` : null;
            return (
              <div key={idProducto} className="producto-card">
                <div className="producto-header">
                  <div className="producto-title">
                    <h3>{producto.nombre}</h3>
                    {producto.categoria && (
                      <span className="producto-subtitle">{producto.categoria}</span>
                    )}
                  </div>
                  <div className="producto-header-right">
                    <span className={`producto-estado estado-${estado}`}>
                      {estado === 'disponible' && 'Disponible'}
                      {estado === 'vendido' && 'Vendido'}
                      {estado === 'no-disponible' && 'No Disponible'}
                      {estado === 'sin-stock' && 'Sin Stock'}
                    </span>
                    <div className="producto-actions">
                      {onEdit && (
                        <button 
                          onClick={() => onEdit(idProducto)} 
                          className="btn-action btn-edit"
                          title="Editar"
                        >
                          <FiEdit2 />
                        </button>
                      )}
                      {onDelete && (
                        <button 
                          onClick={() => onDelete(idProducto)} 
                          className="btn-action btn-delete"
                          title="Eliminar"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="producto-media">
                  {imagenUrl ? (
                    <img src={imagenUrl} alt={producto.nombre} loading="lazy" />
                  ) : (
                    <div className="producto-media-placeholder">
                      <FiPackage />
                      <span>Sin imagen</span>
                    </div>
                  )}
                </div>
                
                {(precioValor !== null || onManagePrecios) && (
                  <div
                    className={`producto-precio${onManagePrecios ? ' clickable' : ''} ${precioValor === null ? 'sin-precio' : ''}`}
                    onClick={() => onManagePrecios?.(idProducto, producto.nombre)}
                    role={onManagePrecios ? 'button' : undefined}
                    tabIndex={onManagePrecios ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (!onManagePrecios) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onManagePrecios(idProducto, producto.nombre);
                      }
                    }}
                    title={onManagePrecios ? 'Gestionar precios' : undefined}
                  >
                    {precioValor !== null ? (
                      <>
                        <span className="precio-simbolo">{moneda === 'USD' ? 'US$' : '$'}</span>
                        <span className="precio-valor">{formatearPrecio(precioValor)}</span>
                      </>
                    ) : (
                      <span className="precio-valor">Sin precio</span>
                    )}
                  </div>
                )}

                <div className="producto-meta">
                  {producto.marca && (
                    <div className="meta-item">
                      <span className="meta-label">Marca</span>
                      <span className="meta-value">{producto.marca}</span>
                    </div>
                  )}
                  {producto.stock !== null && producto.stock !== undefined && (
                    <div className="meta-item">
                      <span className="meta-label">Stock</span>
                      <span className={`meta-value ${producto.stock <= 0 ? 'stock-bajo' : ''}`}>
                        {producto.stock}
                      </span>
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

