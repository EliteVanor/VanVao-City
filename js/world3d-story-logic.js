// V_104: four short stories. Pure rules and words: no DOM, no Three.js.
//
// A story is data: steps, one after another. A `talk` step is a few lines and maybe a choice, every other step is
// a job the game already has. `steps[0]` is how the neighbour asks. The last talk ends the story one of two ways,
// and each ending leaves something in the city for good (`ENDINGS`).

import { neighbourById } from './world3d-neighbours-logic.js?v=124';

export const STORY = {
  maxLines: 3, // before the player does something
  lineMax: 92, // letters: three rows on a small phone
  goM: 6, // how near a thing is found on foot
  carM: 9, // the same at the wheel, stopped
  rideM: 14,
  kerbM: 11, // from the middle of the road to the sidewalk, where they wait after a ride
  nearM: 3.6, // F at a finished place
  showM: 90, // a finished place is drawn this near
  nameM: 15, // and its name shows from here
  songM: 17, // the singer starts when you come this close, and stops past `songOffM`
  songOffM: 30,
  cash: 800, // for a story's first ending, `cashAgain` for its other one
  cashAgain: 400,
  points: 5, // hearts with the one who asked
};

/** Said to every story's first question. */
export const OFFER = [{ text: 'Để tui giúp!', yes: true }, { text: 'Để bữa khác nha', reply: 'Không sao, khi nào rảnh thì ghé tui.' }];

/**
 * talk { who, say, choice }: `who` is a neighbour, a line may ask for a flag ({ if, t }), an option may set one (`set`),
 *   answer (`reply`) and end the story (`end`).
 * dish { from }, ride { who, to }, photo { place }, cook { place, n }, sing { who }, fish {}, find { at }
 */
