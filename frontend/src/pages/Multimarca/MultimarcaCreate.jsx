import { useMemo, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './MultimarcaForm.css';

export default function MultimarcaCreate({ onClose, onSubmit, loading }) {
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
    imei: '',
    precio_en_pesos: '',
    estado: 'Disponible',
    detalles: '',
    fecha_ingreso: today
  });

  const [errors, setErrors] = useState({});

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

    if (!formData.precio_en_pesos || formData.precio_en_pesos.trim() === '') {
      newErrors.precio_en_pesos = 'El precio en pesos es requerido';
    } else {
      const precioNumber = parseFloat(formData.precio_en_pesos);
      if (isNaN(precioNumber) || precioNumber <= 0) {
        newErrors.precio_en_pesos = 'El precio debe ser un número mayor a 0';
      }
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

    const precioNumber = parseFloat(formData.precio_en_pesos);
    const equipoData = {
      modelo: formData.modelo.trim(),
      marca: formData.marca.trim(),
      almacenamiento: formData.almacenamiento.trim(),
      imei: formData.imei.trim() || null,
      precio: precioNumber > 0 ? precioNumber : undefined,
      estado: formData.estado,
      detalles: formData.detalles.trim() || null,
      fecha_ingreso: formData.fecha_ingreso || today
    };

    await onSubmit(equipoData);
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Agregar nuevo equipo Multimarca</h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="multimarca-form">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="marca">
                Marca <span className="required">*</span>
              </label>
              <select
                id="marca"
                value={formData.marca}
                onChange={(e) => handleChange('marca', e.target.value)}
                className={`form-input ${errors.marca ? 'input-error' : ''}`}
                disabled={loading}
                required
              >
                <option value="">Seleccione una marca</option>
                <option value="Motorola">Motorola</option>
                <option value="Samsung">Samsung</option>
                <option value="Xiaomi">Xiaomi</option>
              </select>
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
                disabled={loading}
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
                disabled={loading}
                required
              />
              {errors.almacenamiento && <span className="error-text">{errors.almacenamiento}</span>}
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
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label htmlFor="precio_en_pesos">
                Precio en pesos <span className="required">*</span>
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
                disabled={loading}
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
                disabled={loading}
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
                disabled={loading}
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
              {loading ? 'Guardando...' : 'Agregar equipo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

