import { useState, useEffect, useCallback, useRef } from 'react';
import { FiX, FiSend, FiTrash2, FiLoader, FiMessageSquare } from 'react-icons/fi';
import { garantiasService } from '../../services/garantiasService';
import './GarantiaNotasModal.css';

export default function GarantiaNotasModal({ garantia, onClose }) {
  const [notas, setNotas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nuevaNota, setNuevaNota] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [eliminando, setEliminando] = useState(null);
  const [error, setError] = useState(null);
  const textareaRef = useRef(null);
  const listRef = useRef(null);

  const idGarantia = garantia?.id_garantia ?? garantia?.id;

  const loadNotas = useCallback(async () => {
    if (!idGarantia) return;
    try {
      setLoading(true);
      setError(null);
      const data = await garantiasService.getNotas(idGarantia);
      setNotas(data);
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar las notas');
    } finally {
      setLoading(false);
    }
  }, [idGarantia]);

  useEffect(() => {
    loadNotas();
  }, [loadNotas]);

  const handleAgregar = useCallback(async () => {
    const texto = nuevaNota.trim();
    if (!texto || !idGarantia) return;
    setEnviando(true);
    setError(null);
    try {
      const data = await garantiasService.addNota(idGarantia, texto);
      setNotas(data);
      setNuevaNota('');
      textareaRef.current?.focus();
    } catch (err) {
      setError(err?.message || 'No se pudo agregar la nota');
    } finally {
      setEnviando(false);
    }
  }, [idGarantia, nuevaNota]);

  const handleEliminar = useCallback(async (id_nota) => {
    if (!idGarantia) return;
    setEliminando(id_nota);
    setError(null);
    try {
      await garantiasService.deleteNota(idGarantia, id_nota);
      setNotas(prev => prev.filter(n => n.id_nota !== id_nota));
    } catch (err) {
      setError(err?.message || 'No se pudo eliminar la nota');
    } finally {
      setEliminando(null);
    }
  }, [idGarantia]);

  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAgregar();
    }
  }, [handleAgregar]);

  const formatFecha = (fecha) => {
    if (!fecha) return '';
    const d = new Date(fecha);
    return d.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="garantia-preview-overlay" onClick={onClose}>
      <div className="garantia-notas-modal" onClick={e => e.stopPropagation()}>
        <div className="garantia-preview-header">
          <h3>
            <FiMessageSquare style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
            Notas — Garantía #{idGarantia}
          </h3>
          <button type="button" className="btn-close" onClick={onClose} aria-label="Cerrar">
            <FiX />
          </button>
        </div>

        <div className="garantia-notas-body">
          {error && (
            <div className="garantia-notas-error">{error}</div>
          )}

          <div className="garantia-notas-list" ref={listRef}>
            {loading ? (
              <div className="garantia-notas-loading">
                <FiLoader className="spinning" />
                Cargando notas...
              </div>
            ) : notas.length === 0 ? (
              <div className="garantia-notas-empty">
                <FiMessageSquare className="garantia-notas-empty-icon" />
                <p>No hay notas registradas</p>
                <p className="garantia-notas-empty-sub">Agregá la primera nota para esta garantía</p>
              </div>
            ) : (
              notas.map(nota => (
                <div key={nota.id_nota} className="garantia-nota-item">
                  <div className="garantia-nota-header">
                    <span className="garantia-nota-usuario">
                      {nota.usuario_nombre || 'Sistema'}
                    </span>
                    <span className="garantia-nota-fecha">
                      {formatFecha(nota.fecha)}
                    </span>
                  </div>
                  <div className="garantia-nota-texto">{nota.nota}</div>
                  <button
                    type="button"
                    className="garantia-nota-delete"
                    onClick={() => handleEliminar(nota.id_nota)}
                    disabled={eliminando === nota.id_nota}
                    title="Eliminar nota"
                  >
                    {eliminando === nota.id_nota ? <FiLoader className="spinning" /> : <FiTrash2 />}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="garantia-notas-input-area">
            <textarea
              ref={textareaRef}
              rows="2"
              className="garantia-notas-textarea"
              value={nuevaNota}
              onChange={e => setNuevaNota(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribir una nota..."
              disabled={enviando}
            />
            <button
              type="button"
              className="garantia-notas-send"
              onClick={handleAgregar}
              disabled={enviando || !nuevaNota.trim()}
              title="Agregar nota"
            >
              {enviando ? <FiLoader className="spinning" /> : <FiSend />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
