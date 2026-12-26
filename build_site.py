#!/usr/bin/env python3
import html
from pathlib import Path

OUT_DIR = Path("/Users/zk.he/.gemini/antigravity/scratch/family-cd-guide/docs")
OUT_DIR.mkdir(parents=True, exist_ok=True)

CDS = [
    {
        "slug": "cd1",
        "num": "CD 01",
        "short_label": "01 · 马友友 Hush",
        "title_cn": "马友友与鲍比·麦克费林《Hush》",
        "title_en": "Yo-Yo Ma & Bobby McFerrin - Hush (1992)",
        "artist": "马友友（大提琴）× Bobby McFerrin（纯人声）",
        "meta": "13 首 · 46 分钟 · 1992 年索尼经典录音",
        "tags": ["宝宝最爱", "温暖俏皮", "全天百搭"],
        "color": "#c85a32",
        "intro": "这是一张神奇又温暖的跨界名盘：华人传奇大提琴家马友友，搭档以无伴奏人声闻名的格莱美大师 Bobby McFerrin。整张专辑只有一把温润的大提琴和一个人声哼唱，既有巴赫、维瓦尔第的优雅古典，又有轻快可爱的摇篮曲和即兴哼鸣，完全没有刺耳的巨响，大人听了会心一笑，小宝宝听着更是格外欢喜。",
        "tracks": [
            ("01", "恩典", "Grace", "03:54", "轻柔舒缓的开场，人声哼唱像微风一样托起大提琴，瞬间让客厅安静温暖下来。"),
            ("02", "行板（双曼陀林协奏曲）", "Vivaldi: Andante", "04:03", "维瓦尔第的巴洛克名段，原本由曼陀林演奏，这里改由人声与大提琴一问一答，清澈灵动。"),
            ("03", "野蜂飞舞", "Flight of the Bumblebee", "01:09", "只有一分钟出头的趣味炫技小品，人声和大提琴像两只调皮的小蜜蜂在客厅里追逐。"),
            ("04", "星光", "Stars", "04:04", "静谧梦幻的夜色旋律，大提琴沉稳的低音像晚安的拥抱，很适合傍晚放给宝宝听。"),
            ("05", "嘘，小宝贝（摇篮曲）", "Hush Little Baby", "02:36", "专辑同名经典英文摇篮曲！温柔又带点俏皮的节奏，是哄小宝宝的王牌曲目。"),
            ("06", "练声曲", "Rachmaninoff: Vocalise", "06:27", "拉赫玛尼诺夫最动人的无词歌，悠长深情的大提琴旋律与空灵人声交织，听着非常治愈。"),
            ("07", "风笛舞曲", "Bach: Musette", "04:13", "改编自巴赫写给妻子的音乐笔记本，欢快轻盈，带着浓浓的田园舞曲气息。"),
            ("08", "草原小狼", "Coyote", "02:52", "充满童趣的即兴小品，人声模仿各种俏皮的节奏与声响，白天陪宝宝玩耍时气氛极好。"),
            ("09", "极快板（双大提琴奏鸣曲）", "Barrière: Allegro Prestissimo", "02:37", "活泼明快的古典二重奏，人声灵巧地扮演第二把大提琴，配合天衣无缝。"),
            ("10", "圣母颂", "Gounod & Bach: Ave Maria", "02:38", "家喻户晓的经典圣母颂，巴赫的钢琴伴奏化作人声轻唱，马友友拉出主旋律，圣洁温柔。"),
            ("11", "乡村欢舞", "Hoedown!", "05:39", "热情欢快的美国乡村舞曲风格，节奏感十足，白天听着特别提神开心。"),
            ("12", "G 弦上的咏叹调", "Bach: Air", "05:12", "巴赫最著名的舒缓名曲之一，大提琴拉出如丝绸般顺滑的旋律，百听不厌。"),
            ("13", "晚安再见", "Good-Bye", "01:11", "短短一分钟的温柔尾声，轻轻为整张专辑画上安静的句号。"),
        ],
    },
    {
        "slug": "cd2",
        "num": "CD 02",
        "short_label": "02 · 巴赫大提琴 上",
        "title_cn": "马友友《巴赫无伴奏大提琴组曲》上集",
        "title_en": "Yo-Yo Ma - Six Evolutions: Bach Cello Suites (CD1, 2018)",
        "artist": "马友友（大提琴独奏）",
        "meta": "18 首 · 57 分钟 · 第 1、2、3 组曲 · 2018 新版",
        "tags": ["午后静心", "温暖厚实", "纯大提琴"],
        "color": "#7b4b2a",
        "intro": "巴赫的六首《无伴奏大提琴组曲》被誉为“大提琴的旧约圣经”。这是马友友在 62 岁时第三次、也是人生最后一次完整录制这套作品，音色比年轻时更加从容温暖、充满慈爱。上集收录第 1、2、3 组曲，每组由 6 首优雅的巴洛克舞曲组成，没有伴奏、没有喧嚣，极适合午后静心或陪宝宝安睡。",
        "tracks": [
            ("01", "第一组曲 · 前奏曲", "Suite No.1 in G Major: I. Prélude", "02:31", "全世界最著名的大提琴开场！像清晨流动的溪水一样自然通透，一听就能认出来。"),
            ("02", "第一组曲 · 阿勒曼德舞曲", "Suite No.1: II. Allemande", "04:16", "优雅舒缓的德国宫廷舞曲，步伐从容，像在安静的庭院里散步。"),
            ("03", "第一组曲 · 库朗特舞曲", "Suite No.1: III. Courante", "02:35", "轻盈跳跃的法国舞曲，活泼明快，给平静的情绪添上一抹阳光。"),
            ("04", "第一组曲 · 萨拉班德舞曲", "Suite No.1: IV. Sarabande", "02:30", "第一组曲最深情安静的乐章，旋律沉静悠长，听着特别让人心安。"),
            ("05", "第一组曲 · 小步舞曲 I & II", "Suite No.1: V. Menuets I & II", "03:28", "端庄优雅的小步舞曲，旋律甜美讨喜，小朋友也非常容易被这段韵律吸引。"),
            ("06", "第一组曲 · 吉格舞曲", "Suite No.1: VI. Gigue", "01:58", "欢快利落的收尾舞曲，像笑着挥手告别一样轻松。"),
            ("07", "第二组曲 · 前奏曲", "Suite No.2 in D minor: I. Prélude", "04:13", "转入温柔沉思的 d 小调，大提琴低沉醇厚的共鸣在客厅音箱里格外迷人。"),
            ("08", "第二组曲 · 阿勒曼德舞曲", "Suite No.2: II. Allemande", "03:28", "细腻内敛的倾诉，句句如老友轻声聊天。"),
            ("09", "第二组曲 · 库朗特舞曲", "Suite No.2: III. Courante", "01:48", "短小精悍、流畅灵动的过渡乐章。"),
            ("10", "第二组曲 · 萨拉班德舞曲", "Suite No.2: IV. Sarabande", "04:07", "极富诗意的慢板，空灵静谧，非常适合午休闭目养神。"),
            ("11", "第二组曲 · 小步舞曲 I & II", "Suite No.2: V. Menuets I & II", "03:02", "一暗一明的两段小步舞曲交替，温润典雅。"),
            ("12", "第二组曲 · 吉格舞曲", "Suite No.2: VI. Gigue", "02:27", "轻快俏皮的节奏，把沉思的气氛重新点亮。"),
            ("13", "第三组曲 · 前奏曲", "Suite No.3 in C Major: I. Prélude", "03:14", "阳光大气的 C 大调！开篇下行音阶像拉开窗帘照进满屋阳光。"),
            ("14", "第三组曲 · 阿勒曼德舞曲", "Suite No.3: II. Allemande", "03:45", "流畅丰满、温暖明亮，听着非常舒展。"),
            ("15", "第三组曲 · 库朗特舞曲", "Suite No.3: III. Courante", "03:08", "轻快奔跑的节奏感，像微风吹过树梢。"),
            ("16", "第三组曲 · 萨拉班德舞曲", "Suite No.3: IV. Sarabande", "03:36", "庄重温暖的慢板，大提琴丰厚的和弦质感非常动人。"),
            ("17", "第三组曲 · 布雷舞曲 I & II", "Suite No.3: V. Bourrées I & II", "03:40", "第三组曲最家喻户晓的欢快名段，俏皮可爱、极易跟着哼唱。"),
            ("18", "第三组曲 · 吉格舞曲", "Suite No.3: VI. Gigue", "02:58", "充满喜悦与活力的尾声，圆满结束上集。"),
        ],
    },
    {
        "slug": "cd3",
        "num": "CD 03",
        "short_label": "03 · 巴赫大提琴 下",
        "title_cn": "马友友《巴赫无伴奏大提琴组曲》下集",
        "title_en": "Yo-Yo Ma - Six Evolutions: Bach Cello Suites (CD2, 2018)",
        "artist": "马友友（大提琴独奏）",
        "meta": "18 首 · 77 分钟 · 第 4、5、6 组曲 · 2018 新版",
        "tags": ["晚间静心", "深度治愈", "纯大提琴"],
        "color": "#5d432c",
        "intro": "下集收录巴赫《无伴奏大提琴组曲》最宏大、最深邃的第 4、5、6 组曲，整张满满 77 分钟。相比上集的轻快，下集情感更加宽广温暖：第 4 组曲典雅大气，第 5 组曲沉静如夜，第 6 组曲则如破晓晨光般光明喜悦，非常适合晚间放松或安抚入睡。",
        "tracks": [
            ("01", "第四组曲 · 前奏曲", "Suite No.4 in E-flat Major: I. Prélude", "04:53", "开阔壮丽的降 E 大调，分解和弦像海浪般层层推进，很有画面感。"),
            ("02", "第四组曲 · 阿勒曼德舞曲", "Suite No.4: II. Allemande", "04:24", "雍容优雅的舞曲，节奏不疾不徐，如丝般连绵。"),
            ("03", "第四组曲 · 库朗特舞曲", "Suite No.4: III. Courante", "03:52", "轻盈流畅，充满阳光律动。"),
            ("04", "第四组曲 · 萨拉班德舞曲", "Suite No.4: IV. Sarabande", "04:08", "宁静高贵的慢乐章，每次停顿都留出舒服的呼吸感。"),
            ("05", "第四组曲 · 布雷舞曲 I & II", "Suite No.4: V. Bourrées I & II", "04:57", "欢快活泼的双布雷舞曲，轻松明朗。"),
            ("06", "第四组曲 · 吉格舞曲", "Suite No.4: VI. Gigue", "03:03", "灵动飞扬的收尾，轻快利落。"),
            ("07", "第五组曲 · 前奏曲", "Suite No.5 in C minor: I. Prélude", "06:38", "六首组曲中最具史诗感的深沉序曲，从庄严慢板过渡到流畅赋格，极其耐听。"),
            ("08", "第五组曲 · 阿勒曼德舞曲", "Suite No.5: II. Allemande", "05:47", "沉静内省，仿佛深夜灯下静坐品茶。"),
            ("09", "第五组曲 · 库朗特舞曲", "Suite No.5: III. Courante", "02:08", "简洁干练的法国风格舞曲。"),
            ("10", "第五组曲 · 萨拉班德舞曲", "Suite No.5: IV. Sarabande", "03:10", "全套最著名的“极简奇迹”——没有任何和弦，仅靠单音勾勒出极致的宁静与安详。"),
            ("11", "第五组曲 · 加沃特舞曲 I & II", "Suite No.5: V. Gavottes I & II", "04:28", "端庄又带着微微暖意的经典舞曲。"),
            ("12", "第五组曲 · 吉格舞曲", "Suite No.5: VI. Gigue", "02:47", "轻盈摇曳的三拍子，像温柔的小船。"),
            ("13", "第六组曲 · 前奏曲", "Suite No.6 in D Major: I. Prélude", "04:45", "明朗辉煌的 D 大调！如拨云见日，瞬间充满光明与喜悦。"),
            ("14", "第六组曲 · 阿勒曼德舞曲", "Suite No.6: II. Allemande", "06:39", "华丽舒展的慢速抒情乐章，音色像金色夕阳般温暖。"),
            ("15", "第六组曲 · 库朗特舞曲", "Suite No.6: III. Courante", "03:52", "欢腾轻快，洋溢着生命力。"),
            ("16", "第六组曲 · 萨拉班德舞曲", "Suite No.6: IV. Sarabande", "04:01", "如赞美诗般圣洁安宁，治愈感极强。"),
            ("17", "第六组曲 · 加沃特舞曲 I & II", "Suite No.6: V. Gavottes I & II", "03:38", "温暖欢快、带着田园风情的经典旋律，让人忍不住微笑。"),
            ("18", "第六组曲 · 吉格舞曲", "Suite No.6: VI. Gigue", "03:45", "明亮欢畅的终曲，为整套六首巴赫大提琴组曲画上灿烂句号。"),
        ],
    },
    {
        "slug": "cd4",
        "num": "CD 04",
        "short_label": "04 · 最舒缓古典 上",
        "title_cn": "世界最舒缓古典名曲精选 · 上集",
        "title_en": "The Most Relaxing Classical Album In The World...Ever! (Disc 1)",
        "artist": "EMI 经典大师与名团精选",
        "meta": "18 首 · 73 分钟 · 1997 年 EMI 经典合集",
        "tags": ["哄睡首选", "全程零惊吓", "经典名段"],
        "color": "#2f6690",
        "intro": "古典唱片史上最畅销的舒缓精选系列！整张精选了巴赫、莫扎特、德彪西、萨蒂、维瓦尔第等大师最温柔的慢乐章，全部由柏林爱乐、伦敦交响、圣马丁室内乐团等世界顶级名团演奏。全程轻柔连贯、绝无突然巨响，无论父母午休还是哄小宝宝睡觉，闭眼按播放就行。",
        "tracks": [
            ("01", "巴赫 · G 弦上的咏叹调", "Bach: Air on the G String", "03:35", "圣马丁室内乐团经典版，端庄典雅、温润如水，最完美的开场。"),
            ("02", "格里格 · 培尔·金特《晨景》", "Grieg: Morning (Peer Gynt)", "04:18", "长笛与弦乐勾勒出清晨第一缕阳光照进山谷的画面，清新极了。"),
            ("03", "帕赫贝尔 · 卡农", "Pachelbel: Canon", "05:04", "无人不知的治愈神曲，层层叠叠的弦乐温柔安稳，大人小孩都爱听。"),
            ("04", "巴赫 · 耶稣，世人仰望的喜悦", "Bach: Jesu, Joy of Man's Desiring", "03:33", "剑桥国王学院合唱团天籁童声，纯净平和，仿佛置身宁静教堂。"),
            ("05", "萨蒂 · 裸体歌舞 第 1 号", "Satie: Gymnopédie No.1", "02:52", "极简梦幻的法式慢板，轻柔得像云朵飘过，公认的解压助眠名曲。"),
            ("06", "莫扎特 · 第 21 号钢琴协奏曲 慢板", "Mozart: Piano Concerto No.21 'Elvira Madigan'", "05:23", "莫扎特最温柔浪漫的钢琴慢板之一，如梦似幻，温柔抚慰情绪。"),
            ("07", "德利布 · 《拉克美》花之二重唱", "Delibes: Flower Duet (Lakmé)", "04:21", "两位女声如清泉般交织，极其优美梦幻，常出现在经典影视配乐中。"),
            ("08", "福雷 · 安魂曲《在天堂》", "Fauré: In Paradisum", "03:49", "一点也不悲伤，反而像金色阳光洒满云端，轻盈、安详、治愈。"),
            ("09", "德彪西 · 月光", "Debussy: Clair de Lune", "04:59", "钢琴独奏名曲，如月光洒在平静湖面上，是晚间哄睡的绝佳选择。"),
            ("10", "门德尔松 · e 小调小提琴协奏曲 慢板", "Mendelssohn: Violin Concerto - Andante", "04:32", "如歌般优美的小提琴旋律，深情细腻而不伤感。"),
            ("11", "圣桑 · 天鹅", "Saint-Saëns: The Swan", "02:55", "传奇大提琴家杜普蕾与竖琴合作，描绘白天鹅优雅滑过湖面的经典画面。"),
            ("12", "戈雷茨基 · 第 3 号交响曲 柔板", "Górecki: Symphony No.3 - Lento", "04:34", "空灵深远的弦乐与人声，极度沉静舒缓。"),
            ("13", "莫扎特 · 长笛与竖琴协奏曲 慢板", "Mozart: Flute and Harp Concerto", "04:02", "柏林爱乐演奏！长笛配竖琴仙气飘飘，最适合小宝宝的温柔音色之一。"),
            ("14", "维瓦尔第 · 四季《冬》广板", "Vivaldi: Winter - Largo", "02:10", "窗外落雪、屋内烤火的温馨画面，拨弦像细雨滴落，小提琴温暖歌唱。"),
            ("15", "埃尔加 · 谜语变奏曲《猎人》", "Elgar: Nimrod", "03:59", "宽广深情、充满力量与温度的英伦弦乐名段。"),
            ("16", "乔斯林·普克 · 慈悲耶稣", "Jocelyn Pook: Pie Jesu", "03:00", "清澈空灵的现代古典声乐小品，轻柔安神。"),
            ("17", "拉赫玛尼诺夫 · 帕格尼尼狂想曲 第 18 变奏", "Rachmaninoff: 18th Variation", "03:02", "电影《似曾相识》经典主题，浪漫深情到令人心化。"),
            ("18", "福雷 · 帕凡舞曲", "Fauré: Pavane", "06:47", "长笛领衔的典雅法式舞曲，优雅克制，温柔结束上集。"),
        ],
    },
    {
        "slug": "cd5",
        "num": "CD 05",
        "short_label": "05 · 最舒缓古典 下",
        "title_cn": "世界最舒缓古典名曲精选 · 下集",
        "title_en": "The Most Relaxing Classical Album In The World...Ever! (Disc 2)",
        "artist": "EMI 经典大师与名团精选",
        "meta": "18 首 · 77 分钟 · 1997 年 EMI 经典合集",
        "tags": ["哄睡首选", "温润弦乐", "零惊吓"],
        "color": "#3d5a80",
        "intro": "接续上集的 18 首极致温柔古典名作，涵盖贝多芬《月光》、马斯涅《泰伊思冥想曲》、沃恩·威廉斯《绿袖子》、莫扎特《单簧管协奏曲慢板》和罗德里戈《阿兰胡埃斯吉他协奏曲》。旋律熟悉悦耳，音色温润放松，是家里客厅百听不厌的常备盘。",
        "tracks": [
            ("01", "巴赫 · 醒来吧，守望者在呼唤", "Bach: Sleepers, Wake!", "03:29", "明朗平和的巴赫圣咏，节奏轻快稳健，像温和的晨钟。"),
            ("02", "阿尔比诺尼 · g 小调柔板", "Albinoni: Adagio in G Minor", "05:53", "深沉优雅的巴洛克弦乐慢板，管风琴衬底，大气而静心。"),
            ("03", "博凯里尼 · 小步舞曲", "Boccherini: Minuet", "03:58", "极其轻快俏皮的古典宫廷小步舞曲，一听就会觉得熟悉开心！"),
            ("04", "巴赫 · 第 5 号键盘协奏曲 广板", "Bach: Keyboard Concerto No.5 - Largo", "03:29", "圣马丁乐团演绎，钢琴清澈如水滴，拨弦温柔陪伴。"),
            ("05", "马斯涅 · 泰伊思冥想曲", "Massenet: Méditation from Thaïs", "05:07", "小提琴独奏史上最唯美的名曲之一，温柔缠绵，如月下私语。"),
            ("06", "贝多芬 · 《月光》奏鸣曲 第一乐章", "Beethoven: Moonlight Sonata - I", "04:00", "最经典的钢琴冥想名作，缓慢平静的三连音让人彻底放松。"),
            ("07", "奥芬巴赫 · 霍夫曼的故事《船歌》", "Offenbach: Barcarolle", "03:53", "像威尼斯夜晚轻轻摇晃的小船，浪漫迷人，极具摇篮曲律动。"),
            ("08", "维瓦尔第 · 双曼陀林协奏曲 行板", "Vivaldi: Concerto for Two Mandolins", "04:24", "清脆可爱的拨弦乐器二重奏，轻盈透亮，宝宝听着会很好奇。"),
            ("09", "莫扎特 · 单簧管协奏曲 柔板", "Mozart: Clarinet Concerto - Adagio", "04:42", "电影《走出非洲》配乐！单簧管温暖醇厚的音色像丝绒一样包裹耳朵。"),
            ("10", "马斯卡尼 · 乡村骑士 间奏曲", "Mascagni: Intermezzo", "03:44", "电影《教父3》经典配乐，纯净崇高，弦乐线条无比动人。"),
            ("11", "德沃夏克 · 弦乐小夜曲 第一乐章", "Dvořák: String Serenade - Moderato", "04:44", "温柔明朗的捷克田园弦乐，充满家的温暖气息。"),
            ("12", "普契尼 · 我亲爱的爸爸", "Puccini: O Mio Babbino Caro", "02:45", "歌剧中最温柔甜美的女高音咏叹调，简短动人。"),
            ("13", "沃恩·威廉斯 · 绿袖子幻想曲", "Vaughan Williams: Greensleeves", "04:42", "大家最熟悉的《绿袖子》！长笛、竖琴与弦乐交织出如画的英格兰田园。"),
            ("14", "拉赫玛尼诺夫 · 第 2 号钢琴协奏曲 慢板", "Rachmaninoff: Piano Concerto No.2 - II", "04:35", "被无数流行歌和电影致敬的绝美慢板，浪漫深情。"),
            ("15", "鲍罗丁 · 夜曲", "Borodin: Nocturne", "04:01", "弦乐四重奏名段，如夏夜微风般温柔静谧。"),
            ("16", "罗德里戈 · 阿兰胡埃斯协奏曲 柔板", "Rodrigo: Concierto de Aranjuez - Adagio", "04:49", "古典吉他与英国管深情对话，带着淡淡的西班牙暖阳与诗意。"),
            ("17", "巴伯 · 弦乐柔板", "Barber: Adagio for Strings", "06:25", "费城管弦乐团经典录音，缓慢推进的纯弦乐祈祷，极度震撼心灵。"),
            ("18", "比才 · 《卡门》第三幕间奏曲", "Bizet: Entr'acte to Act III from Carmen", "02:32", "竖琴轻拨、长笛独奏，清澈优美，轻轻收束整套舒缓古典。"),
        ],
    },
    {
        "slug": "cd6",
        "num": "CD 06",
        "short_label": "06 · 世界名曲温柔定制",
        "title_cn": "世界名曲温柔精选 · 家庭定制无惊吓版",
        "title_en": "Gentle Classical Essentials (Custom Family Edition)",
        "artist": "Decca & DG 大师录音精选（专属定制）",
        "meta": "14 首 · 74 分钟 · 与 CD4/CD5 零重复",
        "tags": ["专属定制", "零重复", "前半明快·后半温柔"],
        "color": "#2a7b6f",
        "intro": "这张是从环球 Decca/DG 50 首古典名曲合集中专门为你家手工精挑细选的定制盘！彻底剔除了《1812 序曲》大炮、《女武神》等容易吓到宝宝的爆棚曲目，且与 CD 4、CD 5 零重复。前半张阳光明快适合白天玩耍，后半张逐渐过渡到温柔钢琴与怀旧《念故乡》，一气呵成。",
        "tracks": [
            ("01", "维瓦尔第 · 四季《春》第一乐章", "Vivaldi: Spring - Allegro", "03:22", "鸟语花香、阳光明媚的春天序曲，白天一按播放全家心情都会亮起来！"),
            ("02", "莫扎特 · 弦乐小夜曲 第一乐章", "Mozart: Eine kleine Nachtmusik", "06:15", "指挥大师伯姆版，优雅欢快、人人耳熟能详的莫扎特头号名曲。"),
            ("03", "巴赫 · 勃兰登堡协奏曲 第 3 号", "Bach: Brandenburg Concerto No.3", "06:14", "充满活力又井然有序的巴洛克弦乐，轻盈欢畅。"),
            ("04", "柴可夫斯基 · 胡桃夹子《糖梅仙子之舞》", "Tchaikovsky: Dance of the Sugar-Plum Fairy", "01:47", "钢片琴叮叮咚咚像精致的童话八音盒，小宝宝听着会格外入迷。"),
            ("05", "柴可夫斯基 · 《天鹅湖》场景", "Tchaikovsky: Swan Lake - Scene", "02:25", "双簧管吹出经典的天鹅主题，唯美优雅。"),
            ("06", "小约翰·施特劳斯 · 蓝色多瑙河", "J. Strauss II: The Blue Danube", "09:40", "维也纳新年音乐会保留曲目！华丽轻快的圆舞曲，长辈们听着最亲切开心。"),
            ("07", "贝多芬 · 致爱丽丝", "Beethoven: Für Elise", "03:01", "阿什肯纳齐钢琴独奏，从这里平稳过渡到温柔安静的后半张。"),
            ("08", "肖邦 · 降 E 大调夜曲 Op.9 No.2", "Chopin: Nocturne Op.9 No.2", "04:02", "肖邦最广为流传的钢琴夜曲，甜美温柔如春夜月光。"),
            ("09", "李斯特 · 爱之梦 第 3 号", "Liszt: Liebestraum No.3", "04:57", "浪漫深情的钢琴小品，音色晶莹柔和。"),
            ("10", "巴赫 · 哥德堡变奏曲 咏叹调", "Bach: Goldberg Variations - Aria", "03:54", "极度安宁平稳的钢琴咏叹调，公认的“镇定安神”名曲。"),
            ("11", "艾奥迪 · 那些日子", "Einaudi: I giorni", "03:23", "意大利当代新古典钢琴名作，旋律清澈治愈，非常好听。"),
            ("12", "舒伯特 · 圣母颂", "Schubert: Ave Maria", "04:20", "舒伯特版的经典圣母颂，温暖舒展、抚慰人心。"),
            ("13", "康特卢布 · 牧羊人之歌", "Canteloube: Bailero", "07:06", "法国奥弗涅山歌中最空灵动人的一首，悠扬宁静，非常适合午睡。"),
            ("14", "德沃夏克 · 《自新大陆》第二乐章（念故乡）", "Dvořák: New World Symphony - Largo", "13:24", "中文名曲《念故乡》的原曲！英国管温暖深情，父母听了会超级有共鸣。"),
        ],
    },
    {
        "slug": "cd7",
        "num": "CD 07",
        "short_label": "07 · Beatles 《1》",
        "title_cn": "披头士乐队《1》（27 首冠军金曲全集）",
        "title_en": "The Beatles - 1 (2000)",
        "artist": "The Beatles（披头士 / 甲壳虫乐队）",
        "meta": "27 首 · 79 分钟 · 20 年珍藏原盘 1:1 复刻",
        "tags": ["时代传奇", "27首冠军单曲", "1:1原盘复刻"],
        "color": "#b8292f",
        "intro": "由你家珍藏了 20 年的原版老盘 1:1 完整无损抢救复刻！这张《1》完整收录了披头士 1962 至 1970 年间在英美排行榜夺得冠军的全部 27 首传奇单曲，从青涩欢快的早期摇滚，一路听到《Yesterday》《Yellow Submarine》《Hey Jude》《Let It Be》等不朽经典。",
        "tracks": [
            ("01", "爱我吧", "Love Me Do", "02:21", "1962 年披头士首支单曲，质朴欢快的口琴声拉开了传奇序幕。"),
            ("02", "从我到你", "From Me to You", "01:56", "青春洋溢的早期英伦流行摇滚，轻快好听。"),
            ("03", "她爱你", "She Loves You", "02:21", "经典的“Yeah, Yeah, Yeah!”，当年引爆全英国的热潮金曲。"),
            ("04", "我想牵你的手", "I Want to Hold Your Hand", "02:25", "敲开美国大门的成名神曲，旋律朗朗上口、活力满满。"),
            ("05", "金钱买不到爱", "Can't Buy Me Love", "02:12", "轻快俏皮的吉他节奏，充满快乐气息。"),
            ("06", "一夜狂欢", "A Hard Day's Night", "02:34", "同名电影主题曲，开篇那声标志性和弦写进了摇滚史。"),
            ("07", "我感觉很好", "I Feel Fine", "02:18", "吉他律动十足的阳光金曲。"),
            ("08", "一周八天", "Eight Days a Week", "02:44", "甜蜜轻快的副歌，一周七天都不够表达喜欢。"),
            ("09", "车票", "Ticket to Ride", "03:10", "编曲开始变得厚重有层次，鼓点非常有特色。"),
            ("10", "救命！", "Help!", "02:19", "节奏飞快、朗朗上口的同名电影主题曲。"),
            ("11", "昨日", "Yesterday", "02:05", "流行音乐史上被翻唱次数最多的经典！保罗·麦卡特尼吉他配弦乐四重奏，极度温柔动人。"),
            ("12", "白日旅行者", "Day Tripper", "02:48", "电吉他前奏极其帅气洗脑。"),
            ("13", "我们能解决", "We Can Work It Out", "02:15", "乐观温暖的和声，穿插一段巧妙的华尔兹节奏。"),
            ("14", "平装书作家", "Paperback Writer", "02:18", "和声饱满、贝斯浑厚有力的经典单曲。"),
            ("15", "黄色潜水艇", "Yellow Submarine", "02:38", "全宇宙最可爱的童谣摇滚！大人小孩一起跟着大合唱，小宝宝听了准喜欢。"),
            ("16", "埃莉诺·里格比", "Eleanor Rigby", "02:07", "完全不用摇滚乐器，仅用弦乐八重奏讲述故事的艺术神作。"),
            ("17", "便士巷", "Penny Lane", "03:00", "小号清亮、画面感极强，像阳光明媚的利物浦街头明信片。"),
            ("18", "爱是你所需的一切", "All You Need Is Love", "03:48", "1967 年全球卫星直播首唱的和平与爱之歌，温暖又振奋。"),
            ("19", "你好，再见", "Hello, Goodbye", "03:27", "轻快幽默的对答歌词，旋律极其洗脑开心。"),
            ("20", "麦当娜女士", "Lady Madonna", "02:17", "欢快的复古布吉乌吉钢琴伴奏，节奏感极佳。"),
            ("21", "嘿，朱迪", "Hey Jude", "07:04", "披头士最伟大的传世金曲！前半段温柔安慰，后半段“Na na na”万人大合唱令人热泪盈眶。"),
            ("22", "回来吧", "Get Back", "03:12", "著名的伦敦苹果公司屋顶演唱会代表作，洒脱自在。"),
            ("23", "约翰与洋子之歌", "The Ballad of John and Yoko", "02:59", "轻快叙事风的摇滚民谣。"),
            ("24", "某种东西", "Something", "03:01", "乔治·哈里森创作的绝美情歌，温柔优雅，吉他独奏如泣如诉。"),
            ("25", "一起来", "Come Together", "04:19", "贝斯线极具律动感，酷劲十足的摇滚经典。"),
            ("26", "顺其自然", "Let It Be", "03:51", "如圣歌般温暖宽慰人心的不朽名曲，钢琴响起瞬间抚平所有焦虑。"),
            ("27", "漫长曲折的路", "The Long and Winding Road", "03:38", "宏大深情的管弦乐收尾，为披头士的黄金时代深情告别。"),
        ],
    },
    {
        "slug": "cd8",
        "num": "CD 08",
        "short_label": "08 · 70年代金曲 I",
        "title_cn": "Time-Life 70 年代流行金曲精选 I",
        "title_en": "Time-Life: Sounds Of The Seventies - AM Pop Classics (1993)",
        "artist": "Time-Life 时代生活原版母带合集",
        "meta": "22 首 · 65 分钟 · 70 年代电台经典",
        "tags": ["70年代复古", "怀旧英文金曲", "白天轻快"],
        "color": "#c97b1e",
        "intro": "美国权威怀旧厂牌 Time-Life（时代生活）1993 年出品的 70 年代电台金曲原版合集，母带温暖自然、不吵耳朵。收录了 22 首 70 年代红遍欧美收音机的经典流行与乡村民谣，轻松明快，特别适合白天做家务或客厅晒太阳时当背景音乐。",
        "tracks": [
            ("01", "很高兴与你在一起", "Gallery - Nice To Be With You", "02:37", "轻快温暖的 70 年代民谣流行，副歌朗朗上口。"),
            ("02", "我想教世界歌唱", "The New Seekers - I'd Like To Teach The World To Sing", "02:21", "风靡全球的可口可乐经典广告歌原曲！充满爱与和平的欢快大合唱。"),
            ("03", "我和你与叫布的小狗", "Lobo - Me And You And A Dog Named Boo", "02:50", "极其著名的美国乡村民谣，讲述带着小狗驾车漫游的惬意生活，非常经典！"),
            ("04", "野火", "Michael Martin Murphey - Wildfire", "03:13", "优美的钢琴前奏搭配西部民谣叙事，70 年代电台长青金曲。"),
            ("05", "雨天的感觉又来了", "The Fortunes - Here Comes That Rainy Day Feeling Again", "02:47", "轻松怀旧的英伦流行，旋律顺耳。"),
            ("06", "珍贵而稀少", "Climax - Precious And Few", "02:46", "温柔动听的 70 年代慢板情歌，和声很美。"),
            ("07", "绿色小包", "George Baker Selection - Little Green Bag", "03:16", "昆汀电影《落水狗》经典开场曲，复古贝斯线帅气十足。"),
            ("08", "爆米花", "Hot Butter - Popcorn", "02:32", "俏皮可爱的复古电子纯音乐，叮叮咚咚像爆米花跳动，宝宝听着会笑！"),
            ("09", "漫步在节奏里", "The Blackbyrds - Walking In Rhythm", "02:51", "丝滑轻快的爵士放克律动，很有复古格调。"),
            ("10", "团结一致", "The Brotherhood Of Man - United We Stand", "02:51", "温暖大气的男女对唱励志金曲。"),
            ("11", "野花", "Skylark - Wildflower", "04:07", "深情婉转的灵魂抒情经典，曾被无数歌手翻唱。"),
            ("12", "摇滚人生", "Reunion - Life Is A Rock (But The Radio Rolled Me)", "03:32", "语速飞快、致敬无数传奇歌手的趣味电台神曲。"),
            ("13", "爱在生长", "Edison Lighthouse - Love Grows (Where My Rosemary Goes)", "02:47", "阳光甜美的 70 年代泡泡糖流行冠军曲，一听就开心。"),
            ("14", "蒙特哥湾", "Bobby Bloom - Montego Bay", "02:56", "带着加勒比海岛阳光和雷鬼微风的欢快歌曲。"),
            ("15", "别打给我们", "Sugarloaf - Don't Call Us, We'll Call You", "03:20", "俏皮幽默的 70 年代流行摇滚，开头还藏着电话按键声。"),
            ("16", "穴居人", "The Jimmy Castor Bunch - Troglodyte (Cave Man)", "03:21", "风趣热闹的 70 年代迪斯科放克舞曲。"),
            ("17", "再也没时间", "The Glass Bottle - I Ain't Got Time Anymore", "02:24", "轻盈流畅的电台流行小品。"),
            ("18", "善意的谎言，蓝色的眼", "Bullet - White Lies, Blue Eyes", "02:50", "复古怀旧的 70 年代摇滚情歌。"),
            ("19", "新奥尔良女巫皇后", "Redbone - The Witch Queen Of New Orleans", "02:44", "节奏鲜明、充满南方风情的印第安摇滚乐队名曲。"),
            ("20", "今夜狮子眠", "Robert John - The Lion Sleeps Tonight", "02:30", "《狮子王》里人人会唱的“阿威马威”经典金曲！欢快可爱，宝宝一定会喜欢。"),
            ("21", "给我一点爱", "Robin McNamara - Lay A Little Lovin' On Me", "03:01", "热情明快的 70 年代经典流行歌。"),
            ("22", "珍惜你所拥有的", "William DeVaughn - Be Thankful For What You Got", "03:19", "温柔惬意的灵魂乐经典，娓娓道来知足常乐的生活态度。"),
        ],
    },
]

