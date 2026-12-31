// A deterministic ink landscape for the cover and the downloadable print.
export function landscape(c: CanvasRenderingContext2D, w: number, h: number) {
  c.save();
  c.scale(w / 1600, h / 1000);
  let seed = 2026;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const sky = c.createRadialGradient(1180, 465, 0, 1180, 465, 1070);
  ['#ffb363', '#e46f49', '#65404a', '#1c2839', '#0c1624'].forEach((v, i) =>
    sky.addColorStop([0, 0.23, 0.45, 0.68, 1][i], v)
  );
  c.fillStyle = sky;
  c.fillRect(0, 0, 1600, 1000);
  for (let i = 0; i < 340; i++) {
    c.fillStyle = 'rgba(255,246,220,' + random() * 0.6 + ')';
    c.fillRect(random() * 1600, random() * 400, 1.6, 1.6);
  }
  const sun = c.createLinearGradient(0, 215, 0, 570);
  sun.addColorStop(0, '#fff2bd');
  sun.addColorStop(1, '#ff9034');
  c.fillStyle = sun;
  c.beginPath();
  c.ellipse(1180, 402, 178, (178 * w) / h / 1.6, 0, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 45; i++) {
    const x = 700 + random() * 1000,
      y = 320 + random() * 180;
    c.fillStyle = 'rgba(255,181,118,.13)';
    c.fillRect(x, y, random() * 380, random() * 3);
  }
  function ridge(
    heights: number[],
    color: string,
    mist: string,
    rough: number
  ) {
    const points: number[] = [];
    function cut(a: number, b: number, d: number, amp: number) {
      if (!d) {
        points.push(a);
        return;
      }
      const mid = (a + b) / 2 + (random() - 0.5) * amp;
      cut(a, mid, d - 1, amp * 0.59);
      cut(mid, b, d - 1, amp * 0.59);
    }
    heights.slice(1).forEach((v, i) => cut(heights[i], v, 8, rough));
    c.beginPath();
    c.moveTo(0, 1000);
    points.forEach((y, i) => c.lineTo((i * 1600) / (points.length - 1), y));
    c.lineTo(1600, 1000);
    c.closePath();
    const g = c.createLinearGradient(
      0,
      Math.min(...heights),
      0,
      Math.max(...heights) + 100
    );
    g.addColorStop(0, color);
    g.addColorStop(1, mist);
    c.fillStyle = g;
    c.fill();
    return points;
  }
  ridge(
    [
      460, 390, 445, 430, 485, 430, 478, 407, 482, 428, 461, 392, 453, 361, 402,
      335, 391,
    ],
    '#ae5350',
    '#ff9960',
    65
  );
  ridge(
    [
      450, 500, 450, 492, 551, 515, 540, 465, 420, 486, 512, 478, 506, 461, 414,
      445, 372,
    ],
    '#753b46',
    '#eb7950',
    48
  );
  ridge(
    [
      430, 474, 527, 553, 510, 575, 523, 575, 533, 556, 605, 572, 524, 560, 520,
      510, 482,
    ],
    '#492d40',
    '#c8644c',
    54
  );
  ridge(
    [
      540, 490, 531, 603, 611, 626, 560, 605, 648, 630, 676, 618, 603, 624, 579,
      561, 484,
    ],
    '#27243b',
    '#96505a',
    55
  );
  ridge(
    [
      470, 559, 580, 590, 665, 703, 645, 677, 726, 690, 654, 695, 636, 650, 600,
      655, 613,
    ],
    '#171d30',
    '#5b3b4a',
    45
  );
  const edge = ridge(
    [
      640, 690, 725, 800, 821, 784, 828, 789, 728, 705, 638, 580, 535, 568, 590,
      661, 684,
    ],
    '#0d1724',
    '#070e16',
    30
  );
  // Trail runner on the near ridge.
  c.save();
  c.translate(1198, edge[3067] + 3);
  c.scale(0.92, 0.92);
  c.fillStyle = '#0d1420';
  c.strokeStyle = '#0d1420';
  c.lineCap = 'round';
  c.lineJoin = 'round';
  function stroke(path: string, width: number) {
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }
  c.beginPath();
  c.arc(14, -79, 6.9, 0, Math.PI * 2);
  c.fill();
  stroke('M10 -83 L24 -81', 3);
  stroke('M9 -68 L-1 -44', 16);
  stroke('M-4 -69 L-11 -54', 8);
  stroke('M-2 -44 L-18 -24 L-41 -28 L-44 -22 M-2 -44 L20 -33 L12 -6 L20 -3', 7);
  stroke('M6 -67 L-14 -64 L-26 -51 M8 -66 L19 -50 L34 -61', 5);
  stroke('M1 -68 L-5 -53', 2);
  c.restore();
  const shade = c.createLinearGradient(0, 0, 1150, 0);
  shade.addColorStop(0, '#08121fed');
  shade.addColorStop(0.55, '#0a152488');
  shade.addColorStop(1, '#09152500');
  c.fillStyle = shade;
  c.fillRect(0, 0, 1600, 1000);
  const bottom = c.createLinearGradient(0, 720, 0, 1000);
  bottom.addColorStop(0, '#08111e00');
  bottom.addColorStop(1, '#08111e');
  c.fillStyle = bottom;
  c.fillRect(0, 720, 1600, 280);
  c.restore();
  const grain = c.getImageData(0, 0, w, h);
  for (let j = 0; j < grain.data.length; j += 4) {
    const n = (random() - 0.5) * 13;
    for (let k = 0; k < 3; k++) grain.data[j + k] += n;
  }
  c.putImageData(grain, 0, 0);
}
