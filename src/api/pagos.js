import { ordenesApi } from './recursos';
import { notificarCambio } from './cliente';

/**
 * Paga una compra: POST /ordenes.
 * Solo se envía QUÉ se compra (id y cantidad), los datos del cliente y el despacho.
 * El backend consulta el precio y el stock reales, calcula el total, descuenta el stock
 * (en una transacción) y guarda la orden como "pagada" o "rechazada" (con el motivo).
 * Si el carrito está vacío o una carta no existe, el backend responde con error y esta función lo lanza.
 */
export async function procesarPago({ items, cliente, despacho, simularRechazo = false }) {
  const orden = await ordenesApi.crear({
    cliente,
    despacho,
    items: items.map(({ id, cantidad }) => ({ id, cantidad })),
    simularRechazo,
  });
  notificarCambio('productos'); // el stock cambió: refresca catálogo y carrito
  return orden;
}
