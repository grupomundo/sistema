import { useState, useEffect, useCallback, useMemo } from 'react';
import { FiDollarSign, FiPlus, FiRefreshCw, FiX, FiSearch, FiEdit, FiTrash2, FiUserPlus, FiFilter, FiChevronDown, FiChevronUp, FiSmartphone, FiCheck, FiXCircle } from 'react-icons/fi';
import reservasService from '../services/reservasService';
import clientesService from '../services/clientesService';
import modelosiPhoneService from '../services/modelosiPhoneService';
import cajaService from '../services/cajaService';
import { useAuth } from '../contexts/AuthContext';
import './Senas.css';

const imagenesIphone = import.meta.glob('../public/img/iPhone/*.jpg', { eager: true, import: 'default' });

const normalizarClaveImagen = (valor = '') =>
  valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

const mapaImagenesIphone = Object.entries(imagenesIphone).reduce((acc, [ruta, src]) => {
  const nombre = ruta.split('/').pop()?.replace('.jpg', '') ?? '';
  const clave = normalizarClaveImagen(nombre);
  if (clave) acc[clave] = src;
  return acc;
}, {});

const obtenerImagenIphone = (modelo, color) => {
  if (!modelo) return null;
  const claveCompleta = normalizarClaveImagen(`${modelo}${color || ''}`);
  if (mapaImagenesIphone[claveCompleta]) return mapaImagenesIphone[claveCompleta];
  const claveModelo = normalizarClaveImagen(modelo);
  const match = Object.entries(mapaImagenesIphone).find(([k]) => k.startsWith(claveModelo));
  return match?.[1] || null;
};

const getTodayDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function Senas() {
  const { sucursalId } = useAuth();
  const [senas, setSenas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [creandoSena, setCreandoSena] = useState(false);
  const [editandoSena, setEditandoSena] = useState(false);
  const [senaEditando, setSenaEditando] = useState(null);
  const [mostrarEliminar, setMostrarEliminar] = useState(false);
  const [senaEliminar, setSenaEliminar] = useState(null);
  const [eliminandoSena, setEliminandoSena] = useState(false);
  const [mostrarNuevoCliente, setMostrarNuevoCliente] = useState(false);
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [errorCliente, setErrorCliente] = useState(null);
  const [cajasDisponibles, setCajasDisponibles] = useState([]);
  const [mostrarCancelar, setMostrarCancelar] = useState(false);
  const [senaCancelar, setSenaCancelar] = useState(null);
  const [cancelando, setCancelando] = useState(false);
  
  // Filtro de búsqueda
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroCliente, setFiltroCliente] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [montoMin, setMontoMin] = useState('');
  const [montoMax, setMontoMax] = useState('');
  const [ordenarPor, setOrdenarPor] = useState('Fecha');
  const [direccionOrden, setDireccionOrden] = useState('descendente');
  const [filtrosExpandidos, setFiltrosExpandidos] = useState(false);
  
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '',
    apellido: '',
    telefono: '',
    dni: '',
    email: ''
  });
  
  const [formData, setFormData] = useState({
    id_cliente: '',
    monto: '',
    moneda: 'ARS',
    id_caja: '',
    estado: 'Pendiente',
    fecha_senado: '',
    fecha_entrega: '',
    modelo_equipo: '',
    color_equipo: '',
    almacenamiento_equipo: ''
  });

  const [modelos, setModelos] = useState([]);
  const [coloresDisponibles, setColoresDisponibles] = useState([]);
  const [almacenamientosDisponibles, setAlmacenamientosDisponibles] = useState([]);
  const [loadingOpciones, setLoadingOpciones] = useState(false);

  const loadSenas = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await reservasService.getAllSenas();
      const reservasArray = Array.isArray(data) ? data : (data?.data || []);
      setSenas(reservasArray);
    } catch (err) {
      setError(err.message);
      console.error('Error al cargar reservas:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadClientes = async () => {
    try {
      const data = await clientesService.getAll();
      setClientes(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar clientes:', err);
    }
  };

  const loadCajas = useCallback(async () => {
    if (!sucursalId) return;
    try {
      const data = await cajaService.getAll({ id_sucursal: sucursalId });
      setCajasDisponibles(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar cajas:', err);
    }
  }, [sucursalId]);

  useEffect(() => {
    loadClientes();
    loadCajas();
    modelosiPhoneService.getAll()
      .then(data => setModelos(Array.isArray(data) ? data : []))
      .catch(() => setModelos([]));
  }, [loadCajas]);

  useEffect(() => {
    loadSenas();
  }, [loadSenas]);

  const handleModeloEquipoChange = async (nombreModelo) => {
    setFormData(prev => ({ ...prev, modelo_equipo: nombreModelo, color_equipo: '', almacenamiento_equipo: '' }));
    setColoresDisponibles([]);
    setAlmacenamientosDisponibles([]);

    if (!nombreModelo) return;

    try {
      setLoadingOpciones(true);
      const opciones = await modelosiPhoneService.getOpcionesPorNombre(nombreModelo);
      setColoresDisponibles(Array.isArray(opciones?.colores) ? opciones.colores : []);
      setAlmacenamientosDisponibles(Array.isArray(opciones?.almacenamiento) ? opciones.almacenamiento : []);
    } catch (err) {
      console.error('Error al cargar opciones del modelo:', err);
    } finally {
      setLoadingOpciones(false);
    }
  };

  const handleAbrirFormulario = () => {
    setFormData({
      id_cliente: '',
      monto: '',
      moneda: 'ARS',
      id_caja: '',
      estado: 'Pendiente',
      fecha_senado: getTodayDate(),
      fecha_entrega: '',
      modelo_equipo: '',
      color_equipo: '',
      almacenamiento_equipo: ''
    });
    setColoresDisponibles([]);
    setAlmacenamientosDisponibles([]);
    setMostrarFormulario(true);
  };

  const handleCerrarFormulario = () => {
    setMostrarFormulario(false);
    setSenaEditando(null);
    setEditandoSena(false);
    setFormData({
      id_cliente: '',
      monto: '',
      moneda: 'ARS',
      id_caja: '',
      estado: 'Pendiente',
      fecha_senado: '',
      fecha_entrega: '',
      modelo_equipo: '',
      color_equipo: '',
      almacenamiento_equipo: ''
    });
    setColoresDisponibles([]);
    setAlmacenamientosDisponibles([]);
  };

  const handleEditarSena = async (sena) => {
    setSenaEditando(sena);
    setFormData({
      id_cliente: sena.cliente?.id_cliente || '',
      monto: sena.monto || '',
      moneda: sena.moneda || 'ARS',
      id_caja: sena.id_caja || '',
      estado: sena.estado || 'Pendiente',
      fecha_senado: sena.fecha_senado ? String(sena.fecha_senado).substring(0, 10) : '',
      fecha_entrega: sena.fecha_entrega ? String(sena.fecha_entrega).substring(0, 10) : '',
      modelo_equipo: sena.modelo_equipo || '',
      color_equipo: sena.color_equipo || '',
      almacenamiento_equipo: sena.almacenamiento_equipo || ''
    });

    if (sena.modelo_equipo) {
      try {
        const opciones = await modelosiPhoneService.getOpcionesPorNombre(sena.modelo_equipo);
        setColoresDisponibles(Array.isArray(opciones?.colores) ? opciones.colores : []);
        setAlmacenamientosDisponibles(Array.isArray(opciones?.almacenamiento) ? opciones.almacenamiento : []);
      } catch {
        setColoresDisponibles([]);
        setAlmacenamientosDisponibles([]);
      }
    } else {
      setColoresDisponibles([]);
      setAlmacenamientosDisponibles([]);
    }

    setEditandoSena(true);
    setMostrarFormulario(true);
  };

  const handleEliminarSena = (sena) => {
    setSenaEliminar(sena);
    setMostrarEliminar(true);
  };

  const confirmarEliminar = async () => {
    if (!senaEliminar) return;

    try {
      setEliminandoSena(true);
      await reservasService.delete(senaEliminar.id);
      setMostrarEliminar(false);
      setSenaEliminar(null);
      loadSenas();
      alert('Seña eliminada correctamente');
    } catch (err) {
      console.error('Error al eliminar seña:', err);
      alert('Error al eliminar seña: ' + (err.message || 'Error desconocido'));
    } finally {
      setEliminandoSena(false);
    }
  };

  const handleCancelarSena = (sena) => {
    setSenaCancelar(sena);
    setMostrarCancelar(true);
  };

  const confirmarCancelar = async (devolverDinero) => {
    if (!senaCancelar) return;
    try {
      setCancelando(true);
      await reservasService.cancelar(senaCancelar.id, { devolver_dinero: devolverDinero });
      setMostrarCancelar(false);
      setSenaCancelar(null);
      loadSenas();
      alert(devolverDinero ? 'Seña cancelada y dinero devuelto' : 'Seña cancelada (sin devolución)');
    } catch (err) {
      console.error('Error al cancelar seña:', err);
      alert('Error al cancelar seña: ' + (err.message || 'Error desconocido'));
    } finally {
      setCancelando(false);
    }
  };

  const handleCrearNuevoCliente = async (e) => {
    e.preventDefault();
    setErrorCliente(null);

    if (!nuevoCliente.nombre.trim() || !nuevoCliente.apellido.trim() || !nuevoCliente.telefono.trim()) {
      setErrorCliente('Por favor completa nombre, apellido y teléfono');
      return;
    }

    try {
      setCreandoCliente(true);
      const payload = {
        nombre: nuevoCliente.nombre.trim(),
        apellido: nuevoCliente.apellido.trim(),
        telefono: nuevoCliente.telefono.trim(),
        dni: nuevoCliente.dni.trim() || undefined,
        email: nuevoCliente.email.trim() || undefined
      };

      const clienteCreado = await clientesService.create(payload);
      
      // Recargar la lista de clientes
      await loadClientes();
      
      // Seleccionar el cliente recién creado en el formulario
      setFormData({ ...formData, id_cliente: clienteCreado.id_cliente || clienteCreado.id });
      
      // Cerrar el modal y limpiar el formulario
      setMostrarNuevoCliente(false);
      setNuevoCliente({
        nombre: '',
        apellido: '',
        telefono: '',
        dni: '',
        email: ''
      });
      
      alert('Cliente registrado correctamente');
    } catch (err) {
      console.error('Error al crear cliente:', err);
      setErrorCliente(err.message || 'Error al crear el cliente');
    } finally {
      setCreandoCliente(false);
    }
  };


  const handleCrearSena = async (e) => {
    e.preventDefault();
    
    if (!formData.id_cliente) {
      alert('Por favor selecciona un cliente');
      return;
    }
    
    if (!formData.monto || parseFloat(formData.monto) <= 0) {
      alert('Por favor ingresa un monto válido');
      return;
    }

    if (!formData.estado) {
      alert('Por favor selecciona un estado');
      return;
    }

    if (formData.estado === 'Finalizada' && !formData.fecha_entrega) {
      formData.fecha_entrega = getTodayDate();
    }

    try {
      setCreandoSena(true);
      
      if (!sucursalId) {
        alert('No se pudo obtener la sucursal. Por favor, inicia sesión nuevamente.');
        setCreandoSena(false);
        return;
      }

      const reservaData = {
        id_sucursal: sucursalId,
        id_cliente: Number(formData.id_cliente),
        monto: parseFloat(formData.monto),
        moneda: formData.moneda || 'ARS',
        id_caja: formData.id_caja ? Number(formData.id_caja) : null,
        estado: formData.estado,
        fecha_senado: formData.fecha_senado || null,
        fecha_entrega: formData.estado === 'Finalizada' ? (formData.fecha_entrega || null) : null,
        modelo_equipo: formData.modelo_equipo || null,
        color_equipo: formData.color_equipo || null,
        almacenamiento_equipo: formData.almacenamiento_equipo || null
      };
      if (editandoSena && senaEditando) {
        await reservasService.update(senaEditando.id, reservaData);
        alert('Seña actualizada correctamente');
      } else {
        await reservasService.create(reservaData);
        alert('Seña registrada correctamente');
      }
      
      handleCerrarFormulario();
      loadSenas();
    } catch (err) {
      console.error('Error al crear reserva:', err);
      alert('Error al crear reserva: ' + (err.message || 'Error desconocido'));
    } finally {
      setCreandoSena(false);
    }
  };

  const handleMarcarEntregado = async (sena) => {
    if (!window.confirm(`¿Marcar la seña #${sena.id} como entregada?`)) return;
    try {
      await reservasService.update(sena.id, {
        estado: 'Finalizada',
        fecha_entrega: new Date().toISOString(),
      });
      alert('Seña marcada como entregada');
      loadSenas();
    } catch (err) {
      alert('Error al actualizar: ' + (err.message || 'Error desconocido'));
    }
  };

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroCliente('');
    setFiltroEstado('');
    setFechaDesde('');
    setFechaHasta('');
    setMontoMin('');
    setMontoMax('');
    setOrdenarPor('Fecha');
    setDireccionOrden('descendente');
  };

  // Filtrar y ordenar reservas
  const senasFiltradas = useMemo(() => {
    const normalizar = (valor = '') => valor?.toString().toLowerCase();
    const normalizarEstado = (valor = '') => normalizar(valor);
    const obtenerMontoArs = (reserva) => {
      if (reserva.moneda?.toUpperCase() === 'ARS') return Number(reserva.monto);
      if (reserva.monto_ars !== undefined && reserva.monto_ars !== null) return Number(reserva.monto_ars);
      return NaN;
    };
    const obtenerMontoUsd = (reserva) => {
      if (reserva.moneda?.toUpperCase() === 'USD') return Number(reserva.monto);
      if (reserva.monto_usd !== undefined && reserva.monto_usd !== null) return Number(reserva.monto_usd);
      return NaN;
    };
    const desdeDate = fechaDesde ? new Date(`${fechaDesde}T00:00:00`) : null;
    const hastaDate = fechaHasta ? new Date(`${fechaHasta}T23:59:59.999`) : null;

    const filtradas = senas.filter((reserva) => {
      const nombreCompleto = `${reserva.cliente?.nombre || ''} ${reserva.cliente?.apellido || ''}`.trim();
      const datosCliente = [
        nombreCompleto,
        reserva.cliente?.dni,
        reserva.cliente?.telefono,
        reserva.cliente?.email
      ];
      const fechaReserva = reserva.fecha ? new Date(reserva.fecha) : null;

      if (filtroBusqueda) {
        const busqueda = normalizar(filtroBusqueda);
        const camposBusqueda = [
          nombreCompleto,
          reserva.tipo,
          reserva.estado,
          reserva.moneda,
          reserva.monto,
          reserva.cliente?.dni,
          reserva.cliente?.telefono
        ];
        const coincideBusqueda = camposBusqueda.some((campo) => normalizar(campo || '').includes(busqueda));
        if (!coincideBusqueda) return false;
      }

      if (filtroCliente) {
        const terminoCliente = normalizar(filtroCliente);
        const coincideCliente = datosCliente.some((dato) => normalizar(dato || '').includes(terminoCliente));
        if (!coincideCliente) return false;
      }

      if (filtroEstado) {
        const estadoFiltro = normalizarEstado(filtroEstado);
        const estadoReserva = normalizarEstado(reserva.estado || '');
        if (estadoReserva !== estadoFiltro) return false;
      }

      if (desdeDate && (!fechaReserva || fechaReserva < desdeDate)) return false;
      if (hastaDate && (!fechaReserva || fechaReserva > hastaDate)) return false;

      const montoArs = obtenerMontoArs(reserva);
      if (montoMin !== '' && !Number.isNaN(parseFloat(montoMin))) {
        if (Number.isNaN(montoArs) || montoArs < parseFloat(montoMin)) return false;
      }
      if (montoMax !== '' && !Number.isNaN(parseFloat(montoMax))) {
        if (Number.isNaN(montoArs) || montoArs > parseFloat(montoMax)) return false;
      }

      return true;
    });

    const ordenActual = ordenarPor || 'Fecha';
    const filtradasOrdenadas = [...filtradas].sort((a, b) => {
      let resultado = 0;

      switch (ordenActual) {
        case 'Cliente': {
          const nombreA = normalizar(`${a.cliente?.apellido || ''} ${a.cliente?.nombre || ''}`);
          const nombreB = normalizar(`${b.cliente?.apellido || ''} ${b.cliente?.nombre || ''}`);
          resultado = nombreA.localeCompare(nombreB);
          break;
        }
        case 'Monto ARS': {
          const montoA = obtenerMontoArs(a);
          const montoB = obtenerMontoArs(b);
          resultado = (Number.isNaN(montoA) ? 0 : montoA) - (Number.isNaN(montoB) ? 0 : montoB);
          break;
        }
        case 'Monto USD': {
          const montoUsdA = obtenerMontoUsd(a);
          const montoUsdB = obtenerMontoUsd(b);
          resultado = (Number.isNaN(montoUsdA) ? 0 : montoUsdA) - (Number.isNaN(montoUsdB) ? 0 : montoUsdB);
          break;
        }
        case 'Estado': {
          resultado = normalizarEstado(a.estado || '').localeCompare(normalizarEstado(b.estado || ''));
          break;
        }
        case 'Fecha':
        default: {
          resultado = (new Date(a.fecha || 0)).getTime() - (new Date(b.fecha || 0)).getTime();
          break;
        }
      }

      return direccionOrden === 'ascendente' ? resultado : -resultado;
    });

    return filtradasOrdenadas;
  }, [senas, filtroBusqueda, filtroCliente, filtroEstado, fechaDesde, fechaHasta, montoMin, montoMax, ordenarPor, direccionOrden]);

  const fmtFecha = (d) => d ? new Date(d).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
  const fmtFechaHora = (d) => d ? new Date(d).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  return (
    <div className="senas-page">
      <header className="senas-header">
        <div>
          <h1 className="senas-title">Señas</h1>
          <p className="senas-subtitle">Reservas de iPhone</p>
        </div>
        <div className="senas-header-actions">
          <button type="button" onClick={loadSenas} className="senas-btn senas-btn-ghost" disabled={loading} aria-label="Actualizar">
            <FiRefreshCw className={loading ? 'spinning' : ''} size={18} />
          </button>
          <button type="button" onClick={handleAbrirFormulario} className="senas-btn senas-btn-primary">
            <FiPlus size={18} />
            Nueva seña
          </button>
        </div>
      </header>

      <div className="senas-toolbar">
        <div className="senas-search-wrap">
          <FiSearch size={18} className="senas-search-icon" />
          <input
            type="text"
            placeholder="Buscar por cliente, DNI, teléfono, monto..."
            value={filtroBusqueda}
            onChange={(e) => setFiltroBusqueda(e.target.value)}
            className="senas-search-input"
          />
        </div>
        <button
          type="button"
          onClick={() => setFiltrosExpandidos(!filtrosExpandidos)}
          className={`senas-btn senas-btn-ghost senas-filters-toggle ${filtrosExpandidos ? 'active' : ''}`}
        >
          <FiFilter size={16} />
          Filtros
          {filtrosExpandidos ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
        </button>
      </div>

      {filtrosExpandidos && (
        <div className="senas-filters-panel">
          <div className="senas-filters-grid">
            <div className="senas-field">
              <label>Cliente</label>
              <input
                type="text"
                placeholder="Buscar cliente"
                value={filtroCliente}
                onChange={(e) => setFiltroCliente(e.target.value)}
                className="senas-input"
              />
            </div>
            <div className="senas-field">
              <label>Estado</label>
              <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="senas-input">
                <option value="">Todos</option>
                <option value="Pendiente">Pendiente</option>
                <option value="Falta entregar">Falta entregar</option>
                <option value="Finalizada">Finalizada</option>
                <option value="Cancelada">Cancelada</option>
              </select>
            </div>
            <div className="senas-field">
              <label>Desde</label>
              <input type="date" value={fechaDesde} onChange={(e) => setFechaDesde(e.target.value)} className="senas-input" />
            </div>
            <div className="senas-field">
              <label>Hasta</label>
              <input type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} className="senas-input" />
            </div>
            <div className="senas-field">
              <label>Monto mín. $</label>
              <input type="number" min="0" placeholder="0" value={montoMin} onChange={(e) => setMontoMin(e.target.value)} className="senas-input" />
            </div>
            <div className="senas-field">
              <label>Monto máx. $</label>
              <input type="number" min="0" placeholder="—" value={montoMax} onChange={(e) => setMontoMax(e.target.value)} className="senas-input" />
            </div>
            <div className="senas-field">
              <label>Ordenar</label>
              <select value={ordenarPor} onChange={(e) => setOrdenarPor(e.target.value)} className="senas-input">
                <option value="Fecha">Fecha</option>
                <option value="Cliente">Cliente</option>
                <option value="Monto ARS">Monto ARS</option>
                <option value="Monto USD">Monto USD</option>
                <option value="Estado">Estado</option>
              </select>
            </div>
            <div className="senas-field">
              <label>Dirección</label>
              <select value={direccionOrden} onChange={(e) => setDireccionOrden(e.target.value)} className="senas-input">
                <option value="descendente">Descendente</option>
                <option value="ascendente">Ascendente</option>
              </select>
            </div>
          </div>
          <button type="button" onClick={limpiarFiltros} className="senas-btn senas-btn-ghost senas-clear-filters">
            Limpiar filtros
          </button>
        </div>
      )}

      {error && (
        <div className="senas-alert senas-alert-error">{error}</div>
      )}

      {loading ? (
        <div className="senas-loading">Cargando señas...</div>
      ) : senasFiltradas.length === 0 ? (
        <div className="senas-empty">
          <FiDollarSign size={40} strokeWidth={1.2} />
          <p>No hay señas</p>
          <span>{filtroBusqueda || filtroEstado || fechaDesde || fechaHasta ? 'No hay resultados con los filtros aplicados.' : 'Registrá la primera seña.'}</span>
        </div>
      ) : (
        <div className="senas-table-wrap">
          <table className="senas-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Fecha señado</th>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Equipo</th>
                <th>Monto</th>
                <th>Caja</th>
                <th>Estado</th>
                <th>Entrega</th>
                <th className="senas-th-actions">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {senasFiltradas.map((sena) => {
                const equipoStr = sena.modelo_equipo
                  ? [sena.modelo_equipo, sena.color_equipo, sena.almacenamiento_equipo].filter(Boolean).join(' · ')
                  : '—';
                const clienteStr = `${sena.cliente?.nombre || ''} ${sena.cliente?.apellido || ''}`.trim() || '—';
                return (
                  <tr key={sena.id}>
                    <td className="senas-cell-id">{sena.id}</td>
                    <td className="senas-cell-date">{fmtFechaHora(sena.fecha_senado || sena.fecha)}</td>
                    <td>
                      <span className="senas-cell-cliente">{clienteStr}</span>
                      {sena.cliente?.dni && <span className="senas-cell-dni">DNI {sena.cliente.dni}</span>}
                    </td>
                    <td className="senas-cell-muted">{sena.cliente?.telefono || '—'}</td>
                    <td className="senas-cell-equipo">{equipoStr}</td>
                    <td>
                      <span className="senas-cell-monto">
                        {sena.moneda === 'USD' ? 'US$' : '$'}{sena.monto != null ? Number(sena.monto).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                      </span>
                    </td>
                    <td className="senas-cell-muted">{sena.caja_nombre || '—'}</td>
                    <td>
                      <span className={`senas-badge senas-badge-${(sena.estado || '').toLowerCase().replace(/\s/g, '-')}`}>
                        {sena.estado || '—'}
                      </span>
                    </td>
                    <td className="senas-cell-muted">{fmtFecha(sena.fecha_entrega)}</td>
                    <td className="senas-cell-actions">
                      {sena.estado !== 'Finalizada' && sena.estado !== 'Cancelada' && (
                        <>
                          <button type="button" onClick={() => handleMarcarEntregado(sena)} className="senas-btn-icon" title="Marcar entregado"><FiCheck size={16} /></button>
                          <button type="button" onClick={() => handleCancelarSena(sena)} className="senas-btn-icon senas-btn-icon-warn" title="Cancelar seña"><FiXCircle size={16} /></button>
                        </>
                      )}
                      <button type="button" onClick={() => handleEditarSena(sena)} className="senas-btn-icon" title="Editar"><FiEdit size={16} /></button>
                      <button type="button" onClick={() => handleEliminarSena(sena)} className="senas-btn-icon senas-btn-icon-danger" title="Eliminar"><FiTrash2 size={16} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Nueva / Editar seña */}
      {mostrarFormulario && (
        <div className="sm-overlay" onClick={handleCerrarFormulario}>
          <div className="sm-modal sm-modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="sm-header">
              <h2>{editandoSena ? 'Editar seña' : 'Nueva seña'}</h2>
              <button type="button" onClick={handleCerrarFormulario} className="sm-close"><FiX size={18} /></button>
            </div>
            <form onSubmit={handleCrearSena} className="sm-body">
              <div className="sm-field">
                <label>Cliente *</label>
                <div className="sm-row-inline">
                  <select value={formData.id_cliente} onChange={(e) => setFormData({ ...formData, id_cliente: e.target.value })} className="sm-input" required>
                    <option value="">Seleccionar cliente</option>
                    {clientes.map((c) => (
                      <option key={c.id_cliente || c.id} value={c.id_cliente || c.id}>
                        {c.nombre} {c.apellido || ''}{c.dni ? ` — ${c.dni}` : ''}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={() => { setNuevoCliente({ nombre: '', apellido: '', telefono: '', dni: '', email: '' }); setErrorCliente(null); setMostrarNuevoCliente(true); }} className="sm-btn sm-btn-ghost sm-btn-compact"><FiUserPlus size={15} /> Nuevo</button>
                </div>
              </div>

              <div className="sm-divider"><FiSmartphone size={14} /><span>Equipo señado</span></div>
              <div className="sm-field">
                <label>Modelo</label>
                <select value={formData.modelo_equipo} onChange={(e) => handleModeloEquipoChange(e.target.value)} className="sm-input">
                  <option value="">Seleccionar modelo</option>
                  {modelos.map((m) => <option key={m.modelo} value={m.modelo}>{m.modelo}</option>)}
                </select>
              </div>
              <div className="sm-grid-2">
                <div className="sm-field">
                  <label>Color</label>
                  <select value={formData.color_equipo} onChange={(e) => setFormData({ ...formData, color_equipo: e.target.value })} className="sm-input" disabled={!formData.modelo_equipo || loadingOpciones}>
                    <option value="">{loadingOpciones ? 'Cargando...' : 'Color'}</option>
                    {coloresDisponibles.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="sm-field">
                  <label>Almacenamiento</label>
                  <select value={formData.almacenamiento_equipo} onChange={(e) => setFormData({ ...formData, almacenamiento_equipo: e.target.value })} className="sm-input" disabled={!formData.modelo_equipo || loadingOpciones}>
                    <option value="">{loadingOpciones ? 'Cargando...' : 'Almacenamiento'}</option>
                    {almacenamientosDisponibles.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                </div>
              </div>

              <div className="sm-divider"><span>Pago y estado</span></div>
              <div className="sm-grid-2">
                <div className="sm-field">
                  <label>Monto *</label>
                  <input type="number" min="0" step="0.01" value={formData.monto} onChange={(e) => setFormData({ ...formData, monto: e.target.value })} className="sm-input" placeholder="0.00" required />
                </div>
                <div className="sm-field">
                  <label>Moneda *</label>
                  <select value={formData.moneda} onChange={(e) => setFormData({ ...formData, moneda: e.target.value })} className="sm-input" required>
                    <option value="ARS">ARS</option>
                    <option value="USD">USD</option>
                  </select>
                </div>
              </div>
              <div className="sm-field">
                <label>Caja</label>
                <select value={formData.id_caja} onChange={(e) => setFormData({ ...formData, id_caja: e.target.value })} className="sm-input">
                  <option value="">Sin asignar</option>
                  {cajasDisponibles.map((caja) => <option key={caja.id_caja} value={caja.id_caja}>{caja.nombre} ({caja.moneda})</option>)}
                </select>
              </div>
              <div className="sm-grid-2">
                <div className="sm-field">
                  <label>Estado *</label>
                  <select value={formData.estado} onChange={(e) => setFormData({ ...formData, estado: e.target.value })} className="sm-input" required>
                    <option value="Pendiente">Pendiente</option>
                    <option value="Falta entregar">Falta entregar</option>
                    <option value="Finalizada">Finalizada</option>
                    <option value="Cancelada">Cancelada</option>
                  </select>
                </div>
                <div className="sm-field">
                  <label>Fecha señado</label>
                  <input type="date" value={formData.fecha_senado} onChange={(e) => setFormData({ ...formData, fecha_senado: e.target.value })} className="sm-input" />
                </div>
              </div>

              <div className="sm-footer">
                <button type="button" onClick={handleCerrarFormulario} className="sm-btn sm-btn-ghost" disabled={creandoSena}>Cancelar</button>
                <button type="submit" className="sm-btn sm-btn-primary" disabled={creandoSena}>
                  {creandoSena ? (senaEditando ? 'Guardando...' : 'Registrando...') : (senaEditando ? 'Guardar cambios' : 'Registrar seña')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Eliminar */}
      {mostrarEliminar && senaEliminar && (
        <div className="sm-overlay" onClick={() => setMostrarEliminar(false)}>
          <div className="sm-modal sm-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="sm-header sm-header-danger">
              <h2>Eliminar seña</h2>
              <button type="button" onClick={() => setMostrarEliminar(false)} className="sm-close"><FiX size={18} /></button>
            </div>
            <div className="sm-body">
              <p className="sm-text">Se eliminará la seña <strong>#{senaEliminar.id}</strong> de forma permanente.</p>
              <div className="sm-detail-card">
                <div className="sm-detail-row"><span>Cliente</span><strong>{senaEliminar.cliente?.nombre || ''} {senaEliminar.cliente?.apellido || ''}</strong></div>
                <div className="sm-detail-row"><span>Monto</span><strong>{senaEliminar.moneda || 'ARS'} ${senaEliminar.monto?.toFixed(2) || '0.00'}</strong></div>
              </div>
              <div className="sm-footer">
                <button type="button" onClick={() => setMostrarEliminar(false)} className="sm-btn sm-btn-ghost" disabled={eliminandoSena}>Cancelar</button>
                <button type="button" onClick={confirmarEliminar} className="sm-btn sm-btn-danger" disabled={eliminandoSena}>{eliminandoSena ? 'Eliminando...' : 'Eliminar'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cancelar seña */}
      {mostrarCancelar && senaCancelar && (
        <div className="sm-overlay" onClick={() => { setMostrarCancelar(false); setSenaCancelar(null); }}>
          <div className="sm-modal sm-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="sm-header sm-header-warn">
              <h2>Cancelar seña #{senaCancelar.id}</h2>
              <button type="button" onClick={() => { setMostrarCancelar(false); setSenaCancelar(null); }} className="sm-close"><FiX size={18} /></button>
            </div>
            <div className="sm-body">
              <div className="sm-detail-card">
                <div className="sm-detail-row"><span>Cliente</span><strong>{senaCancelar.cliente?.nombre || ''} {senaCancelar.cliente?.apellido || ''}</strong></div>
                <div className="sm-detail-row"><span>Monto</span><strong>{senaCancelar.moneda || 'ARS'} ${senaCancelar.monto?.toFixed(2) || '0.00'}</strong></div>
                {senaCancelar.caja_nombre && <div className="sm-detail-row"><span>Caja</span><strong>{senaCancelar.caja_nombre}</strong></div>}
              </div>
              <p className="sm-text sm-text-bold">¿Se devuelve el dinero al cliente?</p>
              {!senaCancelar.id_caja && (
                <p className="sm-hint sm-hint-warn">Sin caja asignada. Editá la seña primero para registrar la devolución.</p>
              )}
              <div className="sm-footer sm-footer-3">
                <button type="button" onClick={() => { setMostrarCancelar(false); setSenaCancelar(null); }} className="sm-btn sm-btn-ghost" disabled={cancelando}>Volver</button>
                <button type="button" onClick={() => confirmarCancelar(false)} className="sm-btn sm-btn-warn" disabled={cancelando}>{cancelando ? 'Procesando...' : 'No devolver'}</button>
                <button type="button" onClick={() => confirmarCancelar(true)} className="sm-btn sm-btn-danger" disabled={cancelando || !senaCancelar.id_caja} title={!senaCancelar.id_caja ? 'Asigná una caja primero' : ''}>{cancelando ? 'Procesando...' : 'Sí, devolver'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Nuevo cliente */}
      {mostrarNuevoCliente && (
        <div className="sm-overlay" onClick={() => setMostrarNuevoCliente(false)}>
          <div className="sm-modal sm-modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="sm-header">
              <h2>Nuevo cliente</h2>
              <button type="button" onClick={() => setMostrarNuevoCliente(false)} className="sm-close"><FiX size={18} /></button>
            </div>
            <form onSubmit={handleCrearNuevoCliente} className="sm-body">
              {errorCliente && <div className="sm-alert-error">{errorCliente}</div>}
              <div className="sm-grid-2">
                <div className="sm-field">
                  <label>Nombre *</label>
                  <input type="text" className="sm-input" value={nuevoCliente.nombre} onChange={(e) => setNuevoCliente({ ...nuevoCliente, nombre: e.target.value })} required />
                </div>
                <div className="sm-field">
                  <label>Apellido *</label>
                  <input type="text" className="sm-input" value={nuevoCliente.apellido} onChange={(e) => setNuevoCliente({ ...nuevoCliente, apellido: e.target.value })} required />
                </div>
              </div>
              <div className="sm-grid-2">
                <div className="sm-field">
                  <label>Teléfono *</label>
                  <input type="text" className="sm-input" value={nuevoCliente.telefono} onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })} required />
                </div>
                <div className="sm-field">
                  <label>DNI</label>
                  <input type="text" className="sm-input" value={nuevoCliente.dni} onChange={(e) => setNuevoCliente({ ...nuevoCliente, dni: e.target.value })} placeholder="Opcional" />
                </div>
              </div>
              <div className="sm-field">
                <label>Email</label>
                <input type="email" className="sm-input" value={nuevoCliente.email} onChange={(e) => setNuevoCliente({ ...nuevoCliente, email: e.target.value })} placeholder="Opcional" />
              </div>
              <div className="sm-footer">
                <button type="button" onClick={() => setMostrarNuevoCliente(false)} className="sm-btn sm-btn-ghost" disabled={creandoCliente}>Cancelar</button>
                <button type="submit" className="sm-btn sm-btn-primary" disabled={creandoCliente}>{creandoCliente ? 'Guardando...' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

