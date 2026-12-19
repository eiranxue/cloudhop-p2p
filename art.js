import {ranks,rank} from './poker.js?v=6'
import {tile} from './mahjong.js?v=6'
import {colors as unoColors,cardInfo as unoInfo} from './uno.js?v=6'

const MJ_THEMES={
  navy:{outer:'#19477c',mid:'#2e6cb0',dot:'#103056',stick:'#1b4b82',hi:'#5f94cc'},
  jade:{outer:'#0b734d',mid:'#189c6a',dot:'#074a31',stick:'#0d7b52',hi:'#4cc293'},
  crimson:{outer:'#c5242b',mid:'#e04347',dot:'#871319',stick:'#c9262c',hi:'#f07b7c'}
}

const WAN_CHARS='一二三四五六七八九'
const HONOR_CHARS=['東','南','西','北','中','發','白']
const HONOR_COLORS=['#162d4c','#162d4c','#162d4c','#162d4c','#c62028','#09784c','#1d5594']

// 麻将筒子同心花饼矢量绘制
function drawPin(cx,cy,r,themeName){
  const t=MJ_THEMES[themeName]
  const petals=[]
  for(let k=0;k<6;k++){
    const a=k*Math.PI/3
    const px=(cx+Math.cos(a)*r*0.41).toFixed(2)
    const py=(cy+Math.sin(a)*r*0.41).toFixed(2)
    petals.push('<circle cx="'+px+'" cy="'+py+'" r="'+(r*0.14).toFixed(2)+'" fill="#fcf8ee"/>')
  }
  return '<g>'+
    '<circle cx="'+cx+'" cy="'+cy+'" r="'+r.toFixed(2)+'" fill="'+t.outer+'"/>'+
    '<circle cx="'+cx+'" cy="'+cy+'" r="'+(r*0.80).toFixed(2)+'" fill="#fcf8ee"/>'+
    '<circle cx="'+cx+'" cy="'+cy+'" r="'+(r*0.66).toFixed(2)+'" fill="'+t.mid+'"/>'+
    petals.join('')+
    '<circle cx="'+cx+'" cy="'+cy+'" r="'+(r*0.24).toFixed(2)+'" fill="'+t.dot+'"/>'+
    '<circle cx="'+(cx-r*0.05).toFixed(2)+'" cy="'+(cy-r*0.05).toFixed(2)+'" r="'+(r*0.095).toFixed(2)+'" fill="#fffef9"/>'+
    '</g>'
}

// 一筒大花饼（12瓣青花外缘 + 翠玉珠环 + 朱砂梅芯）
function drawPinOne(){
  const cx=50,cy=68
  const outerPetals=[]
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6
    const px=(cx+Math.cos(a)*31.2).toFixed(2)
    const py=(cy+Math.sin(a)*31.2).toFixed(2)
    outerPetals.push('<circle cx="'+px+'" cy="'+py+'" r="6.3" fill="#184579"/>')
  }
  const jadeDots=[]
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4+Math.PI/8
    const px=(cx+Math.cos(a)*20.5).toFixed(2)
    const py=(cy+Math.sin(a)*20.5).toFixed(2)
    jadeDots.push('<circle cx="'+px+'" cy="'+py+'" r="2.2" fill="#fcf8ee"/>')
  }
  const plum=[]
  for(let k=0;k<5;k++){
    const a=k*Math.PI*2/5-Math.PI/2
    const px=(cx+Math.cos(a)*7.5).toFixed(2)
    const py=(cy+Math.sin(a)*7.5).toFixed(2)
    plum.push('<circle cx="'+px+'" cy="'+py+'" r="4.6" fill="#fcf8ee"/>')
  }
  return '<g>'+
    outerPetals.join('')+
    '<circle cx="50" cy="68" r="32.5" fill="#184579"/>'+
    '<circle cx="50" cy="68" r="28.2" fill="#fcf8ee"/>'+
    '<circle cx="50" cy="68" r="25.2" fill="#0d7c53"/>'+
    jadeDots.join('')+
    '<circle cx="50" cy="68" r="16.2" fill="#fcf8ee"/>'+
    '<circle cx="50" cy="68" r="14.4" fill="#c72229"/>'+
    plum.join('')+
    '<circle cx="50" cy="68" r="4.4" fill="#e5a928"/>'+
    '<circle cx="49" cy="67" r="1.5" fill="#fffdf6"/>'+
    '</g>'
}

