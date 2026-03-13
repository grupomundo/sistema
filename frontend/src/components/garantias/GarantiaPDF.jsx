import { Document, Page, View, Text, Image, StyleSheet } from '@react-pdf/renderer';
import { buildLogoUrl } from '../../utils/media.js';

const ACCENT = '#1a1a2e';
const MUTED = '#6b7280';
const BORDER = '#e5e7eb';
const BG_ALT = '#f9fafb';

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 32,
    fontSize: 8.5,
    fontFamily: 'Helvetica',
    color: ACCENT,
    backgroundColor: '#fff',
    lineHeight: 1.35,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 10,
  },
  logo: { width: 38, height: 38, objectFit: 'contain' },
  headerInfo: { flex: 1, gap: 1 },
  headerName: { fontSize: 13, fontWeight: 700, color: ACCENT, letterSpacing: 0.3 },
  headerSub: { fontSize: 7.5, color: MUTED },
  headerRight: { alignItems: 'flex-end', gap: 1 },
  docLabel: { fontSize: 7, color: MUTED, textTransform: 'uppercase', letterSpacing: 0.6 },
  docId: { fontSize: 11, fontWeight: 700, color: ACCENT },

  divider: { height: 0.6, backgroundColor: BORDER, marginBottom: 12 },
  dividerThin: { height: 0.4, backgroundColor: BORDER, marginVertical: 6 },

  row: { flexDirection: 'row', gap: 8 },
  col: { flex: 1 },

  sectionTitle: {
    fontSize: 7.5,
    fontWeight: 700,
    color: MUTED,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 5,
    marginTop: 10,
  },

  fieldLabel: { fontSize: 7, color: MUTED, marginBottom: 1 },
  fieldValue: { fontSize: 8.5, color: ACCENT, fontWeight: 500 },

  card: {
    borderWidth: 0.5,
    borderColor: BORDER,
    borderRadius: 3,
    padding: 8,
    marginBottom: 6,
  },

  fechaRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 4,
  },
  fechaBlock: { flexDirection: 'row', alignItems: 'center', gap: 4 },

  tableWrap: {
    borderWidth: 0.5,
    borderColor: BORDER,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
  },
  tHead: {
    flexDirection: 'row',
    backgroundColor: BG_ALT,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: BORDER,
  },
  tRow: {
    flexDirection: 'row',
    paddingVertical: 2.5,
    paddingHorizontal: 6,
    borderBottomWidth: 0.3,
    borderBottomColor: BORDER,
  },
  tRowLast: { borderBottomWidth: 0 },
  tH: { fontSize: 6.5, fontWeight: 700, color: MUTED, textTransform: 'uppercase', letterSpacing: 0.4 },
  tD: { fontSize: 8, color: ACCENT },
  colDesc: { flex: 3 },
  colQty: { flex: 0.6, textAlign: 'center' },
  colMon: { flex: 0.6, textAlign: 'center' },
  colPrice: { flex: 1.2, textAlign: 'right' },

  totalBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: BG_ALT,
    paddingVertical: 3,
    paddingHorizontal: 6,
    gap: 6,
  },
  totalLabel: { fontSize: 7.5, color: MUTED, fontWeight: 600 },
  totalValue: { fontSize: 9, color: ACCENT, fontWeight: 700 },

  badge: {
    backgroundColor: '#fffbeb',
    borderWidth: 0.5,
    borderColor: '#fde68a',
    borderRadius: 2,
    paddingVertical: 3,
    paddingHorizontal: 6,
    marginBottom: 5,
  },
  badgeText: { fontSize: 7, color: '#92400e', fontWeight: 500 },

  cotizRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 5,
  },
  cotizLabel: { fontSize: 7, color: MUTED },
  cotizValue: { fontSize: 8.5, fontWeight: 700, color: ACCENT },

  pagoMetodo: { flex: 2, fontSize: 8, color: ACCENT },
  pagoDetalle: { flex: 2, fontSize: 7.5, color: MUTED },
  pagoMonto: { flex: 1.2, fontSize: 8, color: ACCENT, fontWeight: 600, textAlign: 'right' },

  canjeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderBottomWidth: 0.3,
    borderBottomColor: BORDER,
  },
  canjeDesc: { flex: 3, fontSize: 8, color: ACCENT },
  canjeVal: { flex: 1.2, fontSize: 8, color: ACCENT, fontWeight: 600, textAlign: 'right' },

  descuentoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  descuentoText: { flex: 3, fontSize: 8, color: ACCENT },
  descuentoMonto: { flex: 1.2, fontSize: 8, color: '#dc2626', fontWeight: 600, textAlign: 'right' },

  coberturaWrap: {
    marginTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: BORDER,
    paddingTop: 6,
  },
  coberturaLine: { fontSize: 7.5, color: ACCENT, lineHeight: 1.4, marginBottom: 1.5 },
  coberturaBold: { fontWeight: 700 },

  footer: {
    marginTop: 'auto',
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: BORDER,
    textAlign: 'center',
  },
  footerText: { fontSize: 7, color: MUTED, lineHeight: 1.4 },
});

