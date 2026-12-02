-- Tramite "Microfilm" exclusivo para el usuario de Unidad Academica asignado a Informatica (4800)
-- 1) Extiende public.tipos_tramite con unidad_academica_id opcional (NULL = tramite global)
-- 2) Inserta o actualiza "Microfilm" (TRAMITES_GENERALES, permite_pdf = true) vinculado a clave_ua = '4800'
-- 3) Actualiza RLS de lectura en public.tipos_tramite y de escritura en public.tramites_alumnos

ALTER TABLE public.tipos_tramite
  ADD COLUMN IF NOT EXISTS unidad_academica_id bigint NULL
  REFERENCES public.unidades_academicas(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_tipos_tramite_unidad_academica
  ON public.tipos_tramite (unidad_academica_id)
  WHERE unidad_academica_id IS NOT NULL;

DO $$
DECLARE
  v_ua_4800_id bigint;
  v_existing_id bigint;
BEGIN
  SELECT id
  INTO v_ua_4800_id
  FROM public.unidades_academicas
  WHERE clave_ua = '4800'
  LIMIT 1;

  IF v_ua_4800_id IS NOT NULL THEN
    SELECT id
    INTO v_existing_id
    FROM public.tipos_tramite
    WHERE lower(btrim(nombre)) = 'microfilm'
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      UPDATE public.tipos_tramite
      SET
        nombre = 'Microfilm',
        modulo = 'TRAMITES_GENERALES'::public.modulo_tramite,
        permite_pdf = true,
        activo = true,
        unidad_academica_id = v_ua_4800_id
      WHERE id = v_existing_id;
    ELSE
      INSERT INTO public.tipos_tramite (
        nombre,
        modulo,
        permite_pdf,
        activo,
        unidad_academica_id
      )
      VALUES (
        'Microfilm',
        'TRAMITES_GENERALES'::public.modulo_tramite,
        true,
        true,
        v_ua_4800_id
      );
    END IF;
  END IF;
END
$$;

-- Reemplazar cualquier politica SELECT previa en tipos_tramite para evitar fugas por USING (true)
DO $$
DECLARE
  v_policy record;
BEGIN
  FOR v_policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'tipos_tramite'
      AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.tipos_tramite', v_policy.policyname);
  END LOOP;
END
$$;

CREATE POLICY catalogos_select_tipos_tramite
  ON public.tipos_tramite
  FOR SELECT
  TO authenticated
  USING (
    ((SELECT public.current_user_role()) = 'ADMIN'::public.rol_usuario)
    OR (unidad_academica_id IS NULL)
    OR (
      (SELECT public.current_user_role()) = 'UNIDAD_ACADEMICA'::public.rol_usuario
      AND unidad_academica_id = (SELECT public.current_user_unidad_academica_id())
    )
  );

DROP POLICY IF EXISTS tramites_alumnos_insert_policy ON public.tramites_alumnos;
CREATE POLICY tramites_alumnos_insert_policy
  ON public.tramites_alumnos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (usuario_id = (SELECT auth.uid()))
    AND (
      ((SELECT public.current_user_role()) = 'ADMIN'::public.rol_usuario)
      OR (
        (SELECT public.current_user_role()) IN ('LICENCIATURA'::public.rol_usuario, 'BACHILLERATO'::public.rol_usuario)
        AND EXISTS (
          SELECT 1
          FROM public.programas_educativos pe
          JOIN public.unidades_academicas ua ON ua.id = pe.unidad_academica_id
          WHERE pe.id = tramites_alumnos.programa_id
            AND ua.nivel::text = (SELECT public.current_user_role())::text
        )
      )
      OR (
        (SELECT public.current_user_role()) = 'UNIDAD_ACADEMICA'::public.rol_usuario
        AND EXISTS (
          SELECT 1
          FROM public.programas_educativos pe
          WHERE pe.id = tramites_alumnos.programa_id
            AND pe.unidad_academica_id = (SELECT public.current_user_unidad_academica_id())
        )
      )
    )
    AND EXISTS (
      SELECT 1
      FROM public.tipos_tramite tt
      JOIN public.programas_educativos pe_tt ON pe_tt.id = tramites_alumnos.programa_id
      WHERE tt.id = tramites_alumnos.tipo_tramite_id
        AND (
          tt.unidad_academica_id IS NULL
          OR (
            (SELECT public.current_user_role()) = 'UNIDAD_ACADEMICA'::public.rol_usuario
            AND (SELECT public.current_user_unidad_academica_id()) = tt.unidad_academica_id
            AND pe_tt.unidad_academica_id = tt.unidad_academica_id
          )
        )
    )
  );

DROP POLICY IF EXISTS tramites_alumnos_update_policy ON public.tramites_alumnos;
CREATE POLICY tramites_alumnos_update_policy
  ON public.tramites_alumnos
  FOR UPDATE
  TO authenticated
  USING (
    ((SELECT public.current_user_role()) = 'ADMIN'::public.rol_usuario)
    OR (
      (SELECT public.current_user_role()) IN ('LICENCIATURA'::public.rol_usuario, 'BACHILLERATO'::public.rol_usuario)
      AND EXISTS (
        SELECT 1
        FROM public.programas_educativos pe
        JOIN public.unidades_academicas ua ON ua.id = pe.unidad_academica_id
        WHERE pe.id = tramites_alumnos.programa_id
          AND ua.nivel::text = (SELECT public.current_user_role())::text
      )
    )
    OR (
      (SELECT public.current_user_role()) = 'UNIDAD_ACADEMICA'::public.rol_usuario
      AND EXISTS (
        SELECT 1
        FROM public.programas_educativos pe
        WHERE pe.id = tramites_alumnos.programa_id
          AND pe.unidad_academica_id = (SELECT public.current_user_unidad_academica_id())
      )
    )
  )
  WITH CHECK (
    (
      ((SELECT public.current_user_role()) = 'ADMIN'::public.rol_usuario)
      OR (
        (SELECT public.current_user_role()) IN ('LICENCIATURA'::public.rol_usuario, 'BACHILLERATO'::public.rol_usuario)
        AND EXISTS (
          SELECT 1
          FROM public.programas_educativos pe
          JOIN public.unidades_academicas ua ON ua.id = pe.unidad_academica_id
          WHERE pe.id = tramites_alumnos.programa_id
            AND ua.nivel::text = (SELECT public.current_user_role())::text
        )
      )
      OR (
        (SELECT public.current_user_role()) = 'UNIDAD_ACADEMICA'::public.rol_usuario
        AND EXISTS (
          SELECT 1
          FROM public.programas_educativos pe
          WHERE pe.id = tramites_alumnos.programa_id
            AND pe.unidad_academica_id = (SELECT public.current_user_unidad_academica_id())
        )
      )
    )
    AND EXISTS (
      SELECT 1
      FROM public.tipos_tramite tt
      JOIN public.programas_educativos pe_tt ON pe_tt.id = tramites_alumnos.programa_id
      WHERE tt.id = tramites_alumnos.tipo_tramite_id
        AND (
          tt.unidad_academica_id IS NULL
          OR pe_tt.unidad_academica_id = tt.unidad_academica_id
        )
    )
  );
