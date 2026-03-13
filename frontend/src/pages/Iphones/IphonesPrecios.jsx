import { useState, useEffect, useMemo } from 'react';
import { FiX, FiDollarSign } from 'react-icons/fi';
import iphonesService from '../../services/iphonesService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './IphonesPrecios.css';

export default function IphonesPrecios({ iphoneId, iphoneModelo, onClose, onUpdate }) {
  const { sucursalNombre, sucursalId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({ precio_usd: '' });
  const [historial, setHistorial] = useState([]);

  useEffect(() => {
    loadData();
  }, [iphoneId]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const precios = await iphonesService.getPrecios(iphoneId);
      setHistorial(Array.isArray(precios) ? precios : []);
      // Buscar precio de la sucursal actual, o el primer precio válido (no null) de otra sucursal
      const precioSucursal =
        precios.find((p) => p.id_sucursal === sucursalId && p.precio_usd !== null) ??
        precios.find((p) => p.precio_usd !== null && p.precio_usd !== undefined) ??
        {};
      setFormData({
        precio_usd: precioSucursal?.precio_usd?.toString() || '',
      });
    } catch (err) {
      setError(err.message || 'Error al cargar precios');
      console.error('Error al cargar precios:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError(null);

      await iphonesService.savePrecio(iphoneId, {
        id_sucursal: sucursalId,
        precio_usd: formData.precio_usd ? parseFloat(formData.precio_usd) : null,
      });

      if (onUpdate) {
        await onUpdate();
      }

      await loadData();
      alert('Precio actualizado correctamente');
      onClose();
    } catch (err) {
      setError(err.message || 'Error al actualizar precios');
      console.error('Error al actualizar precios:', err);
    } finally {
      setSaving(false);
    }
  };

  const historialOrdenado = useMemo(
    () =>
      [...historial].sort((a, b) => {
        const aDate = a.fecha_actualizacion ? new Date(a.fecha_actualizacion).getTime() : 0;
        const bDate = b.fecha_actualizacion ? new Date(b.fecha_actualizacion).getTime() : 0;
        return bDate - aDate;
      }),
    [historial]
  );

  if (loading) {
    return (
      <div className="modal-overlay">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Gestionar Precios</h2>
            <button onClick={onClose} className="btn-close">
              <FiX />
            </button>
          </div>
          <div className="loading-container">
            <div className="loading">Cargando precios...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-precios" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>
            <FiDollarSign className="modal-icon" />
            Gestionar Precios
          </h2>
          <button onClick={onClose} className="btn-close" disabled={saving}>
            <FiX />
          </button>
        </div>

        <div className="modal-body">
          <div className="iphone-info-header">
            <h3>{iphoneModelo || 'iPhone'}</h3>
            <p className="iphone-subtitle">
              Precio vigente para la sucursal {sucursalNombre}
            </p>
          </div>

          {error && (
            <div className="error-message">
              ❌ {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="precios-form">
            <div className="precio-sucursal-form">
              <label htmlFor="precio-usd">Precio USD</label>
              <div className="precio-input-wrapper">
                <span className="precio-symbol">$</span>
                <input
                  id="precio-usd"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.precio_usd}
                  onChange={(e) => handleChange('precio_usd', e.target.value)}
                  className="form-input precio-input"
                  placeholder="0.00"
                  disabled={saving}
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="button"
                onClick={onClose}
                className="btn-cancel"
                disabled={saving}
              >
                Cerrar
              </button>
              <button
                type="submit"
                className="btn-submit"
                disabled={saving}
              >
                {saving ? 'Guardando...' : 'Guardar Precio'}
              </button>
            </div>
          </form>

          {historialOrdenado.length > 0 && (
            <div className="historial-precios">
              <h4>Historial por sucursal</h4>
              <ul>
                {historialOrdenado.map((precio) => (
                  <li key={`${precio.id_sucursal}-${precio.fecha_actualizacion || 'sin-fecha'}`}>
                    <span>
                      Sucursal #{precio.id_sucursal} — ${precio.precio_usd?.toFixed(2) ?? '0.00'}
                    </span>
                    <small>
                      {precio.fecha_actualizacion
                        ? new Date(precio.fecha_actualizacion).toLocaleString('es-AR')
                        : 'Sin fecha'}
                    </small>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

