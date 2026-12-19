# Tiny Town 🏘️

**พิมพ์ชื่อย่าน วางผัง แล้วดูเมืองจิ๋วมีชีวิตบนเว็บ**

An open-source skill for building animated Three.js dioramas from a sketch or local GeoJSON. Made by [keaykub.dev](https://keaykub.dev) after [EP72](https://www.instagram.com/reel/DhFN6zxCasi/).

![โมเดลริมน้ำจันทบูรใน Tiny Town มีบ้านแถว วัด ตลาด และโบสถ์หอคู่](assets/preview.jpg)

[โหลดจันทบุรีไปเปิดเล่น](https://github.com/keaykub/tiny-town/releases/latest/download/chanthaboon.html) · [คลิปพาชม 19 วินาที](https://github.com/keaykub/tiny-town/releases/latest/download/tiny-town-tour.mp4) · [English quick start](#english-quick-start)

ดาวน์โหลดไฟล์ HTML แล้วเปิดใน Chrome หรือเบราว์เซอร์ที่รองรับ WebGL ได้เลย ใช้เมาส์ลากเพื่อหมุน หมุนล้อเพื่อซูม กด Shift แล้วลากเพื่อเลื่อน บนมือถือใช้สองนิ้วเลื่อนหรือบีบขยาย กด **Tour** เพื่อพาชม **Dusk** เพื่อเปิดไฟยามเย็น หรือ **H** เพื่อซ่อนเมนูก่อนอัดคลิป

## ติดตั้งสกิล

เปิดเทอร์มินัลในโปรเจกต์ที่อยากทำเมือง ใช้ Node.js 20 ขึ้นไป แล้วเลือกคำสั่งตามเครื่องมือที่ใช้

**Codex**

```sh
npx skills add keaykub/tiny-town --skill tiny-town -a codex
```

**Claude Code**

```sh
npx skills add keaykub/tiny-town --skill tiny-town -a claude-code
```

เปิดแชตใหม่แล้วลองสั่ง ตัวอย่างสำหรับ Codex ใช้ `$tiny-town` และ Claude Code ใช้ `/tiny-town`

> $tiny-town ช่วยทำย่านตลาดเช้าริมคลอง มีสะพานสองแห่ง บ้านไม้หลังคาเขียว แผงผลไม้กับเรือวิ่ง พากล้องจากมุมกว้างลงไปดูคนเดินตลาด ขอไฟล์เว็บกับผังที่แก้ต่อได้

> /tiny-town ใช้ไฟล์ district.geojson วางถนนกับคลองตามแนวจริง ให้จุดแรกของทัวร์เป็นตลาด แล้วไปวัดตอนเย็น บอกด้วยว่าส่วนไหนของเมืองแต่งเพิ่ม

## ลองเองโดยไม่ต้องเปิด AI

```sh
git clone https://github.com/keaykub/tiny-town.git
cd tiny-town
node scripts/build.mjs demo town.html
```

เปิด `town.html` ได้เลย ถ้าอยากออกแบบเอง เริ่มด้วย `node scripts/build.mjs demo plan.json` แล้วแก้ชื่อ ผัง สีหลังคา และตำแหน่งอาคารใน `plan.json` ก่อนรัน `node scripts/build.mjs plan.json my-town.html` เลือกชื่อไฟล์ใหม่ทุกครั้งเพื่อเก็บงานเดิมไว้

ถ้ามี GeoJSON ลองใช้ตัวอย่างคลองสมมติก่อน

```sh
node scripts/build.mjs assets/garden.geojson canal.json
node scripts/build.mjs canal.json canal.html
```

- [ผังเมืองและรูปแบบ GeoJSON](references/layout.md) รองรับแนวถนนและลำน้ำแบบเส้น รวมถึงจุดตลาด วัด และโบสถ์
- [ปรับโมเดล การเคลื่อนไหว และกล้อง](references/scene.md) มีวิธีทำช็อตแนวตั้งและกำหนดเวลาทีละเฟรม
- [คำสั่งที่ AI อ่าน](SKILL.md) และ [ผังจันทบุรี](assets/chanthaboon.json)

ตัวอย่างจันทบุรีเป็นผังวาดย่อที่เขียนขึ้นใหม่สำหรับสกิลนี้ บ้านกับต้นไม้สร้างตาม seed รถ คน และเรือเคลื่อนที่เป็นรอบ การจราจรเป็นภาพจำลอง รถอาจวิ่งตัดกันที่ทางแยก ถ้าต้องการถนนตรงกับพื้นที่จริงให้แนบข้อมูลแผนที่พร้อมเครดิตแหล่งที่มา

## English quick start

Install with either command above, start a new session and ask `$tiny-town` or `/tiny-town` to build a place. For example, “Make a canal neighborhood with teal roofs and a fruit market. Give me the editable plan and an offline HTML tour.”

The CLI needs Node.js 20+ and no npm install. Run `node scripts/build.mjs demo town.html` in the cloned repository. Open the file locally. Drag to orbit, Shift-drag to pan, wheel or pinch to zoom. Select Tour, Dusk or Pause. Press H to hide the controls. Append `?tour&clean` to the page URL to start filming.

HTML builds fetch the SHA-256-checked Three.js 0.160.1 module from jsDelivr. For offline builds, pass an unmodified local copy of `three@0.160.1/build/three.module.min.js` as the third argument. The HTML includes the engine, town data and licenses. JSON conversion is fully offline. Run `node --test` for the layout tests.

Both examples are illustrative. Traffic is decorative and independent on each road. The importer accepts local centerlines and landmark points. Bring your own geographic data for real street alignment and check the required attribution before distributing it.

## License

[MIT](LICENSE) © keaykub · [Three.js license](assets/three-LICENSE.txt). Source map data and external assets retain their own terms.
