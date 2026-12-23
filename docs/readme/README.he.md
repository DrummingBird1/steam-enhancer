<p align="center"><img src="../../extension/icons/icon128.png" width="96" height="96" alt="Steam Enhancer"></p>

<h1 align="center">Steam Enhancer</h1>

<p align="center" dir="rtl"><b>מחירים ברורים ב־Steam: היסטוריה, משאלות, עמלות שוק והצעות טרייד.</b></p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/mkfmboecncielcihnejfamajbgjbjnhb"><img src="https://img.shields.io/badge/Chrome_Web_Store-66C0F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Chrome Web Store"></a>
  <a href="https://drummingbird1.github.io/steam-enhancer/he/"><img src="https://img.shields.io/badge/Website-steam--enhancer-1B2838?style=for-the-badge" alt="אתר"></a>
</p>

<p align="center">
  <a href="https://github.com/DrummingBird1/steam-enhancer/releases"><img src="https://img.shields.io/github/v/release/DrummingBird1/steam-enhancer?include_prereleases" alt="Release"></a>
  <img src="https://img.shields.io/badge/manifest-v3-blue" alt="Manifest V3">
  <img src="https://img.shields.io/badge/languages-5-orange" alt="5 languages">
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center"><a href="../../README.md">English</a> · <b>עברית</b> · <a href="README.ru.md">Русский</a> · <a href="README.de.md">Deutsch</a> · <a href="README.pt-BR.md">Português (Brasil)</a></p>

<p align="center"><img src="../../docs/images/demo.webp" width="800" alt="גרף המחירים בעמוד משחק"></p>

<p align="center">
  <img src="../../store-assets/localized/he/screenshot-1-store-page.png" width="49%" alt="כל סיפור המחיר בעמוד המשחק">
  <img src="../../store-assets/localized/he/screenshot-2-wishlist.png" width="49%" alt="רשימת המשאלות בטבלה אחת">
</p>
<p align="center">
  <img src="../../store-assets/localized/he/screenshot-3-sell-desk.png" width="49%" alt="דלפק המכירה: כמה תקבלו">
  <img src="../../store-assets/localized/he/screenshot-4-trade-offer.png" width="49%" alt="הצעת טרייד: מה השתנה">
</p>

<div dir="rtl">

**Steam Enhancer** הוא תוסף דפדפן ל־Chrome, ל־Edge ול־Firefox שעושה סדר במחירים של Steam: היסטוריית מחירים, מחירים אזוריים, טבלת משאלות, כמה תקבלו אחרי עמלת השוק ומה השתנה בהצעת טרייד. הוא מציג ומחשב, ואף פעם לא מציע פריט למכירה או מאשר טרייד. קוד מקורי, בלי שלב build ובלי טלמטריה.

> תוסף לא רשמי. אינו קשור ל-Valve, Augmented Steam או Steam Inventory Helper.
>
> Steam Enhancer נבנה בעזרת AI ונסקר בידי המפתח.

## מה הוא עושה

- 📈 **כל סיפור המחיר בעמוד המשחק:** שלוש שנים של מחירים בגרף אחד, המחיר הנמוך עכשיו ובכל הזמנים, ומחירים אזוריים במטבע שלכם.
- 📋 **רשימת המשאלות כטבלה אחת:** מחיר, הנחה, כמה מעל השפל, ביקורות, תאימות ל־Steam Deck, ומה הוזל מאז הביקור הקודם.
- 💰 **כמה באמת תקבלו** אחרי עמלת השוק, לפני שמוכרים.
- 🛡 **מה השתנה בהצעת טרייד** מאז שהסתכלתם, עם הערך של שני הצדדים ולחיצה ארוכה לפני אישור.
- 🧮 **שווי המלאי**, עם פירוט של כמה פריטים באמת תומחרו.
- 🔔 **התראות מחיר, אם מפעילים אותן**, עם שעות שקטות ומקום אחד שמרכז אותן.
- 🔒 **בלי מדידה ובלי הרשמה.** ההגדרות, ההערות וההיסטוריה נשארות בדפדפן.
- 🌐 **עברית, אנגלית, רוסית, גרמנית ופורטוגזית (ברזיל).**

