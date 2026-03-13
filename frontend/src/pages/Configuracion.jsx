import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  FiSettings,
  FiRefreshCw,
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiLayers,
  FiDollarSign,
  FiList,
  FiUsers,
  FiX,
  FiSearch,
} from 'react-icons/fi';
import { sucursalService } from '../services/sucursalService.js';
import cajaService from '../services/cajaService.js';
import costosService from '../services/costosService.js';
import vendedorService from '../services/vendedorService.js';
import usuariosService from '../services/usuariosService.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { buildLogoUrl } from '../utils/media.js';
import './Configuracion.css';

const TABS = [
  { id: 'sucursales', label: 'Sucursales', icon: FiLayers },
  { id: 'usuarios', label: 'Usuarios', icon: FiUsers },
  { id: 'cajas', label: 'Cajas', icon: FiDollarSign },
  { id: 'costos', label: 'Costos', icon: FiList },
  { id: 'vendedores', label: 'Vendedores', icon: FiUsers },
];

const TODOS_LOS_ROLES = ['admin', 'superadmin', 'vendedor'];

const getRolesPermitidos = (userRole) => {
  if (userRole === 'superadmin') return TODOS_LOS_ROLES;
  if (userRole === 'admin') return ['admin', 'vendedor'];
  return ['vendedor'];
};

const normalizeText = (value = '') => {
  if (value === null || value === undefined) return '';
  return value.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
};

const initialSucursalForm = { nombre: '', direccion: '', telefono: '', logo: '' };
const initialCajaForm = { nombre: '', id_sucursal: '', tipo: 'General', moneda: 'ARS' };
const initialCostoForm = { id_costos: null, cobro_debito: '', cobro_credito: '', cuotas_3: '', cuotas_6: '', cuotas_9: '', cuotas_12: '' };
const initialCostoNaveForm = { id_costos_nave: null, cuotas_3: '', cuotas_6: '' };
const initialVendedorForm = { id_sucursal: '', nombre: '', apellido: '' };
const initialUsuarioForm = { nombre: '', username: '', email: '', password: '', rol: 'vendedor', id_sucursal: '', activo: true };

function ConfigModal({ isOpen, title, onClose, children, size = 'md' }) {
  if (!isOpen) return null;
  return (
    <div className="cfg-modal-overlay" role="dialog" aria-modal="true">
      <div className={`cfg-modal cfg-modal-${size}`} onClick={(e) => e.stopPropagation()}>
        <div className="cfg-modal-header">
          <h3>{title}</h3>
          <button type="button" className="cfg-modal-close" onClick={onClose} aria-label="Cerrar">
            <FiX />
          </button>
        </div>
        <div className="cfg-modal-body">{children}</div>
      </div>
    </div>
  );
}

