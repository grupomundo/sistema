import { useEffect, useMemo, useState, useCallback } from 'react';
import {
  FiDollarSign, FiCalendar, FiDownload, FiFilter, FiRefreshCw,
  FiSearch, FiTrendingDown, FiTrendingUp, FiXCircle, FiClock,
  FiCreditCard, FiArrowRight, FiX, FiCheck, FiAlertCircle,
  FiRepeat, FiMinus, FiPlus, FiLock, FiUnlock, FiChevronLeft,
  FiChevronRight, FiShoppingBag, FiEdit2, FiTrash2
} from 'react-icons/fi';
import { useSocket } from '../hooks/useSocket';
import { useAuth } from '../contexts/AuthContext.jsx';
import cajaService from '../services/cajaService';
import './Caja.css';

const toNumber = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const currSym = (m) => (m === 'USD' ? 'US$' : '$');
const fmtMonto = (n, m) => `${currSym(m)}${toNumber(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtFechaHora = (v) => {
  if (!v) return '—';
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const fmtFecha = (v) => {
  if (!v) return '—';
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const TIPO_COLORES = {
  Ingreso: { bg: 'rgba(16,185,129,0.08)', color: '#059669', border: '#10b981' },
  Egreso: { bg: 'rgba(239,68,68,0.08)', color: '#dc2626', border: '#ef4444' },
  Transferencia: { bg: 'rgba(59,130,246,0.08)', color: '#2563eb', border: '#3b82f6' },
  Gasto: { bg: 'rgba(245,158,11,0.08)', color: '#d97706', border: '#f59e0b' },
};

const getTipoDisplay = (mov) => {
  if (mov.categoria === 'Gasto') return 'Gasto';
  return mov.tipo || 'Ingreso';
};

const getTipoColor = (mov) => {
  const tipo = getTipoDisplay(mov);
  return TIPO_COLORES[tipo] || TIPO_COLORES.Ingreso;
};

/** Opciones de método de pago alineadas con el sistema de ventas */
const METODOS_PAGO_OPCIONES = [
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Transferencia', label: 'Transferencia' },
  { value: 'Tarjeta', label: 'Tarjeta (Débito/Crédito)' },
  { value: 'MercadoPago', label: 'Mercado Pago' },
  { value: 'Seña', label: 'Seña' },
  { value: 'Apertura', label: 'Apertura' },
  { value: 'Gasto', label: 'Gasto' },
  { value: 'Otro', label: 'Otro' }
];

const MODAL_TITLES = {
  'apertura-todas': 'Abrir todas las cajas',
  'cierre-todas': 'Cerrar todas las cajas',
  'editar-mov': 'Editar movimiento',
  ingreso: 'Registrar Ingreso',
  egreso: 'Registrar Egreso',
  gasto: 'Registrar Gasto',
  transferencia: 'Transferencia entre Cajas'
};

const MODAL_ICONS = {
  'apertura-todas': <FiUnlock />,
  'cierre-todas': <FiLock />,
  'editar-mov': <FiEdit2 />,
  ingreso: <FiPlus />,
  egreso: <FiMinus />,
  gasto: <FiShoppingBag />,
  transferencia: <FiRepeat />
};

export default function Caja() {
  const { sucursalId, user, sucursalNombre } = useAuth();
  const { socket, connected } = useSocket();

  const [cajas, setCajas] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('resumen');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);

  const getDefaultRango = () => {
    const hoy = new Date();
    const hace30 = new Date();
    hace30.setDate(hoy.getDate() - 29);
    const toISO = d => d.toISOString().slice(0, 10);
    return { fechaDesde: toISO(hace30), fechaHasta: toISO(hoy) };
  };
  const [filtros, setFiltros] = useState({
    ...getDefaultRango(),
    tipo: '', caja: '', metodoPago: '', texto: ''
  });
  const [paginacion, setPaginacion] = useState({ total: 0, limit: 10, offset: 0 });

  const [movimientosRecientes, setMovimientosRecientes] = useState([]);
  const [cierres, setCierres] = useState([]);
  const [cierresTotal, setCierresTotal] = useState(0);

  const [modalOp, setModalOp] = useState(null);
  const [formOp, setFormOp] = useState({});
  const [operando, setOperando] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadCajas = useCallback(async () => {
    if (!sucursalId) return;
    try {
      const data = await cajaService.getAll({ id_sucursal: sucursalId });
      setCajas(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error cajas:', err);
    }
  }, [sucursalId]);

  const buildParams = useCallback((ov = {}) => {
    const p = {
      id_sucursal: sucursalId,
      id_caja: filtros.caja || undefined,
      tipo: filtros.tipo || undefined,
      metodo_pago: filtros.metodoPago || undefined,
      texto: filtros.texto || undefined,
      desde: filtros.fechaDesde || undefined,
      hasta: filtros.fechaHasta || undefined,
      limit: paginacion.limit,
      offset: paginacion.offset,
      ...ov
    };
    Object.keys(p).forEach(k => { if (p[k] === '' || p[k] == null) delete p[k]; });
    return p;
  }, [sucursalId, filtros, paginacion.limit, paginacion.offset]);

  const loadMovimientos = useCallback(async (ov = {}) => {
    if (!sucursalId) return;
    try {
      const res = await cajaService.getMovimientos(buildParams(ov));
      setMovimientos(Array.isArray(res?.data) ? res.data : []);
      if (res?.meta) {
        setPaginacion(prev => ({
          ...prev,
          total: res.meta.total ?? prev.total,
          limit: res.meta.limit ?? prev.limit,
          offset: res.meta.offset ?? prev.offset
        }));
      }
    } catch (err) {
      console.error('Error movimientos:', err);
    }
  }, [sucursalId, buildParams]);

  const loadRecentMovimientos = useCallback(async () => {
    if (!sucursalId) return;
    try {
      const res = await cajaService.getMovimientos({ id_sucursal: sucursalId, limit: 10, offset: 0 });
      setMovimientosRecientes(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.error('Error movimientos recientes:', err);
    }
  }, [sucursalId]);

  const loadCierres = useCallback(async () => {
    if (!sucursalId) return;
    try {
      const res = await cajaService.getCierres({ id_sucursal: sucursalId, limit: 20, offset: 0 });
      setCierres(Array.isArray(res?.data) ? res.data : []);
      setCierresTotal(res?.meta?.total ?? 0);
    } catch (err) {
      console.error('Error cierres:', err);
    }
  }, [sucursalId]);

  const loadDashboard = useCallback(async (ov = {}) => {
    if (!sucursalId) return;
    try {
      const data = await cajaService.getDashboard(buildParams(ov));
      setDashboard(data ?? null);
    } catch (err) {
      console.error('Error dashboard:', err);
    }
  }, [sucursalId, buildParams]);

  const handleRefresh = useCallback(async () => {
    if (!sucursalId) return;
    setLoading(true);
    setError(null);
    try {
      await Promise.all([loadCajas(), loadMovimientos({ offset: 0 }), loadDashboard({ offset: 0 }), loadCierres(), loadRecentMovimientos()]);
    } catch (err) {
      setError(err?.message || 'Error al cargar datos');
    } finally {
      setLoading(false);
    }
  }, [loadCajas, loadMovimientos, loadDashboard, loadCierres, loadRecentMovimientos, sucursalId]);

  useEffect(() => { if (sucursalId) handleRefresh(); }, [sucursalId]);

  useEffect(() => {
    if (!socket || !connected || !sucursalId) return;
    const handler = () => handleRefresh();
    socket.on('caja:movimiento', handler);
    return () => socket.off('caja:movimiento', handler);
  }, [socket, connected, sucursalId, handleRefresh]);

  const cajasPorId = useMemo(() => {
    const m = {};
    cajas.forEach(c => { if (c?.id_caja) m[c.id_caja] = c; });
    return m;
  }, [cajas]);

  const balanceARS = useMemo(() =>
    cajas.filter(c => c.moneda === 'ARS').reduce((s, c) => s + toNumber(c.saldo), 0), [cajas]);
  const balanceUSD = useMemo(() =>
    cajas.filter(c => c.moneda === 'USD').reduce((s, c) => s + toNumber(c.saldo), 0), [cajas]);

  const cajasARS = useMemo(() => cajas.filter(c => c.moneda === 'ARS'), [cajas]);
  const cajasUSD = useMemo(() => cajas.filter(c => c.moneda === 'USD'), [cajas]);
  const cajasParaApertura = useMemo(() => cajas.filter(c => c.estado !== 'abierta'), [cajas]);
  const cajasParaCierre = useMemo(() => cajas.filter(c => c.estado === 'abierta'), [cajas]);

  const resumen = useMemo(() => {
    const r = dashboard?.resumen ?? {};
    return {
      ingresos: toNumber(r.ingresos),
      egresos: toNumber(r.egresos),
      balance: toNumber(r.ingresos) - toNumber(r.egresos),
      movimientos: Number(r.movimientos ?? 0),
      transferencias: toNumber(r.transferencias)
    };
  }, [dashboard]);

  const procesarMov = (raw) => {
    const fecha = raw?.fecha ? new Date(raw.fecha) : null;
    return {
      ...raw,
      id_movimiento: raw?.id_movimiento ?? raw?.id,
      fecha: fecha && !Number.isNaN(fecha.getTime()) ? fecha : null,
      monto: toNumber(raw?.monto),
      descripcion: raw?.descripcion || '',
      moneda: raw?.moneda || 'ARS',
      metodo_pago: raw?.metodo_pago || '',
      caja_origen_nombre: raw?.caja_origen_nombre || '',
      caja_destino_nombre: raw?.caja_destino_nombre || '',
      usuario_nombre: raw?.usuario_nombre || ''
    };
  };

  const movsRecientesProcesados = useMemo(() => movimientosRecientes.map(procesarMov), [movimientosRecientes]);

  const movsProcesados = useMemo(() => movimientos.map(raw => {
    const fecha = raw?.fecha ? new Date(raw.fecha) : null;
    return {
      ...raw,
      id_movimiento: raw?.id_movimiento ?? raw?.id,
      fecha: fecha && !Number.isNaN(fecha.getTime()) ? fecha : null,
      monto: toNumber(raw?.monto),
      descripcion: raw?.descripcion || '',
      moneda: raw?.moneda || 'ARS',
      metodo_pago: raw?.metodo_pago || '',
      caja_origen_nombre: raw?.caja_origen_nombre || '',
      caja_destino_nombre: raw?.caja_destino_nombre || '',
      usuario_nombre: raw?.usuario_nombre || ''
    };
  }), [movimientos]);

  const metodosPagoDisponibles = useMemo(() => {
    const set = new Set();
    (dashboard?.porMetodo ?? []).forEach(i => { if (i.metodo_pago) set.add(i.metodo_pago); });
    return Array.from(set);
  }, [dashboard]);

  const actualizarFiltro = useCallback((k, v) => setFiltros(p => ({ ...p, [k]: v })), []);

  const setRangoRapido = useCallback((tipo) => {
    const hoy = new Date();
    const toISO = d => d.toISOString().slice(0, 10);
    let desdeStr = '';
    let hastaStr = '';
    if (tipo === 'todo') {
      desdeStr = '';
      hastaStr = '';
    } else if (tipo === 'hoy') {
      desdeStr = toISO(hoy);
      hastaStr = toISO(hoy);
    } else if (tipo === '7dias') {
      const d = new Date();
      d.setDate(hoy.getDate() - 6);
      desdeStr = toISO(d);
      hastaStr = toISO(hoy);
    } else if (tipo === 'mes') {
      const d = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      desdeStr = toISO(d);
      hastaStr = toISO(hoy);
    }
    setFiltros(p => ({ ...p, fechaDesde: desdeStr, fechaHasta: hastaStr }));
    setPaginacion(p => ({ ...p, offset: 0 }));
    const ov = {
      desde: desdeStr || undefined,
      hasta: hastaStr || undefined,
      offset: 0
    };
    loadMovimientos(ov);
    loadDashboard(ov);
  }, [loadMovimientos, loadDashboard]);

  const limpiarFiltros = useCallback(() => {
    setFiltros({ fechaDesde: '', fechaHasta: '', tipo: '', caja: '', metodoPago: '', texto: '' });
    setPaginacion(p => ({ ...p, offset: 0 }));
    const ov = { desde: undefined, hasta: undefined, offset: 0 };
    loadMovimientos(ov);
    loadDashboard(ov);
  }, [loadMovimientos, loadDashboard]);

  const handleExport = useCallback(() => {
    if (!movsProcesados.length) return;
    const headers = ['Fecha', 'Tipo', 'Categoría', 'Monto', 'Moneda', 'Caja Origen', 'Caja Destino', 'Método', 'Descripción', 'ID Venta', 'Usuario'];
    const rows = movsProcesados.map(m => [
      m.fecha ? m.fecha.toISOString() : '', getTipoDisplay(m), m.categoria ?? '',
      m.monto, m.moneda, m.caja_origen_nombre, m.caja_destino_nombre,
      m.metodo_pago, m.descripcion?.replace(/\n/g, ' '), m.id_venta ?? '', m.usuario_nombre
    ]);
    const csv = [headers.join(';'), ...rows.map(r => r.map(v => `"${v ?? ''}"`).join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `movimientos_${sucursalNombre || 'caja'}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [movsProcesados, sucursalNombre]);

  const abrirModal = (tipo, movimiento = null) => {
    setOperando(false);
    if (tipo === 'apertura-todas') {
      const saldos = {};
      cajasParaApertura.forEach(c => {
        saldos[c.id_caja] = c.saldo ?? 0;
      });
      setFormOp({ saldos, observaciones: '' });
    } else if (tipo === 'cierre-todas') {
      const saldos = {};
      cajasParaCierre.forEach(c => { saldos[c.id_caja] = c.saldo ?? 0; });
      setFormOp({ saldos, observaciones: '' });
    } else if (tipo === 'editar-mov' && movimiento) {
      const f = movimiento.fecha instanceof Date ? movimiento.fecha : movimiento.fecha ? new Date(movimiento.fecha) : null;
      const fechaStr = f && !Number.isNaN(f.getTime()) ? f.toISOString().slice(0, 16) : '';
      setFormOp({
        id_movimiento: movimiento.id_movimiento,
        descripcion: movimiento.descripcion ?? '',
        monto: movimiento.monto ?? '',
        fecha: fechaStr,
        categoria: movimiento.categoria ?? '',
        metodo_pago: movimiento.metodo_pago ?? '',
        tipo: movimiento.tipo ?? 'Ingreso',
        id_caja_origen: movimiento.id_caja_origen ?? '',
        id_caja_destino: movimiento.id_caja_destino ?? '',
        moneda: movimiento.moneda ?? 'ARS',
        id_venta: movimiento.id_venta
      });
    } else {
      const defaults = {
        ingreso: { id_caja: '', monto: '', moneda: 'ARS', descripcion: '' },
        egreso: { id_caja: '', monto: '', moneda: 'ARS', categoria: 'Retiro Efectivo', descripcion: '' },
        gasto: { id_caja: '', monto: '', moneda: 'ARS', concepto: 'Cadete', descripcion: '' },
        transferencia: { id_caja_origen: '', id_caja_destino: '', monto: '', moneda: 'ARS', descripcion: '' }
      };
      setFormOp(defaults[tipo] || {});
    }
    setModalOp(tipo);
  };

  const handleEliminarMovimiento = useCallback(async (mov) => {
    if (!window.confirm(`¿Eliminar este movimiento (${mov.descripcion || mov.categoria || 'Sin descripción'})? Los movimientos vinculados a una venta no se pueden eliminar.`)) return;
    setError(null);
    try {
      await cajaService.deleteMovimiento(mov.id_movimiento);
      await handleRefresh();
      setToast({ tipo: 'ok', texto: 'Movimiento eliminado' });
    } catch (err) {
      setToast({ tipo: 'error', texto: err?.response?.data?.message || err?.message || 'No se pudo eliminar el movimiento' });
    }
  }, [handleRefresh]);

  const cerrarModal = () => { setModalOp(null); setFormOp({}); };

  const ejecutarOperacion = async () => {
    setOperando(true);
    try {
      if (modalOp === 'apertura-todas') {
        const errores = [];
        for (const c of cajasParaApertura) {
          const saldoDeclarado = formOp.saldos?.[c.id_caja];
          const saldoNum = saldoDeclarado !== '' && saldoDeclarado != null ? Number(saldoDeclarado) : null;
          try {
            await cajaService.openCaja({
              id_caja: Number(c.id_caja),
              saldo_inicial: saldoNum
            });
          } catch (err) {
            errores.push(`${c.nombre}: ${err?.response?.data?.message || err?.message}`);
          }
        }
        if (errores.length > 0) throw new Error(errores.join('; '));
        cerrarModal();
        setToast({ tipo: 'ok', texto: `${cajasParaApertura.length} cajas abiertas correctamente` });
      } else if (modalOp === 'cierre-todas') {
        const errores = [];
        for (const c of cajasParaCierre) {
          const saldo = formOp.saldos?.[c.id_caja];
          const saldoNum = saldo !== '' && saldo != null ? Number(saldo) : undefined;
          try {
            await cajaService.closeCaja({
              id_caja: Number(c.id_caja),
              saldo_final: saldoNum,
              observaciones: formOp.observaciones || null
            });
          } catch (err) {
            errores.push(`${c.nombre}: ${err?.response?.data?.message || err?.message}`);
          }
        }
        if (errores.length > 0) throw new Error(errores.join('; '));
        cerrarModal();
        setToast({ tipo: 'ok', texto: `${cajasParaCierre.length} cajas cerradas correctamente` });
      } else if (modalOp === 'editar-mov') {
        if (!formOp.id_movimiento) throw new Error('Movimiento no válido');
        const payload = {
          descripcion: formOp.descripcion ?? null,
          monto: Number(formOp.monto),
          fecha: formOp.fecha || undefined,
          categoria: formOp.categoria || null,
          metodo_pago: formOp.metodo_pago || null
        };
        if (formOp.id_venta == null) {
          payload.tipo = formOp.tipo;
          payload.id_caja_origen = formOp.id_caja_origen ? Number(formOp.id_caja_origen) : null;
          payload.id_caja_destino = formOp.id_caja_destino ? Number(formOp.id_caja_destino) : null;
          payload.moneda = formOp.moneda || 'ARS';
        }
        await cajaService.updateMovimiento(formOp.id_movimiento, payload);
        cerrarModal();
        setToast({ tipo: 'ok', texto: 'Movimiento actualizado' });
      } else if (modalOp === 'ingreso') {
        if (!formOp.id_caja || !formOp.monto) throw new Error('Completá caja y monto');
        await cajaService.ajustar({ id_caja: Number(formOp.id_caja), tipo: 'Ingreso', monto: Number(formOp.monto), moneda: formOp.moneda, categoria: 'Ingreso Manual', descripcion: formOp.descripcion || null });
        cerrarModal();
        setToast({ tipo: 'ok', texto: 'Ingreso registrado' });
      } else if (modalOp === 'egreso') {
        if (!formOp.id_caja || !formOp.monto) throw new Error('Completá caja y monto');
        await cajaService.ajustar({ id_caja: Number(formOp.id_caja), tipo: 'Egreso', monto: Number(formOp.monto), moneda: formOp.moneda, categoria: formOp.categoria, concepto: formOp.categoria, descripcion: formOp.descripcion || null });
        cerrarModal();
        setToast({ tipo: 'ok', texto: 'Egreso registrado' });
      } else if (modalOp === 'gasto') {
        if (!formOp.id_caja || !formOp.monto) throw new Error('Completá caja y monto');
        const conceptoFinal = formOp.concepto === 'Otro' ? (formOp.descripcion || 'Gasto') : formOp.concepto;
        const descFinal = formOp.concepto === 'Otro' ? null : (formOp.descripcion || null);
        await cajaService.ajustar({ id_caja: Number(formOp.id_caja), tipo: 'Egreso', monto: Number(formOp.monto), moneda: formOp.moneda, categoria: 'Gasto', concepto: conceptoFinal, descripcion: descFinal });
        cerrarModal();
        setToast({ tipo: 'ok', texto: 'Gasto registrado' });
      } else if (modalOp === 'transferencia') {
        if (!formOp.id_caja_origen || !formOp.id_caja_destino || !formOp.monto) throw new Error('Completá todos los campos');
        if (formOp.id_caja_origen === formOp.id_caja_destino) throw new Error('Las cajas deben ser diferentes');
        await cajaService.transferir({ id_caja_origen: Number(formOp.id_caja_origen), id_caja_destino: Number(formOp.id_caja_destino), monto: Number(formOp.monto), moneda: formOp.moneda, descripcion: formOp.descripcion || null });
        cerrarModal();
        setToast({ tipo: 'ok', texto: 'Transferencia realizada' });
      }
      await handleRefresh();
    } catch (err) {
      cerrarModal();
      setToast({ tipo: 'error', texto: err?.response?.data?.message || err?.message || 'Error al realizar la operación' });
    } finally {
      setOperando(false);
    }
  };

  if (!sucursalId) {
    return <div className="caja-page"><div className="caja-loading">Cargando información de sucursal...</div></div>;
  }

  return (
    <div className="caja-page">
      <div className="caja-header">
        <div className="caja-header-left">
          <h1><FiDollarSign className="caja-header-icon" /> Caja</h1>
          <span className="caja-header-sub">{sucursalNombre || `Sucursal ${sucursalId}`}</span>
        </div>
        <div className="caja-header-right">
          <span className="caja-header-info">Sistema desde 01/03/2026</span>
          <div className={`caja-status ${connected ? 'on' : 'off'}`}>
            <span className="caja-status-dot" />{connected ? 'Conectado' : 'Desconectado'}
          </div>
          <button onClick={handleRefresh} className="caja-btn-icon" disabled={loading} title="Actualizar">
            <FiRefreshCw className={loading ? 'spinning' : ''} />
          </button>
        </div>
      </div>

      <div className="caja-tabs">
        {[
          { id: 'resumen', label: 'Resumen', icon: <FiDollarSign /> },
          { id: 'movimientos', label: 'Movimientos', icon: <FiClock /> },
          { id: 'operaciones', label: 'Operaciones', icon: <FiCreditCard /> },
        ].map(t => (
          <button key={t.id} className={`caja-tab ${activeTab === t.id ? 'active' : ''}`} onClick={() => setActiveTab(t.id)}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {error && <div className="caja-error"><FiAlertCircle /> {error}</div>}

      {loading ? (
        <div className="caja-loading">Cargando información de caja...</div>
      ) : (
        <>
          {/* ===================== ACCIONES CENTRALES ===================== */}
          {!loading && cajas.length > 0 && (
            <div className="caja-actions-bar">
              {cajasParaApertura.length > 0 ? (
                <button className="caja-action-btn caja-action-abrir" onClick={() => abrirModal('apertura-todas')}>
                  <FiUnlock size={20} />
                  <span>Abrir todas las cajas</span>
                  <span className="caja-action-badge">{cajasParaApertura.length} cerradas</span>
                </button>
              ) : (
                <div className="caja-action-placeholder">
                  <FiCheck size={18} className="caja-action-check" />
                  <span>Todas las cajas abiertas</span>
                </div>
              )}
              {cajasParaCierre.length > 0 ? (
                <button className="caja-action-btn caja-action-cerrar" onClick={() => abrirModal('cierre-todas')}>
                  <FiLock size={20} />
                  <span>Cerrar todas las cajas</span>
                  <span className="caja-action-badge">{cajasParaCierre.length} abiertas</span>
                </button>
              ) : (
                <div className="caja-action-placeholder caja-action-placeholder-cierre">
                  <FiLock size={18} />
                  <span>No hay cajas abiertas para cerrar</span>
                </div>
              )}
            </div>
          )}

          {/* ===================== RESUMEN ===================== */}
          {activeTab === 'resumen' && (
            <div className="caja-resumen">
              <div className="caja-balance-row">
                <div className="caja-balance-card ars">
                  <div className="caja-balance-label">Balance ARS</div>
                  <div className="caja-balance-amount">{fmtMonto(balanceARS, 'ARS')}</div>
                  <div className="caja-balance-sub">{cajasARS.length} {cajasARS.length === 1 ? 'caja' : 'cajas'}</div>
                </div>
                <div className="caja-balance-card usd">
                  <div className="caja-balance-label">Balance USD</div>
                  <div className="caja-balance-amount">{fmtMonto(balanceUSD, 'USD')}</div>
                  <div className="caja-balance-sub">{cajasUSD.length} {cajasUSD.length === 1 ? 'caja' : 'cajas'}</div>
                </div>
              </div>

              <div className="caja-stats-row">
                <div className="caja-stat ingreso">
                  <FiTrendingUp />
                  <div>
                    <span className="caja-stat-label">Ingresos</span>
                    <span className="caja-stat-value">{fmtMonto(resumen.ingresos, 'ARS')}</span>
                  </div>
                </div>
                <div className="caja-stat egreso">
                  <FiTrendingDown />
                  <div>
                    <span className="caja-stat-label">Egresos</span>
                    <span className="caja-stat-value">{fmtMonto(resumen.egresos, 'ARS')}</span>
                  </div>
                </div>
                <div className="caja-stat balance">
                  <FiDollarSign />
                  <div>
                    <span className="caja-stat-label">Balance período</span>
                    <span className="caja-stat-value">{fmtMonto(resumen.balance, 'ARS')}</span>
                  </div>
                </div>
                <div className="caja-stat neutral">
                  <FiClock />
                  <div>
                    <span className="caja-stat-label">Movimientos</span>
                    <span className="caja-stat-value">{resumen.movimientos}</span>
                  </div>
                </div>
              </div>

              <div className="caja-section">
                <h2 className="caja-section-title">Cajas individuales</h2>
                <div className="caja-cards-grid">
                  {cajas.map(c => {
                    const cierreActual = cierres.find(ci => ci.id_caja === c.id_caja && ci.estado === 'abierta');
                    return (
                      <div key={c.id_caja} className={`caja-card-item ${c.estado}`}>
                        <div className="caja-card-top">
                          <span className="caja-card-name">{c.nombre}</span>
                          <span className={`caja-card-estado ${c.estado}`}>
                            {c.estado === 'abierta' ? <><FiUnlock size={12}/> Abierta</> : <><FiLock size={12}/> Cerrada</>}
                          </span>
                        </div>
                        <div className="caja-card-saldo">{fmtMonto(c.saldo, c.moneda)}</div>
                        <div className="caja-card-moneda">{c.moneda}</div>
                        {c.estado === 'abierta' && cierreActual && (
                          <div className="caja-card-apertura">
                            <FiClock size={11}/>
                            <span>Abierta: {fmtFechaHora(cierreActual.fecha_apertura)}</span>
                            {cierreActual.saldo_inicial != null && (
                              <span className="caja-card-saldo-ini">Saldo ini: {fmtMonto(cierreActual.saldo_inicial, c.moneda)}</span>
                            )}
                          </div>
                        )}
                        {c.estado !== 'abierta' && c.fecha_cierre && (
                          <div className="caja-card-apertura cerrada-info">
                            <FiLock size={11}/>
                            <span>Cerrada: {fmtFechaHora(c.fecha_cierre)}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {cierres.length > 0 && (
                <div className="caja-section">
                  <div className="caja-section-header">
                    <h2 className="caja-section-title">Historial de Aperturas / Cierres</h2>
                    <span className="caja-section-badge">{cierresTotal} registros</span>
                  </div>
                  <div className="caja-cierres-table">
                    <div className="caja-cierres-header">
                      <span className="col-cierre-caja">Caja</span>
                      <span className="col-cierre-estado">Estado</span>
                      <span className="col-cierre-apertura">Apertura</span>
                      <span className="col-cierre-cierre">Cierre</span>
                      <span className="col-cierre-saldoi">Saldo Inicial</span>
                      <span className="col-cierre-saldof">Saldo Final</span>
                      <span className="col-cierre-diff">Diferencia</span>
                    </div>
                    {cierres.slice(0, 10).map(ci => (
                      <div key={ci.id_cierre} className={`caja-cierres-row ${ci.estado}`}>
                        <span className="col-cierre-caja">
                          {ci.caja_nombre || `Caja #${ci.id_caja}`}
                          <span className="caja-cierres-moneda">{ci.caja_moneda}</span>
                        </span>
                        <span className="col-cierre-estado">
                          <span className={`caja-cierre-badge ${ci.estado}`}>
                            {ci.estado === 'abierta' ? <><FiUnlock size={10}/> Abierta</> : <><FiLock size={10}/> Cerrada</>}
                          </span>
                        </span>
                        <span className="col-cierre-apertura">
                          {fmtFechaHora(ci.fecha_apertura)}
                          {ci.usuario_apertura_nombre && <span className="caja-cierres-user">{ci.usuario_apertura_nombre}</span>}
                        </span>
                        <span className="col-cierre-cierre">
                          {ci.fecha_cierre ? fmtFechaHora(ci.fecha_cierre) : '—'}
                          {ci.usuario_cierre_nombre && <span className="caja-cierres-user">{ci.usuario_cierre_nombre}</span>}
                        </span>
                        <span className="col-cierre-saldoi">{ci.saldo_inicial != null ? fmtMonto(ci.saldo_inicial, ci.caja_moneda) : '—'}</span>
                        <span className="col-cierre-saldof">{ci.saldo_final != null ? fmtMonto(ci.saldo_final, ci.caja_moneda) : '—'}</span>
                        <span className={`col-cierre-diff ${ci.diferencia != null && ci.diferencia !== 0 ? 'warn' : ''}`}>
                          {ci.diferencia != null ? fmtMonto(ci.diferencia, ci.caja_moneda) : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="caja-section">
                <div className="caja-section-header">
                  <h2 className="caja-section-title">Últimos movimientos</h2>
                  <button className="caja-btn-text" onClick={() => setActiveTab('movimientos')}>
                    Ver todos <FiArrowRight size={14} />
                  </button>
                </div>
                {movsRecientesProcesados.length === 0 ? (
                  <p className="caja-empty">No hay movimientos registrados</p>
                ) : (
                  <div className="caja-mov-list">
                    {movsRecientesProcesados.slice(0, 8).map(m => {
                      const tc = getTipoColor(m);
                      return (
                        <div key={m.id_movimiento} className="caja-mov-item">
                          <div className="caja-mov-left">
                            <span className="caja-mov-badge" style={{ background: tc.bg, color: tc.color, borderColor: tc.border }}>
                              {getTipoDisplay(m)}
                            </span>
                            <div className="caja-mov-info">
                              <span className="caja-mov-desc">
                                {m.categoria === 'Gasto' && m.metodo_pago && m.metodo_pago !== 'Gasto'
                                  ? `${m.metodo_pago}${m.descripcion ? ` – ${m.descripcion}` : ''}`
                                  : (m.descripcion || m.categoria || '—')}
                              </span>
                              <span className="caja-mov-meta">
                                {fmtFechaHora(m.fecha)}
                                {m.caja_origen_nombre && ` · ${m.caja_origen_nombre}`}
                                {m.caja_destino_nombre && m.tipo === 'Transferencia' && ` → ${m.caja_destino_nombre}`}
                                {m.caja_destino_nombre && m.tipo !== 'Transferencia' && !m.caja_origen_nombre && ` · ${m.caja_destino_nombre}`}
                              </span>
                            </div>
                          </div>
                          <span className={`caja-mov-amount ${m.tipo === 'Egreso' ? 'neg' : 'pos'}`}>
                            {m.tipo === 'Egreso' ? '-' : '+'}{fmtMonto(m.monto, m.moneda)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ===================== MOVIMIENTOS ===================== */}
          {activeTab === 'movimientos' && (
            <div className="caja-movimientos">
              <div className="caja-mov-toolbar">
                <div className="caja-mov-toolbar-left">
                  <button className="caja-btn-secondary" onClick={() => setMostrarFiltros(!mostrarFiltros)}>
                    <FiFilter /> {mostrarFiltros ? 'Ocultar' : 'Filtros'}
                  </button>
                  <div className="caja-range-btns">
                    <button className="caja-btn-sm" onClick={() => setRangoRapido('todo')}>Todo</button>
                    <button className="caja-btn-sm" onClick={() => setRangoRapido('hoy')}>Hoy</button>
                    <button className="caja-btn-sm" onClick={() => setRangoRapido('7dias')}>7 días</button>
                    <button className="caja-btn-sm" onClick={() => setRangoRapido('mes')}>Mes</button>
                  </div>
                </div>
                <div className="caja-mov-toolbar-right">
                  <span className="caja-mov-count">{paginacion.total} movimientos</span>
                  <button className="caja-btn-secondary" onClick={handleExport} disabled={!movsProcesados.length}>
                    <FiDownload /> Exportar
                  </button>
                  <button className="caja-btn-icon" onClick={handleRefresh} disabled={loading}>
                    <FiRefreshCw className={loading ? 'spinning' : ''} />
                  </button>
                </div>
              </div>

              {mostrarFiltros && (
                <div className="caja-filters">
                  <div className="caja-filters-grid">
                    <div className="caja-form-group">
                      <label>Desde</label>
                      <input type="date" value={filtros.fechaDesde} onChange={e => actualizarFiltro('fechaDesde', e.target.value)} />
                    </div>
                    <div className="caja-form-group">
                      <label>Hasta</label>
                      <input type="date" value={filtros.fechaHasta} onChange={e => actualizarFiltro('fechaHasta', e.target.value)} />
                    </div>
                    <div className="caja-form-group">
                      <label>Tipo</label>
                      <select value={filtros.tipo} onChange={e => actualizarFiltro('tipo', e.target.value)}>
                        <option value="">Todos</option>
                        <option value="Ingreso">Ingreso</option>
                        <option value="Egreso">Egreso</option>
                        <option value="Transferencia">Transferencia</option>
                      </select>
                    </div>
                    <div className="caja-form-group">
                      <label>Caja</label>
                      <select value={filtros.caja} onChange={e => actualizarFiltro('caja', e.target.value)}>
                        <option value="">Todas</option>
                        {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre}</option>)}
                      </select>
                    </div>
                    <div className="caja-form-group">
                      <label>Método</label>
                      <select value={filtros.metodoPago} onChange={e => actualizarFiltro('metodoPago', e.target.value)}>
                        <option value="">Todos</option>
                        {metodosPagoDisponibles.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div className="caja-form-group">
                      <label>Buscar</label>
                      <div className="caja-search-box">
                        <FiSearch size={16} />
                        <input type="text" placeholder="Descripción, monto..." value={filtros.texto} onChange={e => actualizarFiltro('texto', e.target.value)} />
                        {filtros.texto && <button className="caja-clear-btn" onClick={() => actualizarFiltro('texto', '')}><FiXCircle size={14} /></button>}
                      </div>
                    </div>
                  </div>
                  <div className="caja-filters-actions">
                    <button className="caja-btn-text" onClick={limpiarFiltros}>Limpiar filtros</button>
                    <button className="caja-btn-primary" onClick={() => { setPaginacion(p => ({ ...p, offset: 0 })); handleRefresh(); }}>Aplicar</button>
                  </div>
                </div>
              )}

              {movsProcesados.length === 0 ? (
                <div className="caja-empty-block">
                  <FiClock size={32} />
                  <p>No hay movimientos para el período seleccionado</p>
                </div>
              ) : (
                <>
                  <div className="caja-mov-table">
                    <div className="caja-mov-table-header">
                      <span className="col-fecha">Fecha / Hora</span>
                      <span className="col-tipo">Tipo</span>
                      <span className="col-desc">Descripción</span>
                      <span className="col-caja">Caja</span>
                      <span className="col-monto">Monto</span>
                      <span className="col-acciones">Acciones</span>
                    </div>
                    {movsProcesados.map(m => {
                      const tc = getTipoColor(m);
                      const cajaLabel = m.tipo === 'Transferencia'
                        ? `${m.caja_origen_nombre} → ${m.caja_destino_nombre}`
                        : (m.caja_origen_nombre || m.caja_destino_nombre || '—');
                      return (
                        <div key={m.id_movimiento} className="caja-mov-table-row">
                          <span className="col-fecha">
                            <span className="fecha-principal">{fmtFecha(m.fecha)}</span>
                            <span className="fecha-hora">{m.fecha ? m.fecha.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                          </span>
                          <span className="col-tipo">
                            <span className="caja-mov-badge-sm" style={{ background: tc.bg, color: tc.color }}>{getTipoDisplay(m)}</span>
                          </span>
                          <span className="col-desc">
                            <span className="desc-text">
                              {m.categoria === 'Gasto' && m.metodo_pago && m.metodo_pago !== 'Gasto'
                                ? m.metodo_pago
                                : (m.descripcion || m.categoria || '—')}
                            </span>
                            {m.categoria === 'Gasto' && m.descripcion && m.metodo_pago !== m.descripcion && (
                              <span className="desc-detail">{m.descripcion}</span>
                            )}
                            {m.categoria !== 'Gasto' && m.categoria && m.descripcion && m.categoria !== m.descripcion && (
                              <span className="desc-detail">{m.categoria}</span>
                            )}
                            {m.id_venta && <span className="desc-venta">Venta #{m.id_venta}</span>}
                            {m.usuario_nombre && <span className="desc-user">{m.usuario_nombre}</span>}
                          </span>
                          <span className="col-caja">{cajaLabel}</span>
                          <span className={`col-monto ${m.tipo === 'Egreso' ? 'neg' : 'pos'}`}>
                            {m.tipo === 'Egreso' ? '-' : m.tipo === 'Transferencia' ? '' : '+'}{fmtMonto(m.monto, m.moneda)}
                          </span>
                          <span className="col-acciones">
                            <button type="button" className="caja-btn-icon caja-btn-icon-sm" onClick={() => abrirModal('editar-mov', m)} title="Editar">
                              <FiEdit2 size={14} />
                            </button>
                            <button type="button" className="caja-btn-icon caja-btn-icon-sm caja-btn-danger" onClick={() => handleEliminarMovimiento(m)} title="Eliminar">
                              <FiTrash2 size={14} />
                            </button>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="caja-pagination">
                    <button className="caja-btn-sm" disabled={paginacion.offset === 0} onClick={() => {
                      const next = Math.max(paginacion.offset - paginacion.limit, 0);
                      setPaginacion(p => ({ ...p, offset: next }));
                      loadMovimientos({ offset: next });
                    }}><FiChevronLeft /> Anterior</button>
                    <span className="caja-pag-info">
                      {paginacion.offset + 1} – {Math.min(paginacion.offset + paginacion.limit, paginacion.total)} de {paginacion.total}
                    </span>
                    <button className="caja-btn-sm" disabled={paginacion.offset + paginacion.limit >= paginacion.total} onClick={() => {
                      const next = paginacion.offset + paginacion.limit;
                      setPaginacion(p => ({ ...p, offset: next }));
                      loadMovimientos({ offset: next });
                    }}>Siguiente <FiChevronRight /></button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ===================== OPERACIONES ===================== */}
          {activeTab === 'operaciones' && (
            <div className="caja-operaciones">
              <p className="caja-ops-intro">Abrir o cerrar cajas desde la barra superior. Aquí podés registrar movimientos individuales.</p>
              <div className="caja-ops-grid">
                <button className="caja-op-card" onClick={() => abrirModal('ingreso')}>
                  <div className="caja-op-icon ingreso"><FiPlus /></div>
                  <div className="caja-op-text">
                    <h3>Registrar Ingreso</h3>
                    <p>Agregar dinero manualmente</p>
                  </div>
                </button>
                <button className="caja-op-card" onClick={() => abrirModal('egreso')}>
                  <div className="caja-op-icon egreso"><FiMinus /></div>
                  <div className="caja-op-text">
                    <h3>Registrar Egreso</h3>
                    <p>Retiro de efectivo o transferencia</p>
                  </div>
                </button>
                <button className="caja-op-card" onClick={() => abrirModal('gasto')}>
                  <div className="caja-op-icon gasto"><FiShoppingBag /></div>
                  <div className="caja-op-text">
                    <h3>Registrar Gasto</h3>
                    <p>Cadete, servicios, varios</p>
                  </div>
                </button>
                <button className="caja-op-card" onClick={() => abrirModal('transferencia')}>
                  <div className="caja-op-icon transferencia"><FiRepeat /></div>
                  <div className="caja-op-text">
                    <h3>Transferencia</h3>
                    <p>Mover dinero entre cajas</p>
                  </div>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {modalOp && (
      <div className="caja-modal-overlay" onClick={cerrarModal}>
        <div className="caja-modal caja-modal-wide" onClick={e => e.stopPropagation()}>
          <div className="caja-modal-header">
            <div className="caja-modal-title">{MODAL_ICONS[modalOp]}<h3>{MODAL_TITLES[modalOp]}</h3></div>
            <button onClick={cerrarModal} className="caja-modal-close"><FiX /></button>
          </div>

          <div className="caja-modal-body">
            {modalOp === 'apertura-todas' && (
              <div className="caja-bulk-form">
                <p className="caja-bulk-desc">El saldo se completa automáticamente con el balance actual de cada caja. Si el conteo físico difiere del saldo calculado, modificá el valor y se registrará un ajuste automático.</p>
                <div className="caja-bulk-list">
                  {cajasParaApertura.map(c => (
                    <div key={c.id_caja} className="caja-bulk-row">
                      <div className="caja-bulk-info">
                        <span className="caja-bulk-name">{c.nombre}</span>
                        <span className="caja-bulk-moneda">{c.moneda}</span>
                        <span className="caja-bulk-hint-balance">Balance: {fmtMonto(c.saldo, c.moneda)}</span>
                      </div>
                      <div className="caja-bulk-input-wrap">
                        <input type="number" step="0.01" min="0" placeholder={toNumber(c.saldo).toFixed(2)}
                          value={formOp.saldos?.[c.id_caja] ?? ''}
                          onChange={e => setFormOp(p => ({ ...p, saldos: { ...p.saldos, [c.id_caja]: e.target.value } }))} />
                        <span className="caja-bulk-hint">automático</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="caja-form-group">
                  <label>Observaciones (opcional)</label>
                  <input type="text" placeholder="Notas sobre la apertura"
                    value={formOp.observaciones || ''}
                    onChange={e => setFormOp(p => ({ ...p, observaciones: e.target.value }))} />
                </div>
              </div>
            )}

            {modalOp === 'editar-mov' && (
              <div className="caja-bulk-form">
                <div className="caja-form-group">
                  <label>Descripción</label>
                  <input type="text" value={formOp.descripcion ?? ''} onChange={e => setFormOp(p => ({ ...p, descripcion: e.target.value }))} />
                </div>
                <div className="caja-form-row">
                  <div className="caja-form-group">
                    <label>Monto</label>
                    <input type="number" step="0.01" value={formOp.monto ?? ''} onChange={e => setFormOp(p => ({ ...p, monto: e.target.value }))} />
                  </div>
                  <div className="caja-form-group">
                    <label>Fecha y hora</label>
                    <input type="datetime-local" value={formOp.fecha ?? ''} onChange={e => setFormOp(p => ({ ...p, fecha: e.target.value }))} />
                  </div>
                </div>
                <div className="caja-form-row">
                  <div className="caja-form-group">
                    <label>Categoría</label>
                    <input type="text" value={formOp.categoria ?? ''} onChange={e => setFormOp(p => ({ ...p, categoria: e.target.value }))} placeholder="Ej. Venta, Gasto" />
                  </div>
                  <div className="caja-form-group">
                    <label>Método de pago</label>
                    <select value={formOp.metodo_pago ?? ''} onChange={e => setFormOp(p => ({ ...p, metodo_pago: e.target.value }))}>
                      <option value="">Seleccionar</option>
                      {METODOS_PAGO_OPCIONES.map(op => (
                        <option key={op.value} value={op.value}>{op.label}</option>
                      ))}
                      {formOp.metodo_pago && !METODOS_PAGO_OPCIONES.some(op => op.value === formOp.metodo_pago) && (
                        <option value={formOp.metodo_pago}>{formOp.metodo_pago}</option>
                      )}
                    </select>
                  </div>
                </div>
                {formOp.id_venta == null && (
                  <>
                    <div className="caja-form-group">
                      <label>Tipo</label>
                      <select value={formOp.tipo ?? 'Ingreso'} onChange={e => setFormOp(p => ({ ...p, tipo: e.target.value }))}>
                        <option value="Ingreso">Ingreso</option>
                        <option value="Egreso">Egreso</option>
                        <option value="Transferencia">Transferencia</option>
                      </select>
                    </div>
                    <div className="caja-form-row">
                      <div className="caja-form-group">
                        <label>Caja origen</label>
                        <select value={formOp.id_caja_origen ?? ''} onChange={e => setFormOp(p => ({ ...p, id_caja_origen: e.target.value }))}>
                          <option value="">—</option>
                          {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre}</option>)}
                        </select>
                      </div>
                      <div className="caja-form-group">
                        <label>Caja destino</label>
                        <select value={formOp.id_caja_destino ?? ''} onChange={e => setFormOp(p => ({ ...p, id_caja_destino: e.target.value }))}>
                          <option value="">—</option>
                          {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="caja-form-group">
                      <label>Moneda</label>
                      <select value={formOp.moneda ?? 'ARS'} onChange={e => setFormOp(p => ({ ...p, moneda: e.target.value }))}>
                        <option value="ARS">ARS</option>
                        <option value="USD">USD</option>
                      </select>
                    </div>
                  </>
                )}
                {formOp.id_venta != null && (
                  <p className="caja-form-hint">Movimiento vinculado a venta #{formOp.id_venta}. Solo se pueden editar descripción, monto, fecha, categoría y método de pago.</p>
                )}
              </div>
            )}

            {modalOp === 'cierre-todas' && (
              <div className="caja-bulk-form">
                <p className="caja-bulk-desc">El saldo final se completa automáticamente con el saldo calculado. Si modificás algún valor (conteo real distinto), se registrará un movimiento de corrección con concepto Ajuste de caja.</p>
                <div className="caja-bulk-list">
                  {cajasParaCierre.map(c => (
                    <div key={c.id_caja} className="caja-bulk-row">
                      <div className="caja-bulk-info">
                        <span className="caja-bulk-name">{c.nombre}</span>
                        <span className="caja-bulk-moneda">{c.moneda}</span>
                      </div>
                      <div className="caja-bulk-input-wrap">
                        <input type="number" step="0.01" min="0" placeholder="0"
                          value={formOp.saldos?.[c.id_caja] ?? ''}
                          onChange={e => setFormOp(p => ({ ...p, saldos: { ...p.saldos, [c.id_caja]: e.target.value } }))} />
                        <span className="caja-bulk-hint">automático</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="caja-form-group">
                  <label>Observaciones (opcional)</label>
                  <input type="text" placeholder="Notas sobre el cierre"
                    value={formOp.observaciones || ''}
                    onChange={e => setFormOp(p => ({ ...p, observaciones: e.target.value }))} />
                </div>
              </div>
            )}

            {(modalOp === 'ingreso') && (
              <>
                <div className="caja-form-group">
                  <label>Caja destino</label>
                  <select value={formOp.id_caja || ''} onChange={e => {
                    const caja = cajasPorId[e.target.value];
                    setFormOp(p => ({ ...p, id_caja: e.target.value, moneda: caja?.moneda || p.moneda }));
                  }}>
                    <option value="">Seleccionar caja</option>
                    {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre} ({c.moneda})</option>)}
                  </select>
                </div>
                <div className="caja-form-row">
                  <div className="caja-form-group">
                    <label>Monto</label>
                    <input type="number" step="0.01" min="0" placeholder="0.00" value={formOp.monto || ''} onChange={e => setFormOp(p => ({ ...p, monto: e.target.value }))} />
                  </div>
                  <div className="caja-form-group">
                    <label>Moneda</label>
                    <select value={formOp.moneda} onChange={e => setFormOp(p => ({ ...p, moneda: e.target.value }))}>
                      <option value="ARS">ARS</option><option value="USD">USD</option>
                    </select>
                  </div>
                </div>
                <div className="caja-form-group">
                  <label>Descripción (opcional)</label>
                  <input type="text" placeholder="Detalle del ingreso" value={formOp.descripcion || ''} onChange={e => setFormOp(p => ({ ...p, descripcion: e.target.value }))} />
                </div>
              </>
            )}

            {(modalOp === 'egreso') && (
              <>
                <div className="caja-form-group">
                  <label>Caja origen</label>
                  <select value={formOp.id_caja || ''} onChange={e => {
                    const caja = cajasPorId[e.target.value];
                    setFormOp(p => ({ ...p, id_caja: e.target.value, moneda: caja?.moneda || p.moneda }));
                  }}>
                    <option value="">Seleccionar caja</option>
                    {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre} ({c.moneda}) — Saldo: {fmtMonto(c.saldo, c.moneda)}</option>)}
                  </select>
                </div>
                <div className="caja-form-group">
                  <label>Motivo del egreso</label>
                  <select value={formOp.categoria || 'Retiro Efectivo'} onChange={e => setFormOp(p => ({ ...p, categoria: e.target.value }))}>
                    <option value="Retiro Efectivo">Retiro Efectivo</option>
                    <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                    <option value="Devolución">Devolución</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div className="caja-form-row">
                  <div className="caja-form-group">
                    <label>Monto</label>
                    <input type="number" step="0.01" min="0" placeholder="0.00" value={formOp.monto || ''} onChange={e => setFormOp(p => ({ ...p, monto: e.target.value }))} />
                  </div>
                  <div className="caja-form-group">
                    <label>Moneda</label>
                    <select value={formOp.moneda} onChange={e => setFormOp(p => ({ ...p, moneda: e.target.value }))}>
                      <option value="ARS">ARS</option><option value="USD">USD</option>
                    </select>
                  </div>
                </div>
                <div className="caja-form-group">
                  <label>Descripción (opcional)</label>
                  <input type="text" placeholder="Detalle del egreso" value={formOp.descripcion || ''} onChange={e => setFormOp(p => ({ ...p, descripcion: e.target.value }))} />
                </div>
              </>
            )}

            {(modalOp === 'gasto') && (
              <>
                <div className="caja-form-group">
                  <label>Caja origen</label>
                  <select value={formOp.id_caja || ''} onChange={e => {
                    const caja = cajasPorId[e.target.value];
                    setFormOp(p => ({ ...p, id_caja: e.target.value, moneda: caja?.moneda || p.moneda }));
                  }}>
                    <option value="">Seleccionar caja</option>
                    {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre} ({c.moneda}) — Saldo: {fmtMonto(c.saldo, c.moneda)}</option>)}
                  </select>
                </div>
                <div className="caja-form-group">
                  <label>Concepto del gasto</label>
                  <select value={formOp.concepto || 'Cadete'} onChange={e => setFormOp(p => ({ ...p, concepto: e.target.value }))}>
                    <option value="Cadete">Cadete</option>
                    <option value="Servicios">Servicios</option>
                    <option value="Varios">Varios</option>
                    <option value="Otro">Otro (especificar)</option>
                  </select>
                </div>
                <div className="caja-form-row">
                  <div className="caja-form-group">
                    <label>Monto</label>
                    <input type="number" step="0.01" min="0" placeholder="0.00" value={formOp.monto || ''} onChange={e => setFormOp(p => ({ ...p, monto: e.target.value }))} />
                  </div>
                  <div className="caja-form-group">
                    <label>Moneda</label>
                    <select value={formOp.moneda} onChange={e => setFormOp(p => ({ ...p, moneda: e.target.value }))}>
                      <option value="ARS">ARS</option><option value="USD">USD</option>
                    </select>
                  </div>
                </div>
                <div className="caja-form-group">
                  <label>{formOp.concepto === 'Otro' ? 'Concepto *' : 'Descripción (opcional)'}</label>
                  <input type="text" placeholder={formOp.concepto === 'Otro' ? 'Especificar concepto del gasto' : 'Detalle adicional'} value={formOp.descripcion || ''} onChange={e => setFormOp(p => ({ ...p, descripcion: e.target.value }))} />
                </div>
              </>
            )}

            {(modalOp === 'transferencia') && (
              <>
                <div className="caja-form-group">
                  <label>Caja origen</label>
                  <select value={formOp.id_caja_origen || ''} onChange={e => setFormOp(p => ({ ...p, id_caja_origen: e.target.value }))}>
                    <option value="">Seleccionar</option>
                    {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre} ({c.moneda}) — {fmtMonto(c.saldo, c.moneda)}</option>)}
                  </select>
                </div>
                <div className="caja-form-group">
                  <label>Caja destino</label>
                  <select value={formOp.id_caja_destino || ''} onChange={e => setFormOp(p => ({ ...p, id_caja_destino: e.target.value }))}>
                    <option value="">Seleccionar</option>
                    {cajas.map(c => <option key={c.id_caja} value={c.id_caja}>{c.nombre} ({c.moneda})</option>)}
                  </select>
                </div>
                <div className="caja-form-row">
                  <div className="caja-form-group">
                    <label>Monto</label>
                    <input type="number" step="0.01" min="0" placeholder="0.00" value={formOp.monto || ''} onChange={e => setFormOp(p => ({ ...p, monto: e.target.value }))} />
                  </div>
                  <div className="caja-form-group">
                    <label>Moneda</label>
                    <select value={formOp.moneda} onChange={e => setFormOp(p => ({ ...p, moneda: e.target.value }))}>
                      <option value="ARS">ARS</option><option value="USD">USD</option>
                    </select>
                  </div>
                </div>
                <div className="caja-form-group">
                  <label>Descripción (opcional)</label>
                  <input type="text" placeholder="Motivo de la transferencia" value={formOp.descripcion || ''} onChange={e => setFormOp(p => ({ ...p, descripcion: e.target.value }))} />
                </div>
              </>
            )}
          </div>

          <div className="caja-modal-footer">
            <button onClick={cerrarModal} className="caja-btn-secondary" disabled={operando}>Cancelar</button>
            <button onClick={ejecutarOperacion} className="caja-btn-primary" disabled={operando}>
              {operando ? 'Procesando...' : modalOp === 'apertura-todas' ? `Abrir ${cajasParaApertura.length} cajas` : modalOp === 'cierre-todas' ? `Cerrar ${cajasParaCierre.length} cajas` : modalOp === 'editar-mov' ? 'Guardar cambios' : 'Confirmar'}
            </button>
          </div>
        </div>
      </div>
    )}

      {toast && (
        <div className={`caja-toast caja-toast-${toast.tipo}`} role="alert">
          {toast.tipo === 'ok' ? <FiCheck size={20} /> : <FiAlertCircle size={20} />}
          <span>{toast.texto}</span>
        </div>
      )}
    </div>
  );
}