// 麻将竹节条子矢量绘制
function drawBamboo(cx,cy,len,themeName,angle=0){
  const t=MJ_THEMES[themeName]
  const w=Math.max(10.4,Math.min(13.8,len*0.31))
  const hw=w/2,hh=len/2,waist=hw*0.72
  const tr=angle?' transform="rotate('+angle+' '+cx+' '+cy+')"':''
  const d='M '+(cx-hw+1.5)+' '+(cy-hh+2)+
    ' Q '+cx+' '+(cy-hh-2.2)+' '+(cx+hw-1.5)+' '+(cy-hh+2)+
    ' C '+(cx+hw+1.2)+' '+(cy-hh*0.42)+' '+(cx+waist)+' '+(cy-hh*0.18)+' '+(cx+waist)+' '+cy+
    ' C '+(cx+waist)+' '+(cy+hh*0.18)+' '+(cx+hw+1.2)+' '+(cy+hh*0.42)+' '+(cx+hw-1.5)+' '+(cy+hh-2)+
    ' Q '+cx+' '+(cy+hh+2.2)+' '+(cx-hw+1.5)+' '+(cy+hh-2)+
    ' C '+(cx-hw-1.2)+' '+(cy+hh*0.42)+' '+(cx-waist)+' '+(cy+hh*0.18)+' '+(cx-waist)+' '+cy+
    ' C '+(cx-waist)+' '+(cy-hh*0.18)+' '+(cx-hw-1.2)+' '+(cy-hh*0.42)+' '+(cx-hw+1.5)+' '+(cy-hh+2)+' Z'
  const nY1=(cy-hh*0.46).toFixed(1),nY2=(cy+hh*0.46).toFixed(1)
  return '<g'+tr+'>'+
    '<path d="'+d+'" fill="'+t.stick+'"/>'+
    '<line x1="'+(cx-hw*0.32).toFixed(1)+'" y1="'+(cy-hh+4.5).toFixed(1)+'" x2="'+(cx-hw*0.32).toFixed(1)+'" y2="'+(cy+hh-4.5).toFixed(1)+'" stroke="'+t.hi+'" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>'+
    '<path d="M '+(cx-waist-1.4).toFixed(1)+' '+cy+' Q '+cx+' '+(cy+2.1).toFixed(1)+' '+(cx+waist+1.4).toFixed(1)+' '+cy+'" fill="none" stroke="#fcf8ee" stroke-width="2.3" stroke-linecap="round"/>'+
    '<path d="M '+(cx-hw*0.72).toFixed(1)+' '+nY1+' Q '+cx+' '+(Number(nY1)+1.6).toFixed(1)+' '+(cx+hw*0.72).toFixed(1)+' '+nY1+'" fill="none" stroke="#fcf8ee" stroke-width="1.5" stroke-linecap="round" opacity=".88"/>'+
    '<path d="M '+(cx-hw*0.72).toFixed(1)+' '+nY2+' Q '+cx+' '+(Number(nY2)-1.6).toFixed(1)+' '+(cx+hw*0.72).toFixed(1)+' '+nY2+'" fill="none" stroke="#fcf8ee" stroke-width="1.5" stroke-linecap="round" opacity=".88"/>'+
    '</g>'
}

// 一条（幺鸡 · 国风工笔翠雀）
function drawBird(){
  return '<g transform="translate(3 0)">'+
    // 脚下竹枝与朱红细爪
    '<path d="M 24 114 Q 50 110 76 115" fill="none" stroke="#1b7d53" stroke-width="3.2" stroke-linecap="round"/>'+
    '<path d="M 45 92 L 43 112 M 43 112 L 36 116 M 43 112 L 48 117 M 55 91 L 56 112 M 56 112 L 50 116 M 56 112 L 63 116" fill="none" stroke="#c8282b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'+
    // 孔雀尾羽（蓝、红、翠三层尾羽）
    '<path d="M 59 76 C 72 82 84 95 81 112 C 74 106 66 96 58 84 Z" fill="#1b4d85"/>'+
    '<path d="M 57 79 C 68 89 75 103 70 119 C 63 111 58 100 54 87 Z" fill="#c9262c"/>'+
    '<path d="M 55 81 C 62 93 64 107 57 121 C 52 112 50 100 51 87 Z" fill="#0d7c53"/>'+
    '<circle cx="77" cy="105" r="2.5" fill="#f3bf3c"/>'+
    '<circle cx="67" cy="112" r="2.4" fill="#f3bf3c"/>'+
    '<circle cx="56" cy="114" r="2.2" fill="#f3bf3c"/>'+
    // 翠雀头冠与羽冠
    '<path d="M 41 25 C 38 16 44 14 47 21 C 49 14 56 16 54 24 C 58 19 63 23 58 29 Z" fill="#cc242b"/>'+
    // 金喙
    '<path d="M 35 34 L 20 38 L 35 42 Z" fill="#e59d1c" stroke="#9e6308" stroke-width="1" stroke-linejoin="round"/>'+
    // 头颈与圆润身体
    '<path d="M 34 38 C 33 26 48 21 56 29 C 62 36 58 46 65 55 C 74 66 71 84 58 92 C 44 98 31 88 31 73 C 31 59 38 51 34 38 Z" fill="#0e8156"/>'+
    // 颈胸暖玉高光
    '<path d="M 37 46 C 34 59 34 77 45 87 C 39 76 41 61 46 50 Z" fill="#6bd4a5" opacity=".75"/>'+
    // 叠层翠翼与朱红点翠
    '<path d="M 44 54 C 57 50 69 60 66 77 C 59 84 46 81 42 71 C 40 64 41 57 44 54 Z" fill="#095b3c"/>'+
    '<path d="M 47 59 C 56 57 63 64 60 74" fill="none" stroke="#7fe0b6" stroke-width="2.1" stroke-linecap="round"/>'+
    '<path d="M 46 66 C 53 65 59 70 57 77" fill="none" stroke="#f0c048" stroke-width="1.8" stroke-linecap="round"/>'+
    '<path d="M 38 44 Q 47 47 54 43" fill="none" stroke="#cc242b" stroke-width="2.6" stroke-linecap="round"/>'+
    // 灵动眼眸
    '<circle cx="42" cy="34" r="4.2" fill="#fffdf6"/>'+
    '<circle cx="41.2" cy="34" r="2.2" fill="#16283d"/>'+
    '<circle cx="40.5" cy="33.1" r=".8" fill="#ffffff"/>'+
    '</g>'
}

