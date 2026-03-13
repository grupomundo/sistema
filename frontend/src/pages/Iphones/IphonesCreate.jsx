import { useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import modelosiPhoneService from '../../services/modelosiPhoneService';
import sucursalService from '../../services/sucursalService';
import './IphonesForm.css';

export default function IphonesCreate({ onClose, onSubmit, loading }) {
  // Función para obtener la fecha actual en formato YYYY-MM-DD
  const getCurrentDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [formData, setFormData] = useState({
    modelo: '',
    color: '',
    almacenamiento: '',
    bateria: '',
    estado: 'Disponible',
    usado_sellado: 'Usado',
    imei: '',
    detalles: '',
    fecha_ingreso: getCurrentDate(),
    precio_usd: '',
    ubicacion: '',
    proveedor: ''
  });

  const [modelos, setModelos] = useState([]);
  const [almacenamientos, setAlmacenamientos] = useState([]);
  const [colores, setColores] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [modeloSeleccionado, setModeloSeleccionado] = useState('');
  const [loadingModelos, setLoadingModelos] = useState(true);
  const [loadingOpciones, setLoadingOpciones] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    loadModelos();
    sucursalService.getAll()
      .then(data => setSucursales(Array.isArray(data) ? data : []))
      .catch(() => setSucursales([]));
  }, []);

  // Efecto para manejar la batería cuando cambia la condición
  useEffect(() => {
    if (formData.usado_sellado === 'Sellado') {
      // Si es sellado (nuevo), establecer batería en 100 y no permitir modificar
      setFormData(prev => ({ ...prev, bateria: '100' }));
    }
  }, [formData.usado_sellado]);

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

    if (!['Usado', 'Sellado'].includes(formData.usado_sellado)) {
      newErrors.usado_sellado = 'Debés indicar si es usado o sellado';
    }

    if (!formData.bateria || formData.bateria.trim() === '') {
      newErrors.bateria = 'El estado de batería es requerido';
    }

    const imeiNumbers = formData.imei ? formData.imei.replace(/\s/g, '') : '';
    if (!formData.imei || imeiNumbers.trim() === '') {
      newErrors.imei = 'El IMEI es requerido';
    } else if (imeiNumbers.length !== 15) {
      newErrors.imei = 'El IMEI debe tener 15 dígitos';
    }

    if (!['Disponible', 'Vendido', 'Reservado', 'Servicio Técnico', 'Vendido (cargar venta)'].includes(formData.estado)) {
      newErrors.estado = 'El estado es requerido';
    }

    if (!formData.fecha_ingreso || formData.fecha_ingreso.trim() === '') {
      newErrors.fecha_ingreso = 'La fecha de ingreso es requerida';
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

    // Calcular precio_usd de la misma manera que en validate()
    const precioValue = formData.precio_usd?.toString().trim() ?? '';
    const precioNumber = precioValue === '' ? null : Number(precioValue);
    
    // Si es sellado (nuevo), asegurar que la batería sea 100
    const bateriaValue = formData.usado_sellado === 'Sellado' 
      ? '100' 
      : (formData.bateria.trim() || null);
    
    const iphoneData = {
      modelo: formData.modelo.trim(),
      color: formData.color.trim() || null,
      almacenamiento: formData.almacenamiento.trim() || null,
      bateria: bateriaValue,
      estado: formData.estado,
      usado_sellado: formData.usado_sellado,
      imei: formData.imei ? formData.imei.replace(/\s/g, '').trim() || null : null,
      detalles: formData.detalles.trim() || null,
      fecha_ingreso: formData.fecha_ingreso || null,
      precio_usd: precioNumber !== null && !Number.isNaN(precioNumber) && precioNumber > 0 ? precioNumber : undefined,
      ubicacion: formData.ubicacion?.trim() || null,
      proveedor: formData.proveedor?.trim() || null
    };

    await onSubmit(iphoneData);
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

  const handleChange = (field, value) => {
    // Si se intenta cambiar la batería y la condición es "Sellado", no permitir el cambio
    if (field === 'bateria' && formData.usado_sellado === 'Sellado') {
      return;
    }
    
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

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Agregar nuevo equipo iPhone</h2>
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

          {/* 1. Modelo */}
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
                disabled={loading || loadingModelos}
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

          {/* 2. Almacenamiento y 3. Color */}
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
                  disabled={loading || loadingOpciones || !modeloSeleccionado}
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
                  disabled={loading || loadingOpciones || !modeloSeleccionado}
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

          {/* 4. Condición y 5. Estado de batería */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="usado_sellado">
                Condición <span className="required">*</span>
              </label>
              <select
                id="usado_sellado"
                value={formData.usado_sellado}
                onChange={(e) => handleChange('usado_sellado', e.target.value)}
                className={`form-input ${errors.usado_sellado ? 'input-error' : ''}`}
                disabled={loading}
                required
              >
                <option value="Usado">Usado</option>
                <option value="Sellado">Sellado</option>
              </select>
              {errors.usado_sellado && <span className="error-text">{errors.usado_sellado}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="bateria">
                Estado de batería <span className="required">*</span>
              </label>
              <input
                id="bateria"
                type="text"
                value={formData.bateria}
                onChange={(e) => handleChange('bateria', e.target.value)}
                className={`form-input ${errors.bateria ? 'input-error' : ''}`}
                placeholder="Ej: 90"
                disabled={loading || formData.usado_sellado === 'Sellado'}
                title={formData.usado_sellado === 'Sellado' ? 'La batería es 100 para equipos sellados (nuevos)' : ''}
                required
              />
              {errors.bateria && <span className="error-text">{errors.bateria}</span>}
            </div>
          </div>

          {/* 6. IMEI y 7. Estado */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="imei">
                IMEI <span className="required">*</span>
              </label>
              <input
                id="imei"
                type="text"
                value={formData.imei}
                onChange={(e) => handleChange('imei', e.target.value)}
                className={`form-input ${errors.imei ? 'input-error' : ''}`}
                placeholder="35 532345 324678 1"
                disabled={loading}
                required
              />
              {errors.imei && <span className="error-text">{errors.imei}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="estado">
                Estado <span className="required">*</span>
              </label>
              <select
                id="estado"
                value={formData.estado}
                onChange={(e) => handleChange('estado', e.target.value)}
                className={`form-input ${errors.estado ? 'input-error' : ''}`}
                disabled={loading}
                required
              >
                <option value="Disponible">Disponible</option>
                <option value="Vendido">Vendido</option>
                <option value="Vendido (cargar venta)">Vendido (cargar venta)</option>
                <option value="Reservado">Reservado</option>
                <option value="Servicio Técnico">Servicio Técnico</option>
              </select>
              {errors.estado && <span className="error-text">{errors.estado}</span>}
            </div>
          </div>

          {/* 9. Precio USD y 10. Fecha de ingreso */}
          <div className="form-row">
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
                disabled={loading}
                required
              />
              {errors.precio_usd && <span className="error-text">{errors.precio_usd}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="fecha_ingreso">
                Fecha de ingreso <span className="required">*</span>
              </label>
              <input
                id="fecha_ingreso"
                type="date"
                value={formData.fecha_ingreso}
                onChange={(e) => handleChange('fecha_ingreso', e.target.value)}
                className={`form-input ${errors.fecha_ingreso ? 'input-error' : ''}`}
                disabled={loading}
                required
              />
              {errors.fecha_ingreso && <span className="error-text">{errors.fecha_ingreso}</span>}
            </div>
          </div>

          {/* Proveedor */}
          <div className="form-group">
            <label htmlFor="proveedor">Proveedor</label>
            <input
              id="proveedor"
              type="text"
              value={formData.proveedor}
              onChange={(e) => handleChange('proveedor', e.target.value)}
              className="form-input"
              placeholder="Ej: Distribuidor X, Plan Canje"
              disabled={loading}
            />
          </div>

          {/* 8. Ubicación */}
          <div className="form-group">
            <label htmlFor="ubicacion">Ubicación</label>
            <select
              id="ubicacion"
              value={formData.ubicacion}
              onChange={(e) => handleChange('ubicacion', e.target.value)}
              className="form-input"
              disabled={loading}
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

          {/* 9. Detalles */}
          <div className="form-group">
            <label htmlFor="detalles">Detalles</label>
            <textarea
              id="detalles"
              value={formData.detalles}
              onChange={(e) => handleChange('detalles', e.target.value)}
              className="form-input form-textarea"
              placeholder="Observaciones o notas internas"
              rows="3"
              disabled={loading}
            />
          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={onClose}
              className="btn-cancel"
              disabled={loading}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-submit"
              disabled={loading}
            >
              {loading ? 'Guardando...' : 'Agregar Equipo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