> **פיצ'רי המחיר דורשים מפתח API חינמי של IsThereAnyDeal** (המחיר הנמוך, השפל ההיסטורי, היסטוריית מחירים מלאה, תגיות מחיר בחיפוש וברשימת המשאלות, התראות על מבצעים). IsThereAnyDeal דורשים מפתח מכל אפליקציה שמשתמשת ב-API שלהם. רשמו אפליקציה חינמית ב-[isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) והדביקו את המפתח ב-**אפשרויות ← מחירים ומפתחות**. בלי מפתח, הפיצ'רים האלה מציגים הודעה קצרה עם קישור לאפשרויות.

<details>
<summary><b>כל הפיצ'רים, עמוד אחרי עמוד</b></summary>

### עמודי חנות (`/app/`, `/sub/`, `/bundle/`)
- 💸 **המחיר הנמוך כרגע** בכל החנויות ו**השפל ההיסטורי של Steam** (דרך IsThereAnyDeal), עם **מטבע תצוגה** נוסף לבחירה
- 📈 **גרף היסטוריית מחירים אינטראקטיבי**: המחיר ב-Steam בשלוש השנים האחרונות, תאריך ומחיר במעבר עכבר, טווחים של 3 חודשים / שנה / הכול, וקו בגובה המחיר הנמוך. בלי מפתח ITAD הגרף מציג את המחירים שראיתם בביקורים שלכם
- 🌍 **מחירים אזוריים במטבע שלכם**: תריסר אזורים מומרים למטבע אחד, מהזול ליקר, כל אחד מול המחיר שלכם
- 🔔 **התראות מחיר**: קובעים יעד ישר בעמוד המשחק (משותף עם רשימת המשאלות) ומקבלים התראה כשהמחיר מגיע אליו
- 🎯 **התראה על קרבה לשפל ההיסטורי** (אופציונלי) כשמשחק ברשימת המשאלות קרוב לשפל בעד X%, **השתקה** לכל משחק, וכמה זמן המחיר הנוכחי החזיק ומתי הוא ירד לאחרונה
- 🎒 **בדיקת חבילות**: קנייה בנפרד מול מחיר החבילה
- 🎮 **תאימות ל-Steam Deck** (מאומת / ניתן לשחק / לא נתמך) ו-🐧 **דירוג ProtonDB**
- 🏆 **סטטיסטיקת הישגים** (כמות, הכי קל, הכי נדיר) ו**ההתקדמות שלכם** במשחקים שבבעלותכם (עם מפתח Steam Web API שלכם)
- 📜 **רשימה מלאה של ההישגים** עם אחוזי פתיחה גלובליים
- 👥 **שחקנים מחוברים עכשיו**, 👫 **כמה חברים מחזיקים במשחק** (אופציונלי, עם מפתח Steam Web API שלכם)
- 📊 פירוט ביקורות, **הביקורת המועילה ביותר**, **סימון חשד להפצצת ביקורות**, ו**סינון ביקורות** (שעות משחק, אורך, ממליץ או לא) על מדגם של 100 ביקורות, שמוצג ליד הביקורות של Steam. כל אלה עובדים בכל שפה של Steam
- 🧩 סימון DLC שבבעלותכם, פריטים שבבעלותכם בתוך חבילות, תגיות DRM / גישה מוקדמת / בקרוב, תגיות קהילה
- 🃏 קישורים לקלפי מסחר, ⏱ HowLongToBeat, 🔗 SteamDB, SteamCharts, Barter.vg, SteamSpy, SteamGifts, SteamTrades
- ⏱ **מחיר לשעה**: לפי השעות שלכם כשהמשחק בבעלותכם (מפתח Steam Web API משלכם), אחרת לפי חציון זמן המשחק של המבקרים. כתוב מאיפה זה
- ⚖️ **ביקורות אחרונות ושל כל הזמנים זו לצד זו**, עם ההפרש
- 📝 הערות פרטיות לכל משחק

