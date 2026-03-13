import { query } from '../db/index.js';

async function main() {
  const rows = await query(
    `
      SELECT
        cs.id_caja,
        cs.nombre,
        cs.saldo_actual,
        COALESCE(ing.total, 0) - COALESCE(egr.total, 0) AS saldo_calculado,
        (COALESCE(ing.total, 0) - COALESCE(egr.total, 0)) - COALESCE(cs.saldo_actual, 0) AS diferencia
      FROM cajas_sucursal cs
      LEFT JOIN (
        SELECT id_caja_destino AS id_caja, SUM(monto) AS total
        FROM caja_movimientos
        WHERE tipo IN ('Ingreso', 'Transferencia')
        GROUP BY id_caja_destino
      ) ing ON ing.id_caja = cs.id_caja
      LEFT JOIN (
        SELECT id_caja_origen AS id_caja, SUM(monto) AS total
        FROM caja_movimientos
        WHERE tipo IN ('Egreso', 'Transferencia')
        GROUP BY id_caja_origen
      ) egr ON egr.id_caja = cs.id_caja
      ORDER BY cs.id_caja
    `
  );

  const discrepancias = rows.filter((row) => Math.abs(Number(row.diferencia)) > 0.01);
  if (!discrepancias.length) {
    console.log('OK: no hay diferencias entre saldos calculados y registrados.');
    return;
  }

  console.log('Diferencias detectadas en saldos:');
  discrepancias.forEach((row) => {
    console.log(
      `Caja ${row.id_caja} (${row.nombre}): registrado=${row.saldo_actual ?? 0} calculado=${row.saldo_calculado ?? 0} diff=${row.diferencia ?? 0}`
    );
  });
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error validando saldos de caja:', error);
    process.exit(1);
  });
