import { useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import servicioTecnicoService from '../../services/servicioTecnicoService';
import modelosiPhoneService from '../../services/modelosiPhoneService';
import '../Iphones/IphonesForm.css';

export default function ServicioTecnicoEdit({ servicioId, onClose, onSubmit, loading: externalLoading }) {
  const [formData, setFormData] = useState({
    id_cliente: '',
    id_venta: '',
    id_garantia: '',
    modelo: '',
    color: '',
    almacenamiento: '',
    bateria: '',
    estado: 'pendiente',
    usado_sellado: 'Usado',
    imei: '',
    detalles: '',
    observacion_inicial: '',
    diagnostico: '',
    detalle_reparacion: '',
    tipo_servicio: 'externo',
    origen_ingreso: 'externo',
    costo_trabajo: '',
    precio_cobro: '',
    fecha_ingreso: '',
    fecha_trabajo: ''
  });

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [modelos, setModelos] = useState([]);
  const [almacenamientos, setAlmacenamientos] = useState([]);
  const [colores, setColores] = useState([]);
  const [modeloSeleccionado, setModeloSeleccionado] = useState('');
  const [loadingModelos, setLoadingModelos] = useState(true);
  const [loadingOpciones, setLoadingOpciones] = useState(false);
  const [apiError, setApiError] = useState(null);

  const normalizeString = (value) => {
    if (value === null || value === undefined) return '';
    return typeof value === 'string' ? value : String(value);
  };

  const formatIMEI = (value) => {
    const numbers = value.replace(/\D/g, '');
    const limited = numbers.slice(0, 15);
    if (limited.length <= 2) return limited;
    if (limited.length <= 8) return `${limited.slice(0, 2)} ${limited.slice(2)}`;
    if (limited.length <= 14) return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
    return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
  };

  useEffect(() => {
    loadModelos();
    loadServicio();
  }, [servicioId]);

  const loadModelos = async () => {
    try {
      setLoadingModelos(true);
      setApiError(null);
      const modelosArray = await modelosiPhoneService.getAll();
      setModelos(Array.isArray(modelosArray) ? modelosArray : []);
    } catch (err) {
      console.error('Error al cargar modelos:', err);
      setApiError(err.message || 'Error al cargar los modelos de iPhone');
    } finally {
      setLoadingModelos(false);
    }
  };

  const loadOpciones = async (nombreModelo) => {
    if (!nombreModelo || nombreModelo.trim() === '') {
      setAlmacenamientos([]);
      setColores([]);
      return;
    }

    try {
      setLoadingOpciones(true);
      setApiError(null);
      const opciones = await modelosiPhoneService.getOpcionesPorNombre(nombreModelo);
      setAlmacenamientos(Array.isArray(opciones?.almacenamiento) ? opciones.almacenamiento : []);
      setColores(Array.isArray(opciones?.colores) ? opciones.colores : []);
    } catch (err) {
      console.error('Error al cargar opciones:', err);
      setApiError(err.message || 'Error al cargar las opciones del modelo');
    } finally {
      setLoadingOpciones(false);
    }
  };

  const loadServicio = async () => {
    try {
      setLoading(true);
      const servicio = await servicioTecnicoService.getById(servicioId);
      const nombreModelo = servicio?.modelo || '';
      setModeloSeleccionado(nombreModelo);

      const imeiRaw = normalizeString(servicio?.imei);
      const imeiFormatted = imeiRaw ? formatIMEI(imeiRaw) : '';

      setFormData({
        modelo: normalizeString(nombreModelo),
        id_cliente: servicio?.id_cliente ? normalizeString(servicio?.id_cliente) : '',
        id_venta: servicio?.id_venta ? normalizeString(servicio?.id_venta) : '',
        id_garantia: servicio?.id_garantia ? normalizeString(servicio?.id_garantia) : '',
        color: normalizeString(servicio?.color),
        almacenamiento: normalizeString(servicio?.almacenamiento),
        bateria: normalizeString(servicio?.bateria),
        estado: servicio?.estado || 'pendiente',
        usado_sellado: servicio?.usado_sellado || 'Usado',
        imei: imeiFormatted,
        detalles: normalizeString(servicio?.detalles),
        observacion_inicial: normalizeString(servicio?.observacion_inicial),
        diagnostico: normalizeString(servicio?.diagnostico),
        detalle_reparacion: normalizeString(servicio?.detalle_reparacion),
        tipo_servicio: servicio?.tipo_servicio || 'externo',
        origen_ingreso: servicio?.origen_ingreso || 'externo',
        costo_trabajo: servicio?.costo_trabajo !== null && servicio?.costo_trabajo !== undefined
          ? normalizeString(servicio?.costo_trabajo)
          : '',
        precio_cobro: servicio?.precio_cobro !== null && servicio?.precio_cobro !== undefined
          ? normalizeString(servicio?.precio_cobro)
          : '',
        fecha_ingreso: servicio?.fecha_ingreso ? servicio.fecha_ingreso.substring(0, 10) : '',
        fecha_trabajo: servicio?.fecha_trabajo ? servicio.fecha_trabajo.substring(0, 10) : ''
      });

      if (nombreModelo) {
        await loadOpciones(nombreModelo);
      }
    } catch (err) {
      console.error('Error al cargar servicio técnico:', err);
      setApiError(err.message || 'Error al cargar el servicio técnico');
    } finally {
      setLoading(false);
    }
  };

  const handleModeloChange = async (e) => {
    const nombreModelo = e.target.value;
    setModeloSeleccionado(nombreModelo);
    handleChange('modelo', nombreModelo);
    setAlmacenamientos([]);
    setColores([]);
    handleChange('almacenamiento', '');
    handleChange('color', '');

    if (!nombreModelo) return;
    await loadOpciones(nombreModelo);
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.modelo || formData.modelo === '') {
      newErrors.modelo = 'El modelo es requerido';
    }

    if (!formData.almacenamiento || formData.almacenamiento.trim() === '') {
      newErrors.almacenamiento = 'El almacenamiento es requerido';
    }

    if (!formData.color || formData.color.trim() === '') {
      newErrors.color = 'El color es requerido';
    }

    if (
      ![
        'pendiente',
        'falta repuesto',
        'en reparación',
        'finalizada',
        'sin solución',
        'cancelada'
      ].includes(formData.estado)
    ) {
      newErrors.estado = 'Estado inválido';
    }

    if (!['externo', 'plan canje', 'garantia', 'stock propio'].includes(formData.tipo_servicio)) {
      newErrors.tipo_servicio = 'Tipo de servicio inválido';
    }

    if (!['Usado', 'Sellado'].includes(formData.usado_sellado)) {
      newErrors.usado_sellado = 'Condición inválida';
    }

    if (!formData.fecha_ingreso || formData.fecha_ingreso.trim() === '') {
      newErrors.fecha_ingreso = 'La fecha de ingreso es requerida';
    }

    const costoValue = formData.costo_trabajo?.toString().trim() ?? '';
    const costoNumber = costoValue === '' ? null : Number(costoValue);
    if (costoValue !== '' && (Number.isNaN(costoNumber) || costoNumber < 0)) {
      newErrors.costo_trabajo = 'Indicá un costo válido';
    }

    const precioCobroValue = formData.precio_cobro?.toString().trim() ?? '';
    const precioCobroNumber = precioCobroValue === '' ? null : Number(precioCobroValue);
    if (precioCobroValue !== '' && (Number.isNaN(precioCobroNumber) || precioCobroNumber < 0)) {
      newErrors.precio_cobro = 'Indicá un precio válido';
    }
    if (formData.origen_ingreso === 'externo' && (precioCobroValue === '' || precioCobroNumber === null)) {
      newErrors.precio_cobro = 'Para externo debés indicar precio a cobrar';
    }
    if (formData.origen_ingreso === 'garantia' && !formData.id_garantia && !formData.id_venta) {
      newErrors.id_garantia = 'Para garantía ingresá id_garantia o id_venta';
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

    const servicioData = {
      id_cliente: formData.id_cliente ? Number(formData.id_cliente) : null,
      id_venta: formData.id_venta ? Number(formData.id_venta) : null,
      id_garantia: formData.id_garantia ? Number(formData.id_garantia) : null,
      modelo: formData.modelo.trim(),
      color: formData.color.trim() || null,
      almacenamiento: formData.almacenamiento.trim() || null,
      bateria: formData.bateria.trim() || null,
      estado: formData.estado,
      usado_sellado: formData.usado_sellado,
      imei: formData.imei ? formData.imei.replace(/\s/g, '').trim() || null : null,
      detalles: formData.detalles.trim() || null,
      observacion_inicial: formData.observacion_inicial.trim() || null,
      diagnostico: formData.diagnostico.trim() || null,
      detalle_reparacion: formData.detalle_reparacion.trim() || null,
      tipo_servicio: formData.tipo_servicio,
      origen_ingreso: formData.origen_ingreso,
      costo_trabajo: costoNumber,
      precio_cobro: precioCobroNumber,
      fecha_ingreso: formData.fecha_ingreso || null,
      fecha_trabajo: formData.fecha_trabajo || null
    };

    await onSubmit(servicioId, servicioData);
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

  if (loading) {
    return (
      <div className="modal-overlay">
        <div className="modal-content">
          <div className="loading">Cargando servicio...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Editar Servicio Técnico</h2>
          <button onClick={onClose} className="btn-close" disabled={externalLoading}>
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
            <label htmlFor="modelo">
              Modelo <span className="required">*</span>
            </label>
            {loadingModelos ? (
              <div className="loading-container" style={{ padding: '0.5rem', textAlign: 'center' }}>
                <div className="loading">Cargando modelos...</div>
              </div>
            ) : (
              <select
                id="modelo"
                value={modeloSeleccionado}
                onChange={handleModeloChange}
                className={`form-input ${errors.modelo ? 'input-error' : ''}`}
                disabled={externalLoading || loadingModelos}
                required
              >
                <option value="">Seleccionar modelo</option>
                {modelos.map((m) => (
                  <option key={m.modelo} value={m.modelo}>
                    {m.modelo}
                  </option>
                ))}
              </select>
            )}
            {errors.modelo && <span className="error-text">{errors.modelo}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="almacenamiento">
                Almacenamiento <span className="required">*</span>
              </label>
              <select
                id="almacenamiento"
                value={formData.almacenamiento}
                onChange={(e) => handleChange('almacenamiento', e.target.value)}
                className={`form-input ${errors.almacenamiento ? 'input-error' : ''}`}
                disabled={externalLoading || loadingOpciones}
              >
                <option value="">Seleccionar almacenamiento</option>
                {almacenamientos.map((alm) => (
                  <option key={alm} value={alm}>
                    {alm}
                  </option>
                ))}
              </select>
              {errors.almacenamiento && <span className="error-text">{errors.almacenamiento}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="color">
                Color <span className="required">*</span>
              </label>
              <select
                id="color"
                value={formData.color}
                onChange={(e) => handleChange('color', e.target.value)}
                className={`form-input ${errors.color ? 'input-error' : ''}`}
                disabled={externalLoading || loadingOpciones}
              >
                <option value="">Seleccionar color</option>
                {colores.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </select>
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
              <label htmlFor="usado_sellado">
                Condición <span className="required">*</span>
              </label>
              <select
                id="usado_sellado"
                value={formData.usado_sellado}
                onChange={(e) => handleChange('usado_sellado', e.target.value)}
                className={`form-input ${errors.usado_sellado ? 'input-error' : ''}`}
              >
                <option value="Usado">Usado</option>
                <option value="Sellado">Sellado</option>
              </select>
              {errors.usado_sellado && <span className="error-text">{errors.usado_sellado}</span>}
            </div>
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
              className="form-input"
              placeholder="00 000000 000000 0"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="estado">
                Estado <span className="required">*</span>
              </label>
              <select
                id="estado"
                value={formData.estado}
                onChange={(e) => handleChange('estado', e.target.value)}
                className={`form-input ${errors.estado ? 'input-error' : ''}`}
              >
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
              <label htmlFor="origen_ingreso">
                Origen de ingreso <span className="required">*</span>
              </label>
              <select
                id="origen_ingreso"
                value={formData.origen_ingreso}
                onChange={(e) => handleChange('origen_ingreso', e.target.value)}
                className="form-input"
              >
                <option value="stock">Stock</option>
                <option value="garantia">Garantía</option>
                <option value="externo">Externo</option>
                <option value="plan_canje">Plan canje</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="tipo_servicio">
              Tipo de servicio <span className="required">*</span>
            </label>
            <select
              id="tipo_servicio"
              value={formData.tipo_servicio}
              onChange={(e) => handleChange('tipo_servicio', e.target.value)}
              className={`form-input ${errors.tipo_servicio ? 'input-error' : ''}`}
            >
              <option value="stock propio">Stock propio</option>
              <option value="plan canje">Plan canje</option>
              <option value="garantia">Garantía</option>
              <option value="externo">Externo</option>
            </select>
            {errors.tipo_servicio && <span className="error-text">{errors.tipo_servicio}</span>}
          </div>

          <div className="form-row">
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
              />
              {errors.costo_trabajo && <span className="error-text">{errors.costo_trabajo}</span>}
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
              />
              {errors.precio_cobro && <span className="error-text">{errors.precio_cobro}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="id_cliente">ID cliente (opcional)</label>
              <input
                type="number"
                id="id_cliente"
                value={formData.id_cliente}
                onChange={(e) => handleChange('id_cliente', e.target.value)}
                className="form-input"
                placeholder="Ej: 123"
                min="1"
              />
            </div>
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
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="id_venta">ID venta (garantía/canje)</label>
              <input
                type="number"
                id="id_venta"
                value={formData.id_venta}
                onChange={(e) => handleChange('id_venta', e.target.value)}
                className="form-input"
                placeholder="Ej: 456"
                min="1"
              />
            </div>
            <div className="form-group">
              <label htmlFor="id_garantia">ID garantía</label>
              <input
                type="number"
                id="id_garantia"
                value={formData.id_garantia}
                onChange={(e) => handleChange('id_garantia', e.target.value)}
                className={`form-input ${errors.id_garantia ? 'input-error' : ''}`}
                placeholder="Ej: 89"
                min="1"
              />
              {errors.id_garantia && <span className="error-text">{errors.id_garantia}</span>}
            </div>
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
            <label htmlFor="observacion_inicial">Observación inicial</label>
            <textarea
              id="observacion_inicial"
              value={formData.observacion_inicial}
              onChange={(e) => handleChange('observacion_inicial', e.target.value)}
              className="form-input"
              rows="2"
              placeholder="Comentario inicial al ingresar el equipo"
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
            <button type="button" onClick={onClose} className="btn-cancel" disabled={externalLoading}>
              Cancelar
            </button>
            <button type="submit" className="btn-submit" disabled={externalLoading}>
              {externalLoading ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