### חיפוש, מבצעים וסיילים
- 🟩 הדגשת משחקים **בבעלותכם**, **ברשימת המשאלות** ו**שהתעלמתם מהם**
- 🙈 הסתרת משחקים שבבעלותכם או שהתעלמתם מהם, או הסתרה קבועה של משחק בודד
- 🏷 **תגית שפל היסטורי** בכל תוצאה, באותו מטבע של המחיר שלידה

### רשימת משאלות
פאנל מעל רשימת המשאלות של Steam, שנבנה מהנתונים של Steam עצמו. עובד על כל רשימת משאלות ציבורית:
- 📋 טבלה אחת: מחיר, הנחה, שפל היסטורי וכמה המחיר מעליו, ביקורות, תאימות ל-Steam Deck, מחיר ההתראה שלכם, תאריך הוספה
- 🧮 סיכום: העלות הכוללת עכשיו מול מחיר מלא, וכמה משחקים במבצע, בשפל היסטורי, או הגיעו ליעד שלכם
- 🔎 חיפוש, 10 סוגי מיון (כולל המחיר הנמוך ביותר שנראה, עם מפתח IsThereAnyDeal, ומחיר לשעה), סינון (במבצע, בשפל היסטורי, הגיעו ליעד, מחיר מקסימלי)
- 📉 **מה הוזל מאז הביקור הקודם**: משחקים שמחירם ירד מאז שפתחתם את רשימת המשאלות בפעם הקודמת בדפדפן הזה, וסינון לפי הנחה מינימלית
- 📤 ייצוא של מה שמוצג ל-**CSV / JSON**, או העתקה כרשימה
- 🔔 בדיקה ברקע של **כל רשימת המשאלות** (עד 500 משחקים). כל מבצע מודיע פעם אחת, וכמה מבצעים יחד מגיעים **בהתראה אחת שמפרטת אותם**

### Steam Community Market
- 💰 **כמה תקבלו** אחרי העמלה של Steam, לפי כללי העמלה של הארנק שבעמוד. בלי הכללים האלה לא מוצג סכום נטו
- 📋 **בדיקת ההצעות שלכם**: כל הצעה מסומנת כזולה ביותר או כנעקפה, ובכמה. מסירים אחת בכל פעם, אחרי שאלה עם השם והמחיר
- ✂️ מחשבון עקיפה, 💹 עזרה עם ספר ההזמנות, 📈 גרף היסטוריית מחירים, גם בעמוד הפריט של **Market Beta** החדש
- 💱 ממיר מטבעות
- 📒 **יומן שוק**: השורות של היסטוריית השוק שלכם שפתחתם מסוכמות לפי פריט ולפי חודש, עם עמלות לפי כללי הארנק וייצוא CSV. כל שורה מקבלת שנה לפי סדר השורות, ושמות החודשים נקראים באנגלית, גרמנית, רוסית, פורטוגזית ועברית. נשמר רק בדפדפן הזה, ושום דבר לא מתבקש בשבילו

### מלאי
- 🧮 **שולחן מכירה**: בוחרים פריטים, קובעים כמות ומחיר, ורואים כמה הקונה משלם, מה העמלה וכמה נשאר לכם. הוא רק מחשב: מוכרים בחלון של Steam עצמו. פריט בלי מחיר שוק מוצג כ"לא ידוע", אף פעם לא עם סכום מומצא
- 💎 שווי מלאי שאומר כמה פריטים באמת תומחרו, עם גרף לאורך זמן · 👯 כפילויות ועודפים · 🗂 מיון לפי שווי, קיבוץ לפי סוג, פירוט נדירות
- 📝 הערות פרטיות לכל פריט (נשמרות בדפדפן שלכם)
- 🃏 התקדמות סטים של קלפים, יוצר booster packs, קישורים למדבקות CS2 בשוק וקישורי inspect לפריט המדויק