COMMON_CSS = """
  :root {
    --bg: #faf8f5;
    --card: #ffffff;
    --text: #1f1f1f;
    --sub: #5c5c60;
    --muted: #8a8a8e;
    --border: rgba(0, 0, 0, 0.08);
    --base-size: 17px;
  }
  body.fs-lg { --base-size: 20px; }
  body.fs-xl { --base-size: 23px; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
    font-size: var(--base-size);
    line-height: 1.65;
    -webkit-font-smoothing: antialiased;
    padding-bottom: 48px;
  }
  .topbar {
    position: sticky; top: 0; z-index: 20;
    background: rgba(250, 248, 245, 0.92);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-bottom: 1px solid var(--border);
    padding: 10px 16px;
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .nav-back {
    text-decoration: none; color: var(--text); font-size: 15px; font-weight: 600;
    display: inline-flex; align-items: center; gap: 4px;
  }
  .font-switcher {
    display: inline-flex; background: rgba(0,0,0,0.06); padding: 3px; border-radius: 99px; gap: 2px;
  }
  .font-switcher button {
    border: none; background: transparent; padding: 5px 11px; border-radius: 99px;
    font-size: 13px; color: var(--sub); cursor: pointer; font-weight: 500;
  }
  .font-switcher button.active {
    background: #fff; color: var(--text); font-weight: 700;
    box-shadow: 0 1px 4px rgba(0,0,0,0.1);
  }
  .container { max-width: 680px; margin: 0 auto; padding: 18px 16px; }
  .hero {
    border-radius: 20px; padding: 22px 20px; color: #fff;
    box-shadow: 0 10px 28px rgba(0,0,0,0.12);
    margin-bottom: 18px;
  }
  .hero-badge {
    display: inline-block; background: rgba(255,255,255,0.22);
    padding: 3px 11px; border-radius: 99px; font-size: 13px; font-weight: 700;
    letter-spacing: 0.05em; margin-bottom: 10px;
  }
  .hero h1 { margin: 0 0 6px; font-size: 1.38em; line-height: 1.35; }
  .hero-en { font-size: 0.78em; opacity: 0.88; margin-bottom: 10px; }
  .hero-meta { font-size: 0.82em; opacity: 0.94; font-weight: 500; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .tag {
    background: rgba(255,255,255,0.2); padding: 3px 10px;
    border-radius: 99px; font-size: 13px; font-weight: 500;
  }
  .intro-card {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 16px 18px; margin-bottom: 20px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.03);
  }
  .intro-label {
    font-size: 13px; font-weight: 700; color: var(--muted);
    letter-spacing: 0.06em; margin-bottom: 6px;
  }
  .intro-text { margin: 0; color: var(--text); }
  .sec-title {
    font-size: 1.05em; font-weight: 700; margin: 0 0 12px 4px;
    display: flex; align-items: center; justify-content: space-between;
  }
  .sec-hint { font-size: 13px; font-weight: 400; color: var(--muted); }
  .track-card {
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 14px 16px; margin-bottom: 12px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.025);
  }
  .track-head {
    display: flex; align-items: baseline; gap: 10px;
  }
  .track-num {
    font-size: 1.05em; font-weight: 800; font-variant-numeric: tabular-nums;
    min-width: 28px; flex-shrink: 0;
  }
  .track-cn { font-weight: 700; font-size: 1.05em; flex: 1; line-height: 1.35; }
  .track-dur {
    font-size: 0.78em; color: var(--muted); font-variant-numeric: tabular-nums; flex-shrink: 0;
  }
  .track-en {
    font-size: 0.76em; color: var(--muted); margin: 3px 0 8px 38px; line-height: 1.35;
  }
  .track-desc {
    margin: 0 0 0 38px; color: var(--sub); font-size: 0.92em; line-height: 1.6;
  }
  .footer-nav {
    margin-top: 28px; text-align: center; font-size: 14px; color: var(--muted);
  }
  .footer-nav a {
    display: inline-block; margin-top: 8px; padding: 10px 22px;
    background: #fff; border: 1px solid var(--border); border-radius: 99px;
    color: var(--text); text-decoration: none; font-weight: 600;
  }
  /* Index grid */
  .idx-card {
    display: block; text-decoration: none; color: inherit;
    background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; padding: 16px 18px; margin-bottom: 12px;
    box-shadow: 0 2px 10px rgba(0,0,0,0.03);
    border-left: 6px solid var(--accent-c, #333);
  }
  .idx-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .idx-num { font-size: 13px; font-weight: 800; color: var(--accent-c, #333); }
  .idx-meta { font-size: 13px; color: var(--muted); }
  .idx-title { font-size: 1.08em; font-weight: 700; margin-bottom: 4px; }
  .idx-artist { font-size: 0.85em; color: var(--sub); }
"""

