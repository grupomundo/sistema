import { FiX, FiAlertTriangle } from 'react-icons/fi';
import './ChequesDelete.css';

function formatMonto(monto, moneda) {
  if (monto == null || monto === '') return '—';
  const num = Number(monto);
  if (Number.isNaN(num)) return '—';
  return moneda === 'USD'
    ? `USD ${num.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `$ ${num.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ChequesDelete({ cheque, onClose, onConfirm, loading }) {
  if (!cheque) return null;

  return (
    <div className="cheques-delete">
      <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()} role="presentation">
        <div className="modal-content" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h2>Confirmar eliminación</h2>
            <button type="button" onClick={onClose} className="btn-close" disabled={loading}>
              <FiX />
            </button>
          </div>
          <div className="delete-content">
            <div className="delete-icon">
              <FiAlertTriangle />
            </div>
            <h3>¿Estás seguro de que querés eliminar este cheque?</h3>
            <div className="delete-cheque-info">
              <p><strong>Emisor:</strong> {cheque.emisor || 'N/A'}</p>
              <p><strong>Entidad:</strong> {cheque.entidad_emisora || 'N/A'}</p>
              <p><strong>Monto:</strong> {formatMonto(cheque.monto, cheque.moneda)}</p>
              {cheque.sucursal && (
                <p><strong>Sucursal:</strong> {cheque.sucursal.nombre ?? cheque.id_sucursal}</p>
              )}
            </div>
            <p className="delete-warning">
              Esta acción no se puede deshacer. El cheque será eliminado permanentemente.
            </p>
          </div>
          <div className="form-actions">
            <button type="button" onClick={onClose} className="btn-cancel" disabled={loading}>
              Cancelar
            </button>
            <button type="button" onClick={onConfirm} className="btn-delete-confirm" disabled={loading}>
              {loading ? 'Eliminando...' : 'Sí, eliminar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
