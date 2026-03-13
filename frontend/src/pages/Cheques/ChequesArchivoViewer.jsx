import { useState, useEffect, useRef } from 'react';
import { FiX } from 'react-icons/fi';
import chequesService from '../../services/chequesService';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import './ChequesArchivoViewer.css';

export default function ChequesArchivoViewer({ archivo, onClose }) {
  const { toast, showError, hideToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [blobUrl, setBlobUrl] = useState(null);
  const [mimeType, setMimeType] = useState('');
  const blobUrlRef = useRef(null);

  useEffect(() => {
    if (!archivo) return;
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setLoading(true);
    setBlobUrl(null);
    const load = async () => {
      try {
        const blob = await chequesService.getArchivoBlob(archivo);
        if (!blob) {
          showError('No se pudo cargar el archivo');
          return;
        }
        setMimeType(blob.type || '');
        const url = URL.createObjectURL(blob);
        blobUrlRef.current = url;
        setBlobUrl(url);
      } catch (err) {
        showError(err?.message || 'Error al cargar el archivo');
      } finally {
        setLoading(false);
      }
    };
    load();
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [archivo]);

  const handleClose = () => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlobUrl(null);
    onClose();
  };

  const isImage = mimeType.startsWith('image/');
  const isPdf = mimeType === 'application/pdf' || (archivo && archivo.toLowerCase().endsWith('.pdf'));

  return (
    <div className="cheques-archivo-viewer-overlay" onClick={handleClose} role="presentation">
      <div
        className="cheques-archivo-viewer-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cheques-archivo-viewer-header">
          <h2>Archivo adjunto</h2>
          <button type="button" onClick={handleClose} className="cheques-archivo-viewer-close">
            <FiX />
          </button>
        </div>
        <div className="cheques-archivo-viewer-body">
          {loading && (
            <div className="cheques-archivo-viewer-loading">Cargando archivo...</div>
          )}
          {!loading && blobUrl && isImage && (
            <img src={blobUrl} alt="Archivo del cheque" className="cheques-archivo-viewer-img" />
          )}
          {!loading && blobUrl && isPdf && (
            <iframe src={blobUrl} title="Archivo PDF" className="cheques-archivo-viewer-iframe" />
          )}
          {!loading && blobUrl && !isImage && !isPdf && (
            <div className="cheques-archivo-viewer-fallback">
              <p>Vista previa no disponible para este tipo de archivo.</p>
              <a href={blobUrl} target="_blank" rel="noopener noreferrer" className="cheques-archivo-viewer-link">
                Abrir en nueva pestaña
              </a>
            </div>
          )}
          {!loading && !blobUrl && (
            <div className="cheques-archivo-viewer-error">No se pudo cargar el archivo.</div>
          )}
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