// 白板青花双线回纹框
function drawWhiteDragon(){
  return '<g fill="none">'+
    '<rect x="14" y="14" width="72" height="108" rx="9" stroke="#1d5492" stroke-width="4.6"/>'+
    '<rect x="22" y="22" width="56" height="92" rx="4.5" stroke="#4f86c2" stroke-width="2"/>'+
    // 四角经典回纹方折
    '<path d="M 22 35 H 33 V 22 M 78 35 H 67 V 22 M 22 101 H 33 V 114 M 78 101 H 67 V 114" stroke="#1d5492" stroke-width="2.4" stroke-linecap="square" stroke-linejoin="miter"/>'+
    '<rect x="25.5" y="25.5" width="4" height="4" fill="#4f86c2"/>'+
    '<rect x="70.5" y="25.5" width="4" height="4" fill="#4f86c2"/>'+
    '<rect x="25.5" y="106.5" width="4" height="4" fill="#4f86c2"/>'+
    '<rect x="70.5" y="106.5" width="4" height="4" fill="#4f86c2"/>'+
    // 四边中点菱饰
    '<polygon points="50,10 53.8,14 50,18 46.2,14" fill="#1d5492"/>'+
    '<polygon points="50,118 53.8,122 50,126 46.2,122" fill="#1d5492"/>'+
    '<polygon points="10,68 14,71.8 18,68 14,64.2" fill="#1d5492"/>'+
    '<polygon points="82,68 86,71.8 90,68 86,64.2" fill="#1d5492"/>'+
    '</g>'
}

function mahjongInnerSvg(n){
  // 万子 (0-8)
  if(n<9){
    const num=WAN_CHARS[n]
    const numMarkup=n===0
      ?'<path d="M 21 43 Q 50 38.5 79 42.5 Q 81 45 77 48.5 Q 50 45.5 23 48.5 Q 19 46 21 43 Z" fill="#19283c"/>'
      :'<text x="50" y="56" text-anchor="middle" font-size="45" font-weight="900" fill="#19283c" stroke="#19283c" stroke-width="1.1" paint-order="stroke fill" font-family="KaiTi,STKaiti,Kaiti SC,Noto Serif SC,SimSun,serif">'+num+'</text>'
    return numMarkup+
      '<text x="50" y="114" text-anchor="middle" font-size="50" font-weight="900" fill="#c62228" stroke="#c62228" stroke-width="1" paint-order="stroke fill" font-family="KaiTi,STKaiti,Kaiti SC,Noto Serif SC,SimSun,serif">萬</text>'
  }
  // 筒子 (9-17)
  if(n<18){
    const v=n-8
    if(v===1)return drawPinOne()
    if(v===2)return drawPin(50,39,19.2,'jade')+drawPin(50,97,19.2,'jade')
    if(v===3)return drawPin(28,30,15.2,'navy')+drawPin(50,68,15.2,'crimson')+drawPin(72,106,15.2,'jade')
    if(v===4)return drawPin(30,38,16.2,'navy')+drawPin(70,38,16.2,'jade')+drawPin(30,98,16.2,'jade')+drawPin(70,98,16.2,'navy')
    if(v===5)return drawPin(28,32,14,'navy')+drawPin(72,32,14,'jade')+drawPin(50,68,14,'crimson')+drawPin(28,104,14,'jade')+drawPin(72,104,14,'navy')
    if(v===6)return drawPin(31,29,13.6,'jade')+drawPin(69,29,13.6,'jade')+
      drawPin(31,76,13.6,'crimson')+drawPin(69,76,13.6,'crimson')+
      drawPin(31,109,13.6,'crimson')+drawPin(69,109,13.6,'crimson')
    if(v===7)return drawPin(25,24,12,'jade')+drawPin(50,36,12,'jade')+drawPin(75,48,12,'jade')+
      drawPin(31,80,12.2,'crimson')+drawPin(69,80,12.2,'crimson')+
      drawPin(31,109,12.2,'crimson')+drawPin(69,109,12.2,'crimson')
    if(v===8){
      const ys=[24,53.3,82.7,112]
      return ys.map(y=>drawPin(31,y,11.6,'navy')+drawPin(69,y,11.6,'navy')).join('')
    }
    const xs=[24,50,76],rows=[[28,'navy'],[68,'crimson'],[108,'jade']]
    return rows.map(([y,c])=>xs.map(x=>drawPin(x,y,11.4,c)).join('')).join('')
  }
  // 条子 (18-26)
  if(n<27){
    const v=n-17
    if(v===1)return drawBird()
    if(v===2)return drawBamboo(50,41,44,'jade')+drawBamboo(50,95,44,'jade')
    if(v===3)return drawBamboo(50,40,42,'jade')+drawBamboo(33,95,42,'jade')+drawBamboo(67,95,42,'jade')
    if(v===4)return drawBamboo(33,41,42,'jade')+drawBamboo(67,41,42,'jade')+drawBamboo(33,95,42,'jade')+drawBamboo(67,95,42,'jade')
    if(v===5)return drawBamboo(27,40,39,'jade')+drawBamboo(73,40,39,'jade')+
      drawBamboo(50,68,39,'crimson')+
      drawBamboo(27,96,39,'jade')+drawBamboo(73,96,39,'jade')
    if(v===6){
      const xs=[26,50,74]
      return xs.map(x=>drawBamboo(x,41,42,'jade')+drawBamboo(x,95,42,'jade')).join('')
    }
    if(v===7){
      const xs=[26,50,74]
      return drawBamboo(50,29,31,'crimson')+
        xs.map(x=>drawBamboo(x,68,31,'jade')+drawBamboo(x,107,31,'jade')).join('')
    }
    if(v===8){
      return drawBamboo(21,38,37,'jade')+drawBamboo(79,38,37,'jade')+
        drawBamboo(42,41,32,'jade',23)+drawBamboo(58,41,32,'jade',-23)+
        drawBamboo(21,98,37,'jade')+drawBamboo(79,98,37,'jade')+
        drawBamboo(42,95,32,'jade',-23)+drawBamboo(58,95,32,'jade',23)
    }
    const cols=[[26,'navy'],[50,'crimson'],[74,'jade']],ys=[28,68,108]
    return ys.map(y=>cols.map(([x,c])=>drawBamboo(x,y,31,c)).join('')).join('')
  }
  // 字牌 (27-33)
  const idx=n-27
  if(idx===6)return drawWhiteDragon()
  const ch=HONOR_CHARS[idx],col=HONOR_COLORS[idx]
  const fs=idx===4?68:64
  return '<text x="51.2" y="92.8" text-anchor="middle" font-size="'+fs+'" font-weight="900" fill="#d8cfbe" font-family="KaiTi,STKaiti,Kaiti SC,Noto Serif SC,SimSun,serif">'+ch+'</text>'+
    '<text x="50" y="91" text-anchor="middle" font-size="'+fs+'" font-weight="900" fill="'+col+'" stroke="'+col+'" stroke-width="1.2" paint-order="stroke fill" font-family="KaiTi,STKaiti,Kaiti SC,Noto Serif SC,SimSun,serif">'+ch+'</text>'
}

