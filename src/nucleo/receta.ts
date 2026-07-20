// Receta v3 — esquemas Zod y validación semántica. Este módulo ES el contrato
// especificado en docs/editor-pizzas/receta-v3.md; cambiarlo exige version: 4.

import { z } from 'zod';
import {
  Catalogo,
  ConfigEditor,
  EstiloMasa,
  MasaCatalogo,
  esDiscreto,
} from './catalogo';
import { TOLERANCIA_BORDE, dentroDeMascara } from './layout';
import { porcionesConsumidas } from './brocha';
import { consumo } from './unidades';

export const MAX_CAPAS = 50;

const Vec2Schema = z.tuple([
  z.number().min(-1.5).max(1.5),
  z.number().min(-1.5).max(1.5),
]);

export const TrazoSchema = z.object({
  radio: z.number().gt(0).max(0.5),
  puntos: z.array(Vec2Schema).min(1).max(500),
});

/** capa continua (modo simple): cobertura uniforme con la brocha del ingrediente */
export const CapaContinuaSchema = z.object({
  tipo: z.literal('capa'),
  ing: z.string().min(1),
  porciones: z.number().int().min(1),
});

/** capa discreta con posiciones materializadas (simple o avanzado) */
export const CapaPiezasSchema = z.object({
  tipo: z.literal('piezas'),
  ing: z.string().min(1),
  posiciones: z.array(Vec2Schema).min(1).max(400),
});

/** capa pintada (modo avanzado, ingrediente continuo): trazos de brocha */
export const CapaPintadaSchema = z.object({
  tipo: z.literal('pintada'),
  ing: z.string().min(1),
  porciones: z.number().int().min(1),
  trazos: z.array(TrazoSchema).min(1).max(100),
});

/** divisor de horno: lo anterior se hornea, lo siguiente se agrega al salir */
export const CapaHornoSchema = z.object({ tipo: z.literal('horno') });

export const CapaSchema = z.discriminatedUnion('tipo', [
  CapaContinuaSchema,
  CapaPiezasSchema,
  CapaPintadaSchema,
  CapaHornoSchema,
]);

export const BaseRecetaSchema = z.object({
  id: z.string().min(1),
  forma: z.enum(['circular', 'rectangular']),
  proporcion: z.number().gt(0).max(1),
  estilo: z.enum(['piedra', 'molde']),
});

export const RecetaSchema = z
  .object({
    version: z.literal(3),
    modo: z.enum(['simple', 'avanzado']),
    base: BaseRecetaSchema,
    capas: z.array(CapaSchema).min(1).max(MAX_CAPAS),
  })
  .superRefine((receta, ctx) => {
    const hornos = receta.capas.filter((c) => c.tipo === 'horno').length;
    if (hornos !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `la receta debe tener exactamente un divisor de horno (tiene ${hornos})`,
        path: ['capas'],
      });
    }
  });

export type Trazo = z.infer<typeof TrazoSchema>;
export type CapaContinua = z.infer<typeof CapaContinuaSchema>;
export type CapaPiezas = z.infer<typeof CapaPiezasSchema>;
export type CapaPintada = z.infer<typeof CapaPintadaSchema>;
export type CapaHorno = z.infer<typeof CapaHornoSchema>;
export type Capa = z.infer<typeof CapaSchema>;
export type BaseReceta = z.infer<typeof BaseRecetaSchema>;
export type RecetaV3 = z.infer<typeof RecetaSchema>;

/** Receta vacía sobre una masa del catálogo (forma y proporción congeladas). */
export function crearReceta(masa: MasaCatalogo, modo: RecetaV3['modo'] = 'simple'): RecetaV3 {
  return {
    version: 3,
    modo,
    base: {
      id: masa.id,
      forma: masa.forma,
      proporcion: masa.forma === 'circular' ? 1 : masa.proporcion,
      estilo: 'piedra',
    },
    capas: [{ tipo: 'horno' }],
  };
}

/** Índice del divisor de horno (el esquema garantiza que hay exactamente uno). */
export function indiceHorno(receta: RecetaV3): number {
  return receta.capas.findIndex((c) => c.tipo === 'horno');
}

/** ¿La receta supera el umbral que obliga al molde? (RF-C5) */
export function superaUmbralMolde(
  receta: RecetaV3,
  catalogo: Catalogo,
  config?: ConfigEditor,
): boolean {
  const umbral = config?.umbral_molde;
  if (!umbral) return false;
  if (umbral.criterio === 'capas') {
    return receta.capas.filter((c) => c.tipo !== 'horno').length > umbral.valor;
  }
  const total = consumo(receta, catalogo).reduce((suma, item) => suma + item.qty, 0);
  return total > umbral.valor;
}

export interface ValidacionReceta {
  ok: boolean;
  errores: string[];
}

/**
 * Validación semántica sobre una receta ya bien formada (RecetaSchema):
 * ingredientes contra el catálogo, posiciones contra la máscara, presupuesto
 * de brocha y regla del umbral de molde.
 */
export function validarReceta(
  receta: RecetaV3,
  catalogo: Catalogo,
  config?: ConfigEditor,
): ValidacionReceta {
  const errores: string[] = [];
  const enMascara = ([x, y]: [number, number]) =>
    dentroDeMascara(receta.base, x, y, -TOLERANCIA_BORDE);

  receta.capas.forEach((capa, i) => {
    if (capa.tipo === 'horno') return;
    const ing = catalogo.ingredientes[capa.ing];
    if (!ing) {
      errores.push(`capa ${i}: ingrediente desconocido «${capa.ing}»`);
      return;
    }
    if (capa.tipo === 'piezas') {
      if (!esDiscreto(ing)) {
        errores.push(`capa ${i}: «${capa.ing}» es continuo, no admite capa de piezas`);
      }
      if (!capa.posiciones.every(enMascara)) {
        errores.push(`capa ${i}: piezas fuera de la masa`);
      }
    } else {
      if (esDiscreto(ing)) {
        errores.push(`capa ${i}: «${capa.ing}» es discreto, va como capa de piezas`);
      }
      if (capa.tipo === 'pintada') {
        if (!capa.trazos.every((t) => t.puntos.every(enMascara))) {
          errores.push(`capa ${i}: trazos fuera de la masa`);
        }
        if (ing.render.brocha) {
          const necesarias = porcionesConsumidas(capa.trazos, ing.render.brocha, receta.base);
          if (capa.porciones < necesarias) {
            errores.push(
              `capa ${i}: los trazos consumen ${necesarias} porciones y la capa declara ${capa.porciones}`,
            );
          }
        } else {
          errores.push(`capa ${i}: «${capa.ing}» no tiene brocha configurada`);
        }
      }
    }
  });

  if (receta.base.estilo === 'piedra' && superaUmbralMolde(receta, catalogo, config)) {
    errores.push('la receta supera el umbral de ingredientes: el molde es obligatorio (RF-C5)');
  }

  return { ok: errores.length === 0, errores };
}

export type { EstiloMasa };
