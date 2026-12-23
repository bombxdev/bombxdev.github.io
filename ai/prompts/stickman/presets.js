// Everything people pick from: characters, ghosts, places, styles, story sets.
// Add an entry here and it shows up on the page. `src: 1` = comes from the
// original guide by Sarawut Doungkamch (shown with a star).
// `art` only drives the little preview drawing, never the prompts.
window.PRESETS = {
  chars: [
    { id: 'ton', src: 1, label: 'หนุ่มออฟฟิศ', art: { hair: 'tuft', glasses: 1, top: '#9cc4e4', low: '#4a4f57', bag: 1 },
      set: { name: 'Ton', age: '28', role: 'young Thai office worker', feat: 'short messy black hair tuft, small round glasses', outfit: 'light blue shirt with rolled-up sleeves, dark grey trousers, brown messenger bag', expr: 'calm, curious, worried, surprised' } },
    { id: 'guard', src: 1, label: 'ยามกะดึก', art: { hair: 'cap', top: '#24386b', low: '#1b2747', amulet: 1 },
      set: { name: 'Ton', age: '28', role: 'night security guard', feat: 'dark circles under the eyes, small gold amulet pendant', outfit: 'navy blue security uniform and cap with a silver badge', expr: 'calm, worried, scared, shocked' } },
    { id: 'student', label: 'นักศึกษาสาว', art: { hair: 'long', clip: '#d33', top: '#ffffff', low: '#222', skirt: 1 },
      set: { name: 'Mai', age: '20', role: 'young Thai university student', feat: 'shoulder-length straight black hair, small red hair clip', outfit: 'white short-sleeved university blouse, long black pleated skirt, canvas tote bag', expr: 'cheerful, curious, worried, scared' } },
    { id: 'rider', label: 'ไรเดอร์', art: { hair: 'helmet', top: '#e87722', low: '#2b2b2b' },
      set: { name: 'Boy', age: '24', role: 'young Thai motorcycle delivery rider', feat: 'open-face white helmet, small bandage on the cheek', outfit: 'orange delivery jacket, black trousers, worn white sneakers', expr: 'tired, curious, nervous, shocked' } },
    { id: 'nurse', label: 'พยาบาลเวรดึก', art: { hair: 'nurse', top: '#f4f8fb', low: '#e3edf4', skirt: 1 },
      set: { name: 'Fon', age: '27', role: 'young Thai night-shift nurse', feat: 'black hair in a neat low bun, small white nurse cap', outfit: 'white nurse uniform dress, pale blue cardigan, small wristwatch', expr: 'calm, tired, worried, frightened' } },
    { id: 'grandma', label: 'คุณยาย', art: { hair: 'bun', top: '#efe3cc', low: '#6b4226', skirt: 1 },
      set: { name: 'Yai Im', age: '70', role: 'elderly Thai village woman', feat: 'grey hair in a small bun, gentle wrinkle lines', outfit: 'faded cream lace blouse, dark brown sarong, thin wooden cane', expr: 'gentle, thoughtful, sad, alarmed' } }
  ],
  ghosts: [
    { id: 'headless', src: 1, label: 'ยามไร้หัว', art: { head: 'none', top: '#3a4a5c', low: '#2a3544', ghost: 1 },
      set: { ghost: 'a night guard who died on duty and still walks his rounds', gRole: 'ghost security guard', gHead: 'none', gFeat: 'semi-transparent pale grey body', gOutfit: 'old faded dark security uniform', gExpr: 'standing still, leaning forward, half turned, arm slowly raised' } },
    { id: 'dancer', label: 'นางรำไร้หน้า', art: { head: 'blank', hair: 'chada', top: '#c9992e', low: '#8d2f2f', skirt: 1, ghost: 1 },
      set: { ghost: 'the seventh dancer, who never made it to her final performance', gRole: 'Thai classical dancer ghost', gHead: 'blank', gFeat: 'tall golden chada headdress, faint pale glow', gOutfit: 'faded gold traditional Thai dance costume with a deep red sash', gExpr: 'facing front, tilted left, looking down, half hidden in shadow' } },
    { id: 'lady', label: 'หญิงผมยาว', art: { hair: 'verylong', top: '#e9ece8', low: '#d6dcd6', skirt: 1, ghost: 1 },
      set: { ghost: 'a woman still waiting for someone who never came home', gRole: 'Thai woman ghost', gHead: 'normal', gFeat: 'very long straight black hair covering half the face, see-through body', gOutfit: 'plain white Thai breast cloth and long pale sarong', gExpr: 'expressionless, faint smile, sorrowful, staring' } },
    { id: 'grandpa', label: 'คุณตาโปร่งแสง', art: { hair: 'bald', top: '#d8c9a8', low: '#5d6b4f', ghost: 1 },
      set: { ghost: 'a kind old man who keeps warning travellers away from the place he died', gRole: 'elderly Thai man ghost', gHead: 'normal', gFeat: 'thin white hair on the sides, see-through glowing body', gOutfit: 'old beige round-neck shirt, green checkered loincloth', gExpr: 'calm, sad, stern, gently smiling' } }
  ],
  places: [
    { id: 'shrine', src: 1, label: 'ศาลริมทาง', set: { loc: 'a roadside spirit shrine', locD: 'small wooden spirit house on a pillar, faded garlands, red incense sticks, empty road beside tall dark trees' } },
    { id: 'booth', src: 1, label: 'ป้อมยาม', set: { loc: 'a security booth at the gate of an old building', locD: 'glass security booth, metal desk, green desk lamp, old wall clock, closed iron gate outside' } },
    { id: 'apartment', label: 'ทางเดินหอพัก', set: { loc: 'an old apartment corridor', locD: 'long narrow corridor, old teal walls, numbered wooden doors, one weak ceiling light, small window at the far end' } },
    { id: 'dance', label: 'ห้องซ้อมรำ', set: { loc: 'an old university dance practice room', locD: 'wide wooden floor, wall of tall mirrors, dusty red curtains, row of golden headdresses on a shelf' } },
    { id: 'house', label: 'เรือนไทยริมคลอง', set: { loc: 'an old Thai wooden house by a canal', locD: 'raised teak house, steep gabled roof, wooden stairs down to the dark canal, small oil lamp on the porch' } },
    { id: 'hospital', label: 'ทางเดินโรงพยาบาล', set: { loc: 'an old hospital corridor at night', locD: 'long tiled corridor, pale green walls, empty wheelchair, double swing doors, one lit nurse station' } },
    { id: 'store', label: 'ร้านสะดวกซื้อ', set: { loc: 'a small convenience store after midnight', locD: 'bright glass front, narrow snack aisles, humming drink fridges, empty dark street outside' } },
    { id: 'bus', label: 'รถเมล์เที่ยวสุดท้าย', set: { loc: 'the last city bus of the night', locD: 'old bus interior, rows of worn blue seats, hanging hand straps, wet windows with passing street lights' } }
  ],
  styles: [
    { id: 'calm', src: 1, label: 'ลึกลับ สงบ', sw: ['#2f6f73', '#d9963b', '#f4e8cf'],
      set: { palette: 'muted teal and warm amber palette with soft cream highlights', backdrop: 'softly lit old teal apartment wall with a window', style: 'Detailed gritty cartoon illustration, thick clean outlines, muted teal and warm amber palette with soft cream highlights, light mist, soft practical lighting, gentle deep shadows, calm and mysterious but not scary, no blood, no gore, vertical 9:16' } },
    { id: 'horror', src: 1, label: 'ปัจจุบัน หลอน', sw: ['#123c40', '#a9b23c', '#8c1f1f'],
      set: { palette: 'dark teal and sickly yellow-green palette with deep red accents', backdrop: 'dim old teal concrete wall', style: 'Detailed gritty cartoon illustration, dark teal and sickly yellow-green palette with deep red accents, thick fog, dim flickering fluorescent light, heavy shadows, eerie but not scary, no blood, no gore, vertical 9:16' } },
    { id: 'ancient', src: 1, label: 'อดีต ไทยโบราณ', sw: ['#7a5230', '#c98f2f', '#e8d3a2'],
      set: { palette: 'sepia, ochre and muted gold palette', backdrop: 'cracked old temple wall with faded mural paint', style: 'Styled like a faded old Thai temple mural painting, sepia, ochre and muted gold tones, cracked aged paint texture, simple round-headed stick-figure characters, no blood, no gore, vertical 9:16' } },
    { id: 'warm', src: 1, label: 'ความทรงจำอบอุ่น', sw: ['#a8622a', '#eda94a', '#fbe3b4'],
      set: { palette: 'soft warm orange and golden sepia palette', backdrop: 'sunlit old wooden wall with a window', style: 'Same detailed cartoon illustration style, soft warm orange and golden sepia tones, gentle film grain, slightly faded edges like an old memory, vertical 9:16' } }
  ],
  // story sets: one pick fills everything
  starters: [
    { id: 'office', label: 'หนุ่มออฟฟิศกับหอพักเก่า', char: 'ton', place: 'apartment', style: 'calm', set: { title: 'Room 302', genre: 'modern city', mood: 'touching' } },
    { id: 'night', label: 'ยามกะดึกกับเพื่อนร่วมเวร', char: 'guard', ghost: 'headless', place: 'booth', style: 'horror', set: { title: 'The Night Shift', genre: 'modern city', mood: 'twist' } },
    { id: 'seventh', label: 'นางรำคนที่ 7', char: 'student', ghost: 'dancer', place: 'dance', style: 'horror', set: { title: 'The 7th Dancer', genre: 'university legend', mood: 'scary' } },
    { id: 'road', label: 'ไรเดอร์กับศาลริมทาง', char: 'rider', ghost: 'grandpa', place: 'shrine', style: 'calm', set: { title: 'The Last Delivery', genre: 'modern city', mood: 'touching' } },
    { id: 'canal', label: 'เรือนไทยริมคลอง', char: 'grandma', ghost: 'lady', place: 'house', style: 'ancient', set: { title: 'The House by the Canal', genre: 'ancient Thai', mood: 'open ending' } }
  ],
  // sample action for Prompt 4B, by who is in the shot
  shots: {
    char: { act: 'The character stops walking and slowly looks back, tense shoulders, worried expression', det: 'thin mist along the floor, one weak light flickering, a long shadow behind the character', no: 'No other people visible' },
    ghost: { act: 'The ghost stands completely still at the far end, half hidden in shadow', det: 'thin mist along the floor, one weak light flickering, everything else empty', no: 'No other people visible' },
    two: { act: 'The living character looks straight ahead, unaware, while the ghost stands silently far behind', det: 'thin mist along the floor, one weak light flickering, long shadows', no: 'No other people visible' },
    none: { act: 'An old wall clock stopped at midnight fills most of the frame', det: 'dusty cracked glass, faint moonlight, a soft shadow on the wall', no: 'No people, no characters' }
  },
  // the rest of the blanks, worded so they fit any character and place
  common: {
    ghost: 'suggest one', legend: 'no', ep: '1', narrator: 'calm female voice',
    vSex: 'female', vAge: '25-30', vTex: 'calm, cool and soft', vExtra: 'subtle eerie calmness',
    cSex: 'male', cAge: 'around 40', cTex: 'soft polite voice that sounds too calm and too friendly', cSpeed: 'slow', cFeel: 'faint unsettling smile in the tone',
    shot: 'char', cam: 'medium shot',
    act: 'The character stops walking and slowly looks back, tense shoulders, worried expression', det: 'thin mist along the floor, one weak light flickering, a long shadow behind the character', no: 'No other people visible',
    keep: 'the background, the lighting, the colors, the other characters', part: 'the door number plate', chg: 'the door number plate to "302"',
    obj: 'An old yellowed paper notice taped on a wall', ink: 'faded brown ink', thai: 'ห้ามหันหลัง',
    sec: '3', mv: 'The light flickers softly, thin mist drifts slowly across the floor', st: 'The character stays completely still', vcam: 'push', focus: "the character's face", vmood: 'Slow, quiet, eerie motion'
  }
};
