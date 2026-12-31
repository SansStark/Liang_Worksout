import { type ReactNode } from 'react';
import {
  runningMilestone,
  companions,
  clock,
  day,
  distance,
  gain,
  km,
  num,
  type Annual,
  springEfforts,
  visitedPlaces,
} from './annual';

import { Overview, Finish, September, Recovery, TimeTrial } from './Stories';
import { Atlas, Expedition } from './Atlas';
import { Detail, Wall } from './Gallery';
import { Friends } from './Friends';
import { Places } from './Places';
import { Poster } from './Poster';

export type Chapter = {
  part: string;
  name: string;
  title: string;
  number: string;
  unit: string;
  text: ReactNode;
  visual: ReactNode;
};
export function chapters(r: Annual) {
  const pages: Chapter[] = [];
  let part = '序章';
  function add(
    name: string,
    title: string,
    number: string,
    unit: string,
    text: ReactNode,
    visual: ReactNode = null
  ) {
    pages.push({ part, name, title, number, unit, text, visual });
  }
  const { year, injury } = r;
  const byId = new Map(r.all.map((a) => [a.run_id, a]));
  const get = (id: number) => byId.get(id);
  const ride = get(19724709334);
  const cq = get(17087999788),
    prep = get(16930175463);
  const win = get(19648578958);
  const pb = r.bests.find((b) => b.key === 'Marathon' && b.activity === cq);
  const longRun = get(17401185828),
    march = get(17895114247),
    april = get(18165306354);
  const five = r.bests.find(
    (b) => b.key === '5K' && b.activity === get(20457312386)
  );
  const test = get(20136588338);
  const lastTime = test?.best_efforts?.find(
    (e) => e.distance === 5000
  )?.elapsed_time;
  add(
    '封面',
    '山里见',
    year,
    '',
    <>
      如果把这一年重新走一遍，
      <br />
      我大概还是会选择上山。
    </>
  );
  if (!r.all.length) return pages;
  add(
    '这一年',
    '如果把这一年摊开',
    km(r.meters, 1),
    'km',
    <>
      {cq && april && get(18711370163) && r.tibet.length > 0 && injury && (
        <>
          一月，在重庆跑出了全马 PB。
          <br />
          四月，饱受胫骨骨膜炎的困扰。
          <br />
          八月，我骑到了珠峰脚下。
          <br />
          十月，脚踝韧带撕裂。
        </>
      )}
      <span className="yr-note">年初想跑快，年底只想再回山里跑一趟。</span>
    </>,
    <Overview r={r} />
  );
  part = '第一章 · 那时候，我只想跑得更快';
  if (cq)
    add(
      '重庆马拉松',
      '重庆，过了第 38 公里',
      cq.name.includes('PB25021') ? '2:50:21' : cq.moving_time,
      cq.name.includes('PB25021') ? 'PB' : '',
      <>
        {prep && (
          <>
            1 月 4 日，跑了 {km(prep.distance, 2)}{' '}
            公里。天太冷，吃了四根胶，只补了一次水。回来写了句「38公里差点不行了」。
            <br />
          </>
        )}
        1 月 18 日，跑完重马。这回的记录短多了。
        <br />「{cq.name}」
      </>,
      <Finish a={cq} best={pb?.time} />
    );
  if (march && april) {
    const { first, second } = springEfforts(march, april);
    add(
      '石家庄与天津津南',
      '今年的半马，也就这样了',
      '3',
      '名 · 津南团队',
      <>
        {longRun && (
          <>
            2 月 15 日，备赛石家庄马拉松的第二周。
            <Detail a={longRun} className="yr-inline">
              那趟 {km(longRun.distance, 2)} 公里的长距离 ↗
            </Detail>
            ，我跑拉了。
            <br />
          </>
        )}
        3 月 29 日的石家庄，4 月 19 日的天津津南，两场半马我都没跑好。
        <br />
        好在津南这场有队友带飞，我们拿了团队第三！
      </>,
      <div className="yr-halves">
        <Wall
          items={[march, april]}
          labels={['03 / 29　石家庄', '04 / 19　天津津南']}
          values={[
            first ? clock(first).slice(1) : km(march.distance, 2) + ' km',
            second ? clock(second).slice(1) : km(april.distance, 2) + ' km',
          ]}
        />
        {first && second && <small>半马最快片段</small>}
      </div>
    );
  }
  part = '第二章 · 回到山里';
  const simatai = get(18711370163);
  if (simatai)
    add(
      '司马台回归',
      '回到赛场，先求安全完赛',
      km(simatai.distance, 2),
      'km',
      <>
        5 月 30 日，伤后回归，司马台 40 公里。
        {cq && (
          <>
            和一月的重马比，手表上只多了 {num(simatai.distance - cq.distance)}{' '}
            米。
          </>
        )}
        <br />
        {cq?.name.includes('PB') && '重马那天写的是「PB」。'}这次跑了{' '}
        {simatai.moving_time}，我写的是「安全完赛」。
      </>,
      <Wall
        items={[simatai]}
        labels={['司马台 · 40 公里组']}
        values={[simatai.moving_time]}
      />
    );
  const weekends = r.trails.filter((a) =>
    [19184176076, 19263556659, 19373796897, 19473838843].includes(a.run_id)
  );
  const june = r.runs.filter((a) => day(a).startsWith('2026-06'));
  const july = r.runs.filter((a) => day(a).startsWith('2026-07'));
  if (weekends.length === 4)
    add(
      '七月的四个周末',
      '七月，周末都在山里',
      num(gain(weekends)),
      '米爬升',
      <>
        {june.length > 0 && (
          <>
            六月恢复，跑了 {km(distance(june), 1)} 公里，七月跑了{' '}
            {km(distance(july), 1)} 公里。
            <br />
          </>
        )}
        龙山、北山、蟒山「连穿」， {weekends[0].moving_time}
        。六天后，名字缩成「龙北莽速通」，用时也缩到 {weekends[1].moving_time}
        ，爬升却只少了 {num(gain([weekends[0]]) - gain([weekends[1]]))} 米。
        <br />
        银山塔林「探险」，一探就是八个多小时。月底，
        {weekends[3].start_date_local.slice(11, 16)}{' '}
        才出发，「夜袭」龙山、北山。
      </>,
      <Wall
        items={weekends}
        labels={[
          '07 / 05　连穿',
          '07 / 11　速通',
          '07 / 19　探险',
          '07 / 26　夜袭',
        ]}
        values={weekends.map((a) => km(a.distance, 2) + ' km')}
      />
    );
  part = '第三章 · 八月，我去了很远的地方';
  const mo = get(19558148685);
  if (win)
    add(
      '灵山越野赛',
      '从白浮泉到灵山',
      win.name.includes('第一') ? '1' : '',
      win.name.includes('第一') ? '名' : '',
      <>
        {mo && (
          <>
            八月第一天，在白浮泉招待小莫。晚上{' '}
            {mo.start_date_local.slice(11, 16)} 出门，一跑就是{' '}
            {km(mo.distance, 0)} 公里。
            <br />
            这就是我的待客之道。
            <br />
          </>
        )}
        一周后，灵山越野赛，{km(win.distance, 2)} 公里跑了 {win.moving_time}
        ，我拿了第一。
        {ride && <>两天后，我已经在青海湖边骑车了。</>}
      </>,
      <Wall
        items={[win]}
        labels={['08 / 08　灵山越野赛']}
        values={[win.moving_time]}
      />
    );
  if (ride)
    add(
      '最长骑行',
      '在青海湖边追日落',
      km(ride.distance, 2),
      'km',
      <>
        三天环湖一圈。
        <br />
        追着日落，迎着晚霞，看天边云卷云舒。
      </>,
      <Wall
        items={[ride]}
        labels={['08 / 10 — 08 / 12']}
        values={[ride.moving_time]}
      />
    );
  if (r.tibet.length)
    add(
      '寻找内心之旅',
      '从拉萨，骑到珠峰大本营',
      km(distance(r.tibet), 1),
      'km',
      <>
        8 月 14
        日从拉萨出发。骑过羊湖、浪卡子、江孜，最后和我的车一起，在这块碑前合了影。
        <br />
        一路爬升 {num(gain(r.tibet))} 米。这是我的「寻找内心之旅」。
      </>,
      <Expedition items={r.tibet} />
    );

  const pass = get(19890308557),
    hike = get(19922627893),
    fourth = get(19957390561);
  if (pass && hike && fourth)
    add(
      '三奥雪山',
      '八月还没结束',
      km(fourth.distance, 2),
      'km',
      <>
        从珠峰下来，又去了川西。看过贡嘎，走过稻城亚丁，最后在三奥雪山拿了第四。
        <br />
        {win && '翻回去一看，灵山拿第一，居然才过去 22 天。'}
      </>,
      <Atlas r={r} august />
    );
  part = '第四章 · 一场接着一场';
  const mark = runningMilestone(r.runs);
  const ancient = get(20040835603),
    wild = get(20234043343);
  if (ancient && test && wild && mark?.activity.run_id === 20332580761)
    add(
      '九月的周六',
      '九月，周周比赛',
      '2,000',
      'km',
      <>
        从七月周周上山，到九月周周比赛。京西古道第五，第二周跑五公里，第三周「扎进野路子」第七，我写了句「错失站台」。
        <br />
        最后一个周六，跑到金山岭的第 {km(mark.at, 2)}{' '}
        公里，今年的跑量刚好凑够两千。离终点还有{' '}
        {km(mark.activity.distance - mark.at, 2)} 公里。
      </>,
      <September
        rows={[ancient, test, wild, mark.activity]}
        at={mark.at}
        time={lastTime}
      />
    );
  if (five?.activity && lastTime && test)
    add(
      '十月 5000 米比赛',
      five.time === 1021 ? '只差一秒' : '再测一次五公里',
      clock(five.time).slice(3),
      '',
      <>
        九月的四个周六都排满了，十月还在比。
        <br />9 月 12 日，五公里 {clock(lastTime).slice(3)}。<br />
        10 月 5 日，5000 米比赛，快了 {lastTime - five.time} 秒。
        {injury && <span className="yr-cut">两天后。</span>}
      </>,
      <TimeTrial rows={[test, five.activity]} />
    );
  if (injury) {
    add(
      '崴脚',
      '常在山里跑，哪有不崴脚',
      km(injury.distance, 2),
      'km',
      <>
        10 月 7 日，脚踝韧带撕裂。
        {r.trails.at(-1) === injury && '这是我今年最后一次越野跑。'}
        <blockquote>
          “突然，一排软骨咔嚓一声，断了，你马上变成了普通的路人”
        </blockquote>
        读到《雨中的3分58秒》里这句话，太有共鸣了。两天前我还在想，怎么才能再快一秒。
      </>,
      <Wall
        items={[injury]}
        labels={['10 / 07']}
        values={[injury.moving_time]}
      />
    );
  }
  part = '第五章 · 换一种方式，继续';
  if (injury) {
    const swim = get(20567372106),
      jog = get(20823772959),
      pool = get(20824957988),
      hundred = get(21271339559);
    const strength = r.recovery.filter(
      (a) => a.type === 'Workout' && day(a) >= '2026-11-01'
    );
    const dayTwo = get(20836284811);
    if (swim && jog && pool)
      add(
        '康复训练',
        '十一月、十二月，慢慢练',
        num(strength.length),
        '次健身',
        <>
          10 月 5 日还在跟那一秒较劲。到了 13 日，我在泳池里练习走路。
          <br />
          11 月 2 日，慢跑和游泳都写了「康复训练 Day 1」。
          {dayTwo && <>第二天，我写「速度快了还是不太行」。</>}
          <br />
          {hundred && '12 月 8 日，健身日记写到第 100 天。练胸。'}
        </>,
        <Recovery
          r={r}
          injury={injury}
          steps={hundred ? [swim, jog, pool, hundred] : [swim, jog, pool]}
        />
      );
  }
  const { shared, people } = companions(r.all);
  if (people.length) {
    const nie = people.find((p) => p.name === '聶维');
    const hike = nie?.items.find((a) => a.run_id === 21395338933);
    const snow = nie?.items.find((a) => a.run_id === 21469181696);
    const gym = shared.filter(
      (a) => a.type === 'Workout' && a.name.includes('with杰、晨')
    );
    add(
      '一起运动的朋友',
      '还好，有你们',
      num(shared.length),
      '次同行',
      <>
        这一年，和我一起运动的有 {people.length} 位朋友。
        {gym.length > 0 && (
          <>光是「with杰、晨」，我就在健身记录里写了 {gym.length} 次。</>
        )}
        {nie && hike && snow && (
          <>
            <br />
            和聶维的 {nie.items.length} 次，从骑车、跑步到康复训练。12 月 19
            日「白嫖银山塔林成功」，一周后还是我们四个，换成了「雪地漫步」。两趟只差{' '}
            {num(Math.abs(hike.distance - snow.distance))} 米。
          </>
        )}
        {people.find((p) => p.name === '语昕')?.items.length === 4 && (
          <>
            <br />
            和语昕的四次，从龙北莽到百望山。
          </>
        )}
      </>,
      <Friends people={people} />
    );
  }
  part = '尾声';
  const { places, cities, prefectures, august } = visitedPlaces(r);
  if (places.length) {
    const meals = get(19668026775) && get(19766607932) && get(20580251595);
    add(
      '去过的城市',
      '这一年，我去了几座城？',
      num(cities || prefectures),
      cities ? '座城市' : '个自治州',
      <>
        {cities > 0 && prefectures > 0 && <>还有 {prefectures} 个自治州。</>}
        {august > 0 && <>光是八月，我就在 {august} 个市州留下了轨迹。</>}
        {meals && (
          <span className="yr-city-meals">
            <br />8 月 9 日，在西宁骑车觅食。一周后，到了江孜，又是「觅食」。
            <br />
            10 月 14 日，在保定，我终于把吃的也写上了。
            <br />「{get(20580251595)?.name}」
          </span>
        )}
      </>,
      <Places places={places} />
    );
  }
  const first = r.history[0];
  const same = first && cq && day(first).slice(5) === day(cq).slice(5);
  add(
    '足迹地图',
    '这些年，我走过的路',
    same ? String(+year - Number(day(first).slice(0, 4))) : String(r.days.size),
    same ? '年' : '天',
    same ? (
      <>
        <Detail className="yr-anniversary" a={first}>
          {day(first)} {first.name} ↗
        </Detail>
        <br />
        <Detail className="yr-anniversary" a={cq}>
          {day(cq)} 重庆马拉松 ↗
        </Detail>
        <br />
        翻到第一条记录才发现，那天也是 1 月 18 日。
      </>
    ) : (
      r.provinces.join('、')
    ),
    <Atlas r={r} />
  );
  add(
    '山里见',
    '山里见',
    '',
    '',
    <>
      {cq && win && r.tibet.length > 0 && get(20567372106) && (
        <>
          这一年，我跑过重马，也在灵山拿了第一。
          <br />
          我骑到过珠峰脚下，也在泳池里练过走路。
          <br />
        </>
      )}
      明年还想去很多地方。
      <br />
      那就，
    </>,
    <Poster r={r} />
  );
  return pages;
}
