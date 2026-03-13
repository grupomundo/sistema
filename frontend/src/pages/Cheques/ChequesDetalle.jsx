import { FiX, FiEdit2, FiFile } from 'react-icons/fi';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import './ChequesList.css';

export default function ChequesDetalle({ cheque, onClose, onEdit, onVerArchivo, formatDate, formatMonto }) {
  const { toast, hideToast } = useToast();

  if (!cheque) return null;

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '520px' }}
      >
        <div className="modal-header">
          <h2>Detalle del cheque</h2>
          <button type="button" onClick={onClose} className="btn-close">
            <FiX />
          </button>
        </div>
        <div className="delete-content" style={{ textAlign: 'left' }}>
          <div className="delete-cheque-info">
            <p><strong>Emisor:</strong> {cheque.emisor || '—'}</p>
            <p><strong>Nº cuenta emisora:</strong> {cheque.numero_cuenta_emisora || '—'}</p>
            <p><strong>Entidad emisora:</strong> {cheque.entidad_emisora || '—'}</p>
            <p><strong>Fecha emisión:</strong> {formatDate(cheque.fecha_emision)}</p>
            <p><strong>Diferido:</strong> {cheque.diferido ? 'Sí' : 'No'}</p>
            {cheque.diferido && (
              <p><strong>Fecha cobro:</strong> {formatDate(cheque.fecha_cobro)}</p>
            )}
            {cheque.cobrador && (
              <p><strong>Cobrador:</strong> {cheque.cobrador}</p>
            )}
            <p><strong>Moneda:</strong> {cheque.moneda || 'ARS'}</p>
            <p><strong>Monto:</strong> {formatMonto(cheque.monto, cheque.moneda)}</p>
            {cheque.sucursal && (
              <p><strong>Sucursal:</strong> {cheque.sucursal.nombre ?? cheque.id_sucursal}</p>
            )}
            {cheque.archivo && (
              <p><strong>Archivo:</strong> adjunto</p>
            )}
          </div>
        </div>
        <div className="cheques-detalle-actions">
          <button type="button" onClick={onClose} className="btn-cancel">
            Cerrar
          </button>
          {cheque.archivo && onVerArchivo && (
            <button
              type="button"
              onClick={() => onVerArchivo(cheque.archivo)}
              className="btn-action btn-archivo"
            >
              <FiFile /> Ver archivo
            </button>
          )}
          <button type="button" onClick={onEdit} className="btn-submit">
            <FiEdit2 /> Editar
          </button>
        </div>
      </div>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          duration={toast.duration}
          onClose={hideToast}
        />
      )}
    </div>
  );
}
