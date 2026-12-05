import React, {useEffect, useRef} from 'react';

const width = 820;
const height = 560;
const hair = '#bfcfe5';
const skin = '#ffe0bc';
const coat = '#b0adc6';
type Star = [x: number, y: number, radius: number];
type Stroke = [color: string, opacity: string, ...stars: Star[]];

const strokes: Stroke[] = [
  [hair, '8c', [98,162,1.08], [96,113,1.32], [122,83,1.04], [158,68,1.85]],
  [hair, '69', [158,68,1.85], [196,76,.89], [228,103,1.34]],
  [hair, '68', [110,160,.76], [130,131,1.27], [174,121,1.10]],
  [skin, '96', [136,168,1.17], [147,165,1.38], [163,170,.95]],
  [skin, '8c', [192,169,1.1], [205,166,1.25], [214,168,.73]],
  [skin, '58', [168,181,.84], [162,211,1.28], [173,216,.79]],
  [skin, 'a6', [155,231,1.36], [174,241,1.37], [190,239,.94], [200,231,1.49]],
  [skin, '59', [155,231,1.36], [178,229,.85], [194,230,.65]],
  [skin, '76', [113,214,.91], [118,246,1.16], [144,266,1.4], [172,275,1.19]],
  [coat, '77', [28,313,1.72], [83,289,1.12], [111,257,1.42], [144,324,1.16]],
  [coat, '62', [153,314,.87], [177,297,1.45], [197,300,1], [215,345,.88]],
  [coat, '60', [215,286,.97], [258,306,1.16], [305,328,1.45]],
];
const looseStars: Star[] = [
  [103,183,.8], [105,202,.71], [139,182,.78], [151,181,1.7], [159,183,.74],
  [196,183,.8], [204,181,1.64], [212,183,.69], [183,213,.75], [192,216,.62],
  [167,234,.68], [174,235,1], [182,234,.87], [188,233,.63], [226,208,.62],
  [219,244,.83], [202,265,1], [130,278,.77], [184,325,1.01], [173,372,.86],
  [216,382,1.15], [87,340,.74], [234,164,.82], [230,135,.92], [186,126,.67], [205,130,1],
];

function drawPortrait(ctx: CanvasRenderingContext2D) {
  let seed = 73167;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function scatter() {
    return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  }
  function glow(x: number, y: number, radius: number, color: string) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(x-radius, y-radius, 2*radius, 2*radius);
  }
  function dot(x: number, y: number, radius: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2*Math.PI);
    ctx.fill();
  }
  function star(x: number, y: number, radius: number, color: string, flare = false) {
    glow(x, y, radius*8, color+'24');
    glow(x, y, radius*3, color+'58');
    dot(x, y, radius, color);
    if (!flare) return;
    ctx.strokeStyle = color+'85';
    ctx.lineWidth = .62;
    ctx.beginPath();
    ctx.moveTo(x-radius*3.3, y);
    ctx.lineTo(x+radius*3.3, y);
    ctx.moveTo(x, y-radius*3.7);
    ctx.lineTo(x, y+radius*3.7);
    ctx.stroke();
    dot(x, y, radius*.53, '#fffaf0');
  }

  ctx.setTransform(ctx.canvas.width/width, 0, 0, ctx.canvas.height/height, 0, 0);
  ctx.fillStyle = '#10141f';
  ctx.fillRect(0, 0, width, height);
  glow(422, 285, 455, '#302a3966');
  glow(560, 115, 300, '#25213b71');
  for (let i = 0; i < 85; i++) {
    const x = random()*width;
    glow(x, 340-.23*x+scatter()*26, random()*41+7, '#a88c9c05');
  }
  for (let i = 0; i < 2950; i++) {
    const x = random()*width;
    const y = i < 1250 ? 330-.23*x+scatter()*25 : random()*height;
    dot(x, y, .13+.56*random()**3, 'rgba(197,191,209,'+(.07+random()*.28)+')');
  }
  const skyColors = ['#bfcddd', '#dfcab7', '#cdc5de'];
  for (let i = 0; i < 155; i++) {
    const x = random()*width, y = random()*height;
    const radius = .30+1.1*random()**3;
    star(x, y, radius, skyColors[i%3], radius > 1.32);
  }

  ctx.translate(157, 4);
  ctx.scale(1.38, 1.38);
  const junctions = new Map<string, [...Star, string]>();
  for (const [color, opacity, ...points] of strokes) {
    ctx.strokeStyle = color+opacity;
    ctx.lineWidth = .60;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y, radius], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      junctions.set(x+','+y, [x, y, radius, color]);
    });
    ctx.stroke();
  }
  for (const [x, y, radius] of looseStars) star(x, y, radius, skin);
  junctions.forEach(([x, y, radius, color]) => star(x, y, radius, color, radius >= 1.35));
}

export function StarPortrait() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) drawPortrait(ctx);
  }, []);
  return <canvas className="star-portrait" ref={ref} width={width*2} height={height*2}
    role="img" aria-label="A constellation portrait of David Wong smiling"/>;
}