### הצעות טרייד
- 📊 **שווי פריט־פריט** לשני הצדדים, כפול הכמות; פריטים בלי מחיר נספרים בנפרד
- 🔍 **מה השתנה מאז שהסתכלתם**, כולל פריט שהוחלף בעותק אחר עם אותו שם
- 🕓 כמה הצעות קודמות עם אותו שותף ראיתם בדפדפן הזה
- ⏳ שני הצדדים **זה לצד זה**: פריטים, שווי ידוע ו**ימי עיכוב טרייד**, כפי שעמוד הטרייד מציג
- 🛡 לחיצה ממושכת לפתיחת כפתור האישור של Steam (שינוי בהצעה נועל אותו שוב), קיצורי דרך ל-SteamRep / Backpack.tf / SteamID.uk

### פרופילים, ספרייה (`/games/`) ותגים (`/badges/`)
- קיצורי דרך ל-SteamDB calculator, SteamLadder, Backpack.tf, SteamRep; קיצורי מדיה
- מיון לפי שעות משחק, סינון משחקים שלא שוחקו, **הערכת שווי הספרייה**; כל המשחקים ושעות המשחק עם מפתח Steam Web API משלכם; סיכום תגים ו-XP
- 📚 **תובנות ספרייה** (מפתח Steam Web API משלכם): **לוח משחקים שמחכים** (לא שוחקו, פחות משעה, שוחקו השנה, הושלמו, הונחו בצד) שאפשר למיין ולסמן, נשמר בדפדפן הזה; הכי משוחקים, מה לשחק הבא, ייצוא CSV

### בכל מקום
- 🔔 **מרכז התראות**: כל התראה נשמרת בחלון של הכפתור בסרגל עם מונה של התראות שלא נקראו. לחיצה פותחת את המשחק. אפשר להגדיר **שעות שקטות**
- 🩺 **דווח על בעיה**: דוח אבחון להעתקה בלבד (שום דבר לא נשלח), והודעה כשכלי לא מוצא את מקומו אחרי ש-Steam משנה עמוד
- ♿ פוקוס מקלדת, דיאלוגים מתוייגים, טקסט סטטוס חי וניגודיות טובה יותר
- ⚙️ **עמוד הגדרות** עם חיפוש, פרופילים מוכנים (מינימלי / צייד מבצעים / סוחר / הכול), שמירה אוטומטית, **גיבוי ושחזור** (בלי מפתחות API, אלא אם ביקשתם), ו-CSS מותאם
- 🆕 אחרי כל עדכון נפתח **עמוד "מה חדש"**, וחלון הכפתור בסרגל מציג תקציר קצר עד שסוגרים אותו
- 🗜 **מצב קומפקטי** לחלוניות וסרגלים קטנים יותר
- 🖱 חיפוש מתפריט הקליק הימני, תג **SE** צף, קיצורי מקלדת (`Alt+Shift+S/W/D`)
- 🌐 המחירים לפי המדינה ש-Steam מציג לכם (או לפי בחירתכם); אנגלית, עברית (RTL), רוסית, גרמנית, פורטוגזית (ברזיל)

</details>

[יומן השינויים](../../CHANGELOG.md) מראה מה חדש, ו[מפת הדרכים](../ROADMAP.md) מה מתוכנן (באנגלית).

## התקנה