FONT_JS = """
<script>
(function(){
  const saved = localStorage.getItem('cd_guide_fs') || 'lg';
  function apply(sz) {
    document.body.classList.remove('fs-lg', 'fs-xl');
    if (sz === 'lg') document.body.classList.add('fs-lg');
    if (sz === 'xl') document.body.classList.add('fs-xl');
    localStorage.setItem('cd_guide_fs', sz);
    document.querySelectorAll('.font-switcher button').forEach(b => {
      b.classList.toggle('active', b.dataset.sz === sz);
    });
  }
  document.querySelectorAll('.font-switcher button').forEach(b => {
    b.addEventListener('click', () => apply(b.dataset.sz));
  });
  apply(saved);
})();
</script>
"""

def render_disc_page(cd):
    tags_html = "".join(f'<span class="tag">{html.escape(t)}</span>' for t in cd["tags"])
    tracks_html = []
    for num, cn, en, dur, desc in cd["tracks"]:
        tracks_html.append(f"""
        <div class="track-card">
          <div class="track-head">
            <span class="track-num" style="color:{cd['color']}">{num}</span>
            <span class="track-cn">{html.escape(cn)}</span>
            <span class="track-dur">{dur}</span>
          </div>
          <div class="track-en">{html.escape(en)}</div>
          <p class="track-desc">{html.escape(desc)}</p>
        </div>""")
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{html.escape(cd['num'])} · {html.escape(cd['title_cn'])}</title>
<style>{COMMON_CSS}</style>
</head>
<body>
<div class="topbar">
  <a class="nav-back" href="./index.html">‹ 全部 CD 目录</a>
  <div class="font-switcher" aria-label="字体大小">
    <button data-sz="md">标准</button>
    <button data-sz="lg">大字</button>
    <button data-sz="xl">特大</button>
  </div>
