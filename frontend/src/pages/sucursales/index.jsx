import { useEffect, useMemo, useState, useRef } from 'react';
import {
  FiAlertTriangle,
  FiEdit2,
  FiMapPin,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { sucursalService } from '../../services/sucursalService.js';
import './Sucursales.css';

const initialFormState = {
  nombre: '',
  direccion: '',
};

export default function SucursalesListPage() {
  const [sucursales, setSucursales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const scrollRestoreRef = useRef({ pending: false, y: 0 });
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSucursal, setSelectedSucursal] = useState(null);
  const [formData, setFormData] = useState(initialFormState);
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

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

  const loadSucursales = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await sucursalService.getAll();
      setSucursales(data);
    } catch (err) {
      setError(err?.message || 'No se pudieron cargar las sucursales.');
    } finally {
      setLoading(false);
      restoreScrollIfNeeded();
    }
  };

  useEffect(() => {
    loadSucursales();
  }, []);

  const filteredSucursales = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return sucursales;
    return sucursales.filter((sucursal) => {
      const idMatch = String(sucursal.id_sucursal ?? '').toLowerCase().includes(term);
      const nameMatch = (sucursal.nombre || '').toLowerCase().includes(term);
      const addressMatch = (sucursal.direccion || '').toLowerCase().includes(term);
      return idMatch || nameMatch || addressMatch;
    });
  }, [search, sucursales]);

  const openCreateModal = () => {
    setModalMode('create');
    setFormData(initialFormState);
    setFormErrors({});
    setSelectedSucursal(null);
    setModalOpen(true);
  };

  const openEditModal = (sucursal) => {
    setModalMode('edit');
    setSelectedSucursal(sucursal);
    setFormData({
      nombre: sucursal?.nombre || '',
      direccion: sucursal?.direccion || '',
    });
    setFormErrors({});
    setModalOpen(true);
  };

  const openDeleteModal = (sucursal) => {
    setModalMode('delete');
    setSelectedSucursal(sucursal);
    setFormErrors({});
    setModalOpen(true);
  };

  const closeModal = (force = false) => {
    if (submitting && !force) return;
    setModalOpen(false);
    setModalMode(null);
    setSelectedSucursal(null);
    setFormData(initialFormState);
    setFormErrors({});
  };

  const validateForm = () => {
    const nextErrors = {};
    if (!formData.nombre.trim()) {
      nextErrors.nombre = 'El nombre es obligatorio';
    }
    return nextErrors;
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFormSubmit = async (event) => {
    event.preventDefault();
    if (modalMode === 'delete') return;

    const validation = validateForm();
    setFormErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const payload = {
        nombre: formData.nombre.trim(),
        direccion: formData.direccion.trim() || null,
      };

      if (modalMode === 'create') {
        await sucursalService.create(payload);
        window.alert('Sucursal creada correctamente');
      } else if (modalMode === 'edit' && selectedSucursal) {
        rememberScroll();
        await sucursalService.update(selectedSucursal.id_sucursal, payload);
        window.alert('Sucursal actualizada correctamente');
      }
      await loadSucursales();
      closeModal(true);
    } catch (err) {
      window.alert(err?.message || 'Ocurrió un error al guardar la sucursal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!selectedSucursal) return;
    setSubmitting(true);
    try {
      rememberScroll();
      await sucursalService.remove(selectedSucursal.id_sucursal);
      window.alert('Sucursal eliminada correctamente');
      await loadSucursales();
      closeModal(true);
    } catch (err) {
      window.alert(err?.message || 'Ocurrió un error al eliminar la sucursal.');
    } finally {
      setSubmitting(false);
    }
  };

  const emptyMessage = search.trim()
    ? 'No se encontraron sucursales que coincidan con tu búsqueda.'
    : 'Todavía no hay sucursales registradas.';

  return (
    <section className="sucursales-page">
      <header className="sucursales-header">
        <div className="sucursales-title">
          <span className="sucursales-logo" aria-hidden>
            <FiMapPin />
          </span>
          <div>
            <h1>Gestión de sucursales</h1>
            <p className="sucursales-subtitle">Centralizá todas tus sedes en un solo lugar.</p>
          </div>
        </div>

        <div className="sucursales-actions">
          <button
            type="button"
            className="sucursales-btn sucursales-btn-ghost"
            onClick={loadSucursales}
            disabled={loading}
          >
            <FiRefreshCw aria-hidden />
            Actualizar
          </button>
          <button type="button" className="sucursales-btn sucursales-btn-primary" onClick={openCreateModal}>
            <FiPlus aria-hidden />
          Nueva sucursal
          </button>
        </div>
      </header>

      <div className="sucursales-toolbar">
        <label className="sucursales-search" htmlFor="sucursales-search">
          <FiSearch aria-hidden />
          <input
            id="sucursales-search"
            type="search"
            placeholder="Buscar por nombre, dirección o ID..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <span className="sucursales-chip">
          {filteredSucursales.length} {filteredSucursales.length === 1 ? 'sucursal' : 'sucursales'}
        </span>
      </div>

      {loading && (
        <div className="sucursales-state" role="status">
          <span className="sucursales-spinner" aria-hidden />
          <p>Cargando sucursales...</p>
        </div>
      )}

      {!loading && error && (
        <div className="sucursales-state sucursales-state-error" role="alert">
          <p>{error}</p>
          <button type="button" className="sucursales-btn sucursales-btn-primary" onClick={loadSucursales}>
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="sucursales-table-wrapper">
          <table className="sucursales-table">
            <thead>
              <tr>
                <th>Sucursal</th>
                <th>Dirección</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredSucursales.length === 0 && (
                <tr>
                  <td className="sucursales-empty-row" colSpan={3}>
                    {emptyMessage}
                  </td>
                </tr>
              )}
              {filteredSucursales.map((sucursal) => (
                <tr key={sucursal.id_sucursal}>
                  <td>
                    <div className="sucursales-name">
                      <strong>{sucursal.nombre}</strong>
                      <span>ID {sucursal.id_sucursal}</span>
                    </div>
                  </td>
                  <td>
                    <span className="sucursales-address">
                      <FiMapPin aria-hidden />
                      {sucursal.direccion || 'Sin datos disponibles'}
                    </span>
                  </td>
                  <td className="sucursales-row-actions">
                    <button
                      type="button"
                      className="sucursales-action-btn"
                      onClick={() => openEditModal(sucursal)}
                    >
                      <FiEdit2 aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="sucursales-action-btn danger"
                      onClick={() => openDeleteModal(sucursal)}
                    >
                      <FiTrash2 aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="sucursales-modal-overlay" role="dialog" aria-modal="true">
          <div
            className={`sucursales-modal ${modalMode === 'delete' ? 'sucursales-modal-sm' : ''}`}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="sucursales-modal-header">
              <div>
                <p className="sucursales-eyebrow">
                  {modalMode === 'create'
                    ? 'Nueva sucursal'
                    : modalMode === 'edit'
                      ? 'Editar sucursal'
                      : 'Eliminar sucursal'}
                </p>
                <h2>
                  {modalMode === 'create'
                    ? 'Agregar sucursal'
                    : modalMode === 'edit'
                      ? selectedSucursal?.nombre
                      : 'Confirmar eliminación'}
                </h2>
                <p className="sucursales-subtitle">
                  {modalMode === 'delete'
                    ? 'Esta acción no se puede deshacer.'
                    : 'Completá los datos para mantener la información actualizada.'}
                </p>
              </div>
              <button
                type="button"
                className="sucursales-modal-close"
                onClick={() => closeModal()}
                aria-label="Cerrar modal"
              >
                <FiX aria-hidden />
              </button>
            </header>

            {modalMode !== 'delete' && (
              <form className="sucursales-form" onSubmit={handleFormSubmit}>
                <label>
                  Nombre
                  <input
                    type="text"
                    name="nombre"
                    placeholder="Sucursal central, Palermo..."
                    value={formData.nombre}
                    onChange={handleFormChange}
                  />
                  {formErrors.nombre && <span className="sucursales-field-error">{formErrors.nombre}</span>}
                </label>

                <label>
                  Dirección
                  <textarea
                    name="direccion"
                    rows={3}
                    placeholder="Domicilio, referencias o notas"
                    value={formData.direccion}
                    onChange={handleFormChange}
                  />
                </label>

                <div className="sucursales-modal-footer">
                  <button type="button" className="sucursales-btn sucursales-btn-ghost" onClick={() => closeModal()}>
                    Cancelar
                  </button>
                  <button type="submit" className="sucursales-btn sucursales-btn-primary" disabled={submitting}>
                    {submitting ? 'Guardando...' : modalMode === 'create' ? 'Crear sucursal' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            )}

            {modalMode === 'delete' && (
              <div className="sucursales-modal-body">
                <div className="sucursales-delete-icon">
                  <FiAlertTriangle aria-hidden />
                </div>
                <p>
                  ¿Confirmás eliminar la sucursal <strong>{selectedSucursal?.nombre}</strong>?
                </p>
                <div className="sucursales-modal-footer">
                  <button type="button" className="sucursales-btn sucursales-btn-ghost" onClick={() => closeModal()}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="sucursales-btn sucursales-btn-danger"
                    onClick={handleDeleteSubmit}
                    disabled={submitting}
                  >
                    {submitting ? 'Eliminando...' : 'Eliminar'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

