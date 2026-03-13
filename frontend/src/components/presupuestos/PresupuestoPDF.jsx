import { Document, Page, View, Text, Image, StyleSheet } from '@react-pdf/renderer';
import { buildLogoUrl } from '../../utils/media.js';

const styles = StyleSheet.create({
  page: {
    padding: 28,
    fontSize: 10.5,
    fontFamily: 'Helvetica',
    color: '#0f172a',
    backgroundColor: '#fff',
    lineHeight: 1.4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    gap: 10,
    flexGrow: 1,
    alignItems: 'center',
  },
  logo: {
    width: 56,
    height: 56,
    objectFit: 'contain',
  },
  headerText: {
    justifyContent: 'center',
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: 700,
    color: '#0b1220',
  },
  subtitle: {
    fontSize: 10,
    color: '#475569',
  },
  meta: {
    fontSize: 9.5,
    textAlign: 'right',
    gap: 3,
    color: '#475569',
  },
  table: {
    borderWidth: 0.6,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 14,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    paddingVertical: 6,
  },
  tableHeaderCell: {
    paddingHorizontal: 8,
    fontSize: 9.5,
    fontWeight: 600,
    color: '#0f172a',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 0,
  },
  tableCell: {
    paddingHorizontal: 8,
    fontSize: 9.5,
    color: '#111827',
  },
  itemsSection: {
    marginTop: 12,
    marginBottom: 14,
    gap: 8,
  },
  itemsTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: '#0f172a',
  },
  itemCard: {
    borderWidth: 0.6,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    gap: 4,
    flexDirection: 'column',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  itemTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: '#0b1220',
    lineHeight: 1.2,
  },
  itemSubtitle: {
    fontSize: 10,
    color: '#475569',
  },
  itemPrice: {
    fontSize: 12,
    fontWeight: 700,
    color: '#0f172a',
  },
  itemMeta: {
    fontSize: 9.5,
    color: '#475569',
    lineHeight: 1.4,
  },
  summarySection: {
    marginTop: 6,
    marginBottom: 14,
    borderWidth: 0.6,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    gap: 6,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: 700,
    color: '#0f172a',
  },
  summaryRows: {
    gap: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    color: '#475569',
  },
  summaryValue: {
    fontSize: 10.5,
    fontWeight: 700,
    color: '#0f172a',
  },
  summaryMuted: {
    fontSize: 9.5,
    color: '#94a3b8',
  },
  strikeText: {
    textDecoration: 'line-through',
    color: '#94a3b8',
  },
  totals: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    fontSize: 10.5,
    fontWeight: 600,
    marginTop: 4,
    color: '#0f172a',
  },
  financingTitle: {
    fontSize: 11,
    fontWeight: 600,
    marginTop: 6,
    color: '#0f172a',
  },
  footer: {
    borderTopWidth: 0.6,
    borderColor: '#cbd5e1',
    paddingTop: 8,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  footerLogo: {
    width: 28,
    height: 28,
    objectFit: 'contain',
  },
  footerText: {
    fontSize: 9,
    color: '#475569',
  },
  footerTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: '#0f172a',
  },
  footerRight: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 2,
  },
  footerListItem: {
    fontSize: 9,
    color: '#475569',
  },
  descripcionSection: {
    marginTop: 12,
    marginBottom: 14,
    padding: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 0.6,
    borderColor: '#cbd5e1',
    borderRadius: 8,
  },
  descripcionTitle: {
    fontSize: 11,
    fontWeight: 600,
    color: '#0f172a',
    marginBottom: 6,
  },
  descripcionText: {
    fontSize: 10,
    color: '#475569',
    lineHeight: 1.5,
  },
});

const formatCurrency = (value, currency = 'USD') => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  try {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(Number(value));
  } catch {
    return `${currency} ${Number(value).toFixed(2)}`;
  }
};

const totalsByCurrency = items =>
  items.reduce((acc, item) => {
    const key = item.moneda ?? 'USD';
    acc[key] = (acc[key] ?? 0) + (item.subtotal || 0);
    return acc;
  }, {});

const resolveSucursalLogo = sucursal => {
  if (!sucursal) return '';

  if (sucursal.logo_url) return sucursal.logo_url;
  if (sucursal.logo) return buildLogoUrl(sucursal.logo);

  return '';
};

const resolveWhatsapp = sucursal => {
  if (!sucursal) return '—';
  // telefono es el campo de la BD por sucursal; numero por compatibilidad
  return sucursal.telefono || sucursal.numero || '—';
};

