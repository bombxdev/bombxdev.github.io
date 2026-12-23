// Stickman prompt page: one shared state fills every prompt template.
// Templates use {{field}}; an empty field prints its original [placeholder].
(function () {
  'use strict';
  var P = window.PRESETS, KEY = 'stickman.v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // label (Thai), ph = text inside [ ] when empty, opt = choices, en = should be English
  var F = {
    title: { l: 'ชื่อเรื่อง', ph: 'story title, e.g. The 7th Dancer' },
    genre: { l: 'แนวเรื่อง', ph: 'ancient Thai / university legend / modern city', opt: [['ancient Thai', 'ไทยโบราณ'], ['university legend', 'ตำนานมหาลัย'], ['modern city', 'เมืองปัจจุบัน']] },
    mood: { l: 'ตอนจบ', ph: 'scary / touching / twist / open ending', opt: [['scary', 'น่ากลัว'], ['touching', 'ซึ้ง'], ['twist', 'หักมุม'], ['open ending', 'ปลายเปิด']] },
    legend: { l: 'อ้างอิงตำนานจริงไหม', ph: 'yes (name the legend) / no', opt: [['no', 'ไม่อ้างอิง']], custom: 'อ้างอิง (พิมพ์ชื่อตำนาน)…', cph: 'yes (ชื่อตำนาน)' },
    ep: { l: 'ตอนที่', ph: 'episode number', opt: [['1', 'EP.1'], ['2', 'EP.2'], ['3', 'EP.3']] },
    name: { l: 'ชื่อ', ph: 'name', half: 1 },
    age: { l: 'อายุ', ph: 'age', half: 1 },
    role: { l: 'อาชีพ / บทบาท', ph: 'role, e.g. night security guard', en: 1 },
    feat: { l: 'จุดเด่น 2–3 อย่าง (ผม แว่น เครื่องประดับ)', ph: '2-3 signature features, e.g. dark circles under the eyes, small gold amulet pendant', en: 1, area: 1 },
    outfit: { l: 'ชุด', ph: 'outfit, e.g. navy blue security uniform and cap', en: 1, area: 1 },
    expr: { l: 'สีหน้า 4 แบบ', ph: '4 expressions, e.g. calm, worried, scared, shocked', en: 1 },
    ghost: { l: 'ผีคือใคร (ใช้ตอนคิดพล็อต)', ph: 'who the ghost is, or "suggest one"', area: 1 },
    gHead: { l: 'หัวและใบหน้า', opt: [['normal', 'มีหัวปกติ'], ['none', 'ไม่มีหัว'], ['blank', 'มีหัวแต่ไม่มีหน้า']], fixed: 1 },
    gRole: { l: 'บทบาท', ph: 'role, e.g. ghost security guard', en: 1 },
    gFeat: { l: 'จุดเด่น', ph: '2-3 signature features of the ghost', en: 1, area: 1 },
    gOutfit: { l: 'ชุด', ph: 'ghost outfit', en: 1, area: 1 },
    gExpr: { l: 'สีหน้าหรือท่า 4 แบบ', ph: '4 expressions or poses', en: 1 },
    loc: { l: 'สถานที่', ph: 'e.g. a roadside spirit shrine', en: 1 },
    locD: { l: 'รายละเอียดฉาก (สิ่งที่ต้องเหมือนเดิมทุกภาพ)', ph: 'location details, e.g. glass security booth, desk, lighting', en: 1, area: 1 },
    palette: { l: 'โทนสี (ใช้กับภาพต้นแบบ)', ph: 'story color palette', en: 1 },
    backdrop: { l: 'พื้นหลังภาพต้นแบบ', ph: "backdrop in the story's tone, e.g. dim old teal concrete wall", en: 1 },
    style: { l: 'บล็อกสไตล์ (วางท้ายทุกภาพ)', ph: 'story style block', en: 1, area: 5 },
    plot: { l: 'วางพล็อตของตอนนี้', ph: "paste this episode's plot", area: 4 },
    narrator: { l: 'เสียงผู้เล่า', ph: 'calm female voice / deep male voice', opt: [['calm female voice', 'หญิง เสียงนิ่ง'], ['deep male voice', 'ชาย เสียงทุ้ม']] },
    vSex: { l: 'เพศ', ph: 'female / male', opt: [['female', 'หญิง'], ['male', 'ชาย']], fixed: 1 },
    vAge: { l: 'ช่วงอายุ', ph: 'age range, e.g. 25-30' },
    vTex: { l: 'เนื้อเสียง', ph: 'voice texture, e.g. calm, cool and soft / low and slightly husky' },
    vExtra: { l: 'บุคลิกเพิ่มเติม', ph: 'extra character, e.g. subtle eerie calmness / tired night-shift tone' },
    cSex: { l: 'เพศ', ph: 'male / female', opt: [['male', 'ชาย'], ['female', 'หญิง']], fixed: 1 },
    cAge: { l: 'อายุ', ph: 'age' },
    cTex: { l: 'เนื้อเสียง', ph: 'voice texture, e.g. soft polite voice that sounds too calm and too friendly' },
    cSpeed: { l: 'ความเร็ว', ph: 'speed, e.g. slow' },
    cFeel: { l: 'อารมณ์', ph: 'feeling, e.g. faint unsettling smile in the tone' },
    shot: { l: 'ในภาพมีใคร', fixed: 1, wide: 1, opt: [['char', 'ตัวเอก'], ['ghost', 'ผี (C02)', 1], ['two', 'ตัวเอก + ผี', 1], ['none', 'ไม่มีตัวละคร (นาฬิกา ประตู ป้าย)'], ['first', 'ฉากเปล่า ภาพแรกของสถานที่']] },
    cam: { l: 'มุมกล้อง', ph: 'camera angle, e.g. close-up / side view / over-the-shoulder', opt: [['close-up', 'ระยะใกล้'], ['medium shot', 'ครึ่งตัว'], ['wide shot', 'มุมกว้าง'], ['side view', 'ด้านข้าง'], ['over-the-shoulder', 'ข้ามไหล่'], ['low angle', 'มุมเงย'], ['high angle', 'มุมกด'], ['view from behind', 'จากด้านหลัง']] },
    act: { l: 'ใครทำอะไร ท่าทาง สีหน้า', ph: 'who does what: action, pose, expression', en: 1, area: 1 },
    det: { l: 'รายละเอียดในฉาก 2–3 อย่าง', ph: '2-3 scene details', en: 1, area: 1 },
    no: { l: 'สิ่งที่ห้ามโผล่', ph: 'what must NOT appear, e.g. No face visible', en: 1 },
    keep: { l: 'สิ่งที่ต้องเหมือนเดิม', ph: 'what must stay, e.g. the background, the lighting, the colors, the other characters', en: 1, wide: 1 },
    part: { l: 'ส่วนที่จะแก้', ph: 'the part to change', en: 1 },
    chg: { l: 'แก้เป็นอะไร', ph: 'what to change and how, e.g. make the ghost guard larger and about 80% visible' },
    obj: { l: 'ของที่มีข้อความ', ph: 'object with text, e.g. An old yellowed paper notice taped on a wall', en: 1, wide: 1 },
    ink: { l: 'สีหมึก', ph: 'ink color, e.g. faded brown ink', en: 1 },
    thai: { l: 'ข้อความไทย (ไม่เกิน 4 คำ)', ph: 'Thai text' },
    sec: { l: 'ความยาว', ph: '3 or 4', opt: [['3', '3 วินาที'], ['4', '4 วินาที']], fixed: 1 },
    mv: { l: 'สิ่งที่ขยับ 1–3 อย่าง', ph: '1-3 things that move, e.g. The door slowly creaks open, the talisman paper flutters slightly', en: 1, area: 1 },
    st: { l: 'สิ่งที่อยู่นิ่ง', ph: 'what stays still, e.g. The silhouette stays completely still', en: 1 },
    vcam: { l: 'กล้อง', ph: 'still / still with a very slow push-in on (focus point)', opt: [['still', 'นิ่ง'], ['push', 'ค่อย ๆ ซูมเข้า']], fixed: 1 },
    focus: { l: 'ซูมไปที่', ph: 'focus point', en: 1 },
    vmood: { l: 'อารมณ์', ph: 'mood, e.g. Slow, quiet, eerie motion', en: 1 },
    secs: { l: 'ความยาวเสียง (วินาที)', ph: 'seconds' },
    starts: { l: 'เวลาเริ่มของแต่ละ S', ph: 'S01 0:00, S02 0:03, ...', wide: 1 },
    files: { l: 'ไฟล์ที่มี', ph: 'S01.png, S02.png, S14.mp4, ...', wide: 1 }
  };

  var TABS = [
    { id: 'char', l: 'ตัวละคร', list: 'chars', f: ['name', 'age', 'role', 'feat', 'outfit', 'expr'] },
    { id: 'ghost', l: 'ผี', list: 'ghosts', f: ['ghost', 'gHead', 'gRole', 'gFeat', 'gOutfit', 'gExpr'] },
    { id: 'place', l: 'ฉาก', list: 'places', f: ['loc', 'locD'] },
    { id: 'style', l: 'โทนภาพ', list: 'styles', f: ['style', 'palette', 'backdrop'] },
    { id: 'story', l: 'เรื่อง', f: ['title', 'genre', 'mood', 'legend', 'ep', 'narrator'] }
  ];

  var BASE = 'small black dot eyes, simple expressive mouth, ';
  var FACE = {
    normal: 'with a round white head, ' + BASE,
    none: 'with NO head at all, only an empty dark collar, ',
    blank: 'with a round white head, blank face with no eyes and no mouth, '
  };
  var CLOSE = { normal: '4 head close-ups', none: '4 upper-body close-ups', blank: '4 head close-ups' };

  // tokens built from other fields
  var D = {
    look: function () { return 'a stick-figure {{role}} ' + FACE.normal + 'thin black stick limbs, {{feat}}, {{outfit}}'; },
    gLook: function (s) { return 'a stick-figure {{gRole}} ' + FACE[s.gHead || 'normal'] + 'thin black stick limbs, {{gFeat}}, {{gOutfit}}'; },
    short: function () { return 'round white head, {{feat}}, {{outfit}}'; },
    gShort: function (s) { return { normal: 'round white head', none: 'NO head at all, only an empty dark collar', blank: 'round white head, blank face with no eyes and no mouth' }[s.gHead || 'normal'] + ', {{gFeat}}, {{gOutfit}}'; },
    vcamT: function (s) { return s.vcam === 'push' ? 'still with a very slow push-in on {{focus}}' : '{{vcam}}'; }
  };

  function sheet(look, wear, closeups, expr) {
    return 'Character reference sheet of an original cartoon character: ' + look + ', wearing ' + wear +
      '. Front view, side view, back view, plus ' + closeups + ': ' + expr +
      '. Background: {{backdrop}}. Detailed gritty cartoon illustration, {{palette}}, thick clean outlines, consistent proportions, no text, no labels, vertical 9:16';
  }

  var REF1 = 'Reference image 1 = art style, line work and color grading only.\n';
  var REFLOC = 'Reference image 2 = the exact location: copy the same {{locD}}.\n';

  // to = where to paste, post/pdf = number used in the original post / PDF
  var T = {
    p1: { n: 'Prompt 1', t: 'คิดพล็อต 3 ตอน', to: 'Gemini หรือ Claude', f: [], body:
      'Plan a short Thai ghost story for Facebook Reels with round-headed stick-figure characters, told in 3 episodes.\n\n' +
      'Title: {{title}}\nGenre: {{genre}}\nMain location: {{loc}}\nMain character: {{name}}, {{age}}, {{role}}\nThe ghost: {{ghost}}\nEnding mood: {{mood}}\nBased on a real legend: {{legend}}\n\n' +
      'Requirements\n- End every episode with a hook that makes viewers want the next one\n- Episode 3 must reveal who the ghost is, why it haunts, and how it ends\n- No blood or graphic violence; show it through shadows or cuts instead\n- Summarize each episode in 4-5 lines\n- Write the plot in Thai' },
    p2: { n: 'Prompt 2', t: 'เขียนสคริปต์เสียง 1 ตอน', to: 'Claude', f: ['ep', 'narrator', 'plot'], body:
      'Write the Thai voice-over script for {{title}} EP.{{ep}} from this plot:\n{{plot}}\n\n' +
      'Requirements\n- 60-70 seconds when narrated\n- Narrator: {{narrator}}, third-person storytelling\n- Split into lines S01, S02, ... one line = one image, 3-5 seconds each\n- Use ... where you want a pause, and end every sentence with .\n- Never end a sentence on a high-tone word such as รับ or ครับ; pick a word with a falling or low tone\n- Write numbers as words, e.g. สามศูนย์สี่\n- End with on-screen text for the next episode (not narrated)' },
    p21: { n: 'Prompt 2.1', t: 'เสียงผู้เล่า', to: 'โหมดออกแบบเสียงของ ElevenLabs หรือโปรแกรมที่ใช้', f: ['vSex', 'vAge', 'vTex', 'vExtra'], body:
      'Thai {{vSex}} narrator, age {{vAge}}, {{vTex}} voice, flat and steady tone with very little emotion, natural normal speaking pace, same pitch and volume throughout, close to the microphone, quiet room, {{vExtra}}' },
    p21b: { n: 'คำกำกับเสียง', t: 'วางที่บรรทัดแรกของสคริปต์ครั้งเดียว', to: 'ช่องสคริปต์เสียง', f: [], note: 'วงเล็บในบรรทัดนี้ไม่ต้องลบ ถ้าโปรแกรมอ่านออกเสียงมาด้วยแปลว่าไม่รองรับ ให้ลบบรรทัดนี้แล้วใช้ ... คุมจังหวะแทน', body:
      '[flat, monotone, calm, even tone, steady volume, no emotion]' },
    p21c: { n: 'เสียงตัวละคร', t: 'ถ้ามีตัวละครพูดในเรื่อง', extra: 1, to: 'โหมดออกแบบเสียง', f: ['cSex', 'cAge', 'cTex', 'cSpeed', 'cFeel'], body:
      'Thai {{cSex}}, {{cAge}}, {{cTex}}, {{cSpeed}}, {{cFeel}}' },
    p3: { n: 'Prompt 3', t: 'ตัวละครต้นแบบ (C01)', to: 'AI สร้างภาพ', f: [], edit: 'char', note: 'เก็บภาพที่ได้ไว้ชื่อ C01.png', body: function () {
      return sheet('a stick-figure {{role}} ' + FACE.normal + 'thin black stick limbs, {{feat}}', '{{outfit}}', CLOSE.normal, '{{expr}}'); } },
    p3g: { n: 'Prompt 3', t: 'ตัวละครผี (C02)', when: 'useGhost', to: 'AI สร้างภาพ', f: [], edit: 'ghost', note: 'เก็บภาพที่ได้ไว้ชื่อ C02.png', body: function (s) {
      var h = s.gHead || 'normal';
      return sheet('a stick-figure {{gRole}} ' + FACE[h] + 'thin black stick limbs, {{gFeat}}', '{{gOutfit}}', CLOSE[h], '{{gExpr}}'); } },
    style: { n: 'บล็อกสไตล์', t: 'วางท้าย Prompt ภาพทุกภาพ ห้ามแก้คำ', to: 'ท้าย Prompt ภาพ', f: [], edit: 'style', note: 'Prompt ภาพในหน้านี้ใส่ให้แล้ว คัดลอกแยกเมื่อเขียน Prompt เอง', body: '{{style}}' },
    p4a: { n: 'Prompt 4A', t: 'ภาพครบทุกซีน ให้ Claude เขียนให้', key: 1, src: 'โพสต์ต้นฉบับ: Prompt 5', to: 'Claude แชตเดียวกับที่เขียนสคริปต์', f: [], body: function (s) {
      var g = s.useGhost, loc = s.loc || s.locD;
      return 'Write one ready-to-paste English image prompt for every S in the latest script. Leave no brackets or blanks for me to fill in.\n\n' +
        "Reference codes\n- C01 = {{name}}'s character sheet (already made)\n" +
        (g ? "- C02 = the ghost's character sheet (already made)\n- C03, C04 = any other characters." : '- C02, C03 = any other characters.') +
        ' Write their character sheet prompts first: same round white head and black stick limbs, but clearly different hair and outfit\n' +
        '- L01, L02, L03 = one empty establishing shot per location, no people. Write these prompts next, using C01 as Reference image 1 for art style only\n' +
        (loc ? '- L01 must be {{loc}}: {{locD}}\n' : '') +
        "\n{{name}}'s description, use word for word every time:\n{{look}}\n" +
        (g ? "\nThe ghost's description, use word for word every time:\n{{gLook}}\n" : '') +
        '\nStyle block, paste at the end of every S and L prompt, never change a word:\n{{style}}\n\n' +
        'Every S prompt must follow this structure\nReference image 1 = art style, line work and color grading only.\nReference image 2 = the exact location: copy the same key location details.\nReference image 3 = the exact character: copy the same character features.\nScene: camera angle. Who does what, with pose and expression. 2-3 scene details. What must NOT appear. Style block.\n\n' +
        'Rules\n- Never attach more than 3 reference images\n- If no character appears, leave out Reference image 3\n- If two characters appear, use Reference images 2 and 3 for the characters and describe the location in words\n- Do not use the same camera angle more than twice in a row\n- Put any Thai text inside the image in quotation marks, 4 words at most\n\n' +
        'Start with a table: S / what we see / which files to attach as Reference image 1, 2, 3\nThen give each prompt in its own code block, labeled with its code.'; } },
    p4b: { n: 'Prompt 4B', t: 'ภาพฉากทีละภาพ', extra: 1, src: 'ต้นฉบับ: Prompt 4', to: 'AI สร้างภาพ', f: ['shot', 'cam', 'act', 'det', 'no'],
      hide: function (s) { return s.shot === 'first' ? ['act', 'cam', 'det', 'no'] : []; },
      note: function (s) { return { char: 'แนบ: Ref 1 ภาพที่โทนดีที่สุด · Ref 2 ฉาก L01 · Ref 3 ตัวละคร C01', ghost: 'แนบ: Ref 1 ภาพที่โทนดีที่สุด · Ref 2 ฉาก L01 · Ref 3 ผี C02', two: 'แนบ: Ref 1 ภาพที่โทนดีที่สุด · Ref 2 ตัวละคร C01 · Ref 3 ผี C02', none: 'แนบ: Ref 1 ภาพที่โทนดีที่สุด · Ref 2 ฉาก L01', first: 'แนบ: Ref 1 ตัวละคร C01 ใช้แค่สไตล์ · เก็บภาพที่ได้ไว้ชื่อ L01.png' }[s.shot]; },
      body: function (s) {
        var sc = '\nScene: {{cam}}. {{act}}. {{det}}. {{no}}. {{style}}';
        if (s.shot === 'first') return REF1 + '\nScene: wide shot. Empty establishing shot of {{loc}}: {{locD}}. No people, no characters. {{style}}';
        if (s.shot === 'none') return REF1 + REFLOC + sc;
        if (s.shot === 'two') return REF1 + 'Reference image 2 = the exact character: copy his/her {{short}}.\nReference image 3 = the exact ghost character: copy the same features: {{gShort}}.\n' + sc.replace('{{cam}}.', '{{cam}}. Location: {{loc}}, {{locD}}.');
        return REF1 + REFLOC + 'Reference image 3 = the exact character: ' + (s.shot === 'ghost' ? 'copy the same features: {{gShort}}' : 'copy his/her {{short}}') + '.\n' + sc; } },
    p5: { n: 'Prompt 5', t: 'แก้ภาพที่เกือบดีแล้ว', extra: 1, src: 'จากไฟล์ PDF', to: 'AI สร้างภาพ พร้อมแนบภาพที่จะแก้', f: ['keep', 'part', 'chg'], note: 'ใช้ทำฉากต่อเนื่องในสถานที่เดิมได้ มุมกล้องกับแสงจะตรงกันทุกภาพ', body:
      'Keep this image exactly as it is. Do not change {{keep}}. Preserve every pixel except {{part}}.\n\nOnly change: {{chg}}.' },
    p6: { n: 'Prompt 6', t: 'ใส่ภาษาไทยในภาพ', extra: 1, src: 'จากไฟล์ PDF', to: 'AI สร้างภาพ', f: ['obj', 'ink', 'thai'], note: 'ถ้าตัวหนังสือเพี้ยน ดูวิธีแก้ในหัวข้อ “แก้ปัญหาที่เจอบ่อย”', body:
      '{{obj}} with hand-written Thai text in {{ink}}, clearly readable, exactly: "{{thai}}". {{style}}' },
    p7a: { n: 'Prompt 7A', t: 'วิดีโอทุกช็อตสำคัญ ให้ Claude เขียนให้', key: 1, src: 'โพสต์ต้นฉบับ: Prompt 6', to: 'Claude แชตเดียวกับ Prompt 4A', f: [], note: 'แล้วนำแต่ละ Prompt ที่ได้ไปใช้กับภาพรหัส S เดียวกันใน AI สร้างวิดีโอ', body:
      'Pick the 4-5 S from the latest script that should become video. Include the opening shot, the turning point and the closing shot. Give one short reason for each.\n\nThen write one ready-to-paste English image-to-video prompt per shot, each in its own code block labeled with its S code. Leave no brackets or blanks for me to fill in.\n\nEvery prompt must state, in this order\n- 3-second video or 4-second video\n- 1-3 small things that move\n- What stays completely still\n- Camera still, or still with a very slow push-in on one named point\n- This exact ending: Slow, quiet, subtle motion, same art style, characters keep the same faces and shapes, no morphing\n\nAvoid shots that contain readable text.' },
    p7b: { n: 'Prompt 7B', t: 'วิดีโอทีละช็อต', extra: 1, src: 'จากไฟล์ PDF: Prompt 7', to: 'AI สร้างวิดีโอ พร้อมแนบภาพนิ่ง', f: ['sec', 'vcam', 'focus', 'mv', 'st', 'vmood'],
      hide: function (s) { return s.vcam === 'push' ? [] : ['focus']; }, body:
      '{{sec}}-second video. {{mv}}. {{st}}. Camera {{vcamT}}. {{vmood}}, same art style, characters keep the same faces and shapes, no morphing' },
    p8: { n: 'Prompt 8', t: 'จัดภาพให้ตรงเสียง', src: 'จากไฟล์ PDF', to: 'Claude พร้อมแนบไฟล์เสียงหรือเวลาที่จดไว้', f: ['secs', 'starts', 'files'], body:
      'Build an edit timeline for {{title}} EP.{{ep}}.\nNarration length: {{secs}}\nStart time of each S: {{starts}}\nFiles I have: {{files}}\nGive me a table: time / S / narration (first words) / image or clip / effect\nEarly shots 4-5 seconds each, speed up to 2-3 seconds near the end, close with 1-2 seconds of black screen.' }
  };

  var FIXES = [
    ['ตัวละครหน้าตาเปลี่ยนทุกภาพ', 'แนบภาพตัวละครต้นแบบทุกครั้ง และใช้คำบรรยายตัวละครชุดเดิมตรงตัว'],
    ['โทนสีหรือลายเส้นเพี้ยน', 'แนบภาพฉากที่ดีที่สุดเป็น Reference image 1 และใช้บล็อกสไตล์เดิมตรงตัว'],
    ['ภาษาไทยในภาพเพี้ยน', 'ส่งภาพกลับไปพร้อมคำสั่งนี้', 'Fix only the Thai text to exactly: "{{thai}}" — keep everything else the same'],
    ['ภาษาไทยยังเพี้ยนอยู่', 'สร้างกระดาษเปล่าด้วยคำนี้ แล้วพิมพ์ข้อความทับใน CapCut', 'blank aged paper with no text'],
    ['ตัวไร้หัวมีหัวโผล่มา', 'Negative prompt', 'head, face, hat, round head'],
    ['ตัวหันหลังกลับหันหน้ามา', 'Negative prompt', 'face, reflection, turning head'],
    ['ตัวละครห้อยของที่ไม่ควรมี', 'Negative prompt', 'amulet, necklace, chain, pendant'],
    ['ผีโปร่งแสงกลายเป็นตัวทึบ', 'เติมใน Prompt', 'ghost remains see-through the whole time'],
    ['วิดีโอขยับมากเกิน หรือหน้าบิด', 'Negative prompt', 'camera shake, fast motion, face change, extra limbs, distorted text'],
    ['คลิปยาวเกิน 75 วินาที', 'ตัดประโยคเปิดเรื่องออก แล้วเริ่มคลิปที่ฮุกเลย'],
    ['เสียงพากย์ขึ้นลงเยอะ', 'ลบคำกำกับอารมณ์อื่น เหลือแค่บรรทัด [flat, monotone…] และเพิ่ม Stability'],
    ['เสียงหยุดกึกหรือค้างสูงท้ายประโยค', 'ใส่ . ปิดประโยค เปลี่ยนคำสุดท้ายเป็นคำเสียงต่ำ หรือใส่ Fade out 0.1–0.2 วินาทีใน CapCut']
  ];

  // ---- state ---------------------------------------------------------------
  var S;
  function find(list, id) { return P[list].filter(function (x) { return x.id === id; })[0]; }
  function starterState(id) {
    var st = find('starters', id), g = st.ghost && find('ghosts', st.ghost);
    return Object.assign({}, P.common, find('chars', st.char).set, g ? g.set : { gHead: 'normal' }, find('places', st.place).set, find('styles', st.style).set, st.set,
      { useGhost: !!g, _starter: id, _chars: st.char, _ghosts: st.ghost || '', _places: st.place, _styles: st.style });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ } }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && typeof o === 'object') return o;
    } catch (e) { /* ignore broken storage */ }
    return starterState('office');
  }
  S = load();

  // ---- templates -> parts ----------------------------------------------------
  function parts(tpl) {
    if (typeof tpl === 'function') tpl = tpl(S);
    var out = [];
    tpl.split(/\{\{(\w+)\}\}/).forEach(function (x, i) {
      if (i % 2 === 0) { if (x) out.push({ s: x }); return; }
      if (D[x]) { out = out.concat(parts(D[x](S))); return; }
      var v = (S[x] || '').trim(), before = out.length && out[out.length - 1].s;
      // "Main location: a…" etc: avoid ".." when someone ends a field with a full stop
      if (v && x !== 'plot') v = v.replace(/[.\s]+$/, function (m) { return /^\.{3}/.test(m) ? m : ''; });
      if (v && before && /(^|\. |\n)$/.test(before) && /^(act|det|no|mv|st|vmood)$/.test(x)) v = v.charAt(0).toUpperCase() + v.slice(1);
      out.push(v ? { k: x, s: v } : { k: x, s: '[' + F[x].ph + ']', b: 1 });
    });
    return out;
  }
  function plain(ps) { return ps.map(function (p) { return p.s; }).join(''); }

  // ---- fields ----------------------------------------------------------------
  function field(k) {
    var f = F[k], h = '<div class="f' + (f.half ? ' half' : '') + (f.wide || f.area ? ' wide' : '') + '" data-f="' + k + '"><label><span>' + f.l + '</span>';
    if (f.opt) {
      h += '<select data-k="' + k + '">' + (f.ph ? '<option value="">— เว้นว่าง [ ] —</option>' : '') +
        f.opt.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[2] ? ' data-g' : '') + '>' + o[1] + '</option>'; }).join('') +
        (f.fixed ? '' : '<option value="__c">' + (f.custom || 'พิมพ์เอง…') + '</option>') + '</select></label>' +
        (f.fixed ? '' : '<input type="text" data-k="' + k + '" data-custom aria-label="' + f.l + ' (พิมพ์เอง)" placeholder="' + esc(f.cph || f.ph) + '" hidden>');
    } else if (f.area) {
      h += '<textarea data-k="' + k + '" rows="' + Math.max(2, f.area) + '" placeholder="' + esc(f.ph) + '"></textarea></label>';
    } else h += '<input type="text" data-k="' + k + '" placeholder="' + esc(f.ph) + '"></label>';
    return h + (f.en ? '<small class="warn" hidden>แนะนำให้พิมพ์เป็นภาษาอังกฤษ ภาพจะตรงกว่า</small>' : '') + '</div>';
  }
  function syncFields() {
    $$('[data-k]').forEach(function (el) {
      var k = el.dataset.k, v = S[k] || '', f = F[k];
      if (el.tagName === 'SELECT') {
        var known = !v || f.opt.some(function (o) { return o[0] === v; });
        el.value = known && !el.dataset.c ? v : '__c';
      } else {
        if ('custom' in el.dataset) el.hidden = $('select', el.parentNode).value !== '__c';
        if (el !== document.activeElement && el.value !== v) el.value = v;
      }
    });
    $$('.warn').forEach(function (w) { w.hidden = !/[\u0E00-\u0E7F]/.test(S[w.parentNode.dataset.f] || ''); });
    $$('option[data-g]').forEach(function (o) { o.hidden = o.disabled = !S.useGhost; });
  }

  // ---- little drawings ---------------------------------------------------------
  function figure(a, x, scale) {
    var g = '<g transform="translate(' + x + ' 0) scale(' + (scale || 1) + ')"' + (a.ghost ? ' opacity=".85" style="filter:drop-shadow(0 0 3px #e8fff6)"' : '') + ' stroke="#111" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none">';
    var hair = a.hair;
    if (hair === 'long' || hair === 'verylong') g += '<path d="M-17 -72c0-22 34-22 34 0v' + (hair === 'long' ? 20 : 44) + 'h-34z" fill="#1a1a1a"/>';
    g += '<path d="M-6 -16V-1M6 -16V-1M-10 -42L-20 -24M10 -42L20 -24"/>';
    g += a.skirt ? '<path d="M-8 -30h16l6 20h-28z" fill="' + a.low + '"/>' : '<path d="M-9 -30h18v18h-7v-9h-4v9h-7z" fill="' + a.low + '"/>';
    g += '<path d="M-9 -48h18l2 20h-22z" fill="' + a.top + '"/>';
    if (a.bag) g += '<path d="M-8 -47L12 -26M8 -27h10v9H8z" fill="#8a5a2b"/>';
    if (a.amulet) g += '<circle cy="-40" r="2" fill="#e8b923" stroke-width="1"/>';
    if (a.head === 'none') g += '<ellipse cy="-48" rx="7" ry="2.6" fill="#0a0a0a"/>';
    else {
      g += '<circle cy="-66" r="15.5" fill="#fff"/>';
      if (a.head !== 'blank') g += '<circle cx="-5" cy="-66" r="1.6" fill="#111" stroke="none"/><circle cx="6" cy="-66" r="1.6" fill="#111" stroke="none"/><path d="M-3 -58q3.500 2 7 0" stroke-width="1.8"/>';
      if (a.glasses) g += '<g stroke-width="1.4"><circle cx="-5.500" cy="-66" r="4.600"/><circle cx="6" cy="-66" r="4.600"/></g>';
      if (hair === 'tuft') g += '<path d="M-10 -78q2-9 6-5q3-8 7-2q6-4 7 6q-10-4-20 1z" fill="#1a1a1a"/>';
      if (hair === 'cap') g += '<path d="M-15 -73q0-14 15-14t15 14zM-15 -73h33" fill="#24386b"/><circle cy="-79" r="2" fill="#ddd" stroke-width="1"/>';
      if (hair === 'long' || hair === 'verylong') g += '<path d="M-16 -66q1-17 16-17t16 17q-8-11-14-11t-18 11z" fill="#1a1a1a"/>';
      if (a.clip) g += '<path d="M8 -77l5 3" stroke="' + a.clip + '" stroke-width="3.500"/>';
      if (hair === 'helmet') g += '<path d="M-17 -66q-1-20 17-20t17 20l-5-5h-24z" fill="#f3f3f3"/>';
      if (hair === 'nurse') g += '<path d="M-15 -70q2-13 15-13t15 13q-15-9-30 0z" fill="#1a1a1a"/><path d="M-8 -80l2-8h12l2 8z" fill="#fff"/>';
      if (hair === 'bun') g += '<circle cy="-85" r="5" fill="#b5b5b5"/><path d="M-15 -70q2-13 15-13t15 13q-15-9-30 0z" fill="#b5b5b5"/>';
      if (hair === 'chada') g += '<path d="M-14 -74h28l-8-10-6-20-6 20z" fill="#e0ad35"/>';
      if (hair === 'bald') g += '<path d="M-15 -64q-4-4 0-8M15 -64q4-4 0-8" stroke="#eee" stroke-width="3"/>';
    }
    return g + '</g>';
  }
  function backdrop(id, c) {
    var d = c[0], m = c[1], l = c[2], floor = '<path d="M0 104h240v31H0z" fill="#000" opacity=".28"/>';
    var s = {
      shrine: '<g fill="#000" opacity=".35"><path d="M0 0h30l10 104H0zM200 0h40v104h-48z"/></g><path d="M166 104V72h6v32z" fill="' + l + '"/><path d="M150 72h38v-18h-38zM144 55l25-20 25 20z" fill="' + m + '" stroke="#111"/><path d="M164 72V60h10v12z" fill="#111"/>',
      booth: '<path d="M130 104V34h84v70z" fill="' + l + '" opacity=".8" stroke="#111" stroke-width="3"/><path d="M124 34h96v-8h-96zM172 34v48M130 82h84" stroke="#111" stroke-width="3" fill="#111"/><circle cx="194" cy="50" r="7" fill="#fff" stroke="#111"/><path d="M194 50v-4M194 50h3" stroke="#111"/><path d="M8 104V50M24 104V50M40 104V50M56 104V50M0 58h64" stroke="#000" opacity=".5" stroke-width="3"/>',
      apartment: '<path d="M0 0l84 34v52L0 126zM240 0l-84 34v52l84 40z" fill="#000" opacity=".22"/><path d="M84 34h72v52H84z" fill="' + d + '" stroke="#111"/><path d="M106 44h28v20h-28zM120 44v20" fill="' + l + '" stroke="#111"/><path d="M24 32l26 10v52l-26 14zM216 32l-26 10v52l26 14z" fill="' + m + '" stroke="#111" opacity=".85"/><path d="M108 8h24v5h-24z" fill="' + l + '"/>',
      dance: '<path d="M44 20h40v74H44zM90 20h40v74H90zM136 20h40v74h-40z" fill="' + l + '" opacity=".55" stroke="#111"/><path d="M0 0h30q-14 50 0 104H0zM240 0h-40q14 50 0 104h40z" fill="#8c1f1f" stroke="#111"/>',
      house: '<path d="M124 78h94V48h-94zM112 50l59-36 59 36z" fill="' + m + '" stroke="#111" stroke-width="2"/><path d="M134 78v28M172 78v28M208 78v28M124 78l-20 26" stroke="#111" stroke-width="4"/><path d="M160 78V56h18v22z" fill="#111"/><circle cx="196" cy="62" r="6" fill="' + l + '"/>',
      hospital: '<path d="M0 0l80 30v56L0 126zM240 0l-80 30v56l80 40z" fill="' + l + '" opacity=".25"/><path d="M80 30h80v56H80z" fill="' + d + '" stroke="#111"/><path d="M98 42h21v44H98zM121 42h21v44h-21z" fill="' + l + '" stroke="#111"/><path d="M103 50h10v10h-10zM127 50h10v10h-10z" fill="#111"/><path d="M190 20h22v22h-22z" fill="#fff"/><path d="M201 24v14M194 31h14" stroke="#c22" stroke-width="4"/>',
      store: '<path d="M20 34h200v70H20z" fill="' + l + '" stroke="#111" stroke-width="2"/><path d="M20 18h200v16H20z" fill="' + m + '" stroke="#111" stroke-width="2"/><path d="M104 34v70M136 34v70M120 34v70" stroke="#111"/><path d="M150 52h60M150 68h60M150 84h60M30 52h64M30 68h64M30 84h64" stroke="' + d + '" stroke-width="7" stroke-dasharray="7 4"/>',
      bus: '<path d="M0 20h240v44H0z" fill="#0b1720" stroke="#111"/><path d="M60 20v44M120 20v44M180 20v44" stroke="' + l + '" stroke-width="5"/><g fill="' + m + '"><circle cx="30" cy="38" r="5"/><circle cx="92" cy="32" r="4"/><circle cx="150" cy="42" r="6"/><circle cx="212" cy="34" r="4"/></g><path d="M20 104V76h30v28zM190 104V76h30v28z" fill="#2c5a9c" stroke="#111"/><path d="M0 8h240M40 8v12M100 8v12M160 8v12M210 8v12" stroke="#ddd" stroke-width="2"/>'
    }[id] || '<path d="M80 20h80v54H80zM120 20v54M80 47h80" fill="' + l + '" opacity=".5" stroke="#111"/>';
    return '<rect width="240" height="135" fill="' + d + '"/><rect width="240" height="135" fill="' + m + '" opacity=".18"/>' + s + floor;
  }
  function svg(inner, vb) { return '<svg viewBox="' + vb + '" aria-hidden="true">' + inner + '</svg>'; }
  function stage() {
    var st = find('styles', S._styles), ch = find('chars', S._chars), gh = S.useGhost && find('ghosts', S._ghosts);
    var g = backdrop(S._places, st ? st.sw : ['#808080', '#a0a0a0', '#dcdcdc']);
    if (gh) g += figure(gh.art, 160, 1.02);
    g += figure(ch ? ch.art : { top: '#fff', low: '#ccc' }, gh ? 78 : 100, 1.02);
    $('#stage').innerHTML = '<svg viewBox="0 0 240 135" role="img" aria-label="ภาพร่างตัวละครกับฉากที่เลือก">' + g.replace(/<g transform="translate\((\d+) 0\)/g, '<g transform="translate($1 124)') + '</svg>';
  }
  function thumb(list, x) {
    if (list === 'places') return svg(backdrop(x.id, (find('styles', S._styles) || P.styles[0]).sw), '0 0 240 135');
    if (list === 'styles') return svg(x.sw.map(function (c, i) { return '<rect x="' + i * 80 + '" width="80" height="135" fill="' + c + '"/>'; }).join(''), '0 0 240 135');
    return svg(figure(x.art, 0), '-32 -108 64 112');
  }

  // ---- render --------------------------------------------------------------------
  var tab = 'char';
  function buildSetup() {
    $('#starter').innerHTML = '<option value="">กำหนดเอง</option>' + P.starters.map(function (s) { return '<option value="' + s.id + '">' + s.label + '</option>'; }).join('');
    $('#tabs').innerHTML = TABS.map(function (t) { return '<button type="button" role="tab" id="tab-' + t.id + '" aria-controls="panel-' + t.id + '" data-tab="' + t.id + '">' + t.l + '</button>'; }).join('');
    $('#panels').innerHTML = TABS.map(function (t) {
      return '<div class="panel" role="tabpanel" id="panel-' + t.id + '" aria-labelledby="tab-' + t.id + '">' +
        (t.id === 'ghost' ? '<label class="tgl"><input type="checkbox" id="useGhost"> ออกแบบหน้าตาผีเป็นตัวละคร C02</label>' : '') +
        (t.list ? '<div class="tiles ' + t.list + '" data-list="' + t.list + '"></div>' : '') +
        '<div class="fields">' + t.f.map(field).join('') + '</div></div>';
    }).join('');
  }
  function renderSetup() {
    $('#starter').value = S._starter || '';
    $('#useGhost').checked = !!S.useGhost;
    $$('[data-f^=g]').forEach(function (e) { if (/^g[A-Z]/.test(e.dataset.f)) e.hidden = !S.useGhost; });
    $$('[data-tab]').forEach(function (b) { var on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#panel-' + b.dataset.tab).hidden = !on; });
    $$('.tiles').forEach(function (d) {
      var list = d.dataset.list, focus = d.contains(document.activeElement) && document.activeElement.dataset.id;
      d.innerHTML = P[list].map(function (x) {
        return '<button type="button" class="tile" data-id="' + x.id + '" aria-pressed="' + (S['_' + list] === x.id && (list !== 'ghosts' || !!S.useGhost)) + '">' + thumb(list, x) + '<span>' + (x.src ? '★ ' : '') + x.label + '</span></button>';
      }).join('');
      if (focus) $('[data-id="' + focus + '"]', d).focus();
    });
    stage();
  }
  function buildPrompts() {
    $$('[data-prompt]').forEach(function (el) {
      var id = el.dataset.prompt, t = T[id];
      var head = '<b class="pn">' + t.n + '</b> <span>' + t.t + '</span>' + (t.key ? '<em class="tag">แนะนำ</em>' : '') + (t.extra ? '<em class="tag opt">เสริม</em>' : '');
      var body = '<p class="to"><b>วางใน</b> ' + t.to + (t.src ? ' <span class="muted">· ' + t.src + '</span>' : '') + '</p>' +
        (t.f.length ? '<div class="fields">' + t.f.map(field).join('') + '</div>' : '') +
        '<p class="note" hidden></p>' +
        '<div class="ptext" tabindex="0" aria-label="ข้อความ ' + t.n + '"></div>' +
        '<div class="pact"><button type="button" class="chip primary" data-copy="' + id + '">คัดลอก Prompt</button>' +
        '<button type="button" class="chip" data-fill="' + id + '" hidden>คัดลอก + ให้ Claude เติม [ ] ให้</button>' +
        (t.edit ? '<button type="button" class="chip" data-goto="' + t.edit + '">เปลี่ยน' + ({ char: 'ตัวละคร', ghost: 'ผี', style: 'โทนภาพ' })[t.edit] + '</button>' : '') +
        '<span class="left" aria-live="polite"></span></div>';
      el.className = 'prompt';
      el.id = id;
      el.innerHTML = t.extra ? '<details><summary>' + head + '</summary><div class="pbody">' + body + '</div></details>' : '<h3>' + head + '</h3><div class="pbody">' + body + '</div>';
    });
    $('#fixes').innerHTML = FIXES.map(function (f, i) {
      return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + (f[2] ? '<span class="neg"><code data-fixt="' + i + '"></code><button type="button" class="chip" data-fix="' + i + '" aria-label="คัดลอกวิธีแก้ ' + f[0] + '">คัดลอก</button></span>' : '') + '</dd></div>';
    }).join('');
  }
  function renderPrompts() {
    $$('[data-prompt]').forEach(function (el) {
      var t = T[el.dataset.prompt];
      if (t.when) el.hidden = !S[t.when];
      var ps = parts(t.body), blanks = ps.filter(function (p) { return p.b; }).length;
      $('.ptext', el).innerHTML = ps.map(function (p) {
        return p.k ? '<mark class="v' + (p.b ? ' blank' : '') + '" data-ed="' + p.k + '" title="กดเพื่อแก้: ' + esc(F[p.k].l) + '">' + esc(p.s) + '</mark>' : esc(p.s);
      }).join('');
      $('[data-fill]', el).hidden = !blanks;
      $('.left', el).textContent = blanks ? 'เหลือ ' + blanks + ' ช่องที่ยังไม่ได้เติม' : '';
      var n = typeof t.note === 'function' ? t.note(S) : t.note, ne = $('.note', el);
      ne.hidden = !n; ne.textContent = n || '';
      var hide = t.hide ? t.hide(S) : [];
      t.f.forEach(function (k) { $('[data-f="' + k + '"]', el).hidden = hide.indexOf(k) >= 0; });
    });
    $$('[data-fixt]').forEach(function (c) { c.textContent = plain(parts(FIXES[c.dataset.fixt][2])); });
  }
  function update() {
    if (!S.useGhost && (S.shot === 'ghost' || S.shot === 'two')) { swapShot(S.shot, 'char'); S.shot = 'char'; }
    if (!S.shot) S.shot = 'char';
    syncFields(); renderSetup(); renderPrompts(); save();
  }

  // ---- events ----------------------------------------------------------------------
  var OWNER = {};   // editing a preset's text by hand leaves the tile picked but drops the story-set name
  TABS.forEach(function (t) { t.f.forEach(function (k) { OWNER[k] = 1; }); });
  function setField(k, v) {
    if (k === 'shot') swapShot(S.shot, v);
    S[k] = v;
    if (OWNER[k]) S._starter = '';
    if (k === 'narrator') {
      if (/female/.test(v)) { S.vSex = 'female'; S.vTex = 'calm, cool and soft'; }
      else if (/male/.test(v)) { S.vSex = 'male'; S.vTex = 'low and slightly husky'; }
    }
    update();
  }
  document.addEventListener('input', function (e) {
    var el = e.target, k = el.dataset && el.dataset.k;
    if (!k || el.tagName === 'SELECT') return;
    setField(k, el.value);
  });
  document.addEventListener('change', function (e) {
    var el = e.target, k = el.dataset && el.dataset.k;
    if (el.id === 'starter') { if (el.value) { S = Object.assign({}, starterState(el.value), { plot: S.plot || '' }); clearCustom(); update(); } return; }
    if (el.id === 'useGhost') {
      S.useGhost = el.checked; S._starter = '';
      if (el.checked && !S.gRole) { Object.assign(S, P.ghosts[0].set); S._ghosts = P.ghosts[0].id; }
      return update();
    }
    if (!k || el.tagName !== 'SELECT') return;
    if (el.value === '__c') {
      $$('select[data-k="' + k + '"]').forEach(function (s) { s.dataset.c = '1'; });
      setField(k, '');
      $('input', el.closest('.f')).focus();
    } else {
      $$('select[data-k="' + k + '"]').forEach(function (s) { delete s.dataset.c; });
      setField(k, el.value);
    }
  });
  // switching who is in the shot swaps the sample action, unless it was rewritten by hand
  function swapShot(from, to) {
    var a = P.shots[from], b = P.shots[to];
    if (a && b) Object.keys(b).forEach(function (k) { if (S[k] === a[k]) S[k] = b[k]; });
  }
  function clearCustom() { $$('select[data-c]').forEach(function (s) { delete s.dataset.c; }); }

  var small = window.matchMedia('(max-width: 900px)');
  function openSheet(on) {
    document.body.classList.toggle('sheet', on);
    if (on) $('#setupClose').focus(); else if (small.matches) $('#openSetup').focus({ preventScroll: true });
  }
  function goField(k, card) {
    var el = card && $$('[data-k="' + k + '"]', card).filter(function (e) { return !e.hidden && e.offsetParent; })[0];
    if (!el) {
      TABS.forEach(function (t) { if (t.f.indexOf(k) >= 0) tab = t.id; });
      renderSetup();
      if (small.matches) openSheet(true);
      el = $$('#panels [data-k="' + k + '"]').filter(function (e) { return !e.hidden; }).pop();
    }
    if (el) { el.focus(); if (el.select) el.select(); }
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button, mark[data-ed]');
    if (!b) return;
    var d = b.dataset;
    if (d.ed) { if (!String(window.getSelection())) goField(d.ed, b.closest('.prompt')); }
    else if (d.tab) { tab = d.tab; renderSetup(); }
    else if (d.goto) { tab = d.goto; renderSetup(); if (small.matches) openSheet(true); else $('[data-tab="' + tab + '"]').focus(); }
    else if (d.id) {
      var list = b.parentNode.dataset.list;
      Object.assign(S, find(list, d.id).set); S['_' + list] = d.id; S._starter = '';
      if (list === 'ghosts') S.useGhost = true;
      update();
    }
    else if (d.copy) { var ps = parts(T[d.copy].body), n = ps.filter(function (p) { return p.b; }).length; copy(plain(ps), n ? 'คัดลอกแล้ว แต่ยังเหลือ [ ] ' + n + ' ช่องที่ต้องเติม' : 'คัดลอก ' + T[d.copy].n + ' แล้ว', b); }
    else if (d.fill) copy('ใช้ Prompt นี้ แล้วแก้เฉพาะในวงเล็บ [ ] ให้ตรงกับพล็อตที่มี ห้ามปรับโครงสร้างพื้นฐานของ Prompt\n\n' + plain(parts(T[d.fill].body)), 'คัดลอกแล้ว วางในแชต Claude ที่มีพล็อตอยู่', b);
    else if (d.fix) copy(plain(parts(FIXES[d.fix][2])), 'คัดลอกแล้ว', b);
    else if (d.step) { openSheet(false); $('#' + d.step).scrollIntoView(); }
    else if (b.id === 'openSetup') { if (small.matches) openSheet(!document.body.classList.contains('sheet')); else { $('#setup').scrollIntoView(); $('[data-tab="' + tab + '"]').focus({ preventScroll: true }); } }
    else if (b.id === 'setupClose') openSheet(false);
    else if (b.id === 'setupDone') { openSheet(false); $('#s1').scrollIntoView(); }
    else if (b.id === 'clearAll') {
      var old = S;
      S = { shot: 'char', gHead: 'normal' }; clearCustom(); update();
      toast('เว้นว่างทุกช่องแล้ว', function () { S = old; update(); });
    }
  });
  $('#tabs').addEventListener('keydown', function (e) {
    var i = TABS.map(function (t) { return t.id; }).indexOf(tab), n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!n) return;
    tab = TABS[(i + n + TABS.length) % TABS.length].id; renderSetup(); $('[data-tab="' + tab + '"]').focus();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('sheet')) openSheet(false); });

  function copy(text, msg, btn) {
    var ok = function () {
      toast(msg);
      if (!btn.dataset.l) btn.dataset.l = btn.textContent;
      btn.textContent = '✓ คัดลอกแล้ว'; clearTimeout(btn._t);
      btn._t = setTimeout(function () { btn.textContent = btn.dataset.l; }, 1800);
    };
    var old = function () {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.appendChild(ta); ta.select();
      var done = false;
      try { done = document.execCommand('copy'); } catch (err) { /* handled below */ }
      ta.remove();
      if (done) ok(); else toast('คัดลอกอัตโนมัติไม่ได้ ลากเลือกข้อความแล้วคัดลอกเอง');
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, old); else old();
  }
  var tt;
  function toast(m, undo) {
    var el = $('#toast');
    el.textContent = m; el.hidden = false;
    if (undo) { var u = document.createElement('button'); u.type = 'button'; u.className = 'chip'; u.textContent = 'เลิกทำ'; u.onclick = function () { undo(); el.hidden = true; }; el.appendChild(u); }
    clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, undo ? 7000 : 2600);
  }

  // ---- step bar -----------------------------------------------------------------------
  var STEPS = [['s1', '1', 'พล็อต'], ['s2', '2', 'สคริปต์'], ['s3', '3', 'เสียง'], ['s4', '4', 'ตัวละคร'], ['s5', '5', 'ภาพ'], ['s6', '6', 'วิดีโอ'], ['s7', '7', 'ตัดต่อ'], ['fix', '?', 'แก้ปัญหา']];
  $('#stepNav').innerHTML = STEPS.map(function (s) { return '<button type="button" class="tb-task" data-step="' + s[0] + '" aria-label="' + (s[1] === '?' ? '' : 'ขั้นที่ ' + s[1] + ' ') + s[2] + '"><b>' + s[1] + '</b><span class="tb-tl">' + s[2] + '</span></button>'; }).join('');
  function mark() {
    var cur = '';
    STEPS.forEach(function (s) { if ($('#' + s[0]).getBoundingClientRect().top < innerHeight * 0.4) cur = s[0]; });
    $$('[data-step]').forEach(function (b) { var on = b.dataset.step === cur; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  }
  addEventListener('scroll', mark, { passive: true });

  buildSetup(); buildPrompts(); update(); mark();
  if (window.aiStats) window.aiStats.view('prompts/stickman', 'Stickman prompts');
})();
