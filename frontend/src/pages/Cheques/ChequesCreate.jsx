import { useMemo, useState } from 'react';
import { FiX } from 'react-icons/fi';
import './ChequesForm.css';

export default function ChequesCreate({ onClose, onSubmit, loading }) {
  const today = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [formData, setFormData] = useState({
    emisor: '',
    numero_cuenta_emisora: '',
    entidad_emisora: '',
    fecha_emision: today,
    diferido: false,
    fecha_cobro: today,
    cobrador: '',
    moneda: 'ARS',
    monto: '',
    archivo: null,
  });

  const [errors, setErrors] = useState({});

  const validate = () => {
    const newErrors = {};
    if (!formData.emisor?.trim()) newErrors.emisor = 'El emisor es requerido';
    if (!formData.numero_cuenta_emisora?.trim()) newErrors.numero_cuenta_emisora = 'El número de cuenta emisora es requerido';
    if (!formData.entidad_emisora?.trim()) newErrors.entidad_emisora = 'La entidad emisora es requerida';
    if (!formData.fecha_emision?.trim()) newErrors.fecha_emision = 'La fecha de emisión es requerida';
    if (formData.diferido && !formData.fecha_cobro?.trim()) {
      newErrors.fecha_cobro = 'La fecha de cobro es requerida para cheques diferidos';
    }
    const montoNum = formData.monto !== '' ? Number(formData.monto) : NaN;
    if (formData.monto === '' || Number.isNaN(montoNum) || montoNum < 0) {
      newErrors.monto = 'El monto es requerido y debe ser mayor o igual a 0';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const payload = {
      emisor: formData.emisor.trim(),
      numero_cuenta_emisora: formData.numero_cuenta_emisora.trim(),
      entidad_emisora: formData.entidad_emisora.trim(),
      fecha_emision: formData.fecha_emision,
      diferido: formData.diferido,
      fecha_cobro: formData.diferido ? formData.fecha_cobro : undefined,
      cobrador: formData.cobrador.trim() || undefined,
      moneda: formData.moneda,
      monto: Number(formData.monto),
      archivo: formData.archivo instanceof File ? formData.archivo : undefined,
    };
    await onSubmit(payload);
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  return (
    <div className="cheques-form-page">
      <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="presentation">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Nuevo cheque</h2>
            <button type="button" onClick={onClose} className="btn-close" disabled={loading}>
              <FiX />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="cheques-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="emisor">Emisor <span className="required">*</span></label>
                <input
                  id="emisor"
                  type="text"
                  value={formData.emisor}
                  onChange={(e) => handleChange('emisor', e.target.value)}
                  className={`form-input ${errors.emisor ? 'input-error' : ''}`}
                  placeholder="Nombre del emisor"
                  disabled={loading}
                />
                {errors.emisor && <span className="error-text">{errors.emisor}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="entidad_emisora">Entidad emisora <span className="required">*</span></label>
                <input
                  id="entidad_emisora"
                  type="text"
                  value={formData.entidad_emisora}
                  onChange={(e) => handleChange('entidad_emisora', e.target.value)}
                  className={`form-input ${errors.entidad_emisora ? 'input-error' : ''}`}
                  placeholder="Ej: Banco Nación"
                  disabled={loading}
                />
                {errors.entidad_emisora && <span className="error-text">{errors.entidad_emisora}</span>}
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="numero_cuenta_emisora">Número de cuenta emisora <span className="required">*</span></label>
              <input
                id="numero_cuenta_emisora"
                type="text"
                value={formData.numero_cuenta_emisora}
                onChange={(e) => handleChange('numero_cuenta_emisora', e.target.value)}
                className={`form-input ${errors.numero_cuenta_emisora ? 'input-error' : ''}`}
                placeholder="Número de cuenta"
                disabled={loading}
              />
              {errors.numero_cuenta_emisora && <span className="error-text">{errors.numero_cuenta_emisora}</span>}
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="fecha_emision">Fecha de emisión <span className="required">*</span></label>
                <input
                  id="fecha_emision"
                  type="date"
                  value={formData.fecha_emision}
                  onChange={(e) => handleChange('fecha_emision', e.target.value)}
                  className={`form-input ${errors.fecha_emision ? 'input-error' : ''}`}
                  disabled={loading}
                />
                {errors.fecha_emision && <span className="error-text">{errors.fecha_emision}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="diferido">Diferido <span className="required">*</span></label>
                <select
                  id="diferido"
                  value={formData.diferido ? 'true' : 'false'}
                  onChange={(e) => handleChange('diferido', e.target.value === 'true')}
                  className="form-input"
                  disabled={loading}
                >
                  <option value="false">No</option>
                  <option value="true">Sí</option>
                </select>
              </div>
            </div>
            {formData.diferido && (
              <div className="form-group">
                <label htmlFor="fecha_cobro">Fecha de cobro <span className="required">*</span></label>
                <input
                  id="fecha_cobro"
                  type="date"
                  value={formData.fecha_cobro}
                  onChange={(e) => handleChange('fecha_cobro', e.target.value)}
                  className={`form-input ${errors.fecha_cobro ? 'input-error' : ''}`}
                  disabled={loading}
                />
                {errors.fecha_cobro && <span className="error-text">{errors.fecha_cobro}</span>}
              </div>
            )}
            <div className="form-group">
              <label htmlFor="cobrador">Cobrador</label>
              <input
                id="cobrador"
                type="text"
                value={formData.cobrador}
                onChange={(e) => handleChange('cobrador', e.target.value)}
                className="form-input"
                placeholder="Nombre del cobrador (opcional)"
                disabled={loading}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="moneda">Moneda</label>
                <select
                  id="moneda"
                  value={formData.moneda}
                  onChange={(e) => handleChange('moneda', e.target.value)}
                  className="form-input"
                  disabled={loading}
                >
                  <option value="ARS">ARS</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="monto">Monto <span className="required">*</span></label>
                <input
                  id="monto"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.monto}
                  onChange={(e) => handleChange('monto', e.target.value)}
                  className={`form-input ${errors.monto ? 'input-error' : ''}`}
                  placeholder={formData.moneda === 'USD' ? '0.00' : '0'}
                  disabled={loading}
                />
                {errors.monto && <span className="error-text">{errors.monto}</span>}
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="archivo">Archivo (opcional)</label>
              <div className="file-input-wrap">
                <input
                  id="archivo"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => handleChange('archivo', e.target.files?.[0] ?? null)}
                  className="form-input"
                  disabled={loading}
                />
                <p className="file-hint">PDF o imagen (JPG, PNG)</p>
              </div>
            </div>
            <div className="form-actions">
              <button type="button" onClick={onClose} className="btn-cancel" disabled={loading}>
                Cancelar
              </button>
              <button type="submit" className="btn-submit" disabled={loading}>
                {loading ? 'Guardando...' : 'Crear cheque'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