</div>
<div class="container">
  <div class="hero" style="background:linear-gradient(135deg, {cd['color']}, #1f242d);">
    <div class="hero-badge">{html.escape(cd['num'])}</div>
    <h1>{html.escape(cd['title_cn'])}</h1>
    <div class="hero-en">{html.escape(cd['title_en'])}</div>
    <div class="hero-meta">{html.escape(cd['artist'])}<br/>{html.escape(cd['meta'])}</div>
    <div class="tags">{tags_html}</div>
  </div>
  <div class="intro-card">
    <div class="intro-label">专辑导读</div>
    <p class="intro-text">{html.escape(cd['intro'])}</p>
  </div>
  <div class="sec-title">
    <span>曲目与讲解</span>
    <span class="sec-hint">曲号与 CD 机屏幕一致</span>
  </div>
  {"".join(tracks_html)}
  <div class="footer-nav">
    <div>家里收藏 CD 导览 · 扫码即看</div>
    <a href="./index.html">查看全部 8 张 CD 目录</a>
  </div>
</div>
{FONT_JS}
</body>
</html>
"""

def render_index():
    cards = []
    for cd in CDS:
        cards.append(f"""
        <a class="idx-card" href="./{cd['slug']}.html" style="--accent-c:{cd['color']}">
          <div class="idx-top">
            <span class="idx-num">{html.escape(cd['num'])}</span>
            <span class="idx-meta">{len(cd['tracks'])} 首</span>
          </div>
          <div class="idx-title">{html.escape(cd['title_cn'])}</div>
          <div class="idx-artist">{html.escape(cd['artist'])} · {html.escape(' / '.join(cd['tags']))}</div>
        </a>""")
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>家庭 CD 收藏导览</title>
<style>{COMMON_CSS}</style>
</head>
<body>
<div class="topbar">
  <span class="nav-back">家庭 CD 收藏导览</span>
  <div class="font-switcher" aria-label="字体大小">
    <button data-sz="md">标准</button>
    <button data-sz="lg">大字</button>
    <button data-sz="xl">特大</button>
  </div>
</div>
<div class="container">
  <div class="intro-card" style="margin-bottom:18px;">
    <div class="intro-label">使用说明</div>
    <p class="intro-text">点击下方任意一张 CD，即可查看专辑介绍和每一首曲目的中文讲解；曲目编号与客厅 CD 机屏幕显示完全一致。右上角可随时切换大字号。</p>
  </div>
  {"".join(cards)}
</div>
{FONT_JS}
</body>
</html>
"""

(OUT_DIR / "index.html").write_text(render_index(), encoding="utf-8")
for cd in CDS:
    (OUT_DIR / f"{cd['slug']}.html").write_text(render_disc_page(cd), encoding="utf-8")

print(f"Built index.html + {len(CDS)} CD pages in {OUT_DIR}")
