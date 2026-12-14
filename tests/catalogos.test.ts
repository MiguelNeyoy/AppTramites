import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  deriveCicloEscolar,
  extractCiclosEscolares,
  filterTiposTramiteForUsuario,
  formatCicloEscolarLabel,
  mapPeriodoFromDb,
  mapProgramaFromDb,
  mapTipoTramiteFromDb,
  mapUnidadFromDb,
  resolvePeriodoByCicloAndNumero,
  validatePeriodoInput,
  validateProgramaInput,
  validateTipoTramiteInput,
  validateUnidadInput,
} from '../src/services/catalogos/catalogosValidation.ts'

describe('catalogosValidation - mapeadores snake_case a camelCase', () => {
  it('mapea filas de unidades, programas, tramites y periodos desde Postgres', () => {
    const ua = mapUnidadFromDb({
      id: 1,
      clave_ua: '8240',
      nombre: 'Preparatoria Mazatlan',
      nivel: 'BACHILLERATO',
      activa: true,
      created_at: '2026-01-01T00:00:00Z',
    })
    assert.deepEqual(ua, {
      id: 1,
      claveUa: '8240',
      nombre: 'Preparatoria Mazatlan',
      nivel: 'BACHILLERATO',
      activa: true,
      createdAt: '2026-01-01T00:00:00Z',
    })

    const prog = mapProgramaFromDb({
      id: 10,
      unidad_academica_id: 1,
      clave_programa: '1',
      nombre: 'Bachillerato General',
      activo: true,
      created_at: '2026-01-01T00:00:00Z',
    })
    assert.equal(prog.unidadAcademicaId, 1)
    assert.equal(prog.clavePrograma, '1')

    const tramite = mapTipoTramiteFromDb({
      id: 2,
      nombre: 'Certificado Total',
      modulo: 'TRAMITES_GENERALES',
      permite_pdf: false,
      unidad_academica_id: null,
      activo: true,
      created_at: '2026-01-01T00:00:00Z',
    })
    assert.equal(tramite.permitePdf, false)
    assert.equal(tramite.modulo, 'TRAMITES_GENERALES')
    assert.equal(tramite.unidadAcademicaId, null)

    const microfilm = mapTipoTramiteFromDb({
      id: 10,
      nombre: 'Microfilm',
      modulo: 'TRAMITES_GENERALES',
      permite_pdf: true,
      unidad_academica_id: 6,
      activo: true,
      created_at: '2026-12-01T00:00:00Z',
    })
    assert.equal(microfilm.unidadAcademicaId, 6)
    assert.equal(microfilm.permitePdf, true)

    const periodo = mapPeriodoFromDb({
      id: 3,
      nombre: '2026-2027',
      numero_periodo: 1,
      fecha_inicio: '2026-08-18',
      fecha_fin: '2027-01-31',
      activo: true,
      created_at: '2026-01-01T00:00:00Z',
    })
    assert.equal(periodo.numeroPeriodo, 1)
    assert.equal(periodo.fechaInicio, '2026-08-18')
    assert.equal(periodo.fechaFin, '2027-01-31')
  })
})

