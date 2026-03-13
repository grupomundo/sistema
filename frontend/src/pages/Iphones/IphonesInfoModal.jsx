import { FiX } from 'react-icons/fi';
import './IphonesInfoModal.css';

const formatIMEI = (value) => {
  if (!value) return '';
  const numbers = value.replace(/\D/g, '');
  const limited = numbers.slice(0, 15);
  if (limited.length <= 2) return limited;
  if (limited.length <= 8) return `${limited.slice(0, 2)} ${limited.slice(2)}`;
  if (limited.length <= 14) return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8)}`;
  return `${limited.slice(0, 2)} ${limited.slice(2, 8)} ${limited.slice(8, 14)} ${limited.slice(14)}`;
};

const InfoRow = ({ label, value, hideIfEmpty = true }) => {
  const isEmpty = value === null || value === undefined || String(value).trim() === '';
  if (hideIfEmpty && isEmpty) return null;
  return (
    <div className="iphone-info-modal-row">
      <span className="iphone-info-modal-label">{label}</span>
      <span className="iphone-info-modal-value">{isEmpty ? '—' : value}</span>
    </div>
  );
};

export default function IphonesInfoModal({ iphone, onClose }) {
  if (!iphone) return null;

  const fechaIngreso = iphone.fecha_ingreso
    ? new Date(iphone.fecha_ingreso).toLocaleDateString('es-AR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      })
    : null;

  return (
    <div className="modal-overlay iphone-info-modal-overlay" onClick={onClose}>
      <div className="modal-content iphone-info-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="iphone-info-modal-header">
          <h2>Información del equipo</h2>
          <button type="button" onClick={onClose} className="btn-close" aria-label="Cerrar">
            <FiX />
          </button>
        </div>
        <div className="iphone-info-modal-body">
          <div className="iphone-info-modal-block">
            <h3 className="iphone-info-modal-block-title">{iphone.modelo || 'iPhone'}</h3>
            {iphone.color && (
              <p className="iphone-info-modal-subtitle">{iphone.color}</p>
            )}
          </div>

          <div className="iphone-info-modal-block">
            <h4 className="iphone-info-modal-section">Datos del equipo</h4>
            <InfoRow label="Modelo" value={iphone.modelo} />
            <InfoRow label="Color" value={iphone.color} />
            <InfoRow label="Almacenamiento" value={iphone.almacenamiento} />
            <InfoRow label="Condición" value={iphone.usado_sellado} />
            <InfoRow label="Estado de batería" value={iphone.bateria ? `${iphone.bateria}%` : iphone.bateria} />
            <InfoRow label="IMEI" value={iphone.imei ? formatIMEI(iphone.imei) : null} />
            <InfoRow label="Estado" value={iphone.estado} />
          </div>

          <div className="iphone-info-modal-block">
            <h4 className="iphone-info-modal-section">Ubicación y origen</h4>
            <InfoRow label="Ubicación" value={iphone.ubicacion} />
            <InfoRow label="Proveedor" value={iphone.proveedor ?? ''} hideIfEmpty={false} />
          </div>

          <div className="iphone-info-modal-block">
            <h4 className="iphone-info-modal-section">Otros</h4>
            <InfoRow label="Fecha de ingreso" value={fechaIngreso} />
            <InfoRow
              label="Precio USD"
              value={
                iphone.precio_usd !== null && iphone.precio_usd !== undefined
                  ? `$${Number(iphone.precio_usd).toFixed(2)}`
                  : null
              }
            />
            <InfoRow label="Detalles" value={iphone.detalles} hideIfEmpty={false} />
          </div>
        </div>
        <div className="iphone-info-modal-actions">
          <button type="button" onClick={onClose} className="btn-cancel">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
