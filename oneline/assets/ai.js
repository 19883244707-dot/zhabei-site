/* 闸北村情 AI 助手（本地规则问答，纯前端，不接外部大模型、不暴露 Key）
 * 知识库与文案来自 assets/kb.json（后台可维护）；加载失败时使用内置兜底。
 * 依赖页面内固定 id：aiFab / aiPanel / aiMsgs / aiChips / aiInput / aiSend / aiClose / aiClear。 */
(function () {
  'use strict';

  // 内置兜底知识库（离线或 kb.json 加载失败时使用）
  var DEFAULT_KB = [
  {
    "k": [
      "位置",
      "方位",
      "县城",
      "近郊",
      "隶属",
      "地址位置",
      "闸北村",
      "本村"
    ],
    "a": "闸北村隶属江苏省连云港市灌南县新安镇，位于县城以北、武障河闸北侧，南接新安镇县城，地处城郊平原，属五龙口五河交汇片区。"
  },
  {
    "k": [
      "得名",
      "名字",
      "为什么叫",
      "闸以北",
      "名称由来"
    ],
    "a": "村处武障河闸以北，因以为名。"
  },
  {
    "k": [
      "人口",
      "多少人",
      "户数",
      "多少户",
      "村民小组",
      "耕地",
      "面积",
      "亩",
      "人数",
      "常住人口"
    ],
    "a": "据 2018 年公开政务口径：全村 6 个村民小组、728 户、常住人口 2974 人、耕地 3520.5 亩。最新数据以官方公布为准。"
  },
  {
    "k": [
      "邮编",
      "邮政",
      "区号",
      "电话",
      "车牌",
      "代码",
      "行政",
      "分类"
    ],
    "a": "行政代码 320724100226，邮编 222000，长途区号 0518，车牌苏G，城乡分类为镇乡结合区。"
  },
  {
    "k": [
      "自然庄",
      "下辖",
      "小潘庄",
      "栾埝",
      "和尚庄",
      "大兴庄",
      "小李庄",
      "小王庄",
      "小兴庄",
      "小胥荡"
    ],
    "a": "下辖自然庄：大兴庄、小潘庄、栾埝（栾堰）、和尚庄、小李庄、小王庄、小兴庄、小胥荡。"
  },
  {
    "k": [
      "沿革",
      "历史",
      "公社",
      "并村",
      "合并",
      "大圈",
      "2001",
      "2005",
      "乡",
      "建制"
    ],
    "a": "1966 年 1 月设大圈人民公社，驻地武小园；1984 年为大圈乡；2001 年栾埝村与闸北村合并为闸北村；2005 年 4 月大圈乡与新安乡、新安镇合并，统称新安镇。"
  },
  {
    "k": [
      "武障河",
      "五丈河",
      "河流",
      "水系"
    ],
    "a": "武障河古称五丈河，《隆庆海州志》载分东、西五丈河，古代直入黄海，今为灌河支流；西起盐河，东止东三岔，长 12.5 千米，流域面积 1141 平方千米，两岸筑有挡潮堤。"
  },
  {
    "k": [
      "武障河闸",
      "水闸",
      "排涝",
      "挡潮",
      "枢纽"
    ],
    "a": "武障河闸为盐东控制枢纽，共 14 孔，承担涝水排泄、挡潮御卤与灌溉蓄水，县志记录建于 1977 年 4 月；所在河段为三级航道，500 吨以上船舶可通行。"
  },
  {
    "k": [
      "五龙口",
      "交汇",
      "五河"
    ],
    "a": "五龙口是武障河、南盐河、南六塘河、老六塘河、北盐河五河交汇之地，生态优良、通江达海，二郎神文化遗迹公园位于此片区。"
  },
  {
    "k": [
      "公园",
      "二郎",
      "景区",
      "景点",
      "4A",
      "地标",
      "斩蛟",
      "慈孝",
      "真君",
      "园里有什么"
    ],
    "a": "二郎神文化遗迹公园位于县城以北 1 千米五龙口核心区，2010 年动工，总投资 1.2 亿元，占地 20.67 万㎡，分两期建设，为国家 4A 级景区；景点有真君殿、文昌殿、斩蛟台、慈孝阁、古牌楼、西游秘境等。",
    "link": {
      "label": "查看公园介绍",
      "href": "park.html"
    }
  },
  {
    "k": [
      "海西县",
      "汉代",
      "海西侯",
      "李广利",
      "县"
    ],
    "a": "西汉太初四年（前 101 年）封李广利为海西侯；征和三年（前 90 年）改置海西县，为境内建县之始，隶属东海郡。"
  },
  {
    "k": [
      "新安镇",
      "程鹏",
      "集市",
      "悦来集",
      "建镇",
      "九庵"
    ],
    "a": "明初徽商贩盐立街设市，初名悦来集，后因徽商故乡曾属新安郡改名新安镇；相传明万历年间安徽商人程鹏按八卦五行建镇，建有五庄八牌、九庵十八庙。"
  },
  {
    "k": [
      "迁徙",
      "先民",
      "山东",
      "灾民",
      "祖籍",
      "逃难"
    ],
    "a": "清乾隆八年（1743 年）山东水患，灾民流入海州，知州卫哲治妥善安置；县志载今新安镇闸北村至张店镇盐河一线不少村民先祖为当年山东灾民。"
  },
  {
    "k": [
      "人物",
      "三徐",
      "徐淑",
      "徐璆",
      "徐宣",
      "魏源",
      "魏邦鲁",
      "名人",
      "历史人物"
    ],
    "a": "东汉、三国海西籍见于正史的有徐淑、徐璆、徐宣，史称“三徐公”；另魏源之父魏邦鲁曾任惠泽巡检司巡检，魏源曾随父居新安镇多年。以上为区域人物，不等于本村本籍。"
  },
  {
    "k": [
      "吴志党",
      "抗美援朝",
      "复员军人",
      "功臣",
      "民兵营长",
      "老兵"
    ],
    "a": "吴志党，1934 年生，新安镇闸北村人，1953 年参军赴朝参加抗美援朝，24 军 9065 炮兵部队副班长，参加小青山战役 328 高地争夺战，立过功受过奖，1957 年复员回乡，曾任大队民兵营长。"
  },
  {
    "k": [
      "烈士",
      "烈士陵园",
      "英烈",
      "英名录",
      "纪念设施",
      "解放新安镇",
      "革命老区",
      "1208",
      "纪念碑"
    ],
    "a": "灌南为革命老区，登记革命烈士 1208 名；县烈士陵园位于新安镇人民东路，为省级国防教育与爱国主义教育基地，建有纪念塔、解放新安镇烈士冢、吴书与汤曙红纪念亭、革命纪念馆及墓区；完整名录以中华英烈网官方登记为准。",
    "link": {
      "label": "中华英烈网 · 烈士英名录",
      "href": "https://yinglie.chinamartyrs.gov.cn/LieShiYingMingLu/"
    }
  },
  {
    "k": [
      "灯节",
      "灯会",
      "元宵",
      "花灯",
      "民俗",
      "锣鼓"
    ],
    "a": "新安镇元宵灯节相传由明万历年间建镇庆灯演化而来，分验灯、试灯、玩灯三晚，八佛庵放炮为号，八牌灯火环城；花灯有龙凤灯、走马灯、人物灯、五谷丰收灯等，1999—2005 年连年举办灯展。"
  },
  {
    "k": [
      "传说",
      "斩蛟",
      "硕项湖",
      "王彦章",
      "铁篙",
      "神话"
    ],
    "a": "灌河两岸流传二郎神居灌江口、斩蛟治水的故事；另有硕项城陷成湖、盐河王彦章铁篙撑船等地方传说。传说属民间文学，非正史记载。"
  },
  {
    "k": [
      "产业",
      "农业",
      "蔬菜",
      "蘑菇",
      "西瓜",
      "大棚",
      "庄稼",
      "种植",
      "建材",
      "种什么"
    ],
    "a": "村民多从事粮食种植与外出务工，1996 年起发展大棚蔬菜、蘑菇、西瓜等，原大圈乡有机西瓜基地曾完成市级品牌认证；并开展中低产田改造、建设吨粮田。"
  },
  {
    "k": [
      "物产",
      "特产",
      "吃什么",
      "农产品",
      "葡萄",
      "稻米",
      "菌菇",
      "河鲜",
      "风味",
      "水果"
    ],
    "a": "本地物产以食用菌菇、优质稻米、大棚蔬果、时令葡萄、河鲜水产为主；地方风味可参考灌南白皂羊肉汤、张店锣鼓西瓜等。本站仅作风物介绍，不代购、不代销、不提供网购入口。"
  },
  {
    "k": [
      "天气",
      "气温",
      "温度",
      "预报下雨",
      "湿度",
      "刮风",
      "气象"
    ],
    "a": "首页天气由 Open-Meteo 公开气象接口提供（五龙口片区参照坐标），含当前温度、湿度、风速、7 日趋势与逐时降水，预报仅供参考。"
  },
  {
    "k": [
      "购票",
      "门票",
      "多少钱",
      "票价",
      "买票",
      "优惠票",
      "入园"
    ],
    "a": "线上可经美团、携程等第三方平台及其合作供应商购票，也可到景区检票口窗口现场购票；票价、余票与退改规则以平台实时显示和景区现场公示为准，本站不收款、不出票、不代预约。"
  },
  {
    "k": [
      "办事",
      "社保",
      "医保",
      "户籍",
      "民政",
      "办事大厅",
      "证明",
      "事项",
      "怎么办",
      "登记"
    ],
    "a": "村级事项咨询与办理指引见便民办事页；申请需在江苏政务服务网实名登录后办理，本站仅作官方渠道导航，不代收材料、不代接线。",
    "link": {
      "label": "进入便民办事",
      "href": "services.html"
    }
  },
  {
    "k": [
      "便民中心",
      "服务中心",
      "电话",
      "地址",
      "工作时间",
      "几点上班",
      "几点下班",
      "政务大厅"
    ],
    "a": "新安镇便民服务中心位于灌南县人民东路 165 号，服务电话 0518-83986089；工作日夏令 8:30-11:30 / 14:00-17:00，冬令 8:30-11:30 / 13:30-17:00。该电话为便民服务中心，非村委会电话。"
  },
  {
    "k": [
      "营商",
      "投资",
      "创业",
      "企业开办",
      "公司",
      "经营",
      "投资环境",
      "园区",
      "维权"
    ],
    "a": "产业方向、园区载体、企业开办流程与维权入口见办事页营商环境板块；本站不代办工商登记，企业登记状态以国家企业信用信息公示系统为准。",
    "link": {
      "label": "查看营商环境",
      "href": "services.html#business"
    }
  },
  {
    "k": [
      "监督",
      "举报",
      "投诉",
      "12345",
      "反映",
      "诉求",
      "信访",
      "热线"
    ],
    "a": "监督举报、政务热线与诉求反馈入口见便民办事页；涉及市场监管、消费维权、劳动保障等可拨打对应官方热线，本站不代为投诉或受理举报。",
    "link": {
      "label": "监督举报入口",
      "href": "services.html#checklist"
    }
  },
  {
    "k": [
      "导航",
      "怎么去",
      "怎么走",
      "坐标",
      "导航路线",
      "开车",
      "公交",
      "地址在哪"
    ],
    "a": "地图搜索“二郎神文化遗迹公园 / 五龙口”即可定位村域片区，区位坐标约 119.325393,34.125678；具体交通班次与线路以导航软件和官方客运信息为准。"
  },
  {
    "k": [
      "开放时间",
      "几点开门",
      "几点关门",
      "营业时间"
    ],
    "a": "公园开放时间、闭园安排与优惠政策以景区现场公示及官方公告为准；本站不代预约、不出票，出行前建议先通过官方渠道核实。"
  },
  {
    "k": [
      "新闻",
      "最新消息",
      "公示公告",
      "最新政策",
      "政府要闻",
      "动态"
    ],
    "a": "首页聚合灌南要闻、公示公告等官方信息导航，标题、日期与内容均以灌南县人民政府官网发布为准，点击后跳转原文，本站不转载全文、不修改原文。"
  },
  {
    "k": [
      "隐私",
      "个人信息",
      "数据",
      "收集信息",
      "账号",
      "登录",
      "隐私"
    ],
    "a": "本站为纯静态公益展示站点，不设后端数据库、不提供账号注册与登录，不主动采集个人信息；相关说明见隐私说明页。"
  },
  {
    "k": [
      "照片",
      "图片",
      "风光",
      "风貌",
      "地图",
      "位置图"
    ],
    "a": "可到村情详情页浏览五龙口湿地、河网、城区河景等片区风貌照片；区位地图可查看自绘区位示意图。",
    "link": {
      "label": "查看片区风貌",
      "href": "village.html#gallery"
    }
  },
  {
    "k": [
      "江苏",
      "江苏旅游",
      "江苏景点",
      "江苏省旅游",
      "江苏有什么玩",
      "江南水乡",
      "苏州",
      "南京",
      "扬州",
      "无锡",
      "常州",
      "徐州",
      "南通",
      "盐城",
      "淮安",
      "镇江",
      "泰州",
      "宿迁"
    ],
    "a": "江苏省以“水韵江苏”为文旅品牌，旅游资源覆盖南京、苏州、扬州、无锡、常州、徐州、南通、盐城、淮安、镇江、泰州、宿迁等市，涵盖历史文化名城、古典园林、湖光山色与滨海江海景观。全省景区名录、门票、开放时间与优惠预约以江苏省文化和旅游厅及各景区官方为准。",
    "link": {
      "label": "江苏省文化和旅游厅",
      "href": "https://wlt.jiangsu.gov.cn/"
    }
  },
  {
    "k": [
      "连云港",
      "连云港旅游",
      "连云港景点",
      "连云港有什么玩",
      "港城旅游",
      "连云港景区",
      "连云港玩什么",
      "连云港哪里好玩",
      "港城哪里玩"
    ],
    "a": "连云港是山海相拥的港城城市，国有售票 A 级旅游景区主要包括：花果山、连岛、海上云台山、渔湾、孔望山、桃花涧、二郎神文化遗迹公园、汤沟酒生态文化旅游区、秦山岛、大伊山、伊园、潮河湾、灌云梅园、孔雀沟、宿城船山飞瀑、云水湾等。完整名录、等级、门票与开放时间以连云港市文化广电和旅游局及各景区官方公告为准。",
    "link": {
      "label": "连云港市文化广电和旅游局",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "花果山",
      "水帘洞",
      "玉女峰",
      "大圣",
      "西游记",
      "七十二洞"
    ],
    "a": "花果山是连云港代表性景区，《西游记》文化名山，山中可见水帘洞、七十二洞等景点，登临可俯瞰港城；为国家 A 级景区，门票、开放时间与索道等以景区及市文旅部门官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "连岛",
      "大沙湾",
      "苏马湾",
      "海岛",
      "沙滩",
      "海上日出"
    ],
    "a": "连岛是连云港沿海海岛景区，有大沙湾、苏马湾两处沙滩，可观海景、日出与滨海风光；门票、景交车与开放时间以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "渔湾",
      "瀑布",
      "涧沟",
      "山涧流泉"
    ],
    "a": "渔湾景区为连云港北部山水生态景区，以山涧、流泉与瀑布景观见长；开放信息以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "海上云台山",
      "云台山",
      "登高观景",
      "港湾俯瞰"
    ],
    "a": "海上云台山景区可登高俯瞰连云港港城与山海港湾风光，是登高观景的去处；开放信息以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "孔望山",
      "摩崖石刻",
      "问礼"
    ],
    "a": "孔望山景区位于连云港海州区，以历史文化与石刻景观见长；开放信息以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "桃花涧",
      "桃花",
      "山涧"
    ],
    "a": "桃花涧景区位于海州区锦屏山一带，以春季山涧桃花与山水景观见长；开放信息以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "大伊山",
      "灌云山景"
    ],
    "a": "大伊山景区位于灌云县，为地方山水与人文相结合的景区；开放信息以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "汤沟酒",
      "酒文化",
      "酒厂参观",
      "酿酒"
    ],
    "a": "汤沟酒生态文化旅游区位于灌南一带，展示地方白酒酿造文化与工业旅游；参观与开放安排以景区官方为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "秦山岛",
      "离岛",
      "出海岛屿"
    ],
    "a": "秦山岛为连云港近海岛屿景区，出海交通与班次受天气和通航安排影响，出行前需以景区与官方公告为准。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "灌云梅园",
      "梅园",
      "孔雀沟",
      "潮河湾",
      "船山飞瀑",
      "云水湾",
      "伊园",
      "宿城",
      "船山"
    ],
    "a": "其余连云港景区还包括灌云梅园、孔雀沟、潮河湾、宿城船山飞瀑、云水湾、伊园等，分布于灌云、海州、宿城等地；各景区开放时间、门票与交通以官方公告为准，可在连云港市文旅门户查询完整名录。",
    "link": {
      "label": "连云港文旅门户",
      "href": "http://wglj.lyg.gov.cn/"
    }
  },
  {
    "k": [
      "资料",
      "出处",
      "来源",
      "县志",
      "依据",
      "可信",
      "参考"
    ],
    "a": "本页内容据《灌南县志（1984—2005）》及公开政务资料、正史省志整理；未注明出处的细节不作为史实定论，具体以新安镇政府及地方志主管部门公布为准。"
  }
];
  var DEFAULT = {
    welcome: "你好，我是闸北村情小助手，可回答位置、沿革、水系、地标、公园、民俗、产业、办事与购票等本站已记载的问题。",
    fallback: "这个问题我暂时只了解本站已记载的内容。你可以试试问：位置与人口、建制沿革、武障河与五龙口、二郎神公园、民俗传说、产业民生、便民办事、购票游玩、本地物产、英烈纪念。",
    fallbackLink: {"label":"查看村情详情","href":"village.html"},
    chips: ["村情概况","建制沿革","水系地标","公园景点","民俗传说","产业民生","便民办事","购票游玩","本地物产","英烈纪念","江苏旅游","连云港旅游"],
    chipMap: {
  "村情概况": "村在哪里 有多少户多少人",
  "建制沿革": "这个村历史上怎么合并的",
  "水系地标": "武障河和五龙口是怎么回事",
  "公园景点": "二郎神公园里有哪些景点",
  "民俗传说": "新安镇有什么民俗和传说",
  "产业民生": "村民主要种什么",
  "便民办事": "办事要去哪里 便民中心在哪",
  "购票游玩": "公园怎么买票 开放时间",
  "本地物产": "村里有什么农产品和特产",
  "英烈纪念": "烈士陵园和革命烈士在哪里",
  "江苏旅游": "江苏省内有哪些旅游景点",
  "连云港旅游": "连云港有哪些景区可以游玩"
},
    weak: ["在哪","哪里","什么","好玩","玩什么","有什么","哪里好玩","在哪里","怎么去","怎么走","去哪","地址","景点","景区"]
  };

  var KB = DEFAULT_KB.slice();
  var FALLBACK = DEFAULT.fallback;
  var FALLBACK_LINK = DEFAULT.fallbackLink;
  var CHIPS = DEFAULT.chips.slice();
  var chipMap = DEFAULT.chipMap;
  var AI_WELCOME = DEFAULT.welcome;
  var WEAK = DEFAULT.weak.slice();

  function applyCfg(cfg) {
    if (!cfg) return;
    if (Array.isArray(cfg.kb) && cfg.kb.length) KB = cfg.kb;
    if (typeof cfg.welcome === 'string' && cfg.welcome) AI_WELCOME = cfg.welcome;
    if (typeof cfg.fallback === 'string' && cfg.fallback) FALLBACK = cfg.fallback;
    if (cfg.fallbackLink) FALLBACK_LINK = cfg.fallbackLink;
    if (Array.isArray(cfg.chips) && cfg.chips.length) CHIPS = cfg.chips;
    if (cfg.chipMap && typeof cfg.chipMap === 'object') chipMap = cfg.chipMap;
    if (Array.isArray(cfg.weak) && cfg.weak.length) WEAK = cfg.weak;
  }

  function loadKb(cb) {
    fetch('assets/kb.json?ts=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (cfg) { applyCfg(cfg); })
      .catch(function (e) { console.warn('kb.json 加载失败，使用内置兜底', e); })
      .finally(cb);
  }

  function init(){
    var aiPanel=document.getElementById('aiPanel'), aiMsgs=document.getElementById('aiMsgs'), aiInput=document.getElementById('aiInput');
    var aiFab=document.getElementById('aiFab');
    if(!aiPanel || !aiMsgs || !aiInput || !aiFab) return;

    function esc(t){ return String(t).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
    function aiAdd(text,who,link){
      var el=document.createElement('div'); el.className='ai-msg '+who;
      el.innerHTML=esc(text).replace(/\n/g,'<br>');
      if(link){ var a=document.createElement('a'); a.className='ai-link'; a.href=link.href; a.target='_blank'; a.rel='noopener'; a.textContent=link.label; el.appendChild(document.createElement('br')); el.appendChild(a); }
      aiMsgs.appendChild(el); aiMsgs.scrollTop=aiMsgs.scrollHeight;
      return el;
    }
    function aiReply(q){
      var s=q.trim(); if(!s) return null;
      var best=null, bestScore=0, bestStrong=0;
      for(var i=0;i<KB.length;i++){
        var item=KB[i], score=0, strong=0;
        for(var j=0;j<item.k.length;j++){
          var w=item.k[j];
          if(!w || s.indexOf(w)<0) continue;
          if(WEAK.indexOf(w)>=0){ score+=1; } else { score+=3; strong++; }
        }
        if(score>bestScore || (score===bestScore && strong>bestStrong)){ bestScore=score; bestStrong=strong; best=item; }
      }
      return best && bestStrong>0 ? best : null;
    }
    function aiAsk(q){
      q=(q||'').trim(); if(!q) return;
      aiAdd(q,'user');
      var think=aiAdd("正在思考…",'bot thinking');
      setTimeout(function(){
        think.remove();
        var hit=aiReply(q);
        if(hit){ aiAdd(hit.a,'bot',hit.link||null); }
        else { aiAdd(FALLBACK,'bot',FALLBACK_LINK); }
      },180);
    }
    aiFab.onclick=function(){ aiPanel.classList.toggle('open'); };
    var qa=document.getElementById('quickAsk'); if(qa) qa.onclick=function(){ aiFab.click(); };
    var qa2=document.getElementById('quickAsk2'); if(qa2) qa2.onclick=function(){ aiFab.click(); };
    var aiClose=document.getElementById('aiClose'); if(aiClose) aiClose.onclick=function(){ aiPanel.classList.remove('open'); };
    var aiClear=document.getElementById('aiClear');
    if(aiClear) aiClear.onclick=function(){ aiMsgs.innerHTML=''; aiAdd(AI_WELCOME,'bot'); };
    var aiSend=document.getElementById('aiSend'); if(aiSend) aiSend.onclick=function(){ aiAsk(aiInput.value); aiInput.value=''; };
    aiInput.addEventListener('keydown',function(e){ if(e.key==='Enter'){ aiAsk(aiInput.value); aiInput.value=''; } });
    var chipsBox=document.getElementById('aiChips');
    if(chipsBox){
      CHIPS.forEach(function(c){ var b=document.createElement('button'); b.textContent=c; b.onclick=function(){ aiAsk(chipMap[c]); }; chipsBox.appendChild(b); });
    }
    aiAdd(AI_WELCOME,'bot');
  }

  function boot(){ loadKb(init); }
  if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
