import { useEffect, useMemo, useState } from 'react';
import { FiUserPlus, FiX } from 'react-icons/fi';
import clientesService from '../../services/clientesService';
import iphonesService from '../../services/iphonesService';
import '../Iphones/IphonesForm.css';

export default function ServicioTecnicoCreate({ onClose, onSubmit, loading }) {
  const getCurrentDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [formData, setFormData] = useState({
    modo_ingreso: 'servicio',
    id_equipo: '',
    id_cliente: '',
    cliente_nombre: '',
    cliente_apellido: '',
    cliente_telefono: '',
    cliente_dni: '',
    modelo: '',
    color: '',
    almacenamiento: '',
    bateria: '',
    estado: 'pendiente',
    imei: '',
    detalles: '',
    observacion_inicial: '',
    diagnostico: '',
    detalle_reparacion: '',
    tipo_servicio: 'externo',
    origen_ingreso: 'externo',
    costo_trabajo: '',
    precio_cobro: '',
    fecha_ingreso: getCurrentDate(),
    fecha_trabajo: ''
  });

  const [equipos, setEquipos] = useState([]);
  const [clienteQuery, setClienteQuery] = useState('');
  const [clienteResultados, setClienteResultados] = useState([]);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const [showClienteModal, setShowClienteModal] = useState(false);
  const [creandoCliente, setCreandoCliente] = useState(false);
  const [clienteError, setClienteError] = useState(null);
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '',
    apellido: '',
    telefono: '',
    dni: '',
    email: ''
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    loadEquipos();
  }, []);

  useEffect(() => {
    const value = clienteQuery.trim();
    if (!value || !['servicio', 'garantia'].includes(formData.modo_ingreso)) {
      setClienteResultados([]);
      return;
    }

    let cancelled = false;
    setBuscandoCliente(true);
    const handler = setTimeout(async () => {
      try {
        const data = await clientesService.search(value);
        if (!cancelled) setClienteResultados(Array.isArray(data) ? data.slice(0, 8) : []);
      } catch (err) {
        if (!cancelled) {
          console.error('Error al buscar clientes:', err);
        }
      } finally {
        if (!cancelled) setBuscandoCliente(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(handler);
    };
  }, [clienteQuery, formData.modo_ingreso]);

  const loadEquipos = async () => {
    try {
      setApiError(null);
      const data = await iphonesService.getAll();
      const candidatos = (Array.isArray(data) ? data : []).filter(e =>
        ['Disponible', 'Vendido', 'Vendido (cargar venta)'].includes(e.estado)
      );
      setEquipos(candidatos);
    } catch (err) {
      console.error('Error al cargar equipos:', err);
      setApiError(err.message || 'Error al cargar equipos en stock');
    }
  };

  const formatIMEI = (value) => {
    const numbers = value.replace(/\D/g, '');
    const limited = numbers.slice(0, 15);
    if (limited.length <= 2) return limited;
    if (limited.length <= 8) return `${limited.slice(0, 2)} ${limited.slice(2)}`;
    if (limited.length <= 14) return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
  };

  const normalizeEstado = (value = '') =>
    String(value)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const selectedEquipo = useMemo(
    () => equipos.find(e => String(e.id_equipo) === String(formData.id_equipo)) ?? null,
    [equipos, formData.id_equipo]
  );

  const estadoEquipoSeleccionado = normalizeEstado(selectedEquipo?.estado || '');
  const garantiaRequiereClienteManual =
    formData.modo_ingreso === 'garantia' &&
    Boolean(selectedEquipo) &&
    estadoEquipoSeleccionado === 'disponible';
  const requiereCliente = formData.modo_ingreso === 'servicio' || garantiaRequiereClienteManual;

  const validate = () => {
    const newErrors = {};
    const desdeStock = formData.modo_ingreso === 'garantia' || formData.modo_ingreso === 'propio';

    if (desdeStock) {
      if (!formData.id_equipo) newErrors.id_equipo = 'Debes seleccionar un equipo del stock';
    } else {
      if (!formData.modelo || formData.modelo.trim() === '') newErrors.modelo = 'El modelo es requerido';
      if (!formData.almacenamiento || formData.almacenamiento.trim() === '') {
        newErrors.almacenamiento = 'El almacenamiento es requerido';
      }
      if (!formData.color || formData.color.trim() === '') newErrors.color = 'El color es requerido';
      if (!formData.id_cliente && !formData.cliente_nombre.trim()) {
        newErrors.id_cliente = 'Selecciona un cliente o cargá uno nuevo';
      }
    }
    if (requiereCliente && !formData.id_cliente) {
      if (formData.modo_ingreso === 'garantia') {
        newErrors.id_cliente = 'Para garantía con equipo disponible, selecciona o crea cliente';
      } else {
        newErrors.id_cliente = 'Selecciona un cliente o crea uno nuevo';
      }
    }

    const imeiNumbers = formData.imei ? formData.imei.replace(/\s/g, '') : '';
    if (!desdeStock && (!formData.imei || imeiNumbers.trim() === '')) {
      newErrors.imei = 'El IMEI es requerido';
    } else if (!desdeStock && imeiNumbers.length !== 15) {
      newErrors.imei = 'El IMEI debe tener 15 dígitos';
    }

    if (!formData.fecha_ingreso || formData.fecha_ingreso.trim() === '') {
      newErrors.fecha_ingreso = 'La fecha de ingreso es requerida';
    }

    const costoValue = formData.costo_trabajo?.toString().trim() ?? '';
    const costoNumber = costoValue === '' ? null : Number(costoValue);
    if (costoValue !== '' && (Number.isNaN(costoNumber) || costoNumber < 0)) {
      newErrors.costo_trabajo = 'Indicá un costo válido';
    }
    if (formData.modo_ingreso === 'propio' && costoValue !== '') {
      newErrors.costo_trabajo = 'Para PROPIO no se debe registrar costo de arreglo';
    }

    const precioCobroValue = formData.precio_cobro?.toString().trim() ?? '';
    const precioCobroNumber = precioCobroValue === '' ? null : Number(precioCobroValue);
    if (precioCobroValue !== '' && (Number.isNaN(precioCobroNumber) || precioCobroNumber < 0)) {
      newErrors.precio_cobro = 'Indicá un precio válido';
    }
    if (
      formData.modo_ingreso === 'servicio' &&
      (precioCobroValue === '' || precioCobroNumber === null)
    ) {
      newErrors.precio_cobro = 'Para externo debés indicar precio a cobrar';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    const costoValue = formData.costo_trabajo?.toString().trim() ?? '';
    const costoNumber = costoValue === '' ? null : Number(costoValue);
    const precioCobroValue = formData.precio_cobro?.toString().trim() ?? '';
    const precioCobroNumber = precioCobroValue === '' ? null : Number(precioCobroValue);

    const desdeStock = formData.modo_ingreso === 'garantia' || formData.modo_ingreso === 'propio';

    const servicioData = {
      from_stock: desdeStock,
      cliente_nuevo: null,
      id_cliente: formData.id_cliente ? Number(formData.id_cliente) : null,
      id_equipo: formData.id_equipo ? Number(formData.id_equipo) : null,
      modelo: formData.modelo.trim(),
      color: formData.color.trim() || null,
      almacenamiento: formData.almacenamiento.trim() || null,
      bateria: formData.bateria.trim() || null,
      estado: formData.estado,
      imei: formData.imei ? formData.imei.replace(/\s/g, '').trim() || null : null,
      detalles: formData.detalles.trim() || null,
      observacion_inicial: formData.observacion_inicial.trim() || null,
      diagnostico: formData.diagnostico.trim() || null,
      detalle_reparacion: formData.detalle_reparacion.trim() || null,
      tipo_servicio:
        formData.modo_ingreso === 'garantia'
          ? 'garantia'
          : formData.modo_ingreso === 'propio'
          ? 'stock propio'
          : 'externo',
      origen_ingreso:
        formData.modo_ingreso === 'garantia'
          ? 'garantia'
          : formData.modo_ingreso === 'propio'
          ? 'stock'
          : 'externo',
      costo_trabajo: formData.modo_ingreso === 'propio' ? null : costoNumber,
      precio_cobro: formData.modo_ingreso === 'propio' ? null : precioCobroNumber,
      fecha_ingreso: formData.fecha_ingreso || null,
      fecha_trabajo: formData.fecha_trabajo || null
    };

    await onSubmit(servicioData);
  };

  const handleChange = (field, value) => {
    if (field === 'imei') {
      const formatted = formatIMEI(value);
      setFormData(prev => ({ ...prev, [field]: formatted }));
      if (errors[field]) {
        setErrors(prev => ({ ...prev, [field]: null }));
      }
      return;
    }

    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const equiposFiltrados = useMemo(() => {
    const q = `${formData.modelo} ${formData.imei}`.trim().toLowerCase();
    const byModo = equipos.filter(e => {
      const estado = normalizeEstado(e.estado);
      if (formData.modo_ingreso === 'propio') {
        return estado === 'disponible';
      }
      if (formData.modo_ingreso === 'garantia') {
        return ['disponible', 'vendido', 'vendido (cargar venta)'].includes(estado);
      }
      return true;
    });

    if (!q) return byModo.slice(0, 8);
    return byModo
      .filter(e =>
        `${e.modelo} ${e.color} ${e.almacenamiento} ${e.imei} ${e.estado}`.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [equipos, formData.imei, formData.modelo, formData.modo_ingreso]);

  const seleccionarEquipo = equipo => {
    setFormData(prev => ({
      ...prev,
      id_equipo: String(equipo.id_equipo),
      modelo: equipo.modelo || '',
      color: equipo.color || '',
      almacenamiento: equipo.almacenamiento || '',
      bateria: equipo.bateria ? String(equipo.bateria) : '',
      imei: formatIMEI(equipo.imei || '')
    }));
    setErrors(prev => ({ ...prev, id_equipo: null }));
  };

  const seleccionarCliente = cliente => {
    setFormData(prev => ({
      ...prev,
      id_cliente: String(cliente.id_cliente)
    }));
    setClienteQuery(`${cliente.nombre || ''} ${cliente.apellido || ''}`.trim());
    setClienteResultados([]);
  };

  const handleCrearCliente = async event => {
    event.preventDefault();
    const nombre = nuevoCliente.nombre.trim();
    const apellido = nuevoCliente.apellido.trim();
    const telefono = nuevoCliente.telefono.trim();
    const dni = nuevoCliente.dni.trim();
    const email = nuevoCliente.email.trim();

    if (!nombre || !apellido || !telefono || !dni) {
      setClienteError('Nombre, apellido, teléfono y DNI son obligatorios');
      return;
    }

    try {
      setCreandoCliente(true);
      setClienteError(null);
      const creado = await clientesService.create({
        nombre,
        apellido,
        telefono,
        dni,
        email: email || null
      });
      setFormData(prev => ({ ...prev, id_cliente: String(creado.id_cliente) }));
      setClienteQuery(`${creado.nombre || nombre} ${creado.apellido || apellido}`.trim());
      setShowClienteModal(false);
      setNuevoCliente({ nombre: '', apellido: '', telefono: '', dni: '', email: '' });
      setErrors(prev => ({ ...prev, id_cliente: null }));
    } catch (error) {
      setClienteError(error?.message || 'No se pudo crear el cliente');
    } finally {
      setCreandoCliente(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Agregar equipo a Servicio Técnico</h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="iphone-form">
          {apiError && (
            <div className="error-message" style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#fee2e2', color: '#dc2626', borderRadius: '0.375rem', fontSize: '0.875rem' }}>
              ⚠️ {apiError}
            </div>
          )}

          <div className="form-group">
            <label>Tipo de ingreso <span className="required">*</span></label>
            <div className="st-mode-slider" role="tablist" aria-label="Tipo de servicio técnico">
              {[
                { value: 'garantia', label: 'Garantía' },
                { value: 'servicio', label: 'Servicio técnico' },
                { value: 'propio', label: 'Propio' }
              ].map(option => (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={formData.modo_ingreso === option.value}
                  className={`st-mode-option ${formData.modo_ingreso === option.value ? 'active' : ''}`}
                  onClick={() => handleChange('modo_ingreso', option.value)}
                  disabled={loading}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {(formData.modo_ingreso === 'garantia' || formData.modo_ingreso === 'propio') && (
            <div className="form-group">
              <label htmlFor="buscar-equipo">
                Equipo en stock <span className="required">*</span>
              </label>
              <input
                id="buscar-equipo"
                type="text"
                value={`${formData.modelo} ${formData.imei}`.trim()}
                onChange={e => {
                  setFormData(prev => ({
                    ...prev,
                    id_equipo: '',
                    modelo: e.target.value,
                    imei: ''
                  }));
                }}
                className={`form-input ${errors.id_equipo ? 'input-error' : ''}`}
                placeholder="Buscar por modelo, color o IMEI..."
              />
              {errors.id_equipo && <span className="error-text">{errors.id_equipo}</span>}
              <div style={{ marginTop: '0.5rem', maxHeight: '140px', overflowY: 'auto' }}>
                {equiposFiltrados.map(equipo => (
                  <button
                    key={equipo.id_equipo}
                    type="button"
                    className="btn-clear-filters"
                    style={{ marginRight: '0.4rem', marginBottom: '0.4rem' }}
                    onClick={() => seleccionarEquipo(equipo)}
                  >
                    #{equipo.id_equipo} {equipo.modelo} {equipo.color} {equipo.almacenamiento} -{' '}
                    {formatIMEI(equipo.imei || '')}
                  </button>
                ))}
              </div>
              {formData.modo_ingreso === 'garantia' && selectedEquipo && !garantiaRequiereClienteManual && (
                <span className="error-text" style={{ color: '#64748b' }}>
                  Cliente: se asociará automáticamente según la última venta del equipo
                </span>
              )}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="modelo">
              Modelo <span className="required">*</span>
            </label>
            <input
              id="modelo"
              type="text"
              value={formData.modelo}
              onChange={(e) => handleChange('modelo', e.target.value)}
              className={`form-input ${errors.modelo ? 'input-error' : ''}`}
              placeholder="Ej: iPhone 14 Pro"
              disabled={loading}
            />
            {errors.modelo && <span className="error-text">{errors.modelo}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="almacenamiento">
                Almacenamiento <span className="required">*</span>
              </label>
              <input
                id="almacenamiento"
                type="text"
                value={formData.almacenamiento}
                onChange={(e) => handleChange('almacenamiento', e.target.value)}
                className={`form-input ${errors.almacenamiento ? 'input-error' : ''}`}
                placeholder="Ej: 128GB"
                disabled={loading}
              />
              {errors.almacenamiento && <span className="error-text">{errors.almacenamiento}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="color">
                Color <span className="required">*</span>
              </label>
              <input
                id="color"
                type="text"
                value={formData.color}
                onChange={(e) => handleChange('color', e.target.value)}
                className={`form-input ${errors.color ? 'input-error' : ''}`}
                placeholder="Ej: Negro"
                disabled={loading}
              />
              {errors.color && <span className="error-text">{errors.color}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="bateria">Batería</label>
              <input
                type="text"
                id="bateria"
                value={formData.bateria}
                onChange={(e) => handleChange('bateria', e.target.value)}
                className="form-input"
                placeholder="Ej: 95%"
              />
            </div>
            <div className="form-group">
              <label htmlFor="imei">
                IMEI <span className="required">*</span>
              </label>
              <input
                type="text"
                id="imei"
                value={formData.imei}
                onChange={(e) => handleChange('imei', e.target.value)}
                className={`form-input ${errors.imei ? 'input-error' : ''}`}
                placeholder="00 000000 000000 0"
              />
              {errors.imei && <span className="error-text">{errors.imei}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="estado">
                Estado <span className="required">*</span>
              </label>
              <select id="estado" value={formData.estado} onChange={(e) => handleChange('estado', e.target.value)} className={`form-input ${errors.estado ? 'input-error' : ''}`}>
                <option value="pendiente">Pendiente</option>
                <option value="falta repuesto">Falta repuesto</option>
                <option value="en reparación">En reparación</option>
                <option value="finalizada">Finalizada</option>
                <option value="sin solución">Sin solución</option>
                <option value="cancelada">Cancelada</option>
              </select>
              {errors.estado && <span className="error-text">{errors.estado}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="fecha_ingreso">
                Fecha de ingreso <span className="required">*</span>
              </label>
              <input
                type="date"
                id="fecha_ingreso"
                value={formData.fecha_ingreso}
                onChange={(e) => handleChange('fecha_ingreso', e.target.value)}
                className={`form-input ${errors.fecha_ingreso ? 'input-error' : ''}`}
              />
              {errors.fecha_ingreso && <span className="error-text">{errors.fecha_ingreso}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="fecha_trabajo">Fecha de trabajo</label>
              <input
                type="date"
                id="fecha_trabajo"
                value={formData.fecha_trabajo}
                onChange={(e) => handleChange('fecha_trabajo', e.target.value)}
                className="form-input"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="costo_trabajo">Costo del trabajo</label>
              <input
                type="number"
                id="costo_trabajo"
                value={formData.costo_trabajo}
                onChange={(e) => handleChange('costo_trabajo', e.target.value)}
                className={`form-input ${errors.costo_trabajo ? 'input-error' : ''}`}
                placeholder="0"
                min="0"
                step="0.01"
                disabled={formData.modo_ingreso === 'propio'}
              />
              {errors.costo_trabajo && <span className="error-text">{errors.costo_trabajo}</span>}
              {formData.modo_ingreso === 'propio' && (
                <span className="error-text" style={{ color: '#64748b' }}>
                  En PROPIO no se registra costo de arreglo
                </span>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="precio_cobro">Precio a cobrar</label>
              <input
                type="number"
                id="precio_cobro"
                value={formData.precio_cobro}
                onChange={(e) => handleChange('precio_cobro', e.target.value)}
                className={`form-input ${errors.precio_cobro ? 'input-error' : ''}`}
                placeholder="0"
                min="0"
                step="0.01"
                disabled={formData.modo_ingreso === 'propio'}
              />
              {errors.precio_cobro && <span className="error-text">{errors.precio_cobro}</span>}
            </div>
          </div>

          {requiereCliente && (
            <>
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="buscar-cliente" style={{ marginBottom: 0 }}>Cliente</label>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '0.45rem 0.75rem' }}
                    onClick={() => {
                      setClienteError(null);
                      setShowClienteModal(true);
                    }}
                  >
                    <FiUserPlus />
                    Nuevo cliente
                  </button>
                </div>
                <input
                  id="buscar-cliente"
                  type="text"
                  value={clienteQuery}
                  onChange={e => {
                    setClienteQuery(e.target.value);
                    if (formData.id_cliente) handleChange('id_cliente', '');
                  }}
                  className={`form-input ${errors.id_cliente ? 'input-error' : ''}`}
                  placeholder="Buscar por nombre, apellido o DNI"
                />
                {errors.id_cliente && <span className="error-text">{errors.id_cliente}</span>}
                {buscandoCliente && <div className="loading">Buscando clientes...</div>}
                <div style={{ marginTop: '0.5rem', maxHeight: '120px', overflowY: 'auto' }}>
                  {clienteResultados.map(cliente => (
                    <button
                      key={cliente.id_cliente}
                      type="button"
                      className="btn-clear-filters"
                      style={{ marginRight: '0.4rem', marginBottom: '0.4rem' }}
                      onClick={() => seleccionarCliente(cliente)}
                    >
                      #{cliente.id_cliente} {cliente.nombre} {cliente.apellido} - {cliente.dni}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="detalles">Observaciones generales</label>
            <input
              type="text"
              id="detalles"
              value={formData.detalles}
              onChange={(e) => handleChange('detalles', e.target.value)}
              className="form-input"
              placeholder="Notas adicionales"
            />
          </div>

          <div className="form-group">
            <label htmlFor="observacion_inicial">Observación inicial</label>
            <textarea
              id="observacion_inicial"
              value={formData.observacion_inicial}
              onChange={(e) => handleChange('observacion_inicial', e.target.value)}
              className="form-input"
              rows="2"
              placeholder="Comentario inicial para el técnico"
            />
          </div>

          <div className="form-group">
            <label htmlFor="diagnostico">Diagnóstico</label>
            <textarea
              id="diagnostico"
              value={formData.diagnostico}
              onChange={(e) => handleChange('diagnostico', e.target.value)}
              className="form-input"
              rows="3"
              placeholder="Detalle del diagnóstico realizado"
            />
          </div>

          <div className="form-group">
            <label htmlFor="detalle_reparacion">Detalle de reparación</label>
            <textarea
              id="detalle_reparacion"
              value={formData.detalle_reparacion}
              onChange={(e) => handleChange('detalle_reparacion', e.target.value)}
              className="form-input"
              rows="3"
              placeholder="Detalle de la reparación y repuestos"
            />
          </div>

          <div className="form-actions">
            <button type="button" onClick={onClose} className="btn-cancel" disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>

      {showClienteModal && (
        <div className="modal-overlay">
          <div className="modal-content small" onClick={event => event.stopPropagation()}>
            <div className="modal-header">
              <h2>Nuevo cliente</h2>
              <button
                type="button"
                className="btn-close"
                onClick={() => setShowClienteModal(false)}
                aria-label="Cerrar"
              >
                <FiX />
              </button>
            </div>
            <div className="modal-body">
              <form className="iphone-form" onSubmit={handleCrearCliente}>
                {clienteError && <div className="error-message">{clienteError}</div>}
                <div className="form-group">
                  <label>Nombre *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.nombre}
                    onChange={event => setNuevoCliente(prev => ({ ...prev, nombre: event.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>Apellido *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.apellido}
                    onChange={event => setNuevoCliente(prev => ({ ...prev, apellido: event.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>Teléfono *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.telefono}
                    onChange={event => setNuevoCliente(prev => ({ ...prev, telefono: event.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>DNI *</label>
                  <input
                    type="text"
                    className="form-input"
                    value={nuevoCliente.dni}
                    onChange={event => setNuevoCliente(prev => ({ ...prev, dni: event.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    className="form-input"
                    value={nuevoCliente.email}
                    onChange={event => setNuevoCliente(prev => ({ ...prev, email: event.target.value }))}
                  />
                </div>
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn-cancel"
                    onClick={() => setShowClienteModal(false)}
                    disabled={creandoCliente}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn-submit" disabled={creandoCliente}>
                    {creandoCliente ? 'Guardando...' : 'Guardar cliente'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
