# NUKTA Academic

**Roman Urdu guide · Installation, live demo aur viva · 28 December 2026**

## 1. Pehli dafa NUKTA kaise chalayein

NUKTA aap ke lecture se zaroori jumlay chunta hai. Aap apne waqt ke mutabiq summary bana sakte hain, quiz de sakte hain, flashcards se revision kar sakte hain aur saved summary ki MP3 sun sakte hain.

### App shuru karein

1. ZIP par right-click karke **Extract All** karein. Windows par Python 3.15 aur Node.js 24 ke saath is project ko test kiya gaya hai.
2. Extract kiye hue folder mein **START_NUKTA.bat** par double-click karein. Pehli dafa internet on rakhein. Packages install hone mein chand minute lag sakte hain.
3. Jab window mein **NUKTA Academic ready** likha aaye, browser khul jayega. Agar khud na khule to wahi address browser mein likhein. Aam tor par yeh `http://127.0.0.1:8765` hai.
4. **Sign up** par click karein. Apna naam, email aur kam az kam 8 characters ka password dein. Password ki had 72 UTF-8 bytes hai. Recovery code ko password manager mein mehfooz karke **I’ve saved my code** dabayein. Agli dafa isi folder se **Log in** karein.
5. **Dashboard** par aap ko apni recent files aur saved summaries milengi. Upar chaand ya sooraj ka button theme badalta hai. Kaam khatam ho to **Log out** dabayein. Sirf apne computer par **Remember me for 30 days** use karein.

### Agar password yaad na rahe

**Forgot password?** khol kar email, apna recovery code aur naya password do baar dein. **Reset password** ke baad naya code sambhalein. Purana code aur pehle ke sessions khatam ho jayenge. Dobara login karein.

Purane account mein login ho raha hai to **Recovery code** se apna maujooda password de kar code banayein. Agar dono cheezein kho gayi hain to [Windows administrator](RECOVERY.md) pehchan ki tasdeeq ke baad 15 minute ka code de sakta hai. Sirf email kaafi nahi hai.

### Pehla lecture upload karein

1. **Upload documents** dabayein. **New notebook** mein title `Applied ML` likhein. **Create notebook** dabayein aur phir notebook ke naam par click karein.
2. **Drop files here or browse** se `examples/Foundations.txt` chunein. **Keep filenames and extracted text** wala box tick karein. **Import sources** dabayein.
3. **Imported** aane par **Dismiss** karein. File ke naam par click karne se text khulta hai. Summary ke liye file ke saath wala box tick karke **Prepare summary** dabayein.

### Agar connection na bane

Kaali window khuli rakhein. Purana browser tab band karke isi window ka address kholein. Agar port pehle se chal raha ho to NUKTA doosra port chun leti hai. App band karne ke liye us window mein **Ctrl+C** dabayein.

**Sahi password phir bhi reject ho raha hai?** Login page ka **Local workspace** code kaali window se milayein. Har folder mein alag database ho sakta hai. Nayi ZIP mein purana account khud nahi aata. Pehle us folder se app chalayein jahan account banaya tha. Email ke shuru aur aakhir ki spaces hata di jati hain. Password ki har space aur capital letter ki ahmiyat hai. Password kisi ko na bhejein. Agar account verify ho jaye magar session na chale to browser mein local cookies allow karein.

PDF, DOCX, PPTX, TXT, Markdown aur CSV files chalti hain. Har file 10 MiB tak ho. App PDF ke pages, slides ya paragraphs ko alag rakhti hai taake adaptive summary ka har jumla asal lecture mein dhoond sakein.

**Yaad rakhein** — Notebook ek subject ki files ka folder hai. SQLite mein file ka naam aur nikala hua text save hota hai. Apni `.env` aur `notes.db` files GitHub par upload na karein.

## 2. Lecture se revision tak

### File ke baghair text paste karein

