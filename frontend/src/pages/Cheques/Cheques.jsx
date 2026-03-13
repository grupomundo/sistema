import { useState, useEffect, useCallback, useRef } from 'react';
import { FiCreditCard, FiPlus, FiRefreshCw } from 'react-icons/fi';
import chequesService from '../../services/chequesService';
import { sucursalService } from '../../services/sucursalService';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import ChequesList from './ChequesList';
import ChequesCreate from './ChequesCreate';
import ChequesEdit from './ChequesEdit';
import ChequesDelete from './ChequesDelete';
import './Cheques.css';

export default function Cheques() {
  const { user, sucursalId } = useAuth();
  const isAdmin = user?.rol === 'admin' || user?.rol === 'superadmin';
  const { toast, showSuccess, showError, hideToast } = useToast();
  const [cheques, setCheques] = useState([]);
  const [sucursales, setSucursales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const scrollRestoreRef = useRef({ pending: false, y: 0 });

  const [mostrarCrear, setMostrarCrear] = useState(false);
  const [chequeEditando, setChequeEditando] = useState(null);
  const [chequeEliminando, setChequeEliminando] = useState(null);

  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const restoreScrollIfNeeded = () => {
    if (!scrollRestoreRef.current.pending) return;
    const { y } = scrollRestoreRef.current;
    scrollRestoreRef.current = { pending: false, y: 0 };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: y, left: 0, behavior: 'auto' });
      });
    });
  };

  const rememberScroll = () => {
    scrollRestoreRef.current = { pending: true, y: window.scrollY };
  };

  const loadCheques = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {};
      if (isAdmin) {
        // El backend aplica filtro por sucursal según rol; no enviamos id_sucursal para traer todos y filtrar en UI, o enviamos para filtrar en backend
        // Según NOTAS: Admin puede filtrar con ?id_sucursal=; no admin retorna solo de su sucursal. Así que getAll() sin params para admin trae todos.
      }
      const data = await chequesService.getAll(params);
      setCheques(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message ?? 'Error al cargar cheques');
      console.error('Error al cargar cheques:', err);
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  }, [isAdmin]);

  const loadSucursales = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const list = await sucursalService.getAll();
      setSucursales(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error al cargar sucursales:', err);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadCheques();
  }, [loadCheques]);

  useEffect(() => {
    loadSucursales();
  }, [loadSucursales]);

  const handleAbrirCrear = () => setMostrarCrear(true);
  const handleCerrarCrear = () => setMostrarCrear(false);

  const handleCrear = async (payload) => {
    try {
      setCreando(true);
      await chequesService.create(payload);
      handleCerrarCrear();
      await loadCheques();
      showSuccess('Cheque creado correctamente');
    } catch (err) {
      console.error('Error al crear cheque:', err);
      showError(err?.message ?? 'Error al crear el cheque');
      throw err;
    } finally {
      setCreando(false);
    }
  };

  const handleAbrirEditar = (id) => setChequeEditando(id);
  const handleCerrarEditar = () => setChequeEditando(null);

  const handleEditar = async (id, payload, options = {}) => {
    try {
      rememberScroll();
      setEditando(true);
      await chequesService.update(id, payload, options);
      handleCerrarEditar();
      await loadCheques();
      showSuccess('Cheque actualizado correctamente');
    } catch (err) {
      console.error('Error al actualizar cheque:', err);
      showError(err?.message ?? 'Error al actualizar el cheque');
      throw err;
    } finally {
      setEditando(false);
    }
  };

  const handleAbrirEliminar = (cheque) => setChequeEliminando(cheque);
  const handleCerrarEliminar = () => setChequeEliminando(null);

  const handleEliminar = async () => {
    if (!chequeEliminando) return;
    try {
      rememberScroll();
      setEliminando(true);
      await chequesService.remove(chequeEliminando.id_cheque ?? chequeEliminando.id);
      handleCerrarEliminar();
      await loadCheques();
      showSuccess('Cheque eliminado correctamente');
    } catch (err) {
      console.error('Error al eliminar cheque:', err);
      showError(err?.message ?? 'Error al eliminar el cheque');
    } finally {
      setEliminando(false);
    }
  };

  return (
    <div className="cheques-page">
      <div className="page-header">
        <div className="page-header-title">
          <h1>
            <FiCreditCard className="page-icon" />
            Cheques
          </h1>
          <p className="page-subtitle">Gestión de cheques recibidos en el negocio</p>
        </div>
        <div className="header-actions">
          <button type="button" onClick={loadCheques} className="btn-refresh" disabled={loading}>
            <FiRefreshCw className={loading ? 'spinning' : ''} />
            Actualizar
          </button>
          <button type="button" onClick={handleAbrirCrear} className="btn-primary">
            <FiPlus />
            Nuevo cheque
          </button>
        </div>
      </div>

      <ChequesList
        cheques={cheques}
        loading={loading}
        error={error}
        onEdit={handleAbrirEditar}
        onDelete={handleAbrirEliminar}
        onRefresh={loadCheques}
        sucursales={sucursales}
        isAdmin={isAdmin}
      />

      {mostrarCrear && (
        <ChequesCreate
          onClose={handleCerrarCrear}
          onSubmit={handleCrear}
          loading={creando}
        />
      )}

      {chequeEditando && (
        <ChequesEdit
          chequeId={chequeEditando}
          onClose={handleCerrarEditar}
          onSubmit={handleEditar}
          loading={editando}
        />
      )}

      {chequeEliminando && (
        <ChequesDelete
          cheque={chequeEliminando}
          onClose={handleCerrarEliminar}
          onConfirm={handleEliminar}
          loading={eliminando}
        />
      )}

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
