import { useMemo, useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import multimarcaService from '../../services/multimarcaService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './MultimarcaForm.css';

export default function MultimarcaEdit({ equipoId, onClose, onSubmit, loading: externalLoading }) {
  const { sucursalId } = useAuth();

  const today = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [formData, setFormData] = useState({
    modelo: '',
    marca: '',
    almacenamiento: '',
    ram: '',
    precio_en_pesos: '',
    estado: 'Disponible',
    imei: '',
    detalles: '',
    fecha_ingreso: today
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadEquipo();
  }, [equipoId]);

  const obtenerPrecioInicial = (equipoData) => {
    if (!equipoData) return '';

    // Buscar precio de la sucursal actual primero
    if (Array.isArray(equipoData.precios) && equipoData.precios.length > 0) {
      const precioSucursal = equipoData.precios.find(
        (p) => Number(p.id_sucursal) === Number(sucursalId) && p.precio !== null && p.precio !== undefined
      );
      if (precioSucursal?.precio !== null && precioSucursal?.precio !== undefined) {
        return precioSucursal.precio.toString();
      }
      
      // Si no hay precio de la sucursal actual, usar el primer precio disponible
      const precioDisponible = equipoData.precios.find(
        (p) => p.precio !== null && p.precio !== undefined
      );
      if (precioDisponible?.precio !== null && precioDisponible?.precio !== undefined) {
        return precioDisponible.precio.toString();
      }
    }

    // Fallback a valores antiguos para retrocompatibilidad
    if (equipoData?.precio?.precio !== null && equipoData?.precio?.precio !== undefined) {
      return equipoData.precio.precio.toString();
    }
    if (equipoData?.precio_valor !== null && equipoData?.precio_valor !== undefined) {
      return equipoData.precio_valor.toString();
    }
    if (equipoData?.precio_en_pesos !== null && equipoData?.precio_en_pesos !== undefined) {
      return equipoData.precio_en_pesos.toString();
    }
    if (equipoData?.precio !== null && equipoData?.precio !== undefined) {
      return equipoData.precio.toString();
    }

    return '';
  };

  const loadEquipo = async () => {
    try {
      setLoading(true);
      setError(null);
      const equipo = await multimarcaService.getById(equipoId);
      
      const precioInicial = obtenerPrecioInicial(equipo);
      
      setFormData({
        modelo: equipo?.modelo || '',
        marca: equipo?.marca || '',
        almacenamiento: equipo?.almacenamiento || '',
        ram: equipo?.ram || '',
        precio_en_pesos: precioInicial,
        fecha_ingreso: equipo?.fecha_ingreso ? equipo.fecha_ingreso.substring(0, 10) : today,
        estado: equipo?.estado || 'Disponible',
        imei: equipo?.imei || '',
        detalles: equipo?.detalles || ''
      });
    } catch (err) {
      setError(err.message || 'Error al cargar el equipo');
      console.error('Error al cargar equipo:', err);
    } finally {
      setLoading(false);
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.modelo || formData.modelo.trim() === '') {
      newErrors.modelo = 'El modelo es requerido';
    }

    if (!formData.marca || formData.marca.trim() === '') {
      newErrors.marca = 'La marca es requerida';
    }

    if (!formData.almacenamiento || formData.almacenamiento.trim() === '') {
      newErrors.almacenamiento = 'El almacenamiento es requerido';
    }

    if (!formData.ram || formData.ram.trim() === '') {
      newErrors.ram = 'La RAM es requerida';
    }

    const precioValue = formData.precio_en_pesos?.toString().trim() ?? '';
    const precioNumber = precioValue === '' ? null : Number(precioValue);
    
    if (precioNumber === null || Number.isNaN(precioNumber) || precioNumber <= 0) {
      newErrors.precio_en_pesos = 'El precio debe ser un número mayor a 0';
    }

    if (!['Disponible', 'Vendido', 'Reservado', 'Servicio Técnico'].includes(formData.estado)) {
      newErrors.estado = 'El estado es requerido';
    }

    if (!formData.fecha_ingreso || formData.fecha_ingreso.trim() === '') {
      newErrors.fecha_ingreso = 'La fecha de ingreso es requerida';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    const precioValue = formData.precio_en_pesos?.toString().trim() ?? '';
    const precioNumber = precioValue === '' ? null : Number(precioValue);
    
    const equipoData = {
      modelo: formData.modelo.trim(),
      marca: formData.marca.trim(),
      almacenamiento: formData.almacenamiento.trim() || null,
      ram: formData.ram.trim(),
      precio: precioNumber,
      estado: formData.estado,
      imei: formData.imei.trim() || null,
      detalles: formData.detalles.trim() || null,
      fecha_ingreso: formData.fecha_ingreso || today,
      id_sucursal: sucursalId
    };

    await onSubmit(equipoId, equipoData);
  };

  const handleChange = (field, value) => {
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
            <h2>Editar Equipo</h2>
            <button onClick={onClose} className="btn-close">
              <FiX />
            </button>
          </div>
          <div className="loading-container">
            <div className="loading">Cargando equipo...</div>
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
            <h2>Editar Equipo</h2>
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
          <h2>Editar Equipo Multimarca</h2>
          <button onClick={onClose} className="btn-close" disabled={externalLoading}>
            <FiX />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="multimarca-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="marca">
                Marca <span className="required">*</span>
              </label>
              <input
                id="marca"
                type="text"
                value={formData.marca}
                onChange={(e) => handleChange('marca', e.target.value)}
                className={`form-input ${errors.marca ? 'input-error' : ''}`}
                placeholder="Ej: Samsung, Xiaomi"
                disabled={externalLoading}
                required
              />
              {errors.marca && <span className="error-text">{errors.marca}</span>}
            </div>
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
                placeholder="Ej: Galaxy S21"
                disabled={externalLoading}
                required
              />
              {errors.modelo && <span className="error-text">{errors.modelo}</span>}
            </div>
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
                placeholder="Ej: 128 GB"
                disabled={externalLoading}
                required
              />
              {errors.almacenamiento && <span className="error-text">{errors.almacenamiento}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="ram">
                RAM <span className="required">*</span>
              </label>
              <input
                id="ram"
                type="text"
                value={formData.ram}
                onChange={(e) => handleChange('ram', e.target.value)}
                className={`form-input ${errors.ram ? 'input-error' : ''}`}
                placeholder="Ej: 6 GB"
                disabled={externalLoading}
                required
              />
              {errors.ram && <span className="error-text">{errors.ram}</span>}
            </div>
            <div className="form-group">
              <label htmlFor="imei">IMEI</label>
              <input
                id="imei"
                type="text"
                value={formData.imei}
                onChange={(e) => handleChange('imei', e.target.value)}
                className="form-input"
                placeholder="Número IMEI"
                disabled={externalLoading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="precio_en_pesos">
                Precio (sucursal actual) <span className="required">*</span>
              </label>
              <input
                id="precio_en_pesos"
                type="number"
                value={formData.precio_en_pesos}
                onChange={(e) => handleChange('precio_en_pesos', e.target.value)}
                className={`form-input ${errors.precio_en_pesos ? 'input-error' : ''}`}
                placeholder="Ej: 150000"
                min="0"
                step="0.01"
                disabled={externalLoading}
                required
              />
              {errors.precio_en_pesos && <span className="error-text">{errors.precio_en_pesos}</span>}
            </div>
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
                disabled={externalLoading}
                required
              >
                <option value="Disponible">Disponible</option>
                <option value="Vendido">Vendido</option>
                <option value="Reservado">Reservado</option>
                <option value="Servicio Técnico">Servicio Técnico</option>
              </select>
              {errors.estado && <span className="error-text">{errors.estado}</span>}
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
                disabled={externalLoading}
                required
              />
              {errors.fecha_ingreso && <span className="error-text">{errors.fecha_ingreso}</span>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="detalles">Detalles</label>
            <textarea
              id="detalles"
              value={formData.detalles}
              onChange={(e) => handleChange('detalles', e.target.value)}
              className="form-input form-textarea"
              placeholder="Observaciones o información adicional..."
              rows="3"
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