**AI Summarizer** kholein. Agar pehle se file nazar aa rahi hai to **Change source** karein. **Or paste text** mein notes likhein aur **Preview text** dabayein. Saaf text dekh kar **Edit pasted text** se ghalti dur kar sakte hain. Is se notebook mein file save nahi hoti. Agar isi material par quiz dena ho to text ko TXT file mein rakh kar notebook mein import karein.

**My Documents** mein notebook ke saamne **Edit** se naam ya subject badlein. **Archive notebook** purani notebook ko aam list se hata deta hai. **Archived only** usay dobara dikhata hai. File ya notebook delete karne se pehle backup bana lein. Us se judi practice aur cards bhi hat sakte hain.

### Standard Summary

**AI Summarizer** mein **Standard Summary** aur phir **Short**, **Medium** ya **Long** chunein. **Bullet Points** mein list aur **Structured Headings** mein headings milti hain. **Generate Summary** dabayein. Neeche **Key Terms** aur **Important Points** bhi dekhein. **Compare with source** mein asal jumlay se naam, numbers aur sharaait milayein.

**Save Summary** se note history mein jata hai. **Dashboard** ya **AI Summarizer** ke neeche **Saved summaries** mein title dhoondein. **Rename** se naam badal sakte hain. Save hone ke baad comparison ke liye asal text ke pehle 500 characters tak rakhe jate hain. **Export** mein **PDF**, **DOCX** ya **TXT** dabayein. File ko Downloads se khol kar check kar lein. Export ke liye pehle save karna zaroori nahi.

TF-IDF mein TF batata hai ke lafz ek jumlay mein kitni baar aaya. IDF dekhta hai ke woh kitne jumlon mein phaila hua hai. Jo lafz lagbhag har jumlay mein ho us ka IDF kam hota hai. NUKTA baar baar aane wale topics, title aur jumlay ki lambai ko bhi dekhta hai. Milte-julte jumlay kam karta hai aur chune hue jumlay asal tarteeb mein dikhata hai.

### Smart Adaptive Summary

Agar kam waqt ho to **Smart Adaptive Summary** chunein. Parhne ka waqt aur apna zaroori topic likhein. Dono summaries mein dekhein ke kaun se jumlay chune gaye hain. Jumlay ke neeche file aur paragraph ke naam par click karne se asal text khul jata hai. Agle safhay par is ki misaal hai.

### Quiz kaise dein

**Study Tools** mein lecture select karein, save karne ki ijazat dein aur **Generate MCQ quiz** dabayein. Har jawab ke baad **Submit answer** karein. Aakhir mein score aur asal jumla dekhein. Algorithm definition mein se term hata kar baqi terms ko options banata hai. Kam az kam do alag definitions chahiye.

### Flashcards se revision

Flashcard ke samne term aur peechhe source ka jumla hota hai. **Flashcards** mein **Generate cards from** se lecture ya saved summary chunein. **Add cards** dabayein. Apna sawal banane ke liye **Create a card** mein **Front** aur **Back** likh kar **Save card** karein.

**Review due cards** mein pehle khud jawab sochein. Card palat kar jawab dekhein. **Again** se card aaj hi dobara due hota hai. **Hard**, **Good** aur **Easy** kamyab reviews hain. Modified SM-2 mein pehli do kamyab reviews ke baad waqfa 1 din aur phir 6 din hota hai. Phir pichlay waqfay aur ease se agli tareekh nikalti hai.

### MP3 kaise banayein

**Audio Notes** mein 6,000 characters tak ki saved summary chunein. **Generate MP3** dabayein, play karein aur **Download MP3** se file rakh lein. Windows ki English voice text parhti hai. FFmpeg MP3 banata hai. App dobara decode karke awaaz aur duration check karti hai. Agar voice ya encoder ka test fail ho to tab chhup jata hai.

## 3. Smart Adaptive Summary samjhein

**Asal contribution** — Student ke paas kitna waqt hai aur kaun sa topic zaroori hai, in dono ko dekh kar source se jumlay chunna. Is algorithm ka code `backend/app/adaptive.py` mein hai.

### Viva mein yeh misaal chalayein