// ===== 扑克矢量牌面 (viewBox 0 0 100 140) =====
// 标准 4 花色路径（居中在 0,0，大致尺寸 24×24）
const SUIT_PATHS=[
  // 0 ♠ 黑桃
  'M 0 -11.5 C 3 -6 10.5 -2.2 10.5 3.4 C 10.5 7.4 7.2 9.4 4.2 8.7 C 2.4 8.3 1.4 7.2 0.9 6.3 L 3.8 11.5 L -3.8 11.5 L -0.9 6.3 C -1.4 7.2 -2.4 8.3 -4.2 8.7 C -7.2 9.4 -10.5 7.4 -10.5 3.4 C -10.5 -2.2 -3 -6 0 -11.5 Z',
  // 1 ♥ 红心
  'M 0 11 C -3 7.5 -10.5 2.4 -10.5 -3.6 C -10.5 -7.8 -7.3 -10.5 -4 -10.5 C -1.7 -10.5 -0.3 -9.1 0 -7.6 C 0.3 -9.1 1.7 -10.5 4 -10.5 C 7.3 -10.5 10.5 -7.8 10.5 -3.6 C 10.5 2.4 3 7.5 0 11 Z',
  // 2 ♣ 梅花
  'M 0 -11.2 C 3.2 -11.2 5.4 -8.9 5.4 -6 C 5.4 -4.6 4.7 -3.4 3.8 -2.6 C 4.5 -3.1 5.4 -3.4 6.5 -3.4 C 9.4 -3.4 11.4 -1.2 11.4 1.6 C 11.4 4.6 9.1 6.8 6.2 6.8 C 4.1 6.8 2.4 5.7 1.3 4.3 L 3.9 11.2 L -3.9 11.2 L -1.3 4.3 C -2.4 5.7 -4.1 6.8 -6.2 6.8 C -9.1 6.8 -11.4 4.6 -11.4 1.6 C -11.4 -1.2 -9.4 -3.4 -6.5 -3.4 C -5.4 -3.4 -4.5 -3.1 -3.8 -2.6 C -4.7 -3.4 -5.4 -4.6 -5.4 -6 C -5.4 -8.9 -3.2 -11.2 0 -11.2 Z',
  // 3 ♦ 方块（典雅微弧菱形）
  'M 0 -12 Q 3.6 -4.4 9.8 0 Q 3.6 4.4 0 12 Q -3.6 4.4 -9.8 0 Q -3.6 -4.4 0 -12 Z'
]

function suitIcon(suit,x,y,scale,fill,extra=''){
  return '<path d="'+SUIT_PATHS[suit]+'" fill="'+fill+'" transform="translate('+x+' '+y+') scale('+scale+')"'+extra+'/>'
}

