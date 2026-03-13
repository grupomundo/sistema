import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { FiUser, FiPlus, FiRefreshCw, FiSearch, FiX, FiEdit2, FiTrash2, FiFilter, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import clientesService from '../services/clientesService';
import './Clientes.css';

const capitalizarTexto = (texto) => {
  if (!texto || typeof texto !== 'string') return texto;
  return texto
    .toLowerCase()
    .split(' ')
    .map(palabra => palabra.charAt(0).toUpperCase() + palabra.slice(1))
    .join(' ');
};

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [modalModo, setModalModo] = useState('crear');
  const [clienteEditando, setClienteEditando] = useState(null);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  
  // Filtros de búsqueda
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroNombre, setFiltroNombre] = useState('');
  const [filtroApellido, setFiltroApellido] = useState('');
  const [filtroDni, setFiltroDni] = useState('');
  const [filtroTelefono, setFiltroTelefono] = useState('');
  const [filtroEmail, setFiltroEmail] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('');
  const [direccionOrden, setDireccionOrden] = useState('Ascendente');
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  
  const [formData, setFormData] = useState({
    nombre: '',
    apellido: '',
    dni: '',
    telefono: '',
    email: '',
    direccion: '',
    notas: ''
  });

  const restoreScrollIfNeeded = () => {
    if (!scrollRestoreRef.current.pending) return;
    const { y } = scrollRestoreRef.current;
    scrollRestoreRef.current = { pending: false, y: 0 };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, left: 0, behavior: 'auto' });
      });
    });
  };

  const rememberScroll = () => {
    scrollRestoreRef.current = { pending: true, y: window.scrollY };
  };

  const loadClientes = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await clientesService.getAll();
      const clientesData = Array.isArray(data) ? data : [];
      // Capitalizar nombre y apellido de cada cliente
      const clientesCapitalizados = clientesData.map(cliente => ({
        ...cliente,
        nombre: capitalizarTexto(cliente.nombre),
        apellido: cliente.apellido ? capitalizarTexto(cliente.apellido) : cliente.apellido
      }));
      setClientes(clientesCapitalizados);
    } catch (err) {
      setError(err.message || 'Error al cargar clientes');
      console.error('Error al cargar clientes:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, []);

  useEffect(() => {
    loadClientes();
  }, [loadClientes]);

  const resetForm = () => {
    setFormData({
      nombre: '',
      apellido: '',
      dni: '',
      telefono: '',
      email: '',
      direccion: '',
      notas: ''
    });
    setClienteEditando(null);
  };

  const handleAbrirFormulario = (modo = 'crear', cliente = null) => {
    setModalModo(modo);
    if (modo === 'editar' && cliente) {
      setClienteEditando(cliente.id_cliente || cliente.id);
      setFormData({
        nombre: capitalizarTexto(cliente.nombre) || '',
        apellido: capitalizarTexto(cliente.apellido) || '',
        dni: cliente.dni || '',
        telefono: cliente.telefono || '',
        email: cliente.email || '',
        direccion: cliente.direccion || '',
        notas: cliente.notas || ''
      });
    } else {
      resetForm();
    }
    setMostrarFormulario(true);
  };

  const handleCerrarFormulario = () => {
    setMostrarFormulario(false);
    resetForm();
  };

  const handleGuardarCliente = async (e) => {
    e.preventDefault();
    if (!formData.nombre?.trim()) {
      alert('El nombre es obligatorio');
      return;
    }
    if (!formData.apellido?.trim()) {
      alert('El apellido es obligatorio');
      return;
    }
    if (!formData.dni?.trim()) {
      alert('El DNI es obligatorio');
      return;
    }
    if (!formData.telefono?.trim()) {
      alert('El teléfono es obligatorio');
      return;
    }

    const payload = {
      nombre: capitalizarTexto(formData.nombre.trim()),
      apellido: capitalizarTexto(formData.apellido.trim()),
      dni: formData.dni.trim(),
      telefono: formData.telefono.trim(),
      email: formData.email?.trim() || null,
      direccion: formData.direccion?.trim() || null,
      notas: formData.notas?.trim() || null,
    };

    try {
      setGuardandoCliente(true);
      if (modalModo === 'editar' && clienteEditando) {
        rememberScroll();
        await clientesService.update(clienteEditando, payload);
      } else {
        await clientesService.create(payload);
      }
      await loadClientes();
      handleCerrarFormulario();
      alert(modalModo === 'editar' ? 'Cliente actualizado correctamente' : 'Cliente agregado correctamente');
    } catch (err) {
      console.error('Error guardando cliente:', err);
      alert('Error al guardar cliente: ' + (err.message || 'Error desconocido'));
    } finally {
      setGuardandoCliente(false);
    }
  };

  const handleEditarCliente = (cliente) => {
    handleAbrirFormulario('editar', cliente);
  };

  const handleEliminarCliente = async (cliente) => {
    if (!cliente || !(cliente.id_cliente || cliente.id)) return;
    const confirmar = window.confirm(`¿Eliminar al cliente ${cliente.nombre} ${cliente.apellido || ''}?`);
    if (!confirmar) return;
    try {
      rememberScroll();
      await clientesService.remove(cliente.id_cliente || cliente.id);
      await loadClientes();
      alert('Cliente eliminado correctamente');
    } catch (err) {
      console.error('Error eliminando cliente:', err);
      alert('Error al eliminar cliente: ' + (err.message || 'Error desconocido'));
    }
  };

  const normalizar = useCallback((valor = '') => {
    return valor
      .toString()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }, []);

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroNombre('');
    setFiltroApellido('');
    setFiltroDni('');
    setFiltroTelefono('');
    setFiltroEmail('');
    setOrdenarPor('');
    setDireccionOrden('Ascendente');
  };

  const clientesFiltrados = useMemo(() => {
    let resultado = clientes;

    // Filtro de búsqueda general
    if (filtroBusqueda) {
    const termino = normalizar(filtroBusqueda);
      resultado = resultado.filter((cliente) => {
        const nombreCompleto = normalizar(`${cliente.nombre || ''} ${cliente.apellido || ''}`.trim());
    const campos = ['nombre', 'apellido', 'dni', 'telefono', 'email', 'direccion', 'notas'];
      return (
        nombreCompleto.includes(termino) ||
        campos.some((campo) => normalizar(cliente[campo] || '').includes(termino))
      );
    });
    }

    // Filtros individuales
    if (filtroNombre) {
      const termino = normalizar(filtroNombre);
      resultado = resultado.filter((cliente) => 
        normalizar(cliente.nombre || '').includes(termino)
      );
    }

    if (filtroApellido) {
      const termino = normalizar(filtroApellido);
      resultado = resultado.filter((cliente) => 
        normalizar(cliente.apellido || '').includes(termino)
      );
    }

    if (filtroDni) {
      const termino = normalizar(filtroDni);
      resultado = resultado.filter((cliente) => 
        normalizar(cliente.dni || '').includes(termino)
      );
    }

    if (filtroTelefono) {
      const termino = normalizar(filtroTelefono);
      resultado = resultado.filter((cliente) => 
        normalizar(cliente.telefono || '').includes(termino)
      );
    }

    if (filtroEmail) {
      const termino = normalizar(filtroEmail);
      resultado = resultado.filter((cliente) => 
        normalizar(cliente.email || '').includes(termino)
      );
    }

    // Ordenamiento
    if (ordenarPor) {
      resultado = [...resultado].sort((a, b) => {
        let valorA = a[ordenarPor] || '';
        let valorB = b[ordenarPor] || '';

        // Convertir a string y normalizar para comparación
        valorA = normalizar(valorA.toString());
        valorB = normalizar(valorB.toString());

        let comparacion = 0;
        if (valorA < valorB) comparacion = -1;
        if (valorA > valorB) comparacion = 1;

        return direccionOrden === 'Ascendente' ? comparacion : -comparacion;
      });
    } else {
      // Ordenamiento por defecto: por orden de carga (id_cliente descendente - más recientes primero)
      resultado = [...resultado].sort((a, b) => {
        const idA = a.id_cliente || a.id || 0;
        const idB = b.id_cliente || b.id || 0;
        return idB - idA; // Descendente: más recientes primero
      });
    }

    return resultado;
  }, [clientes, filtroBusqueda, filtroNombre, filtroApellido, filtroDni, filtroTelefono, filtroEmail, ordenarPor, direccionOrden, normalizar]);

  return (
    <div className="clientes-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiUser className="page-icon" />
            Gestión de Clientes
          </h1>
          <p className="page-subtitle">Administra el registro de clientes</p>
        </div>
        <div className="header-actions">
          <button onClick={loadClientes} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button onClick={() => handleAbrirFormulario('crear')} className="btn-primary">
            <FiPlus />
            Agregar Cliente
          </button>
        </div>
      </div>

      {/* Búsqueda y Filtros */}
      <div className="clientes-search-filters">
        {/* Búsqueda General */}
      <div className="clientes-search">
        <div className="search-box">
          <FiSearch className="search-icon" />
          <input
              id="filtro-busqueda"
            type="text"
              placeholder="Buscar por nombre, apellido, DNI, teléfono o email..."
            value={filtroBusqueda}
            onChange={(e) => setFiltroBusqueda(e.target.value)}
            className="search-input"
          />
          </div>
        </div>

        {/* Filtros */}
        <div className="clientes-filters">
          <button 
            onClick={() => setFiltrosExpandidos(!filtrosExpandidos)} 
            className="btn-toggle-filters"
            aria-label={filtrosExpandidos ? 'Ocultar filtros' : 'Mostrar filtros'}
          >
            <FiFilter className="filter-icon" />
            <span className="filters-text">Filtros por Cliente</span>
            {filtrosExpandidos ? <FiChevronUp className="chevron-icon" /> : <FiChevronDown className="chevron-icon" />}
          </button>
        </div>
      </div>

      {/* Menú desplegable de filtros */}
      <div className={`filters-content ${filtrosExpandidos ? 'expanded' : 'collapsed'}`}>
        <div className="filter-group">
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
        <div className="filter-group">
          <label htmlFor="filtro-apellido">Apellido</label>
          <input
            id="filtro-apellido"
            type="text"
            placeholder="Buscar por apellido..."
            value={filtroApellido}
            onChange={(e) => setFiltroApellido(e.target.value)}
            className="filter-input"
          />
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-dni">DNI</label>
          <input
            id="filtro-dni"
            type="text"
            placeholder="Buscar por DNI..."
            value={filtroDni}
            onChange={(e) => setFiltroDni(e.target.value)}
            className="filter-input"
          />
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-telefono">Teléfono</label>
          <input
            id="filtro-telefono"
            type="text"
            placeholder="Buscar por teléfono..."
            value={filtroTelefono}
            onChange={(e) => setFiltroTelefono(e.target.value)}
            className="filter-input"
          />
        </div>
        <div className="filter-group">
          <label htmlFor="filtro-email">Email</label>
          <input
            id="filtro-email"
            type="text"
            placeholder="Buscar por email..."
            value={filtroEmail}
            onChange={(e) => setFiltroEmail(e.target.value)}
            className="filter-input"
          />
        </div>
        <div className="filter-group">
          <label htmlFor="ordenar-por">Ordenar por</label>
          <select
            id="ordenar-por"
            value={ordenarPor}
            onChange={(e) => setOrdenarPor(e.target.value)}
            className="filter-select"
          >
            <option value="">Sin ordenar</option>
            <option value="nombre">Nombre</option>
            <option value="apellido">Apellido</option>
            <option value="dni">DNI</option>
            <option value="telefono">Teléfono</option>
            <option value="email">Email</option>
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
            <option value="Ascendente">Ascendente</option>
            <option value="Descendiente">Descendiente</option>
          </select>
        </div>
        <div className="filter-group filter-clear">
          <button onClick={limpiarFiltros} className="btn-clear-filters">
            <FiTrash2 className="trash-icon" />
            Limpiar filtros
          </button>
        </div>
      </div>

      {error && (
        <div className="error-message">
          ❌ Error: {error}
        </div>
      )}

      {loading ? (
        <div className="loading">Cargando clientes...</div>
      ) : clientesFiltrados.length === 0 ? (
        <div className="empty-state">
          <FiUser className="empty-icon" />
          <p>No hay clientes registrados</p>
          <p className="empty-subtitle">
            {(filtroBusqueda || filtroNombre || filtroApellido || filtroDni || filtroTelefono || filtroEmail)
              ? 'No se encontraron clientes con los filtros aplicados'
              : 'Aún no hay clientes registrados en el sistema'}
          </p>
        </div>
      ) : (
        <div className="clientes-table-container">
          <table className="clientes-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Apellido</th>
                <th>DNI</th>
                <th>Teléfono</th>
                <th>Email</th>
                <th>Dirección</th>
                <th>Notas</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {clientesFiltrados.map((cliente) => (
                <tr key={cliente.id_cliente || cliente.id}>
                  <td>{cliente.nombre || '-'}</td>
                  <td>{cliente.apellido || '-'}</td>
                  <td>{cliente.dni || '-'}</td>
                  <td>{cliente.telefono || '-'}</td>
                  <td>{cliente.email || '-'}</td>
                  <td>{cliente.direccion || '-'}</td>
                  <td>{cliente.notas || '-'}</td>
                  <td>
                    <div className="cliente-actions">
                      <button className="btn-action" title="Editar" onClick={() => handleEditarCliente(cliente)}>
                        <FiEdit2 />
                      </button>
                      <button className="btn-action btn-delete" title="Eliminar" onClick={() => handleEliminarCliente(cliente)}>
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Formulario de nuevo cliente */}
      {mostrarFormulario && (
        <div className="modal-overlay">
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{modalModo === 'editar' ? 'Editar Cliente' : 'Agregar Nuevo Cliente'}</h2>
              <button onClick={handleCerrarFormulario} className="btn-close">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleGuardarCliente} className="cliente-form">
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="nombre">Nombre *</label>
                  <input
                    id="nombre"
                    type="text"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    className="form-input"
                    placeholder="Nombre del cliente"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="apellido">Apellido *</label>
                  <input
                    id="apellido"
                    type="text"
                    value={formData.apellido}
                    onChange={(e) => setFormData({ ...formData, apellido: e.target.value })}
                    className="form-input"
                    placeholder="Apellido del cliente"
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="dni">DNI *</label>
                  <input
                    id="dni"
                    type="text"
                    value={formData.dni}
                    onChange={(e) => setFormData({ ...formData, dni: e.target.value })}
                    className="form-input"
                    placeholder="Número de documento"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="telefono">Teléfono *</label>
                  <input
                    id="telefono"
                    type="text"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                    className="form-input"
                    placeholder="Número de teléfono"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="form-input"
                  placeholder="correo@ejemplo.com"
                />
              </div>

              <div className="form-group">
                <label htmlFor="direccion">Dirección</label>
                <textarea
                  id="direccion"
                  value={formData.direccion}
                  onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                  className="form-input form-textarea"
                  placeholder="Dirección completa del cliente..."
                  rows="3"
                />
              </div>

              <div className="form-group">
                <label htmlFor="notas">Notas</label>
                <textarea
                  id="notas"
                  value={formData.notas}
                  onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
                  className="form-input form-textarea"
                  placeholder="Observaciones internas..."
                  rows="3"
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  onClick={handleCerrarFormulario}
                  className="btn-cancel"
                  disabled={guardandoCliente}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-submit"
                  disabled={guardandoCliente}
                >
                  {guardandoCliente ? 'Guardando...' : modalModo === 'editar' ? 'Guardar Cambios' : 'Agregar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