### מחנות התוספים של Chrome
[Steam Enhancer בחנות Chrome](https://chromewebstore.google.com/search/steam%20enhancer). ייתכן שבחנות עדיין מוצעת גרסה ישנה יותר מזו שבריפו.

### התקנה ידנית (מצב מפתח)
1. שכפלו/הורידו את הריפו.
2. גשו ל-`chrome://extensions/`.
3. הפעילו **מצב מפתח**.
4. לחצו **Load unpacked** ובחרו את התיקייה `extension` שבריפו.
5. פתחו כל דף חנות/קהילה של Steam — יופיע תג **SE** בפינה הימנית-תחתונה.

## פרטיות

Steam Enhancer **לא אוסף, לא מעביר, ולא מוכר שום מידע אישי**. ההגדרות והנתונים נמצאים באחסון של הדפדפן ולא מגיעים אלינו; מפתחות API, הערות ויעדים נשמרים רק בדפדפן הזה. אין בתוסף בקשה שמציעה פריט למכירה. השינוי היחיד שהוא יכול לעשות בשוק הוא הסרה של הצעה אחת שלכם, אחרי לחיצה ואישור של השם והמחיר. פירוט מלא (באנגלית) ב-[`store-assets/privacy-policy.md`](../../store-assets/privacy-policy.md).

## פיתוח

ראו את ה־Code tour ב־[`AGENTS.md`](../../AGENTS.md) (באנגלית) לסיור קוד (מתאר את 1.6.1; מה שהשתנה מאז ב־[`docs/PLAN-2.0.0.md`](../PLAN-2.0.0.md)), ו-[`CONTRIBUTING.md`](../CONTRIBUTING.md) (באנגלית) להנחיות תרומה.

אין שלב build: עורכים קובץ ולוחצים "reload" ב-`chrome://extensions/`. בדיקות: `node tests/unit-test.js`, `node scripts/check-manifest.js`, `node tests/smoke-test.js`.

## תרומה לפרויקט

Issues ו-PRs מתקבלים בברכה. ראו [`CONTRIBUTING.md`](../CONTRIBUTING.md) להנחיות מלאות (באנגלית) — כללי הקוד המרכזיים: בלי שלב build, בלי ES modules בסקריפטי תוכן, כל קריאת רשת דרך ה-background service worker, ובלי שימוש בקוד מהתוספים המקוריים.

## רישיון

MIT — ראו [`LICENSE`](../../LICENSE).

## תודות

בהשראת העבודה המצוינת של קהילות [Augmented Steam](https://github.com/IsThereAnyDeal/AugmentedSteam) ו-Steam Inventory Helper. זהו מימוש עצמאי מחדש, לא fork.

סימנים מסחריים: "Steam" הוא סימן מסחרי של Valve Corporation. פרויקט זה אינו קשור ל-Valve ואינו מאושר על ידה.

</div>

<!-- solvaris-links:start -->

---

<p align="center" dir="rtl">
  <b>נוצר על ידי Solvaris</b><br>
  <a href="https://solvaris-website.pages.dev/he/projects/steam-enhancer/">דף הפרויקט</a> · <a href="https://solvaris-website.pages.dev/he/">עוד אפליקציות, משחקים ותוספים</a>
</p>

<p align="center">
  <a href="https://www.youtube.com/@solvaris-studio"><img src="https://img.shields.io/badge/YouTube-FF0000?logo=youtube&amp;logoColor=white" alt="YouTube"></a>
  <a href="https://www.instagram.com/sol.varis/"><img src="https://img.shields.io/badge/Instagram-E4405F?logo=instagram&amp;logoColor=white" alt="Instagram"></a>
  <a href="https://www.tiktok.com/@solvaris1"><img src="https://img.shields.io/badge/TikTok-000000?logo=tiktok&amp;logoColor=white" alt="TikTok"></a>
</p>

<p align="center" dir="rtl">
  הפרויקט חינמי. אם הוא עוזר לכם, אפשר לתמוך בפיתוח שלו:
</p>

<p align="center">
  <a href="https://ko-fi.com/solvaris1"><img src="https://img.shields.io/badge/Ko--fi-FF5E5B?logo=kofi&amp;logoColor=white" alt="Ko-fi"></a>
  <a href="https://buymeacoffee.com/solvaris"><img src="https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&amp;logoColor=black" alt="Buy Me a Coffee"></a>
  <a href="https://www.patreon.com/c/Solvaris"><img src="https://img.shields.io/badge/Patreon-FF424D?logo=patreon&amp;logoColor=white" alt="Patreon"></a>
</p>

<!-- solvaris-links:end -->
