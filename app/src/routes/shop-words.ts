/** Every word a shop owner reads. To add a language: add its name to LANGS and its column here; the build fails if a word is missing. */
export const LANGS = { en: "English", gu: "ગુજરાતી", hi: "हिन्दी" };
export type Lang = keyof typeof LANGS;
export const LOCALE: Record<Lang, string> = { en: "en-IN", gu: "gu-IN", hi: "hi-IN" };
const en = {
  stock: "Stock", received: "Received", sold: "Sold", account: "Account",
  toPay: "To pay Nexify", noPay: "Nothing to pay", extra: "Paid in advance",
  counted: "Counted on {d}", came: "Came {d}", pcs: "pcs", left: "left",
  sell: "Sold 1", undo: "Undo", soldMsg: "{n}: 1 sold", out: "Sold out", low: "Few left", youSold: "You sold {n}",
  search: "Search", nothing: "Nothing here yet",
  given: "Received", back: "Taken back", broken: "Broken", value: "Value", slip: "Delivery slip",
  right: "Count is right", wrong: "Count is wrong", what: "What is wrong?", send: "Send", saidOk: "You said: count is right", saidBad: "You said: {n}",
  waiting: "Marked by you, Nexify will count", total: "Total sold", yours: "Your share ({n}%)", ours: "Nexify's share", paid: "You paid", sale: "Sale", pay: "Payment", entries: "All entries",
  settings: "Settings", language: "Language", changePw: "Change password", signOut: "Sign out", close: "Close",
  user: "Username", pw: "Password", signIn: "Sign in", show: "Show password", forgot: "Forgot password?", staff: "Nexify staff",
  forgotHow: "Type your username. Nexify will give you a new password.", ask: "Ask for new password", asked: "Done. Nexify will send you a new password.",
  choose: "Make your own password", chooseWhy: "Only you will know it. Use 8 or more letters or numbers.",
  oldPw: "Old password", newPw: "New password", again: "New password again", save: "Save",
  short: "Use 8 or more letters or numbers", differ: "The two passwords are not the same", oldBad: "Old password is wrong", saved: "Password saved",
  badLogin: "Username or password is wrong", noNet: "No internet. Try again.", again2: "Try again", notReady: "Your shop is not ready yet. Please call Nexify.",
};
export type Words = typeof en;
const gu: Words = {
  stock: "સ્ટોક", received: "આવેલો માલ", sold: "વેચાણ", account: "હિસાબ",
  toPay: "Nexify ને આપવાના", noPay: "કંઈ બાકી નથી", extra: "વધારે આપેલા",
  counted: "ગણતરી: {d}", came: "આવ્યું: {d}", pcs: "નંગ", left: "બાકી",
  sell: "1 વેચાયું", undo: "રદ કરો", soldMsg: "{n}: 1 વેચાયું", out: "ખલાસ", low: "થોડા બાકી", youSold: "તમે {n} વેચ્યા",
  search: "શોધો", nothing: "હજી કંઈ નથી",
  given: "આવ્યા", back: "પાછા લીધા", broken: "તૂટેલા", value: "કિંમત", slip: "ડિલિવરી સ્લિપ",
  right: "ગણતરી બરાબર છે", wrong: "ગણતરીમાં ભૂલ છે", what: "શું ભૂલ છે?", send: "મોકલો", saidOk: "તમે કહ્યું: ગણતરી બરાબર છે", saidBad: "તમે કહ્યું: {n}",
  waiting: "તમે નોંધેલું, Nexify ગણતરી કરશે", total: "કુલ વેચાણ", yours: "તમારો ભાગ ({n}%)", ours: "Nexify નો ભાગ", paid: "તમે આપ્યા", sale: "વેચાણ", pay: "ચુકવણી", entries: "બધી નોંધ",
  settings: "સેટિંગ્સ", language: "ભાષા", changePw: "પાસવર્ડ બદલો", signOut: "લૉગ આઉટ", close: "બંધ કરો",
  user: "યુઝરનેમ", pw: "પાસવર્ડ", signIn: "લૉગ ઇન", show: "પાસવર્ડ બતાવો", forgot: "પાસવર્ડ ભૂલી ગયા?", staff: "Nexify સ્ટાફ",
  forgotHow: "તમારું યુઝરનેમ લખો. Nexify તમને નવો પાસવર્ડ આપશે.", ask: "નવો પાસવર્ડ માંગો", asked: "થઈ ગયું. Nexify તમને નવો પાસવર્ડ મોકલશે.",
  choose: "તમારો પોતાનો પાસવર્ડ બનાવો", chooseWhy: "ફક્ત તમને જ ખબર હશે. 8 કે વધુ અક્ષર અથવા આંકડા લખો.",
  oldPw: "જૂનો પાસવર્ડ", newPw: "નવો પાસવર્ડ", again: "નવો પાસવર્ડ ફરીથી", save: "સેવ કરો",
  short: "8 કે વધુ અક્ષર અથવા આંકડા લખો", differ: "બંને પાસવર્ડ સરખા નથી", oldBad: "જૂનો પાસવર્ડ ખોટો છે", saved: "પાસવર્ડ સેવ થયો",
  badLogin: "યુઝરનેમ અથવા પાસવર્ડ ખોટો છે", noNet: "ઇન્ટરનેટ નથી. ફરી પ્રયત્ન કરો.", again2: "ફરી પ્રયત્ન કરો", notReady: "તમારી દુકાન હજી તૈયાર નથી. Nexify ને ફોન કરો.",
};
const hi: Words = {
  stock: "स्टॉक", received: "आया माल", sold: "बिक्री", account: "हिसाब",
  toPay: "Nexify को देना है", noPay: "कुछ बाकी नहीं", extra: "ज़्यादा दिया हुआ",
  counted: "गिनती: {d}", came: "आया: {d}", pcs: "पीस", left: "बाकी",
  sell: "1 बिका", undo: "रद्द करें", soldMsg: "{n}: 1 बिका", out: "ख़त्म", low: "थोड़े बचे", youSold: "आपने {n} बेचे",
  search: "खोजें", nothing: "अभी कुछ नहीं है",
  given: "आए", back: "वापस लिए", broken: "टूटे", value: "कीमत", slip: "डिलीवरी स्लिप",
  right: "गिनती सही है", wrong: "गिनती गलत है", what: "क्या गलत है?", send: "भेजें", saidOk: "आपने कहा: गिनती सही है", saidBad: "आपने कहा: {n}",
  waiting: "आपने दर्ज किया, Nexify गिनती करेगा", total: "कुल बिक्री", yours: "आपका हिस्सा ({n}%)", ours: "Nexify का हिस्सा", paid: "आपने दिए", sale: "बिक्री", pay: "भुगतान", entries: "सभी एंट्री",
  settings: "सेटिंग्स", language: "भाषा", changePw: "पासवर्ड बदलें", signOut: "लॉग आउट", close: "बंद करें",
  user: "यूज़रनेम", pw: "पासवर्ड", signIn: "लॉग इन", show: "पासवर्ड दिखाएँ", forgot: "पासवर्ड भूल गए?", staff: "Nexify स्टाफ",
  forgotHow: "अपना यूज़रनेम लिखें। Nexify आपको नया पासवर्ड देगा।", ask: "नया पासवर्ड माँगें", asked: "हो गया। Nexify आपको नया पासवर्ड भेजेगा।",
  choose: "अपना पासवर्ड बनाएँ", chooseWhy: "यह सिर्फ़ आपको पता होगा। 8 या ज़्यादा अक्षर या अंक लिखें।",
  oldPw: "पुराना पासवर्ड", newPw: "नया पासवर्ड", again: "नया पासवर्ड फिर से", save: "सेव करें",
  short: "8 या ज़्यादा अक्षर या अंक लिखें", differ: "दोनों पासवर्ड एक जैसे नहीं हैं", oldBad: "पुराना पासवर्ड गलत है", saved: "पासवर्ड सेव हो गया",
  badLogin: "यूज़रनेम या पासवर्ड गलत है", noNet: "इंटरनेट नहीं है। फिर कोशिश करें।", again2: "फिर कोशिश करें", notReady: "आपकी दुकान अभी तैयार नहीं है। Nexify को फ़ोन करें।",
};
export const WORDS: Record<Lang, Words> = { en, gu, hi };