const fmt = (dateStr) => {
  if (!dateStr) return '-';
  try {
    return new Date(dateStr).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch { return dateStr; }
};

const money = (v, cur = 'ARS') => {
  const n = Number.isFinite(Number(v)) ? Number(v) : 0;
  const p = cur === 'USD' ? 'US$ ' : '$ ';
  return p + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const has = (v) => v !== null && v !== undefined && (typeof v !== 'string' || v.trim() !== '');

const resolveLogo = (s) => {
  if (!s) return '';
  if (s.logo_url) return s.logo_url;
  if (s.logo) return buildLogoUrl(s.logo);
  return '';
};

const buildCanjeLabel = (eq) => {
  const parts = [eq.modelo, eq.color, eq.almacenamiento].filter(Boolean);
  return parts.length ? parts.join(' - ') : 'Equipo en canje';
};

const Field = ({ label, value }) => (
  <View style={{ marginBottom: 3 }}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <Text style={styles.fieldValue}>{value || '-'}</Text>
  </View>
);

export const GarantiaPage = ({ garantia, sucursal, cliente, venta }) => {
  const logoSrc = resolveLogo(sucursal);
  const equipo = garantia?.equipo || {};
  const items = venta?.items || [];
  const pagos = venta?.pagos || [];
  const planCanje = Array.isArray(venta?.plan_canje) ? venta.plan_canje : [];
  const descuentos = Array.isArray(venta?.descuentos) ? venta.descuentos : [];
  const cotizacion = venta?.cotizacion;
  const totalEquipos = venta?.total_equipos ?? 1;
  const multi = totalEquipos > 1;

  return (
    <Page size="A4" style={styles.page}>
      {/* ── Header ── */}
      <View style={styles.header}>
        {logoSrc ? <Image style={styles.logo} src={logoSrc} /> : null}
        <View style={styles.headerInfo}>
          <Text style={styles.headerName}>{sucursal?.nombre || 'Local'}</Text>
          {has(sucursal?.direccion) && <Text style={styles.headerSub}>{sucursal.direccion}</Text>}
          {has(sucursal?.telefono) && <Text style={styles.headerSub}>Tel: {sucursal.telefono}</Text>}
        </View>
        <View style={styles.headerRight}>
          <Text style={styles.docLabel}>Garantía</Text>
          <Text style={styles.docId}>N° {garantia?.id ?? '-'}</Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* ── Fechas ── */}
      <View style={styles.fechaRow}>
        <View style={styles.fechaBlock}>
          <Text style={styles.fieldLabel}>Inicio:</Text>
          <Text style={styles.fieldValue}>{fmt(garantia?.fecha_inicio)}</Text>
        </View>
        <View style={styles.fechaBlock}>
          <Text style={styles.fieldLabel}>Vencimiento:</Text>
          <Text style={styles.fieldValue}>{fmt(garantia?.fecha_fin)}</Text>
        </View>
        {has(venta?.fecha) && (
          <View style={styles.fechaBlock}>
            <Text style={styles.fieldLabel}>Fecha de venta:</Text>
            <Text style={styles.fieldValue}>{fmt(venta.fecha)}</Text>
          </View>
        )}
      </View>

      {/* ── Cliente + Equipo ── */}
      <View style={styles.row}>
        {Boolean(cliente) && (
          <View style={styles.col}>
            <Text style={styles.sectionTitle}>Cliente</Text>
            <View style={styles.card}>
              <Field label="Nombre" value={[cliente.nombre, cliente.apellido].filter(Boolean).join(' ')} />
              {has(cliente.dni) && <Field label="DNI" value={cliente.dni} />}
              {has(cliente.telefono) && <Field label="Teléfono" value={cliente.telefono} />}
              {has(cliente.email) && <Field label="Email" value={cliente.email} />}
            </View>
          </View>
        )}
        <View style={styles.col}>
          <Text style={styles.sectionTitle}>Equipo</Text>
          <View style={styles.card}>
            {has(equipo.marca) && <Field label="Marca" value={equipo.marca} />}
            {has(equipo.modelo) && <Field label="Modelo" value={equipo.modelo} />}
            {has(equipo.color) && <Field label="Color" value={equipo.color} />}
            {has(equipo.almacenamiento) && <Field label="Almacenamiento" value={equipo.almacenamiento} />}
            {has(equipo.imei) && <Field label="IMEI" value={equipo.imei} />}
          </View>
        </View>
      </View>

      {/* ── Detalle de la Venta ── */}
      {items.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Detalle de la Venta</Text>

          {multi && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                Venta con {totalEquipos} equipos — importes y pagos corresponden al total de la operación.
              </Text>
            </View>
          )}

          {has(cotizacion) && (
            <View style={styles.cotizRow}>
              <Text style={styles.cotizLabel}>Cotización dólar:</Text>
              <Text style={styles.cotizValue}>{money(cotizacion)}</Text>
            </View>
          )}

          <View style={styles.tableWrap}>
            <View style={styles.tHead}>
              <Text style={[styles.tH, styles.colDesc]}>Descripción</Text>
              <Text style={[styles.tH, styles.colQty]}>Cant.</Text>
              <Text style={[styles.tH, styles.colMon]}>Mon.</Text>
              <Text style={[styles.tH, styles.colPrice]}>Precio</Text>
            </View>
            {items.map((item, i) => (
              <View key={i} style={[styles.tRow, i === items.length - 1 && styles.tRowLast]}>
                <Text style={[styles.tD, styles.colDesc]}>{item.descripcion || `${item.tipo || 'Item'} #${item.id_item || ''}`}</Text>
                <Text style={[styles.tD, styles.colQty]}>{item.cantidad || 1}</Text>
                <Text style={[styles.tD, styles.colMon]}>{item.moneda || 'USD'}</Text>
                <Text style={[styles.tD, styles.colPrice]}>{money(item.precio, item.moneda || 'USD')}</Text>
              </View>
            ))}
            {has(venta?.total) && (
              <View style={styles.totalBar}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalValue}>{money(venta.total)}</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* ── Descuentos ── */}
      {descuentos.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Descuentos Aplicados</Text>
          <View style={styles.tableWrap}>
            {descuentos.map((d, i) => (
              <View key={i} style={[styles.descuentoRow, i === descuentos.length - 1 && styles.tRowLast]}>
                <Text style={styles.descuentoText}>{d.comentario || 'Descuento'}</Text>
                <Text style={styles.descuentoMonto}>-{money(d.monto, d.moneda)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── Plan Canje ── */}
      {planCanje.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Plan Canje</Text>
          <View style={styles.tableWrap}>
            <View style={styles.tHead}>
              <Text style={[styles.tH, styles.colDesc]}>Equipo recibido</Text>
              <Text style={[styles.tH, styles.colPrice]}>Valor tasado</Text>
            </View>
            {planCanje.map((eq, i) => (
              <View key={i} style={[styles.canjeItem, i === planCanje.length - 1 && styles.tRowLast]}>
                <Text style={styles.canjeDesc}>{buildCanjeLabel(eq)}</Text>
                <Text style={styles.canjeVal}>{money(eq.valor_tasado)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* ── Pagos ── */}
      {pagos.length > 0 && (
        <View>
          <Text style={styles.sectionTitle}>Pagos Registrados</Text>
          <View style={styles.tableWrap}>
            <View style={styles.tHead}>
              <Text style={[styles.tH, { flex: 2 }]}>Método</Text>
              <Text style={[styles.tH, { flex: 2 }]}>Detalle</Text>
              <Text style={[styles.tH, { flex: 1.2, textAlign: 'right' }]}>Monto</Text>
            </View>
            {pagos.map((p, i) => {
              const det = [p.tarjeta, p.cantidad_cuotas ? `${p.cantidad_cuotas} cuotas` : null].filter(Boolean).join(' - ');
              return (
                <View key={i} style={[styles.tRow, i === pagos.length - 1 && styles.tRowLast]}>
                  <Text style={styles.pagoMetodo}>{p.metodo || '-'}</Text>
                  <Text style={styles.pagoDetalle}>{det || '-'}</Text>
                  <Text style={styles.pagoMonto}>{money(p.monto, p.moneda)}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* ── Cobertura ── */}
      <View style={styles.coberturaWrap}>
        <Text style={styles.sectionTitle}>Cobertura</Text>
        <Text style={styles.coberturaLine}>
          Cobertura por fallas de funcionamiento y defectos de fabricación: sistema operativo y componentes internos.
        </Text>
        <Text style={styles.coberturaLine}>
          <Text style={styles.coberturaBold}>No cubre:</Text> golpes, líquidos, manipulación de software/hardware o daños estéticos.
        </Text>
      </View>

      {/* ── Footer ── */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Garantía válida únicamente para el equipo indicado y durante el período especificado.
          Para hacer uso de la garantía, presente este documento en el local.
        </Text>
      </View>
    </Page>
  );
};

const GarantiaPDF = ({ garantia, sucursal, cliente, venta }) => (
  <Document>
    <GarantiaPage garantia={garantia} sucursal={sucursal} cliente={cliente} venta={venta} />
  </Document>
);

export default GarantiaPDF;
