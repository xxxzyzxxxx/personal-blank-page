export const CITIES=[
  {name:'北京',english:'Beijing',latitude:39.9042,longitude:116.4074,timeZone:'Asia/Shanghai',landmark:'天坛',art:'temple',landmarkEnglish:'Temple of Heaven'},
  {name:'上海',english:'Shanghai',latitude:31.2304,longitude:121.4737,timeZone:'Asia/Shanghai',landmark:'东方明珠',art:'pearl',landmarkEnglish:'Oriental Pearl Tower'},
  {name:'东京',english:'Tokyo',latitude:35.6762,longitude:139.6503,timeZone:'Asia/Tokyo',landmark:'东京塔',art:'tokyo',landmarkEnglish:'Tokyo Tower'},
  {name:'新加坡',english:'Singapore',latitude:1.3521,longitude:103.8198,timeZone:'Asia/Singapore',landmark:'滨海湾金沙',art:'marina',landmarkEnglish:'Marina Bay Sands'},
  {name:'悉尼',english:'Sydney',latitude:-33.8688,longitude:151.2093,timeZone:'Australia/Sydney',landmark:'悉尼歌剧院',art:'opera',landmarkEnglish:'Sydney Opera House'},
  {name:'莫斯科',english:'Moscow',latitude:55.7558,longitude:37.6173,timeZone:'Europe/Moscow',landmark:'圣瓦西里大教堂',art:'basil',landmarkEnglish:'St. Basil\'s Cathedral'},
  {name:'伦敦',english:'London',latitude:51.5074,longitude:-0.1278,timeZone:'Europe/London',landmark:'伊丽莎白塔',art:'bigben',landmarkEnglish:'Elizabeth Tower'},
  {name:'巴黎',english:'Paris',latitude:48.8566,longitude:2.3522,timeZone:'Europe/Paris',landmark:'埃菲尔铁塔',art:'eiffel',landmarkEnglish:'Eiffel Tower'},
  {name:'开罗',english:'Cairo',latitude:30.0444,longitude:31.2357,timeZone:'Africa/Cairo',landmark:'吉萨金字塔',art:'pyramids',landmarkEnglish:'Giza Pyramids'},
  {name:'迪拜',english:'Dubai',latitude:25.2048,longitude:55.2708,timeZone:'Asia/Dubai',landmark:'哈利法塔',art:'burj',landmarkEnglish:'Burj Khalifa'},
  {name:'孟买',english:'Mumbai',latitude:19.076,longitude:72.8777,timeZone:'Asia/Kolkata',landmark:'印度门',art:'gateway',landmarkEnglish:'Gateway of India'},
  {name:'纽约',english:'New York',latitude:40.7128,longitude:-74.006,timeZone:'America/New_York',landmark:'自由女神像',art:'liberty',landmarkEnglish:'Statue of Liberty'},
  {name:'洛杉矶',english:'Los Angeles',latitude:34.0522,longitude:-118.243,timeZone:'America/Los_Angeles',landmark:'格里菲斯天文台',art:'griffith',landmarkEnglish:'Griffith Observatory'},
  {name:'墨西哥城',english:'Mexico City',latitude:19.4326,longitude:-99.1332,timeZone:'America/Mexico_City',landmark:'艺术宫',art:'palace',landmarkEnglish:'Palacio de Bellas Artes'},
  {name:'圣保罗',english:'São Paulo',latitude:-23.5505,longitude:-46.6333,timeZone:'America/Sao_Paulo',landmark:'圣保罗艺术博物馆',art:'masp',landmarkEnglish:'MASP'},
  {name:'开普敦',english:'Cape Town',latitude:-33.9249,longitude:18.4241,timeZone:'Africa/Johannesburg',landmark:'桌山',art:'table',landmarkEnglish:'Table Mountain'},
  {name:'拉各斯',english:'Lagos',latitude:6.5244,longitude:3.3792,timeZone:'Africa/Lagos',landmark:'国家剧院',art:'lagos',landmarkEnglish:'National Arts Theatre'},
  {name:'檀香山',english:'Honolulu',latitude:21.3069,longitude:-157.8583,timeZone:'Pacific/Honolulu',landmark:'钻石山',art:'diamond',landmarkEnglish:'Diamond Head'},
  {name:'帕皮提',english:'Papeete',latitude:-17.535,longitude:-149.5696,timeZone:'Pacific/Tahiti',landmark:'帕皮提主教座堂',art:'papeete',landmarkEnglish:'Papeete Cathedral'},
  {name:'奥克兰',english:'Auckland',latitude:-36.8509,longitude:174.7645,timeZone:'Pacific/Auckland',landmark:'天空塔',art:'skytower',landmarkEnglish:'Sky Tower'},
  {name:'符拉迪沃斯托克',english:'Vladivostok',latitude:43.1332,longitude:131.9113,timeZone:'Asia/Vladivostok',landmark:'俄罗斯岛大桥',art:'russky',landmarkEnglish:'Russky Bridge'},
  {name:'阿斯塔纳',english:'Astana',latitude:51.1694,longitude:71.4491,timeZone:'Asia/Almaty',landmark:'巴伊杰列克塔',art:'bayterek',landmarkEnglish:'Bayterek Tower'},
  {name:'里约热内卢',english:'Rio de Janeiro',latitude:-22.9068,longitude:-43.1729,timeZone:'America/Sao_Paulo',landmark:'救世基督像',art:'redeemer',landmarkEnglish:'Christ the Redeemer'},
  {name:'布宜诺斯艾利斯',english:'Buenos Aires',latitude:-34.6037,longitude:-58.3816,timeZone:'America/Argentina/Buenos_Aires',landmark:'方尖碑',art:'obelisco',landmarkEnglish:'Obelisco'},
  {name:'曼谷',english:'Bangkok',latitude:13.7563,longitude:100.5018,timeZone:'Asia/Bangkok',landmark:'郑王庙',art:'watarun',landmarkEnglish:'Wat Arun'},
  {name:'吉隆坡',english:'Kuala Lumpur',latitude:3.139,longitude:101.6869,timeZone:'Asia/Kuala_Lumpur',landmark:'双子塔',art:'petronas',landmarkEnglish:'Petronas Towers'},
  {name:'德里',english:'Delhi',latitude:28.6139,longitude:77.209,timeZone:'Asia/Kolkata',landmark:'红堡',art:'redfort',landmarkEnglish:'Red Fort'},
  {name:'努克',english:'Nuuk',latitude:64.1814,longitude:-51.6941,timeZone:'America/Nuuk',landmark:'努克大教堂',art:'nuuk',landmarkEnglish:'Nuuk Cathedral'},
  {name:'罗马',english:'Rome',latitude:41.9028,longitude:12.4964,timeZone:'Europe/Rome',landmark:'斗兽场',art:'colosseum',landmarkEnglish:'Colosseum'},
  {name:'伊斯坦布尔',english:'Istanbul',latitude:41.0082,longitude:28.9784,timeZone:'Europe/Istanbul',landmark:'圣索菲亚大教堂',art:'hagia',landmarkEnglish:'Hagia Sophia'},
  {name:'雷克雅未克',english:'Reykjavík',latitude:64.1466,longitude:-21.9426,timeZone:'Atlantic/Reykjavik',landmark:'哈尔格林姆教堂',art:'hallgrims',landmarkEnglish:'Hallgrímskirkja'},
];

export function searchCities(query) {
  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
  const term=normalize(query.trim());
  if(!term)return CITIES;
  return CITIES.filter(city=>normalize(`${city.name} ${city.english}`).includes(term));
}

export function cityLocalTime(city,date=new Date()) {
  return new Intl.DateTimeFormat('zh-CN',{timeZone:city.timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);
}

export function cityViewAngles(city) {
  return {yaw:-Math.PI/2-city.longitude*Math.PI/180,pitch:city.latitude*Math.PI/180};
}

// Cities ordered west → east, so "next" follows the direction the sun travels;
// the ring closes across the date line. Used by the gallery's city switcher.
export const CITY_ORDER=Object.freeze([...CITIES].sort((a,b)=>a.longitude-b.longitude));
export function neighbourCity(city,step) {
  const index=CITY_ORDER.indexOf(city);
  return index<0?city:CITY_ORDER[(index+step%CITY_ORDER.length+CITY_ORDER.length)%CITY_ORDER.length];
}