export const STORIES = [
  {
    id: 'pho', resident: 'bich-lien', icon: '🍲', name: 'Nồi phở của má',
    steps: [
      { do: 'talk', who: 'bich-lien', say: [
        'Má tui từng bán phở ngay phố này. Cả xóm thức dậy vì mùi nước lèo.',
        'Tờ công thức mất lâu rồi. Tui nấu lại mấy chục năm, vẫn thiếu một chút gì đó.',
        'Còn ba người nhớ tô phở của má. Bạn đi hỏi giùm tui nha?',
      ] },
      { do: 'talk', who: 'huu-phuoc', goal: 'Hỏi Hữu Phước về quán phở xưa', say: [
        'Quán má của bà Liên hả? Sáng nào tui cũng ghé, trước chuyến xe buýt đầu tiên.',
        'Nước trong veo mà thơm gừng. Gừng nướng than, vỏ cháy đen mới lấy ra.',
      ], choice: [
        { text: 'Hồi đó bác ngồi bàn nào?', set: 'ban', reply: 'Bàn sát nồi nước. Bữa nào mưa lạnh, ngồi đó ấm nhất quán.' },
        { text: 'Bác ăn mấy tô?', set: 'hai', reply: 'Hai tô. Đừng nói Ngọc Hân nghe, bị la đó.' },
      ] },
      { do: 'talk', who: 'van-lanh', goal: 'Hỏi Văn Lành về túi gia vị', say: [
        'Bà hay xin tui vải mùng, may cái túi nhỏ xíu để đựng gia vị.',
        'Hồi, quế, thảo quả. Với một miếng vỏ quýt phơi khô, bà dặn đừng nói ai.',
        'Giờ nói được rồi. Bà mà biết có người đi tìm, chắc bà cười.',
      ] },
      { do: 'talk', who: 'hong-nhung', goal: 'Hỏi Hồng Nhung chuyện rửa tô', say: [
        'Hồi nhỏ tui rửa tô cho bà, lấy tiền đi coi cải lương đó.',
        'Bà thả một con khô mực nướng vô nồi. Đúng nửa tiếng cuối thôi, lâu hơn là tanh.',
        'Đủ ba món rồi hả? Mượn bếp Phở Béo nấu thử liền đi!',
      ] },
      { do: 'cook', place: 'pho', n: 3, goal: 'Vào bếp Phở Béo, nấu 3 món', done: '🍲 Nồi nước thơm lạ lắm. Đem về cho Bích Liên nếm!' },
      { do: 'talk', who: 'bich-lien', goal: 'Đem phở về cho Bích Liên', say: [
        { if: 'ban', t: 'Gừng nướng, vỏ quýt, khô mực... Còn cái bàn sát nồi nước nữa, ông Phước nhắc hả?' },
        { if: 'hai', t: 'Gừng nướng, vỏ quýt, khô mực... Ông Phước ăn hai tô hả? Vậy là đúng quán má rồi.' },
        'Để tui húp thử một muỗng... Trời ơi. Đúng là má nấu rồi.',
        'Tìm lại được rồi, giờ mình làm gì với công thức này?',
      ], choice: [
        { text: 'Mở lại quán của má đi!', end: 'a', reply: 'Ừ! Nồi to, ghế nhựa, y như hồi đó. Tô đầu tiên là của bạn.' },
        { text: 'Chép ra cho cả phố cùng nấu', end: 'b', reply: 'Phải ha. Món ngon mà giấu là mất. Treo lên cho ai cũng đọc được.' },
      ] },
    ],
  },
  {
    id: 'nha', resident: 'minh-khang', icon: '🏠', name: 'Căn nhà trong tấm hình',
    steps: [
      { do: 'talk', who: 'minh-khang', say: [
        'Coi nè, nhà tui hồi tám tuổi. Tường vàng, cửa xanh, cây khế trước sân.',
        'Về đây tui đi hoài không thấy. Đường đổi tên, nhà đổi màu hết trơn.',
        'Tui chỉ nhớ đứng trước cửa là thấy tháp đồng hồ chợ. Bạn kiếm giùm tui được không?',
      ] },
      { do: 'photo', place: 'ben-thanh', goal: 'Chụp Chợ Bến Thành để so với hình cũ', done: '📸 Tháp đồng hồ y hệt trong hình cũ! Đem hỏi người thuộc hết địa chỉ coi.' },
      { do: 'talk', who: 'quoc-bao', goal: 'Đưa hai tấm hình cho Quốc Bảo coi', say: [
        'Đưa tui coi. Nhìn góc tháp này thì nhà phải ở phía nam chợ.',
        'Số 81 cũ! Hồi mới vô nghề, tui hay bỏ thư vô cái thùng vẽ trái khế.',
        'Giờ kế bên là tòa nhà cao nhất thành phố. Bạn chở người ta tới coi đi.',
      ] },
      { do: 'dish', from: 'hu-tieu-sg', icon: '🍜', goal: 'Mua hủ tiếu cho Minh Khang đỡ hồi hộp', done: '🍜 Hủ tiếu còn nóng. Lái xe đón Minh Khang thôi!' },
      { do: 'ride', who: 'minh-khang', to: [10.8, 488], place: 'số 81 cũ', goal: 'Lái xe đón Minh Khang', done: '🌳 Tới rồi. Minh Khang đứng nhìn hoài, lại nói chuyện đi.' },
      { do: 'talk', who: 'minh-khang', stay: true, goal: 'Nói chuyện với Minh Khang', say: [
        'Nhà không còn nữa rồi... Khoan. Cây khế! Cây khế còn kìa!',
        'Tên tui khắc trên thân cây nè. Hồi đó ngang mắt, giờ phải cúi xuống mới thấy.',
        'Mười hai năm, nó vẫn đứng đây đợi. Mình làm gì cho chỗ này đi!',
      ], choice: [
        { text: 'Dựng lại căn nhà nhỏ kế gốc khế', end: 'a', reply: 'Tường vàng, cửa xanh, nhỏ thôi cũng được. Vậy là tui có nhà để về rồi.' },
        { text: 'Treo tấm hình dưới gốc khế', end: 'b', reply: 'Thêm cái ghế nữa nha. Ai xa nhà đi ngang cũng có chỗ ngồi nhớ nhà.' },
      ] },
    ],
  },
  {
    id: 'hat', resident: 'diem-quynh', icon: '🎤', name: 'Bài hát trên xe buýt',
    steps: [
      { do: 'talk', who: 'diem-quynh', say: [
        'Có quán mời tui hát một đêm. Tui từ chối ba lần rồi.',
        'Hát một mình thì hay lắm. Thấy ba người trở lên là quên sạch lời.',
        'Lần này tui muốn thử. Bạn giúp tui bớt run được không?',
      ] },
      { do: 'dish', from: 'lantern-tea', icon: '🍵', goal: 'Lấy trà gừng ở Trà Đạo Đèn Lồng', done: '🍵 Trà gừng mật ong đây. Đem về cho Diễm Quỳnh!' },
      { do: 'talk', who: 'diem-quynh', goal: 'Đem trà cho Diễm Quỳnh', say: [
        'Ấm cổ rồi. Mà tay vẫn run nè, thấy không?',
        'Bạn có cách nào chỉ tui với?',
      ], choice: [
        { text: 'Nhìn một người thôi, đừng nhìn đám đông', set: 'mat', reply: 'Một người thôi... Vậy tui nhìn bạn nha. Đừng có cười đó!' },
        { text: 'Quên lời thì cứ la la la', set: 'la', reply: 'La la la cũng tính là hát hả? Nghe nhẹ người liền!' },
        { text: 'Run là vì bạn thương bài hát', set: 'thuong', reply: 'Ừ ha... Chưa ai nói với tui vậy hết.' },
      ] },
      { do: 'sing', who: 'diem-quynh', goal: 'Hát tập một bài với Diễm Quỳnh', done: '🎶 Hát xong một bài, hết run được nửa rồi. Giờ lấy xe đi diễn!' },
      { do: 'ride', who: 'diem-quynh', to: 'karaoke-meo', place: 'Karaoke Meo', goal: 'Lái xe đón Diễm Quỳnh đi diễn', done: '🎤 Quán đông nghẹt. Đèn sáng, nhạc lên... Hát xong rồi, lại hỏi thăm đi!' },
      { do: 'talk', who: 'diem-quynh', stay: true, goal: 'Hỏi Diễm Quỳnh hát sao rồi', say: [
        { if: 'mat', t: 'Đông quá trời, mà tui chỉ nhìn đúng một người. Là bạn đó.' },
        { if: 'la', t: 'Tui quên lời khúc hai! Tui la la la, cả quán la theo luôn!' },
        { if: 'thuong', t: 'Tay tui vẫn run. Mà lần này run vì vui.' },
        'Người ta vỗ tay, tui không bịt tai nữa. Tui đứng đó nghe hết.',
        'Giờ tui muốn hát hoài. Mà hát ở đâu ta?',
      ], choice: [
        { text: 'Dựng sân khấu nhỏ ở góc quen', end: 'a', reply: 'Có đèn, có phông luôn! Chiều tối nào tui cũng hát, bạn nhớ ghé.' },
        { text: 'Hát ở băng ghế, cho người chờ xe nghe', end: 'b', reply: 'Bài này viết trên xe buýt mà. Trưa nào tui cũng ngồi đó.' },
      ] },
    ],
  },
  {
    id: 'meo', resident: 'thao-my', icon: '🐈', name: 'Con mèo sáu tên',
    steps: [
      { do: 'talk', who: 'thao-my', say: [
        'Con Mận nhà tui dạo này tròn như cái bánh bao.',
        'Mà tui cho ăn có một chén thôi. Tui nghi nó còn nhà khác!',
        'Bạn điều tra giùm tui nha? Sáng nào nó về cũng thơm mùi bánh mì.',
      ] },
      { do: 'talk', who: 'hong-nhung', goal: 'Hỏi Hồng Nhung về con mèo cam', say: [
        'Mèo cam hả? Con Pa-Tê nhà tui chứ ai! Sáng nào cũng đợi miếng chả.',
        'Ăn xong là nó leo lên túi thư của Quốc Bảo đi mất. Bạn hỏi thử coi.',
      ] },
      { do: 'talk', who: 'quoc-bao', goal: 'Hỏi Quốc Bảo về con mèo cam', say: [
        'Suỵt, đó là Thư Ký của tui. Nó nằm trên túi thư, chó thấy là né.',
        'Tới gara Đức Thịnh là nó đòi xuống. Hình như ở đó nó có tên khác.',
      ] },
      { do: 'talk', who: 'duc-thinh', goal: 'Hỏi Đức Thịnh về con mèo cam', say: [
        'Bu-Gi! Mèo của gara đó. Nó ngủ trên nắp máy, khách phải đợi nó dậy.',
        'Có hôm nó về, người toàn mùi biển. Chắc Tấn Lộc cũng nuôi nó quá.',
      ] },
      { do: 'talk', who: 'tan-loc', goal: 'Hỏi Tấn Lộc về con mèo cam', say: [
        'Cá Cơm đó hả? Thuyền trưởng của tui mà! Bữa nay nó chưa tới, chắc dỗi rồi.',
        'Câu cho nó một con cá đi. Nghe mùi cá là nó ló mặt ra liền.',
      ] },
      { do: 'fish', goal: 'Câu một con cá cho mèo', done: '🐟 Có cá rồi! Có người mới thấy nó chạy vô công viên.' },
      { do: 'find', at: [64, 64], cat: true, goal: 'Đem cá vô công viên tìm mèo', done: '🐈 Nó ăn sạch con cá rồi lăn ra ngủ. Trên cổ có sáu cái chuông!' },
      { do: 'talk', who: 'thao-my', goal: 'Kể cho Thảo My nghe', say: [
        'Sáu cái chuông? Mận, Pa-Tê, Thư Ký, Bu-Gi, Cá Cơm... Bác Phước gọi nó là Xe Buýt nữa!',
        'Sáu nhà, sáu tên, một con mèo. Tui tưởng tui nuôi nó, hóa ra nó nuôi cả phố.',
        'Mình làm gì cho nó đi!',
      ], choice: [
        { text: 'Dựng tượng Mèo Sáu Tên trong công viên', end: 'a', reply: 'Khắc đủ sáu tên, không nhà nào giận nha!' },
        { text: 'Đóng cho nó cái nhà sáu cửa', end: 'b', reply: 'Mỗi cửa một tên! Chui cửa nào cũng là về nhà.' },
      ] },
    ],
  },
];