// 大小王精绘丑角徽章
function drawJokerArt(big){
  const main=big?'#c6202a':'#1b3d6f'
  const accent=big?'#df9e26':'#7b9ec7'
  const soft=big?'#fdf2dc':'#edf4fc'
  const labelTop=big?'大':'小'
  const corner='<g font-family="HarmonyOS Sans SC,PingFang SC,Microsoft YaHei,sans-serif" font-weight="900" fill="'+main+'" text-anchor="middle">'+
    '<text x="14.5" y="25" font-size="14.5">'+labelTop+'</text>'+
    '<text x="14.5" y="41.5" font-size="14.5">王</text>'+
    '<polygon points="14.5,48.5 16.4,52 19.9,52.8 16.4,54.2 14.5,57.5 12.6,54.2 9.1,52.8 12.6,52" fill="'+accent+'"/>'+
    '</g>'
  const center=big
    ?// 大王：鎏金三尖丑王冠 + 炽日宝石勋章
      '<g>'+
      '<rect x="26" y="18" width="48" height="104" rx="7" fill="'+soft+'" stroke="'+accent+'" stroke-width="1.5"/>'+
      '<rect x="29.5" y="21.5" width="41" height="97" rx="4.5" fill="none" stroke="'+main+'" stroke-width=".9" opacity=".4"/>'+
      // 太阳放射光晕
      '<circle cx="50" cy="68" r="19" fill="#f7d683" opacity=".32"/>'+
      // 华丽三尖小丑王冠
      '<path d="M 33 67 C 31 53 35 42 42 48 C 45 36 55 36 58 48 C 65 42 69 53 67 67 Z" fill="'+main+'"/>'+
      '<path d="M 42 67 C 44 50 56 50 58 67 Z" fill="'+accent+'"/>'+
      '<rect x="33" y="65.5" width="34" height="6.2" rx="2.8" fill="'+accent+'" stroke="'+main+'" stroke-width="1.1"/>'+
      // 三枚金铃
      '<circle cx="34.5" cy="45" r="3.4" fill="'+accent+'" stroke="'+main+'" stroke-width="1"/>'+
      '<circle cx="50" cy="34.5" r="4" fill="'+accent+'" stroke="'+main+'" stroke-width="1"/>'+
      '<circle cx="65.5" cy="45" r="3.4" fill="'+accent+'" stroke="'+main+'" stroke-width="1"/>'+
      // 丑角菱格礼领 + 红宝石
      '<path d="M 34 76 L 42 87 L 50 78 L 58 87 L 66 76 L 62 93 L 50 99 L 38 93 Z" fill="'+main+'"/>'+
      '<polygon points="50,79 54.5,86 50,93 45.5,86" fill="'+accent+'"/>'+
      '<circle cx="50" cy="86" r="2.2" fill="#fff8e0"/>'+
      '<text x="50" y="111.5" text-anchor="middle" font-size="8.2" font-weight="800" letter-spacing="1.6" fill="'+main+'" font-family="Georgia,serif">JOKER</text>'+
      '</g>'
    :// 小王：靛蓝银月丑角帽 + 星月徽章
      '<g>'+
      '<rect x="26" y="18" width="48" height="104" rx="7" fill="'+soft+'" stroke="'+accent+'" stroke-width="1.5"/>'+
      '<rect x="29.5" y="21.5" width="41" height="97" rx="4.5" fill="none" stroke="'+main+'" stroke-width=".9" opacity=".36"/>'+
      '<circle cx="50" cy="68" r="18" fill="#b8d2ef" opacity=".32"/>'+
      // 三叉银蓝小丑帽
      '<path d="M 33 67 C 30 55 36 44 43 50 C 46 39 54 39 57 50 C 64 44 70 55 67 67 Z" fill="'+main+'"/>'+
      '<path d="M 43 67 C 45 52 55 52 57 67 Z" fill="'+accent+'"/>'+
      '<rect x="33" y="65.5" width="34" height="6" rx="2.8" fill="'+accent+'" stroke="'+main+'" stroke-width="1.1"/>'+
      '<circle cx="34.5" cy="46.5" r="3.1" fill="#dbe9fa" stroke="'+main+'" stroke-width="1"/>'+
      '<circle cx="50" cy="37.5" r="3.5" fill="#dbe9fa" stroke="'+main+'" stroke-width="1"/>'+
      '<circle cx="65.5" cy="46.5" r="3.1" fill="#dbe9fa" stroke="'+main+'" stroke-width="1"/>'+
      // 弯月与星辰领徽
      '<path d="M 35 76 L 43 86 L 50 78 L 57 86 L 65 76 L 61 92 L 50 98 L 39 92 Z" fill="'+main+'"/>'+
      '<path d="M 52.8 81.5 A 5.5 5.5 0 1 0 52.8 91.5 A 4.1 4.1 0 1 1 52.8 81.5 Z" fill="#e6f1ff"/>'+
      '<text x="50" y="111.5" text-anchor="middle" font-size="8.2" font-weight="800" letter-spacing="1.6" fill="'+main+'" font-family="Georgia,serif">JOKER</text>'+
      '</g>'
  return corner+'<g transform="rotate(180 50 70)">'+corner+'</g>'+center
}

