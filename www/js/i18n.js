// English text is the key. Each row: English | Hinglish | Hindi. {0}, {1} are filled in by t().
const ROWS = `
Home|Home|होम
Entries|Entries|एंट्री
Reports|Reports|रिपोर्ट
More|Aur|और
Speak|Bolo|बोलें
Add entry|Entry jodo|एंट्री जोड़ें
Safe to spend today|Aaj itna kharch kar sakte ho|आज इतना खर्च कर सकते हैं
Over today's limit|Aaj ki limit se zyada|आज की सीमा से ज़्यादा
Month's budget is over|Mahine ka budget khatam|महीने का बजट ख़त्म
Spent this month|Is mahine ka kharch|इस महीने का खर्च
{0} left of {1}, {2} days to go|{1} me se {0} bacha, {2} din baaki|{1} में से {0} बचा, {2} दिन बाकी
{0} over your {1} budget|{1} ke budget se {0} zyada|{1} के बजट से {0} ज़्यादा
Set a monthly budget|Mahine ka budget set karo|महीने का बजट तय करें
Today|Aaj|आज
Yesterday|Kal|कल
Daily spending this month|Is mahine ka roz ka kharch|इस महीने का रोज़ का खर्च
Type or speak: 200 petrol, 50 chai|Likho ya bolo: 200 petrol, 50 chai|लिखें या बोलें: 200 पेट्रोल, 50 चाय
Income|Kamai|आमदनी
Spent|Kharch|खर्च
Expense|Kharch|खर्च
Saved|Bachat|बचत
Transfer|Transfer|ट्रांसफ़र
You gave|Diya|दिया
You got|Liya|लिया
All|Sab|सब
Budgets|Budget|बजट
Recent entries|Haal ki entries|हाल की एंट्री
See all|Sab dekho|सब देखें
Worth knowing|Kaam ki baat|काम की बात
You have spent {0}% more than this time last month ({1})|Pichle mahine is waqt se {0}% zyada kharch hua ({1})|पिछले महीने इस समय से {0}% ज़्यादा खर्च हुआ ({1})
You have spent {0}% less than this time last month ({1})|Pichle mahine is waqt se {0}% kam kharch hua ({1})|पिछले महीने इस समय से {0}% कम खर्च हुआ ({1})
{0} is your biggest expense: {1}, {2}% of the month|Sabse zyada {0} pe: {1}, mahine ka {2}%|सबसे ज़्यादा {0} पर: {1}, महीने का {2}%
{0} is up {1} from last month|{0} pichle mahine se {1} zyada|{0} पिछले महीने से {1} ज़्यादा
At this pace the month will end near {0}|Isi raftaar se mahina {0} ke aas-paas khatam hoga|इसी रफ़्तार से महीना {0} के आसपास ख़त्म होगा
No entries yet|Abhi koi entry nahi|अभी कोई एंट्री नहीं
Tap the mic and say what you spent. For example: 200 petrol and 50 chai.|Mic dabao aur bolo kya kharch kiya. Jaise: 200 ka petrol aur 50 ki chai.|माइक दबाएं और बोलें क्या खर्च किया। जैसे: 200 का पेट्रोल और 50 की चाय।
Nothing matches these filters|In filters me kuch nahi mila|इन फ़िल्टर में कुछ नहीं मिला
Clear filters|Filter hatao|फ़िल्टर हटाएं
Search entries|Entries me dhoondo|एंट्री खोजें
All categories|Sab categories|सब कैटेगरी
All accounts|Sab accounts|सब अकाउंट
Any time|Kabhi bhi|कभी भी
This month|Is mahine|इस महीने
Last month|Pichle mahine|पिछले महीने
Show more|Aur dikhao|और दिखाएं
{0} entries|{0} entries|{0} एंट्री
1 entry|1 entry|1 एंट्री
Week|Hafta|हफ़्ता
Month|Mahina|महीना
Year|Saal|साल
Custom|Apni dates|अपनी तारीख़
From|Se|से
To|Tak|तक
Previous|Pichla|पिछला
Next|Agla|अगला
Spending by day|Din ke hisaab se kharch|दिन के हिसाब से खर्च
Spending by month|Mahine ke hisaab se kharch|महीने के हिसाब से खर्च
Where it went|Paisa kahan gaya|पैसा कहां गया
How you paid|Kaise pay kiya|कैसे चुकाया
Income and spending, last 6 months|Kamai aur kharch, pichle 6 mahine|आमदनी और खर्च, पिछले 6 महीने
Show as table|Table me dekho|टेबल में देखें
Show as chart|Chart me dekho|चार्ट में देखें
Date|Date|तारीख़
Amount|Amount|रकम
Nothing spent in this period|Is dauraan koi kharch nahi|इस दौरान कोई खर्च नहीं
Average per day|Roz ka average|रोज़ का औसत
Download CSV|CSV download karo|CSV डाउनलोड करें
Accounts|Accounts|अकाउंट
Lend and borrow|Udhaar|उधार
Repeating|Har mahine wale|बार-बार वाले
Savings goals|Bachat ke goals|बचत के लक्ष्य
Categories|Categories|कैटेगरी
Backup and export|Backup aur export|बैकअप और एक्सपोर्ट
Settings|Settings|सेटिंग
How to speak|Kaise bolein|कैसे बोलें
Limits for the month and each category|Mahine aur har category ki limit|महीने और हर कैटेगरी की सीमा
Cash, UPI, bank and card balances|Cash, UPI, bank aur card ka balance|कैश, UPI, बैंक और कार्ड का बैलेंस
Who owes whom|Kisko dena, kisse lena|किसे देना, किससे लेना
Rent, subscriptions, salary|Kiraya, subscription, salary|किराया, सब्सक्रिप्शन, सैलरी
Save towards something|Kisi cheez ke liye bachao|किसी चीज़ के लिए बचाएं
Names, icons and new ones|Naam, icon aur nayi|नाम, आइकन और नई
Keep a copy, bring data in|Copy rakho, data laao|कॉपी रखें, डेटा लाएं
Language, theme, PIN lock|Bhasha, theme, PIN lock|भाषा, थीम, PIN लॉक
Listening|Sun raha hoon|सुन रहा हूं
Say it naturally. Several items at once is fine.|Aaram se bolo. Ek saath kai cheezein bhi chalengi.|आराम से बोलें। एक साथ कई चीज़ें भी चलेंगी।
Stop|Ruko|रुकें
Speak again|Phir se bolo|फिर से बोलें
What did you spend?|Kya kharch kiya?|क्या खर्च किया?
Speak, type, or paste a bank SMS|Bolo, likho, ya bank ka SMS paste karo|बोलें, लिखें, या बैंक का SMS पेस्ट करें
I could not find an amount. Try: 200 petrol, 50 chai|Amount nahi mila. Aise bolo: 200 petrol, 50 chai|रकम नहीं मिली। ऐसे बोलें: 200 पेट्रोल, 50 चाय
Fill the form instead|Form bharo|फ़ॉर्म भरें
Save {0} entries|{0} entries save karo|{0} एंट्री सेव करें
Save entry|Entry save karo|एंट्री सेव करें
Save|Save karo|सेव करें
Cancel|Rehne do|रहने दें
Close|Band karo|बंद करें
Delete|Hatao|हटाएं
Edit|Badlo|बदलें
Undo|Wapas lao|वापस लाएं
Duplicate|Copy banao|कॉपी बनाएं
Saved: {0}|Save ho gaya: {0}|सेव हो गया: {0}
Entry deleted|Entry hata di|एंट्री हटा दी
Pick a category|Category chuno|कैटेगरी चुनें
Your browser cannot listen. Type here, or use the mic on your keyboard.|Is browser me voice nahi chalti. Yahan likho, ya keyboard ka mic use karo.|इस ब्राउज़र में आवाज़ नहीं चलती। यहां लिखें, या कीबोर्ड का माइक इस्तेमाल करें।
Microphone access is blocked. Allow it in your browser or phone settings, then try again.|Mic ki permission band hai. Browser ya phone settings me allow karo, phir try karo.|माइक की अनुमति बंद है। सेटिंग में चालू करें, फिर कोशिश करें।
I did not hear anything. Tap the mic and try again.|Kuch sunai nahi diya. Mic dabao aur phir bolo.|कुछ सुनाई नहीं दिया। माइक दबाएं और फिर बोलें।
Voice needs internet right now. You can type instead.|Voice ke liye internet chahiye. Tab tak likh sakte ho.|आवाज़ के लिए इंटरनेट चाहिए। तब तक लिख सकते हैं।
Voice stopped working. Try again, or type.|Voice ruk gayi. Phir try karo, ya likho.|आवाज़ रुक गई। फिर कोशिश करें, या लिखें।
New entry|Nayi entry|नई एंट्री
Edit entry|Entry badlo|एंट्री बदलें
What for|Kis cheez pe|किस चीज़ पर
Category|Category|कैटेगरी
Account|Account|अकाउंट
From account|Kis account se|किस अकाउंट से
To account|Kis account me|किस अकाउंट में
Person|Kaun|कौन
Note|Note|नोट
Optional|Zaroori nahi|ज़रूरी नहीं
Bill photo|Bill ki photo|बिल की फ़ोटो
Add photo|Photo lagao|फ़ोटो लगाएं
Remove photo|Photo hatao|फ़ोटो हटाएं
More details|Aur details|और जानकारी
Split with friends|Doston me baanto|दोस्तों में बांटें
Names, separated by commas|Naam, comma lagake|नाम, कॉमा लगाकर
Your share {0}, each friend owes you {1}|Tumhara hissa {0}, har dost se {1} lena hai|आपका हिस्सा {0}, हर दोस्त से {1} लेना है
Enter an amount above zero|Zero se zyada amount daalo|शून्य से ज़्यादा रकम डालें
Enter a name|Naam daalo|नाम डालें
Choose two different accounts|Do alag accounts chuno|दो अलग अकाउंट चुनें
Choose a valid date|Sahi date chuno|सही तारीख़ चुनें
Repeat|Dohrao|दोहराएं
Does not repeat|Nahi dohrana|नहीं दोहराना
Every day|Roz|रोज़
Every week|Har hafte|हर हफ़्ते
Every month|Har mahine|हर महीने
Every year|Har saal|हर साल
Monthly budget|Mahine ka budget|महीने का बजट
Total for the month|Poore mahine ka|पूरे महीने का
Limit for each category|Har category ki limit|हर कैटेगरी की सीमा
No limit|Limit nahi|सीमा नहीं
{0} of {1}|{1} me se {0}|{1} में से {0}
{0} left|{0} bacha|{0} बचा
{0} over|{0} zyada|{0} ज़्यादा
Almost used|Khatam hone wala|ख़त्म होने वाला
Over budget|Budget se bahar|बजट से बाहर
Total balance|Kul balance|कुल बैलेंस
Add account|Account jodo|अकाउंट जोड़ें
Edit account|Account badlo|अकाउंट बदलें
Account name|Account ka naam|अकाउंट का नाम
Type|Type|प्रकार
Balance when you started|Shuru ka balance|शुरुआती बैलेंस
Cash|Cash|कैश
Bank|Bank|बैंक
Card|Card|कार्ड
This account has entries, so it cannot be deleted.|Is account me entries hain, isliye delete nahi hoga.|इस अकाउंट में एंट्री हैं, इसलिए नहीं हटेगा।
You need at least one account.|Kam se kam ek account chahiye.|कम से कम एक अकाउंट चाहिए।
You will get|Tumhe milega|आपको मिलेगा
You will pay|Tumhe dena hai|आपको देना है
Settled|Hisaab barabar|हिसाब बराबर
owes you|se lena hai|से लेना है
you owe|ko dena hai|को देना है
Settle up|Hisaab barabar karo|हिसाब बराबर करें
Remind|Yaad dilao|याद दिलाएं
Hi {0}, a reminder that {1} is pending from our accounts.|Hi {0}, yaad dila raha tha ki {1} baaki hai.|नमस्ते {0}, याद दिलाना था कि {1} बाकी है।
Copied. Paste it in any chat.|Copy ho gaya. Kisi bhi chat me paste karo.|कॉपी हो गया। किसी भी चैट में पेस्ट करें।
No lending or borrowing yet. Say: gave 500 to Rahul as udhaar.|Abhi koi udhaar nahi. Bolo: Rahul ko 500 udhaar diya.|अभी कोई उधार नहीं। बोलें: राहुल को 500 उधार दिया।
Nothing repeats yet. Add rent, a subscription or salary and it will be entered on its own.|Abhi kuch repeat nahi hota. Kiraya, subscription ya salary jodo, entry apne aap hogi.|अभी कुछ दोहराया नहीं जाता। किराया, सब्सक्रिप्शन या सैलरी जोड़ें, एंट्री अपने आप होगी।
Add repeating entry|Repeat entry jodo|बार-बार वाली एंट्री जोड़ें
Next on {0}|Agli {0} ko|अगली {0} को
Starts on|Kab se|कब से
Paused|Ruka hua|रुका हुआ
Pause|Roko|रोकें
Resume|Chalu karo|चालू करें
{0} repeating entries added|{0} repeat entries jud gayi|{0} बार-बार वाली एंट्री जुड़ीं
No goals yet. Start with something small, like a phone or a trip.|Abhi koi goal nahi. Kuch chhota socho, jaise phone ya trip.|अभी कोई लक्ष्य नहीं। कुछ छोटा सोचें, जैसे फ़ोन या यात्रा।
Add goal|Goal jodo|लक्ष्य जोड़ें
Edit goal|Goal badlo|लक्ष्य बदलें
Goal name|Goal ka naam|लक्ष्य का नाम
Target amount|Kitna chahiye|कितना चाहिए
Saved so far|Ab tak kitna bacha|अब तक कितना बचा
By date|Kab tak|कब तक
Add money|Paisa daalo|पैसा डालें
Goal reached|Goal poora hua|लक्ष्य पूरा हुआ
Save {0} a month to get there by {1}|{1} tak pahunchne ke liye har mahine {0} bachao|{1} तक पहुंचने के लिए हर महीने {0} बचाएं
Goals are a tracker. They do not change your account balances.|Goals sirf track karte hain, account balance nahi badalta.|लक्ष्य सिर्फ़ ट्रैक करते हैं, अकाउंट बैलेंस नहीं बदलता।
Add category|Category jodo|कैटेगरी जोड़ें
Edit category|Category badlo|कैटेगरी बदलें
Name|Naam|नाम
Icon|Icon|आइकन
Colour|Rang|रंग
Entries in this category will move to Other.|Is category ki entries Other me chali jayengi.|इस कैटेगरी की एंट्री 'अन्य' में चली जाएंगी।
Save a backup file|Backup file banao|बैकअप फ़ाइल बनाएं
Everything, including bill photos, in one file. Keep it somewhere safe.|Sab kuch, bill ki photos bhi, ek file me. Sambhal ke rakho.|सब कुछ, बिल की फ़ोटो भी, एक फ़ाइल में। संभालकर रखें।
Last backup: {0}|Pichla backup: {0}|पिछला बैकअप: {0}
Restore from backup|Backup se wapas lao|बैकअप से वापस लाएं
Replaces what is in the app now.|App ka abhi ka data badal jayega.|ऐप का अभी का डेटा बदल जाएगा।
Export to Excel or Sheets|Excel ya Sheets me export|Excel या Sheets में एक्सपोर्ट
All entries as a CSV file.|Saari entries CSV file me.|सारी एंट्री CSV फ़ाइल में।
Import a CSV file|CSV file import karo|CSV फ़ाइल इंपोर्ट करें
Needs Date and Amount columns. Dates as day/month/year.|Date aur Amount column chahiye. Date din/mahina/saal me.|Date और Amount कॉलम चाहिए। तारीख़ दिन/महीना/साल में।
{0} entries imported, {1} duplicates and {2} unreadable rows skipped|{0} entries aayi, {1} duplicate aur {2} galat rows chhodi|{0} एंट्री आईं, {1} डुप्लीकेट और {2} ग़लत पंक्तियां छोड़ीं
This file has no Date and Amount columns.|Is file me Date aur Amount column nahi hai.|इस फ़ाइल में Date और Amount कॉलम नहीं हैं।
This is not a Bahi backup file.|Ye Bahi ki backup file nahi hai.|यह बही की बैकअप फ़ाइल नहीं है।
Replace everything in the app with this backup? It has {0} entries.|App ka sab data is backup se badal dein? Isme {0} entries hain.|ऐप का सारा डेटा इस बैकअप से बदल दें? इसमें {0} एंट्री हैं।
Replace|Badal do|बदल दें
Backup restored|Backup wapas aa gaya|बैकअप वापस आ गया
Your data stays on this device. There is no account and no server, so a backup is the only copy.|Tumhara data isi device pe rehta hai. Koi account ya server nahi, isliye backup hi doosri copy hai.|आपका डेटा इसी डिवाइस पर रहता है। कोई अकाउंट या सर्वर नहीं, इसलिए बैकअप ही दूसरी कॉपी है।
Your name|Tumhara naam|आपका नाम
Currency|Currency|मुद्रा
App language|App ki bhasha|ऐप की भाषा
Voice language|Bolne ki bhasha|बोलने की भाषा
Theme|Theme|थीम
Same as device|Device jaisa|डिवाइस जैसा
Light|Light|लाइट
Dark|Dark|डार्क
PIN lock|PIN lock|PIN लॉक
On|Chalu|चालू
Off|Band|बंद
Set PIN|PIN lagao|PIN लगाएं
Remove PIN|PIN hatao|PIN हटाएं
Daily reminder|Roz ka reminder|रोज़ का रिमाइंडर
Did you note today's spending?|Aaj ka kharch likha?|आज का खर्च लिखा?
Notifications are turned off for Bahi in phone settings.|Phone settings me Bahi ki notifications band hain.|फ़ोन सेटिंग में बही की सूचनाएं बंद हैं।
Erase everything|Sab kuch mitao|सब कुछ मिटाएं
All entries, budgets and photos on this device will be erased. This cannot be undone.|Is device ki saari entries, budget aur photos mit jayengi. Ye wapas nahi aayega.|इस डिवाइस की सारी एंट्री, बजट और फ़ोटो मिट जाएंगी। यह वापस नहीं आएगा।
Erase|Mita do|मिटा दें
Voice typing uses your phone or browser's speech service, which may send audio to its maker. Your entries never leave this device.|Voice tumhare phone ya browser ki speech service use karti hai, jo audio apni company ko bhej sakti hai. Entries isi device pe rehti hain.|आवाज़ आपके फ़ोन या ब्राउज़र की स्पीच सेवा इस्तेमाल करती है, जो ऑडियो अपनी कंपनी को भेज सकती है। एंट्री इसी डिवाइस पर रहती हैं।
Enter your PIN|Apna PIN daalo|अपना PIN डालें
Choose a 4-digit PIN|4 number ka PIN chuno|4 अंकों का PIN चुनें
Enter it again|Phir se daalo|फिर से डालें
The PINs did not match. Start again.|PIN match nahi hua. Phir se shuru karo.|PIN मेल नहीं खाया। फिर से शुरू करें।
Wrong PIN|Galat PIN|ग़लत PIN
Too many tries. Wait {0} seconds.|Bahut baar galat. {0} second ruko.|बहुत बार ग़लत। {0} सेकंड रुकें।
Forgot PIN|PIN bhool gaye|PIN भूल गए
There is no way to recover a PIN. Erase the app's data to start again?|PIN wapas nahi mil sakta. App ka data mita ke naya shuru karein?|PIN वापस नहीं मिल सकता। ऐप का डेटा मिटाकर नई शुरुआत करें?
PIN is on|PIN lag gaya|PIN लग गया
PIN removed|PIN hat gaya|PIN हट गया
The PIN hides the app from people using your phone. It does not encrypt your data.|PIN sirf app ko doosron se chhupata hai, data encrypt nahi karta.|PIN सिर्फ़ ऐप को दूसरों से छुपाता है, डेटा एन्क्रिप्ट नहीं करता।
Just say it. It gets written down.|Bas bolo. Likh jayega.|बस बोलिए। लिख जाएगा।
Say "200 petrol and 50 chai" and both entries are made for you.|Bolo "200 ka petrol aur 50 ki chai", dono entries ban jayengi.|बोलें "200 का पेट्रोल और 50 की चाय", दोनों एंट्री बन जाएंगी।
You can change all of this later.|Ye sab baad me badal sakte ho.|यह सब बाद में बदल सकते हैं।
Start|Shuru karo|शुरू करें
Several things at once|Ek saath kai cheezein|एक साथ कई चीज़ें
Another day|Kisi aur din ka|किसी और दिन का
How you paid it|Kaise pay kiya|कैसे चुकाया
Money that came in|Jo paisa aaya|जो पैसा आया
Quantities are not mistaken for prices|Ginti ko daam nahi samjhega|गिनती को दाम नहीं समझेगा
Or paste a bank SMS and it reads the amount, shop and date.|Ya bank ka SMS paste karo, amount, dukaan aur date khud padh lega.|या बैंक का SMS पेस्ट करें, रकम, दुकान और तारीख़ खुद पढ़ लेगा।
Change a category once and it is remembered for that item next time.|Category ek baar badlo, agli baar us cheez ke liye yaad rahegi.|कैटेगरी एक बार बदलें, अगली बार उस चीज़ के लिए याद रहेगी।
Try it|Try karo|आज़माएं
Could not save. Your device may be out of storage.|Save nahi hua. Device me jagah kam ho sakti hai.|सेव नहीं हुआ। डिवाइस में जगह कम हो सकती है।
This photo could not be read.|Ye photo nahi khul payi.|यह फ़ोटो नहीं खुल पाई।
Bahi could not open its storage. Private browsing can block it; try a normal window.|Bahi apna storage nahi khol paya. Private window me aisa hota hai; normal window me kholo.|बही अपना स्टोरेज नहीं खोल पाई। सामान्य विंडो में खोलें।
Install app|App install karo|ऐप इंस्टॉल करें
Update ready|Naya version taiyaar|नया वर्ज़न तैयार
Reload|Reload karo|रीलोड करें
Back|Wapas|वापस
Repeats|Repeat hota hai|दोहराता है
Food & drinks|Khana-peena|खाना-पीना
Groceries|Ration-sabzi|राशन-सब्ज़ी
Transport & fuel|Gaadi-petrol|गाड़ी-पेट्रोल
Shopping|Shopping|शॉपिंग
Bills & recharge|Bill-recharge|बिल-रिचार्ज
Rent|Kiraya|किराया
Health|Dawai-doctor|दवाई-डॉक्टर
Education|Padhai|पढ़ाई
Entertainment|Masti-movie|मनोरंजन
Travel|Ghoomna|यात्रा
Personal care|Apni care|निजी देखभाल
Family & kids|Parivaar|परिवार
Gifts & donation|Gift-daan|तोहफ़े-दान
Investment & EMI|Nivesh-EMI|निवेश-EMI
Other|Baaki|अन्य
Salary|Salary|सैलरी
Freelance|Freelance|फ्रीलांस
Other income|Aur kamai|अन्य आमदनी
`;

const DICT = { hinglish: new Map(), hi: new Map() };
for (const row of ROWS.trim().split('\n')) {
  const [en, hin, hi] = row.split('|');
  DICT.hinglish.set(en, hin); DICT.hi.set(en, hi);
}

let lang = 'hinglish';
export const setLang = (l) => { lang = l; document.documentElement.lang = l === 'hi' ? 'hi' : l === 'hinglish' ? 'hi-Latn' : 'en'; };
export const getLang = () => lang;
export function t(key, ...args) {
  if (key === '{0} entries' && args[0] === 1) key = '1 entry';
  const s = DICT[lang]?.get(key) ?? key;
  return args.length ? s.replace(/\{(\d)\}/g, (_, i) => args[i]) : s;
}
export const hasKey = (k) => DICT.hi.has(k);
export const LANGS = [['hinglish', 'Hinglish'], ['en', 'English'], ['hi', 'हिन्दी']];
export const VOICE_LANGS = [['hi-IN', 'हिन्दी / Hinglish'], ['en-IN', 'English (India)'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)']];
