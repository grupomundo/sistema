import { FiX, FiAlertTriangle } from 'react-icons/fi';
import '../Iphones/IphonesDelete.css';

const formatIMEI = (value) => {
  if (!value) return '';
  const numbers = value.replace(/\D/g, '');
  const limited = numbers.slice(0, 15);
  if (limited.length <= 2) return limited;
  if (limited.length <= 8) return `${limited.slice(0, 2)} ${limited.slice(2)}`;
  if (limited.length <= 14) return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
  return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
};

export default function ServicioTecnicoDelete({ servicio, onClose, onConfirm, loading }) {
  if (!servicio) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-delete" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Confirmar Eliminación</h2>
          <button onClick={onClose} className="btn-close" disabled={loading}>
            <FiX />
          </button>
        </div>
        <div className="delete-content">
          <div className="delete-icon">
            <FiAlertTriangle />
          </div>
          <h3>¿Estás seguro que querés eliminar este registro?</h3>
          <div className="delete-iphone-info">
            <p><strong>Modelo:</strong> {servicio.modelo || 'N/A'}</p>
            {servicio.color && <p><strong>Color:</strong> {servicio.color}</p>}
            {servicio.almacenamiento && <p><strong>Almacenamiento:</strong> {servicio.almacenamiento}</p>}
            {servicio.estado && <p><strong>Estado:</strong> {servicio.estado}</p>}
            {servicio.imei && <p><strong>IMEI:</strong> {formatIMEI(servicio.imei)}</p>}
            {servicio.costo_trabajo !== null && servicio.costo_trabajo !== undefined && (
              <p><strong>Costo:</strong> ${Number(servicio.costo_trabajo).toFixed(2)}</p>
            )}
          </div>
          <p className="delete-warning">
            Esta acción no se puede deshacer. El registro será eliminado permanentemente.
          </p>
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
            type="button"
            onClick={onConfirm}
            className="btn-delete-confirm"
            disabled={loading}
          >
            {loading ? 'Eliminando...' : 'Sí, Eliminar'}
          </button>
        </div>
      </div>
    </div>
  );
}