// 宫廷牌 J/Q/K 精致纹章
function drawCourtArt(rIdx,suit,color){
  const gold='#c9922e',goldHi='#f3cf7a',bg=suit%2?'#fdf5f3':'#f3f6fb'
  let crest=''
  if(rIdx===8){
    // J · 骑士盾剑纹章
    crest='<path d="M 37 40 L 63 66 M 63 40 L 37 66" stroke="'+gold+'" stroke-width="2.6" stroke-linecap="round"/>'+
      '<path d="M 50 35 L 61 42 V 54 C 61 61 55 66 50 68 C 45 66 39 61 39 54 V 42 Z" fill="'+color+'" stroke="'+gold+'" stroke-width="1.6"/>'+
      suitIcon(suit,50,51.5,0.68,'#fffdf8')
  }else if(rIdx===9){
    // Q · 皇后五尖后冠
    crest='<path d="M 34 61 L 37 43 L 44 52 L 50 38 L 56 52 L 63 43 L 66 61 Z" fill="'+gold+'" stroke="'+color+'" stroke-width="1.3" stroke-linejoin="round"/>'+
      '<rect x="34" y="60.5" width="32" height="5.2" rx="2.2" fill="'+color+'"/>'+
      '<circle cx="37" cy="41.5" r="2.2" fill="'+color+'"/><circle cx="50" cy="36.2" r="2.7" fill="'+color+'"/><circle cx="63" cy="41.5" r="2.2" fill="'+color+'"/>'+
      '<circle cx="50" cy="63" r="1.7" fill="'+goldHi+'"/>'
  }else{
    // K · 国王帝国王冠
    crest='<path d="M 50 31 V 40 M 46.5 34.5 H 53.5" stroke="'+gold+'" stroke-width="2.3" stroke-linecap="round"/>'+
      '<path d="M 33 61 C 32 48 39 41 44 47 C 47 41 53 41 56 47 C 61 41 68 48 67 61 Z" fill="'+color+'" stroke="'+gold+'" stroke-width="1.6"/>'+
      '<path d="M 33 60 H 67 V 65.5 H 33 Z" fill="'+gold+'" stroke="'+color+'" stroke-width="1.1"/>'+
      '<circle cx="41" cy="62.8" r="1.5" fill="#fffdf6"/><circle cx="50" cy="62.8" r="1.9" fill="#fffdf6"/><circle cx="59" cy="62.8" r="1.5" fill="#fffdf6"/>'
  }
  return '<g>'+
    '<rect x="27.5" y="19" width="45" height="102" rx="6" fill="'+bg+'" stroke="'+gold+'" stroke-width="1.4"/>'+
    '<rect x="30.5" y="22" width="39" height="96" rx="4" fill="none" stroke="'+color+'" stroke-width=".85" opacity=".32"/>'+
    crest+
    '<line x1="36" y1="73" x2="64" y2="73" stroke="'+gold+'" stroke-width="1.1" opacity=".75"/>'+
    suitIcon(suit,50,92,1.15,color)+
    '<circle cx="50" cy="111.5" r="1.9" fill="'+gold+'"/>'+
    '</g>'
}

function pokerInnerSvg(n){
  if(n>=52)return drawJokerArt(n===53)
  const rIdx=rank(n),suit=n%4,red=suit%2===1
  const label=ranks[rIdx]
  const color=red?'#c81e2b':'#182334'
  const gold='#c9932e'
  const isTen=label==='10'
  const corner='<g fill="'+color+'" font-family="Georgia,Palatino Linotype,Times New Roman,serif" font-weight="900">'+
    '<text x="14.5" y="25" text-anchor="middle" font-size="'+(isTen?'19.5':'22.5')+'" stroke="'+color+'" stroke-width=".55" paint-order="stroke fill"'+(isTen?' letter-spacing="-1.8"':'')+'>'+label+'</text>'+
    suitIcon(suit,14.5,39,0.74,color)+
    '</g>'
  let center=''
  if(rIdx===11){
    // A 牌：黑桃 A 皇家雕花大徽章，其余花色典雅双层大徽章
    if(suit===0){
      center='<g>'+
        '<rect x="27.5" y="19" width="45" height="102" rx="6" fill="none" stroke="'+gold+'" stroke-width="1.1" opacity=".55"/>'+
        '<circle cx="50" cy="70" r="24" fill="none" stroke="'+gold+'" stroke-width="1.2" stroke-dasharray="3 2.5" opacity=".75"/>'+
        suitIcon(0,50,70,2.25,color)+
        suitIcon(0,50,71.5,1.05,gold)+
        suitIcon(0,50,72.2,0.55,'#fcf8ee')+
        '<circle cx="50" cy="28" r="2" fill="'+gold+'"/><circle cx="50" cy="112" r="2" fill="'+gold+'"/>'+
        '</g>'
    }else{
      center='<g>'+
        '<rect x="27.5" y="19" width="45" height="102" rx="6" fill="none" stroke="'+color+'" stroke-width=".9" opacity=".2"/>'+
        suitIcon(suit,50,70,2.25,color)+
        suitIcon(suit,50,70,1.05,'#fffdf8',' opacity=".25"')+
        '<circle cx="50" cy="28" r="1.8" fill="'+color+'" opacity=".45"/><circle cx="50" cy="112" r="1.8" fill="'+color+'" opacity=".45"/>'+
        '</g>'
    }
  }else if(rIdx>=8&&rIdx<=10){
    center=drawCourtArt(rIdx,suit,color)
  }else{
    // 数字牌 2-10：精致细线内框 + 饱满中央雕塑花色主徽章，兼顾高端感与小屏超强辨识度
    center='<g>'+
      '<rect x="28" y="20" width="44" height="100" rx="5.5" fill="none" stroke="'+color+'" stroke-width=".85" opacity=".16"/>'+
      suitIcon(suit,50,70,2.05,color)+
      suitIcon(suit,49.5,69.5,1.55,'#ffffff',' opacity=".12"')+
      '<circle cx="50" cy="29" r="1.6" fill="'+color+'" opacity=".35"/><circle cx="50" cy="111" r="1.6" fill="'+color+'" opacity=".35"/>'+
      '</g>'
  }
  return corner+'<g transform="rotate(180 50 70)">'+corner+'</g>'+center
}