export default function Configuracion() {
  const { user } = useAuth();
  const rolesPermitidos = getRolesPermitidos(user?.rol);
  const scrollRef = useRef({ pending: false, y: 0 });

  const [activeTab, setActiveTab] = useState('sucursales');

  // Sucursales
  const [sucursales, setSucursales] = useState([]);
  const [sucursalForm, setSucursalForm] = useState(initialSucursalForm);
  const [editingSucursalId, setEditingSucursalId] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');

  // Cajas
  const [cajas, setCajas] = useState([]);
  const [cajaForm, setCajaForm] = useState(initialCajaForm);
  const [editingCajaId, setEditingCajaId] = useState(null);
  const [selectedSucursalFilter, setSelectedSucursalFilter] = useState('');

  // Costos
  const [costos, setCostos] = useState([]);
  const [costoForm, setCostoForm] = useState(initialCostoForm);
  const [editingCostoId, setEditingCostoId] = useState(null);

  // Costos Nave
  const [costosNave, setCostosNave] = useState([]);
  const [costoNaveForm, setCostoNaveForm] = useState(initialCostoNaveForm);
  const [editingCostoNaveId, setEditingCostoNaveId] = useState(null);

  // Vendedores
  const [vendedores, setVendedores] = useState([]);
  const [vendedorForm, setVendedorForm] = useState(initialVendedorForm);
  const [editingVendedorId, setEditingVendedorId] = useState(null);
  const [selectedSucursalVendedores, setSelectedSucursalVendedores] = useState('');

  // Usuarios
  const [usuarios, setUsuarios] = useState([]);
  const [usuarioForm, setUsuarioForm] = useState(initialUsuarioForm);
  const [editingUsuarioId, setEditingUsuarioId] = useState(null);
  const [usuarioModalMode, setUsuarioModalMode] = useState('create');
  const [searchUsuarios, setSearchUsuarios] = useState('');
  const [roleFilter, setRoleFilter] = useState('todos');
  const [deleteUsuarioTarget, setDeleteUsuarioTarget] = useState(null);
  const [deleteUsuarioLoading, setDeleteUsuarioLoading] = useState(false);

  // Shared
  const [errors, setErrors] = useState({ sucursal: {}, caja: {}, costo: {}, costoNave: {}, vendedor: {}, usuario: {} });
  const [saving, setSaving] = useState({ sucursal: false, caja: false, costo: false, costoNave: false, vendedor: false, usuario: false });
  const [loadingSections, setLoadingSections] = useState({
    sucursales: true, cajas: true, costos: true, vendedores: true, usuarios: true,
  });
  const [activeModal, setActiveModal] = useState(null);

  const sucursalMap = useMemo(() => {
    return sucursales.reduce((acc, s) => { acc[s.id_sucursal] = s.nombre || `Sucursal #${s.id_sucursal}`; return acc; }, {});
  }, [sucursales]);

  const totalSaldo = useMemo(() => cajas.reduce((acc, c) => acc + (Number(c.saldo) || 0), 0), [cajas]);

  const filteredVendedores = useMemo(() => {
    if (!selectedSucursalVendedores) return vendedores;
    return vendedores.filter(v => String(v.id_sucursal) === String(selectedSucursalVendedores));
  }, [selectedSucursalVendedores, vendedores]);

  const filteredUsuarios = useMemo(() => {
    const term = normalizeText(searchUsuarios);
    return usuarios.filter((u) => {
      if (roleFilter !== 'todos' && u.rol !== roleFilter) return false;
      if (!term) return true;
      return (
        normalizeText(u.nombre).includes(term) ||
        normalizeText(u.username).includes(term) ||
        normalizeText(u.email).includes(term) ||
        normalizeText(u.sucursal?.nombre ?? '').includes(term)
      );
    });
  }, [usuarios, searchUsuarios, roleFilter]);

  const usuarioStats = useMemo(() => {
    const activos = usuarios.filter(u => u.activo).length;
    return { total: usuarios.length, activos, inactivos: usuarios.length - activos };
  }, [usuarios]);

  const formatPercent = v => (v === null || v === undefined || v === '') ? '—' : `${Number(v).toFixed(2)}%`;

  const currentLogoPreview = logoPreview || (sucursalForm.logo?.trim() ? buildLogoUrl(sucursalForm.logo.trim()) : '');

  const rememberScroll = () => { scrollRef.current = { pending: true, y: window.scrollY }; };
  const restoreScroll = () => {
    if (!scrollRef.current.pending) return;
    const { y } = scrollRef.current;
    scrollRef.current = { pending: false, y: 0 };
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' })));
  };

  // ─── Loaders ───
  const loadSucursales = useCallback(async () => {
    setLoadingSections(p => ({ ...p, sucursales: true }));
    try { setSucursales(await sucursalService.getAll().then(d => Array.isArray(d) ? d : [])); }
    catch (e) { window.alert(e.message); }
    finally { setLoadingSections(p => ({ ...p, sucursales: false })); }
  }, []);

  const loadCajas = useCallback(async (customFilter) => {
    setLoadingSections(p => ({ ...p, cajas: true }));
    try {
      const f = customFilter ?? selectedSucursalFilter;
      const params = f && f !== 'TODAS' ? { id_sucursal: Number(f) } : {};
      setCajas(await cajaService.getAll(params).then(d => Array.isArray(d) ? d : []));
    } catch (e) { window.alert(e.message); }
    finally { setLoadingSections(p => ({ ...p, cajas: false })); }
  }, [selectedSucursalFilter]);

  const loadCostos = useCallback(async () => {
    setLoadingSections(p => ({ ...p, costos: true }));
    try {
      const data = await costosService.getAll();
      const regs = Array.isArray(data) ? data : [];
      setCostos(regs);
      if (!regs.length) { setEditingCostoId(null); setCostoForm(initialCostoForm); }
      else {
        setEditingCostoId(prev => prev ?? regs[0].id_costos ?? null);
        setCostoForm(prev => {
          if (Object.values(prev).some(v => v && v !== '')) return prev;
          const f = regs[0];
          return { id_costos: f.id_costos ?? null, cobro_debito: f.cobro_debito ?? '', cobro_credito: f.cobro_credito ?? '', cuotas_3: f.cuotas_3 ?? '', cuotas_6: f.cuotas_6 ?? '', cuotas_9: f.cuotas_9 ?? '', cuotas_12: f.cuotas_12 ?? '' };
        });
      }
    } catch (e) { window.alert(e.message); }
    finally { setLoadingSections(p => ({ ...p, costos: false })); }
  }, []);

  const loadCostosNave = useCallback(async () => {
    try {
      const data = await costosService.getAllNave();
      const regs = Array.isArray(data) ? data : [];
      setCostosNave(regs);
      if (!regs.length) { setEditingCostoNaveId(null); setCostoNaveForm(initialCostoNaveForm); }
      else {
        setEditingCostoNaveId(prev => prev ?? regs[0].id_costos_nave ?? null);
        setCostoNaveForm(prev => {
          if (Object.values(prev).some(v => v && v !== '')) return prev;
          const f = regs[0];
          return { id_costos_nave: f.id_costos_nave ?? null, cuotas_3: f.cuotas_3 ?? '', cuotas_6: f.cuotas_6 ?? '' };
        });
      }
    } catch (e) { window.alert(e.message); }
  }, []);

  const loadVendedores = useCallback(async () => {
    setLoadingSections(p => ({ ...p, vendedores: true }));
    try { setVendedores(await vendedorService.getAll().then(d => Array.isArray(d) ? d : [])); }
    catch (e) { window.alert(e.message); }
    finally { setLoadingSections(p => ({ ...p, vendedores: false })); }
  }, []);

  const loadUsuarios = useCallback(async () => {
    setLoadingSections(p => ({ ...p, usuarios: true }));
    try { setUsuarios(await usuariosService.getAll()); }
    catch (e) { window.alert(e.message || 'Error al cargar usuarios'); }
    finally { setLoadingSections(p => ({ ...p, usuarios: false })); restoreScroll(); }
  }, []);

  useEffect(() => { loadSucursales(); }, [loadSucursales]);
  useEffect(() => { loadCajas(); }, [loadCajas]);
  useEffect(() => { loadCostos(); }, [loadCostos]);
  useEffect(() => { loadCostosNave(); }, [loadCostosNave]);
  useEffect(() => { loadVendedores(); }, [loadVendedores]);
  useEffect(() => { loadUsuarios(); }, [loadUsuarios]);

  useEffect(() => {
    setCajaForm(p => { if (p.id_sucursal || !selectedSucursalFilter) return p; return { ...p, id_sucursal: selectedSucursalFilter }; });
  }, [selectedSucursalFilter]);

  useEffect(() => {
    setVendedorForm(p => { if (p.id_sucursal || !selectedSucursalVendedores) return p; return { ...p, id_sucursal: selectedSucursalVendedores }; });
  }, [selectedSucursalVendedores]);

  useEffect(() => { return () => { if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview); }; }, [logoPreview]);

  // ─── Reset helpers ───
  const resetForm = (type) => {
    const resets = {
      sucursal: () => { setEditingSucursalId(null); setSucursalForm(initialSucursalForm); setLogoFile(null); setLogoPreview(''); },
      caja: () => { setEditingCajaId(null); setCajaForm(initialCajaForm); },
      costo: () => { setEditingCostoId(null); setCostoForm(initialCostoForm); },
      costoNave: () => { setEditingCostoNaveId(null); setCostoNaveForm(initialCostoNaveForm); },
      vendedor: () => { setEditingVendedorId(null); setVendedorForm(initialVendedorForm); },
      usuario: () => { setEditingUsuarioId(null); setUsuarioForm(initialUsuarioForm); setUsuarioModalMode('create'); },
    };
    resets[type]?.();
    setErrors(p => ({ ...p, [type]: {} }));
  };

  const closeModal = (type) => {
    resetForm(type);
    setActiveModal(p => (p === type ? null : p));
  };

  // ─── Sucursal handlers ───
  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    setErrors(p => ({ ...p, sucursal: { ...p.sucursal, logoFile: undefined } }));
    if (!file) { setLogoFile(null); setLogoPreview(''); return; }
    if (file.type !== 'image/png') {
      setErrors(p => ({ ...p, sucursal: { ...p.sucursal, logoFile: 'Solo se admiten archivos PNG' } }));
      e.target.value = ''; setLogoFile(null); setLogoPreview(''); return;
    }
    if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleSucursalSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!sucursalForm.nombre.trim()) errs.nombre = 'Ingresá un nombre para la sucursal';
    if (logoFile && logoFile.type !== 'image/png') errs.logoFile = 'Solo se admiten archivos PNG';
    setErrors(p => ({ ...p, sucursal: errs }));
    if (Object.keys(errs).length) return;

    setSaving(p => ({ ...p, sucursal: true }));
    try {
      const nombre = sucursalForm.nombre.trim();
      const direccion = sucursalForm.direccion.trim();
      const telefono = sucursalForm.telefono.trim();
      let payload;
      if (logoFile) {
        payload = new FormData();
        payload.append('nombre', nombre);
        if (direccion) payload.append('direccion', direccion);
        if (telefono) payload.append('telefono', telefono);
        payload.append('logo', logoFile);
      } else {
        payload = { nombre, direccion: direccion || null, telefono: telefono || null };
        if (!editingSucursalId) payload.logo = null;
        else if (sucursalForm.logo?.trim()) payload.logo = sucursalForm.logo.trim();
      }
      if (editingSucursalId) { await sucursalService.update(editingSucursalId, payload); window.alert('Sucursal actualizada'); }
      else { await sucursalService.create(payload); window.alert('Sucursal creada'); }
      await loadSucursales(); await loadCajas(selectedSucursalFilter); await loadCostos(); await loadVendedores();
      closeModal('sucursal');
    } catch (e) { window.alert(e.message); }
    finally { setSaving(p => ({ ...p, sucursal: false })); }
  };

  const startEditSucursal = (s) => {
    setEditingSucursalId(s.id_sucursal);
    setSucursalForm({ nombre: s.nombre ?? '', direccion: s.direccion ?? '', logo: s.logo ?? '', telefono: s.telefono ?? '' });
    setLogoFile(null); setLogoPreview(buildLogoUrl(s.logo) || '');
    setErrors(p => ({ ...p, sucursal: {} }));
    setActiveModal('sucursal');
  };

  const handleDeleteSucursal = async (id) => {
    if (!window.confirm('¿Eliminar esta sucursal? Esta acción no se puede deshacer.')) return;
    try {
      await sucursalService.remove(id);
      window.alert('Sucursal eliminada');
      if (editingSucursalId === id) resetForm('sucursal');
      await loadSucursales();
      if (selectedSucursalFilter === String(id)) { setSelectedSucursalFilter(''); await loadCajas(''); }
      else { await loadCajas(selectedSucursalFilter); }
      await loadCostos(); await loadVendedores();
    } catch (e) { window.alert(e.message); }
  };

  // ─── Caja handlers ───
  const handleCajaSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!cajaForm.nombre.trim()) errs.nombre = 'El nombre es obligatorio';
    if (!cajaForm.id_sucursal) errs.id_sucursal = 'Seleccioná una sucursal';
    setErrors(p => ({ ...p, caja: errs }));
    if (Object.keys(errs).length) return;

    setSaving(p => ({ ...p, caja: true }));
    try {
      const payload = { id_sucursal: Number(cajaForm.id_sucursal), nombre: cajaForm.nombre.trim(), tipo: cajaForm.tipo?.trim() || 'General', moneda: cajaForm.moneda || 'ARS' };
      const nextFilter = String(payload.id_sucursal);
      if (editingCajaId) { await cajaService.update(editingCajaId, payload); window.alert('Caja actualizada'); }
      else { await cajaService.create(payload); window.alert('Caja creada'); }
      setSelectedSucursalFilter(nextFilter); await loadCajas(nextFilter); closeModal('caja');
    } catch (e) { window.alert(e.message); }
    finally { setSaving(p => ({ ...p, caja: false })); }
  };

  const startEditCaja = (c) => {
    setEditingCajaId(c.id_caja);
    setCajaForm({ nombre: c.nombre ?? '', id_sucursal: c.id_sucursal ? String(c.id_sucursal) : '', tipo: c.tipo ?? 'General', moneda: c.moneda ?? 'ARS' });
    setErrors(p => ({ ...p, caja: {} }));
    setActiveModal('caja');
  };

  const handleDeleteCaja = async (id) => {
    if (!window.confirm('¿Eliminar esta caja?')) return;
    try { await cajaService.remove(id); window.alert('Caja eliminada'); if (editingCajaId === id) resetForm('caja'); await loadCajas(selectedSucursalFilter); }
    catch (e) { window.alert(e.message); }
  };

  // ─── Costo handlers ───
  const handleCostoSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    ['cobro_debito', 'cobro_credito', 'cuotas_3', 'cuotas_6', 'cuotas_9', 'cuotas_12'].forEach(f => {
      if (costoForm[f] === '' || Number.isNaN(Number(costoForm[f]))) errs[f] = 'Valor inválido';
    });
    setErrors(p => ({ ...p, costo: errs }));
    if (Object.keys(errs).length) return;

    setSaving(p => ({ ...p, costo: true }));
    try {
      const payload = { id_costos: editingCostoId, cobro_debito: Number(costoForm.cobro_debito), cobro_credito: Number(costoForm.cobro_credito), cuotas_3: Number(costoForm.cuotas_3), cuotas_6: Number(costoForm.cuotas_6), cuotas_9: Number(costoForm.cuotas_9), cuotas_12: Number(costoForm.cuotas_12) };
      await costosService.save(payload);
      window.alert(editingCostoId ? 'Costos actualizados' : 'Costos creados');
      await loadCostos(); closeModal('costo');
    } catch (e) { window.alert(e.message); }
    finally { setSaving(p => ({ ...p, costo: false })); }
  };

  const startEditCosto = (c) => {
    setEditingCostoId(c.id_costos ?? c.id_costo ?? null);
    setCostoForm({ id_costos: c.id_costos ?? c.id_costo ?? null, cobro_debito: c.cobro_debito ?? '', cobro_credito: c.cobro_credito ?? '', cuotas_3: c.cuotas_3 ?? '', cuotas_6: c.cuotas_6 ?? '', cuotas_9: c.cuotas_9 ?? '', cuotas_12: c.cuotas_12 ?? '' });
    setErrors(p => ({ ...p, costo: {} }));
    setActiveModal('costo');
  };

  const handleDeleteCosto = async (id) => {
    if (!window.confirm('¿Eliminar este costo?')) return;
    try { await costosService.remove(id); window.alert('Costo eliminado'); if (editingCostoId === id) resetForm('costo'); await loadCostos(); }
    catch (e) { window.alert(e.message); }
  };

  // ─── Costo Nave handlers ───
  const handleCostoNaveSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    ['cuotas_3', 'cuotas_6'].forEach(f => {
      if (costoNaveForm[f] === '' || Number.isNaN(Number(costoNaveForm[f]))) errs[f] = 'Valor inválido';
    });
    setErrors(p => ({ ...p, costoNave: errs }));
    if (Object.keys(errs).length) return;

    setSaving(p => ({ ...p, costoNave: true }));
    try {
      const payload = { id_costos_nave: editingCostoNaveId, cuotas_3: Number(costoNaveForm.cuotas_3), cuotas_6: Number(costoNaveForm.cuotas_6) };
      await costosService.saveNave(payload);
      window.alert(editingCostoNaveId ? 'Costos Nave actualizados' : 'Costos Nave creados');
      await loadCostosNave(); closeModal('costoNave');
    } catch (e) { window.alert(e.message); }
    finally { setSaving(p => ({ ...p, costoNave: false })); }
  };

  const startEditCostoNave = (c) => {
    setEditingCostoNaveId(c.id_costos_nave ?? null);
    setCostoNaveForm({ id_costos_nave: c.id_costos_nave ?? null, cuotas_3: c.cuotas_3 ?? '', cuotas_6: c.cuotas_6 ?? '' });
    setErrors(p => ({ ...p, costoNave: {} }));
    setActiveModal('costoNave');
  };

  // ─── Vendedor handlers ───
  const handleVendedorSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!vendedorForm.id_sucursal) errs.id_sucursal = 'Seleccioná una sucursal';
    if (!vendedorForm.nombre.trim()) errs.nombre = 'Ingresá el nombre';
    setErrors(p => ({ ...p, vendedor: errs }));
    if (Object.keys(errs).length) return;

    setSaving(p => ({ ...p, vendedor: true }));
    try {
      const payload = { id_sucursal: Number(vendedorForm.id_sucursal), nombre: vendedorForm.nombre.trim(), apellido: vendedorForm.apellido?.trim() || null };
      if (editingVendedorId) { await vendedorService.update(editingVendedorId, payload); window.alert('Vendedor actualizado'); }
      else { await vendedorService.create(payload); window.alert('Vendedor creado'); }
      setSelectedSucursalVendedores(String(payload.id_sucursal)); await loadVendedores(); closeModal('vendedor');
    } catch (e) { window.alert(e.message); }
    finally { setSaving(p => ({ ...p, vendedor: false })); }
  };

  const startEditVendedor = (v) => {
    setEditingVendedorId(v.id_vendedor ?? null);
    setVendedorForm({ id_sucursal: v.id_sucursal ? String(v.id_sucursal) : '', nombre: v.nombre ?? '', apellido: v.apellido ?? '' });
    setErrors(p => ({ ...p, vendedor: {} }));
    if (v.id_sucursal) setSelectedSucursalVendedores(String(v.id_sucursal));
    setActiveModal('vendedor');
  };

  const handleDeleteVendedor = async (id) => {
    if (!window.confirm('¿Eliminar este vendedor?')) return;
    try { await vendedorService.remove(id); window.alert('Vendedor eliminado'); if (editingVendedorId === id) resetForm('vendedor'); await loadVendedores(); }
    catch (e) { window.alert(e.message); }
  };

  // ─── Usuario handlers ───
  const openUsuarioModal = (mode = 'create', u = null) => {
    setUsuarioModalMode(mode);
    setErrors(p => ({ ...p, usuario: {} }));
    if (mode === 'edit' && u) {
      const rolValido = rolesPermitidos.includes(u.rol) ? u.rol : rolesPermitidos[0];
      setUsuarioForm({ nombre: u.nombre ?? '', username: u.username ?? '', email: u.email ?? '', password: '', rol: rolValido, id_sucursal: u.id_sucursal ? String(u.id_sucursal) : '', activo: Boolean(u.activo) });
      setEditingUsuarioId(u.id_usuario);
    } else {
      setUsuarioForm(initialUsuarioForm);
      setEditingUsuarioId(null);
    }
    setActiveModal('usuario');
  };

  const handleUsuarioSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!usuarioForm.nombre.trim()) errs.nombre = 'El nombre es obligatorio';
    if (!usuarioForm.username.trim()) errs.username = 'El usuario es obligatorio';
    if (!usuarioForm.email.trim()) errs.email = 'El email es obligatorio';
    else if (!/^\S+@\S+\.\S+$/.test(usuarioForm.email)) errs.email = 'Email inválido';
    if (usuarioModalMode === 'create') {
      if (!usuarioForm.password.trim()) errs.password = 'La contraseña es obligatoria';
      else if (usuarioForm.password.trim().length < 6) errs.password = 'Mínimo 6 caracteres';
    } else if (usuarioForm.password.trim() && usuarioForm.password.trim().length < 6) errs.password = 'Mínimo 6 caracteres';
    if (!usuarioForm.id_sucursal) errs.id_sucursal = 'Seleccioná una sucursal';
    if (!usuarioForm.rol) errs.rol = 'Seleccioná un rol';
    setErrors(p => ({ ...p, usuario: errs }));
    if (Object.keys(errs).length) return;

    setSaving(p => ({ ...p, usuario: true }));
    try {
      const payload = { nombre: usuarioForm.nombre.trim(), username: usuarioForm.username.trim(), email: usuarioForm.email.trim(), rol: usuarioForm.rol, id_sucursal: Number(usuarioForm.id_sucursal), activo: Boolean(usuarioForm.activo) };
      if (usuarioModalMode === 'create') payload.password = usuarioForm.password.trim();
      else if (usuarioForm.password.trim()) payload.password = usuarioForm.password.trim();

      if (usuarioModalMode === 'create') { await usuariosService.create(payload); window.alert('Usuario creado'); }
      else { rememberScroll(); await usuariosService.update(editingUsuarioId, payload); window.alert('Usuario actualizado'); }
      await loadUsuarios(); closeModal('usuario');
    } catch (e) { window.alert(e.message || 'Error al guardar'); }
    finally { setSaving(p => ({ ...p, usuario: false })); }
  };

  const handleConfirmDeleteUsuario = async () => {
    if (!deleteUsuarioTarget) return;
    setDeleteUsuarioLoading(true);
    try {
      rememberScroll();
      await usuariosService.remove(deleteUsuarioTarget.id_usuario);
      window.alert('Usuario eliminado');
      await loadUsuarios();
      setDeleteUsuarioTarget(null);
    } catch (e) { window.alert(e.message || 'Error al eliminar'); }
    finally { setDeleteUsuarioLoading(false); }
  };

  const getInitials = (u) => {
    if (u.nombre) return u.nombre.split(' ').filter(Boolean).slice(0, 2).map(p => p.charAt(0).toUpperCase()).join('');
    return (u.username ?? '?').charAt(0).toUpperCase();
  };

  // ─── Render ───
  return (
    <div className="cfg-page">
      <header className="cfg-header">
        <div>
          <h1><FiSettings /> Configuración</h1>
          <p>Administrá sucursales, usuarios, cajas, costos y vendedores.</p>
        </div>
      </header>

      <nav className="cfg-tabs">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`cfg-tab ${activeTab === tab.id ? 'cfg-tab-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="cfg-content">
        {/* ═══ SUCURSALES ═══ */}
        {activeTab === 'sucursales' && (
          <section className="cfg-section">
            <div className="cfg-section-toolbar">
              <div className="cfg-section-info">
                <FiLayers /> <span>{sucursales.length} sucursal{sucursales.length !== 1 ? 'es' : ''}</span>
              </div>
              <div className="cfg-section-actions">
                <button type="button" className="cfg-btn cfg-btn-ghost" onClick={loadSucursales}><FiRefreshCw /> Recargar</button>
                <button type="button" className="cfg-btn cfg-btn-primary" onClick={() => { resetForm('sucursal'); setActiveModal('sucursal'); }}><FiPlus /> Agregar</button>
              </div>
            </div>

            {loadingSections.sucursales ? <div className="cfg-empty">Cargando sucursales...</div> : sucursales.length === 0 ? (
              <div className="cfg-empty"><FiLayers /><p>No hay sucursales registradas.</p></div>
            ) : (
              <div className="cfg-table-wrap">
                <table className="cfg-table">
                  <thead><tr><th>Nombre</th><th>Dirección</th><th>Teléfono</th><th>Logo</th><th>Acciones</th></tr></thead>
                  <tbody>
                    {sucursales.map(s => (
                      <tr key={s.id_sucursal}>
                        <td className="cfg-td-bold">{s.nombre || 'Sin nombre'}</td>
                        <td>{s.direccion || '—'}</td>
                        <td>{s.telefono || '—'}</td>
                        <td>{s.logo ? <img src={buildLogoUrl(s.logo)} alt="" className="cfg-logo-thumb" /> : '—'}</td>
                        <td className="cfg-actions">
                          <button type="button" className="cfg-icon-btn" onClick={() => startEditSucursal(s)} title="Editar"><FiEdit2 /></button>
                          <button type="button" className="cfg-icon-btn cfg-danger" onClick={() => handleDeleteSucursal(s.id_sucursal)} title="Eliminar"><FiTrash2 /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ═══ USUARIOS ═══ */}
        {activeTab === 'usuarios' && (
          <section className="cfg-section">
            <div className="cfg-stats-row">
              <div className="cfg-stat"><span>Total</span><strong>{usuarioStats.total}</strong></div>
              <div className="cfg-stat cfg-stat-success"><span>Activos</span><strong>{usuarioStats.activos}</strong></div>
              <div className="cfg-stat cfg-stat-warning"><span>Inactivos</span><strong>{usuarioStats.inactivos}</strong></div>
            </div>

            <div className="cfg-section-toolbar">
              <div className="cfg-search">
                <FiSearch className="cfg-search-icon" />
                <input type="text" placeholder="Buscar por nombre, usuario, email o sucursal" value={searchUsuarios} onChange={e => setSearchUsuarios(e.target.value)} />
              </div>
              <div className="cfg-filter-inline">
                <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
                  <option value="todos">Todos los roles</option>
                  {TODOS_LOS_ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="cfg-section-actions">
                <button type="button" className="cfg-btn cfg-btn-ghost" onClick={loadUsuarios}><FiRefreshCw /> Recargar</button>
                <button type="button" className="cfg-btn cfg-btn-primary" onClick={() => openUsuarioModal('create')}><FiPlus /> Nuevo usuario</button>
              </div>
            </div>

            {loadingSections.usuarios ? <div className="cfg-empty">Cargando usuarios...</div> : filteredUsuarios.length === 0 ? (
              <div className="cfg-empty"><FiUsers /><p>No se encontraron usuarios.</p></div>
            ) : (
              <div className="cfg-table-wrap">
                <table className="cfg-table">
                  <thead><tr><th>Colaborador</th><th>Contacto</th><th>Rol</th><th>Sucursal</th><th>Estado</th><th>Acciones</th></tr></thead>
                  <tbody>
                    {filteredUsuarios.map(u => (
                      <tr key={u.id_usuario}>
                        <td>
                          <div className="cfg-user-identity">
                            <span className="cfg-avatar">{getInitials(u)}</span>
                            <div>
                              <p className="cfg-user-name">{u.nombre || 'Sin nombre'}</p>
                              <span className="cfg-user-username">@{u.username}</span>
                            </div>
                          </div>
                        </td>
                        <td>{u.email || '—'}</td>
                        <td><span className={`cfg-role-pill cfg-role-${u.rol || 'default'}`}>{u.rol || 'sin rol'}</span></td>
                        <td>{u.sucursal?.nombre || (u.id_sucursal ? `Sucursal #${u.id_sucursal}` : 'Sin asignar')}</td>
                        <td>
                          <div className="cfg-status">
                            <span className={`cfg-status-dot ${u.activo ? 'cfg-dot-success' : 'cfg-dot-danger'}`} />
                            {u.activo ? 'Activo' : 'Inactivo'}
                          </div>
                        </td>
                        <td className="cfg-actions">
                          <button type="button" className="cfg-icon-btn" onClick={() => openUsuarioModal('edit', u)} title="Editar"><FiEdit2 /></button>
                          <button type="button" className="cfg-icon-btn cfg-danger" onClick={() => setDeleteUsuarioTarget(u)} title="Eliminar"><FiTrash2 /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ═══ CAJAS ═══ */}
        {activeTab === 'cajas' && (
          <section className="cfg-section">
            <div className="cfg-section-toolbar">
              <div className="cfg-filter-inline">
                <label>Sucursal</label>
                <select value={selectedSucursalFilter} onChange={e => { setSelectedSucursalFilter(e.target.value); loadCajas(e.target.value); }}>
                  <option value="">Todas</option>
                  {sucursales.map(s => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
                </select>
              </div>
              <div className="cfg-section-info">
                <FiLayers /> <span>{cajas.length} cajas</span>
                <FiDollarSign /> <span>Saldo total: {totalSaldo.toFixed(2)}</span>
              </div>
              <div className="cfg-section-actions">
                <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => loadCajas()}><FiRefreshCw /> Recargar</button>
                <button type="button" className="cfg-btn cfg-btn-primary" onClick={() => { resetForm('caja'); setCajaForm(p => ({ ...p, id_sucursal: selectedSucursalFilter || '' })); setActiveModal('caja'); }}><FiPlus /> Agregar</button>
              </div>
            </div>

            {loadingSections.cajas ? <div className="cfg-empty">Cargando cajas...</div> : cajas.length === 0 ? (
              <div className="cfg-empty"><FiDollarSign /><p>No hay cajas para el filtro seleccionado.</p></div>
            ) : (
              <div className="cfg-table-wrap">
                <table className="cfg-table">
                  <thead><tr><th>Nombre</th><th>Sucursal</th><th>Tipo</th><th>Moneda</th><th>Saldo</th><th>Acciones</th></tr></thead>
                  <tbody>
                    {cajas.map(c => (
                      <tr key={c.id_caja}>
                        <td className="cfg-td-bold">{c.nombre || 'Sin nombre'}</td>
                        <td>{sucursalMap[c.id_sucursal] || `#${c.id_sucursal}`}</td>
                        <td>{c.tipo || 'General'}</td>
                        <td>{c.moneda || 'ARS'}</td>
                        <td>{Number(c.saldo ?? 0).toFixed(2)}</td>
                        <td className="cfg-actions">
                          <button type="button" className="cfg-icon-btn" onClick={() => startEditCaja(c)} title="Editar"><FiEdit2 /></button>
                          <button type="button" className="cfg-icon-btn cfg-danger" onClick={() => handleDeleteCaja(c.id_caja)} title="Eliminar"><FiTrash2 /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ═══ COSTOS ═══ */}
        {activeTab === 'costos' && (
          <>
            <section className="cfg-section">
              <h3 className="cfg-section-title">Costos Mercado Pago</h3>
              <div className="cfg-section-toolbar">
                <div className="cfg-section-info"><FiList /> <span>{costos.length} registro{costos.length !== 1 ? 's' : ''}</span></div>
                <div className="cfg-section-actions">
                  <button type="button" className="cfg-btn cfg-btn-ghost" onClick={loadCostos}><FiRefreshCw /> Recargar</button>
                  <button type="button" className="cfg-btn cfg-btn-primary" onClick={() => { resetForm('costo'); setActiveModal('costo'); }}><FiPlus /> Registrar</button>
                </div>
              </div>

              {loadingSections.costos ? <div className="cfg-empty">Cargando costos...</div> : costos.length === 0 ? (
                <div className="cfg-empty"><FiList /><p>No hay porcentajes configurados.</p></div>
              ) : (
                <div className="cfg-table-wrap">
                  <table className="cfg-table">
                    <thead><tr><th>Débito</th><th>Crédito</th><th>3 cuotas</th><th>6 cuotas</th><th>9 cuotas</th><th>12 cuotas</th><th>Acciones</th></tr></thead>
                    <tbody>
                      {costos.map(c => (
                        <tr key={c.id_costos ?? c.id_costo}>
                          <td>{formatPercent(c.cobro_debito)}</td>
                          <td>{formatPercent(c.cobro_credito)}</td>
                          <td>{formatPercent(c.cuotas_3)}</td>
                          <td>{formatPercent(c.cuotas_6)}</td>
                          <td>{formatPercent(c.cuotas_9)}</td>
                          <td>{formatPercent(c.cuotas_12)}</td>
                          <td className="cfg-actions">
                            <button type="button" className="cfg-icon-btn" onClick={() => startEditCosto(c)} title="Editar"><FiEdit2 /></button>
                            <button type="button" className="cfg-icon-btn cfg-danger" onClick={() => handleDeleteCosto(c.id_costos ?? c.id_costo)} title="Eliminar"><FiTrash2 /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="cfg-section" style={{ marginTop: '2rem' }}>
              <h3 className="cfg-section-title">Costos Nave (Cuota Simple)</h3>
              <div className="cfg-section-toolbar">
                <div className="cfg-section-info"><FiList /> <span>{costosNave.length} registro{costosNave.length !== 1 ? 's' : ''}</span></div>
                <div className="cfg-section-actions">
                  <button type="button" className="cfg-btn cfg-btn-ghost" onClick={loadCostosNave}><FiRefreshCw /> Recargar</button>
                  <button type="button" className="cfg-btn cfg-btn-primary" onClick={() => { resetForm('costoNave'); setActiveModal('costoNave'); }}><FiPlus /> Registrar</button>
                </div>
              </div>

              {costosNave.length === 0 ? (
                <div className="cfg-empty"><FiList /><p>No hay porcentajes de Nave configurados.</p></div>
              ) : (
                <div className="cfg-table-wrap">
                  <table className="cfg-table">
                    <thead><tr><th>3 cuotas</th><th>6 cuotas</th><th>Acciones</th></tr></thead>
                    <tbody>
                      {costosNave.map(c => (
                        <tr key={c.id_costos_nave}>
                          <td>{formatPercent(c.cuotas_3)}</td>
                          <td>{formatPercent(c.cuotas_6)}</td>
                          <td className="cfg-actions">
                            <button type="button" className="cfg-icon-btn" onClick={() => startEditCostoNave(c)} title="Editar"><FiEdit2 /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {/* ═══ VENDEDORES ═══ */}
        {activeTab === 'vendedores' && (
          <section className="cfg-section">
            <div className="cfg-section-toolbar">
              <div className="cfg-filter-inline">
                <label>Sucursal</label>
                <select value={selectedSucursalVendedores} onChange={e => setSelectedSucursalVendedores(e.target.value)}>
                  <option value="">Todas</option>
                  {sucursales.map(s => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
                </select>
              </div>
              <div className="cfg-section-info"><FiUsers /> <span>{filteredVendedores.length} vendedor{filteredVendedores.length !== 1 ? 'es' : ''}</span></div>
              <div className="cfg-section-actions">
                <button type="button" className="cfg-btn cfg-btn-ghost" onClick={loadVendedores}><FiRefreshCw /> Recargar</button>
                <button type="button" className="cfg-btn cfg-btn-primary" onClick={() => { resetForm('vendedor'); setVendedorForm(p => ({ ...p, id_sucursal: selectedSucursalVendedores || '' })); setActiveModal('vendedor'); }}><FiPlus /> Agregar</button>
              </div>
            </div>

            {loadingSections.vendedores ? <div className="cfg-empty">Cargando vendedores...</div> : filteredVendedores.length === 0 ? (
              <div className="cfg-empty"><FiUsers /><p>No hay vendedores para el filtro seleccionado.</p></div>
            ) : (
              <div className="cfg-table-wrap">
                <table className="cfg-table">
                  <thead><tr><th>Sucursal</th><th>Nombre</th><th>Apellido</th><th>Acciones</th></tr></thead>
                  <tbody>
                    {filteredVendedores.map(v => (
                      <tr key={v.id_vendedor}>
                        <td>{sucursalMap[v.id_sucursal] || `#${v.id_sucursal}`}</td>
                        <td className="cfg-td-bold">{v.nombre || '—'}</td>
                        <td>{v.apellido || '—'}</td>
                        <td className="cfg-actions">
                          <button type="button" className="cfg-icon-btn" onClick={() => startEditVendedor(v)} title="Editar"><FiEdit2 /></button>
                          <button type="button" className="cfg-icon-btn cfg-danger" onClick={() => handleDeleteVendedor(v.id_vendedor)} title="Eliminar"><FiTrash2 /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>

      {/* ═══ MODALS ═══ */}

      <ConfigModal title={editingSucursalId ? 'Editar sucursal' : 'Nueva sucursal'} isOpen={activeModal === 'sucursal'} onClose={() => closeModal('sucursal')}>
        <form onSubmit={handleSucursalSubmit} className="cfg-form">
          <label>Nombre <input type="text" value={sucursalForm.nombre} onChange={e => setSucursalForm(p => ({ ...p, nombre: e.target.value }))} placeholder="Ej: Casa Central" /></label>
          {errors.sucursal.nombre && <span className="cfg-error">{errors.sucursal.nombre}</span>}
          <label>Dirección <textarea rows={2} value={sucursalForm.direccion} onChange={e => setSucursalForm(p => ({ ...p, direccion: e.target.value }))} placeholder="Calle, número, localidad..." /></label>
          <label>Teléfono <input type="tel" value={sucursalForm.telefono} onChange={e => setSucursalForm(p => ({ ...p, telefono: e.target.value }))} placeholder="+54 11 5555-5555" /></label>
          <div className="cfg-logo-upload">
            <label className="cfg-logo-upload-input">Logo de la sucursal (PNG) <input type="file" accept="image/png" onChange={handleLogoFileChange} /></label>
            {errors.sucursal.logoFile && <span className="cfg-error">{errors.sucursal.logoFile}</span>}
            {currentLogoPreview && <div className="cfg-logo-preview"><img src={currentLogoPreview} alt="Vista previa" /><span>{sucursalForm.logo ? 'Logo actual' : 'Vista previa'}</span></div>}
            {sucursalForm.logo && !logoFile && <span className="cfg-hint">Se guarda en uploads/logos. Sin elegir otro archivo se mantiene el actual.</span>}
          </div>
          <div className="cfg-form-footer">
            <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => closeModal('sucursal')}>Cancelar</button>
            <button type="submit" className="cfg-btn cfg-btn-primary" disabled={saving.sucursal}>{saving.sucursal ? 'Guardando...' : editingSucursalId ? 'Guardar cambios' : 'Crear sucursal'}</button>
          </div>
        </form>
      </ConfigModal>

      <ConfigModal title={editingCajaId ? 'Editar caja' : 'Nueva caja'} isOpen={activeModal === 'caja'} onClose={() => closeModal('caja')}>
        <form onSubmit={handleCajaSubmit} className="cfg-form">
          <label>Sucursal
            <select value={cajaForm.id_sucursal} onChange={e => setCajaForm(p => ({ ...p, id_sucursal: e.target.value }))}>
              <option value="">Seleccioná una sucursal</option>
              {sucursales.map(s => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
            </select>
          </label>
          {errors.caja.id_sucursal && <span className="cfg-error">{errors.caja.id_sucursal}</span>}
          <label>Nombre <input type="text" value={cajaForm.nombre} onChange={e => setCajaForm(p => ({ ...p, nombre: e.target.value }))} placeholder="Ej: Caja Principal" /></label>
          {errors.caja.nombre && <span className="cfg-error">{errors.caja.nombre}</span>}
          <div className="cfg-form-row">
            <label>Tipo <input type="text" value={cajaForm.tipo} onChange={e => setCajaForm(p => ({ ...p, tipo: e.target.value }))} placeholder="General, Efectivo..." /></label>
            <label>Moneda
              <select value={cajaForm.moneda} onChange={e => setCajaForm(p => ({ ...p, moneda: e.target.value }))}>
                <option value="ARS">ARS</option><option value="USD">USD</option>
              </select>
            </label>
          </div>
          <div className="cfg-form-footer">
            <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => closeModal('caja')}>Cancelar</button>
            <button type="submit" className="cfg-btn cfg-btn-primary" disabled={saving.caja}>{saving.caja ? 'Guardando...' : editingCajaId ? 'Guardar cambios' : 'Crear caja'}</button>
          </div>
        </form>
      </ConfigModal>

      <ConfigModal title={editingCostoId ? 'Editar porcentajes' : 'Registrar porcentajes'} isOpen={activeModal === 'costo'} onClose={() => closeModal('costo')} size="lg">
        <form onSubmit={handleCostoSubmit} className="cfg-form">
          <div className="cfg-form-row">
            <label>Débito (%) <input type="number" step="0.01" value={costoForm.cobro_debito} onChange={e => setCostoForm(p => ({ ...p, cobro_debito: e.target.value }))} /></label>
            <label>Crédito (%) <input type="number" step="0.01" value={costoForm.cobro_credito} onChange={e => setCostoForm(p => ({ ...p, cobro_credito: e.target.value }))} /></label>
          </div>
          {(errors.costo.cobro_debito || errors.costo.cobro_credito) && <span className="cfg-error">Completá los valores correctamente</span>}
          <div className="cfg-form-row">
            <label>3 cuotas (%) <input type="number" step="0.01" value={costoForm.cuotas_3} onChange={e => setCostoForm(p => ({ ...p, cuotas_3: e.target.value }))} /></label>
            <label>6 cuotas (%) <input type="number" step="0.01" value={costoForm.cuotas_6} onChange={e => setCostoForm(p => ({ ...p, cuotas_6: e.target.value }))} /></label>
          </div>
          <div className="cfg-form-row">
            <label>9 cuotas (%) <input type="number" step="0.01" value={costoForm.cuotas_9} onChange={e => setCostoForm(p => ({ ...p, cuotas_9: e.target.value }))} /></label>
            <label>12 cuotas (%) <input type="number" step="0.01" value={costoForm.cuotas_12} onChange={e => setCostoForm(p => ({ ...p, cuotas_12: e.target.value }))} /></label>
          </div>
          <div className="cfg-form-footer">
            <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => closeModal('costo')}>Cancelar</button>
            <button type="submit" className="cfg-btn cfg-btn-primary" disabled={saving.costo}>{saving.costo ? 'Guardando...' : 'Guardar porcentajes'}</button>
          </div>
        </form>
      </ConfigModal>

      <ConfigModal title={editingCostoNaveId ? 'Editar costos Nave' : 'Registrar costos Nave'} isOpen={activeModal === 'costoNave'} onClose={() => closeModal('costoNave')}>
        <form onSubmit={handleCostoNaveSubmit} className="cfg-form">
          <div className="cfg-form-row">
            <label>3 cuotas (%) <input type="number" step="0.01" value={costoNaveForm.cuotas_3} onChange={e => setCostoNaveForm(p => ({ ...p, cuotas_3: e.target.value }))} /></label>
            <label>6 cuotas (%) <input type="number" step="0.01" value={costoNaveForm.cuotas_6} onChange={e => setCostoNaveForm(p => ({ ...p, cuotas_6: e.target.value }))} /></label>
          </div>
          {(errors.costoNave.cuotas_3 || errors.costoNave.cuotas_6) && <span className="cfg-error">Completá los valores correctamente</span>}
          <div className="cfg-form-footer">
            <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => closeModal('costoNave')}>Cancelar</button>
            <button type="submit" className="cfg-btn cfg-btn-primary" disabled={saving.costoNave}>{saving.costoNave ? 'Guardando...' : 'Guardar porcentajes'}</button>
          </div>
        </form>
      </ConfigModal>

      <ConfigModal title={editingVendedorId ? 'Editar vendedor' : 'Agregar vendedor'} isOpen={activeModal === 'vendedor'} onClose={() => closeModal('vendedor')}>
        <form onSubmit={handleVendedorSubmit} className="cfg-form">
          <label>Sucursal
            <select value={vendedorForm.id_sucursal} onChange={e => setVendedorForm(p => ({ ...p, id_sucursal: e.target.value }))}>
              <option value="">Seleccioná una sucursal</option>
              {sucursales.map(s => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
            </select>
          </label>
          {errors.vendedor.id_sucursal && <span className="cfg-error">{errors.vendedor.id_sucursal}</span>}
          <div className="cfg-form-row">
            <label>Nombre <input type="text" value={vendedorForm.nombre} onChange={e => setVendedorForm(p => ({ ...p, nombre: e.target.value }))} placeholder="Ej: Juan" /></label>
            <label>Apellido <input type="text" value={vendedorForm.apellido} onChange={e => setVendedorForm(p => ({ ...p, apellido: e.target.value }))} placeholder="Opcional" /></label>
          </div>
          {errors.vendedor.nombre && <span className="cfg-error">{errors.vendedor.nombre}</span>}
          <div className="cfg-form-footer">
            <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => closeModal('vendedor')}>Cancelar</button>
            <button type="submit" className="cfg-btn cfg-btn-primary" disabled={saving.vendedor}>{saving.vendedor ? 'Guardando...' : editingVendedorId ? 'Guardar cambios' : 'Agregar vendedor'}</button>
          </div>
        </form>
      </ConfigModal>

      <ConfigModal title={usuarioModalMode === 'create' ? 'Nuevo usuario' : 'Editar usuario'} isOpen={activeModal === 'usuario'} onClose={() => closeModal('usuario')}>
        <form onSubmit={handleUsuarioSubmit} className="cfg-form">
          <div className="cfg-form-row">
            <label>Nombre <input type="text" value={usuarioForm.nombre} onChange={e => setUsuarioForm(p => ({ ...p, nombre: e.target.value }))} /></label>
            <label>Usuario <input type="text" value={usuarioForm.username} onChange={e => setUsuarioForm(p => ({ ...p, username: e.target.value }))} /></label>
          </div>
          {(errors.usuario.nombre || errors.usuario.username) && <span className="cfg-error">{errors.usuario.nombre || errors.usuario.username}</span>}
          <div className="cfg-form-row">
            <label>Email <input type="email" value={usuarioForm.email} onChange={e => setUsuarioForm(p => ({ ...p, email: e.target.value }))} /></label>
            <label>Contraseña {usuarioModalMode === 'edit' && <span className="cfg-optional">(opcional)</span>}
              <input type="password" value={usuarioForm.password} onChange={e => setUsuarioForm(p => ({ ...p, password: e.target.value }))} placeholder={usuarioModalMode === 'edit' ? 'Dejar en blanco para no cambiar' : ''} />
            </label>
          </div>
          {(errors.usuario.email || errors.usuario.password) && <span className="cfg-error">{errors.usuario.email || errors.usuario.password}</span>}
          <div className="cfg-form-row">
            <label>Rol
              <select value={usuarioForm.rol} onChange={e => setUsuarioForm(p => ({ ...p, rol: e.target.value }))}>
                <option value="">Seleccioná un rol</option>
                {rolesPermitidos.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <label>Sucursal
              <select value={usuarioForm.id_sucursal} onChange={e => setUsuarioForm(p => ({ ...p, id_sucursal: e.target.value }))}>
                <option value="">Seleccioná una sucursal</option>
                {sucursales.map(s => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
              </select>
            </label>
          </div>
          {(errors.usuario.rol || errors.usuario.id_sucursal) && <span className="cfg-error">{errors.usuario.rol || errors.usuario.id_sucursal}</span>}
          <label className="cfg-checkbox">
            <input type="checkbox" checked={usuarioForm.activo} onChange={e => setUsuarioForm(p => ({ ...p, activo: e.target.checked }))} />
            Usuario activo
          </label>
          <div className="cfg-form-footer">
            <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => closeModal('usuario')}>Cancelar</button>
            <button type="submit" className="cfg-btn cfg-btn-primary" disabled={saving.usuario}>
              {saving.usuario ? 'Guardando...' : usuarioModalMode === 'create' ? 'Crear usuario' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </ConfigModal>

      {deleteUsuarioTarget && (
        <div className="cfg-modal-overlay" role="dialog" aria-modal="true">
          <div className="cfg-modal cfg-modal-sm" onClick={e => e.stopPropagation()}>
            <div className="cfg-modal-header">
              <h3>Eliminar usuario</h3>
              <button type="button" className="cfg-modal-close" onClick={() => !deleteUsuarioLoading && setDeleteUsuarioTarget(null)} aria-label="Cerrar"><FiX /></button>
            </div>
            <div className="cfg-modal-body">
              <p>¿Confirmás eliminar a <strong>{deleteUsuarioTarget.nombre || deleteUsuarioTarget.username}</strong>? Esta acción no se puede deshacer.</p>
              <div className="cfg-form-footer" style={{ marginTop: '1.5rem' }}>
                <button type="button" className="cfg-btn cfg-btn-ghost" onClick={() => setDeleteUsuarioTarget(null)} disabled={deleteUsuarioLoading}>Cancelar</button>
                <button type="button" className="cfg-btn cfg-btn-danger" onClick={handleConfirmDeleteUsuario} disabled={deleteUsuarioLoading}>{deleteUsuarioLoading ? 'Eliminando...' : 'Eliminar'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
