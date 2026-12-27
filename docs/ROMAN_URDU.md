# NUKTA Academic | Roman Urdu guide

## 1. Pehli dafa NUKTA kaise chalayein

NUKTA aap ke lecture se zaroori jumlay chunta hai. Aap apne waqt ke mutabiq summary bana sakte hain, quiz de sakte hain, flashcards se revision kar sakte hain aur saved summary ki MP3 sun sakte hain.

### App shuru karein

1. ZIP par right-click karke **Extract All** karein. Windows par Python 3.15 aur Node.js 24 ke saath is project ko test kiya gaya hai.
2. Extract kiye hue folder mein **START_NUKTA.bat** par double-click karein. Pehli dafa internet on rakhein. Packages install hone mein chand minute lag sakte hain.
3. Jab window mein **NUKTA Academic ready** likha aaye, browser khul jayega. Agar khud na khule to wahi address browser mein likhein. Aam tor par yeh `http://127.0.0.1:8765` hai.
4. **Sign up** par click karein. Apna naam, email aur kam az kam 8 characters ka password dein. Agli dafa isi folder se app chala kar **Log in** karein.

### Pehla lecture upload karein

1. **Upload documents** dabayein. **New notebook** mein title `Applied ML` likhein. **Create notebook** dabayein aur phir notebook ke naam par click karein.
2. **Drop files here or browse** se `examples/Foundations.txt` chunein. **Keep filenames and extracted text** wala box tick karein. **Import sources** dabayein.
3. **Imported** aane par **Dismiss** karein. File ke naam par click karne se text khulta hai. Summary ke liye file ke saath wala box tick karke **Prepare summary** dabayein.

### Agar connection na bane

Kaali window khuli rakhein. Purana browser tab band karke isi window ka address kholein. Agar port pehle se chal raha hai to pehli NUKTA window check karein. App band karne ke liye us window mein **Ctrl+C** dabayein.

PDF, DOCX, PPTX, TXT, Markdown aur CSV files chalti hain. Har file 10 MiB tak ho. App PDF ke pages, slides ya paragraphs ko alag rakhti hai taake adaptive summary ka har jumla asal lecture mein dhoond sakein.

**Yaad rakhein** — Notebook ek subject ki files ka folder hai. SQLite mein file ka naam aur nikala hua text save hota hai. Apni `.env` aur `notes.db` files GitHub par upload na karein.

## 2. Lecture se revision tak

### Standard Summary

**AI Summarizer** mein **Standard Summary**, phir **Short** aur **Generate Summary** dabayein. Title dekh kar **Save Summary** karein. Saved summary ko Dashboard se dobara khol sakte hain.

TF-IDF mein TF batata hai ke lafz ek jumlay mein kitni baar aaya. IDF dekhta hai ke woh kitne jumlon mein phaila hua hai. NUKTA title aur jumlay ki lambai ko bhi dekhta hai. Milte-julte jumlay kam karta hai aur chune hue jumlay asal tarteeb mein dikhata hai.

### Smart Adaptive Summary

Agar kam waqt ho to **Smart Adaptive Summary** chunein. Parhne ka waqt aur apna zaroori topic likhein. Dono summaries mein dekhein ke kaun se jumlay chune gaye hain. Jumlay ke neeche file aur paragraph ke naam par click karne se asal text khul jata hai. Agle safhay par is ki misaal hai.

### Quiz kaise dein

**Study Tools** mein lecture select karein, save karne ki ijazat dein aur **Generate MCQ quiz** dabayein. Har jawab ke baad **Submit answer** karein. Aakhir mein score aur asal jumla dekhein. Algorithm definition mein se term hata kar baqi terms ko options banata hai. Kam az kam do alag definitions chahiye.

### Flashcards se revision

Flashcard ke samne term aur peechhe source ka jumla hota hai. **Flashcards** mein **Generate cards from** se lecture chunein. **Add cards** aur phir **Review due cards** dabayein. Card palat kar jawab dekhein. Modified SM-2 mein **Again** se card aaj hi dobara aata hai. Pehli do kamyab reviews ke baad waqfa 1 din aur phir 6 din hota hai.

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

## 4. Viva ki tayyari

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

**Demo ka order** — Upload → Standard → Adaptive aur citation → Quiz → Flashcards → MP3. Viva se pehle isi laptop par ek dafa poora demo chala lein.
