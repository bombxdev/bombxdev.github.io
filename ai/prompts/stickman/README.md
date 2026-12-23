# Stickman prompts (`/ai/prompts/stickman/`)

หน้าแจก Prompt ทำคลิปเล่าเรื่องผีตัว Stick: เลือกตัวละคร / ผี / ฉาก / โทนภาพครั้งเดียว ทุก Prompt เปลี่ยนตาม แล้วกดคัดลอก

**เครดิต**: Prompt และวิธีทำต้นฉบับโดย [Sarawut Doungkamch](https://www.facebook.com/groups/2214946398974915/user/100049082420106/)
จาก [โพสต์บน Facebook](https://www.facebook.com/photo/?fbid=1746670906978973) และไฟล์ PDF ที่แนบมากับโพสต์

- `example-*.webp`: ภาพตัวอย่างโดย Sarawut Doungkamch ตัดจากภาพที่โพสต์บน Facebook
- เพิ่มตัวละคร ผี ฉาก โทนภาพ หรือชุดเรื่อง: แก้ `presets.js` (`src: 1` = มาจากต้นฉบับ แสดง ★)
- ข้อความ Prompt: ตัวแปร `T` ใน `stickman.js` ใช้ `{{field}}` แทนช่อง ถ้าว่างจะแสดง `[คำใบ้เดิม]`
- เลข Prompt ยึดตาม PDF; 4A และ 7A คือ Prompt 5 และ 6 ในโพสต์ (ให้ Claude เขียนครบทุกซีน)
- ค่าที่ผู้ใช้กรอกเก็บใน localStorage ของเบราว์เซอร์นั้น (`stickman.v1`)
- แก้ไฟล์ js/css แล้วเพิ่มเลข `?v=` ใน `index.html`