// ===== UNO 精绘矢量牌面 (viewBox 0 0 100 144) =====
const UNO_PALETTE={
  red:{bg:'#df242c',shade:'#b4161e',fg:'#ffffff'},
  yellow:{bg:'#f0b000',shade:'#cc8a00',fg:'#ffffff'},
  green:{bg:'#179b4b',shade:'#0f7537',fg:'#ffffff'},
  blue:{bg:'#156ed4',shade:'#0d4fa1',fg:'#ffffff'},
  wild:{bg:'#1b1727',shade:'#100c19',fg:'#ffffff'}
}

function unoCornerIcon(info){
  if(info.kind==='skip'){
    return '<circle cx="19" cy="21" r="7.5" fill="none" stroke="#fff" stroke-width="2.6"/>'+
      '<line x1="13.8" y1="26.2" x2="24.2" y2="15.8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'
  }
  if(info.kind==='reverse'){
    return '<g fill="#ffffff" stroke="#00000033" stroke-width=".8" paint-order="stroke fill">'+
      '<path d="M 10.5 18 L 17.5 11.2 V 15.2 H 26.5 V 19.6 H 17.5 V 23.2 Z"/>'+
      '<path d="M 27.5 25 L 20.5 31.8 V 27.8 H 11.5 V 23.4 H 20.5 V 19.8 Z"/>'+
      '</g>'
  }
  if(info.kind==='wild'){
    return '<g transform="translate(19 21)">'+
      '<path d="M0 0 L0 -8 A8 8 0 0 1 8 0 Z" fill="#ef3b3f"/>'+
      '<path d="M0 0 L8 0 A8 8 0 0 1 0 8 Z" fill="#1d80ec"/>'+
      '<path d="M0 0 L0 8 A8 8 0 0 1 -8 0 Z" fill="#f5be19"/>'+
      '<path d="M0 0 L-8 0 A8 8 0 0 1 0 -8 Z" fill="#20b25c"/>'+
      '<circle r="8" fill="none" stroke="#fff" stroke-width="1.6"/>'+
      '</g>'
  }
  const txt=info.short
  const fs=txt.length>1?16:20
  return '<text x="19" y="28" text-anchor="middle" font-size="'+fs+'" font-weight="900" fill="#ffffff" stroke="#00000044" stroke-width="1.4" paint-order="stroke fill" font-family="HarmonyOS Sans SC,PingFang SC,Arial Black,sans-serif">'+txt+'</text>'
}

