-- Level-100 reference, Where Builds Meet full max Bellstrike - Bolt build.
-- https://github.com/greydust/where-builds-meet/blob/main/data/build/bellstrike-bolt/bolt-full.json
INSERT INTO school_bis (school, build, attr, rate, bis_json)
VALUES ('鸣金·霆', 'default', '大外会意', '有效会意参考 40%，直接会意另计。', '[
  ["主武器（枪）", "大外（初始）、大外、势、枪武学增伤、劲"],
  ["副武器（枪）", "大外（初始）、大外、势、劲、会意"],
  ["环", "大外（初始）、大外、势、全武学增伤、劲"],
  ["佩", "大外（初始）、大外、势、全武学增伤、劲"],
  ["头冠", "会意（初始）、大外、势、劲、会意"],
  ["上衣", "会意（初始）、大外、势、劲、会意"],
  ["腿甲", "劲（初始）、大外、势、首领增伤、劲"],
  ["护腕", "劲（初始）、大外、势、首领增伤、劲"]
]')
ON CONFLICT (school, build) DO NOTHING;
