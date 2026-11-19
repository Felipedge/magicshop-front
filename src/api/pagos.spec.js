import { procesarPago } from './pagos';
import { obtenerCarta, STOCK_INICIAL } from './mtg';
import { datosApi } from '../test/apiFalsa';

describe('procesarPago (el backend valida stock, calcula el total y descuenta el inventario)', () => {
  const cliente = { nombre: 'Ana', apellidos: 'Rojas', email: 'ana@test.cl' };
  const despacho = { calle: 'Calle 1', region: 'Región de Valparaíso', comuna: 'Valparaíso' };
  const inventario = () => datosApi().productos;

  function item(producto, cantidad) {
    return { ...producto, cantidad, precioUnitario: producto.precio, subtotal: producto.precio * cantidad };
  }

  const cuerpoEnviado = () => JSON.parse(window.fetch.calls.allArgs().find(([url]) => url === '/api/ordenes')[1].body);

  it('pago exitoso: POST /ordenes crea la orden pagada y el backend descuenta el stock', async () => {
    const producto = inventario()[0];
    const stockAntes = producto.stock;
    const orden = await procesarPago({ items: [item(producto, 2)], cliente, despacho });

    expect(orden.estado).toBe('pagada');
    expect(orden.total).toBe(producto.precio * 2);
    expect(orden.items[0].categoria).toBe(producto.categoria);
    expect(datosApi().ordenes.length).toBe(1);
    expect(inventario()[0].stock).toBe(stockAntes - 2);
  });

  it('solo envía id y cantidad de cada carta: el precio y el total los calcula el servidor', async () => {
    const producto = inventario()[0];
    const orden = await procesarPago({ items: [{ ...item(producto, 1), precioUnitario: 1, subtotal: 1 }], cliente, despacho });

    expect(cuerpoEnviado().items).toEqual([{ id: producto.id, cantidad: 1 }]);
    expect(orden.total).toBe(producto.precio);
    expect(orden.items[0].precioUnitario).toBe(producto.precio);
  });

  it('la orden queda asociada al usuario del token (si hay sesión) y sin usuario si es invitado', async () => {
    const producto = inventario()[0];
    expect((await procesarPago({ items: [item(producto, 1)], cliente, despacho })).usuarioId).toBeNull();

    localStorage.setItem('magicshop_token', 'token-falso-2');
    expect((await procesarPago({ items: [item(producto, 1)], cliente, despacho })).usuarioId).toBe(2);
    expect(window.fetch.calls.mostRecent().args[1].headers.Authorization).toBe('Bearer token-falso-2');
  });

  it('una carta que no estaba en el inventario se agrega con el stock inicial descontado', async () => {
    const carta = await obtenerCarta('carta-extra-1');
    await procesarPago({ items: [item(carta, 3)], cliente, despacho });
    const guardada = inventario().find((p) => p.id === 'carta-extra-1');
    expect(guardada).toEqual(jasmine.objectContaining({ nombre: 'Dragón de Prueba', stock: STOCK_INICIAL - 3, eliminado: false }));
  });

  it('pago rechazado (simulado): guarda la orden rechazada y NO toca el stock', async () => {
    const producto = inventario()[0];
    const stockAntes = producto.stock;
    const orden = await procesarPago({ items: [item(producto, 1)], cliente, despacho, simularRechazo: true });

    expect(cuerpoEnviado().simularRechazo).toBeTrue();
    expect(orden.estado).toBe('rechazada');
    expect(orden.motivo).toContain('rechazado');
    expect(inventario()[0].stock).toBe(stockAntes);
  });

  it('rechaza el pago si el stock en el servidor ya no alcanza o la carta fue quitada', async () => {
    const pedido = item(inventario()[0], 3);
    inventario()[0].stock = 1; // otro cliente compró mientras tanto
    expect((await procesarPago({ items: [pedido], cliente, despacho })).motivo).toContain('Stock insuficiente');

    inventario()[0].stock = 50;
    inventario()[0].eliminado = true;
    expect((await procesarPago({ items: [pedido], cliente, despacho })).estado).toBe('rechazada');
  });

  it('un carrito vacío o una carta inexistente hacen que el backend responda con error', async () => {
    await expectAsync(procesarPago({ items: [], cliente, despacho })).toBeRejectedWithError(/vacío/);
    await expectAsync(procesarPago({ items: [{ id: 'no-existe', cantidad: 1 }], cliente, despacho })).toBeRejectedWithError(/no existe/);
  });

  it('avisa el cambio de stock para que el catálogo y el carrito se refresquen', async () => {
    const escuchar = jasmine.createSpy('escuchar');
    window.addEventListener('magicshop:api', escuchar);
    await procesarPago({ items: [item(inventario()[0], 1)], cliente, despacho });
    window.removeEventListener('magicshop:api', escuchar);

    const recursos = escuchar.calls.allArgs().map(([evento]) => evento.detail);
    expect(recursos).toContain('productos');
    expect(recursos).toContain('ordenes');
  });
});
