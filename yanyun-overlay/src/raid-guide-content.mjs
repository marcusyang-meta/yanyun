// Original concise strategies, not copied walkthroughs. Sources are community
// guides of Global multiplayer modes; role assignments are suggested coordination.
const bossSource=slug=>'https://www.whereguildsmeet.org/bosses/'+slug;
const rouge='https://www.wherewindsmeetgame.org/guides/where-winds-meet-rouge-and-rite';
const horizon='https://www.wherewindsmeetgame.org/guides/where-winds-meet-horizons-chart';
const liminal='https://www.whereguildsmeet.org/guides/bai-chuyu-halcyon';
const jinming='https://zilliongamer.com/wwm/c/guides/win-dreamjinming-pool-supreme';
const guide=(slug,zh,summary,prep,phases,tank,heal,dps,wipe,extra=[],sources=[])=>({zh,summary,prep,phases:phases.map(([title,cue,description])=>({title,cue,description})),roles:{tank,heal,dps},wipe,extra:extra.map(([cue,description])=>({cue,description})),sources:[bossSource(slug),...sources]});
export const guides={
 'Rosy-Faced Swordsworn':guide('rosy-faced-swordsworn','桃靥剑姬','灯光决定生存与傀儡能否受伤；先处理机制，再打本体。','全员可携带太极，预先约定傀儡集火点。',[
 ['灯光常态','Floral Cascade','尽可能让本体和队伍处于光照内，点名离开队友。'],
 ['光圈收缩','Fae Bloom','不要让个人黄圈重叠；在灯光内站开，按地面提示卸势或减伤。'],
 ['巨型傀儡','Spectacle Puppet - Giant','先选择同一侧目标集中打掉；小傀儡则用太极扔进亮处再打。']
 ],'把 Boss 稳在中央亮区，面对连砍及时卸势，不把正面带进队伍。','暗处攻击与黄圈叠加特别危险，提前抬血，保持自己的分散距离。','傀儡出现优先转火，与队友统一太极聚怪和爆发。','没把傀儡带进亮区，或点名黄圈重叠，会让团队迅速崩溃。',[],[rouge]),
 "Yelu A'buli":guide('yelu-abuli','耶律阿不里','击败狼、鹰获得变身入口；狼用来破盾，鹰用来找隐藏狐火。','记住狼剑位置；安排一至两名鹰手及替补。',[
 ['召唤与救援','Summon Wolf','先击杀狼，记住变身位置；火牢点名离队但保留队友救援路线。'],
 ['狼灵破盾','Wolf Drum - Supreme','变狼后对准 Boss，挡住红圈攻击积攒能量并向护盾释放，赶在游戏读条结束前破盾。'],
 ['鹰灵显形','Fox Trance - Supreme','记狐火出现位置；鹰手扫描并命中隐藏目标，地面队友转火可见狐火。']
 ],'保持 Boss 朝向稳定，地火点名带去外圈；不要挡住狼剑。','留意火牢持续掉血与破盾期间的队伍血线，必要时协助变身。','优先杀狼、鹰和狐火；轮到狼盾时参与挡击和释放，不继续打锁血本体。','破盾或狐火未在游戏限时内完成可能直接灭团；火牢要及时救。',[],[rouge]),
 'Lodestar Swordmaster':guide('lodestar-swordmaster','司南剑客','用场地锁链拦截冲刺，击破剑壳解锁机关。','约定负责两侧机关的人，注意燃烧机关暂时不可用。',[
 ['锁链拦截','Charged Strike','找准冲锋路线，在前方串起可用机关，阻止 Boss 冲过。'],
 ['飞天与剑壳','Switch target to Mechanism Shell','先打机关外壳，再用锁链把空中的 Boss 拉下来。'],
 ['锁链翼火','Wings Aflame','燃烧机关不可用时改用其他可用点，按现场提示完成拦截。']
 ],'引导 Boss 冲刺方向，避免让正面伤害扫到机关组。','保持机关组和被点名飞剑队友的血量，远离落点。','剑壳优先，分工连链，Boss 被拦截后集中爆发。','没有可用锁链或连线不在冲锋路径上，无法阻止关键读条。',[['Charge','沿冲锋路径布置锁链。'],['Flaming Swordcut','机关进入燃烧状态，改用可用机关。']]),
 'Bell Toller':guide('bell-toller','打更人','钟的朝向、立倒与铜马撞击决定能否破盾和躲避共鸣。','分配负责敲／踹钟的人；约定钟口朝 Boss。',[
 ['困钟救援','Call of the Bell','被困队友优先救出，钟外成员攻击钟并按特殊提示完成救援。'],
 ['铜马破盾','Endless Echo','把铜马引至钟体，并使钟口朝 Boss；读条时用钟破盾。'],
 ['钟共鸣','Resonant Toll Mechanic','游戏要求立钟时扶起并引导飞锤命中；要求规避共鸣时推倒。不要混淆两种提示。']
 ],'控制 Boss 落点，避免意外引起钟共鸣；保持钟口可对准本体。','共鸣和困钟期间盯紧团队血量，同时留意救援与站位。','优先救困钟，协助打钟、引马和锤；有效破盾后输出。','钟状态与当前提示相反，或铜马、飞锤没撞到钟，会导致关键机制失败。',[['Mischief','出现灭团读条时执行游戏机制；不要期待单纯治疗硬扛。']]),
 'Cat Emperor':guide('cat-emperor','御猫大王','小猫用球引开，水流用跳跃避开，护盾出现及时转火。','先约定持球和拾鱼人员；注意鱼与变猫机制，记住安全水流间隙。',[
 ['破盾','Here it comes!','按提示由变猫成员拾鱼，其他成员配合处理护盾；实际交互以游戏为准。'],
 ['猫卫','Kitty Guards','使用场地球吸引小猫，别让干扰拖住全队。'],
 ['水流','Continuous Torrent','保持可跳跃的位置，水流临近时跳过，持球人继续引猫。']
 ],'稳定 Boss 位置，别迫使队友穿过水流。','在小猫和流水阶段保留治疗，自己及时跳跃。','护盾优先，负责球的队员先做机关再回输出。','忽视小猫或连续吃水流会拖慢破盾并造成大量掉血。',[['Ooh, fishy!','获得猫行者状态时按画面提示拾取锦鲤。']]),
 'Inkpincer Scorpion':guide('inkpincer-scorpion','笃墨蝎','打尾部强化金身，反射光束削甲；卸势阻止重新上甲。','全员确认金身相关交互与反射走位，约定优先转火尾巴。',[
 ['破尾','Suppression Attack','警告出现后集火尾巴，强化下一次金身机会。'],
 ['反射削甲','Flame Breath','利用金身对准光束；让反射命中 Boss，保持可用安全地面。'],
 ['阻止上甲与易伤','Absolute Suppression','按提示卸势，防止获得高减伤；反噬易伤时集中爆发。']
 ],'维持可反射角度，避免把尾部引出队友攻击范围。','注意光束、地火和反噬前的团队持续伤害；自身按机制反射。','尾部与反射机制优先，削甲后转本体并留爆发给易伤。','让 Boss 重新上甲会显著降低团队伤害；反射失败还会压缩安全区。',[['Grapple','成功卸势可进入角力；遵循游戏提示。']]),
 'Wayfarer':guide('wayfarer','天涯客 · 伞机制','乘伞与留伞是胜负关键；盾阶段按两队轮换挡枪。','分成两组，每组五人；指定常驻伞手，确认备用人员及场地标记。',[
 ['双伞相撞','Artifice Umbrella','两名乘伞者向同一目标靠拢完成碰撞；注意游戏的限时。'],
 ['风暴乘伞','Artifice Halberd','全队乘伞进入风眼，停靠内侧并避开毁伞红区；给盾阶段留足伞。'],
 ['双轮挡枪','Dragonspine Sunderer','第一队在中央伞位卸势，第二队保留下一轮；中间的两处黄圈按提示各放一把伞，再轮换第二队。']
 ],'击退机制时带 Boss 去边缘并朝内，减少队伍被吹出场地；保留挡枪轮换。','盾阶段前抬满血，留团疗给二次挡枪与点名；避免误站非本组圈。','伞手执行碰伞和放伞，非伞手协助；盾阶段留爆发，完成轮换后打本体。','盾阶段必须留伞并轮换卸势；重复同一队或伞数不足风险极高。',[],[horizon]),
 'Peng':guide('peng','鹏 · 电站机制','三电站带电连线救人，组成三角稳住磁力机制。','指定 3 名电站成员与替补，约定站位和破剑后集合点。',[
 ['电笼救援','Cage - Expel','两名带电玩家靠近形成连线，穿过牢笼；空中笼需要跳跃。'],
 ['磁力护盾','Magnetic Pull','三名带电人员围住 Boss 构成三角，协作破盾。'],
 ['四剑','Lodestar- Extreme','先脱离牵引，四把剑统一压血并尽量同步击毁；结束后集合接受团疗。']
 ],'将 Boss 稳定在中部，留出三角站位；落剑点名带到边缘，远离电站。','笼中队友、磁力群伤以及四剑后集合阶段优先照顾；电站缺员时配合替补。','远程优先担任电站人员；落剑快速转火，四剑按统一口令爆发。','电站缺人要补位；四剑先后差距过大会再生，别各打各的。',[],[horizon]),
 'Bai Chuyu':guide('bai-chuyu','柏楚玉','指定固定的双人幻境组；外场延续幻境状态，内场击败分身解锁反制。','开打前指定同一对进门人员，对门位做标记；观察 Boss 旁机制条而非固定秒表。',[
 ['幻境门','Illusion Gate Opens','按门的颜色和游戏提示进入，击败分身获得额外机制技能。'],
 ['蔓藤与生火','Trap Generation','按提示处理蔓藤，外场协助分摊或将指定攻击引向已入人的门。'],
 ['火区与双武器','Spawning Fire','幻境组持续掉血，外场处理火区；按画面要求使用获得的额外技能反制双武器大招。']
 ],'保持外场站位能把指定攻击引向门；别让幻境组之外的人乱入。','重点照顾持续耗血的幻境两人，提前安排减伤与团疗。','指定人员进门击分身，外场配合藤蔓、火球，优先机制再输出。','幻境组失去状态、额外技能未取得或关键大招未反制，容易灭团。',[['Heaven Cleaver / Blazing Cleave','区分躲避型和引导至已占用幻境门的游戏提示。'],['Blazing Burst','协助点名队友挡火球。']],[liminal]),
 'Halcyon':guide('halcyon','青 · 极性机制','掌握 Chirpy 改极性、反向救人、铁牛互撞和两侧数值配平。','先统一极性切换方式与配平负责人口令。',[
 ['极性与高低台','Magnetic Pole Spread','观察当前场地的极性和高度，用 Chirpy 切换自身极性并及时落地。'],
 ['铁牛','Iron Bull - Expel Mode','与队友协调反转一只铁牛，引导两牛碰撞并击破。'],
 ['配平','Basic Algorithm','比较两边计算单位的总和，调整到相等；高级算术同样以场上数值为准。']
 ],'稳定 Boss 位置；铁牛点名时将可碰撞路线留给两只牛。','留意浮空／被控制队友，配合反极性救援，不在危险高度硬站。','按口令换极性、救人、处理铁牛；配平时看总数而非人数。','误换极性或只平衡人数不看数值，会导致机制失败。',[],[liminal]),
 'Gilded Lament':guide('gilded-lament','离思赋 · 烛台机制','控制烛台明灭、字位和水袖护盾；每次核对按游戏提示。','分配左右烛台，约定字符与挡弹人员。',[
 ['烛台切换','Light Candlestand','先点亮烛台；后续根据点名改变状态，月相提示为左灭右亮。'],
 ['屏风检查','Painted Screen Check - Candlestand','提前确认状态，截住会打乱正确烛台的球；诗句检查则持字到对应位置。'],
 ['水袖护盾','Watersleeve Dance','集中破盾以免烛台被进一步缠住；按提示获取对应冰晶或萤火状态。']
 ],'保持本体位置可让队友接近分配的灯位，不把点名攻击带乱。','烛台未亮时尖啸会有额外团队压力；提前准备群疗。','按分配操作明灭或挡球，破盾优先；诗句检查先正确站位。','错误的烛台状态与诗句站位会惩罚团队，水袖处理失败还可能令 Boss 恢复。',[['Collect Characters','点亮对应烛台获得字符。'],['Ice Crystal / Firefly','按提示进入对应属性攻击范围取得状态。']]),
 'Xiao Han':guide('xiao-han','萧翰 · 风沙机关','分清防御、卸势和冲刺；按提示引导地面攻击，遇盾转火。','分配边缘落箭位置，确认队友知道分摊和锁链怎么做。',[
 ['风沙','Sandstorm','使用防御抵抗吹拉，避开边缘危险。'],
 ['护盾','Cataclysm','全队优先破盾；按现场提示处理箭塔与攻击方向。'],
 ['分摊、锁链、箭雨','Damage Share','分摊用防御；锁链或火道用冲刺处理；箭雨点名引去边缘。']
 ],'稳定 Boss 朝向，按提示将特定攻击引到箭塔；分摊时与队伍协调。','风沙、破盾和分摊前保持血线，别跟着箭雨点名进边缘。','护盾优先；用正确交互处理火墙、锁链和巨石，别只贪输出。','把箭雨留在团位或用错防御／冲刺操作，会造成连续减员。',[['Earth Shatter / Total Annihilation','按游戏当前提示决定是卸势还是引到箭塔。']]),
 'Sleeping Daoist':guide('sleeping-daoist','睡道人','辨认驴群、藤牢及浮空救援；5 人和 10 人版本机制细节不同。','确认当前人数与难度；安排救人，看到藤牢或召唤物时全队及时转火。',[
 ['召唤驴','Illusion Donkey','立即处理强化 Boss 的召唤物，不要贪本体。'],
 ['驴群','Stampede of Donkeys','寻找出现的驴群入口，跟着驴群同向移动避免惩罚。'],
 ['浮空救援','Levitation Curse','被点名者靠近变驴阵，队友按提示变驴帮助浮空者。']
 ],'保持 Boss 位置便于救人，避免把队友带进连续冲撞。','被藤蔓困住或浮空队友优先，驴群期间自己保持跟随路线。','先救藤牢、杀幻驴，再打本体；浮空时空闲成员及时救援。','不跟驴群、漏杀强化驴或漏救藤牢会造成大量团队损失。',[['Vine Prison','点名分散，队友打掉束缚藤蔓救人。'],['Donkey Transformation Array','非救援时避免变驴阵。']],[jinming]),
 'Murong Yuan':guide('murong-yuan','容鸢','优先拆开相连爆炸桶、火鸟与护盾；点名远离桶和队友。','预先分配搬桶人员及替补，确定安全放桶位置；5/10 人难度以游戏为准。',[
 ['护盾','Severance','及时转火打掉护盾。'],
 ['火鸟','Summon Firebird','火鸟出现优先击杀，不要对锁血本体浪费伤害。'],
 ['火海','Sea of Fire','移动相连的桶，拉开直到连锁标志消失；爆炸点名离开人群和桶。']
 ],'本体正面避开搬桶路径，点名攻击不引向桶群。','预备处理连锁爆炸前的掉血；自己避免带点名撞桶。','火鸟、护盾和搬桶优先；安全后回本体输出。','多个爆炸桶相连时可能连锁炸团；不要把范围点名带到桶旁。',[],[jinming]),
 'Ye Wanshan':guide('ye-wanshan','叶万山','骑兵火线找间隙，借场地骑乘机制灭火；不同剑试版本有区别。','确认骑乘交互和当前副本提示，避免把单人挑战打法混进剑试。',[
 ['常态卸势',null,'根据红光与游戏提示协同卸势，长条攻击尽快离开。'],
 ['骑兵冲锋','Inferno Sweep','持续移动找火线缺口，不停留在冲锋路径。'],
 ['灭火',null,'有骑兵出现时按游戏提示夺马，使用马的冲刺处理骑兵及火焰。']
 ],'保持朝向稳定，骑兵冲锋时给队友留路线。','火伤持续时注意团队治疗，同时优先找安全空隙。','按提示处理骑兵、燃烧召唤物和火线；不要硬吃火线换输出。','无视火线和灭火环节会让可站区域变少。',[['Unending Flames','使用云步夺马，再按游戏提示以火焰冲刺处理骑兵。'],['Burning Wraith','剑试对应版本优先击杀燃烧亡魂。']])
};

// Chinese-server official naming is used only as a discovery alias; the English
// Global dungeon is authoritative for identifying the existing native modules.
// Names cross-checked: https://www.yysls.cn/news/official/20251218/37780_1277337.html
// https://www.yysls.cn/news/official/20260327/37780_1293405.html
// https://www.yysls.cn/news/official/20260327/37780_1293403.html
// https://yy16s.huijiwiki.com/wiki/%E9%B2%B2%E9%B9%8F%E5%9B%BE%E5%8D%83%E5%B1%B1
export const packAliases={"Compass & Chime":"定极分更","Pincer Paws":"笃山衔蝉","Horizon's Chart":"鲲鹏图千山","Liminal Ascension":"玉魄染青苍","Gilded Wolf":"白裳殁天狼","Dream Jinming Pool":"云梦金明池"};
