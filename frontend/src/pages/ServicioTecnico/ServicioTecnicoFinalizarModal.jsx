import { useState } from 'react';
import { FiX, FiCheckCircle } from 'react-icons/fi';
import '../Iphones/IphonesForm.css';

const formatIMEI = value => {
  if (!value) return '';
  const numbers = value.replace(/\D/g, '').slice(0, 15);
  if (numbers.length <= 2) return numbers;
  if (numbers.length <= 8) return `${numbers.slice(0, 2)} ${numbers.slice(2)}`;
  if (numbers.length <= 14) return `${numbers.slice(0, 2)} ${numbers.slice(2, 8)} ${numbers.slice(8)}`;
  return `${numbers.slice(0, 2)} ${numbers.slice(2, 8)} ${numbers.slice(8, 14)} ${numbers.slice(14)}`;
};

export default function ServicioTecnicoFinalizarModal({ servicio, sucursales, onClose, onSubmit, loading }) {
  const esGarantia = servicio?.tipo_servicio === 'garantia';
  const esPropio = servicio?.tipo_servicio === 'stock propio';

  const [formData, setFormData] = useState({
    id_sucursal_destino: '',
    costo_trabajo: servicio?.costo_trabajo ?? '',
    precio_cobro: servicio?.precio_cobro ?? '',
    detalle_reparacion: servicio?.detalle_reparacion ?? '',
    observacion_finalizacion: ''
  });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const nextErrors = {};
    if (!formData.id_sucursal_destino) {
      nextErrors.id_sucursal_destino = 'Seleccioná la sucursal de destino';
    }
    const costoVal = formData.costo_trabajo?.toString().trim() ?? '';
    const costoNum = costoVal === '' ? null : Number(costoVal);
    if (costoVal !== '' && (Number.isNaN(costoNum) || costoNum < 0)) {
      nextErrors.costo_trabajo = 'Costo inválido';
    }
    if (esGarantia) {
      const precioVal = formData.precio_cobro?.toString().trim() ?? '';
      const precioNum = precioVal === '' ? null : Number(precioVal);
      if (precioVal !== '' && (Number.isNaN(precioNum) || precioNum < 0)) {
        nextErrors.precio_cobro = 'Precio inválido';
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: null }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (!validate()) return;

    const costoVal = formData.costo_trabajo?.toString().trim() ?? '';
    const precioVal = formData.precio_cobro?.toString().trim() ?? '';

    await onSubmit({
      id_sucursal_destino: Number(formData.id_sucursal_destino),
      costo_trabajo: costoVal === '' ? null : Number(costoVal),
      precio_cobro: esGarantia ? (precioVal === '' ? null : Number(precioVal)) : undefined,
      detalle_reparacion: formData.detalle_reparacion.trim() || null,
      observacion_finalizacion: formData.observacion_finalizacion.trim() || null
    });
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            <FiCheckCircle style={{ marginRight: '0.5rem' }} />
            Finalizar reparación
          </h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="iphone-form">
          <div style={{ padding: '0.75rem', backgroundColor: '#f0f9ff', borderRadius: '0.375rem', fontSize: '0.85rem', color: '#0369a1', marginBottom: '1rem' }}>
            <strong>{servicio?.modelo}</strong> {servicio?.color} {servicio?.almacenamiento}
            {servicio?.imei && <span> — IMEI: {formatIMEI(servicio.imei)}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="id_sucursal_destino">
              Enviar a sucursal <span className="required">*</span>
            </label>
            <select
              id="id_sucursal_destino"
              value={formData.id_sucursal_destino}
              onChange={e => handleChange('id_sucursal_destino', e.target.value)}
              className={`form-input ${errors.id_sucursal_destino ? 'input-error' : ''}`}
            >
              <option value="">Seleccionar sucursal</option>
              {sucursales.map(s => (
                <option key={s.id_sucursal} value={s.id_sucursal}>
                  {s.nombre}
                </option>
              ))}
            </select>
            {errors.id_sucursal_destino && <span className="error-text">{errors.id_sucursal_destino}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="costo_trabajo">Costo de reparación (interno)</label>
            <input
              id="costo_trabajo"
              type="number"
              className={`form-input ${errors.costo_trabajo ? 'input-error' : ''}`}
              value={formData.costo_trabajo}
              onChange={e => handleChange('costo_trabajo', e.target.value)}
              min="0"
              step="0.01"
              placeholder="0"
            />
            {errors.costo_trabajo && <span className="error-text">{errors.costo_trabajo}</span>}
          </div>

          {esGarantia && (
            <div className="form-group">
              <label htmlFor="precio_cobro">Precio a cobrar al cliente</label>
              <input
                id="precio_cobro"
                type="number"
                className={`form-input ${errors.precio_cobro ? 'input-error' : ''}`}
                value={formData.precio_cobro}
                onChange={e => handleChange('precio_cobro', e.target.value)}
                min="0"
                step="0.01"
                placeholder="0"
              />
              {errors.precio_cobro && <span className="error-text">{errors.precio_cobro}</span>}
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Monto que debe abonar el cliente por la reparación en garantía
              </span>
            </div>
          )}

          {esPropio && (
            <div style={{ padding: '0.5rem 0.75rem', backgroundColor: '#f0fdf4', borderRadius: '0.375rem', fontSize: '0.8rem', color: '#166534', marginBottom: '0.5rem' }}>
              Equipo propio: no se cobra al cliente
            </div>
          )}

          <div className="form-group">
            <label htmlFor="detalle_reparacion">Detalle de reparación</label>
            <textarea
              id="detalle_reparacion"
              rows="3"
              className="form-input"
              value={formData.detalle_reparacion}
              onChange={e => handleChange('detalle_reparacion', e.target.value)}
              placeholder="Describir la reparación realizada y repuestos utilizados"
            />
          </div>

          <div className="form-group">
            <label htmlFor="observacion_finalizacion">Observación de finalización</label>
            <textarea
              id="observacion_finalizacion"
              rows="2"
              className="form-input"
              value={formData.observacion_finalizacion}
              onChange={e => handleChange('observacion_finalizacion', e.target.value)}
              placeholder="Nota adicional al finalizar"
            />
          </div>

          <div className="form-actions">
            <button type="button" onClick={onClose} className="btn-cancel" disabled={loading}>
              Cancelar
            </button>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Finalizando...' : 'Finalizar y enviar a sucursal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