const PresupuestoPDF = ({
  sucursal,
  vendedor,
  items = [],
  fecha,
  numero,
  financiaciones = [],
  financiacionesCuotaSimple = [],
  usdBlue,
  descuentoPesos = 0,
  descuentoUSD = 0,
  adelantoPesos = 0,
  adelantoUSD = 0,
  descripcion = '',
}) => {
  const rows = items.map(item => ({
    ...item,
    subtotal: item.precio * item.cantidad,
  }));

  const totales = totalsByCurrency(rows);
  const logoSource = resolveSucursalLogo(sucursal);
  const whatsapp = resolveWhatsapp(sucursal);
  const financingRows = Array.isArray(financiaciones) ? financiaciones : [];
  const cuotaSimpleRows = Array.isArray(financiacionesCuotaSimple) ? financiacionesCuotaSimple : [];
  const hasFinancing = financingRows.length > 0;
  const hasCuotaSimple = cuotaSimpleRows.length > 0;
  
  // Calcular subtotales
  const subtotalUSD = totales['USD'] || 0;
  const subtotalARS = totales['ARS'] || 0;
  const descuentoUSDNum = Number(descuentoUSD) || 0;
  const adelantoUSDNum = Number(adelantoUSD) || 0;
  const descuentoPesosNum = Number(descuentoPesos) || 0;
  const adelantoPesosNum = Number(adelantoPesos) || 0;
  
  // Convertir subtotal USD a pesos si hay dólar blue
  const subtotalUSDPesos = usdBlue && subtotalUSD > 0 ? subtotalUSD * usdBlue : 0;
  const subtotalGeneralARS = subtotalARS + subtotalUSDPesos;

  // Convertir descuentos entre monedas
  const descuentoUSDPesos = usdBlue && descuentoUSDNum > 0 ? descuentoUSDNum * usdBlue : 0;
  const adelantoUSDPesos = usdBlue && adelantoUSDNum > 0 ? adelantoUSDNum * usdBlue : 0;
  const descuentoPesosEnUSD = usdBlue && descuentoPesosNum > 0 ? descuentoPesosNum / usdBlue : 0;
  const adelantoPesosEnUSD = usdBlue && adelantoPesosNum > 0 ? adelantoPesosNum / usdBlue : 0;

  // Pagos totales aplicados por moneda
  const pagosAplicadosUSD = descuentoUSDNum + adelantoUSDNum + descuentoPesosEnUSD + adelantoPesosEnUSD;
  const pagosAplicadosARS = descuentoPesosNum + adelantoPesosNum + descuentoUSDPesos + adelantoUSDPesos;

  const rowsWithAdjustments = rows.map(row => {
    const baseSubtotal = row.subtotal;
    let subtotalAjustado = baseSubtotal;
    if (row.moneda === 'USD' && subtotalUSD > 0 && pagosAplicadosUSD > 0) {
      const proporcion = baseSubtotal / subtotalUSD;
      const ajuste = pagosAplicadosUSD * proporcion;
      subtotalAjustado = Math.max(0, baseSubtotal - ajuste);
    } else if (row.moneda === 'ARS' && subtotalARS > 0 && pagosAplicadosARS > 0) {
      const proporcion = baseSubtotal / subtotalARS;
      const ajuste = pagosAplicadosARS * proporcion;
      subtotalAjustado = Math.max(0, baseSubtotal - ajuste);
    }
    return { ...row, subtotalAjustado };
  });

  // Calcular totales finales
  const totalUSD = Math.max(0, subtotalUSD - pagosAplicadosUSD);
  const totalARS = Math.max(0, subtotalGeneralARS - pagosAplicadosARS);
  const totalUSDEnPesos = usdBlue && totalUSD > 0 ? totalUSD * usdBlue : 0;

  const totalOfertaTarjetaUSD = rows.reduce((acc, item) => {
    if (item.moneda === 'USD' && item.oferta_tarjeta) {
      return acc + item.oferta_tarjeta * (item.cantidad || 1);
    }
    return acc;
  }, 0);
  const totalOfertaTarjetaARS = rows.reduce((acc, item) => {
    if (item.moneda === 'ARS' && item.oferta_tarjeta) {
      return acc + item.oferta_tarjeta * (item.cantidad || 1);
    }
    return acc;
  }, 0);

  const hayAdelantos = adelantoUSDNum > 0 || adelantoPesosNum > 0;
  const mostrarOfertaTarjeta = !hayAdelantos && totalOfertaTarjetaUSD > 0;
  const mostrarOfertaTarjetaARS = !hayAdelantos && totalOfertaTarjetaARS > 0;
  
  const tieneDescuentos = descuentoPesos > 0 || descuentoUSD > 0;
  const tieneAdelantos = adelantoPesos > 0 || adelantoUSD > 0;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {logoSource ? <Image style={styles.logo} src={logoSource} /> : null}
            <View style={styles.headerText}>
              <Text style={styles.title}>{sucursal?.nombre ?? 'Sucursal'}</Text>
              <Text style={styles.subtitle}>{sucursal?.direccion ?? ''}</Text>
            </View>
          </View>
          <View style={styles.meta}>
            <Text>Presupuesto Nº {numero}</Text>
            {fecha ? <Text>Fecha: {fecha}</Text> : null}
            {vendedor ? <Text>Vendedor: {vendedor}</Text> : null}
          </View>
        </View>

        <View style={styles.itemsSection}>
          <Text style={styles.itemsTitle}>Detalle</Text>
          {rowsWithAdjustments.length === 0 ? (
            <Text style={styles.itemSubtitle}>Sin items cargados.</Text>
          ) : (
            rowsWithAdjustments.map(item => {
              const esIphone = item.tipo === 'usado' || item.tipo === 'sellado';
              const titulo = esIphone
                ? item.modelo
                : [item.marca, item.modelo].filter(Boolean).join(' ').trim();
              const detalles = [];
              if (item.almacenamiento) detalles.push(`Almacenamiento: ${item.almacenamiento}`);
              if (esIphone && item.bateria) detalles.push(`Batería: ${item.bateria}`);
              if (item.ram) detalles.push(`RAM: ${item.ram}`);
              if (esIphone) detalles.push(`Estado: ${item.tipo === 'usado' ? 'Usado' : 'Sellado'}`);
              if (item.infoExtra) detalles.push(item.infoExtra);

              const precioLabel =
                item.moneda === 'ARS'
                  ? formatCurrency(item.precio, 'ARS')
                  : formatCurrency(item.precio, 'USD');

              const cantidadLabel = item.cantidad ? `x${item.cantidad}` : '';

              return (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.itemTitle}>{titulo}</Text>
                      {detalles.length ? (
                        <Text style={styles.itemSubtitle}>{detalles.join(' • ')}</Text>
                      ) : null}
                      {cantidadLabel ? <Text style={styles.itemMeta}>Cantidad: {cantidadLabel}</Text> : null}
                    </View>
                    <Text style={styles.itemPrice}>{precioLabel}</Text>
                  </View>
                  <Text style={styles.itemMeta}>
                    Total: {formatCurrency(item.subtotalAjustado ?? item.subtotal, item.moneda)}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.summarySection}>
          <Text style={styles.summaryTitle}>Resumen de precios</Text>
          <View style={styles.summaryRows}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal items (USD)</Text>
              <Text style={styles.summaryValue}>{formatCurrency(subtotalUSD, 'USD')}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal items (Pesos)</Text>
              <Text style={styles.summaryValue}>
                {subtotalARS > 0 ? formatCurrency(subtotalARS, 'ARS') : '—'}
              </Text>
            </View>
            {tieneDescuentos ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Descuentos</Text>
                <Text style={styles.summaryValue}>
                  {descuentoUSDNum > 0 ? `${formatCurrency(descuentoUSDNum, 'USD')} ` : ''}
                  {descuentoPesosNum > 0 ? `${formatCurrency(descuentoPesosNum, 'ARS')}` : ''}
                </Text>
              </View>
            ) : null}
            {tieneAdelantos ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Adelantos</Text>
                <Text style={styles.summaryValue}>
                  {adelantoUSDNum > 0 ? `${formatCurrency(adelantoUSDNum, 'USD')} ` : ''}
                  {adelantoPesosNum > 0 ? `${formatCurrency(adelantoPesosNum, 'ARS')}` : ''}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.summarySection}>
          <Text style={styles.summaryTitle}>Total a pagar</Text>
          <View style={styles.summaryRows}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total (USD)</Text>
              <View style={{ alignItems: 'flex-end' }}>
                {mostrarOfertaTarjeta ? (
                  <>
                    <Text style={[styles.summaryValue, styles.strikeText]}>
                      {formatCurrency(totalUSD, 'USD')}
                    </Text>
                    <Text style={styles.summaryValue}>
                      Oferta tarjeta: {formatCurrency(totalOfertaTarjetaUSD, 'USD')}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.summaryValue}>
                    {totalUSD > 0 ? formatCurrency(totalUSD, 'USD') : '—'}
                  </Text>
                )}
              </View>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total (Pesos)</Text>
              <View style={{ alignItems: 'flex-end' }}>
                {mostrarOfertaTarjetaARS ? (
                  <>
                    <Text style={[styles.summaryValue, styles.strikeText]}>
                      {formatCurrency(totalARS, 'ARS')}
                    </Text>
                    <Text style={styles.summaryValue}>
                      Oferta tarjeta: {formatCurrency(totalOfertaTarjetaARS, 'ARS')}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.summaryValue}>
                    {totalARS > 0 ? formatCurrency(totalARS, 'ARS') : '—'}
                  </Text>
                )}
              </View>
            </View>
          </View>
          {descripcion && descripcion.trim() ? (
            <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 0.6, borderTopColor: '#cbd5e1' }}>
              <Text style={styles.descripcionTitle}>Descripción</Text>
              <Text style={styles.descripcionText}>{descripcion}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.summaryMuted}>
          El total en pesos es válido únicamente para pago en efectivo o transferencia bancaria.
        </Text>

        {hasFinancing ? (
          <>
            <Text style={styles.financingTitle}>Financiación – Mercado Pago</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                {['Plan', 'Total ARS', 'Valor cuota ARS'].map((header, index) => (
                  <Text
                    key={header}
                    style={[styles.tableHeaderCell, { flex: [1, 1.5, 1.5][index] }]}
                  >
                    {header}
                  </Text>
                ))}
              </View>
              {financingRows.map(financiacion => (
                <View
                  key={financiacion.id ?? financiacion.planKey}
                  style={styles.tableRow}
                >
                  <Text style={[styles.tableCell, { flex: 1 }]}>{financiacion.planLabel}</Text>
                  <Text style={[styles.tableCell, { flex: 1.5 }]}>
                    {formatCurrency(financiacion.totalARS, 'ARS')}
                  </Text>
                  <Text style={[styles.tableCell, { flex: 1.5 }]}>
                    {formatCurrency(financiacion.cuotaARS, 'ARS')}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {hasCuotaSimple ? (
          <>
            <Text style={styles.financingTitle}>Cuota Simple (POS Nave)</Text>
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                {['Plan', 'Total ARS', 'Valor cuota ARS'].map((header, index) => (
                  <Text
                    key={header}
                    style={[styles.tableHeaderCell, { flex: [1, 1.5, 1.5][index] }]}
                  >
                    {header}
                  </Text>
                ))}
              </View>
              {cuotaSimpleRows.map(financiacion => (
                <View
                  key={financiacion.id ?? financiacion.planKey}
                  style={styles.tableRow}
                >
                  <Text style={[styles.tableCell, { flex: 1 }]}>{financiacion.planLabel}</Text>
                  <Text style={[styles.tableCell, { flex: 1.5 }]}>
                    {formatCurrency(financiacion.totalARS, 'ARS')}
                  </Text>
                  <Text style={[styles.tableCell, { flex: 1.5 }]}>
                    {formatCurrency(financiacion.cuotaARS, 'ARS')}
                  </Text>
                </View>
              ))}
            </View>
            {cuotaSimpleRows[0]?.precioParaPosnet > 0 && (
              <Text style={{
                fontSize: 9,
                color: '#2563eb',
                marginTop: 4,
                fontFamily: 'Helvetica-Bold',
              }}>
                Cobrar por POS Nave: {formatCurrency(cuotaSimpleRows[0].precioParaPosnet, 'ARS')}
                {'  '}
                <Text style={{ fontFamily: 'Helvetica', color: '#6b7280', fontSize: 8 }}>
                  (precio +23%, sin recargo cuotas)
                </Text>
              </Text>
            )}
          </>
        ) : null}

        <View style={styles.footer}>
          <View style={styles.footerLeft}>
            {logoSource ? <Image style={styles.footerLogo} src={logoSource} /> : null}
            <View>
              <Text style={styles.footerTitle}>{sucursal?.nombre ?? 'Sucursal'}</Text>
              <Text style={styles.footerText}>{sucursal?.direccion || '—'}</Text>
              <Text style={styles.footerText}>Whatsapp: {whatsapp}</Text>
            </View>
          </View>
          <View style={styles.footerRight}>
            <Text style={styles.footerTitle}>Atención</Text>
            <Text style={styles.footerListItem}>• Equipos: 1 año de garantía.</Text>
            <Text style={styles.footerListItem}>• Equipos: Todos los accesorios de regalo.</Text>
            <Text style={styles.footerListItem}>• Productos: Garantía sujeta al producto.</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default PresupuestoPDF;