const BY_ID = new Map(STORIES.map((s) => [s.id, s]));
export const storyById = (id) => BY_ID.get(id) || null;
const OF_RESIDENT = new Map(STORIES.map((s) => [s.resident, s]));
export const storyOf = (residentId) => OF_RESIDENT.get(residentId) || null;

/** What each ending leaves in the city. `yaw` is where it faces, `size` how big the things are, `r` how much room they take, `act` what F does there. */
export const ENDINGS = [
  { id: 'pho-a', icon: '🍲', name: 'Phở Má Liên', at: [22, 128.4], yaw: Math.PI, size: 1.35, r: 2.2, act: 'eat', verb: 'ăn một tô phở', say: ['🍲 Nước trong, thơm gừng. No tới chiều!', '🍲 Bàn sát nồi nước, ấm nhất quán.'], told: 'Quán của má mở lại ở phố sân bóng. Tô nào của bạn cũng miễn phí.' },
  { id: 'pho-b', icon: '📋', name: 'Bảng công thức phở', at: [-41, -126.6], yaw: 0, size: 1.3, r: 1, act: 'read', verb: 'đọc công thức', say: ['📋 Gừng nướng than, túi hồi quế thảo quả, một miếng vỏ quýt khô, nửa tiếng cuối thả con khô mực nướng.'], told: 'Công thức treo trước Phở Béo, ai đi ngang cũng chép được.' },
  { id: 'nha-a', icon: '🏠', name: 'Nhà số 81 cũ', at: [18.4, 481.6], yaw: -Math.PI / 2, size: 1.5, r: 2.6, act: 'rest', verb: 'ngồi nghỉ', say: ['🏠 Tường vàng, cửa xanh. Ngồi đây mát ghê.', '🏠 Thùng thư vẽ trái khế, bữa nay có thư!'], told: 'Căn nhà vàng nhỏ đứng kế gốc khế, ngay cạnh Landmark 81.' },
  { id: 'nha-b', icon: '🖼️', name: 'Góc nhớ nhà', at: [18, 494.6], yaw: -Math.PI / 2, size: 1.35, r: 1.9, act: 'rest', verb: 'ngồi nhớ nhà', say: ['🖼️ Ai cũng dừng lại coi tấm hình.', '🖼️ Có người vừa treo thêm tấm hình của họ.'], told: 'Tấm hình cũ và cái ghế dưới gốc khế, cho ai xa nhà.' },
  { id: 'hat-a', icon: '🎤', name: 'Sân khấu Diễm Quỳnh', at: [125.9, -165], yaw: -Math.PI / 2, size: 1.3, r: 1.5, act: 'song', part: 2, song: 'chill', verb: 'nghe hát', say: ['🎤 Chưa tới giờ hát. Chiều tối ghé lại nha!'], told: 'Chiều tối, khi Diễm Quỳnh ra góc quen, bạn tới gần là nghe hát.' },
  { id: 'hat-b', icon: '🎸', name: 'Băng ghế chờ xe', at: [125.6, -143], yaw: -Math.PI / 2, size: 1.3, r: 1.3, act: 'song', part: 1, song: 'pop', verb: 'nghe hát', say: ['🎸 Chưa tới giờ hát. Đầu giờ chiều ghé lại nha!'], told: 'Đầu giờ chiều, Diễm Quỳnh hát ở băng ghế gần cổng bến tàu.' },
  { id: 'meo-a', icon: '🐈', name: 'Tượng Mèo Sáu Tên', at: [50, 78], yaw: Math.PI, size: 1.35, r: 1.8, act: 'purr', verb: 'xoa đầu mèo', say: ['🐈 Mận, Pa-Tê, Thư Ký, Bu-Gi, Cá Cơm, Xe Buýt.', '🐈 Xoa đầu tượng là thi đậu đó, Thảo My nói vậy.'], told: 'Bức tượng khắc đủ sáu tên, giữa công viên, nhìn ra hồ phun nước.' },
  { id: 'meo-b', icon: '🏡', name: 'Nhà sáu cửa', at: [-18, 246], yaw: Math.PI / 2, size: 1.4, r: 2, act: 'purr', verb: 'gọi mèo', say: ['🐈 Meo! Bữa nay nó ở cửa Thư Ký.', '🐈 Meo! Nó thò đầu ra cửa Bu-Gi.', '🐈 Meo! Nó đang ngủ ở cửa Cá Cơm.'], told: 'Căn nhà có sáu cửa, sáu tên, trước ký túc xá.' },
];
const END_BY_ID = new Map(ENDINGS.map((e) => [e.id, e]));
export const endingById = (id) => END_BY_ID.get(id) || null;