1. **Foundations.txt** select karke **Prepare summary** aur phir **Smart Adaptive Summary** chunein.
2. **Study minutes** mein `0.2` aur **Topic 1** mein `Classification` likhein. **Important for my course** tick karein. Agar kisi topic mein mushkil hai to **I need to review this** use kar sakte hain.
3. **Generate adaptive summary** dabayein. Dono columns dekhein. Is misaal mein dono mein 40 alfaaz hain. Baseline mein Classification ki definition reh gayi thi. Adaptive mein woh **Paragraph 3** se aa gayi. Citation khol kar dikhayein aur **Save Summary** karein.

### Code faisla kaise karta hai

**1. Waqt se had nikalti hai.** Reading speed 200 alfaaz per minute hai. 0.2 minute yaani 12 seconds. Is liye 0.2 × 200 = 40 alfaaz. Yeh zyada se zyada had hai. Jumla poora fit na ho to summary chhoti reh sakti hai.

**2. Baseline banti hai.** TF-IDF se jumlon ki ranking hoti hai. Isi had mein pehla draft banta hai. Phir code dekhta hai ke topic poora cover hua, kuch reh gaya ya bilkul chhoot gaya. Gap ki values 0, 0.5 aur 1 hain.

**3. Topic ka score nikalta hai.** Course importance ka weight 0.30, gap ka 0.25, weakness ka 0.30 aur optional exam signal ka 0.15 hai. Academic screen exam score nahi leti. Jis signal ki value nahi mili, us ka weight hisaab se nikal jata hai.

**4. Misaal ka hisaab.** Classification ke liye importance 1 aur gap 1 hai. Baqi signals khaali hain. Score = (0.30 × 1 + 0.25 × 1) / (0.30 + 0.25) = 1. Khaali box ka matlab hai ke us baat ki maloomat nahi mili.

**5. Greedy selection hoti hai.** Har qadam par sab se faidemand jumla chuna jata hai jo bache hue budget mein aa sake. Naya topic aur definition faida barhate hain. Dohraye hue alfaaz aur lamba jumla score kam karte hain. Aakhir mein jumlay asal tarteeb mein dikhte hain.

## 4. Code ka naqsha

| Hissa | Aasaan alfaaz mein kaam |
|---|---|
| React aur TypeScript | Buttons aur forms dikhate hain. CSS rang aur layout ko sambhalti hai. Vite browser ke liye build banata hai. |
| Python aur FastAPI | Login check karte hain, file parhte hain aur summary banate hain. |
| SQLAlchemy aur SQLite | Python se local database mein account, passages, summary aur revision ki tareekhein rakhi jati hain. |
| bcrypt aur PyJWT | Password ka hash verify hota hai. Signed cookie aur database session se user pehchana jata hai. |
| PyMuPDF aur python-docx | PDF aur Word files se text nikalte hain aur nayi files banate hain. |
| Windows Speech aur FFmpeg | English text ko awaaz aur phir MP3 mein badalte hain. |

**Ek click ka safar.** React mein **Generate Summary** dabane se browser isi computer par `/api/summarize` ko text, length aur style bhejta hai. FastAPI pehle session check karti hai. `summarizer.py` text ke hisse banata hai aur `extractive.py` jumlon ko score deta hai. Jawab JSON mein aata hai. React usay screen par dikhata hai. **Save Summary** dabane par `/api/summaries` ke zariye woh isi user ke naam se SQLite mein save hota hai.

**Bari file ka kya hota hai?** Standard mode text ko chhote hisson mein baantta hai. Har hissay se zaroori jumlay leta hai aur phir unko mila kar chhoti summary banata hai. Saath wale hisson ka kuch text mushtarak hota hai taake darmiyan ki baat kam chhoote.

## 5. Viva ki tayyari

### Shuru mein kya bolein

“NUKTA ek local study assistant hai. Student lecture upload karta hai aur usi material se parhai karta hai. Mere project ka main hissa adaptive summarization hai. Main ek hi word limit mein TF-IDF baseline aur adaptive selection dikha sakta hoon. Har chune hue jumlay ka source bhi khul sakta hai.”

