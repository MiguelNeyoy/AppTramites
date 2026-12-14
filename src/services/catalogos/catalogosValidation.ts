import type { Enums, Tables } from '@/types/database.types'

export type NivelEducativo = Enums<'nivel_educativo'>
export type ModuloTramite = Enums<'modulo_tramite'>

export type UnidadAcademicaRow = Tables<'unidades_academicas'>
export type ProgramaEducativoRow = Tables<'programas_educativos'>
export type TipoTramiteRow = Tables<'tipos_tramite'>
export type PeriodoEscolarRow = Tables<'periodos_escolares'>

export interface UnidadAcademicaCatalogo {
  id: number
  claveUa: string
  nombre: string
  nivel: NivelEducativo
  activa: boolean
  createdAt?: string
}

export interface ProgramaEducativoCatalogo {
  id: number
  unidadAcademicaId: number
  clavePrograma: string
  nombre: string
  activo: boolean
  createdAt?: string
}

export interface TipoTramiteCatalogo {
  id: number
  nombre: string
  modulo: ModuloTramite
  permitePdf: boolean
  unidadAcademicaId?: number | null
  activo: boolean
  createdAt?: string
}

export interface PeriodoEscolarCatalogo {
  id: number
  nombre: string
  cicloEscolar?: string
  numeroPeriodo: number
  fechaInicio: string
  fechaFin: string
  activo: boolean
  createdAt?: string
}

export interface CatalogosSnapshot {
  unidades: UnidadAcademicaCatalogo[]
  programas: ProgramaEducativoCatalogo[]
  tiposTramite: TipoTramiteCatalogo[]
  periodos: PeriodoEscolarCatalogo[]
}

export type UnidadAcademicaInput = Omit<
  UnidadAcademicaCatalogo,
  'id' | 'createdAt'
>
export type ProgramaEducativoInput = Omit<
  ProgramaEducativoCatalogo,
  'id' | 'createdAt'
>
export type TipoTramiteInput = Omit<
  TipoTramiteCatalogo,
  'id' | 'createdAt' | 'unidadAcademicaId'
> & {
  unidadAcademicaId?: number | null
}
export type PeriodoEscolarInput = Omit<PeriodoEscolarCatalogo, 'id' | 'createdAt'>

export interface ValidationOutcome<T> {
  valid: boolean
  data?: T
  error?: string
  field?: string
}

const VALID_NIVELES: readonly NivelEducativo[] = [
  'BACHILLERATO',
  'LICENCIATURA',
]
const VALID_MODULOS: readonly ModuloTramite[] = [
  'TRAMITES_GENERALES',
  'NUEVO_INGRESO',
]
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false
  }
  const [yearStr, monthStr, dayStr] = value.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function mapUnidadFromDb(row: UnidadAcademicaRow): UnidadAcademicaCatalogo {
  return {
    id: row.id,
    claveUa: row.clave_ua,
    nombre: row.nombre,
    nivel: row.nivel,
    activa: row.activa,
    createdAt: row.created_at,
  }
}

export function mapProgramaFromDb(
  row: ProgramaEducativoRow
): ProgramaEducativoCatalogo {
  return {
    id: row.id,
    unidadAcademicaId: row.unidad_academica_id,
    clavePrograma: row.clave_programa,
    nombre: row.nombre,
    activo: row.activo,
    createdAt: row.created_at,
  }
}

export function mapTipoTramiteFromDb(
  row: Omit<TipoTramiteRow, 'unidad_academica_id'> & {
    unidad_academica_id?: number | null
  }
): TipoTramiteCatalogo {
  return {
    id: row.id,
    nombre: row.nombre,
    modulo: row.modulo,
    permitePdf: row.permite_pdf,
    unidadAcademicaId: row.unidad_academica_id ?? null,
    activo: row.activo,
    createdAt: row.created_at,
  }
}

const CICLO_ESCOLAR_REGEX = /(\d{4})\s*-\s*(\d{4})/

export function deriveCicloEscolar(params: {
  cicloEscolar?: string | null
  nombre: string
  fechaInicio: string
  numeroPeriodo: number
}): string {
  const raw = params.cicloEscolar?.trim()
  if (raw) {
    const matchRaw = raw.match(CICLO_ESCOLAR_REGEX)
    if (matchRaw) {
      return `${matchRaw[1]}-${matchRaw[2]}`
    }
  }

  const matchNombre = params.nombre.match(CICLO_ESCOLAR_REGEX)
  if (matchNombre) {
    return `${matchNombre[1]}-${matchNombre[2]}`
  }

  const startYear = Number(params.fechaInicio.slice(0, 4))
  if (Number.isInteger(startYear) && startYear >= 2000) {
    return params.numeroPeriodo === 1
      ? `${startYear}-${startYear + 1}`
      : `${startYear - 1}-${startYear}`
  }

  return '2026-2027'
}

