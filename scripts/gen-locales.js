#!/usr/bin/env node
// One-off generator for _locales/*/messages.json from a single source table.
// Not loaded by the extension. Run with: node scripts/gen-locales.js
// Rationale: hand-editing 5 near-identical JSON files for ~180 keys is
// extremely error-prone (easy to drop/misalign a key in one language);
// generating all of them from one table keeps every locale in lockstep.

const fs = require('fs');
const path = require('path');

// key: { en, he, ru, de, ptBR }
const T = {
  extName: { en: 'Steam Enhancer', he: 'Steam Enhancer', ru: 'Steam Enhancer', de: 'Steam Enhancer', ptBR: 'Steam Enhancer' },
  extDesc: {
    en: 'All-in-one Steam upgrade: price history, lowest prices, wishlist, market & inventory tools.',
    he: 'שדרוג כולל ל-Steam: היסטוריית מחירים, מחירים נמוכים, רשימת משאלות, market ומלאי.',
    ru: 'Всё для Steam в одном месте: история цен, минимальные цены, список желаемого, рынок и инвентарь.',
    de: 'Das Alles-in-einem-Upgrade für Steam: Preisverlauf, niedrigste Preise, Wunschliste, Markt- und Inventar-Tools.',
    ptBR: 'O upgrade completo para a Steam: histórico de preços, preços mais baixos, lista de desejos, mercado e inventário.'
  },
  panelTitle: { en: 'Steam Enhancer', he: 'Steam Enhancer', ru: 'Steam Enhancer', de: 'Steam Enhancer', ptBR: 'Steam Enhancer' },
  lowestNow: { en: 'Lowest now:', he: 'הנמוך ביותר כעת:', ru: 'Сейчас дешевле всего:', de: 'Aktuell günstigster Preis:', ptBR: 'Preço mais baixo agora:' },
  historicalLow: { en: 'Historical low:', he: 'שפל היסטורי:', ru: 'Исторический минимум:', de: 'Historischer Tiefstpreis:', ptBR: 'Menor preço histórico:' },
  viewOnItad: { en: 'View on ITAD', he: 'צפה ב-ITAD', ru: 'Открыть на ITAD', de: 'Auf ITAD ansehen', ptBR: 'Ver no ITAD' },
  playingNow: { en: 'Playing now:', he: 'משחקים כרגע:', ru: 'Сейчас играют:', de: 'Spielen gerade:', ptBR: 'Jogando agora:' },
  achievements: { en: 'Achievements:', he: 'הישגים:', ru: 'Достижения:', de: 'Erfolge:', ptBR: 'Conquistas:' },
  dlcOwned: { en: 'DLC owned:', he: 'DLC בבעלותך:', ru: 'DLC в наличии:', de: 'DLC im Besitz:', ptBR: 'DLC possuído:' },
  regional: { en: 'Regional:', he: 'אזורי:', ru: 'По регионам:', de: 'Regional:', ptBR: 'Regional:' },
  reviews: { en: 'Reviews:', he: 'ביקורות:', ru: 'Обзоры:', de: 'Rezensionen:', ptBR: 'Avaliações:' },
  cards: { en: 'Cards:', he: 'קלפים:', ru: 'Карточки:', de: 'Karten:', ptBR: 'Cartas:' },
  links: { en: 'Links:', he: 'קישורים:', ru: 'Ссылки:', de: 'Links:', ptBR: 'Links:' },
  community: { en: 'Community:', he: 'קהילה:', ru: 'Сообщество:', de: 'Community:', ptBR: 'Comunidade:' },
  addToWaitlist: { en: 'Add to ITAD waitlist', he: 'הוסף לרשימת המתנה ב-ITAD', ru: 'Добавить в список ожидания ITAD', de: 'Zur ITAD-Warteliste hinzufügen', ptBR: 'Adicionar à lista de espera do ITAD' },
  yourNotes: { en: 'Your notes:', he: 'ההערות שלך:', ru: 'Ваши заметки:', de: 'Deine Notizen:', ptBR: 'Suas notas:' },
  notesPlaceholder: { en: 'Private notes (saved locally)…', he: 'הערות פרטיות (נשמרות מקומית)…', ru: 'Личные заметки (хранятся локально)…', de: 'Private Notizen (lokal gespeichert)…', ptBR: 'Notas privadas (salvas localmente)…' },
  onWishlist: { en: 'On your wishlist', he: 'ברשימת המשאלות שלך', ru: 'В вашем списке желаемого', de: 'Auf deiner Wunschliste', ptBR: 'Na sua lista de desejos' },
  owned: { en: 'OWNED', he: 'בבעלות', ru: 'В НАЛИЧИИ', de: 'IM BESITZ', ptBR: 'POSSUÍDO' },
  wishlist: { en: 'WISHLIST', he: 'במשאלות', ru: 'ЖЕЛАЕМОЕ', de: 'WUNSCHLISTE', ptBR: 'DESEJADO' },
  ignored: { en: 'IGNORED', he: 'התעלמת', ru: 'ИГНОРИРУЕТСЯ', de: 'IGNORIERT', ptBR: 'IGNORADO' },
  earlyAccess: { en: 'EARLY ACCESS', he: 'גישה מוקדמת', ru: 'РАННИЙ ДОСТУП', de: 'EARLY ACCESS', ptBR: 'ACESSO ANTECIPADO' },
  comingSoon: { en: 'COMING SOON', he: 'בקרוב', ru: 'СКОРО', de: 'DEMNÄCHST', ptBR: 'EM BREVE' },
  priceDrop: { en: 'PRICE DROP', he: 'ירידת מחיר', ru: 'СНИЖЕНИЕ ЦЕНЫ', de: 'PREISSENKUNG', ptBR: 'QUEDA DE PREÇO' },
  valueMismatch: { en: 'VALUE MISMATCH', he: 'פער שווי', ru: 'НЕРАВНОЦЕННЫЙ ОБМЕН', de: 'WERTUNTERSCHIED', ptBR: 'VALOR DESIGUAL' },
  drm: { en: 'DRM:', he: 'DRM:', ru: 'DRM:', de: 'DRM:', ptBR: 'DRM:' },
  topTags: { en: 'Top tags:', he: 'תגיות מובילות:', ru: 'Популярные теги:', de: 'Top-Tags:', ptBR: 'Principais tags:' },
  exportCsv: { en: 'Export CSV', he: 'ייצא CSV', ru: 'Экспорт в CSV', de: 'CSV exportieren', ptBR: 'Exportar CSV' },
  exportJson: { en: 'Export JSON', he: 'ייצא JSON', ru: 'Экспорт в JSON', de: 'JSON exportieren', ptBR: 'Exportar JSON' },
  copyAsText: { en: 'Copy as text', he: 'העתק כטקסט', ru: 'Копировать как текст', de: 'Als Text kopieren', ptBR: 'Copiar como texto' },
  estimateValue: { en: 'Estimate value', he: 'אמוד שווי', ru: 'Оценить стоимость', de: 'Wert schätzen', ptBR: 'Estimar valor' },
  findDuplicates: { en: 'Find duplicates', he: 'מצא כפילויות', ru: 'Найти дубликаты', de: 'Duplikate finden', ptBR: 'Encontrar duplicatas' },
  markDuplicates: { en: 'Mark duplicates', he: 'סמן כפילויות', ru: 'Отметить дубликаты', de: 'Duplikate markieren', ptBR: 'Marcar duplicatas' },
  cardSetProgress: { en: 'Card set progress', he: 'התקדמות סטי קלפים', ru: 'Прогресс наборов карточек', de: 'Kartenset-Fortschritt', ptBR: 'Progresso do conjunto de cartas' },
  filterByName: { en: 'Filter by name…', he: 'סינון לפי שם…', ru: 'Фильтр по названию…', de: 'Nach Name filtern…', ptBR: 'Filtrar por nome…' },
  tradeSummary: { en: 'Trade summary (estimated)', he: 'סיכום עסקה (אומדן)', ru: 'Сводка обмена (оценка)', de: 'Tausch-Übersicht (geschätzt)', ptBR: 'Resumo da troca (estimado)' },
  youOffer: { en: 'You offer', he: 'אתה מציע', ru: 'Вы предлагаете', de: 'Du bietest', ptBR: 'Você oferece' },
  theyOffer: { en: 'They offer', he: 'הם מציעים', ru: 'Вам предлагают', de: 'Gegenüber bietet', ptBR: 'Eles oferecem' },
  difference: { en: 'Difference', he: 'הפרש', ru: 'Разница', de: 'Differenz', ptBR: 'Diferença' },
  clearCache: { en: 'Clear cache', he: 'נקה מטמון', ru: 'Очистить кэш', de: 'Cache leeren', ptBR: 'Limpar cache' },
  viewOnMarket: { en: 'View on Market', he: 'צפה ב-Market', ru: 'Открыть на площадке', de: 'Im Markt ansehen', ptBR: 'Ver no Mercado' },
  remainingCardDrops: { en: 'Your remaining card drops', he: 'drops קלפים שנותרו', ru: 'Оставшиеся карточки', de: 'Verbleibende Kartendrops', ptBR: 'Cartas restantes para dropar' },
  openStore: { en: 'Open Steam Store', he: 'פתח את חנות Steam', ru: 'Открыть магазин Steam', de: 'Steam Store öffnen', ptBR: 'Abrir a Steam Store' },
  myWishlist: { en: 'My Wishlist', he: 'רשימת המשאלות שלי', ru: 'Мой список желаемого', de: 'Meine Wunschliste', ptBR: 'Minha lista de desejos' },
  myInventory: { en: 'My Inventory', he: 'המלאי שלי', ru: 'Мой инвентарь', de: 'Mein Inventar', ptBR: 'Meu inventário' },
  tShowLowest: { en: 'Show lowest prices', he: 'הצג מחירים נמוכים', ru: 'Показывать минимальные цены', de: 'Niedrigste Preise anzeigen', ptBR: 'Mostrar preços mais baixos' },
  tHighlightOwned: { en: 'Highlight owned games', he: 'הדגש משחקים בבעלות', ru: 'Выделять игры в наличии', de: 'Besessene Spiele hervorheben', ptBR: 'Destacar jogos possuídos' },
  tHighlightWish: { en: 'Highlight wishlisted', he: 'הדגש משחקים במשאלות', ru: 'Выделять из списка желаемого', de: 'Wunschliste hervorheben', ptBR: 'Destacar lista de desejos' },
  tHideIgnored: { en: 'Hide ignored in search', he: "הסתר 'התעלמתי' בחיפוש", ru: 'Скрывать игнорируемое в поиске', de: 'Ignorierte in Suche ausblenden', ptBR: 'Ocultar ignorados na busca' },
  tShowProton: { en: 'Show ProtonDB rating', he: 'הצג דירוג ProtonDB', ru: 'Показывать рейтинг ProtonDB', de: 'ProtonDB-Bewertung anzeigen', ptBR: 'Mostrar avaliação do ProtonDB' },
  tShowRegional: { en: 'Show regional prices', he: 'הצג מחירים אזוריים', ru: 'Показывать региональные цены', de: 'Regionale Preise anzeigen', ptBR: 'Mostrar preços regionais' },
  tNotifyDeals: { en: 'Notify on wishlist deals', he: 'התרעות על מבצעים ברשימת משאלות', ru: 'Уведомлять о скидках из списка желаемого', de: 'Bei Wunschlisten-Angeboten benachrichtigen', ptBR: 'Notificar ofertas da lista de desejos' },
  allSettings: { en: 'All settings…', he: 'כל ההגדרות…', ru: 'Все настройки…', de: 'Alle Einstellungen…', ptBR: 'Todas as configurações…' },

  // --- v1.4.0 additions ---
  checkingDeals: { en: 'Checking deals…', he: 'בודק מבצעים…', ru: 'Проверка предложений…', de: 'Angebote werden geprüft…', ptBR: 'Verificando ofertas…' },
  noDealData: { en: 'No deal data', he: 'אין נתוני מבצע', ru: 'Нет данных о цене', de: 'Keine Preisdaten', ptBR: 'Sem dados de preço' },
  needsItadKeyMsg: { en: 'Add a free IsThereAnyDeal API key to see prices.', he: 'הוסף מפתח API חינמי של IsThereAnyDeal כדי לראות מחירים.', ru: 'Добавьте бесплатный API-ключ IsThereAnyDeal, чтобы видеть цены.', de: 'Füge einen kostenlosen IsThereAnyDeal-API-Schlüssel hinzu, um Preise zu sehen.', ptBR: 'Adicione uma chave de API gratuita do IsThereAnyDeal para ver os preços.' },
  openOptionsLink: { en: 'Open settings →', he: 'פתח הגדרות ←', ru: 'Открыть настройки →', de: 'Einstellungen öffnen →', ptBR: 'Abrir configurações →' },
  setPricePerAlerts: { en: 'set per-price alerts', he: 'הגדר התראות לפי מחיר', ru: 'настройка оповещений о цене', de: 'preisbasierte Alarme einrichten', ptBR: 'definir alertas de preço' },
  protonDbLabel: { en: 'ProtonDB:', he: 'ProtonDB:', ru: 'ProtonDB:', de: 'ProtonDB:', ptBR: 'ProtonDB:' },
  reportsWord: { en: 'reports', he: 'דיווחים', ru: 'отчётов', de: 'Berichte', ptBR: 'relatórios' },
  hltbLabel: { en: 'HowLongToBeat:', he: 'HowLongToBeat:', ru: 'HowLongToBeat:', de: 'HowLongToBeat:', ptBR: 'HowLongToBeat:' },
  searchWord: { en: 'Search', he: 'חיפוש', ru: 'Поиск', de: 'Suchen', ptBR: 'Buscar' },
  easiestWord: { en: 'easiest', he: 'הקל ביותר', ru: 'самое лёгкое', de: 'einfachste', ptBR: 'mais fácil' },
  rarestWord: { en: 'rarest', he: 'הנדיר ביותר', ru: 'самое редкое', de: 'seltenste', ptBR: 'mais raro' },
  positiveWord: { en: 'positive', he: 'חיוביות', ru: 'положительных', de: 'positiv', ptBR: 'positivas' },
  negativeWord: { en: 'negative', he: 'שליליות', ru: 'отрицательных', de: 'negativ', ptBR: 'negativas' },
  cardsMarket: { en: 'Cards market', he: 'שוק קלפים', ru: 'Рынок карточек', de: 'Kartenmarkt', ptBR: 'Mercado de cartas' },
  earlyAccessDesc: { en: 'This game is in active development.', he: 'המשחק הזה בפיתוח פעיל.', ru: 'Эта игра находится в активной разработке.', de: 'Dieses Spiel befindet sich in aktiver Entwicklung.', ptBR: 'Este jogo está em desenvolvimento ativo.' },
  comingSoonDesc: { en: 'Not released yet.', he: 'עדיין לא יצא.', ru: 'Ещё не вышла.', de: 'Noch nicht veröffentlicht.', ptBR: 'Ainda não foi lançado.' },
  thirdPartyDrm: { en: '3rd-party DRM', he: 'DRM צד שלישי', ru: 'Стороннее DRM', de: 'DRM von Drittanbietern', ptBR: 'DRM de terceiros' },
  reloadWithFilter: { en: 'Reload with filter:', he: 'טען מחדש עם פילטר:', ru: 'Перезагрузить с фильтром:', de: 'Mit Filter neu laden:', ptBR: 'Recarregar com filtro:' },
  allLanguages: { en: 'All languages', he: 'כל השפות', ru: 'Все языки', de: 'Alle Sprachen', ptBR: 'Todos os idiomas' },
  recentOnly: { en: 'Recent only', he: 'רק אחרונות', ru: 'Только недавние', de: 'Nur aktuelle', ptBR: 'Somente recentes' },
  positiveOnly: { en: 'Positive only', he: 'רק חיוביות', ru: 'Только положительные', de: 'Nur positive', ptBR: 'Somente positivas' },
  negativeOnly: { en: 'Negative only', he: 'רק שליליות', ru: 'Только отрицательные', de: 'Nur negative', ptBR: 'Somente negativas' },
  minHrsPlaceholder: { en: 'min hrs', he: 'שעות מינ׳', ru: 'мин. часов', de: 'Min. Std.', ptBR: 'horas mín.' },
  minWordsPlaceholder: { en: 'min words', he: 'מילים מינ׳', ru: 'мин. слов', de: 'Min. Wörter', ptBR: 'palavras mín.' },
  anyRecommendation: { en: 'Any recommendation', he: 'כל המלצה', ru: 'Любая рекомендация', de: 'Beliebige Empfehlung', ptBR: 'Qualquer recomendação' },
  recommendedOnly: { en: 'Recommended only', he: 'מומלץ בלבד', ru: 'Только рекомендованные', de: 'Nur empfohlen', ptBR: 'Somente recomendados' },
  notRecommendedOnly: { en: 'Not recommended only', he: 'לא מומלץ בלבד', ru: 'Только нерекомендованные', de: 'Nur nicht empfohlen', ptBR: 'Somente não recomendados' },
  liveFilterLabel: { en: 'Live filter loaded reviews:', he: 'סינון חי של ביקורות טעונות:', ru: 'Живой фильтр загруженных обзоров:', de: 'Live-Filter für geladene Rezensionen:', ptBR: 'Filtro em tempo real das avaliações carregadas:' },
  applyWord: { en: 'Apply', he: 'החל', ru: 'Применить', de: 'Anwenden', ptBR: 'Aplicar' },
  resetWord: { en: 'Reset', he: 'איפוס', ru: 'Сбросить', de: 'Zurücksetzen', ptBR: 'Redefinir' },
  shownWord: { en: 'shown', he: 'מוצגות', ru: 'показано', de: 'angezeigt', ptBR: 'exibidas' },
  noReviewCardsYet: { en: 'No review cards found on this page yet.', he: 'לא נמצאו כרטיסי ביקורת בדף זה עדיין.', ru: 'На этой странице пока нет карточек обзоров.', de: 'Auf dieser Seite wurden noch keine Rezensionen gefunden.', ptBR: 'Nenhuma avaliação encontrada nesta página ainda.' },
  alreadyOwnedInPackage: { en: 'Already owned in package:', he: 'כבר בבעלותך בחבילה:', ru: 'Уже в наличии из набора:', de: 'Bereits im Paket enthalten:', ptBR: 'Já possuído no pacote:' },
  lowWord: { en: 'low', he: 'שפל', ru: 'минимум', de: 'Tief', ptBR: 'mínimo' },
  priceHistoryLabel: { en: 'Price history:', he: 'היסטוריית מחיר:', ru: 'История цен:', de: 'Preisverlauf:', ptBR: 'Histórico de preços:' },
  boosterPackCreator: { en: 'Booster pack creator', he: 'יצירת booster pack', ru: 'Создание бустер-паков', de: 'Booster-Pack-Ersteller', ptBR: 'Criador de pacotes de reforço' },
  foilCards: { en: 'Foil cards', he: 'קלפי Foil', ru: 'Фольгированные карточки', de: 'Foil-Karten', ptBR: 'Cartas foil' },
  bundleMath: { en: 'Bundle math:', he: 'חישוב Bundle:', ru: 'Расчёт набора:', de: 'Bundle-Rechnung:', ptBR: 'Cálculo do pacote:' },
  itemsSeparately: { en: 'items separately', he: 'פריטים בנפרד', ru: 'товаров по отдельности', de: 'Artikel einzeln', ptBR: 'itens separadamente' },
  vsBundle: { en: 'vs bundle', he: 'מול Bundle', ru: 'против набора', de: 'vs. Bundle', ptBR: 'vs. pacote' },
  saveWord: { en: 'SAVE', he: 'חיסכון', ru: 'ЭКОНОМИЯ', de: 'SPARE', ptBR: 'ECONOMIZE' },
  inBundle: { en: 'in bundle', he: 'ב-Bundle', ru: 'в наборе', de: 'im Bundle', ptBR: 'no pacote' },
  bundleNotCheaper: { en: 'bundle is not cheaper here', he: 'ה-Bundle לא זול יותר כאן', ru: 'набор здесь не выгоднее', de: 'Bundle ist hier nicht günstiger', ptBR: 'o pacote não é mais barato aqui' },
  alertMeAt: { en: 'Alert me at:', he: 'התרע לי במחיר:', ru: 'Оповестить при цене:', de: 'Benachrichtige mich bei:', ptBR: 'Avise-me em:' },
  alertMeAtPlaceholder: { en: 'alert me at…', he: 'התרע לי במחיר…', ru: 'оповестить при…', de: 'benachrichtige bei…', ptBR: 'avise-me em…' },
  alertCheckedHourly: { en: 'checked hourly — enable in Options → Notifications', he: 'נבדק כל שעה — הפעל באפשרויות ← התראות', ru: 'проверяется ежечасно — включите в Настройки → Уведомления', de: 'stündlich geprüft — aktivieren unter Optionen → Benachrichtigungen', ptBR: 'verificado a cada hora — ative em Opções → Notificações' },
  mostHelpfulReview: { en: 'Most helpful review', he: 'הביקורת המועילה ביותר', ru: 'Самый полезный обзор', de: 'Hilfreichste Rezension', ptBR: 'Avaliação mais útil' },
  foundHelpfulWord: { en: 'found it helpful', he: 'מצאו אותה מועילה', ru: 'сочли полезным', de: 'fanden das hilfreich', ptBR: 'acharam útil' },
  possibleReviewBomb: { en: 'POSSIBLE REVIEW BOMB', he: 'ייתכן וזו הצפת ביקורות שליליות', ru: 'ВОЗМОЖНАЯ ВОЛНА НЕГАТИВНЫХ ОБЗОРОВ', de: 'MÖGLICHE REZENSIONS-BOMBE', ptBR: 'POSSÍVEL AVALANCHE DE AVALIAÇÕES NEGATIVAS' },
  last3Days: { en: 'last 3 days', he: '3 הימים האחרונים', ru: 'последние 3 дня', de: 'letzte 3 Tage', ptBR: 'últimos 3 dias' },
  negativeVs: { en: 'negative vs', he: 'שליליות מול', ru: 'отрицательных против', de: 'negativ vs.', ptBR: 'negativas vs.' },
  baselineWord: { en: 'baseline', he: 'קו בסיס', ru: 'базовый уровень', de: 'Basiswert', ptBR: 'referência' },
  ownedByFriends: { en: 'Owned by friends:', he: 'בבעלות חברים:', ru: 'Есть у друзей:', de: 'Von Freunden besessen:', ptBR: 'Possuído por amigos:' },
  ofWord: { en: 'of', he: 'מתוך', ru: 'из', de: 'von', ptBR: 'de' },
  friendsCheckedSampled: { en: 'friends checked (sampled, private profiles excluded)', he: 'חברים נבדקו (מדגם, פרופילים פרטיים לא נכללים)', ru: 'друзей проверено (выборка, приватные профили не учтены)', de: 'Freunde geprüft (Stichprobe, private Profile ausgeschlossen)', ptBR: 'amigos verificados (amostra, perfis privados excluídos)' },
  sinceLastVisit: { en: 'since your last visit', he: 'מאז הביקור האחרון שלך', ru: 'с момента вашего последнего визита', de: 'seit deinem letzten Besuch', ptBR: 'desde sua última visita' },
  bundleSavings: { en: 'Bundle savings', he: 'חיסכון ב-Bundle', ru: 'Экономия в наборе', de: 'Bundle-Ersparnis', ptBR: 'Economia no pacote' },

  // Search/wishlist
  hideForeverTitle: { en: 'Hide forever (extension blocklist)', he: 'הסתר לצמיתות (רשימת חסימה של התוסף)', ru: 'Скрыть навсегда (чёрный список расширения)', de: 'Für immer ausblenden (Sperrliste der Erweiterung)', ptBR: 'Ocultar para sempre (lista de bloqueio da extensão)' },
  copiedToClipboard: { en: 'Copied wishlist to clipboard.', he: 'רשימת המשאלות הועתקה ללוח.', ru: 'Список желаемого скопирован в буфер обмена.', de: 'Wunschliste in die Zwischenablage kopiert.', ptBR: 'Lista de desejos copiada para a área de transferência.' },
  vsLow: { en: 'vs low', he: 'מול השפל', ru: 'от минимума', de: 'vs. Tief', ptBR: 'vs. mínimo' },
  atTarget: { en: 'AT TARGET', he: 'ביעד', ru: 'ЦЕЛЬ ДОСТИГНУТА', de: 'ZIEL ERREICHT', ptBR: 'NA META' },

  // Market
  marketQuickTools: { en: 'Market quick tools', he: 'כלים מהירים ל-Market', ru: 'Быстрые инструменты площадки', de: 'Markt-Schnellwerkzeuge', ptBR: 'Ferramentas rápidas do mercado' },
  undercutBtn: { en: 'Undercut', he: 'תמחור מתחת', ru: 'Демпинг', de: 'Unterbieten', ptBR: 'Baixar preço' },
  copyHashBtn: { en: 'Copy hash name', he: 'העתק hash name', ru: 'Копировать hash-имя', de: 'Hash-Namen kopieren', ptBR: 'Copiar nome hash' },
  openSteamDbBtn: { en: 'Open SteamDB', he: 'פתח SteamDB', ru: 'Открыть SteamDB', de: 'SteamDB öffnen', ptBR: 'Abrir SteamDB' },
  salesSummaryBtn: { en: 'Sales summary', he: 'סיכום מכירות', ru: 'Сводка продаж', de: 'Verkaufsübersicht', ptBR: 'Resumo de vendas' },
  buyOrderHelperBtn: { en: 'Buy-order helper', he: 'עוזר הזמנת קנייה', ru: 'Помощник ордеров на покупку', de: 'Kaufauftrags-Helfer', ptBR: 'Assistente de ordem de compra' },
  currencyConverter: { en: 'Currency converter', he: 'ממיר מטבעות', ru: 'Конвертер валют', de: 'Währungsrechner', ptBR: 'Conversor de moeda' },
  convertBtn: { en: 'Convert', he: 'המר', ru: 'Конвертировать', de: 'Umrechnen', ptBR: 'Converter' },
  priceHistoryChart: { en: 'Market price history', he: 'היסטוריית מחיר ב-Market', ru: 'История цен на площадке', de: 'Markt-Preisverlauf', ptBR: 'Histórico de preços do mercado' },
  needsLoginForChart: { en: 'Sign in to Steam to see this chart.', he: 'התחבר ל-Steam כדי לראות את הגרף.', ru: 'Войдите в Steam, чтобы увидеть график.', de: 'Melde dich bei Steam an, um dieses Diagramm zu sehen.', ptBR: 'Faça login na Steam para ver este gráfico.' },

  // Inventory
  valueHistoryBtn: { en: 'Value history', he: 'היסטוריית שווי', ru: 'История стоимости', de: 'Wertverlauf', ptBR: 'Histórico de valor' },
  sortByValueBtn: { en: 'Sort by value ↓', he: 'מיון לפי שווי ↓', ru: 'Сортировка по стоимости ↓', de: 'Nach Wert sortieren ↓', ptBR: 'Ordenar por valor ↓' },
  groupByTypeBtn: { en: 'Group by type', he: 'קיבוץ לפי סוג', ru: 'Группировать по типу', de: 'Nach Typ gruppieren', ptBR: 'Agrupar por tipo' },
  rarityBreakdownBtn: { en: 'Rarity/quality breakdown', he: 'פירוט לפי נדירות/איכות', ru: 'Разбивка по редкости/качеству', de: 'Seltenheit/Qualität-Aufschlüsselung', ptBR: 'Detalhamento por raridade/qualidade' },
  selectItemsBtn: { en: 'Select items', he: 'בחירת פריטים', ru: 'Выбрать предметы', de: 'Gegenstände auswählen', ptBR: 'Selecionar itens' },
  selectingBtn: { en: 'Selecting… (click to stop)', he: 'בוחר… (לחץ לעצירה)', ru: 'Выбор… (нажмите, чтобы остановить)', de: 'Auswahl läuft… (zum Stoppen klicken)', ptBR: 'Selecionando… (clique para parar)' },
  cs2StickerBtn: { en: 'CS2 sticker prices', he: 'מחירי מדבקות CS2', ru: 'Цены на наклейки CS2', de: 'CS2-Sticker-Preise', ptBR: 'Preços de adesivos CS2' },
  exportJsonBtn: { en: 'Export JSON', he: 'ייצא JSON', ru: 'Экспорт в JSON', de: 'JSON exportieren', ptBR: 'Exportar JSON' },

  // Trade offer
  checkSteamRep: { en: 'Check on SteamRep', he: 'בדוק ב-SteamRep', ru: 'Проверить на SteamRep', de: 'Auf SteamRep prüfen', ptBR: 'Verificar no SteamRep' },
  holdToConfirmTitle: { en: 'Hold for 2 seconds to confirm', he: 'החזק 2 שניות לאישור', ru: 'Удерживайте 2 секунды для подтверждения', de: '2 Sekunden halten zum Bestätigen', ptBR: 'Segure por 2 segundos para confirmar' },
  holdToConfirmTrade: { en: 'Hold to confirm trade', he: 'החזק לאישור העסקה', ru: 'Удерживайте для подтверждения обмена', de: 'Halten, um Tausch zu bestätigen', ptBR: 'Segure para confirmar a troca' },
  useNormalButton: { en: 'use normal button', he: 'השתמש בכפתור הרגיל', ru: 'использовать обычную кнопку', de: 'normalen Button verwenden', ptBR: 'usar botão normal' },
  countingItems: { en: 'Counting items…', he: 'סופר פריטים…', ru: 'Подсчёт предметов…', de: 'Artikel werden gezählt…', ptBR: 'Contando itens…' },
  itemsWord: { en: 'items', he: 'פריטים', ru: 'предметов', de: 'Artikel', ptBR: 'itens' },
  estWord: { en: 'est.', he: 'אומדן', ru: 'оценка', de: 'geschätzt', ptBR: 'estimado' },
  reviewCarefully: { en: 'Review carefully before accepting.', he: 'בדוק בעיון לפני אישור.', ru: 'Внимательно проверьте перед принятием.', de: 'Vor dem Annehmen sorgfältig prüfen.', ptBR: 'Revise com cuidado antes de aceitar.' },

  // Profile / library / badges
  libraryLastSeen: { en: 'Library (last seen):', he: 'ספרייה (נראתה לאחרונה):', ru: 'Библиотека (последний раз видели):', de: 'Bibliothek (zuletzt gesehen):', ptBR: 'Biblioteca (visto por último):' },
  gamesWord: { en: 'games', he: 'משחקים', ru: 'игр', de: 'Spiele', ptBR: 'jogos' },
  hoursTotal: { en: 'hours total', he: 'שעות בסך הכל', ru: 'часов всего', de: 'Stunden insgesamt', ptBR: 'horas no total' },
  atCurrentPrices: { en: 'at current prices', he: 'לפי מחירים נוכחיים', ru: 'по текущим ценам', de: 'zu aktuellen Preisen', ptBR: 'pelos preços atuais' },
  mediaLabel: { en: 'Media:', he: 'מדיה:', ru: 'Медиа:', de: 'Medien:', ptBR: 'Mídia:' },
  badgesLabel: { en: 'Badges:', he: 'Badges:', ru: 'Значки:', de: 'Abzeichen:', ptBR: 'Emblemas:' },
  badgesWord: { en: 'badges', he: 'badges', ru: 'значков', de: 'Abzeichen', ptBR: 'emblemas' },
  libraryWord: { en: 'Library', he: 'ספרייה', ru: 'Библиотека', de: 'Bibliothek', ptBR: 'Biblioteca' },
  sortPlaytimeDesc: { en: 'Sort: playtime ↓', he: 'מיון: זמן משחק ↓', ru: 'Сортировка: время игры ↓', de: 'Sortieren: Spielzeit ↓', ptBR: 'Ordenar: tempo de jogo ↓' },
  neverPlayedFirst: { en: 'Never played first', he: 'לא שוחקו קודם', ru: 'Неигранные сначала', de: 'Nie gespielte zuerst', ptBR: 'Nunca jogados primeiro' },
  sortAZ: { en: 'A → Z', he: 'א ← ת', ru: 'А → Я', de: 'A → Z', ptBR: 'A → Z' },
  showUnplayedOnly: { en: 'Show unplayed only', he: 'הצג רק לא-משוחקים', ru: 'Показать только неигранные', de: 'Nur ungespielte anzeigen', ptBR: 'Mostrar somente não jogados' },
  estimateLibraryValue: { en: 'Estimate library value', he: 'אמוד שווי ספרייה', ru: 'Оценить стоимость библиотеки', de: 'Bibliothekswert schätzen', ptBR: 'Estimar valor da biblioteca' },
  badgeSummaryThisPage: { en: 'badge summary (this page)', he: 'סיכום badges (עמוד זה)', ru: 'сводка значков (эта страница)', de: 'Abzeichen-Übersicht (diese Seite)', ptBR: 'resumo de emblemas (esta página)' },
  badgesShown: { en: 'badges shown', he: 'badges מוצגים', ru: 'значков показано', de: 'Abzeichen angezeigt', ptBR: 'emblemas exibidos' },
  withProgress: { en: 'with progress', he: 'עם התקדמות', ru: 'с прогрессом', de: 'mit Fortschritt', ptBR: 'com progresso' },
  totalWord: { en: 'total', he: 'סה"כ', ru: 'всего', de: 'insgesamt', ptBR: 'no total' },
  closestToNextLevel: { en: 'Closest to next level:', he: 'הקרובים ביותר לרמה הבאה:', ru: 'Ближе всего к следующему уровню:', de: 'Am nächsten am nächsten Level:', ptBR: 'Mais próximos do próximo nível:' },

  // Common.js
  fabTitle: { en: 'Steam Enhancer settings', he: 'הגדרות Steam Enhancer', ru: 'Настройки Steam Enhancer', de: 'Steam Enhancer-Einstellungen', ptBR: 'Configurações do Steam Enhancer' },
  gotIt: { en: 'Got it', he: 'הבנתי', ru: 'Понятно', de: 'Verstanden', ptBR: 'Entendi' },
  letsGo: { en: "Let's go", he: 'בואו נתחיל', ru: 'Начнём', de: "Los geht's", ptBR: 'Vamos lá' },
  welcomeTitle: { en: 'Welcome to Steam Enhancer', he: 'ברוכים הבאים ל-Steam Enhancer', ru: 'Добро пожаловать в Steam Enhancer', de: 'Willkommen bei Steam Enhancer', ptBR: 'Bem-vindo ao Steam Enhancer' },
  thanksForUpdating: { en: 'Thanks for updating!', he: 'תודה על העדכון!', ru: 'Спасибо за обновление!', de: 'Danke fürs Aktualisieren!', ptBR: 'Obrigado por atualizar!' },
  changelogItadKey: {
    en: 'Important: price features need a free IsThereAnyDeal API key. Get one at isthereanydeal.com/apps/my/ and paste it in Options → Prices & keys.',
    he: 'חשוב: פיצ׳רי המחיר דורשים מפתח API חינמי של IsThereAnyDeal. קבלו אחד ב-isthereanydeal.com/apps/my/ והדביקו באפשרויות ← מחירים ומפתחות.',
    ru: 'Важно: для функций цен нужен бесплатный API-ключ IsThereAnyDeal. Получите его на isthereanydeal.com/apps/my/ и вставьте в Настройки → Цены и ключи.',
    de: 'Wichtig: Die Preisfunktionen brauchen einen kostenlosen IsThereAnyDeal-API-Schlüssel. Hol dir einen unter isthereanydeal.com/apps/my/ und füge ihn unter Optionen → Preise & Schlüssel ein.',
    ptBR: 'Importante: os recursos de preço precisam de uma chave de API gratuita do IsThereAnyDeal. Obtenha uma em isthereanydeal.com/apps/my/ e cole em Opções → Preços e chaves.'
  },

  // v1.5.0
  netWord: { en: 'you get', he: 'תקבל', ru: 'вы получите', de: 'du erhältst', ptBR: 'você recebe' },

  // v1.5.0 — strings that were hardcoded English in content scripts.
  // {0}, {1}… are filled in by SE.t(key, ...values).
  invReadFailed: {
    en: 'Could not read inventory.',
    he: 'לא הצלחנו לקרוא את המלאי.',
    ru: 'Не удалось прочитать инвентарь.',
    de: 'Inventar konnte nicht gelesen werden.',
    ptBR: 'Não foi possível ler o inventário.'
  },
  invNoDuplicates: {
    en: 'No duplicates.',
    he: 'אין כפילויות.',
    ru: 'Дубликатов нет.',
    de: 'Keine Duplikate.',
    ptBR: 'Nenhuma duplicata.'
  },
  invMarkedDuplicates: {
    en: 'Marked {0} duplicate tiles in amber.',
    he: 'סומנו {0} כפילויות בכתום.',
    ru: 'Отмечено дубликатов: {0} (янтарным).',
    de: '{0} Duplikate bernsteinfarben markiert.',
    ptBR: '{0} duplicatas marcadas em âmbar.'
  },
  invNoCards: {
    en: 'No trading cards in current inventory view.',
    he: 'אין קלפי מסחר בתצוגת המלאי הנוכחית.',
    ru: 'В текущем инвентаре нет коллекционных карточек.',
    de: 'Keine Sammelkarten in der aktuellen Inventaransicht.',
    ptBR: 'Nenhuma carta colecionável na visualização atual do inventário.'
  },
  invNoTiles: {
    en: 'No inventory tiles found.',
    he: 'לא נמצאו פריטים במלאי.',
    ru: 'Предметы инвентаря не найдены.',
    de: 'Keine Inventar-Kacheln gefunden.',
    ptBR: 'Nenhum item do inventário encontrado.'
  },
  invPricingForSort: {
    en: 'Pricing tiles for sort (first 60)…',
    he: 'מתמחר פריטים למיון (60 הראשונים)…',
    ru: 'Оцениваем предметы для сортировки (первые 60)…',
    de: 'Bewerte Kacheln zum Sortieren (die ersten 60)…',
    ptBR: 'Precificando itens para ordenar (os primeiros 60)…'
  },
  invSorted: { en: 'Sorted {0} items, {1} with a price. Items without a price are last.', he: 'מוינו {0} פריטים, ל-{1} יש מחיר. פריטים בלי מחיר בסוף.', ru: 'Отсортировано: {0}, с ценой: {1}. Предметы без цены в конце.', de: '{0} Gegenstände sortiert, {1} mit Preis. Ohne Preis stehen sie am Ende.', ptBR: '{0} itens ordenados, {1} com preço. Os sem preço ficam no fim.' },
  invGrouped: {
    en: 'Grouped {0} tiles into {1} type(s): {2}',
    he: 'קובצו {0} פריטים ל-{1} סוגים: {2}',
    ru: 'Сгруппировано предметов: {0}, типов: {1}: {2}',
    de: '{0} Kacheln in {1} Typ(en) gruppiert: {2}',
    ptBR: '{0} itens agrupados em {1} tipo(s): {2}'
  },
  invNoRarity: {
    en: 'No rarity/quality tags found on items in this inventory.',
    he: 'לא נמצאו תגיות נדירות/איכות בפריטי המלאי הזה.',
    ru: 'У предметов этого инвентаря нет меток редкости/качества.',
    de: 'Keine Seltenheits-/Qualitäts-Tags in diesem Inventar gefunden.',
    ptBR: 'Nenhuma etiqueta de raridade/qualidade nos itens deste inventário.'
  },
  invSelectionOn: {
    en: 'Selection mode on — {0} selected',
    he: 'מצב בחירה פעיל — {0} נבחרו',
    ru: 'Режим выбора — выбрано: {0}',
    de: 'Auswahlmodus an — {0} ausgewählt',
    ptBR: 'Modo de seleção ativo — {0} selecionado(s)'
  },
  invNoneSelected: { en: 'No items selected. Click "Select items", then tick items.', he: 'לא נבחרו פריטים. לוחצים על "בחירת פריטים" ומסמנים פריטים.', ru: 'Ничего не выбрано. Нажмите «Выбрать предметы» и отметьте нужные.', de: 'Nichts ausgewählt. Klicke auf „Gegenstände auswählen“ und markiere sie.', ptBR: 'Nenhum item selecionado. Clique em "Selecionar itens" e marque-os.' },
  invNoneMarketableSelected: {
    en: 'None of the selected items are marketable.',
    he: 'אף אחד מהפריטים שנבחרו אינו סחיר.',
    ru: 'Ни один из выбранных предметов нельзя продать.',
    de: 'Keiner der ausgewählten Gegenstände ist handelbar.',
    ptBR: 'Nenhum dos itens selecionados é comercializável.'
  },
  invFewSnapshots: { en: 'Only {0} full value(s) saved so far. Each time "Estimate value" finishes pricing every item, one is saved.', he: 'נשמרו עד כה {0} ערכים מלאים. ערך נשמר בכל פעם ש"הערכת שווי" מסיימת לתמחר את כל הפריטים.', ru: 'Сохранено полных оценок: {0}. Оценка сохраняется, когда все предметы получили ответ о цене.', de: 'Bisher {0} vollständige Werte gespeichert. Gespeichert wird, sobald alle Gegenstände abgefragt sind.', ptBR: 'Só {0} valor(es) completo(s) salvo(s). Um é salvo sempre que todos os itens são consultados.' },
  invSnapshotsRecorded: {
    en: '{0} snapshots recorded from your own "Estimate value" clicks on this page.',
    he: 'נרשמו {0} תמונות מצב מהלחיצות שלך על "הערך שווי" בעמוד הזה.',
    ru: 'Снимков записано: {0} — по вашим нажатиям «Оценить стоимость» на этой странице.',
    de: '{0} Momentaufnahmen aus deinen Klicks auf „Wert schätzen“ auf dieser Seite.',
    ptBR: '{0} registros feitos a partir dos seus cliques em "Estimar valor" nesta página.'
  },
  invNoStickers: {
    en: 'No stickers visible (open your CS2 inventory).',
    he: 'לא נראות מדבקות (פתח את מלאי ה-CS2 שלך).',
    ru: 'Наклейки не видны (откройте инвентарь CS2).',
    de: 'Keine Sticker sichtbar (öffne dein CS2-Inventar).',
    ptBR: 'Nenhum adesivo visível (abra seu inventário do CS2).'
  },
  invNoMarketable: {
    en: 'No marketable items in current view.',
    he: 'אין פריטים סחירים בתצוגה הנוכחית.',
    ru: 'В текущем виде нет продаваемых предметов.',
    de: 'Keine handelbaren Gegenstände in der aktuellen Ansicht.',
    ptBR: 'Nenhum item comercializável na visualização atual.'
  },
  libTotalHours: {
    en: 'Total: {0} hours',
    he: 'סה"כ: {0} שעות',
    ru: 'Всего: {0} ч',
    de: 'Gesamt: {0} Stunden',
    ptBR: 'Total: {0} horas'
  },
  libPricing: {
    en: 'Pricing {0}/{1} games (sampled)…',
    he: 'מתמחר {0}/{1} משחקים (מדגם)…',
    ru: 'Оцениваем игр: {0}/{1} (выборка)…',
    de: 'Bewerte {0}/{1} Spiele (Stichprobe)…',
    ptBR: 'Precificando {0}/{1} jogos (amostra)…'
  },
  libValueResult: {
    en: 'Sampled {0}/{1} · avg {2} · estimate ≈ {3} at CURRENT prices across {4} games (not what you paid — Steam doesn\'t expose purchase history)',
    he: 'נדגמו {0}/{1} · ממוצע {2} · הערכה ≈ {3} לפי המחירים הנוכחיים עבור {4} משחקים (לא מה ששילמת — Steam לא חושף היסטוריית רכישות)',
    ru: 'Оценено {0}/{1} · в среднем {2} · итого ≈ {3} по ТЕКУЩИМ ценам для {4} игр (не то, что вы заплатили — Steam не раскрывает историю покупок)',
    de: '{0}/{1} bewertet · Ø {2} · Schätzung ≈ {3} zu AKTUELLEN Preisen für {4} Spiele (nicht, was du bezahlt hast — Steam gibt keine Kaufhistorie heraus)',
    ptBR: '{0}/{1} avaliados · média {2} · estimativa ≈ {3} a preços ATUAIS para {4} jogos (não o que você pagou — a Steam não expõe o histórico de compras)'
  },
  libValueFailed: {
    en: 'Could not price any sampled games (all free-to-play or unavailable in {0}?).',
    he: 'לא הצלחנו לתמחר אף משחק מהמדגם (כולם חינמיים או לא זמינים ב-{0}?).',
    ru: 'Не удалось оценить ни одной игры из выборки (все бесплатные или недоступны в {0}?).',
    de: 'Kein Spiel der Stichprobe ließ sich bewerten (alle Free-to-Play oder in {0} nicht verfügbar?).',
    ptBR: 'Não foi possível precificar nenhum jogo da amostra (todos gratuitos ou indisponíveis em {0}?).'
  },
  mktNoListing: {
    en: 'No listing found.',
    he: 'לא נמצאה הצעה.',
    ru: 'Лоты не найдены.',
    de: 'Kein Angebot gefunden.',
    ptBR: 'Nenhum anúncio encontrado.'
  },
  mktLowestListing: {
    en: 'Lowest listing: {0}',
    he: 'ההצעה הזולה ביותר: {0}',
    ru: 'Самый дешёвый лот: {0}',
    de: 'Günstigstes Angebot: {0}',
    ptBR: 'Anúncio mais barato: {0}'
  },
  mktUndercutRow: {
    en: '-{0} → list {1} (you get ~{2})',
    he: '-{0} ← הצע ב-{1} (תקבל ~{2})',
    ru: '-{0} → выставить за {1} (вы получите ~{2})',
    de: '-{0} → für {1} einstellen (du erhältst ~{2})',
    ptBR: '-{0} → anunciar por {1} (você recebe ~{2})'
  },
  mktCopied: {
    en: 'Copied: {0}',
    he: 'הועתק: {0}',
    ru: 'Скопировано: {0}',
    de: 'Kopiert: {0}',
    ptBR: 'Copiado: {0}'
  },
  mktFetching: {
    en: 'Fetching…',
    he: 'טוען…',
    ru: 'Загрузка…',
    de: 'Wird geladen…',
    ptBR: 'Carregando…'
  },
  mktFetchFailed: {
    en: 'Could not fetch.',
    he: 'הטעינה נכשלה.',
    ru: 'Не удалось загрузить.',
    de: 'Laden fehlgeschlagen.',
    ptBR: 'Não foi possível carregar.'
  },
  mktLowestListed: {
    en: 'Lowest listed: {0}',
    he: 'המחיר הנמוך המוצע: {0}',
    ru: 'Минимальная цена: {0}',
    de: 'Niedrigster Preis: {0}',
    ptBR: 'Menor preço anunciado: {0}'
  },
  mktMedian24: {
    en: 'Median (24h): {0}',
    he: 'חציון (24 שעות): {0}',
    ru: 'Медиана (24 ч): {0}',
    de: 'Median (24 h): {0}',
    ptBR: 'Mediana (24h): {0}'
  },
  mktVolume24: {
    en: 'Volume (24h): {0}',
    he: 'נפח (24 שעות): {0}',
    ru: 'Объём (24 ч): {0}',
    de: 'Volumen (24 h): {0}',
    ptBR: 'Volume (24h): {0}'
  },
  mktNoOrderBookId: {
    en: 'Could not find this listing\'s order book id on the page.',
    he: 'לא נמצא בעמוד המזהה של ספר ההזמנות של הפריט.',
    ru: 'Не удалось найти на странице идентификатор книги заказов.',
    de: 'Die Orderbuch-ID dieses Angebots wurde auf der Seite nicht gefunden.',
    ptBR: 'Não foi possível encontrar o ID do livro de ofertas nesta página.'
  },
  mktFetchingOrderBook: {
    en: 'Fetching order book…',
    he: 'טוען את ספר ההזמנות…',
    ru: 'Загружаем книгу заказов…',
    de: 'Lade Orderbuch…',
    ptBR: 'Carregando livro de ofertas…'
  },
  mktOrderBookFailed: {
    en: 'Could not fetch order book.',
    he: 'טעינת ספר ההזמנות נכשלה.',
    ru: 'Не удалось загрузить книгу заказов.',
    de: 'Orderbuch konnte nicht geladen werden.',
    ptBR: 'Não foi possível carregar o livro de ofertas.'
  },
  mktHighestBuy: {
    en: 'Highest buy order: {0} ({1} orders)',
    he: 'הזמנת הקנייה הגבוהה: {0} ({1} הזמנות)',
    ru: 'Лучший запрос на покупку: {0} (запросов: {1})',
    de: 'Höchster Kaufauftrag: {0} ({1} Aufträge)',
    ptBR: 'Maior ordem de compra: {0} ({1} ordens)'
  },
  mktLowestSell: {
    en: 'Lowest sell listing: {0} ({1} listings)',
    he: 'הצעת המכירה הזולה: {0} ({1} הצעות)',
    ru: 'Самый дешёвый лот: {0} (лотов: {1})',
    de: 'Günstigstes Verkaufsangebot: {0} ({1} Angebote)',
    ptBR: 'Anúncio de venda mais barato: {0} ({1} anúncios)'
  },
  mktSuggestedBuy: {
    en: 'Suggested: place buy order at {0}',
    he: 'מומלץ: הזמנת קנייה ב-{0}',
    ru: 'Совет: запрос на покупку по {0}',
    de: 'Vorschlag: Kaufauftrag bei {0}',
    ptBR: 'Sugestão: ordem de compra em {0}'
  },
  mktSuggestedBuyWhy: {
    en: ' to lead the current queue by the minimum increment.',
    he: ' כדי לעקוף את התור הנוכחי בהפרש המינימלי.',
    ru: ' — так вы опередите очередь на минимальный шаг.',
    de: ' — damit führst du die Warteschlange mit dem kleinsten Schritt an.',
    ptBR: ' para liderar a fila atual pelo incremento mínimo.'
  },
  mktSpread: {
    en: 'Spread: {0}',
    he: 'מרווח: {0}',
    ru: 'Спред: {0}',
    de: 'Spanne: {0}',
    ptBR: 'Spread: {0}'
  },
  mktConverting: {
    en: 'Converting…',
    he: 'ממיר…',
    ru: 'Конвертируем…',
    de: 'Wird umgerechnet…',
    ptBR: 'Convertendo…'
  },
  mktConvertFailed: {
    en: 'Conversion failed (no rate).',
    he: 'ההמרה נכשלה (אין שער).',
    ru: 'Не удалось конвертировать (нет курса).',
    de: 'Umrechnung fehlgeschlagen (kein Kurs).',
    ptBR: 'Falha na conversão (sem cotação).'
  },
  tradeNone: {
    en: '{0}: (none)',
    he: '{0}: (אין)',
    ru: '{0}: (нет)',
    de: '{0}: (keine)',
    ptBR: '{0}: (nenhum)'
  },
  tradeUnmarketable: {
    en: '(unmarketable item)',
    he: '(פריט לא סחיר)',
    ru: '(непродаваемый предмет)',
    de: '(nicht handelbarer Gegenstand)',
    ptBR: '(item não comercializável)'
  },
  discNoReplyBox: {
    en: 'No reply box found on this page.',
    he: 'לא נמצאה תיבת תגובה בעמוד הזה.',
    ru: 'На этой странице нет поля для ответа.',
    de: 'Auf dieser Seite wurde kein Antwortfeld gefunden.',
    ptBR: 'Nenhuma caixa de resposta encontrada nesta página.'
  },
  changelog150Selling: {
    en: 'Selling from your inventory now uses your wallet currency and shows exactly what you receive after fees.',
    he: 'מכירה מהמלאי משתמשת עכשיו במטבע הארנק שלך ומראה בדיוק כמה תקבל אחרי עמלות.',
    ru: 'Продажа из инвентаря теперь идёт в валюте вашего кошелька и показывает точную сумму после комиссии.',
    de: 'Verkäufe aus dem Inventar nutzen jetzt deine Geldbörsenwährung und zeigen genau, was du nach Gebühren erhältst.',
    ptBR: 'Vender do inventário agora usa a moeda da sua carteira e mostra exatamente o que você recebe após as taxas.'
  },
  changelog150Alerts: {
    en: 'Wishlist-deal and price-alert notifications work again, and the historical low and price chart are back.',
    he: 'התראות על מבצעים ברשימת המשאלות ועל יעדי מחיר עובדות שוב, והשפל ההיסטורי וגרף המחירים חזרו.',
    ru: 'Уведомления о скидках из списка желаемого и о целевых ценах снова работают, вернулись исторический минимум и график цен.',
    de: 'Benachrichtigungen zu Wunschlisten-Angeboten und Preisalarmen funktionieren wieder, Tiefstpreis und Preisdiagramm sind zurück.',
    ptBR: 'As notificações de ofertas da lista de desejos e de alertas de preço voltaram a funcionar, assim como o menor preço histórico e o gráfico de preços.'
  },
  changelog150Country: {
    en: 'Prices now follow the country Steam shows you; you can override it in Options.',
    he: 'המחירים עוקבים עכשיו אחרי המדינה ש-Steam מציג לך; אפשר לשנות אותה באפשרויות.',
    ru: 'Цены теперь соответствуют стране, которую показывает Steam; её можно изменить в настройках.',
    de: 'Preise richten sich jetzt nach dem Land, das Steam dir anzeigt; in den Optionen lässt es sich ändern.',
    ptBR: 'Os preços agora seguem o país que a Steam mostra para você; dá para alterar nas Opções.'
  },
  changelogShortcuts: {
    en: 'New keyboard shortcuts: Alt+Shift+S shows/hides the panel, Alt+Shift+W opens your wishlist. Change them at chrome://extensions/shortcuts.',
    he: 'קיצורי מקלדת חדשים: Alt+Shift+S מציג/מסתיר את הפאנל, Alt+Shift+W פותח את רשימת המשאלות. אפשר לשנות אותם ב-chrome://extensions/shortcuts.',
    ru: 'Новые сочетания клавиш: Alt+Shift+S — показать/скрыть панель, Alt+Shift+W — список желаемого. Изменить их можно на chrome://extensions/shortcuts.',
    de: 'Neue Tastenkürzel: Alt+Umschalt+S blendet das Panel ein/aus, Alt+Umschalt+W öffnet die Wunschliste. Ändern unter chrome://extensions/shortcuts.',
    ptBR: 'Novos atalhos: Alt+Shift+S mostra/oculta o painel, Alt+Shift+W abre a lista de desejos. Altere-os em chrome://extensions/shortcuts.'
  },
  changelog150Wishlist: {
    en: 'A new wishlist dashboard beside Steam\'s wishlist: sort and filter by price, discount and historical low, set price alerts per game, export to CSV.',
    he: 'לוח רשימת משאלות חדש ליד הרשימה של Steam: מיון וסינון לפי מחיר, הנחה ושפל היסטורי, התראת מחיר לכל משחק, וייצוא ל-CSV.',
    ru: 'Новая панель списка желаемого рядом со списком Steam: сортировка и фильтры по цене, скидке и историческому минимуму, ценовые уведомления, экспорт в CSV.',
    de: 'Neues Wunschlisten-Dashboard neben Steams Wunschliste: Sortieren und Filtern nach Preis, Rabatt und Tiefstpreis, Preisalarme pro Spiel, CSV-Export.',
    ptBR: 'Novo painel da lista de desejos ao lado da lista do Steam: ordene e filtre por preço, desconto e menor preço histórico, alertas de preço por jogo, exportação CSV.'
  },
  changelog150Market: {
    en: 'Market: quick and instant sell from the inventory, a check of your listings (lowest or undercut, remove several at once) and a price-history chart.',
    he: 'Market: מכירה מהירה ומיידית מהמלאי, בדיקה של ההצעות שלך (הזולה ביותר או שעקפו אותך, הסרה של כמה בבת אחת) וגרף היסטוריית מחירים.',
    ru: 'Торговая площадка: быстрая и мгновенная продажа из инвентаря, проверка ваших лотов (самый дешёвый или перебит, снятие нескольких сразу) и график истории цен.',
    de: 'Markt: Schnell- und Sofortverkauf aus dem Inventar, Prüfung deiner Angebote (günstigstes oder unterboten, mehrere auf einmal entfernen) und ein Preisverlauf.',
    ptBR: 'Mercado: venda rápida e instantânea do inventário, verificação dos seus anúncios (mais barato ou superado, remover vários de uma vez) e gráfico de histórico de preços.'
  },
  changelog150Options: {
    en: 'A redesigned settings page with search and presets, and recent alerts in the toolbar popup, with optional quiet hours.',
    he: 'דף הגדרות מעוצב מחדש עם חיפוש ופריסטים, והתראות אחרונות בחלון של אייקון התוסף, עם שעות שקטות לבחירה.',
    ru: 'Обновлённая страница настроек с поиском и пресетами, последние уведомления во всплывающем окне значка и тихие часы по желанию.',
    de: 'Neu gestaltete Einstellungen mit Suche und Voreinstellungen, dazu die letzten Alarme im Toolbar-Popup und optionale Ruhezeiten.',
    ptBR: 'Página de configurações redesenhada, com busca e predefinições, e alertas recentes no pop-up da barra, com horário silencioso opcional.'
  },
  obStep1Title: {
    en: 'Browse any game page',
    he: 'היכנסו לעמוד של משחק',
    ru: 'Откройте страницу игры',
    de: 'Öffne eine Spielseite',
    ptBR: 'Abra a página de um jogo'
  },
  obStep1Desc: {
    en: 'Lowest price, historical low, ProtonDB rating, DLC ownership and more show up automatically in a panel.',
    he: 'המחיר הנמוך, השפל ההיסטורי, דירוג ProtonDB, בעלות על DLC ועוד מופיעים אוטומטית בפאנל.',
    ru: 'Минимальная цена, исторический минимум, рейтинг ProtonDB, наличие DLC и многое другое появятся на панели автоматически.',
    de: 'Tiefstpreis, historischer Tiefstpreis, ProtonDB-Bewertung, DLC-Besitz und mehr erscheinen automatisch in einem Panel.',
    ptBR: 'Menor preço, menor preço histórico, nota do ProtonDB, DLCs possuídos e mais aparecem automaticamente em um painel.'
  },
  obStep2Title: {
    en: 'Highlight owned/wishlisted games',
    he: 'סימון משחקים בבעלותכם וברשימת המשאלות',
    ru: 'Подсветка купленных и желаемых игр',
    de: 'Besessene/gewünschte Spiele hervorheben',
    ptBR: 'Destaque de jogos possuídos/desejados'
  },
  obStep2Desc: {
    en: 'Search and store lists mark games you own, have wishlisted, or are ignoring — with an option to hide any of them.',
    he: 'רשימות החיפוש והחנות מסמנות משחקים שבבעלותכם, ברשימת המשאלות או שהתעלמתם מהם — עם אפשרות להסתיר כל אחד מהם.',
    ru: 'В поиске и списках магазина отмечаются купленные, желаемые и игнорируемые игры — любые из них можно скрыть.',
    de: 'Suche und Shop-Listen markieren Spiele, die du besitzt, auf der Wunschliste hast oder ignorierst — jede Gruppe lässt sich ausblenden.',
    ptBR: 'A busca e as listas da loja marcam jogos que você possui, deseja ou ignora — com opção de ocultar qualquer um deles.'
  },
  obStep3Title: {
    en: 'Market & inventory tools',
    he: 'כלים ל-Market ולמלאי',
    ru: 'Инструменты для рынка и инвентаря',
    de: 'Markt- und Inventar-Tools',
    ptBR: 'Ferramentas de mercado e inventário'
  },
  obStep3Desc: {
    en: 'Open your Steam Market or Inventory page for net-after-fee pricing, value estimates, sort/group tiles, and more.',
    he: 'פתחו את ה-Market או את המלאי ב-Steam לתמחור נטו אחרי עמלה, הערכות שווי, מיון וקיבוץ פריטים ועוד.',
    ru: 'Откройте торговую площадку или инвентарь Steam: цены после комиссии, оценка стоимости, сортировка и группировка и многое другое.',
    de: 'Öffne Steam-Markt oder Inventar für Preise nach Gebühren, Wertschätzungen, Sortieren/Gruppieren und mehr.',
    ptBR: 'Abra o Mercado ou o Inventário da Steam para preço líquido após taxas, estimativas de valor, ordenar/agrupar itens e mais.'
  },
  obStep4Title: {
    en: 'Everything is toggleable',
    he: 'הכול ניתן להפעלה ולכיבוי',
    ru: 'Всё можно отключить',
    de: 'Alles ist abschaltbar',
    ptBR: 'Tudo pode ser ligado/desligado'
  },
  obStep4Desc: {
    en: 'Click the floating "SE" badge (bottom-right of any Steam page) any time to open full settings.',
    he: 'לחצו על התג הצף "SE" (בפינה הימנית התחתונה של כל עמוד Steam) כדי לפתוח את כל ההגדרות.',
    ru: 'Нажмите плавающий значок «SE» (внизу справа на любой странице Steam), чтобы открыть все настройки.',
    de: 'Klicke jederzeit auf das schwebende „SE“-Abzeichen (unten rechts auf jeder Steam-Seite), um alle Einstellungen zu öffnen.',
    ptBR: 'Clique no selo flutuante "SE" (canto inferior direito de qualquer página da Steam) para abrir todas as configurações.'
  },

  // v1.5.0 — wishlist panel.
  wlPanelTitle: { en: 'Steam Enhancer — Wishlist', he: 'Steam Enhancer — רשימת משאלות', ru: 'Steam Enhancer — список желаемого', de: 'Steam Enhancer — Wunschliste', ptBR: 'Steam Enhancer — lista de desejos' },
  wlLoading: { en: 'Loading wishlist…', he: 'טוען את רשימת המשאלות…', ru: 'Загружаем список желаемого…', de: 'Wunschliste wird geladen…', ptBR: 'Carregando lista de desejos…' },
  wlLoadingDetails: { en: 'Loading store details {0}/{1}…', he: 'טוען פרטי חנות {0}/{1}…', ru: 'Загружаем данные магазина {0}/{1}…', de: 'Shop-Details werden geladen {0}/{1}…', ptBR: 'Carregando detalhes da loja {0}/{1}…' },
  wlLoadingPrices: { en: 'Looking up historical lows…', he: 'מחפש את השפל ההיסטורי…', ru: 'Ищем исторические минимумы…', de: 'Historische Tiefstpreise werden gesucht…', ptBR: 'Buscando menores preços históricos…' },
  wlPrivateOrEmpty: { en: 'This wishlist is private or empty.', he: 'רשימת המשאלות הזו פרטית או ריקה.', ru: 'Этот список желаемого скрыт или пуст.', de: 'Diese Wunschliste ist privat oder leer.', ptBR: 'Esta lista de desejos é privada ou está vazia.' },
  wlNoOwner: { en: 'Couldn\'t tell whose wishlist this is.', he: 'לא הצלחנו לזהות של מי רשימת המשאלות הזו.', ru: 'Не удалось определить, чей это список желаемого.', de: 'Es ließ sich nicht erkennen, wessen Wunschliste das ist.', ptBR: 'Não foi possível identificar de quem é esta lista de desejos.' },
  wlSummary: { en: '{0} games · {1} now · {2} at full price', he: '{0} משחקים · {1} עכשיו · {2} במחיר מלא', ru: 'Игр: {0} · сейчас {1} · без скидок {2}', de: '{0} Spiele · aktuell {1} · zum Vollpreis {2}', ptBR: '{0} jogos · {1} agora · {2} a preço cheio' },
  wlOnSale: { en: '{0} on sale', he: '{0} במבצע', ru: 'со скидкой: {0}', de: '{0} im Angebot', ptBR: '{0} em promoção' },
  wlAtLow: { en: '{0} at historical low', he: '{0} בשפל היסטורי', ru: 'на историческом минимуме: {0}', de: '{0} zum Tiefstpreis', ptBR: '{0} no menor preço histórico' },
  wlAtTarget: { en: '{0} at your target', he: '{0} הגיעו ליעד שלך', ru: 'достигли вашей цели: {0}', de: '{0} bei deinem Zielpreis', ptBR: '{0} no seu preço-alvo' },
  wlSearch: { en: 'Search…', he: 'חיפוש…', ru: 'Поиск…', de: 'Suchen…', ptBR: 'Buscar…' },
  wlReverse: { en: 'Reverse order', he: 'הפוך סדר', ru: 'Обратный порядок', de: 'Reihenfolge umkehren', ptBR: 'Inverter ordem' },
  wlSortPriority: { en: 'Your order', he: 'הסדר שלך', ru: 'Ваш порядок', de: 'Deine Reihenfolge', ptBR: 'Sua ordem' },
  wlSortPrice: { en: 'Price', he: 'מחיר', ru: 'Цена', de: 'Preis', ptBR: 'Preço' },
  wlSortDiscount: { en: 'Discount', he: 'הנחה', ru: 'Скидка', de: 'Rabatt', ptBR: 'Desconto' },
  wlSortVsLow: { en: 'Closest to historical low', he: 'הכי קרוב לשפל ההיסטורי', ru: 'Ближе всего к минимуму', de: 'Am nächsten am Tiefstpreis', ptBR: 'Mais perto do menor preço' },
  wlSortReviews: { en: 'Reviews', he: 'ביקורות', ru: 'Обзоры', de: 'Rezensionen', ptBR: 'Avaliações' },
  wlSortAdded: { en: 'Recently added', he: 'נוספו לאחרונה', ru: 'Недавно добавленные', de: 'Zuletzt hinzugefügt', ptBR: 'Adicionados recentemente' },
  wlSortReleased: { en: 'Release date', he: 'תאריך יציאה', ru: 'Дата выхода', de: 'Erscheinungsdatum', ptBR: 'Data de lançamento' },
  wlSortName: { en: 'Name', he: 'שם', ru: 'Название', de: 'Name', ptBR: 'Nome' },
  wlOnSaleOnly: { en: 'On sale', he: 'במבצע', ru: 'Со скидкой', de: 'Im Angebot', ptBR: 'Em promoção' },
  wlAtLowOnly: { en: 'At historical low', he: 'בשפל היסטורי', ru: 'На минимуме', de: 'Zum Tiefstpreis', ptBR: 'No menor preço' },
  wlAtTargetOnly: { en: 'At my target', he: 'הגיעו ליעד', ru: 'Достигли цели', de: 'Bei meinem Zielpreis', ptBR: 'No meu preço-alvo' },
  wlMaxPrice: { en: 'Max price', he: 'מחיר מקסימלי', ru: 'Макс. цена', de: 'Höchstpreis', ptBR: 'Preço máx.' },
  wlColGame: { en: 'Game', he: 'משחק', ru: 'Игра', de: 'Spiel', ptBR: 'Jogo' },
  wlColPrice: { en: 'Price', he: 'מחיר', ru: 'Цена', de: 'Preis', ptBR: 'Preço' },
  wlColDiscount: { en: 'Discount', he: 'הנחה', ru: 'Скидка', de: 'Rabatt', ptBR: 'Desconto' },
  wlColLow: { en: 'Historical low', he: 'שפל היסטורי', ru: 'Минимум', de: 'Tiefstpreis', ptBR: 'Menor preço' },
  wlColVsLow: { en: 'vs low', he: 'מול השפל', ru: 'к минимуму', de: 'ggü. Tiefstpreis', ptBR: 'vs menor' },
  wlColReviews: { en: 'Reviews', he: 'ביקורות', ru: 'Обзоры', de: 'Rezensionen', ptBR: 'Avaliações' },
  wlColDeck: { en: 'Steam Deck', he: 'Steam Deck', ru: 'Steam Deck', de: 'Steam Deck', ptBR: 'Steam Deck' },
  wlColTarget: { en: 'Alert at', he: 'התראה ב-', ru: 'Уведомить при', de: 'Alarm bei', ptBR: 'Alertar em' },
  wlColAdded: { en: 'Added', he: 'נוסף', ru: 'Добавлено', de: 'Hinzugefügt', ptBR: 'Adicionado' },
  wlNoMatches: { en: 'No games match these filters.', he: 'אין משחקים שמתאימים לסינון.', ru: 'Нет игр, подходящих под фильтры.', de: 'Keine Spiele passen zu diesen Filtern.', ptBR: 'Nenhum jogo corresponde a esses filtros.' },
  wlShowing: { en: 'Showing {0} of {1}', he: 'מוצגים {0} מתוך {1}', ru: 'Показано {0} из {1}', de: '{0} von {1} angezeigt', ptBR: 'Mostrando {0} de {1}' },
  wlShowMore: { en: 'Show {0} more', he: 'הצג עוד {0}', ru: 'Показать ещё {0}', de: '{0} weitere anzeigen', ptBR: 'Mostrar mais {0}' },
  wlFree: { en: 'Free', he: 'חינם', ru: 'Бесплатно', de: 'Kostenlos', ptBR: 'Grátis' },
  wlLowNow: { en: 'LOW NOW', he: 'בשפל עכשיו', ru: 'МИНИМУМ', de: 'TIEFSTPREIS', ptBR: 'MENOR AGORA' },
  deckVerified: { en: 'Verified', he: 'מאומת', ru: 'Проверено', de: 'Verifiziert', ptBR: 'Verificado' },
  deckPlayable: { en: 'Playable', he: 'ניתן לשחק', ru: 'Играбельно', de: 'Spielbar', ptBR: 'Jogável' },
  deckUnsupported: { en: 'Unsupported', he: 'לא נתמך', ru: 'Не поддерживается', de: 'Nicht unterstützt', ptBR: 'Não suportado' },

  // v1.5.0 — price chart.
  range3M: { en: '3M', he: '3 ח׳', ru: '3 мес.', de: '3 Mon.', ptBR: '3M' },
  range1Y: { en: '1Y', he: 'שנה', ru: '1 год', de: '1 J.', ptBR: '1A' },
  rangeALL: { en: 'All', he: 'הכול', ru: 'Всё', de: 'Alles', ptBR: 'Tudo' },
  chartFromVisits: { en: 'From your own visits to this page (add an IsThereAnyDeal key in Options for full history).', he: 'מהביקורים שלך בעמוד הזה (הוסף מפתח IsThereAnyDeal באפשרויות להיסטוריה מלאה).', ru: 'По вашим посещениям этой страницы (добавьте ключ IsThereAnyDeal в настройках для полной истории).', de: 'Aus deinen eigenen Besuchen dieser Seite (für den vollen Verlauf einen IsThereAnyDeal-Schlüssel in den Optionen eintragen).', ptBR: 'Das suas próprias visitas a esta página (adicione uma chave do IsThereAnyDeal nas Opções para o histórico completo).' },

  // v1.5.0 — regional prices.
  regionYou: { en: 'you', he: 'אתה', ru: 'вы', de: 'du', ptBR: 'você' },
  regionNote: { en: 'Converted to {0} at today\'s exchange rate. Buying from another region\'s store usually isn\'t allowed by Steam.', he: 'הומר ל-{0} לפי שער היום. Steam בדרך כלל לא מאפשר לקנות מחנות של אזור אחר.', ru: 'Пересчитано в {0} по сегодняшнему курсу. Покупать в магазине другого региона Steam обычно не разрешает.', de: 'Umgerechnet in {0} zum heutigen Kurs. Käufe im Shop einer anderen Region erlaubt Steam meist nicht.', ptBR: 'Convertido para {0} pelo câmbio de hoje. Comprar na loja de outra região geralmente não é permitido pela Steam.' },

  // v1.5.0 — Market Pro.
  healthMissNote: { en: "Steam Enhancer couldn't find its place on this page ({0}). Steam may have changed it.", he: 'Steam Enhancer לא מצא את המקום שלו בעמוד ({0}). ייתכן ש-Steam שינה אותו.', ru: 'Steam Enhancer не нашёл своё место на этой странице ({0}). Возможно, Steam изменил её.', de: 'Steam Enhancer hat seinen Platz auf dieser Seite nicht gefunden ({0}). Vielleicht hat Steam sie geändert.', ptBR: 'O Steam Enhancer não encontrou seu lugar nesta página ({0}). A Steam pode tê-la alterado.' },
  healthReport: { en: 'Report a problem', he: 'דווח על בעיה', ru: 'Сообщить о проблеме', de: 'Problem melden', ptBR: 'Relatar um problema' },
  healthDismiss: { en: 'Dismiss', he: 'סגור', ru: 'Закрыть', de: 'Schließen', ptBR: 'Dispensar' },
  healthFeatureStorePanel: { en: 'game page panel', he: 'פאנל עמוד המשחק', ru: 'панель страницы игры', de: 'Panel der Spieleseite', ptBR: 'painel da página do jogo' },
  healthFeatureWishlist: { en: 'wishlist panel', he: 'פאנל רשימת המשאלות', ru: 'панель списка желаемого', de: 'Wunschlisten-Panel', ptBR: 'painel da lista de desejos' },
  healthFeatureMarketItem: { en: 'market item tools', he: 'כלי עמוד פריט ב-Market', ru: 'инструменты страницы предмета', de: 'Werkzeuge der Marktseite', ptBR: 'ferramentas da página do item' },
  healthFeatureInventory: { en: 'inventory toolbar', he: 'סרגל המלאי', ru: 'панель инвентаря', de: 'Inventar-Leiste', ptBR: 'barra do inventário' },
  optSecHelp: { en: 'Help & report', he: 'עזרה ודיווח', ru: 'Помощь и отчёт', de: 'Hilfe & Meldung', ptBR: 'Ajuda e relatório' },
  optHelpHint: { en: "If something doesn't work, copy this report and paste it into an issue. It lists only the version, your browser, which settings you changed and which tools couldn't find their place on a page. No addresses, names, keys or Steam ids. Nothing is sent anywhere.", he: 'אם משהו לא עובד, העתיקו את הדוח הזה והדביקו אותו ב-issue. הוא כולל רק את הגרסה, הדפדפן, אילו הגדרות שיניתם ואילו כלים לא מצאו את מקומם בעמוד. בלי כתובות, שמות, מפתחות או מזהי Steam. שום דבר לא נשלח לשום מקום.', ru: 'Если что-то не работает, скопируйте этот отчёт и вставьте в issue. В нём только версия, браузер, изменённые настройки и инструменты, не нашедшие своё место на странице. Без адресов, имён, ключей и Steam id. Ничего никуда не отправляется.', de: 'Wenn etwas nicht funktioniert, kopiere diesen Bericht in ein Issue. Er enthält nur die Version, deinen Browser, geänderte Einstellungen und Werkzeuge, die ihren Platz auf einer Seite nicht fanden. Keine Adressen, Namen, Schlüssel oder Steam-IDs. Nichts wird irgendwohin gesendet.', ptBR: 'Se algo não funcionar, copie este relatório e cole em uma issue. Ele traz só a versão, o navegador, as configurações alteradas e as ferramentas que não acharam seu lugar na página. Sem endereços, nomes, chaves ou IDs da Steam. Nada é enviado a lugar nenhum.' },
  optReportCopy: { en: 'Copy report', he: 'העתק דוח', ru: 'Копировать отчёт', de: 'Bericht kopieren', ptBR: 'Copiar relatório' },
  optReportCopied: { en: 'Copied', he: 'הועתק', ru: 'Скопировано', de: 'Kopiert', ptBR: 'Copiado' },
  optReportIssue: { en: 'Open an issue on GitHub', he: 'פתח issue ב-GitHub', ru: 'Открыть issue на GitHub', de: 'Issue auf GitHub öffnen', ptBR: 'Abrir uma issue no GitHub' },
  moreFromSolvaris: { en: 'More from Solvaris', he: 'עוד מ־Solvaris', ru: 'Другие проекты Solvaris', de: 'Mehr von Solvaris', ptBR: 'Mais da Solvaris' },
  supportProject: { en: 'Support this project', he: 'תמכו בפרויקט', ru: 'Поддержать проект', de: 'Dieses Projekt unterstützen', ptBR: 'Apoie este projeto' },
  popupReport: { en: 'Report a problem', he: 'דווח על בעיה', ru: 'Сообщить о проблеме', de: 'Problem melden', ptBR: 'Relatar um problema' },
  keepNLabel: { en: 'Keep of each:', he: 'השאר מכל פריט:', ru: 'Оставить каждого:', de: 'Behalte je Gegenstand:', ptBR: 'Manter de cada:' },
  keepNTitle: { en: 'How many copies of each item to keep when picking spares', he: 'כמה עותקים להשאיר מכל פריט בבחירת העודפים', ru: 'Сколько копий каждого предмета оставить при выборе лишних', de: 'Wie viele Exemplare je Gegenstand behalten werden', ptBR: 'Quantas cópias de cada item manter ao escolher as repetidas' },
  itadUnavailable: { en: "IsThereAnyDeal isn't answering right now. Try again later.", he: 'IsThereAnyDeal לא עונה כרגע. נסו שוב מאוחר יותר.', ru: 'IsThereAnyDeal сейчас не отвечает. Попробуйте позже.', de: 'IsThereAnyDeal antwortet gerade nicht. Versuche es später erneut.', ptBR: 'O IsThereAnyDeal não está respondendo agora. Tente mais tarde.' },
  protonUnavailable: { en: "isn't answering right now", he: 'לא עונה כרגע', ru: 'сейчас не отвечает', de: 'antwortet gerade nicht', ptBR: 'não está respondendo agora' },
  fxUnavailable: { en: "Exchange rates aren't available right now, so the regional prices can't be compared.", he: 'שערי החליפין לא זמינים כרגע, ולכן אי אפשר להשוות מחירים אזוריים.', ru: 'Курсы валют сейчас недоступны, поэтому региональные цены сравнить нельзя.', de: 'Wechselkurse sind gerade nicht verfügbar, die Regionalpreise lassen sich deshalb nicht vergleichen.', ptBR: 'As taxas de câmbio não estão disponíveis agora, então os preços regionais não podem ser comparados.' },
  itemNotePlaceholder: { en: 'Private note about this item (saved in this browser)…', he: 'הערה פרטית על הפריט (נשמרת בדפדפן הזה)…', ru: 'Личная заметка о предмете (хранится в этом браузере)…', de: 'Private Notiz zu diesem Gegenstand (in diesem Browser gespeichert)…', ptBR: 'Nota privada sobre este item (salva neste navegador)…' },
  notifNearLow: { en: 'Near its historical low', he: 'קרוב לשפל ההיסטורי', ru: 'Близко к историческому минимуму', de: 'Nahe am Tiefstpreis', ptBR: 'Perto do menor preço histórico' },
  notifNearLowMsg: { en: '{0} (lowest ever {1})', he: '{0} (השפל אי פעם {1})', ru: '{0} (минимум за всё время {1})', de: '{0} (Tiefstpreis {1})', ptBR: '{0} (menor de todos {1})' },
  optNearLow: { en: 'Also alert when a wishlisted game is within this many % of its historical low (0 = off)', he: 'התראה גם כשמשחק ברשימת המשאלות קרוב לשפל ההיסטורי שלו בעד אחוזים אלה (0 = כבוי)', ru: 'Также уведомлять, когда игра из списка желаемого не дороже исторического минимума более чем на столько % (0 = выкл.)', de: 'Auch warnen, wenn ein Wunschlisten-Spiel höchstens so viel % über seinem Tiefstpreis liegt (0 = aus)', ptBR: 'Avisar também quando um jogo da lista de desejos estiver a até tantos % do menor preço histórico (0 = desligado)' },
  optNearLowHint: { en: 'Uses the Steam historical low from IsThereAnyDeal; a game already announced as a deal is not announced twice.', he: 'משתמש בשפל ההיסטורי של Steam מ-IsThereAnyDeal. משחק שכבר הוכרז כמבצע לא מוכרז פעמיים.', ru: 'Использует исторический минимум Steam от IsThereAnyDeal; игра, о которой уже сообщили как о скидке, повторно не объявляется.', de: 'Nutzt den Steam-Tiefstpreis von IsThereAnyDeal; ein bereits gemeldetes Angebot wird nicht doppelt gemeldet.', ptBR: 'Usa o menor preço histórico da Steam do IsThereAnyDeal; um jogo já avisado como oferta não é avisado duas vezes.' },
  optRegions: { en: 'Regions for regional prices (optional)', he: 'אזורים להשוואת מחירים (לא חובה)', ru: 'Регионы для региональных цен (необязательно)', de: 'Regionen für Regionalpreise (optional)', ptBR: 'Regiões para preços regionais (opcional)' },
  optRegionsHint: { en: 'Two-letter country codes separated by commas, e.g. us, de, pl, tr, br (up to 15). Leave empty for the built-in twelve.', he: 'קודי מדינה בני שתי אותיות מופרדים בפסיקים, למשל us, de, pl, tr, br (עד 15). אם ריק, נעשה שימוש בשתים-עשרה המובנות.', ru: 'Двухбуквенные коды стран через запятую, например us, de, pl, tr, br (до 15). Пусто — встроенные двенадцать.', de: 'Zweibuchstabige Ländercodes, durch Kommas getrennt, z. B. us, de, pl, tr, br (bis zu 15). Leer lassen für die eingebauten zwölf.', ptBR: 'Códigos de país de duas letras separados por vírgula, ex.: us, de, pl, tr, br (até 15). Deixe vazio para os doze embutidos.' },
  muteAlerts: { en: 'Mute alerts for this game', he: 'השתק התראות למשחק הזה', ru: 'Отключить уведомления для этой игры', de: 'Alarme für dieses Spiel stummschalten', ptBR: 'Silenciar alertas deste jogo' },
  unmuteAlerts: { en: 'Alerts muted — click to turn back on', he: 'ההתראות מושתקות. לחצו להפעלה מחדש', ru: 'Уведомления отключены — нажмите, чтобы включить', de: 'Alarme stummgeschaltet — zum Einschalten klicken', ptBR: 'Alertas silenciados — clique para reativar' },
  priceStatsDropped: { en: 'Price dropped on {0} ({1} days ago).', he: 'המחיר ירד ב-{0} (לפני {1} ימים).', ru: 'Цена снизилась {0} ({1} дн. назад).', de: 'Preis gesenkt am {0} (vor {1} Tagen).', ptBR: 'O preço caiu em {0} ({1} dias atrás).' },
  priceStatsHeld: { en: 'Same price for {0} days. Last drop: {1} ({2} days ago).', he: 'אותו מחיר כבר {0} ימים. הירידה האחרונה: {1} (לפני {2} ימים).', ru: 'Цена не менялась {0} дн. Последнее снижение: {1} ({2} дн. назад).', de: 'Seit {0} Tagen derselbe Preis. Letzte Senkung: {1} (vor {2} Tagen).', ptBR: 'Mesmo preço há {0} dias. Última queda: {1} ({2} dias atrás).' },
  priceStatsNoDrop: { en: 'Same price for {0} days; no drop in the history we have.', he: 'אותו מחיר כבר {0} ימים. אין ירידה בהיסטוריה שיש לנו.', ru: 'Цена не менялась {0} дн.; снижений в известной истории нет.', de: 'Seit {0} Tagen derselbe Preis; keine Senkung im vorliegenden Verlauf.', ptBR: 'Mesmo preço há {0} dias; nenhuma queda no histórico que temos.' },
  achAllList: { en: 'All achievements ({0})', he: 'כל ההישגים ({0})', ru: 'Все достижения ({0})', de: 'Alle Erfolge ({0})', ptBR: 'Todas as conquistas ({0})' },
  achHidden: { en: 'hidden', he: 'מוסתר', ru: 'скрытое', de: 'versteckt', ptBR: 'oculta' },
  achShowingFirst: { en: 'Showing the first {0} of {1}.', he: 'מוצגים {0} הראשונים מתוך {1}.', ru: 'Показаны первые {0} из {1}.', de: 'Zeige die ersten {0} von {1}.', ptBR: 'Mostrando as primeiras {0} de {1}.' },
  friendsChecking: { en: 'checking friends… {0}/{1}', he: 'בודק חברים… {0}/{1}', ru: 'проверяем друзей… {0}/{1}', de: 'prüfe Freunde… {0}/{1}', ptBR: 'verificando amigos… {0}/{1}' },
  optFriendsToCheck: { en: 'How many friends "owned by friends" checks (5–100)', he: 'כמה חברים "בבעלות חברים" בודק (5–100)', ru: 'Сколько друзей проверяет «Есть у друзей» (5–100)', de: 'Wie viele Freunde „Von Freunden besessen“ prüft (5–100)', ptBR: 'Quantos amigos "Possuído por amigos" verifica (5–100)' },
  optFriendsToCheckHint: { en: 'More friends means more requests the first time; each friend is remembered for 6 hours.', he: 'יותר חברים אומר יותר בקשות בפעם הראשונה. כל חבר נשמר ל-6 שעות.', ru: 'Больше друзей — больше запросов в первый раз; каждый друг запоминается на 6 часов.', de: 'Mehr Freunde bedeuten beim ersten Mal mehr Anfragen; jeder Freund wird 6 Stunden gemerkt.', ptBR: 'Mais amigos significam mais requisições na primeira vez; cada amigo é lembrado por 6 horas.' },
  opt_showFab: { en: 'Show the floating "SE" badge on Steam pages', he: 'הצג את תג "SE" הצף בעמודי Steam', ru: 'Показывать плавающий значок «SE» на страницах Steam', de: 'Schwebendes „SE“-Symbol auf Steam-Seiten anzeigen', ptBR: 'Mostrar o botão flutuante "SE" nas páginas da Steam' },
  opt_showFloatingTools: { en: 'Show the floating tool panels on pages Steam rebuilt (library bar, Market Beta tools)', he: 'הצג את פאנלי הכלים הצפים בעמודים ש-Steam בנה מחדש (סרגל ספרייה, כלי Market Beta)', ru: 'Показывать плавающие панели инструментов на перестроенных страницах (панель библиотеки, инструменты Market Beta)', de: 'Schwebende Werkzeugleisten auf neu gebauten Steam-Seiten zeigen (Bibliotheksleiste, Market-Beta-Werkzeuge)', ptBR: 'Mostrar os painéis flutuantes nas páginas que a Steam refez (barra da biblioteca, ferramentas do Market Beta)' },
  ctxSearchItad: { en: 'Find lowest price on IsThereAnyDeal', he: 'חפש את המחיר הנמוך ב-IsThereAnyDeal', ru: 'Найти лучшую цену на IsThereAnyDeal', de: 'Bestpreis auf IsThereAnyDeal suchen', ptBR: 'Procurar menor preço no IsThereAnyDeal' },
  ctxSearchSteamDb: { en: 'Search on SteamDB', he: 'חפש ב-SteamDB', ru: 'Искать на SteamDB', de: 'Auf SteamDB suchen', ptBR: 'Pesquisar no SteamDB' },
  ctxSearchProtonDb: { en: 'Check ProtonDB rating', he: 'בדוק דירוג ב-ProtonDB', ru: 'Проверить рейтинг ProtonDB', de: 'ProtonDB-Bewertung prüfen', ptBR: 'Ver avaliação no ProtonDB' },
  myListingsTitle: { en: 'My listings:', he: 'ההצעות שלי:', ru: 'Мои лоты:', de: 'Meine Angebote:', ptBR: 'Meus anúncios:' },
  checkListingsBtn: { en: 'Check prices', he: 'בדוק מחירים', ru: 'Проверить цены', de: 'Preise prüfen', ptBR: 'Verificar preços' },
  myListingsSummary: { en: '{0} listings · you\'d receive {1}', he: '{0} הצעות · תקבל {1}', ru: 'Лотов: {0} · вы получите {1}', de: '{0} Angebote · du erhältst {1}', ptBR: '{0} anúncios · você receberia {1}' },
  checkingListings: { en: 'Checking {0}/{1}…', he: 'בודק {0}/{1}…', ru: 'Проверка {0}/{1}…', de: 'Prüfe {0}/{1}…', ptBR: 'Verificando {0}/{1}…' },
  listingsChecked: { en: 'Checked {0} of {2} listings · {1} undercut', he: 'נבדקו {0} מתוך {2} הצעות · {1} נעקפו במחיר', ru: 'Проверено {0} из {2} · перебито: {1}', de: '{0} von {2} Angeboten geprüft · {1} unterboten', ptBR: '{0} de {2} anúncios verificados · {1} com preço superado' },
  listingLowest: { en: 'LOWEST', he: 'הזול ביותר', ru: 'САМЫЙ ДЕШЁВЫЙ', de: 'GÜNSTIGSTES', ptBR: 'MAIS BARATO' },
  listingUndercut: { en: 'UNDERCUT by {0}', he: 'נעקף ב-{0}', ru: 'ПЕРЕБИТ на {0}', de: 'UNTERBOTEN um {0}', ptBR: 'SUPERADO por {0}' },

  // v1.5.0 — notification center.
  recentAlerts: { en: 'Recent alerts', he: 'התראות אחרונות', ru: 'Последние уведомления', de: 'Letzte Benachrichtigungen', ptBR: 'Alertas recentes' },
  cacheCleared: { en: 'Cleared!', he: 'נוקה!', ru: 'Очищено!', de: 'Geleert!', ptBR: 'Limpo!' },

  // v1.5.0 — notification texts.
  notifWishlistDeal: { en: 'Wishlist deal: -{0}%', he: 'מבצע ברשימת המשאלות: ⁦-{0}%⁩', ru: 'Скидка из списка желаемого: -{0}%', de: 'Wunschlisten-Angebot: -{0} %', ptBR: 'Oferta da lista de desejos: -{0}%' },
  notifFreePromo: { en: 'Free for a limited time!', he: 'בחינם לזמן מוגבל!', ru: 'Бесплатно ограниченное время!', de: 'Für kurze Zeit kostenlos!', ptBR: 'Grátis por tempo limitado!' },
  notifPriceAlert: { en: 'Price alert hit', he: 'הגיע ליעד המחיר', ru: 'Цель по цене достигнута', de: 'Preisalarm erreicht', ptBR: 'Alerta de preço atingido' },
  notifPriceAlertMsg: { en: '{0} at {1} (your target: {2})', he: '{0} ב-{1} (היעד שלך: {2})', ru: '{0} в {1} (ваша цель: {2})', de: '{0} bei {1} (dein Ziel: {2})', ptBR: '{0} na {1} (seu alvo: {2})' },

  // v1.5.0 — Options page.
  optSearch: { en: 'Search settings…', he: 'חיפוש בהגדרות…', ru: 'Поиск по настройкам…', de: 'Einstellungen durchsuchen…', ptBR: 'Buscar configurações…' },
  optFooterUnofficial: { en: 'Steam Enhancer is an unofficial enhancement tool. Not affiliated with Valve or Steam.', he: 'Steam Enhancer הוא כלי לא רשמי. אין לו קשר ל-Valve או ל-Steam.', ru: 'Steam Enhancer — неофициальное дополнение. Не связано с Valve или Steam.', de: 'Steam Enhancer ist ein inoffizielles Erweiterungstool. Nicht mit Valve oder Steam verbunden.', ptBR: 'O Steam Enhancer é uma ferramenta não oficial. Sem vínculo com a Valve ou a Steam.' },
  optSourceLink: { en: 'Source on GitHub', he: 'קוד המקור ב-GitHub', ru: 'Исходный код на GitHub', de: 'Quellcode auf GitHub', ptBR: 'Código-fonte no GitHub' },
  optSecPrices: { en: 'Prices & keys', he: 'מחירים ומפתחות', ru: 'Цены и ключи', de: 'Preise & Schlüssel', ptBR: 'Preços e chaves' },
  optSecStore: { en: 'Store pages', he: 'עמודי חנות', ru: 'Страницы магазина', de: 'Shop-Seiten', ptBR: 'Páginas da loja' },
  optSecLists: { en: 'Search, lists & wishlist', he: 'חיפוש, רשימות ורשימת משאלות', ru: 'Поиск, списки и желаемое', de: 'Suche, Listen & Wunschliste', ptBR: 'Busca, listas e lista de desejos' },
  optSecMarket: { en: 'Market, inventory & trades', he: 'Market, מלאי וטריידים', ru: 'Рынок, инвентарь и обмены', de: 'Markt, Inventar & Tauschangebote', ptBR: 'Mercado, inventário e trocas' },
  optSecCommunity: { en: 'Profiles & library', he: 'פרופילים וספרייה', ru: 'Профили и библиотека', de: 'Profile & Bibliothek', ptBR: 'Perfis e biblioteca' },
  optSecNotify: { en: 'Notifications', he: 'התראות', ru: 'Уведомления', de: 'Benachrichtigungen', ptBR: 'Notificações' },
  optSecAdvanced: { en: 'Advanced', he: 'מתקדם', ru: 'Дополнительно', de: 'Erweitert', ptBR: 'Avançado' },
  optSecPresets: { en: 'Presets', he: 'פרופילים מוכנים', ru: 'Наборы настроек', de: 'Voreinstellungen', ptBR: 'Predefinições' },
  optSecBackup: { en: 'Backup & reset', he: 'גיבוי ואיפוס', ru: 'Резервная копия и сброс', de: 'Sicherung & Zurücksetzen', ptBR: 'Backup e redefinição' },
  optItadKey: { en: 'IsThereAnyDeal API key (needed for prices)', he: 'מפתח API של IsThereAnyDeal (נדרש למחירים)', ru: 'API-ключ IsThereAnyDeal (нужен для цен)', de: 'IsThereAnyDeal-API-Schlüssel (für Preise nötig)', ptBR: 'Chave de API do IsThereAnyDeal (necessária para preços)' },
  optItadKeyHint: { en: 'Every price lookup (lowest price, historical low, price history, wishlist and search tags, deal alerts) needs a free key since IsThereAnyDeal changed their API. Register a free app at [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) and paste its key here. It stays in your browser and goes only to api.isthereanydeal.com.', he: 'כל בדיקת מחיר (המחיר הנמוך, השפל ההיסטורי, היסטוריית המחירים, תגיות ברשימות ובחיפוש, התראות על מבצעים) דורשת מפתח חינמי מאז ש-IsThereAnyDeal שינו את ה-API שלהם. רשמו אפליקציה חינמית ב-[isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) והדביקו כאן את המפתח. הוא נשאר בדפדפן שלכם ונשלח רק ל-api.isthereanydeal.com.', ru: 'С тех пор как IsThereAnyDeal изменил API, для любых цен (минимальная цена, исторический минимум, история цен, метки в списках и поиске, уведомления о скидках) нужен бесплатный ключ. Зарегистрируйте бесплатное приложение на [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) и вставьте ключ сюда. Он остаётся в вашем браузере и отправляется только на api.isthereanydeal.com.', de: 'Seit IsThereAnyDeal seine API geändert hat, braucht jede Preisabfrage (Tiefstpreis, historischer Tiefstpreis, Preisverlauf, Markierungen in Listen und Suche, Angebotsalarme) einen kostenlosen Schlüssel. Registriere eine kostenlose App unter [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) und füge den Schlüssel hier ein. Er bleibt in deinem Browser und geht nur an api.isthereanydeal.com.', ptBR: 'Desde que o IsThereAnyDeal mudou a API, toda consulta de preço (menor preço, menor preço histórico, histórico de preços, etiquetas em listas e busca, alertas de ofertas) precisa de uma chave gratuita. Registre um app gratuito em [isthereanydeal.com/apps/my/](https://isthereanydeal.com/apps/my/) e cole a chave aqui. Ela fica no seu navegador e só é enviada para api.isthereanydeal.com.' },
  optItadKeyPlaceholder: { en: 'paste your free ITAD app key', he: 'הדביקו את מפתח ה-ITAD החינמי', ru: 'вставьте бесплатный ключ ITAD', de: 'kostenlosen ITAD-Schlüssel einfügen', ptBR: 'cole sua chave gratuita do ITAD' },
  optCountry: { en: 'Country for prices', he: 'מדינה למחירים', ru: 'Страна для цен', de: 'Land für Preise', ptBR: 'País para os preços' },
  optCountryHint: { en: 'Two letters, e.g. IL or DE. Leave empty to use the country Steam shows you.', he: 'שתי אותיות, למשל IL או DE. השאירו ריק כדי להשתמש במדינה ש-Steam מציג לכם.', ru: 'Две буквы, например IL или DE. Оставьте пустым, чтобы использовать страну, которую показывает Steam.', de: 'Zwei Buchstaben, z. B. IL oder DE. Leer lassen, um das Land zu verwenden, das Steam dir anzeigt.', ptBR: 'Duas letras, por exemplo IL ou DE. Deixe vazio para usar o país que a Steam mostra para você.' },
  optAuto: { en: 'auto', he: 'אוטומטי', ru: 'авто', de: 'automatisch', ptBR: 'automático' },
  optDisplayCurrency: { en: 'Display currency (optional)', he: 'מטבע תצוגה (לא חובה)', ru: 'Валюта отображения (необязательно)', de: 'Anzeigewährung (optional)', ptBR: 'Moeda de exibição (opcional)' },
  optDisplayCurrencyHint: { en: 'Three letters, e.g. ILS or EUR. Prices also show converted into this currency, and regional prices are compared in it.', he: 'שלוש אותיות, למשל ILS או EUR. המחירים יוצגו גם במטבע הזה, ומחירים אזוריים יושוו בו.', ru: 'Три буквы, например ILS или EUR. Цены будут также показаны в этой валюте, и в ней же сравниваются региональные цены.', de: 'Drei Buchstaben, z. B. ILS oder EUR. Preise werden zusätzlich in diese Währung umgerechnet, und regionale Preise werden darin verglichen.', ptBR: 'Três letras, por exemplo ILS ou EUR. Os preços também aparecem convertidos nesta moeda, e os preços regionais são comparados nela.' },
  optSteamKey: { en: 'Your Steam Web API key (optional)', he: 'מפתח Steam Web API שלך (לא חובה)', ru: 'Ваш ключ Steam Web API (необязательно)', de: 'Dein Steam-Web-API-Schlüssel (optional)', ptBR: 'Sua chave da Steam Web API (opcional)' },
  optSteamKeyHint: { en: 'Only for "how many friends own this game". Get your own free key at [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey). It stays in your browser and goes only to api.steampowered.com.', he: 'רק בשביל "כמה חברים שלך מחזיקים במשחק". קבלו מפתח חינמי משלכם ב-[steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey). הוא נשאר בדפדפן ונשלח רק ל-api.steampowered.com.', ru: 'Только для «сколько друзей владеют игрой». Получите бесплатный ключ на [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey). Он остаётся в браузере и отправляется только на api.steampowered.com.', de: 'Nur für „wie viele Freunde das Spiel besitzen“. Hol dir einen kostenlosen Schlüssel unter [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey). Er bleibt in deinem Browser und geht nur an api.steampowered.com.', ptBR: 'Só para "quantos amigos têm este jogo". Obtenha sua chave gratuita em [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey). Ela fica no navegador e só é enviada para api.steampowered.com.' },
  optDealThreshold: { en: 'Minimum discount for wishlist deal alerts (%)', he: 'הנחה מינימלית להתראות על מבצעים (%)', ru: 'Минимальная скидка для уведомлений (%)', de: 'Mindestrabatt für Wunschlisten-Alarme (%)', ptBR: 'Desconto mínimo para alertas de ofertas (%)' },
  optQuietFrom: { en: 'Quiet hours from', he: 'שעות שקטות מ-', ru: 'Тихие часы с', de: 'Ruhezeit von', ptBR: 'Horário silencioso de' },
  optQuietTo: { en: 'Quiet hours until', he: 'שעות שקטות עד', ru: 'Тихие часы до', de: 'Ruhezeit bis', ptBR: 'Horário silencioso até' },
  optQuietHint: { en: 'During these hours alerts only collect in the toolbar popup, without a system notification. Leave empty to turn off.', he: 'בשעות האלה ההתראות רק נאספות בחלון של הכפתור בסרגל, בלי התראת מערכת. השאירו ריק כדי לבטל.', ru: 'В эти часы уведомления только собираются во всплывающем окне значка, без системных уведомлений. Оставьте пустым, чтобы отключить.', de: 'In diesen Stunden landen Alarme nur im Popup der Symbolleiste, ohne Systembenachrichtigung. Leer lassen zum Ausschalten.', ptBR: 'Nesse horário os alertas só ficam no pop-up da barra de ferramentas, sem notificação do sistema. Deixe vazio para desativar.' },
  optCustomCss: { en: 'Custom CSS for Steam pages', he: 'CSS מותאם לעמודי Steam', ru: 'Свой CSS для страниц Steam', de: 'Eigenes CSS für Steam-Seiten', ptBR: 'CSS personalizado para as páginas da Steam' },
  optCustomCssHint: { en: 'Added to every Steam store and community page. Kept in this browser only (not synced).', he: 'מתווסף לכל עמוד בחנות ובקהילה של Steam. נשמר רק בדפדפן הזה (לא מסונכרן).', ru: 'Добавляется на все страницы магазина и сообщества Steam. Хранится только в этом браузере (не синхронизируется).', de: 'Wird jeder Steam-Shop- und Community-Seite hinzugefügt. Nur in diesem Browser gespeichert (nicht synchronisiert).', ptBR: 'Adicionado a todas as páginas da loja e da comunidade Steam. Fica só neste navegador (não sincroniza).' },
  optPresetsHint: { en: 'A preset switches the on/off options below in one go. Keys, country and other values aren\'t touched.', he: 'פרופיל מוכן מדליק ומכבה את כל האפשרויות בבת אחת. מפתחות, מדינה וערכים אחרים לא משתנים.', ru: 'Набор сразу включает и выключает переключатели. Ключи, страна и другие значения не меняются.', de: 'Eine Voreinstellung schaltet alle Ein/Aus-Optionen auf einmal. Schlüssel, Land und andere Werte bleiben unverändert.', ptBR: 'Uma predefinição liga e desliga todas as opções de uma vez. Chaves, país e outros valores não mudam.' },
  presetMinimal: { en: 'Minimal', he: 'מינימלי', ru: 'Минимум', de: 'Minimal', ptBR: 'Mínimo' },
  presetDeals: { en: 'Deal hunter', he: 'צייד מבצעים', ru: 'Охотник за скидками', de: 'Schnäppchenjäger', ptBR: 'Caçador de ofertas' },
  presetTrader: { en: 'Trader', he: 'סוחר', ru: 'Трейдер', de: 'Händler', ptBR: 'Negociante' },
  presetEverything: { en: 'Everything', he: 'הכול', ru: 'Всё', de: 'Alles', ptBR: 'Tudo' },
  optPresetConfirm: { en: 'Switch to the "{0}" preset? This changes which features are on.', he: 'לעבור לפרופיל "{0}"? זה משנה אילו פיצ\'רים פעילים.', ru: 'Переключиться на набор «{0}»? Это изменит, какие функции включены.', de: 'Zur Voreinstellung „{0}“ wechseln? Das ändert, welche Funktionen aktiv sind.', ptBR: 'Mudar para a predefinição "{0}"? Isso altera quais recursos ficam ativos.' },
  optBackupHint: { en: 'The backup file holds your settings, notes, alert prices, hidden games and the histories this extension keeps. Importing it on another browser restores all of them.', he: 'קובץ הגיבוי כולל את ההגדרות, ההערות, מחירי ההתראות, המשחקים המוסתרים וההיסטוריות שהתוסף שומר. ייבוא שלו בדפדפן אחר משחזר את כולם.', ru: 'Резервная копия содержит настройки, заметки, целевые цены, скрытые игры и истории, которые ведёт расширение. Импорт в другом браузере восстановит всё это.', de: 'Die Sicherung enthält Einstellungen, Notizen, Alarmpreise, ausgeblendete Spiele und die Verläufe der Erweiterung. Der Import in einem anderen Browser stellt alles wieder her.', ptBR: 'O backup inclui configurações, notas, preços de alerta, jogos ocultos e os históricos que a extensão guarda. Importá-lo em outro navegador restaura tudo.' },
  optExport: { en: 'Export backup', he: 'ייצוא גיבוי', ru: 'Экспорт копии', de: 'Sicherung exportieren', ptBR: 'Exportar backup' },
  optImport: { en: 'Import backup', he: 'ייבוא גיבוי', ru: 'Импорт копии', de: 'Sicherung importieren', ptBR: 'Importar backup' },
  optClearCache: { en: 'Clear cache', he: 'ניקוי מטמון', ru: 'Очистить кэш', de: 'Cache leeren', ptBR: 'Limpar cache' },
  optClearBlocklist: { en: 'Show hidden games again', he: 'הצג שוב משחקים מוסתרים', ru: 'Снова показать скрытые игры', de: 'Ausgeblendete Spiele wieder zeigen', ptBR: 'Mostrar jogos ocultos de novo' },
  optReset: { en: 'Reset settings', he: 'איפוס הגדרות', ru: 'Сбросить настройки', de: 'Einstellungen zurücksetzen', ptBR: 'Redefinir configurações' },
  optShow: { en: 'Show', he: 'הצג', ru: 'Показать', de: 'Zeigen', ptBR: 'Mostrar' },
  optHide: { en: 'Hide', he: 'הסתר', ru: 'Скрыть', de: 'Verbergen', ptBR: 'Ocultar' },
  optSaved: { en: 'Saved', he: 'נשמר', ru: 'Сохранено', de: 'Gespeichert', ptBR: 'Salvo' },
  optSaveFailed: { en: 'Couldn\'t save: {0}', he: 'השמירה נכשלה: {0}', ru: 'Не удалось сохранить: {0}', de: 'Speichern fehlgeschlagen: {0}', ptBR: 'Não foi possível salvar: {0}' },
  optResetConfirm: { en: 'Reset all settings to their defaults? Your API keys are kept.', he: 'לאפס את כל ההגדרות לברירת המחדל? מפתחות ה-API נשמרים.', ru: 'Сбросить все настройки по умолчанию? API-ключи сохранятся.', de: 'Alle Einstellungen auf Standard zurücksetzen? Deine API-Schlüssel bleiben erhalten.', ptBR: 'Redefinir todas as configurações para o padrão? Suas chaves de API são mantidas.' },
  optResetDone: { en: 'Settings reset', he: 'ההגדרות אופסו', ru: 'Настройки сброшены', de: 'Einstellungen zurückgesetzt', ptBR: 'Configurações redefinidas' },
  optCacheCleared: { en: 'Cache cleared', he: 'המטמון נוקה', ru: 'Кэш очищен', de: 'Cache geleert', ptBR: 'Cache limpo' },
  optClearBlocklistConfirm: { en: 'Show all the games you hid with ✕ in search again?', he: 'להציג שוב את כל המשחקים שהסתרתם עם ✕ בחיפוש?', ru: 'Снова показывать все игры, скрытые кнопкой ✕ в поиске?', de: 'Alle in der Suche mit ✕ ausgeblendeten Spiele wieder anzeigen?', ptBR: 'Mostrar de novo todos os jogos que você ocultou com ✕ na busca?' },
  optBlocklistCleared: { en: 'Hidden games are visible again', he: 'המשחקים המוסתרים מוצגים שוב', ru: 'Скрытые игры снова видны', de: 'Ausgeblendete Spiele sind wieder sichtbar', ptBR: 'Os jogos ocultos voltaram a aparecer' },
  optExported: { en: 'Backup downloaded', he: 'הגיבוי הורד', ru: 'Копия загружена', de: 'Sicherung heruntergeladen', ptBR: 'Backup baixado' },
  optNotABackup: { en: 'This isn\'t a Steam Enhancer backup file.', he: 'זה לא קובץ גיבוי של Steam Enhancer.', ru: 'Это не резервная копия Steam Enhancer.', de: 'Das ist keine Steam-Enhancer-Sicherung.', ptBR: 'Este não é um arquivo de backup do Steam Enhancer.' },
  optImportConfirm: { en: 'Import this backup? It replaces your current settings and saved data.', he: 'לייבא את הגיבוי? הוא מחליף את ההגדרות והנתונים השמורים הנוכחיים.', ru: 'Импортировать копию? Она заменит текущие настройки и сохранённые данные.', de: 'Diese Sicherung importieren? Sie ersetzt deine aktuellen Einstellungen und gespeicherten Daten.', ptBR: 'Importar este backup? Ele substitui suas configurações e dados salvos atuais.' },
  optImported: { en: 'Imported. Reload Steam tabs to apply.', he: 'יובא. טענו מחדש את לשוניות Steam כדי להחיל.', ru: 'Импортировано. Перезагрузите вкладки Steam.', de: 'Importiert. Lade Steam-Tabs neu, um es anzuwenden.', ptBR: 'Importado. Recarregue as abas da Steam para aplicar.' },
  optImportFailed: { en: 'Import failed: {0}', he: 'הייבוא נכשל: {0}', ru: 'Ошибка импорта: {0}', de: 'Import fehlgeschlagen: {0}', ptBR: 'Falha na importação: {0}' },
  opt_showLowestPrice: { en: 'Lowest current price across stores', he: 'המחיר הנמוך הנוכחי בכל החנויות', ru: 'Самая низкая цена по магазинам', de: 'Aktuell niedrigster Preis über alle Shops', ptBR: 'Menor preço atual entre as lojas' },
  opt_showPriceHistory: { en: 'Historical low and price-history chart', he: 'שפל היסטורי וגרף היסטוריית מחירים', ru: 'Исторический минимум и график цен', de: 'Historischer Tiefstpreis und Preisverlauf', ptBR: 'Menor preço histórico e gráfico de preços' },
  opt_showRegionalPricing: { en: 'Regional prices, converted (slower)', he: 'מחירים אזוריים, מומרים (איטי יותר)', ru: 'Региональные цены с пересчётом (медленнее)', de: 'Regionale Preise, umgerechnet (langsamer)', ptBR: 'Preços regionais convertidos (mais lento)' },
  opt_showStorePriceAlerts: { en: '"Alert me at" price field on store pages', he: 'שדה "התרע לי ב-" בעמודי חנות', ru: 'Поле «уведомить при цене» на страницах игр', de: 'Feld „Alarm bei“ auf Shop-Seiten', ptBR: 'Campo "alertar em" nas páginas da loja' },
  opt_showBundleSavings: { en: 'Bundle vs. buying separately', he: 'חבילה מול קנייה בנפרד', ru: 'Набор или по отдельности', de: 'Bundle vs. Einzelkauf', ptBR: 'Pacote vs. comprar separado' },
  opt_showSteamDBLink: { en: 'Links to SteamDB, Barter.vg, SteamCharts', he: 'קישורים ל-SteamDB, Barter.vg, SteamCharts', ru: 'Ссылки на SteamDB, Barter.vg, SteamCharts', de: 'Links zu SteamDB, Barter.vg, SteamCharts', ptBR: 'Links para SteamDB, Barter.vg, SteamCharts' },
  opt_showProtonDB: { en: 'ProtonDB rating (Linux / Steam Deck)', he: 'דירוג ProtonDB (לינוקס / Steam Deck)', ru: 'Оценка ProtonDB (Linux / Steam Deck)', de: 'ProtonDB-Bewertung (Linux / Steam Deck)', ptBR: 'Nota do ProtonDB (Linux / Steam Deck)' },
  opt_showHowLongToBeat: { en: 'HowLongToBeat link', he: 'קישור ל-HowLongToBeat', ru: 'Ссылка на HowLongToBeat', de: 'HowLongToBeat-Link', ptBR: 'Link do HowLongToBeat' },
  opt_showPlayersOnline: { en: 'Players online now', he: 'שחקנים מחוברים עכשיו', ru: 'Игроков сейчас', de: 'Aktuelle Spielerzahl', ptBR: 'Jogadores agora' },
  opt_showAchievementStats: { en: 'Achievement stats', he: 'סטטיסטיקות הישגים', ru: 'Статистика достижений', de: 'Erfolgsstatistik', ptBR: 'Estatísticas de conquistas' },
  opt_showDlcCheck: { en: 'Mark DLC you own', he: 'סימון DLC שבבעלותך', ru: 'Отмечать купленные DLC', de: 'Besessene DLCs markieren', ptBR: 'Marcar DLCs que você tem' },
  opt_showCardSetValue: { en: 'Trading card links', he: 'קישורים לקלפי מסחר', ru: 'Ссылки на карточки', de: 'Sammelkarten-Links', ptBR: 'Links de cartas colecionáveis' },
  opt_showReviewBreakdown: { en: 'Review breakdown (positive / negative)', he: 'פירוט ביקורות (חיוביות / שליליות)', ru: 'Разбивка обзоров (положительные / отрицательные)', de: 'Rezensionsaufteilung (positiv / negativ)', ptBR: 'Divisão das avaliações (positivas / negativas)' },
  opt_showLiveReviewFilters: { en: 'Review filter bar (hours played, length)', he: 'סרגל סינון ביקורות (שעות משחק, אורך)', ru: 'Фильтр обзоров (часы в игре, длина)', de: 'Rezensionsfilter (Spielzeit, Länge)', ptBR: 'Filtro de avaliações (horas jogadas, tamanho)' },
  opt_showBestReview: { en: 'Most helpful review snippet', he: 'קטע מהביקורת המועילה ביותר', ru: 'Фрагмент самого полезного обзора', de: 'Ausschnitt der hilfreichsten Rezension', ptBR: 'Trecho da avaliação mais útil' },
  opt_showReviewBombDetector: { en: 'Flag possible review-bombing', he: 'סימון חשד להפצצת ביקורות', ru: 'Отмечать возможный ревью-бомбинг', de: 'Mögliches Review-Bombing markieren', ptBR: 'Sinalizar possível review bombing' },
  opt_highlightOwned: { en: 'Highlight games you own', he: 'הדגשת משחקים שבבעלותך', ru: 'Подсвечивать купленные игры', de: 'Besessene Spiele hervorheben', ptBR: 'Destacar jogos que você tem' },
  opt_highlightWishlist: { en: 'Highlight wishlisted games', he: 'הדגשת משחקים ברשימת המשאלות', ru: 'Подсвечивать желаемые игры', de: 'Gewünschte Spiele hervorheben', ptBR: 'Destacar jogos da lista de desejos' },
  opt_highlightIgnored: { en: 'Highlight ignored games', he: 'הדגשת משחקים שהתעלמת מהם', ru: 'Подсвечивать игнорируемые игры', de: 'Ignorierte Spiele hervorheben', ptBR: 'Destacar jogos ignorados' },
  opt_hideOwnedInSearch: { en: 'Hide owned games in search', he: 'הסתרת משחקים שבבעלותך בחיפוש', ru: 'Скрывать купленные игры в поиске', de: 'Besessene Spiele in der Suche ausblenden', ptBR: 'Ocultar jogos que você tem na busca' },
  opt_hideIgnoredInSearch: { en: 'Hide ignored games in search', he: 'הסתרת משחקים שהתעלמת מהם בחיפוש', ru: 'Скрывать игнорируемые игры в поиске', de: 'Ignorierte Spiele in der Suche ausblenden', ptBR: 'Ocultar jogos ignorados na busca' },
  opt_enableWishlistExport: { en: 'Wishlist panel (table, filters, export)', he: 'פאנל רשימת המשאלות (טבלה, סינון, ייצוא)', ru: 'Панель списка желаемого (таблица, фильтры, экспорт)', de: 'Wunschlisten-Panel (Tabelle, Filter, Export)', ptBR: 'Painel da lista de desejos (tabela, filtros, exportação)' },
  opt_enableMarketTools: { en: 'Market tools (net price, undercut, my listings)', he: 'כלי Market (מחיר נטו, עקיפה, ההצעות שלי)', ru: 'Инструменты рынка (цена после комиссии, перебить, мои лоты)', de: 'Markt-Tools (Nettopreis, Unterbieten, meine Angebote)', ptBR: 'Ferramentas do mercado (preço líquido, superar, meus anúncios)' },
  opt_showBuyOrderHelper: { en: 'Buy-order helper', he: 'עזרה בהזמנות קנייה', ru: 'Помощник запросов на покупку', de: 'Kaufauftrag-Helfer', ptBR: 'Assistente de ordens de compra' },
  opt_enableInventoryTools: { en: 'Inventory tools', he: 'כלי מלאי', ru: 'Инструменты инвентаря', de: 'Inventar-Tools', ptBR: 'Ferramentas do inventário' },
  opt_enableQuickSell: { en: 'Sell desk: fee and price calculator', he: 'שולחן מכירה: מחשבון מחיר ועמלות', ru: 'Стол продаж: расчёт цены и комиссии', de: 'Verkaufstisch: Preis- und Gebührenrechner', ptBR: 'Mesa de venda: calculadora de preço e taxas' },
  opt_showTileSortGroup: { en: 'Sort and group inventory items', he: 'מיון וקיבוץ פריטים במלאי', ru: 'Сортировка и группировка предметов', de: 'Inventar sortieren und gruppieren', ptBR: 'Ordenar e agrupar itens do inventário' },
  opt_enableTradeOfferTools: { en: 'Trade offer value summary', he: 'סיכום שווי בהצעות טרייד', ru: 'Сводка стоимости в обменах', de: 'Wertübersicht in Tauschangeboten', ptBR: 'Resumo de valor nas ofertas de troca' },
  opt_showTradeHistory: { en: 'Remember offers viewed per partner (this browser)', he: 'זכירת הצעות שנצפו לפי שותף (בדפדפן הזה)', ru: 'Запоминать просмотренные предложения по партнёрам (в этом браузере)', de: 'Angesehene Angebote je Partner merken (dieser Browser)', ptBR: 'Lembrar ofertas vistas por parceiro (neste navegador)' },
  opt_showLibraryValue: { en: 'Library value estimate (/games page)', he: 'הערכת שווי הספרייה (עמוד /games)', ru: 'Оценка стоимости библиотеки (страница /games)', de: 'Wert der Bibliothek schätzen (/games-Seite)', ptBR: 'Estimativa do valor da biblioteca (página /games)' },
  opt_showBadgeTracker: { en: 'Badge progress summary (/badges page)', he: 'סיכום התקדמות תגים (עמוד /badges)', ru: 'Сводка по значкам (страница /badges)', de: 'Abzeichen-Fortschritt (/badges-Seite)', ptBR: 'Resumo de insígnias (página /badges)' },
  opt_showMediaShortcuts: { en: 'Screenshots / artwork shortcuts on profiles', he: 'קיצורי דרך לצילומי מסך ויצירות בפרופילים', ru: 'Ссылки на скриншоты и иллюстрации в профилях', de: 'Screenshot-/Artwork-Links auf Profilen', ptBR: 'Atalhos de capturas e artes nos perfis' },
  opt_showFriendsOwnership: { en: 'How many friends own a game (needs your Steam key)', he: 'כמה חברים מחזיקים במשחק (דורש מפתח Steam שלך)', ru: 'Сколько друзей владеют игрой (нужен ваш ключ Steam)', de: 'Wie viele Freunde ein Spiel besitzen (braucht deinen Steam-Schlüssel)', ptBR: 'Quantos amigos têm o jogo (precisa da sua chave da Steam)' },
  opt_notifyWishlistDeals: { en: 'Notify about wishlist deals (hourly)', he: 'התראה על מבצעים ברשימת המשאלות (כל שעה)', ru: 'Уведомлять о скидках из желаемого (ежечасно)', de: 'Bei Wunschlisten-Angeboten benachrichtigen (stündlich)', ptBR: 'Avisar sobre ofertas da lista de desejos (a cada hora)' },
  opt_notifyStorePriceAlerts: { en: 'Notify when an alert price is reached', he: 'התראה כשמחיר מגיע ליעד', ru: 'Уведомлять, когда цена достигла цели', de: 'Benachrichtigen, wenn ein Alarmpreis erreicht ist', ptBR: 'Avisar quando um preço-alvo for atingido' },
  opt_notifyFreePromos: { en: 'Notify when a game is free for a limited time', he: 'התראה כשמשחק בחינם לזמן מוגבל', ru: 'Уведомлять о временно бесплатных играх', de: 'Benachrichtigen, wenn ein Spiel kurz kostenlos ist', ptBR: 'Avisar quando um jogo estiver grátis por tempo limitado' },

  // v1.5.0 — store page additions.
  myAchievements: { en: 'Your achievements:', he: 'ההישגים שלך:', ru: 'Ваши достижения:', de: 'Deine Erfolge:', ptBR: 'Suas conquistas:' },
  perfectGame: { en: '100%', he: '100%', ru: '100%', de: '100 %', ptBR: '100%' },
  opt_showDeckBadge: { en: 'Steam Deck compatibility', he: 'תאימות ל-Steam Deck', ru: 'Совместимость со Steam Deck', de: 'Steam-Deck-Kompatibilität', ptBR: 'Compatibilidade com o Steam Deck' },

  // v2.0.0: sell desk, honest values, trade offer changes.
  stopWord: { en: 'Stop', he: 'עצירה', ru: 'Стоп', de: 'Stopp', ptBR: 'Parar' },
  continueWord: { en: 'Continue', he: 'המשך', ru: 'Продолжить', de: 'Weiter', ptBR: 'Continuar' },
  pricePageBtn: { en: 'Price this page', he: 'תמחור העמוד הזה', ru: 'Цены на этой странице', de: 'Diese Seite bepreisen', ptBR: 'Ver preços desta página' },
  pricingPage: { en: 'Asked Steam for {0} of {1} prices on this page.', he: 'נשאלו {0} מתוך {1} מחירים בעמוד הזה.', ru: 'Запрошено цен: {0} из {1}.', de: '{0} von {1} Preisen dieser Seite abgefragt.', ptBR: '{0} de {1} preços desta página consultados.' },
  selectSparesBtn: { en: 'Select spares', he: 'בחירת עודפים', ru: 'Выбрать лишние', de: 'Überzählige auswählen', ptBR: 'Selecionar repetidas' },
  steamBusy: { en: 'Steam asked us to slow down. Try again after {0}.', he: 'Steam ביקש להאט. אפשר לנסות שוב אחרי {0}.', ru: 'Steam просит подождать. Повторите после {0}.', de: 'Steam bremst die Anfragen. Versuche es nach {0} erneut.', ptBR: 'A Steam pediu para ir mais devagar. Tente de novo depois das {0}.' },
  invValueKnown: { en: 'Known value {0} · priced {1} of {2} items', he: 'שווי ידוע {0} · תומחרו {1} מתוך {2} פריטים', ru: 'Известная стоимость {0} · с ценой {1} из {2}', de: 'Bekannter Wert {0} · {1} von {2} Gegenständen mit Preis', ptBR: 'Valor conhecido {0} · {1} de {2} itens com preço' },
  removeOneBtn: { en: 'Remove', he: 'הסרה', ru: 'Снять', de: 'Entfernen', ptBR: 'Remover' },
  confirmRemoveOne: { en: 'Take "{0}" ({1}) off the market?', he: 'להסיר את "{0}" ({1}) מהשוק?', ru: 'Снять «{0}» ({1}) с продажи?', de: '„{0}“ ({1}) vom Markt nehmen?', ptBR: 'Tirar "{0}" ({1}) do mercado?' },
  removedOne: { en: 'Steam accepted the removal of "{0}". Reload the page to see the current list.', he: 'Steam קיבל את ההסרה של "{0}". רעננו את העמוד כדי לראות את הרשימה העדכנית.', ru: 'Steam принял снятие «{0}». Обновите страницу, чтобы увидеть список.', de: 'Steam hat das Entfernen von „{0}“ angenommen. Lade die Seite neu.', ptBR: 'A Steam aceitou remover "{0}". Recarregue a página para ver a lista atual.' },
  removeUnclear: { en: 'No clear answer from Steam about "{0}". Reload the page to check whether it is still listed.', he: 'לא התקבלה תשובה ברורה מ-Steam על "{0}". רעננו את העמוד כדי לבדוק אם הוא עדיין מוצע.', ru: 'Нет ясного ответа Steam о «{0}». Обновите страницу и проверьте.', de: 'Keine klare Antwort von Steam zu „{0}“. Lade die Seite neu und prüfe die Liste.', ptBR: 'Sem resposta clara da Steam sobre "{0}". Recarregue a página para conferir.' },
  mktNoFees: { en: 'This page doesn\'t show your wallet\'s fees, so no net amount is calculated.', he: 'העמוד הזה לא מציג את עמלות הארנק, ולכן לא מחושב סכום נטו.', ru: 'На странице нет данных о комиссиях кошелька, сумма не рассчитана.', de: 'Diese Seite zeigt die Gebühren deines Guthabens nicht, daher kein Nettobetrag.', ptBR: 'Esta página não mostra as taxas da sua carteira, então não há valor líquido.' },
  deskTitle: { en: 'Sell desk', he: 'שולחן מכירה', ru: 'Стол продаж', de: 'Verkaufstisch', ptBR: 'Mesa de venda' },
  deskOpenBtn: { en: 'Open sell desk', he: 'פתיחת שולחן המכירה', ru: 'Открыть стол продаж', de: 'Verkaufstisch öffnen', ptBR: 'Abrir mesa de venda' },
  deskOneBtn: { en: 'What would I get?', he: 'כמה אקבל?', ru: 'Сколько я получу?', de: 'Was bekomme ich?', ptBR: 'Quanto eu receberia?' },
  deskClose: { en: 'Close', he: 'סגירה', ru: 'Закрыть', de: 'Schließen', ptBR: 'Fechar' },
  deskIntro: { en: 'This only calculates. Nothing is listed from here: copy the price and sell in Steam\'s own window.', he: 'כאן רק מחשבים. שום דבר לא מוצע למכירה מכאן: מעתיקים את המחיר ומוכרים בחלון של Steam.', ru: 'Здесь только расчёт. Отсюда ничего не выставляется: скопируйте цену и продайте в окне Steam.', de: 'Hier wird nur gerechnet. Nichts wird von hier angeboten: Preis kopieren und in Steams Fenster verkaufen.', ptBR: 'Aqui só há cálculo. Nada é anunciado daqui: copie o preço e venda na janela da Steam.' },
  deskNoWallet: { en: 'This page doesn\'t show your wallet\'s currency and fees, so nothing is calculated. Reload the inventory page while signed in.', he: 'העמוד הזה לא מציג את המטבע והעמלות של הארנק, ולכן לא מחושב דבר. רעננו את עמוד המלאי כשאתם מחוברים.', ru: 'На странице нет валюты и комиссий кошелька, расчёта нет. Обновите инвентарь, войдя в аккаунт.', de: 'Währung und Gebühren deines Guthabens fehlen auf dieser Seite, daher keine Berechnung. Lade das Inventar angemeldet neu.', ptBR: 'Esta página não mostra a moeda e as taxas da sua carteira, então nada é calculado. Recarregue o inventário com a conta conectada.' },
  deskNotYours: { en: 'The sell desk works only in your own inventory.', he: 'שולחן המכירה עובד רק במלאי שלך.', ru: 'Стол продаж работает только в вашем инвентаре.', de: 'Der Verkaufstisch funktioniert nur in deinem eigenen Inventar.', ptBR: 'A mesa de venda só funciona no seu próprio inventário.' },
  deskSkipped: { en: '{0} selected item(s) left out: not marketable, or no longer in this inventory.', he: '{0} פריטים שנבחרו לא נכללו: אי אפשר למכור אותם בשוק, או שאינם עוד במלאי הזה.', ru: 'Пропущено: {0}. Их нельзя продать или их уже нет в инвентаре.', de: '{0} ausgelassen: nicht marktfähig oder nicht mehr in diesem Inventar.', ptBR: '{0} item(ns) de fora: não negociáveis ou fora deste inventário.' },
  deskSelectionChanged: { en: 'The open item changed. Pick the item and try again.', he: 'הפריט הפתוח השתנה. בחרו את הפריט ונסו שוב.', ru: 'Открытый предмет изменился. Выберите его и повторите.', de: 'Der geöffnete Gegenstand hat sich geändert. Wähle ihn erneut aus.', ptBR: 'O item aberto mudou. Escolha o item e tente de novo.' },
  deskUnknown: { en: 'unknown', he: 'לא ידוע', ru: 'неизвестно', de: 'unbekannt', ptBR: 'desconhecido' },
  deskCopy: { en: 'Copy price', he: 'העתקת מחיר', ru: 'Копировать цену', de: 'Preis kopieren', ptBR: 'Copiar preço' },
  deskCopied: { en: 'Copied {0}', he: 'הועתק {0}', ru: 'Скопировано: {0}', de: '{0} kopiert', ptBR: '{0} copiado' },
  deskCopyFailed: { en: 'The browser didn\'t allow copying.', he: 'הדפדפן לא אפשר להעתיק.', ru: 'Браузер не разрешил копирование.', de: 'Der Browser hat das Kopieren nicht erlaubt.', ptBR: 'O navegador não permitiu copiar.' },
  deskRefresh: { en: 'Refresh price', he: 'רענון מחיר', ru: 'Обновить цену', de: 'Preis aktualisieren', ptBR: 'Atualizar preço' },
  deskCopyId: { en: 'Copy #{0}', he: 'עותק מס\' {0}', ru: 'Экземпляр № {0}', de: 'Exemplar Nr. {0}', ptBR: 'Cópia nº {0}' },
  deskHave: { en: '{0} in this stack', he: '{0} בערימה הזו', ru: 'в стопке: {0}', de: '{0} in diesem Stapel', ptBR: '{0} nesta pilha' },
  deskQuantity: { en: 'Quantity', he: 'כמות', ru: 'Количество', de: 'Anzahl', ptBR: 'Quantidade' },
  deskStart: { en: 'Start from', he: 'נקודת מוצא', ru: 'Исходная цена', de: 'Ausgangspunkt', ptBR: 'Partir de' },
  deskMatch: { en: 'Cheapest listing', he: 'ההצעה הזולה ביותר', ru: 'Самое дешёвое предложение', de: 'Günstigstes Angebot', ptBR: 'Anúncio mais barato' },
  deskUnder: { en: 'One step below cheapest', he: 'צעד אחד מתחת לזולה ביותר', ru: 'На шаг ниже самого дешёвого', de: 'Einen Schritt unter dem günstigsten', ptBR: 'Um passo abaixo do mais barato' },
  deskTopBuyer: { en: 'Highest buy order', he: 'הזמנת הקנייה הגבוהה', ru: 'Самый высокий запрос на покупку', de: 'Höchster Kaufauftrag', ptBR: 'Maior ordem de compra' },
  deskManual: { en: 'My own price', he: 'מחיר משלי', ru: 'Своя цена', de: 'Eigener Preis', ptBR: 'Meu próprio preço' },
  deskBuyerPrice: { en: 'Buyer pays', he: 'הקונה משלם', ru: 'Платит покупатель', de: 'Käufer zahlt', ptBR: 'Comprador paga' },
  deskBuyerPays: { en: 'Buyer pays', he: 'הקונה משלם', ru: 'Покупатель платит', de: 'Käufer zahlt', ptBR: 'Comprador paga' },
  deskYouGet: { en: 'You receive', he: 'תקבלו', ru: 'Вы получите', de: 'Du erhältst', ptBR: 'Você recebe' },
  deskLowest: { en: 'Cheapest', he: 'הזול ביותר', ru: 'Дешевле всего', de: 'Günstigster', ptBR: 'Mais barato' },
  deskHighestBuy: { en: 'Highest buy', he: 'קנייה גבוהה', ru: 'Лучший запрос', de: 'Höchstes Gebot', ptBR: 'Maior compra' },
  deskUsual: { en: 'Usual (median)', he: 'רגיל (חציון)', ru: 'Обычно (медиана)', de: 'Üblich (Median)', ptBR: 'Usual (mediana)' },
  deskAsking: { en: 'Asking Steam…', he: 'שואל את Steam…', ru: 'Запрос к Steam…', de: 'Frage Steam…', ptBR: 'Consultando a Steam…' },
  deskFailed: { en: 'Steam gave no price. Nothing is assumed; try again or type your own.', he: 'Steam לא החזיר מחיר. לא מניחים דבר; אפשר לנסות שוב או להקליד מחיר.', ru: 'Steam не дал цену. Повторите или введите свою.', de: 'Steam lieferte keinen Preis. Versuche es erneut oder gib einen eigenen ein.', ptBR: 'A Steam não deu um preço. Tente de novo ou digite o seu.' },
  deskRateLimited: { en: 'Steam asked us to slow down, so pricing stopped. Try again in a few minutes.', he: 'Steam ביקש להאט, ולכן התמחור נעצר. אפשר לנסות שוב בעוד כמה דקות.', ru: 'Steam просит подождать, запросы остановлены. Повторите через несколько минут.', de: 'Steam bremst die Anfragen, daher gestoppt. Versuche es in ein paar Minuten erneut.', ptBR: 'A Steam pediu para ir mais devagar e a consulta parou. Tente de novo em alguns minutos.' },
  deskNoPrice: { en: 'No price, so nothing is calculated. Type a price such as 1.25.', he: 'אין מחיר, ולכן לא מחושב דבר. אפשר להקליד מחיר, למשל 1.25.', ru: 'Нет цены, расчёта нет. Введите цену, например 1.25.', de: 'Kein Preis, daher keine Berechnung. Gib einen Preis ein, z. B. 1.25.', ptBR: 'Sem preço, nada é calculado. Digite um preço, como 1.25.' },
  deskBadQuantity: { en: 'Quantity must be a whole number from 1 to {0}.', he: 'הכמות חייבת להיות מספר שלם מ-1 עד {0}.', ru: 'Количество: целое число от 1 до {0}.', de: 'Die Anzahl muss eine ganze Zahl von 1 bis {0} sein.', ptBR: 'A quantidade deve ser um número inteiro de 1 a {0}.' },
  deskTooLow: { en: 'This price is too low to cover Steam\'s fees.', he: 'המחיר נמוך מכדי לכסות את העמלות של Steam.', ru: 'Цена слишком мала, чтобы покрыть комиссии Steam.', de: 'Dieser Preis deckt die Steam-Gebühren nicht.', ptBR: 'Este preço não cobre as taxas da Steam.' },
  deskRounded: { en: 'Steam can\'t charge exactly {0}; the nearest price below is {1}.', he: 'אי אפשר לגבות ב-Steam בדיוק {0}; המחיר הקרוב מתחתיו הוא {1}.', ru: 'Steam не может взять ровно {0}; ближайшая цена ниже: {1}.', de: 'Genau {0} ist bei Steam nicht möglich; der nächste Preis darunter ist {1}.', ptBR: 'A Steam não consegue cobrar exatamente {0}; o preço abaixo mais próximo é {1}.' },
  deskBelowUsual: { en: '{0}% below the usual price', he: '{0}% מתחת למחיר הרגיל', ru: 'На {0}% ниже обычной цены', de: '{0} % unter dem üblichen Preis', ptBR: '{0}% abaixo do preço usual' },
  deskNoUsual: { en: 'No usual price to compare with', he: 'אין מחיר רגיל להשוואה', ru: 'Нет обычной цены для сравнения', de: 'Kein üblicher Preis zum Vergleich', ptBR: 'Sem preço usual para comparar' },
  deskTotal: { en: 'You would receive {0} for all {2} item lines', he: 'תקבלו {0} על כל {2} השורות', ru: 'Вы получите {0} за все строки ({2})', de: 'Du würdest {0} für alle {2} Zeilen erhalten', ptBR: 'Você receberia {0} por todas as {2} linhas' },
  deskTotalPartial: { en: 'Partial: {0} for {1} of {2} item lines. The others have no amount.', he: 'חלקי: {0} על {1} מתוך {2} שורות. לשאר אין סכום.', ru: 'Частично: {0} за {1} из {2} строк. У остальных нет суммы.', de: 'Teilweise: {0} für {1} von {2} Zeilen. Die übrigen haben keinen Betrag.', ptBR: 'Parcial: {0} por {1} de {2} linhas. As outras não têm valor.' },
  deskTotalNone: { en: 'No total yet.', he: 'אין עדיין סכום כולל.', ru: 'Итога пока нет.', de: 'Noch keine Summe.', ptBR: 'Ainda sem total.' },
  deskOld: { en: 'Price is over a minute old', he: 'המחיר ישן מדקה', ru: 'Цене больше минуты', de: 'Preis ist über eine Minute alt', ptBR: 'Preço com mais de um minuto' },
  deskFresh: { en: 'Price checked just now', he: 'המחיר נבדק עכשיו', ru: 'Цена проверена только что', de: 'Preis gerade geprüft', ptBR: 'Preço verificado agora' },
  tradeChanged: { en: 'This offer changed since you looked', he: 'ההצעה השתנתה מאז שהסתכלתם', ru: 'Предложение изменилось с момента просмотра', de: 'Dieses Angebot hat sich geändert, seit du es angesehen hast', ptBR: 'Esta oferta mudou desde que você olhou' },
  tradeSeen: { en: 'I\'ve seen it', he: 'ראיתי', ru: 'Понятно', de: 'Gesehen', ptBR: 'Já vi' },
  tradeAdded: { en: 'added: {0}', he: 'נוסף: {0}', ru: 'добавлено: {0}', de: 'hinzugefügt: {0}', ptBR: 'adicionado: {0}' },
  tradeRemoved: { en: 'removed: {0}', he: 'הוסר: {0}', ru: 'убрано: {0}', de: 'entfernt: {0}', ptBR: 'removido: {0}' },
  tradeSwapped: { en: 'replaced by a different copy with the same name: {0}', he: 'הוחלף בעותק אחר באותו שם: {0}', ru: 'заменено другим экземпляром с тем же названием: {0}', de: 'durch ein anderes Exemplar mit gleichem Namen ersetzt: {0}', ptBR: 'trocado por outra cópia com o mesmo nome: {0}' },
  tradeAmount: { en: 'quantity changed: {0}, from {1} to {2}', he: 'הכמות השתנתה: {0}, מ-{1} ל-{2}', ru: 'изменено количество: {0}, с {1} на {2}', de: 'Anzahl geändert: {0}, von {1} auf {2}', ptBR: 'quantidade alterada: {0}, de {1} para {2}' },
  tradeKnownValue: { en: 'known value', he: 'שווי ידוע', ru: 'известная стоимость', de: 'bekannter Wert', ptBR: 'valor conhecido' },
  tradeNoPrice: { en: '{0} without a price', he: '{0} בלי מחיר', ru: 'без цены: {0}', de: '{0} ohne Preis', ptBR: '{0} sem preço' },
  tradeUntradable: { en: '{0} marked untradable', he: '{0} מסומנים כלא סחירים', ru: 'нельзя обменять: {0}', de: '{0} als nicht tauschbar markiert', ptBR: '{0} marcados como não trocáveis' },
  tradePartial: { en: 'Some items have no price, so the two sides can\'t be compared.', he: 'לחלק מהפריטים אין מחיר, ולכן אי אפשר להשוות בין הצדדים.', ru: 'У части предметов нет цены, стороны нельзя сравнить.', de: 'Einige Gegenstände haben keinen Preis, daher kein Vergleich.', ptBR: 'Alguns itens não têm preço, então não dá para comparar os lados.' },
  tradePriorCount: { en: 'You looked at {0} earlier offer(s) with this partner in this browser.', he: 'צפיתם ב-{0} הצעות קודמות עם השותף הזה בדפדפן הזה.', ru: 'Ранее просмотрено предложений с этим партнёром: {0} (в этом браузере).', de: '{0} frühere Angebote mit diesem Partner in diesem Browser angesehen.', ptBR: 'Você viu {0} oferta(s) anterior(es) com este parceiro neste navegador.' },
  tradeFlagGiveOnly: { en: 'You give items and get nothing back.', he: 'אתם נותנים פריטים ולא מקבלים דבר.', ru: 'Вы отдаёте предметы и ничего не получаете.', de: 'Du gibst Gegenstände und bekommst nichts.', ptBR: 'Você dá itens e não recebe nada.' },
  tradeFlagSameName: { en: 'Both sides have an item with the same name. They are different copies; compare them.', he: 'בשני הצדדים יש פריט באותו שם. אלה עותקים שונים; כדאי להשוות.', ru: 'С обеих сторон есть предмет с одинаковым названием. Это разные экземпляры, сравните их.', de: 'Auf beiden Seiten liegt ein Gegenstand mit gleichem Namen. Es sind verschiedene Exemplare; vergleiche sie.', ptBR: 'Os dois lados têm um item com o mesmo nome. São cópias diferentes; compare.' },
  tradeFlagOneForMany: { en: 'You give one valuable item for many cheap ones.', he: 'אתם נותנים פריט יקר תמורת הרבה פריטים זולים.', ru: 'Вы отдаёте ценный предмет за много дешёвых.', de: 'Du gibst einen wertvollen Gegenstand für viele billige.', ptBR: 'Você dá um item valioso por muitos baratos.' },
  holdKeep: { en: 'Keep holding…', he: 'להמשיך להחזיק…', ru: 'Удерживайте…', de: 'Weiter halten…', ptBR: 'Continue segurando…' }
};

function build(lang) {
  const out = {};
  for (const [key, vals] of Object.entries(T)) {
    const msg = vals[lang] ?? vals.en;
    out[key] = { message: msg };
  }
  return out;
}

const langs = { en: 'en', he: 'he', ru: 'ru', de: 'de', ptBR: 'pt_BR' };
const root = path.join(__dirname, '..', '_locales');
for (const [key, dir] of Object.entries(langs)) {
  const outDir = path.join(root, dir);
  fs.mkdirSync(outDir, { recursive: true });
  const json = JSON.stringify(build(key), null, 2) + '\n';
  fs.writeFileSync(path.join(outDir, 'messages.json'), json, 'utf8');
  console.log(`wrote ${dir}/messages.json (${Object.keys(T).length} keys)`);
}