### Examiner ke mumkin sawal

**Kya aap ne koi language model train kiya hai?**

Is version mein local extractive NLP use hoti hai. Extractive ka matlab hai ke system document ke apne jumlay chunta hai. Maine koi bara model train nahi kiya.

**Standard aur adaptive mein farq kya hai?**

Standard mein Short, Medium ya Long se output ka size badalta hai. Adaptive mein waqt aur topic ki zaroorat selection ko badalte hain. Fair comparison ke liye adaptive screen ke dono columns ka word budget ek jaisa hai.

**Aap ne result kaise check kiya?**

Chaar chhote lectures ke liye har concept ke saath source lines aur importance pehle se likhi thi. Dono methods ko 30 alfaaz ki had di. Jo concepts cover hue, un ke weights ko jora. Is raqam ko lecture ke tamam supported concepts ke weights ke total se divide kiya. Isay weighted coverage kehte hain.

**Kya adaptive hamesha behtar thi?**

Chaar mein se teen examples mein weighted coverage barhi. Relational databases mein yeh 48.1% se gir kar 34.6% reh gayi. Yeh chhota test hai. Is se yeh sabit nahi hota ke har lecture mein faida hoga ya students ke marks barhenge.

**Frontend aur backend kaise milte hain?**

React screen banata hai. Browser isi local address par `/api` ko request bhejta hai. FastAPI Python ka code chalata hai aur SQLite local data rakhta hai. Launcher pehle server, database aur login page check karta hai.

**Project ki limitations kya hain?**

Selectable English text par demo dein. Scanned image ka text extract nahi hoga. Quiz ke liye lecture mein kam az kam do wazeh definitions honi chahiye. Greedy selection har mumkin combination check nahi karti.

**Aam summarizer se kya farq hai?**

Main waqt aur apni mushkil ka topic de sakta hoon. NUKTA barabar word limit par dono selections dikhati hai. Main examiner ko asal paragraph aur priority ka hisaab bhi dikha sakta hoon. Weakness student khud batata hai. Quiz se automatic andaza nahi lagaya jata.

**Dataset aur F1 kya hain?**

Project ke chaar purane lecture examples use hue. Har example mein aath lines, ek reference aur concepts ki list hai. F1 mein hum dekhte hain ke reference aur summary ke kitne alfaaz milte hain. Dono taraf ke kul alfaaz ko bhi gina jata hai. Baseline ka average 0.4610 aur adaptive ka 0.5141 tha. Alfaaz milne se baat ka sahi hona sabit nahi hota.

**User doosre ki file kyun nahi dekh sakta?**

Backend cookie ka signature aur database ka session check karta hai. Phir notebook ya summary ke owner ko isi user se milata hai. Sirf file ki ID badalne se access nahi milta.

## 6. Live demo ka order

1. Launcher khol kar workspace code dikhayein. Demo account pehle se bana kar code private rakhein. Login page par **Forgot password?** dikhayein, phir **Back to login** se sign in karein.
2. **My Documents** mein **Applied ML** banayein. Sirf **Foundations.txt** import karein aur file ka preview dikhayein.
3. File select karein aur **Prepare summary** dabayein. Short aur Bullet Points ke saath summary banayein. Source se milayein aur save karein.
4. Smart Adaptive mein **Classification**, **Important for my course** aur **0.2** minute rakhein. Dono 40-word columns aur paragraph 3 ki citation dikhayein. Adaptive summary save karein.
5. PDF, DOCX aur TXT download karein. Ek file khol kar wohi definition dikhayein.
6. **Study Tools** mein quiz dein. Score aur source dikhayein. Flashcards banayein, card paltein aur **Good** se agli review date dikhayein.
7. Agar **Audio Notes** hai to saved summary ki MP3 banayein, play aur download karein.
8. Logout karke Ctrl+C dabayein. Usi folder se dobara launch aur login karein. Dashboard se saved adaptive note khol kar demo mukammal karein.

Viva se pehle isi laptop par rehearsal karein. Demo ke liye private lecture ya asli password screen par zahir na karein.