export function formatCicloEscolarLabel(cicloEscolar: string): string {
  const match = cicloEscolar.match(CICLO_ESCOLAR_REGEX)
  if (!match) {
    return cicloEscolar
  }
  return `${match[1]} - ${match[2]}`
}

export function extractCiclosEscolares(
  periodos: readonly PeriodoEscolarCatalogo[]
): string[] {
  const unique = new Set<string>()
  for (const periodo of periodos) {
    unique.add(
      deriveCicloEscolar({
        cicloEscolar: periodo.cicloEscolar,
        nombre: periodo.nombre,
        fechaInicio: periodo.fechaInicio,
        numeroPeriodo: periodo.numeroPeriodo,
      })
    )
  }
  return [...unique].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
}

export function resolvePeriodoByCicloAndNumero(
  periodos: readonly PeriodoEscolarCatalogo[],
  cicloEscolar: string,
  numeroPeriodo: number
): PeriodoEscolarCatalogo | undefined {
  const exact = periodos.find(
    (p) =>
      deriveCicloEscolar({
        cicloEscolar: p.cicloEscolar,
        nombre: p.nombre,
        fechaInicio: p.fechaInicio,
        numeroPeriodo: p.numeroPeriodo,
      }) === cicloEscolar && p.numeroPeriodo === numeroPeriodo
  )
  if (exact) {
    return exact
  }
  return periodos.find(
    (p) =>
      deriveCicloEscolar({
        cicloEscolar: p.cicloEscolar,
        nombre: p.nombre,
        fechaInicio: p.fechaInicio,
        numeroPeriodo: p.numeroPeriodo,
      }) === cicloEscolar
  )
}

export function mapPeriodoFromDb(
  row: Omit<PeriodoEscolarRow, 'ciclo_escolar'> & { ciclo_escolar?: string }
): PeriodoEscolarCatalogo {
  return {
    id: row.id,
    nombre: row.nombre,
    cicloEscolar: deriveCicloEscolar({
      cicloEscolar: row.ciclo_escolar,
      nombre: row.nombre,
      fechaInicio: row.fecha_inicio,
      numeroPeriodo: row.numero_periodo,
    }),
    numeroPeriodo: row.numero_periodo,
    fechaInicio: row.fecha_inicio,
    fechaFin: row.fecha_fin,
    activo: row.activo,
    createdAt: row.created_at,
  }
}

export function validateUnidadInput(
  input: UnidadAcademicaInput
): ValidationOutcome<UnidadAcademicaInput> {
  const claveUa = input.claveUa.trim()
  const nombre = input.nombre.trim()

  if (!claveUa) {
    return {
      valid: false,
      field: 'claveUa',
      error: 'La clave de la unidad académica es obligatoria.',
    }
  }
  if (claveUa.length > 20) {
    return {
      valid: false,
      field: 'claveUa',
      error: 'La clave UA no debe exceder 20 caracteres.',
    }
  }
  if (!nombre) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre de la unidad académica es obligatorio.',
    }
  }
  if (nombre.length > 150) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre de la unidad académica no debe exceder 150 caracteres.',
    }
  }
  if (!VALID_NIVELES.includes(input.nivel)) {
    return {
      valid: false,
      field: 'nivel',
      error: 'Selecciona un nivel educativo válido.',
    }
  }

  return {
    valid: true,
    data: {
      claveUa,
      nombre,
      nivel: input.nivel,
      activa: Boolean(input.activa),
    },
  }
}

export function validateProgramaInput(
  input: ProgramaEducativoInput
): ValidationOutcome<ProgramaEducativoInput> {
  const clavePrograma = input.clavePrograma.trim()
  const nombre = input.nombre.trim()

  if (!Number.isInteger(input.unidadAcademicaId) || input.unidadAcademicaId <= 0) {
    return {
      valid: false,
      field: 'unidadAcademicaId',
      error: 'Selecciona una unidad académica válida.',
    }
  }
  if (!clavePrograma) {
    return {
      valid: false,
      field: 'clavePrograma',
      error: 'La clave del programa educativo es obligatoria.',
    }
  }
  if (clavePrograma.length > 20) {
    return {
      valid: false,
      field: 'clavePrograma',
      error: 'La clave del programa no debe exceder 20 caracteres.',
    }
  }
  if (!nombre) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre del programa educativo es obligatorio.',
    }
  }
  if (nombre.length > 150) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre del programa no debe exceder 150 caracteres.',
    }
  }

  return {
    valid: true,
    data: {
      unidadAcademicaId: input.unidadAcademicaId,
      clavePrograma,
      nombre,
      activo: Boolean(input.activo),
    },
  }
}

