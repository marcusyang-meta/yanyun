-- Canonical path for the thirteenth sect, Stonesplit - Sky
-- (裂石·霄, panlong staff + hengdao; CN live 2026-12-25, intl
-- follows). Mirrors 0045 (Bellstrike - Bolt): name/short/family/slug
-- only. attr stays NULL — the sect's primary attribute is not yet
-- verified from game data, and a guessed attribute would silently
-- mislabel every picker that reads it. No school_bis recipe yet:
-- calcGraduation reports hasTargetRecipe=false for this sect
-- instead of silently scoring against an empty target.
INSERT INTO schools (name, short, family, slug)
VALUES ('裂石·霄', '盘龙棍', '裂石', 'lieshi-xiao')
ON CONFLICT (name) DO UPDATE SET
  short = COALESCE(schools.short, excluded.short),
  family = COALESCE(schools.family, excluded.family),
  slug = excluded.slug;
