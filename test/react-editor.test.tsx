// @vitest-environment jsdom
// EditorPizza: el estado vive en el reducer del núcleo (ya testeado); acá se
// prueba que la UI lo maneje bien — paleta, gesto de brocha/pieza, capas,
// precio en vivo, undo y el aviso de molde forzado.

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { EditorPizza } from '../src/react/EditorPizza';
import { CATALOGO, CONFIG } from './fixtures';
import { eventoPuntero, fijarCaja, instalarStubsDom } from './dom';

beforeAll(instalarStubsDom);

const enCentavos = (cents: number) => String(cents);

function montar(extra: Partial<Parameters<typeof EditorPizza>[0]> = {}) {
  const resultado = render(
    <EditorPizza catalogo={CATALOGO} config={CONFIG} formatearPrecio={enCentavos} {...extra} />,
  );
  const zona = resultado.container.querySelector('.ep-zona') as HTMLElement;
  fijarCaja(zona, 300, 300);
  const precioDe = () =>
    resultado.container.querySelector('.ep-precio strong')!.textContent;
  return { ...resultado, zona, precioDe };
}

describe('EditorPizza — modo simple', () => {
  it('tocar un ingrediente apila una porción y recalcula el precio (RF-C1/C6)', () => {
    const alCambiar = vi.fn();
    const { precioDe } = montar({ alCambiar });
    expect(precioDe()).toBe('128000'); // solo la masa

    fireEvent.click(screen.getByRole('button', { name: /^Champignón/ }));
    expect(precioDe()).toBe('146000'); // + porción de champi
    expect(screen.getByText(/4 u\./)).toBeTruthy(); // distribución materializada
    expect(alCambiar).toHaveBeenCalledWith(
      expect.objectContaining({ modo: 'simple' }),
      expect.objectContaining({ total_cents: 146000 }),
    );
  });

  it('deshacer y rehacer recorren la edición (RF-C6)', () => {
    const { precioDe } = montar();
    fireEvent.click(screen.getByRole('button', { name: /^Salsa/ }));
    expect(precioDe()).toBe('136000');
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
    expect(precioDe()).toBe('128000');
    fireEvent.click(screen.getByRole('button', { name: 'Rehacer' }));
    expect(precioDe()).toBe('136000');
  });

  it('al superar el umbral fuerza el molde con aviso y bloquea la piedra (RF-C5)', () => {
    montar();
    for (let i = 0; i < 7; i++) {
      fireEvent.click(screen.getByRole('button', { name: /^Champignón/ }));
    }
    expect(screen.getByRole('status').textContent).toMatch(/molde/);
    expect(screen.getByRole('button', { name: 'A la piedra' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Al molde' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('guardar valida y entrega la receta (RF-C3)', () => {
    const alGuardar = vi.fn();
    montar({ alGuardar });
    fireEvent.click(screen.getByRole('button', { name: /^Champignón/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(alGuardar).toHaveBeenCalledTimes(1);
    const receta = alGuardar.mock.calls[0]![0];
    expect(receta.capas).toHaveLength(2); // piezas + horno
    expect(receta.capas[0].tipo).toBe('piezas');
  });
});

describe('EditorPizza — modo avanzado', () => {
  it('coloca un ingrediente discreto donde se toca (RF-C2)', () => {
    const { zona } = montar();
    fireEvent.click(screen.getByRole('button', { name: 'Avanzado' }));
    fireEvent.click(screen.getByRole('button', { name: /^Champignón/ })); // selecciona, no agrega
    expect(screen.queryByText(/u\./)).toBeNull();

    eventoPuntero(zona, 'pointerdown', 150, 150);
    expect(screen.getByText(/1 u\./)).toBeTruthy();
    eventoPuntero(zona, 'pointerdown', 180, 160);
    expect(screen.getByText(/2 u\./)).toBeTruthy();
  });

  it('pintar con la brocha crea la capa pintada al soltar (RF-C2)', () => {
    const { zona } = montar();
    fireEvent.click(screen.getByRole('button', { name: 'Avanzado' }));
    fireEvent.click(screen.getByRole('button', { name: /^Mozzarella/ }));

    eventoPuntero(zona, 'pointerdown', 150, 150);
    eventoPuntero(zona, 'pointermove', 210, 150);
    eventoPuntero(zona, 'pointerup', 210, 150);

    const capa = screen.getByText(/porc\. pintadas/);
    expect(capa.textContent).toBe('(1 porc. pintadas)');
  });

  it('no coloca piezas fuera de la máscara', () => {
    const { zona } = montar();
    fireEvent.click(screen.getByRole('button', { name: 'Avanzado' }));
    fireEvent.click(screen.getByRole('button', { name: /^Aceituna/ }));
    eventoPuntero(zona, 'pointerdown', 298, 2); // esquina, fuera del círculo
    expect(screen.queryByText(/u\./)).toBeNull();
  });

  it('el sobreprecio del modo avanzado aparece en el precio (RF-A6)', () => {
    const { precioDe } = montar();
    fireEvent.click(screen.getByRole('button', { name: 'Avanzado' }));
    expect(precioDe()).toBe('140800'); // 128000 + 10%
    expect(screen.getByText(/por modo avanzado/)).toBeTruthy();
  });
});

describe('EditorPizza — capas', () => {
  it('quitar y pasar por el horno operan sobre la capa correcta (RF-C4)', () => {
    const { container } = montar();
    fireEvent.click(screen.getByRole('button', { name: /^Salsa/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Champignón/ }));
    const capas = () => within(container.querySelector('.ep-capas') as HTMLElement);

    fireEvent.click(screen.getByRole('button', { name: 'Pasar Champignón al otro lado del horno' }));
    // ahora champi está después del divisor: sigue listado
    expect(capas().getByText(/4 u\./)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar Salsa de tomate' }));
    expect(capas().queryByText(/Salsa de tomate/)).toBeNull();
  });
});