describe('catalogosValidation - validadores CRUD de catalogo', () => {
  it('valida y recorta campos de unidad academica', () => {
    const invalid = validateUnidadInput({
      claveUa: '   ',
      nombre: 'Facultad de Informatica',
      nivel: 'LICENCIATURA',
      activa: true,
    })
    assert.equal(invalid.valid, false)
    assert.equal(invalid.field, 'claveUa')

    const valid = validateUnidadInput({
      claveUa: ' 4800 ',
      nombre: ' Facultad de Derecho Mazatlan ',
      nivel: 'LICENCIATURA',
      activa: true,
    })
    assert.equal(valid.valid, true)
    assert.equal(valid.data?.claveUa, '4800')
    assert.equal(valid.data?.nombre, 'Facultad de Derecho Mazatlan')
  })

  it('valida programa educativo vinculado a unidad academica', () => {
    assert.equal(
      validateProgramaInput({
        unidadAcademicaId: 0,
        clavePrograma: '1',
        nombre: 'Derecho',
        activo: true,
      }).valid,
      false
    )

    const valid = validateProgramaInput({
      unidadAcademicaId: 5,
      clavePrograma: ' 02 ',
      nombre: ' Ingenieria en Sistemas ',
      activo: true,
    })
    assert.equal(valid.valid, true)
    assert.equal(valid.data?.clavePrograma, '02')
  })

  it('valida tipo de tramite y modulo operativo', () => {
    assert.equal(
      validateTipoTramiteInput({
        nombre: ' ',
        modulo: 'NUEVO_INGRESO',
        permitePdf: false,
        activo: true,
      }).valid,
      false
    )

    const valid = validateTipoTramiteInput({
      nombre: ' Fichas de Nuevo Ingreso ',
      modulo: 'NUEVO_INGRESO',
      permitePdf: false,
      activo: true,
    })
    assert.equal(valid.valid, true)
    assert.equal(valid.data?.nombre, 'Fichas de Nuevo Ingreso')
  })

  it('valida periodo escolar, formato ISO y rango fecha_fin >= fecha_inicio', () => {
    const badRange = validatePeriodoInput({
      nombre: '2026-2027',
      numeroPeriodo: 1,
      fechaInicio: '2026-09-01',
      fechaFin: '2026-08-01',
      activo: true,
    })
    assert.equal(badRange.valid, false)
    assert.equal(badRange.field, 'fechaFin')

    const badDate = validatePeriodoInput({
      nombre: '2026-2027',
      numeroPeriodo: 1,
      fechaInicio: '2026-02-30',
      fechaFin: '2026-07-01',
      activo: true,
    })
    assert.equal(badDate.valid, false)
    assert.equal(badDate.field, 'fechaInicio')

    const valid = validatePeriodoInput({
      nombre: ' 2026-2027 ',
      numeroPeriodo: 1,
      fechaInicio: '2026-08-18',
      fechaFin: '2027-01-31',
      activo: true,
    })
    assert.equal(valid.valid, true)
    assert.equal(valid.data?.nombre, '2026-2027')
  })

  it('ordena ciclos escolares de forma ascendente y resuelve Periodo 1 y Periodo 2 por ciclo', () => {
    const periodos = [
      mapPeriodoFromDb({
        id: 4,
        nombre: '2027-2028 Periodo 2 (Feb-Jul)',
        ciclo_escolar: '2027-2028',
        numero_periodo: 2,
        fecha_inicio: '2028-02-01',
        fecha_fin: '2028-07-31',
        activo: false,
        created_at: '2026-11-24T00:00:00Z',
      }),
      mapPeriodoFromDb({
        id: 1,
        nombre: '2026-2027 Periodo 1 (Ago-Ene)',
        ciclo_escolar: '2026-2027',
        numero_periodo: 1,
        fecha_inicio: '2026-08-01',
        fecha_fin: '2027-01-31',
        activo: true,
        created_at: '2026-11-24T00:00:00Z',
      }),
      mapPeriodoFromDb({
        id: 3,
        nombre: '2027-2028 Periodo 1 (Ago-Ene)',
        ciclo_escolar: '2027-2028',
        numero_periodo: 1,
        fecha_inicio: '2027-08-01',
        fecha_fin: '2028-01-31',
        activo: false,
        created_at: '2026-11-24T00:00:00Z',
      }),
    ]

    assert.deepEqual(extractCiclosEscolares(periodos), ['2026-2027', '2027-2028'])
    assert.equal(formatCicloEscolarLabel('2026-2027'), '2026 - 2027')
    assert.equal(
      deriveCicloEscolar({
        nombre: 'Semestre Feb-Jul',
        fechaInicio: '2027-02-01',
        numeroPeriodo: 2,
      }),
      '2026-2027'
    )
    assert.equal(
      resolvePeriodoByCicloAndNumero(periodos, '2027-2028', 2)?.id,
      4
    )
  })
})