/** The star fruit tree of the old house: you see it once you are on the way there, and from then on. */
export const TREE = { story: 'nha', step: 4, at: [17.8, 488.4], size: 1.4, r: 0.8 };

// ---------- the book ----------

export const createStoryBook = () => ({ on: null, runs: new Map(), ends: new Map(), sets: new Map() });

const whole = (v, max) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? Math.min(max, v) : 0);
const flagsOf = (story) => new Set(story.steps.flatMap((s) => (s.choice || []).map((c) => c.set).filter(Boolean)));
const cleanSet = (story, list) => { const all = flagsOf(story); return Array.isArray(list) ? [...new Set(list.filter((f) => all.has(f)))] : []; };

/** A saved book, checked by type. */
export function cleanStoryBook(saved) {
  const b = createStoryBook();
  if (!saved || typeof saved !== 'object') return b;
  const own = (o, k) => (o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : null);
  for (const story of STORIES) {
    const ends = own(saved.ends, story.id);
    const ok = Array.isArray(ends) ? ['a', 'b'].filter((e) => ends.includes(e)) : [];
    // The last one seen stays last: the phone shows its words.
    if (ok.length) b.ends.set(story.id, ok.length > 1 && ends.lastIndexOf('a') > ends.lastIndexOf('b') ? ['b', 'a'] : ok);
    const set = cleanSet(story, own(saved.sets, story.id));
    if (set.length) b.sets.set(story.id, set);
    const run = own(saved.runs, story.id);
    if (run && typeof run === 'object') {
      const step = whole(run.step, story.steps.length - 1);
      if (step >= 1) b.runs.set(story.id, { step, n: whole(run.n, 99) });
    }
  }
  if (typeof saved.on === 'string' && b.runs.has(saved.on)) b.on = saved.on;
  return b;
}

