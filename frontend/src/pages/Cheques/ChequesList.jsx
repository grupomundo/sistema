import { useState, useMemo } from 'react';
import {
  FiEdit2,
  FiTrash2,
  FiSearch,
  FiEye,
  FiFile,
} from 'react-icons/fi';
import { useToast } from '../../hooks/useToast';
import Toast from '../../components/Toast';
import ChequesDetalle from './ChequesDetalle';
import ChequesArchivoViewer from './ChequesArchivoViewer';
import './ChequesList.css';

function formatMonto(monto, moneda) {
  if (monto == null || monto === '') return '—';
  const num = Number(monto);
  if (Number.isNaN(num)) return '—';
  return moneda === 'USD'
    ? `USD ${num.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : `$ ${num.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(str) {
  if (!str) return '—';
  try {
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? str : d.toLocaleDateString('es-AR');
  } catch {
    return str;
  }
}

export default function ChequesList({
  cheques,
  loading,
  error,
  onEdit,
  onDelete,
  onRefresh,
  sucursales = [],
  isAdmin,
}) {
  const { toast, showError, hideToast } = useToast();
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroDiferido, setFiltroDiferido] = useState('');
  const [filtroMoneda, setFiltroMoneda] = useState('');
  const [filtroSucursal, setFiltroSucursal] = useState('');
  const [filtroFechaDesde, setFiltroFechaDesde] = useState('');
  const [filtroFechaHasta, setFiltroFechaHasta] = useState('');
  const [chequeDetalle, setChequeDetalle] = useState(null);
  const [archivoParaVer, setArchivoParaVer] = useState(null);

  const chequesFiltrados = useMemo(() => {
    return cheques.filter((c) => {
      if (filtroBusqueda.trim()) {
        const q = filtroBusqueda.toLowerCase();
        const match =
          (c.emisor || '').toLowerCase().includes(q) ||
          (c.entidad_emisora || '').toLowerCase().includes(q) ||
          (c.numero_cuenta_emisora || '').toLowerCase().includes(q) ||
          (c.cobrador || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filtroDiferido !== '') {
        const diferido = filtroDiferido === 'si';
        if (c.diferido !== diferido) return false;
      }
      if (filtroMoneda && c.moneda !== filtroMoneda) return false;
      if (filtroSucursal && c.id_sucursal != null && Number(c.id_sucursal) !== Number(filtroSucursal)) return false;
      if (filtroFechaDesde && c.fecha_emision) {
        if (c.fecha_emision < filtroFechaDesde) return false;
      }
      if (filtroFechaHasta && c.fecha_emision) {
        if (c.fecha_emision > filtroFechaHasta) return false;
      }
      return true;
    });
  }, [
    cheques,
    filtroBusqueda,
    filtroDiferido,
    filtroMoneda,
    filtroSucursal,
    filtroFechaDesde,
    filtroFechaHasta,
  ]);

  const limpiarFiltros = () => {
    setFiltroBusqueda('');
    setFiltroDiferido('');
    setFiltroMoneda('');
    setFiltroSucursal('');
    setFiltroFechaDesde('');
    setFiltroFechaHasta('');
  };

  const handleVerArchivo = (archivo) => {
    if (!archivo) {
      showError('No hay archivo para ver');
      return;
    }
    setArchivoParaVer(archivo);
  };

  if (loading) {
    return <div className="loading">Cargando cheques...</div>;
  }

  if (error) {
    return <div className="error-message">❌ Error: {error}</div>;
  }

  return (
    <div className="cheques-list-container">
      <div className="cheques-search-filters">
        <div className="search-box">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Buscar por emisor, entidad, cuenta, cobrador..."
            value={filtroBusqueda}
            onChange={(e) => setFiltroBusqueda(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="cheques-filters-content">
          <div className="filter-group">
            <label>Fecha emisión desde</label>
            <input
              type="date"
              value={filtroFechaDesde}
              onChange={(e) => setFiltroFechaDesde(e.target.value)}
              className="filter-select"
              style={{ padding: '0.5rem 0.75rem' }}
            />
          </div>
          <div className="filter-group">
            <label>Fecha emisión hasta</label>
            <input
              type="date"
              value={filtroFechaHasta}
              onChange={(e) => setFiltroFechaHasta(e.target.value)}
              className="filter-select"
              style={{ padding: '0.5rem 0.75rem' }}
            />
          </div>
          <div className="filter-group">
            <label>Diferido</label>
            <select
              value={filtroDiferido}
              onChange={(e) => setFiltroDiferido(e.target.value)}
              className="filter-select"
            >
              <option value="">Todos</option>
              <option value="si">Sí</option>
              <option value="no">No</option>
            </select>
          </div>
          <div className="filter-group">
            <label>Moneda</label>
            <select
              value={filtroMoneda}
              onChange={(e) => setFiltroMoneda(e.target.value)}
              className="filter-select"
            >
              <option value="">Todas</option>
              <option value="ARS">ARS</option>
              <option value="USD">USD</option>
            </select>
          </div>
          {isAdmin && sucursales.length > 0 && (
            <div className="filter-group">
              <label>Sucursal</label>
              <select
                value={filtroSucursal}
                onChange={(e) => setFiltroSucursal(e.target.value)}
                className="filter-select"
              >
                <option value="">Todas</option>
                {sucursales.map((s) => (
                  <option key={s.id_sucursal} value={s.id_sucursal}>
                    {s.nombre || `Sucursal ${s.id_sucursal}`}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="filter-group filter-clear">
            <button type="button" onClick={limpiarFiltros} className="btn-clear-filters">
              Limpiar filtros
            </button>
          </div>
        </div>
      </div>

      <div className="cheques-table-wrap">
        <table className="cheques-table">
          <thead>
            <tr>
              <th>Emisor</th>
              <th>Entidad</th>
              <th>Fecha emisión</th>
              <th>Diferido</th>
              <th>Fecha cobro</th>
              <th>Moneda</th>
              <th>Monto</th>
              {isAdmin && <th>Sucursal</th>}
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {chequesFiltrados.length === 0 ? (
              <tr>
                <td colSpan={isAdmin ? 9 : 8} style={{ textAlign: 'center', padding: '2rem' }}>
                  No hay cheques para mostrar.
                </td>
              </tr>
            ) : (
              chequesFiltrados.map((c) => (
                <tr key={c.id_cheque}>
                  <td>{c.emisor || '—'}</td>
                  <td>{c.entidad_emisora || '—'}</td>
                  <td>{formatDate(c.fecha_emision)}</td>
                  <td>
                    <span className={`badge-diferido ${c.diferido ? 'si' : 'no'}`}>
                      {c.diferido ? 'Sí' : 'No'}
                    </span>
                  </td>
                  <td>{c.diferido ? formatDate(c.fecha_cobro) : '—'}</td>
                  <td>{c.moneda || 'ARS'}</td>
                  <td className="monto-cell">{formatMonto(c.monto, c.moneda)}</td>
                  {isAdmin && (
                    <td>{c.sucursal?.nombre ?? c.id_sucursal ?? '—'}</td>
                  )}
                  <td>
                    <div className="cell-actions">
                      <button
                        type="button"
                        className="btn-action btn-ver"
                        onClick={() => setChequeDetalle(c)}
                        title="Ver detalle"
                      >
                        <FiEye />
                      </button>
                      <button
                        type="button"
                        className="btn-action btn-edit"
                        onClick={() => onEdit(c.id_cheque)}
                        title="Editar"
                      >
                        <FiEdit2 />
                      </button>
                      {c.archivo && (
                        <button
                          type="button"
                          className="btn-action btn-archivo"
                          onClick={() => handleVerArchivo(c.archivo)}
                          title="Ver archivo"
                        >
                          <FiFile />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-action btn-delete"
                        onClick={() => onDelete(c)}
                        title="Eliminar"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {chequeDetalle && (
        <ChequesDetalle
          cheque={chequeDetalle}
          onClose={() => setChequeDetalle(null)}
          onEdit={() => {
            setChequeDetalle(null);
            onEdit(chequeDetalle.id_cheque);
          }}
          onVerArchivo={(archivo) => {
            setChequeDetalle(null);
            setArchivoParaVer(archivo);
          }}
          formatDate={formatDate}
          formatMonto={formatMonto}
        />
      )}

      {archivoParaVer && (
        <ChequesArchivoViewer
          archivo={archivoParaVer}
          onClose={() => setArchivoParaVer(null)}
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