describe('catalogosValidation - alcance por unidad academica en tipos de tramite', () => {
  it('valida unidadAcademicaId opcional en validateTipoTramiteInput', () => {
    const globalRes = validateTipoTramiteInput({
      nombre: 'Complementarias',
      modulo: 'TRAMITES_GENERALES',
      permitePdf: true,
      activo: true,
    })
    assert.equal(globalRes.valid, true)
    assert.equal(globalRes.data?.unidadAcademicaId, null)

    const scopedRes = validateTipoTramiteInput({
      nombre: 'Microfilm',
      modulo: 'TRAMITES_GENERALES',
      permitePdf: true,
      unidadAcademicaId: 6,
      activo: true,
    })
    assert.equal(scopedRes.valid, true)
    assert.equal(scopedRes.data?.unidadAcademicaId, 6)

    const invalidZero = validateTipoTramiteInput({
      nombre: 'Microfilm',
      modulo: 'TRAMITES_GENERALES',
      permitePdf: true,
      unidadAcademicaId: 0,
      activo: true,
    })
    assert.equal(invalidZero.valid, false)
    assert.equal(invalidZero.field, 'unidadAcademicaId')

    const invalidNegative = validateTipoTramiteInput({
      nombre: 'Microfilm',
      modulo: 'TRAMITES_GENERALES',
      permitePdf: true,
      unidadAcademicaId: -3,
      activo: true,
    })
    assert.equal(invalidNegative.valid, false)
    assert.equal(invalidNegative.field, 'unidadAcademicaId')
  })

  it('filtra Microfilm exclusivamente para UNIDAD_ACADEMICA asignada a la unidad 4800', () => {
    const tramites = [
      { id: 1, nombre: 'Certificado', modulo: 'TRAMITES_GENERALES' as const, unidadAcademicaId: null },
      { id: 9, nombre: 'Fichas de nuevo ingreso', modulo: 'NUEVO_INGRESO' as const, unidadAcademicaId: null },
      { id: 10, nombre: 'Microfilm', modulo: 'TRAMITES_GENERALES' as const, unidadAcademicaId: 6 },
    ]

    const dianaCapture = filterTiposTramiteForUsuario(tramites, {
      userRol: 'UNIDAD_ACADEMICA',
      userUnidadAcademicaId: 6,
    })
    assert.deepEqual(
      dianaCapture.map((t) => t.id),
      [1, 9, 10]
    )

    const dianaGenerales = filterTiposTramiteForUsuario(tramites, {
      userRol: 'UNIDAD_ACADEMICA',
      userUnidadAcademicaId: 6,
      onlyGenerales: true,
    })
    assert.deepEqual(
      dianaGenerales.map((t) => t.id),
      [1, 10]
    )

    const adminCapture = filterTiposTramiteForUsuario(tramites, {
      userRol: 'ADMIN',
      userUnidadAcademicaId: null,
    })
    assert.deepEqual(
      adminCapture.map((t) => t.id),
      [1, 9]
    )

    const adminFilter = filterTiposTramiteForUsuario(tramites, {
      userRol: 'ADMIN',
      onlyGenerales: true,
    })
    assert.deepEqual(
      adminFilter.map((t) => t.id),
      [1]
    )

    const adminEditingMicrofilm = filterTiposTramiteForUsuario(tramites, {
      userRol: 'ADMIN',
      isEditingTramite: true,
      editingTipoTramiteId: 10,
    })
    assert.deepEqual(
      adminEditingMicrofilm.map((t) => t.id),
      [1, 10]
    )

    const licenciatura = filterTiposTramiteForUsuario(tramites, {
      userRol: 'LICENCIATURA',
    })
    assert.deepEqual(
      licenciatura.map((t) => t.id),
      [1]
    )

    const bachillerato = filterTiposTramiteForUsuario(tramites, {
      userRol: 'BACHILLERATO',
    })
    assert.deepEqual(
      bachillerato.map((t) => t.id),
      [1]
    )

    const nuevoIngreso = filterTiposTramiteForUsuario(tramites, {
      userRol: 'NUEVO_INGRESO',
    })
    assert.deepEqual(
      nuevoIngreso.map((t) => t.id),
      [9]
    )

    const otraUa = filterTiposTramiteForUsuario(tramites, {
      userRol: 'UNIDAD_ACADEMICA',
      userUnidadAcademicaId: 7,
    })
    assert.deepEqual(
      otraUa.map((t) => t.id),
      [1, 9]
    )
  })
})