function unoInnerSvg(n){
  const info=unoInfo(n)
  const key=info.wild?'wild':unoColors[info.color]
  const pal=UNO_PALETTE[key]
  const base='<rect x="0" y="0" width="100" height="144" rx="13" fill="#ffffff"/>'+
    '<rect x="5.5" y="5.5" width="89" height="133" rx="9" fill="'+pal.bg+'"/>'+
    '<path d="M 5.5 72 C 26 52 74 44 94.5 58 V 129.5 A 9 9 0 0 1 85.5 138.5 H 14.5 A 9 9 0 0 1 5.5 129.5 Z" fill="'+pal.shade+'" opacity=".42"/>'
  const oval=info.wild
    ?(info.kind==='wild'
      // 变色牌：经典四色斜切椭圆
      ?'<g transform="rotate(24 50 72)">'+
        '<path d="M 50 72 L 50 24 A 31 48 0 0 1 81 72 Z" fill="#e82e36"/>'+
        '<path d="M 50 72 L 81 72 A 31 48 0 0 1 50 120 Z" fill="#1877e3"/>'+
        '<path d="M 50 72 L 50 120 A 31 48 0 0 1 19 72 Z" fill="#f3b60d"/>'+
        '<path d="M 50 72 L 19 72 A 31 48 0 0 1 50 24 Z" fill="#1ca955"/>'+
        '<ellipse cx="50" cy="72" rx="31" ry="48" fill="none" stroke="#ffffff" stroke-width="4.2"/>'+
        '</g>'+
        '<polygon points="50,53 54.8,67.2 69,72 54.8,76.8 50,91 45.2,76.8 31,72 45.2,67.2" fill="#ffffff" stroke="#1b1727" stroke-width="2" stroke-linejoin="round"/>'
      // +4 牌：经典四色错落扇形彩卡
      :'<ellipse cx="50" cy="72" rx="31" ry="48" transform="rotate(24 50 72)" fill="#ffffff1a" stroke="#ffffff" stroke-width="3.6"/>'+
        '<g stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round">'+
        '<rect x="24" y="55" width="23" height="34" rx="4.5" fill="#1877e3" transform="rotate(-14 35 72)"/>'+
        '<rect x="35" y="45" width="23" height="34" rx="4.5" fill="#1ca955" transform="rotate(-4 46 62)"/>'+
        '<rect x="44" y="59" width="23" height="34" rx="4.5" fill="#e82e36" transform="rotate(6 55 76)"/>'+
        '<rect x="54" y="48" width="23" height="34" rx="4.5" fill="#f3b60d" transform="rotate(14 65 65)"/>'+
        '</g>')
    :'<ellipse cx="50" cy="72" rx="31" ry="48" transform="rotate(24 50 72)" fill="#ffffff20" stroke="#ffffff" stroke-width="4"/>'

  let mid=''
  if(info.kind==='num'){
    const u=info.value===6||info.value===9?'<rect x="36" y="101" width="28" height="4.5" rx="2" fill="#ffffff" stroke="#00000055" stroke-width="1.6"/>':''
    mid='<text x="53.5" y="95.5" text-anchor="middle" font-size="66" font-weight="900" fill="#0000004d" font-family="HarmonyOS Sans SC,PingFang SC,Arial Black,sans-serif">'+info.short+'</text>'+
      '<text x="50" y="92" text-anchor="middle" font-size="66" font-weight="900" fill="#ffffff" stroke="#00000055" stroke-width="2.8" paint-order="stroke fill" font-family="HarmonyOS Sans SC,PingFang SC,Arial Black,sans-serif">'+info.short+'</text>'+u
  }else if(info.kind==='skip'){
    mid='<g>'+
      '<circle cx="52.5" cy="74.5" r="22" fill="none" stroke="#00000045" stroke-width="8.5"/>'+
      '<line x1="37.5" y1="89.5" x2="67.5" y2="59.5" stroke="#00000045" stroke-width="8.5" stroke-linecap="round"/>'+
      '<circle cx="50" cy="72" r="22" fill="none" stroke="#ffffff" stroke-width="8.5"/>'+
      '<line x1="35" y1="87" x2="65" y2="57" stroke="#ffffff" stroke-width="8.5" stroke-linecap="round"/>'+
      '</g>'
  }else if(info.kind==='reverse'){
    mid='<g>'+
      '<path d="M 33 65 C 33 50 48 45 60 51 L 60 43 L 73 56 L 56 64 L 56 57 C 47 54 41 58 41 65 Z" fill="#00000044" transform="translate(2.5 3)"/>'+
      '<path d="M 67 79 C 67 94 52 99 40 93 L 40 101 L 27 88 L 44 80 L 44 87 C 53 90 59 86 59 79 Z" fill="#00000044" transform="translate(2.5 3)"/>'+
      '<path d="M 33 65 C 33 50 48 45 60 51 L 60 43 L 73 56 L 56 64 L 56 57 C 47 54 41 58 41 65 Z" fill="#ffffff"/>'+
      '<path d="M 67 79 C 67 94 52 99 40 93 L 40 101 L 27 88 L 44 80 L 44 87 C 53 90 59 86 59 79 Z" fill="#ffffff"/>'+
      '</g>'
  }else if(info.kind==='draw2'){
    mid='<g stroke="#ffffff" stroke-width="3" stroke-linejoin="round">'+
      '<rect x="29" y="57" width="27" height="39" rx="5" fill="'+pal.shade+'" transform="rotate(-10 42 76)"/>'+
      '<rect x="44" y="47" width="27" height="39" rx="5" fill="'+pal.bg+'" transform="rotate(8 57 66)"/>'+
      '</g>'+
      '<text x="58.5" y="74.5" text-anchor="middle" font-size="22" font-weight="900" fill="#ffffff" stroke="#00000055" stroke-width="2" paint-order="stroke fill" transform="rotate(8 57 66)" font-family="HarmonyOS Sans SC,Arial Black,sans-serif">+2</text>'
  }

  const corner=unoCornerIcon(info)
  return base+oval+mid+corner+'<g transform="rotate(180 50 72)">'+corner+'</g>'
}

// 缓存生成结果，频繁重绘牌桌时零计算开销
const cache=new Map()

export function renderCardFace(n,mode){
  const key=mode+':'+n
  if(cache.has(key))return cache.get(key)
  let html=''
  if(mode==='mahjong'){
    const label=tile(n)
    html='<span class="face mj-tile"><span class="sr-only">'+label+'</span>'+
      '<svg class="card-svg" viewBox="0 0 100 136" aria-hidden="true">'+mahjongInnerSvg(n)+'</svg></span>'
  }else if(mode==='uno'){
    const info=unoInfo(n)
    const cls=info.wild?'uno-wild':'uno-'+unoColors[info.color]
    const sr=info.wild?info.label:(unoColors[info.color]+' '+info.label)
    html='<span class="face uno-card '+cls+'"><span class="sr-only">'+sr+'</span>'+
      '<svg class="card-svg" viewBox="0 0 100 144" aria-hidden="true">'+unoInnerSvg(n)+'</svg></span>'
  }else{
    const red=n>=52?n===53:n%2===1
    const sr=n>=52?ranks[rank(n)]:'♠♥♣♦'[n%4]+ranks[rank(n)]
    const cls='pk-card'+(red?' red':'')+(n>=52?' is-joker':'')
    html='<span class="face '+cls+'"><span class="sr-only">'+sr+'</span>'+
      '<svg class="card-svg" viewBox="0 0 100 140" aria-hidden="true">'+pokerInnerSvg(n)+'</svg></span>'
  }
  cache.set(key,html)
  return html
}
