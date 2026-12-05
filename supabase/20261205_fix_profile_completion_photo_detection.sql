-- Keep profile completion photo detection consistent with the stored Storage object.
-- The function is SECURITY DEFINER and only returns a boolean for the signed-in user's linked youth record.
CREATE OR REPLACE FUNCTION public.fju_ler_meu_perfil()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_result jsonb;
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Login necessário';
  END IF;

  SELECT jsonb_build_object(
    'ficha', jsonb_build_object(
      'id', j.id,
      'nome_completo', j.nome_completo,
      'telefone', j.telefone,
      'nacionalidade_iso2', j.nacionalidade_iso2,
      'idiomas', j.idiomas,
      'nascimento', j.nascimento,
      'endereco', j.endereco,
      'batismo_aguas', j.batismo_aguas,
      'batismo_espirito_santo', j.batismo_espirito_santo,
      'testemunho', j.testemunho,
      'projetos', j.projetos,
      'estado_civil', j.estado_civil,
      'data_casamento', j.data_casamento,
      'deseja_obra_altar', j.deseja_obra_altar,
      'patente', j.patente,
      'sexo', j.sexo,
      'batizado_espirito_santo', j.batizado_espirito_santo,
      'contato_responsavel', j.contato_responsavel,
      'foto_disponivel', EXISTS (
        SELECT 1
        FROM storage.objects so
        WHERE so.bucket_id = 'fju-fotos'
          AND (
            so.name = j.id::text || '/perfil.jpg'
            OR (
              NULLIF(BTRIM(j.foto_caminho), '') IS NOT NULL
              AND so.name = j.foto_caminho
            )
          )
      )
    ),
    'complementos', COALESCE(c.dados, '{}'::jsonb)
      || jsonb_build_object('endereco', COALESCE(j.endereco, ''))
  )
  INTO v_result
  FROM public.fju_jovens j
  JOIN public.fju_vinculos_conta_jovem v
    ON v.jovem_id = j.id
   AND v.usuario_id = v_uid
   AND v.ativo = true
  LEFT JOIN public.fju_fichas_complementos c
    ON c.jovem_id = j.id
  WHERE j.excluido_em IS NULL
  ORDER BY v.liberado_em DESC NULLS LAST
  LIMIT 1;

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'Ficha vinculada não encontrada';
  END IF;

  RETURN v_result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.fju_ler_meu_perfil() TO authenticated;
