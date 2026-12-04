export const BLESSINGS = [
  {
    id: '01',
    tag: '平安喜乐签',
    icon: '🎄',
    accent: '#ffd166',
    title: '岁岁常欢愉，年年皆胜意',
    text: '愿这个冬天的每一场雪都落在温柔处，愿你所有奔赴都有回响，平安喜乐，不止圣诞，更在往后的每一个平凡又闪亮的日常里。',
  },
  {
    id: '02',
    tag: '暴富顺遂签',
    icon: '✨',
    accent: '#ffbe0b',
    title: '财源滚滚来，好运不打烊',
    text: '圣诞老人说今年给你准备的不是袜子，是装满好运和钞票的大麻袋！愿你卡里余额蹭蹭涨，工作顺心少内耗，想买的东西都能痛快拿下！',
  },
  {
    id: '03',
    tag: '松弛快乐签',
    icon: '🧸',
    accent: '#ff9ebb',
    title: '慢慢生活，轻轻快乐',
    text: '希望新的一年你不必事事紧绷，累了就理直气壮地歇一歇。有热茶、有好觉、有聊得来的朋友，永远保有随时大笑的松弛感。',
  },
  {
    id: '04',
    tag: '万事胜意签',
    icon: '🌟',
    accent: '#72efdd',
    title: '所愿皆所得，所行化坦途',
    text: '把今年的遗憾都交给圣诞夜的烟花烧掉吧！接下来的日子里，愿你遇到的都是好消息，走过的都是上坡路，所有期待都如期而至。',
  },
  {
    id: '05',
    tag: '星河常伴签',
    icon: '❄️',
    accent: '#90e0ef',
    title: '眼中有星辰，心中有暖阳',
    text: '就算冬夜再冷，你也是我心里超温暖的存在。愿这棵流光圣诞树替我把漫天星光送给你，照亮你前行的每一步，永远自在发光。',
  },
  {
    id: '06',
    tag: '锦鲤附体签',
    icon: '🎁',
    accent: '#ff6b8b',
    title: '欧气爆棚，好事连连',
    text: '叮咚！你的年度锦鲤buff已到账：抽奖必中、抢票必成、出门不堵车、点外卖永远刚好送到，所有小确幸都排着队来找你！',
  },
  {
    id: '07',
    tag: '吃好喝好签',
    icon: '🍰',
    accent: '#ffb5a7',
    title: '胃暖心更暖，干饭永不胖',
    text: '圣诞节的仪式感，就是和喜欢的人吃顿热气腾腾的大餐。祝你新的一年奶茶喝不腻、火锅吃不胖，每一口美味都能治愈所有疲惫！',
  },
  {
    id: '08',
    tag: '元气满满签',
    icon: '🦌',
    accent: '#a8e6cf',
    title: '电量常满格，热爱不退场',
    text: '愿你每天醒来都元气满满，对世界永远保持好奇与心动。不管多大年纪，都能像拆圣诞礼物一样，对明天充满闪闪发光的期待。',
  },
  {
    id: '09',
    tag: '好梦成真签',
    icon: '🌙',
    accent: '#cdb4db',
    title: '夜夜好眠，梦里花开',
    text: '愿圣诞夜的铃声轻轻赶走所有焦虑与失眠。今晚盖好被子安心睡一觉，你心里偷偷许下的那个愿望，正在悄悄赶往实现的路上。',
  },
  {
    id: '10',
    tag: '闪闪发光签',
    icon: '💫',
    accent: '#ffe066',
    title: '做自己的主角，热烈又自由',
    text: '不必迎合谁的剧本，你本身就已经很棒了！新的一年继续按自己的节奏发光发热吧，去爱、去闯、去拥抱属于你的旷野和星光。',
  },
  {
    id: '11',
    tag: '友谊长存签',
    icon: '🥂',
    accent: '#ffd6a5',
    title: '山海虽远，幸好有你',
    text: '感谢这一年里每一次并肩、吐槽、分享和陪伴。不管未来各自去向哪片星海，回头时我们永远是彼此最铁的后盾，圣诞快乐，我的好朋友！',
  },
  {
    id: '12',
    tag: '浪漫满分签',
    icon: '🔔',
    accent: '#ff8fab',
    title: '人间烟火处，浪漫满怀中',
    text: '愿你被这个世界温柔以待，收到意料之外的小惊喜，遇见懂你奇奇怪怪、也陪你可可爱爱的人。这个圣诞，把全宇宙的甜都分你一半！',
  },
  {
    id: '13',
    tag: '逆风翻盘签',
    icon: '🚀',
    accent: '#80ed99',
    title: '披荆斩棘，满载而归',
    text: '如果今年偶有小坎坷，那一定是在给明年的大惊喜攒人品！祝你接下来一路开挂，关关难过关关过，前路漫漫亦灿灿。',
  },
  {
    id: '14',
    tag: '好运连连签',
    icon: '⛄',
    accent: '#a2d2ff',
    title: '雪落成诗，万物可爱',
    text: '悄悄把一整个冬天的幸运都藏进这张祝福签里送给你。愿你四季安康、笑口常开，2026 的圣诞和即将到来的新年，全都顺顺当当！',
  },
];

export class BlessingDeck {
  constructor() {
    this.deck = [];
    this.drawnCount = 0;
    this.reshuffle();
  }

  reshuffle() {
    this.deck = [...BLESSINGS];
    for (let i = this.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
    }
    this.drawnCount = 0;
  }

  draw() {
    if (this.deck.length === 0) {
      this.reshuffle();
    }
    const card = this.deck.pop();
    this.drawnCount++;
    return {
      card,
      index: this.drawnCount,
      total: BLESSINGS.length,
    };
  }
}
