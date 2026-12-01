export interface FieldNote {
  id: string
  marker: string
  kicker: string
  title: string
  body: string
}

export interface PaintingHotspot extends FieldNote {
  x: number
  y: number
}

export const paintingHotspots: readonly PaintingHotspot[] = [
  {
    id: 'pond-grid',
    marker: '一',
    kicker: '塘基与水网',
    title: '岛由水养，也由水围',
    body: '大汕岛没有山，只有一格一格的鱼塘、基围与村落。塘是水，基是土；从高处看，塘基像写在江面上的字，一横一竖都靠水养着。',
    x: 20,
    y: 56,
  },
  {
    id: 'typhoon',
    marker: '二',
    kicker: '台风过境',
    title: '风雨一起来时，经验也会失效',
    body: '台风从南海上来，气压先落，塘水先闷。风压掀棚，暴雨灌塘，增氧机停摆与塘水漫基常常同时发生；厄尔尼诺放大的，正是这种极端性。',
    x: 38,
    y: 38,
  },
  {
    id: 'fish-kill',
    marker: '三',
    kicker: '缺氧翻塘',
    title: '水面上的白点，是一年的损失',
    body: '水浸退得比潮水慢。塘与塘连成一片之后，缺氧的塘会翻底，鱼成片浮上水面。一塘鱼往往就是一户人家一整年的收成，灾后还要清塘、换水、补苗。',
    x: 55,
    y: 63,
  },
  {
    id: 'city-edge',
    marker: '四',
    kicker: '城岸逼近',
    title: '留住会缓冲的生产方式',
    body: '城市天际线一点点靠近，塘基退到远处。保护桑基鱼塘不是保存一个旧样子，而是留下一种会缓冲、能恢复的生产方式。',
    x: 86,
    y: 50,
  },
]