export const packStoryBook = (b) => ({ on: b.on, runs: Object.fromEntries(b.runs), ends: Object.fromEntries(b.ends), sets: Object.fromEntries(b.sets) });

/** The story being played: { story, run, step } or null. */
export function activeStep(book) {
  const story = storyById(book.on);
  const run = story && book.runs.get(story.id);
  return run ? { story, run, step: story.steps[run.step] } : null;
}

export const endCount = (book) => [...book.ends.values()].reduce((n, l) => n + l.length, 0);
export const hasEnding = (book, id) => { const [s, e] = String(id).split('-'); return Boolean(book.ends.get(s)?.includes(e)); };

/** The first question may be asked: this neighbour has a story nobody has begun. */
export const canOffer = (book, residentId) => { const s = storyOf(residentId); return Boolean(s) && !book.runs.has(s.id) && !book.ends.has(s.id); };

/** Say yes, play again for the other ending, or go on with one that waits. */
export function begin(book, id) {
  if (!BY_ID.has(id)) return false;
  if (!book.runs.has(id)) {
    book.runs.set(id, { step: 1, n: 0 });
    book.sets.delete(id);
  }
  book.on = id;
  return true;
}

/** What someone says in this step, for the answers given before. */
export const linesOf = (step, set = []) => (step.say || []).filter((l) => typeof l === 'string' || set.includes(l.if)).map((l) => (typeof l === 'string' ? l : l.t));

