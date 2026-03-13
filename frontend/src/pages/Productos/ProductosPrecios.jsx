import { useState, useEffect } from 'react';
import { FiX, FiDollarSign } from 'react-icons/fi';
import productosService from '../../services/productosService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import './ProductosPrecios.css';

export default function ProductosPrecios({ productoId, productoNombre, onClose, onUpdate, onSuccess, onError }) {
  const { sucursalNombre, sucursalId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [formData, setFormData] = useState({
    precio_venta: '',
    moneda: 'ARS',
  });
  const [historial, setHistorial] = useState([]);

  useEffect(() => {
    loadData();
  }, [productoId, sucursalId]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const precios = await productosService.getPrecios(productoId);
      setHistorial(Array.isArray(precios) ? precios : []);
      // Buscar precio de la sucursal actual, o el primer precio válido (no null) de otra sucursal
      const precioSucursal =
        precios.find((p) => p.id_sucursal === sucursalId && p.precio_venta !== null) ??
        precios.find((p) => p.precio_venta !== null && p.precio_venta !== undefined) ??
        {};
      setFormData({
        precio_venta: precioSucursal?.precio_venta?.toString() || '',
        moneda: precioSucursal?.moneda || 'ARS',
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

      await productosService.savePrecio(productoId, {
        id_sucursal: sucursalId,
        precio_venta: formData.precio_venta ? parseFloat(formData.precio_venta) : null,
        moneda: formData.moneda,
      });

      if (onUpdate) {
        await onUpdate();
      }

      await loadData();
      onSuccess?.('Precio actualizado correctamente');
      onClose();
    } catch (err) {
      setError(err.message || 'Error al actualizar precios');
      console.error('Error al actualizar precios:', err);
      onError?.(err.message || 'Error desconocido al actualizar el precio');
    } finally {
      setSaving(false);
    }
  };

  const formatearPrecio = (valor) =>
    new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(valor);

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

  const historialOrdenado = [...historial].sort((a, b) => {
    const aDate = a.fecha_actualizacion ? new Date(a.fecha_actualizacion).getTime() : 0;
    const bDate = b.fecha_actualizacion ? new Date(b.fecha_actualizacion).getTime() : 0;
    return bDate - aDate;
  });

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
          <div className="producto-info-header">
            <h3>{productoNombre}</h3>
            <p className="producto-subtitle">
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
              <label htmlFor="producto-precio-venta">Precio de Venta</label>
              <div className="precio-input-wrapper">
                <span className="precio-symbol">
                  {formData.moneda === 'USD' ? 'US$' : '$'}
                </span>
                <input
                  id="producto-precio-venta"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.precio_venta}
                  onChange={(e) => handleChange('precio_venta', e.target.value)}
                  className="form-input precio-input"
                  placeholder="0.00"
                  disabled={saving}
                />
              </div>
            </div>

            <div className="precio-sucursal-form">
              <label htmlFor="producto-moneda">Moneda</label>
              <select
                id="producto-moneda"
                value={formData.moneda}
                onChange={(e) => handleChange('moneda', e.target.value)}
                className="form-input"
                disabled={saving}
              >
                <option value="ARS">ARS</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <div className="form-actions">
              <button
                type="button"
                onClick={onClose}
                className="btn-cancel"
                disabled={saving}
              >
                Cancelar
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
              <h4>Historial reciente</h4>
              <ul>
                {historialOrdenado.map((precio) => (
                  <li key={`${precio.id_sucursal}-${precio.fecha_actualizacion || 'sin-fecha'}`}>
                    <span>
                      Sucursal #{precio.id_sucursal} — {precio.moneda || 'ARS'} $
                      {precio.precio_venta !== null && precio.precio_venta !== undefined
                        ? formatearPrecio(precio.precio_venta)
                        : '0'}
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

