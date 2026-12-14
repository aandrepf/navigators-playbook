CREATE UNIQUE INDEX IF NOT EXISTS staff_role_single_primary_per_user
  ON staff_role (user_id)
  WHERE role <> 'coordenador_special_teams';
