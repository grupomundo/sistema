import { useMemo, useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import chequesService from '../../services/chequesService';
import './ChequesForm.css';

export default function ChequesEdit({ chequeId, onClose, onSubmit, loading: externalLoading }) {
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
    archivoRemover: false,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    loadCheque();
  }, [chequeId]);

  const loadCheque = async () => {
    try {
      setLoading(true);
      setError(null);
      const cheque = await chequesService.getById(chequeId);
      setFormData({
        emisor: cheque?.emisor ?? '',
        numero_cuenta_emisora: cheque?.numero_cuenta_emisora ?? '',
        entidad_emisora: cheque?.entidad_emisora ?? '',
        fecha_emision: cheque?.fecha_emision ? String(cheque.fecha_emision).substring(0, 10) : today,
        diferido: Boolean(cheque?.diferido),
        fecha_cobro: cheque?.fecha_cobro ? String(cheque.fecha_cobro).substring(0, 10) : today,
        cobrador: cheque?.cobrador ?? '',
        moneda: cheque?.moneda === 'USD' ? 'USD' : 'ARS',
        monto: cheque?.monto != null ? String(cheque.monto) : '',
        archivo: null,
        archivoRemover: false,
      });
    } catch (err) {
      setError(err?.message ?? 'Error al cargar el cheque');
      console.error('Error al cargar cheque:', err);
    } finally {
      setLoading(false);
    }
  };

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
    await onSubmit(chequeId, payload, { archivoRemover: formData.archivoRemover });
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: null }));
  };

  if (loading) {
    return (
      <div className="cheques-form-page">
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Editar cheque</h2>
              <button type="button" onClick={onClose} className="btn-close">
                <FiX />
              </button>
            </div>
            <div className="loading-container">
              <div className="loading">Cargando cheque...</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="cheques-form-page">
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Editar cheque</h2>
              <button type="button" onClick={onClose} className="btn-close">
                <FiX />
              </button>
            </div>
            <div className="loading-container">
              <p className="error-text">Error: {error}</p>
              <button type="button" onClick={onClose} className="btn-cancel" style={{ marginTop: '1rem' }}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cheques-form-page">
      <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="presentation">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Editar cheque</h2>
            <button type="button" onClick={onClose} className="btn-close" disabled={externalLoading}>
              <FiX />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="cheques-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="edit-emisor">Emisor <span className="required">*</span></label>
                <input
                  id="edit-emisor"
                  type="text"
                  value={formData.emisor}
                  onChange={(e) => handleChange('emisor', e.target.value)}
                  className={`form-input ${errors.emisor ? 'input-error' : ''}`}
                  placeholder="Nombre del emisor"
                  disabled={externalLoading}
                />
                {errors.emisor && <span className="error-text">{errors.emisor}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="edit-entidad_emisora">Entidad emisora <span className="required">*</span></label>
                <input
                  id="edit-entidad_emisora"
                  type="text"
                  value={formData.entidad_emisora}
                  onChange={(e) => handleChange('entidad_emisora', e.target.value)}
                  className={`form-input ${errors.entidad_emisora ? 'input-error' : ''}`}
                  placeholder="Ej: Banco Nación"
                  disabled={externalLoading}
                />
                {errors.entidad_emisora && <span className="error-text">{errors.entidad_emisora}</span>}
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="edit-numero_cuenta_emisora">Número de cuenta emisora <span className="required">*</span></label>
              <input
                id="edit-numero_cuenta_emisora"
                type="text"
                value={formData.numero_cuenta_emisora}
                onChange={(e) => handleChange('numero_cuenta_emisora', e.target.value)}
                className={`form-input ${errors.numero_cuenta_emisora ? 'input-error' : ''}`}
                placeholder="Número de cuenta"
                disabled={externalLoading}
              />
              {errors.numero_cuenta_emisora && <span className="error-text">{errors.numero_cuenta_emisora}</span>}
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="edit-fecha_emision">Fecha de emisión <span className="required">*</span></label>
                <input
                  id="edit-fecha_emision"
                  type="date"
                  value={formData.fecha_emision}
                  onChange={(e) => handleChange('fecha_emision', e.target.value)}
                  className={`form-input ${errors.fecha_emision ? 'input-error' : ''}`}
                  disabled={externalLoading}
                />
                {errors.fecha_emision && <span className="error-text">{errors.fecha_emision}</span>}
              </div>
              <div className="form-group">
                <label htmlFor="edit-diferido">Diferido <span className="required">*</span></label>
                <select
                  id="edit-diferido"
                  value={formData.diferido ? 'true' : 'false'}
                  onChange={(e) => handleChange('diferido', e.target.value === 'true')}
                  className="form-input"
                  disabled={externalLoading}
                >
                  <option value="false">No</option>
                  <option value="true">Sí</option>
                </select>
              </div>
            </div>
            {formData.diferido && (
              <div className="form-group">
                <label htmlFor="edit-fecha_cobro">Fecha de cobro <span className="required">*</span></label>
                <input
                  id="edit-fecha_cobro"
                  type="date"
                  value={formData.fecha_cobro}
                  onChange={(e) => handleChange('fecha_cobro', e.target.value)}
                  className={`form-input ${errors.fecha_cobro ? 'input-error' : ''}`}
                  disabled={externalLoading}
                />
                {errors.fecha_cobro && <span className="error-text">{errors.fecha_cobro}</span>}
              </div>
            )}
            <div className="form-group">
              <label htmlFor="edit-cobrador">Cobrador</label>
              <input
                id="edit-cobrador"
                type="text"
                value={formData.cobrador}
                onChange={(e) => handleChange('cobrador', e.target.value)}
                className="form-input"
                placeholder="Nombre del cobrador (opcional)"
                disabled={externalLoading}
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="edit-moneda">Moneda</label>
                <select
                  id="edit-moneda"
                  value={formData.moneda}
                  onChange={(e) => handleChange('moneda', e.target.value)}
                  className="form-input"
                  disabled={externalLoading}
                >
                  <option value="ARS">ARS</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="edit-monto">Monto <span className="required">*</span></label>
                <input
                  id="edit-monto"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.monto}
                  onChange={(e) => handleChange('monto', e.target.value)}
                  className={`form-input ${errors.monto ? 'input-error' : ''}`}
                  placeholder={formData.moneda === 'USD' ? '0.00' : '0'}
                  disabled={externalLoading}
                />
                {errors.monto && <span className="error-text">{errors.monto}</span>}
              </div>
            </div>
            <div className="form-group">
              <label>Archivo</label>
              <div className="file-input-wrap">
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => handleChange('archivo', e.target.files?.[0] ?? null)}
                  className="form-input"
                  disabled={externalLoading}
                />
                <p className="file-hint">Subir nuevo archivo (opcional). Para quitar el actual, marcar abajo.</p>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
                  <input
                    type="checkbox"
                    checked={formData.archivoRemover}
                    onChange={(e) => handleChange('archivoRemover', e.target.checked)}
                    disabled={externalLoading}
                  />
                  Quitar archivo actual
                </label>
              </div>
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
    </div>
  );
}
