/* Each key represents a distinct intervention, regardless of the number of links. */
const studies = {
  bliss: ['Bliss et al. · 2015', 'In 16 junior golfers, the group training jumps and throws for eight weeks improved average 5 iron speed from 133.9 to 137.9 km/h. The study did not isolate jumps or test adult driver speed.', 'https://www.golfsciencejournal.org/article/4975-the-effects-of-an-eight-week-plyometric-training-program-on-golf-swing-performance-characteristics-in-skilled-adolescent-golfers', 'https://www.golfsciencejournal.org/article/4975-the-effects-of-an-eight-week-plyometric-training-program-on-golf-swing-performance-characteristics-in-skilled-adolescent-golfers/attachment/14576.pdf#page=4', 'Tables 1 and 2'],
  doan: ['Doan et al. · 2006', '16 college golfers trained for 11 weeks. Average clubhead speed rose 1.6%. The study had no control group.', 'https://pubmed.ncbi.nlm.nih.gov/16503694/', 'https://www.researchgate.net/publication/7273349_Effects_of_Physical_Conditioning_on_Intercollegiate_Golfer_Performance', 'Table 3'],
  fletcher: ['Fletcher & Hartwell · 2004', 'In a trial of 11 men, the group doing weights and plyometrics twice a week for eight weeks improved driver speed. Controls showed no significant change.', 'https://pubmed.ncbi.nlm.nih.gov/14971982/', 'https://www.academia.edu/57122222/Effect_of_an_8_Week_Combined_Weights_and_Plyometrics_Training_Program_on_Golf_Drive_Performance', 'Table 1'],
  oranchuk: ['Oranchuk et al. · 2020', 'In an eight week trial of 12 college golfers, the strength and power group increased average clubhead speed by 3.2%. The change in peak speed was inconclusive.', 'https://pubmed.ncbi.nlm.nih.gov/29461422/', 'https://www.researchgate.net/publication/323211103_Eight_Weeks_of_Strength_and_Power_Training_Improves_Club_Head_Speed_in_Collegiate_Golfers', 'Tables 2 and 3'],
  shaw: ['Shaw et al. · 2024', '18 junior golfers continued regular practice. The group that added 12 weeks of strength training improved driver and 6 iron speed more than controls. Adult results may differ.', 'https://pubmed.ncbi.nlm.nih.gov/38373078/', 'https://www.researchgate.net/publication/378334570_Twelve_Weeks_of_Progressive_Resistance_Training_Positively_Improves_Physical_Fitness_and_Golf_Swing_Performance_in_Talented_Youth_Golfers', 'Table 1'],
  coughlan: ['Coughlan et al. · 2019', 'The junior training group went from 91.1 to 93.4 mph in 12 weeks. Controls lost speed. Coaches selected exercises by ability, so individual programs varied.', 'https://www.golfsciencejournal.org/article/11147-the-effect-of-a-12-week-strength-and-conditioning-programme-on-youth-golf-performance', null, 'Table 1'],
  weston: ['Weston et al. · 2013', 'A randomized study of 36 club golfers found a small estimated speed benefit after eight weeks of core training. The results include measurement uncertainty.', 'https://pubmed.ncbi.nlm.nih.gov/23698248/', 'https://research.tees.ac.uk/ws/files/6267866/306765.pdf#page=7', 'Methods, paragraph 7'],
  choi: ['Choi et al. · 2017', 'In 18 amateur golfers, adding golf style weighted ball throws before practice for eight weeks improved clubhead speed compared with practice alone. The test used an iron.', 'https://journal.kci.go.kr/kspm/archive/articleView?artiId=ART002259006', null, 'Methods'],
  thompson: ['Thompson et al. · 2007', 'Older golfers improved peak driver speed from 127.3 to 133.6 km/h with eight weeks of functional training. Results in younger golfers could differ.', 'https://pubmed.ncbi.nlm.nih.gov/17313268/', 'https://studylib.net/doc/8922555/functional-training-improves-club-head-speed-and', 'Table 1']
};
const gear = {
  barbell: ['Barbell', 'Plates included', 'bar'],
  rack: ['Squat rack', 'Use with a barbell and safeties', 'rack'],
  deadlifts: ['Deadlifts', 'Allow barbell Romanian deadlifts', 'dead'],
  medball: ['Medicine balls', 'Requires a clear throwing area', 'ball']
};
// Sets, reps, order and rest are RatLab programming choices. Each item must pass
// independently, even if it appears by way of an equipment substitution.
const moves = {
  jump: {name:'Standing broad jump', group:'Power', mode:'body', sets:3, reps:5, rest:120,
    cue:'Use a clear, level floor with good traction and room to land. Start with both feet planted. Swing your arms back, bend at your hips and knees, then jump forward. Land softly on both feet with bent knees. Hold your balance and reset. Skip this move if space is tight or landings feel unstable.',
    refs:{bliss:'Standing broad jump, 3 × 5 in the first training block', shaw:'Horizontal jump, 3 × 5 in weeks 5 through 8'}},
  lunge: {name:'Bodyweight lunge', group:'Lower body', mode:'body', sets:3, reps:8, each:true, rest:75,
    cue:'Stand tall. Step forward and bend both knees, keeping the front foot planted. Press back to standing. Finish both sides before marking the set.',
    refs:{weston:'Lunge without equipment', shaw:'Lunge in the first training block. Load was unspecified'}},
  bridge: {name:'Glute bridge', group:'Lower body', mode:'body', sets:3, reps:10, rest:60,
    cue:'Lie on your back with knees bent and feet flat. Lift your hips until shoulders, hips and knees line up. Pause, then lower without arching your back.',
    refs:{shaw:'Glute bridge', thompson:'Floor bridge', weston:'Supine bridge'}},
  bench: {name:'Dumbbell bench press', old:'DB Bench Press', group:'Upper body', mode:'db', sets:3, reps:8, rest:90,
    cue:'Set the bench flat. Plant your feet, lower both weights to the sides of your chest with wrists over elbows, then press smoothly. Keep your shoulders on the bench.',
    refs:{doan:'Dumbbell bench press on Fridays',oranchuk:'Dumbbell bench press on Fridays in the first block'}},
  shoulder: {name:'Dumbbell shoulder press', group:'Upper body', mode:'db', sets:3, reps:8, rest:90,
    cue:'Sit upright with your feet planted. Start with the weights at shoulder height. Press overhead without leaning back, then lower under control.',
    refs:{fletcher:'Dumbbell shoulder press',oranchuk:'Dumbbell shoulder press on Wednesdays'}},
  row: {name:'Single arm dumbbell row', old:'One-Arm DB Row', group:'Upper body', mode:'db', sets:3, reps:8, each:true, rest:90,
    cue:'Brace one hand on a stable bench. Hinge at your hips and keep your torso still. Pull toward your lower ribs and lower slowly. Log reps per side.',
    refs:{doan:'Single arm dumbbell row on Fridays', fletcher:'Single arm row with a dumbbell'}},
  plank: {name:'Front plank', group:'Core', mode:'time', sets:3, reps:30, rest:60,
    cue:'Place elbows under shoulders. Lift your hips and keep a straight line from shoulders to heels. Breathe steadily. End the hold if your hips sag.',
    refs:{shaw:'Plank holds',weston:'Prone bridge'}},
  side: {name:'Side plank', old:'Side Plank', group:'Core', mode:'time', sets:3, reps:20, each:true, rest:60,
    cue:'Start on one forearm, elbow under shoulder. Lift into a straight line and keep your hips stacked. Breathe through the hold. Repeat on the other side.',
    refs:{shaw:'Side plank holds', weston:'Side bridge'}},
  squat: {name:'Barbell back squat', old:'Barbell Back Squat', group:'Lower body', mode:'bb', sets:3, reps:6, rest:120, requires:['barbell','rack'],
    cue:'Set the safety arms just below your comfortable bottom position. With the bar across the upper back, brace, sit down between your hips and stand through your whole foot. Use a load you can control.',
    refs:{oranchuk:'Back squat',shaw:'Back squat',coughlan:'Barbell back squat progression'}},
  bent: {name:'Barbell row', group:'Upper body', mode:'bb', sets:3, reps:8, rest:90, requires:['barbell'],
    cue:'Hinge with soft knees and brace your trunk. Pull the bar toward your lower ribs without swinging. Lower slowly and keep the same torso angle.',
    refs:{oranchuk:'Barbell rows on Fridays',coughlan:'Barbell row progression'}},
  rdl: {name:'Romanian deadlift', old:'Barbell RDL', group:'Lower body', mode:'bb', sets:3, reps:6, rest:120, requires:['barbell','deadlifts'],
    cue:'Begin standing with the bar at your thighs. Soften your knees and push your hips back. Keep the bar close. Stop before your back rounds, then drive your hips forward to stand.',
    refs:{oranchuk:'Barbell Romanian deadlift',coughlan:'Barbell or hex bar deadlift and Romanian deadlift options',shaw:'Romanian deadlift'}},
  toss: {name:'Rotational ball throw', group:'Power', mode:'ball', sets:4, reps:3, each:true, rest:90, requires:['medball'],
    cue:'Use a light medicine ball and a clear, approved throwing area. Turn from the hips, pivot the back foot and release with both hands from waist height. Reset between throws. Stop if speed fades.',
    refs:{shaw:'Rotational medicine ball throw',choi:'Golf style weighted throws from waist and shoulder height'}}
};
function qualifies(m) {
  const sources = new Set();
  for (const [key, description] of Object.entries(m?.refs || {})) {
    if (!Object.hasOwn(studies,key) || typeof description !== 'string' || !description.trim()) continue;
    const url = studies[key]?.[2];
    if (typeof url === 'string' && url.startsWith('https://')) sources.add(url.split('#')[0]);
  }
  return sources.size >= 2;
}
function eligible(id, eq) {
  const m = Object.hasOwn(moves,id) && moves[id];
  return qualifies(m) && (m.requires || []).every(k => eq[k] === true);
}
function routine(day,eq,noJump=false) {
  const choose = (...ids) => ids.find(k => eligible(k,eq));
  return [
    noJump ? choose('toss') : choose('toss','jump'),
    choose('squat','lunge'),
    choose('rdl','bridge'),
    choose(day === 'B' ? 'shoulder' : 'bench'),
    choose('bent','row'),
    choose(day === 'B' ? 'side' : 'plank')
  ].filter(Boolean);
}
function loadMode(m){return ['db','bb','ball'].includes(m.mode)}
function dose(m){return `${m.sets} × ${m.reps}${m.mode==='time'?' sec':''}${m.each?' / side':''}`}