function next(book, a) {
  a.run.step += 1;
  a.run.n = 0;
}

/** Something happened in the city: does the story wait for it? Returns null, or { n, of, done, words }. */
export function tell(book, kind, what = null) {
  const a = activeStep(book);
  if (!a || a.step.do !== kind) return null;
  const { step, run } = a;
  if (kind === 'photo' && !what.includes(step.place)) return null;
  if (kind === 'cook' && what !== step.place) return null;
  run.n += 1;
  const of = step.n || 1;
  if (run.n < of) return { n: run.n, of, done: false, words: '' };
  next(book, a);
  return { n: of, of, done: true, words: step.done };
}

/** The talk is over, with option `i` when there was a choice. Returns null (not a talk, no such option) or { reply, end, first, fresh }. */
export function answer(book, i = -1) {
  const a = activeStep(book);
  if (!a || a.step.do !== 'talk') return null;
  const { story, step } = a;
  const opt = step.choice?.[i] || null;
  if (step.choice && !opt) return null;
  if (opt?.set) book.sets.set(story.id, [...new Set([...(book.sets.get(story.id) || []), opt.set])]);
  if (!opt?.end) { next(book, a); return { reply: opt?.reply || '', end: null, first: false, fresh: false }; }
  const had = book.ends.get(story.id) || [];
  book.ends.set(story.id, [...had.filter((e) => e !== opt.end), opt.end]);
  book.runs.delete(story.id);
  book.on = null;
  return { reply: opt.reply, end: `${story.id}-${opt.end}`, first: !had.length, fresh: !had.includes(opt.end) };
}

/** The last talk you had in a story, for the phone: { who, lines } or null. */
export function lastTalk(book, id) {
  const story = storyById(id);
  const run = book.runs.get(id);
  const ends = book.ends.get(id);
  if (!story || (!run && !ends)) return null;
  const set = book.sets.get(id) || [];
  let k = (run ? run.step : story.steps.length) - 1;
  while (k > 0 && story.steps[k].do !== 'talk') k -= 1;
  const step = story.steps[k];
  const said = step.choice?.find((c) => (c.set ? set.includes(c.set) : !run && c.end === ends[ends.length - 1]));
  return { who: neighbourById(step.who).name, lines: [...linesOf(step, set), ...(said ? [`Bạn: "${said.text}"`, said.reply] : [])] };
}
