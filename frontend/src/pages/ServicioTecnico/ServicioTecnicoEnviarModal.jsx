import { useState } from 'react';
import { FiX } from 'react-icons/fi';
import '../Iphones/IphonesForm.css';

const getCurrentDate = () => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatIMEI = value => {
  if (!value) return '';
  const numbers = value.replace(/\D/g, '').slice(0, 15);
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 8) return `${numbers.slice(0, 2)} ${numbers.slice(2)}`;
  if (numbers.length <= 14) return `${numbers.slice(0, 2)} ${numbers.slice(2, 8)} ${numbers.slice(8)}`;
  return `${numbers.slice(0, 2)} ${numbers.slice(2, 8)} ${numbers.slice(8, 14)} ${numbers.slice(14)}`;
};

export default function ServicioTecnicoEnviarModal({ iphone, onClose, onSubmit, loading }) {
  const [formData, setFormData] = useState({
    observacion_inicial: '',
    fecha_ingreso: getCurrentDate()
  });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const nextErrors = {};
    if (!formData.observacion_inicial?.trim()) {
      nextErrors.observacion_inicial = 'La observación es obligatoria';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;

    await onSubmit({
      id_equipo: iphone?.id_equipo,
      diagnostico: null,
      detalles: null,
      observacion_inicial: formData.observacion_inicial.trim() || null,
      costo_trabajo: null,
      precio_cobro: null,
      fecha_ingreso: formData.fecha_ingreso || null,
      tipo_servicio: 'stock propio'
    });
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Enviar a Servicio Técnico</h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="iphone-form">
          <div className="form-row">
            <div className="form-group">
              <label>Equipo</label>
              <input
                type="text"
                className="form-input"
                value={`${iphone?.modelo || 'iPhone'} ${iphone?.color || ''} ${iphone?.almacenamiento || ''}`.trim()}
                disabled
              />
            </div>
            <div className="form-group">
              <label>IMEI</label>
              <input type="text" className="form-input" value={formatIMEI(iphone?.imei || '')} disabled />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="fecha_ingreso">Fecha de envío</label>
            <input
              id="fecha_ingreso"
              type="date"
              className="form-input"
              value={formData.fecha_ingreso}
              onChange={e => handleChange('fecha_ingreso', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="observacion_inicial">
              Observación <span className="required">*</span>
            </label>
            <textarea
              id="observacion_inicial"
              rows="3"
              className={`form-input ${errors.observacion_inicial ? 'input-error' : ''}`}
              value={formData.observacion_inicial}
              onChange={e => handleChange('observacion_inicial', e.target.value)}
              placeholder="Motivo de envío a servicio técnico y detalle del equipo"
            />
            {errors.observacion_inicial && <span className="error-text">{errors.observacion_inicial}</span>}
          </div>

          <div style={{ padding: '0.75rem', backgroundColor: '#f0f9ff', borderRadius: '0.375rem', fontSize: '0.85rem', color: '#0369a1', marginBottom: '1rem' }}>
            Al ser un equipo propio del stock, no se registra costo de reparación ni precio a cobrar.
          </div>

          <div className="form-actions">
            <button type="button" onClick={onClose} className="btn-cancel" disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Enviando...' : 'Enviar a servicio técnico'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
