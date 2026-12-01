-- Canonical path for the grouping pickers, sect guides and gear calculators.
INSERT INTO schools (name, short, family, attr, slug)
VALUES ('鸣金·霆', '双枪', '鸣金', '势', 'mingjin-ting')
ON CONFLICT (name) DO UPDATE SET
  short = COALESCE(schools.short, excluded.short),
  family = COALESCE(schools.family, excluded.family),
  attr = COALESCE(schools.attr, excluded.attr),
  slug = excluded.slug;
