import { useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import iphonesService from '../../services/iphonesService';
import modelosiPhoneService from '../../services/modelosiPhoneService';
import sucursalService from '../../services/sucursalService';
import './IphonesForm.css';

export default function IphonesEdit({ iphoneId, onClose, onSubmit, loading: externalLoading }) {
  const [formData, setFormData] = useState({
    modelo: '',
    color: '',
    almacenamiento: '',
    bateria: '',
    estado: 'Disponible',
    usado_sellado: 'Usado',
    imei: '',
    detalles: '',
    fecha_ingreso: '',
    precio_usd: '',
    ubicacion: '',
    proveedor: ''
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const [modelos, setModelos] = useState([]);
  const [almacenamientos, setAlmacenamientos] = useState([]);
  const [colores, setColores] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [modeloSeleccionado, setModeloSeleccionado] = useState('');
  const [loadingModelos, setLoadingModelos] = useState(true);
  const [loadingOpciones, setLoadingOpciones] = useState(false);
  const [apiError, setApiError] = useState(null);

  const normalizeString = (value) => {
    if (value === null || value === undefined) {
      return '';
    }
    return typeof value === 'string' ? value : String(value);
  };

  const obtenerPrecioUsdInicial = (iphoneData) => {
    if (!iphoneData) return '';

    if (iphoneData.precio_usd !== undefined && iphoneData.precio_usd !== null) {
      return normalizeString(iphoneData.precio_usd);
    }

    if (Array.isArray(iphoneData.precios) && iphoneData.precios.length > 0) {
      const precioConValor = iphoneData.precios.find(
        (precio) => precio?.precio_usd !== undefined && precio?.precio_usd !== null
      );
      if (precioConValor?.precio_usd !== undefined && precioConValor?.precio_usd !== null) {
        return normalizeString(precioConValor.precio_usd);
      }
    }

    return '';
  };

  const trimmedOrNull = (value) => {
    const normalized = normalizeString(value).trim();
    return normalized === '' ? null : normalized;
  };

  // Función para formatear IMEI con patrón 2-6-6-1
  const formatIMEI = (value) => {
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

  useEffect(() => {
    loadModelos();
    loadIphone();
    sucursalService.getAll()
      .then(data => setSucursales(Array.isArray(data) ? data : []))
      .catch(() => setSucursales([]));
  }, [iphoneId]);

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

  const loadIphone = async () => {
    try {
      setLoading(true);
      setError(null);
      const iphone = await iphonesService.getById(iphoneId);
      const nombreModelo = iphone?.modelo || '';
      
      setModeloSeleccionado(nombreModelo);
      
      const precioInicial = obtenerPrecioUsdInicial(iphone);

      // Formatear IMEI si existe
      const imeiRaw = normalizeString(iphone?.imei);
      const imeiFormatted = imeiRaw ? formatIMEI(imeiRaw) : '';

      setFormData({
        modelo: normalizeString(nombreModelo),
        color: normalizeString(iphone?.color),
        almacenamiento: normalizeString(iphone?.almacenamiento),
        bateria: normalizeString(iphone?.bateria),
        estado: iphone?.estado || 'Disponible',
        usado_sellado: iphone?.usado_sellado || 'Usado',
        imei: imeiFormatted,
        detalles: normalizeString(iphone?.detalles),
        fecha_ingreso: iphone?.fecha_ingreso ? iphone.fecha_ingreso.substring(0, 10) : '',
        precio_usd: precioInicial,
        ubicacion: normalizeString(iphone?.ubicacion),
        proveedor: normalizeString(iphone?.proveedor)
      });

      if (nombreModelo) {
        await loadOpciones(nombreModelo);
      }
    } catch (err) {
      setError(err.message || 'Error al cargar el iPhone');
      console.error('Error al cargar iPhone:', err);
    } finally {
      setLoading(false);
    }
  };

  // Manejar cambio de modelo y cargar opciones
  const handleModeloChange = async (e) => {
    const nombreModelo = e.target.value;
    
    setModeloSeleccionado(nombreModelo);
    handleChange('modelo', nombreModelo);
    
    // Limpiar opciones anteriores
    setAlmacenamientos([]);
    setColores([]);
    handleChange('almacenamiento', '');
    handleChange('color', '');

    if (!nombreModelo) {
      return;
    }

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

    if (!['Disponible', 'Vendido', 'Reservado', 'Servicio Técnico', 'Vendido (cargar venta)'].includes(formData.estado)) {
      newErrors.estado = 'Estado inválido';
    }

    if (!['Usado', 'Sellado'].includes(formData.usado_sellado)) {
      newErrors.usado_sellado = 'Debés indicar la condición';
    }

    const precioValue = formData.precio_usd?.toString().trim() ?? '';
    const precioNumber = precioValue === '' ? null : Number(precioValue);

    if (precioNumber === null || Number.isNaN(precioNumber) || precioNumber <= 0) {
      newErrors.precio_usd = 'Indicá un precio USD válido';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const precioValue = formData.precio_usd?.toString().trim() ?? '';
    const iphoneData = {
      modelo: formData.modelo,
      color: trimmedOrNull(formData.color),
      almacenamiento: trimmedOrNull(formData.almacenamiento),
      bateria: trimmedOrNull(formData.bateria),
      estado: formData.estado,
      usado_sellado: formData.usado_sellado,
      imei: formData.imei ? formData.imei.replace(/\s/g, '').trim() || null : null,
      detalles: trimmedOrNull(formData.detalles),
      fecha_ingreso: formData.fecha_ingreso || null,
      precio_usd: Number(precioValue),
      ubicacion: trimmedOrNull(formData.ubicacion),
      proveedor: trimmedOrNull(formData.proveedor)
    };

    await onSubmit(iphoneId, iphoneData);
  };

  const handleChange = (field, value) => {
    // Formatear IMEI automáticamente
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
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Editar iPhone</h2>
            <button onClick={onClose} className="btn-close">
              <FiX />
            </button>
          </div>
          <div className="loading-container">
            <div className="loading">Cargando iPhone...</div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Editar iPhone</h2>
            <button onClick={onClose} className="btn-close">
              <FiX />
            </button>
          </div>
          <div className="error-message">
            ❌ Error: {error}
          </div>
          <div className="form-actions">
            <button onClick={onClose} className="btn-cancel">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Editar iPhone</h2>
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
              {loadingOpciones ? (
                <div className="loading-container" style={{ padding: '0.5rem', textAlign: 'center' }}>
                  <div className="loading">Cargando opciones...</div>
                </div>
              ) : (
                <select
                  id="almacenamiento"
                  name="almacenamiento"
                  value={formData.almacenamiento}
                  onChange={(e) => handleChange('almacenamiento', e.target.value)}
                  className={`form-input ${errors.almacenamiento ? 'input-error' : ''}`}
                  disabled={externalLoading || loadingOpciones || !modeloSeleccionado}
                  required
                >
                  <option value="">Seleccionar almacenamiento</option>
                  {almacenamientos.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              )}
              {errors.almacenamiento && <span className="error-text">{errors.almacenamiento}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="color">
                Color <span className="required">*</span>
              </label>
              {loadingOpciones ? (
                <div className="loading-container" style={{ padding: '0.5rem', textAlign: 'center' }}>
                  <div className="loading">Cargando opciones...</div>
                </div>
              ) : (
                <select
                  id="color"
                  name="color"
                  value={formData.color}
                  onChange={(e) => handleChange('color', e.target.value)}
                  className={`form-input ${errors.color ? 'input-error' : ''}`}
                  disabled={externalLoading || loadingOpciones || !modeloSeleccionado}
                  required
                >
                  <option value="">Seleccionar color</option>
                  {colores.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
              {errors.color && <span className="error-text">{errors.color}</span>}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="bateria">Estado de batería</label>
              <input
                id="bateria"
                type="text"
                value={formData.bateria}
                onChange={(e) => handleChange('bateria', e.target.value)}
                className="form-input"
                placeholder="Ej: 90%"
                disabled={externalLoading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="imei">IMEI</label>
              <input
                id="imei"
                type="text"
                value={formData.imei}
                onChange={(e) => handleChange('imei', e.target.value)}
                className="form-input"
                placeholder="35 532345 324678 1"
                disabled={externalLoading}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="estado">Estado</label>
              <select
                id="estado"
                value={formData.estado}
                onChange={(e) => handleChange('estado', e.target.value)}
                className={`form-input ${errors.estado ? 'input-error' : ''}`}
                disabled={externalLoading}
              >
                <option value="Disponible">Disponible</option>
                <option value="Vendido">Vendido</option>
                <option value="Vendido (cargar venta)">Vendido (cargar venta)</option>
                <option value="Reservado">Reservado</option>
                <option value="Servicio Técnico">Servicio Técnico</option>
              </select>
              {errors.estado && <span className="error-text">{errors.estado}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="usado_sellado">Condición</label>
              <select
                id="usado_sellado"
                value={formData.usado_sellado}
                onChange={(e) => handleChange('usado_sellado', e.target.value)}
                className={`form-input ${errors.usado_sellado ? 'input-error' : ''}`}
                disabled={externalLoading}
              >
                <option value="Usado">Usado</option>
                <option value="Sellado">Sellado</option>
              </select>
              {errors.usado_sellado && <span className="error-text">{errors.usado_sellado}</span>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="proveedor">Proveedor</label>
            <input
              id="proveedor"
              type="text"
              value={formData.proveedor}
              onChange={(e) => handleChange('proveedor', e.target.value)}
              className="form-input"
              placeholder="Ej: Distribuidor X, Plan Canje"
              disabled={externalLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="ubicacion">Ubicación</label>
            <select
              id="ubicacion"
              value={formData.ubicacion}
              onChange={(e) => handleChange('ubicacion', e.target.value)}
              className="form-input"
              disabled={externalLoading}
            >
              <option value="">Seleccionar ubicación</option>
              {sucursales.map(s => (
                <option key={s.id_sucursal} value={s.direccion}>
                  {s.nombre} — {s.direccion}
                </option>
              ))}
              <option value="Servicio Técnico">Servicio Técnico</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="detalles">Detalles</label>
            <textarea
              id="detalles"
              value={formData.detalles}
              onChange={(e) => handleChange('detalles', e.target.value)}
              className="form-input form-textarea"
              placeholder="Observaciones o notas internas"
              rows="3"
              disabled={externalLoading}
            />
          </div>

          <div className="form-group">
            <label htmlFor="precio_usd">
              Precio USD <span className="required">*</span>
            </label>
            <input
              id="precio_usd"
              type="number"
              step="0.01"
              min="0"
              value={formData.precio_usd}
              onChange={(e) => handleChange('precio_usd', e.target.value)}
              className={`form-input ${errors.precio_usd ? 'input-error' : ''}`}
              placeholder="Ej: 799.99"
              disabled={externalLoading}
              required
            />
            {errors.precio_usd && <span className="error-text">{errors.precio_usd}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="fecha_ingreso">Fecha de ingreso</label>
            <input
              id="fecha_ingreso"
              type="date"
              value={formData.fecha_ingreso}
              onChange={(e) => handleChange('fecha_ingreso', e.target.value)}
              className="form-input"
              disabled={externalLoading}
            />
          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={onClose}
              className="btn-cancel"
              disabled={externalLoading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-submit"
              disabled={externalLoading}
            >
              {externalLoading ? 'Guardando...' : 'Guardar Cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