export function validateTipoTramiteInput(
  input: TipoTramiteInput
): ValidationOutcome<TipoTramiteInput> {
  const nombre = input.nombre.trim()

  if (!nombre) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre del tipo de trámite es obligatorio.',
    }
  }
  if (nombre.length > 150) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre del trámite no debe exceder 150 caracteres.',
    }
  }
  if (!VALID_MODULOS.includes(input.modulo)) {
    return {
      valid: false,
      field: 'modulo',
      error: 'Selecciona un módulo operativo válido.',
    }
  }

  const unidadAcademicaId = input.unidadAcademicaId ?? null
  if (
    unidadAcademicaId !== null &&
    (!Number.isInteger(unidadAcademicaId) || unidadAcademicaId <= 0)
  ) {
    return {
      valid: false,
      field: 'unidadAcademicaId',
      error: 'Selecciona una unidad académica válida para el alcance del trámite.',
    }
  }

  return {
    valid: true,
    data: {
      nombre,
      modulo: input.modulo,
      permitePdf: Boolean(input.permitePdf),
      unidadAcademicaId,
      activo: Boolean(input.activo),
    },
  }
}

export interface FilterTiposTramiteOptions {
  userRol?: Enums<'rol_usuario'>
  userUnidadAcademicaId?: number | null
  isEditingFicha?: boolean
  isEditingTramite?: boolean
  editingTipoTramiteId?: number | null
  onlyGenerales?: boolean
}

/**
 * Filtra los tipos de tramite visibles en selectores operativos segun rol, modulo y unidad academica asignada.
 */
export function filterTiposTramiteForUsuario<
  T extends {
    id: number
    modulo: ModuloTramite
    unidadAcademicaId?: number | null
  },
>(tramites: readonly T[], options?: FilterTiposTramiteOptions): T[] {
  const userRol = options?.userRol
  const userUnidadId = options?.userUnidadAcademicaId ?? null
  const isEditingFicha = Boolean(options?.isEditingFicha)
  const isEditingTramite = Boolean(options?.isEditingTramite)
  const editingTipoTramiteId = options?.editingTipoTramiteId ?? null
  const onlyGenerales = Boolean(options?.onlyGenerales)

  const scoped = tramites.filter((tramite) => {
    const scopeUaId = tramite.unidadAcademicaId ?? null
    if (scopeUaId === null) {
      return true
    }
    if (
      userRol === 'UNIDAD_ACADEMICA' &&
      userUnidadId !== null &&
      userUnidadId === scopeUaId
    ) {
      return true
    }
    return isEditingTramite && editingTipoTramiteId === tramite.id
  })

  if (onlyGenerales) {
    return scoped.filter((t) => t.modulo === 'TRAMITES_GENERALES')
  }
  if (isEditingFicha || userRol === 'NUEVO_INGRESO') {
    return scoped.filter((t) => t.modulo === 'NUEVO_INGRESO')
  }
  if (
    isEditingTramite ||
    userRol === 'LICENCIATURA' ||
    userRol === 'BACHILLERATO'
  ) {
    return scoped.filter((t) => t.modulo === 'TRAMITES_GENERALES')
  }

  return scoped
}

export function validatePeriodoInput(
  input: PeriodoEscolarInput
): ValidationOutcome<PeriodoEscolarInput> {
  const nombre = input.nombre.trim()
  const fechaInicio = input.fechaInicio.trim()
  const fechaFin = input.fechaFin.trim()

  if (!nombre) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre del periodo escolar es obligatorio.',
    }
  }
  if (nombre.length > 100) {
    return {
      valid: false,
      field: 'nombre',
      error: 'El nombre del periodo no debe exceder 100 caracteres.',
    }
  }
  if (!Number.isInteger(input.numeroPeriodo) || input.numeroPeriodo <= 0) {
    return {
      valid: false,
      field: 'numeroPeriodo',
      error: 'El número de periodo debe ser un entero mayor a 0.',
    }
  }
  if (!isValidIsoDate(fechaInicio)) {
    return {
      valid: false,
      field: 'fechaInicio',
      error: 'La fecha de inicio debe tener formato válido YYYY-MM-DD.',
    }
  }
  if (!isValidIsoDate(fechaFin)) {
    return {
      valid: false,
      field: 'fechaFin',
      error: 'La fecha de fin debe tener formato válido YYYY-MM-DD.',
    }
  }
  if (fechaFin < fechaInicio) {
    return {
      valid: false,
      field: 'fechaFin',
      error: 'La fecha de fin no puede ser anterior a la fecha de inicio.',
    }
  }

  return {
    valid: true,
    data: {
      nombre,
      numeroPeriodo: input.numeroPeriodo,
      fechaInicio,
      fechaFin,
      activo: Boolean(input.activo),
    },
  }
}
