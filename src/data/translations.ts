import type { CommunityScamReport, SupportedLanguage } from '../types/cyberkavach';

export interface LanguageOption {
  code: SupportedLanguage;
  label: string;
  nativeLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];

export interface UiCopy {
  tagline: string;
  navOverview: string;
  navMessage: string;
  navUrl: string;
  navQr: string;
  navTranslate: string;
  navCommunity: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryCta: string;
  secondaryCta: string;
  analyzeBtn: string;
  scanningLabel: string;
  translateSubtitle: string;
  translateBtn: string;
  translatingLabel: string;
  toolsHeading: string;
  toolsSubheading: string;
  recentHistoryHeading: string;
  recentHistorySubtitle: string;
  exportReportBtn: string;
  languageLabel: string;
  localOnlyLabel: string;
  darkThemeLabel: string;
  privacyToggleLabel: string;
  privacyBadgeText: string;
  riskScoreLabel: string;
  explainableHeading: string;
  actionsHeading: string;
  structuralHeading: string;
  signInBtn: string;
  signOutBtn: string;
  largeTextLabel: string;
  reportScamCta: string;
  riskLabels: {
    Critical: string;
    High: string;
    Medium: string;
    Low: string;
    Safe: string;
  };
}

export const UI_TRANSLATIONS: Record<SupportedLanguage, UiCopy> = {
  en: {
    tagline: 'Detect. Defend. Stay Secure.',
    navOverview: 'Overview',
    navMessage: 'Scam Messages',
    navUrl: 'Phishing URLs',
    navQr: 'QR Code Safety',
    navTranslate: 'Language Translate',
    navCommunity: 'Community Watch',
    heroTitle: 'Verify suspicious links, messages, and QR codes before you act',
    heroSubtitle:
      'CYBERKAVACH combines explainable AI, rule-based inspection, and privacy-first PII masking to give clear, plain-language warnings in your language.',
    primaryCta: 'Inspect a Message',
    secondaryCta: 'Scan a QR Code',
    analyzeBtn: 'Analyze Risk',
    scanningLabel: 'Inspecting threat signals…',
    translateSubtitle:
      'Translate suspicious SMS, WhatsApp forwards, emails, or security notices across 13 Indian and global languages with automatic PII masking.',
    translateBtn: 'Translate',
    translatingLabel: 'Translating…',
    toolsHeading: 'Proactive Inspection Tools',
    toolsSubheading: 'Choose a channel to verify or translate before taking action',
    recentHistoryHeading: 'Recent Scan History',
    recentHistorySubtitle:
      'Only privacy-redacted summaries are kept. Never includes unmasked OTPs or card numbers.',
    exportReportBtn: 'Export Report (.txt)',
    languageLabel: 'Language',
    localOnlyLabel: 'Local-Only Mode',
    darkThemeLabel: 'Dark Theme',
    privacyToggleLabel: 'Mask personal details (OTP, phone, card, PAN, Aadhaar) before AI analysis',
    privacyBadgeText: 'Privacy-First Protection: Personal numbers are redacted automatically.',
    riskScoreLabel: 'Cyber Risk Score',
    explainableHeading: 'Why this was flagged',
    actionsHeading: 'What you should do next',
    structuralHeading: 'Technical & rule-based checks',
    signInBtn: 'Sign in with Google',
    signOutBtn: 'Sign out',
    largeTextLabel: 'Larger Text',
    reportScamCta: 'Report Suspected Scam',
    riskLabels: {
      Critical: 'Critical Risk — Do Not Proceed',
      High: 'High Risk — Likely Fraud',
      Medium: 'Medium Risk — Verify Carefully',
      Low: 'Low Risk — Minor Caution',
      Safe: 'Safe — No Threat Detected',
    },
  },
  hi: {
    tagline: 'पहचानें। बचाव करें। सुरक्षित रहें।',
    navOverview: 'मुख्य डैशबोर्ड',
    navMessage: 'संदेश जांच',
    navUrl: 'फ़िशिंग लिंक जांच',
    navQr: 'QR कोड सुरक्षा',
    navTranslate: 'भाषा अनुवाद',
    navCommunity: 'सामुदायिक अलर्ट',
    heroTitle: 'क्लिक या भुगतान करने से पहले संदिग्ध लिंक, संदेश और QR कोड जांचें',
    heroSubtitle:
      'CYBERKAVACH सरल भाषा में स्पष्ट सुरक्षा चेतावनी देता है और विश्लेषण से पहले आपकी निजी जानकारी (OTP, फ़ोन, कार्ड नंबर) को स्वतः छिपाता है।',
    primaryCta: 'संदेश जांचें',
    secondaryCta: 'QR कोड जांचें',
    analyzeBtn: 'जोखिम जांचें',
    scanningLabel: 'सुरक्षा जांच चल रही है…',
    translateSubtitle:
      'निजी जानकारी (OTP, फ़ोन, कार्ड) को स्वतः छिपाते हुए संदिग्ध SMS, WhatsApp संदेश या सुरक्षा चेतावनियों का 13 भाषाओं में अनुवाद करें।',
    translateBtn: 'अनुवाद करें',
    translatingLabel: 'अनुवाद हो रहा है…',
    toolsHeading: 'सक्रिय सुरक्षा उपकरण',
    toolsSubheading: 'कार्रवाई करने से पहले जांच या अनुवाद के लिए माध्यम चुनें',
    recentHistoryHeading: 'हालिया स्कैन इतिहास',
    recentHistorySubtitle:
      'केवल गोपनीयता-सुरक्षित सारांश रखे जाते हैं। बिना छिपाए OTP या कार्ड नंबर कभी सहेजे नहीं जाते।',
    exportReportBtn: 'रिपोर्ट डाउनलोड (.txt)',
    languageLabel: 'भाषा',
    localOnlyLabel: 'लोकल-ओनली मोड',
    darkThemeLabel: 'डार्क थीम',
    privacyToggleLabel: 'AI जांच से पहले निजी जानकारी (OTP, फ़ोन, कार्ड, आधार) स्वतः छिपाएं',
    privacyBadgeText: 'गोपनीयता सुरक्षा: निजी नंबर स्वतः छिपाए जाते हैं।',
    riskScoreLabel: 'साइबर जोखिम स्कोर',
    explainableHeading: 'यह चेतावनी क्यों दिखाई गई',
    actionsHeading: 'आपको आगे क्या करना चाहिए',
    structuralHeading: 'तकनीकी और नियम-आधारित जांच',
    signInBtn: 'Google से साइन इन करें',
    signOutBtn: 'साइन आउट',
    largeTextLabel: 'बड़ा टेक्स्ट',
    reportScamCta: 'संदिग्ध धोखाधड़ी रिपोर्ट करें',
    riskLabels: {
      Critical: 'अत्यधिक जोखिम — आगे न बढ़ें',
      High: 'उच्च जोखिम — धोखाधड़ी की संभावना',
      Medium: 'मध्यम जोखिम — सावधानी से जांचें',
      Low: 'कम जोखिम — सामान्य सतर्कता',
      Safe: 'सुरक्षित — कोई खतरा नहीं मिला',
    },
  },
  ta: {
    tagline: 'கண்டறி. பாதுகா. பாதுகாப்பாக இரு.',
    navOverview: 'முகப்பு',
    navMessage: 'செய்தி ஆய்வு',
    navUrl: 'இணைப்பு சோதனை',
    navQr: 'QR குறியீடு பாதுகாப்பு',
    navTranslate: 'மொழிபெயர்ப்பு',
    navCommunity: 'சமூக எச்சரிக்கைகள்',
    heroTitle: 'சந்தேகமான இணைப்புகள், செய்திகள் மற்றும் QR குறியீடுகளை முன்பே சரிபார்க்கவும்',
    heroSubtitle:
      'CYBERKAVACH உங்கள் தனிப்பட்ட தகவல்களை மறைத்து, எளிய தமிழில் தெளிவான பாதுகாப்பு எச்சரிக்கைகளை வழங்குகிறது.',
    primaryCta: 'செய்தியை ஆய்வு செய்',
    secondaryCta: 'QR குறியீட்டைச் சரிபார்',
    analyzeBtn: 'ஆபத்தை ஆய்வு செய்',
    scanningLabel: 'பாதுகாப்பு சோதனை நடைபெறுகிறது…',
    translateSubtitle:
      'தனிப்பட்ட தகவல்களைத் தானாக மறைத்து, சந்தேகமான SMS மற்றும் பாதுகாப்பு எச்சரிக்கைகளை 13 மொழிகளில் மொழிபெயர்க்கவும்.',
    translateBtn: 'மொழிபெயர்',
    translatingLabel: 'மொழிபெயர்க்கிறது…',
    toolsHeading: 'பாதுகாப்பு ஆய்வு கருவிகள்',
    toolsSubheading: 'செயல்படும் முன் சரிபார்க்க அல்லது மொழிபெயர்க்க ஒரு பிரிவைத் தேர்ந்தெடுக்கவும்',
    recentHistoryHeading: 'சமீபத்திய ஆய்வு வரலாறு',
    recentHistorySubtitle:
      'தனியுரிமை மறைக்கப்பட்ட சுருக்கங்கள் மட்டுமே சேமிக்கப்படும்.',
    exportReportBtn: 'அறிக்கை பதிவிறக்கம் (.txt)',
    languageLabel: 'மொழி',
    localOnlyLabel: 'உள்ளூர் மட்டும் பயன்முறை',
    darkThemeLabel: 'இருண்ட தீம்',
    privacyToggleLabel: 'தனிப்பட்ட தகவல்களை (OTP, தொலைபேசி, கார்டு எண்) தானாக மறைக்கவும்',
    privacyBadgeText: 'தனியுரிமை பாதுகாப்பு: தனிப்பட்ட எண்கள் தானாக மறைக்கப்படும்.',
    riskScoreLabel: 'சைபர் ஆபத்து மதிப்பெண்',
    explainableHeading: 'இது ஏன் சந்தேகமாகக் குறிக்கப்பட்டது',
    actionsHeading: 'அடுத்து நீங்கள் செய்ய வேண்டியவை',
    structuralHeading: 'தொழில்நுட்ப மற்றும் விதி சோதனைகள்',
    signInBtn: 'Google மூலம் உள்நுழை',
    signOutBtn: 'வெளியேறு',
    largeTextLabel: 'பெரிய எழுத்து',
    reportScamCta: 'மோசடியை புகாரளிக்கவும்',
    riskLabels: {
      Critical: 'மிக அதிக ஆபத்து — தொடர வேண்டாம்',
      High: 'அதிக ஆபத்து — மோசடி வாய்ப்பு',
      Medium: 'நடுத்தர ஆபத்து — கவனமாக சரிபார்க்கவும்',
      Low: 'குறைந்த ஆபத்து — சிறிய எச்சரிக்கை',
      Safe: 'பாதுகாப்பானது — அச்சுறுத்தல் இல்லை',
    },
  },
  te: {
    tagline: 'గుర్తించండి. రక్షించండి. సురక్షితంగా ఉండండి.',
    navOverview: 'అవలోకనం',
    navMessage: 'సందేశ పరిశీలన',
    navUrl: 'లింక్ స్కానర్',
    navQr: 'QR కోడ్ భద్రత',
    navTranslate: 'భాషా అనువాదం',
    navCommunity: 'కమ్యూనిటీ హెచ్చరికలు',
    heroTitle: 'క్లిక్ చేసే ముందే అనుమానాస్పద లింక్‌లు, సందేశాలు మరియు QR కోడ్‌లను తనిఖీ చేయండి',
    heroSubtitle:
      'CYBERKAVACH మీ వ్యక్తిగత వివరాలను దాచి, స్పష్టమైన తెలుగులో సులభంగా అర్థమయ్యే భద్రతా హెచ్చరికలను అందిస్తుంది.',
    primaryCta: 'సందేశాన్ని తనిఖీ చేయండి',
    secondaryCta: 'QR కోడ్ స్కాన్ చేయండి',
    analyzeBtn: 'ప్రమాదాన్ని విశ్లేషించండి',
    scanningLabel: 'భద్రతా సంకేతాలను తనిఖీ చేస్తోంది…',
    translateSubtitle:
      'వ్యక్తిగత వివరాలను దాచి, అనుమానాస్పద SMS మరియు భద్రతా హెచ్చరికలను 13 భాషల్లోకి అనువదించండి.',
    translateBtn: 'అనువదించండి',
    translatingLabel: 'అనువదిస్తోంది…',
    toolsHeading: 'భద్రతా తనిఖీ సాధనాలు',
    toolsSubheading: 'చర్య తీసుకునే ముందు తనిఖీ లేదా అనువాదం కోసం ఎంచుకోండి',
    recentHistoryHeading: 'ఇటీవలి స్కాన్ చరిత్ర',
    recentHistorySubtitle:
      'గోప్యతా రక్షిత సారాంశాలు మాత్రమే నిల్వ చేయబడతాయి.',
    exportReportBtn: 'నివేదిక డౌన్‌లోడ్ (.txt)',
    languageLabel: 'భాష',
    localOnlyLabel: 'లోకల్-ఓన్లీ మోడ్',
    darkThemeLabel: 'డార్క్ థీమ్',
    privacyToggleLabel: 'విశ్లేషణకు ముందు వ్యక్తిగత వివరాలు (OTP, ఫోన్, కార్డు) దాచండి',
    privacyBadgeText: 'గోప్యతా రక్షణ: వ్యక్తిగత నంబర్లు ఆటోమేటిక్‌గా దాచబడతాయి.',
    riskScoreLabel: 'సైబర్ రిస్క్ స్కోర్',
    explainableHeading: 'దీనిని ఎందుకు గుర్తించారు',
    actionsHeading: 'మీరు తదుపరి ఏమి చేయాలి',
    structuralHeading: 'సాంకేతిక మరియు నియమ తనిఖీలు',
    signInBtn: 'Google తో సైన్ ఇన్ చేయండి',
    signOutBtn: 'సైన్ అవుట్',
    largeTextLabel: 'పెద్ద అక్షరాలు',
    reportScamCta: 'అనుమానాస్పద మోసాన్ని నివేదించండి',
    riskLabels: {
      Critical: 'తీవ్రమైన ప్రమాదం — ముందుకు వెళ్లవద్దు',
      High: 'అధిక ప్రమాదం — మోసం అయ్యే అవకాశం',
      Medium: 'మధ్యస్థ ప్రమాదం — జాగ్రత్తగా తనిఖీ చేయండి',
      Low: 'తక్కువ ప్రమాదం — కొద్దిపాటి జాగ్రత్త',
      Safe: 'సురక్షితం — ప్రమాదం కనుగొనబడలేదు',
    },
  },
  bn: {
    tagline: 'শনাক্ত করুন। প্রতিরোধ করুন। নিরাপদ থাকুন।',
    navOverview: 'সংক্ষিপ্তসার',
    navMessage: 'বার্তা যাচাই',
    navUrl: 'ফিশিং লিংক যাচাই',
    navQr: 'QR কোড সুরক্ষা',
    navTranslate: 'ভাষা অনুবাদ',
    navCommunity: 'কমিউনিটি সতর্কতা',
    heroTitle: 'ক্লিক বা পেমেন্ট করার আগে সন্দেহজনক লিংক, বার্তা এবং QR কোড যাচাই করুন',
    heroSubtitle:
      'CYBERKAVACH ব্যক্তিগত তথ্য গোপন রেখে সহজ বাংলায় স্পষ্ট নিরাপত্তা সতর্কবার্তা প্রদান করে।',
    primaryCta: 'বার্তা যাচাই করুন',
    secondaryCta: 'QR কোড পরীক্ষা করুন',
    analyzeBtn: 'ঝুঁকি বিশ্লেষণ করুন',
    scanningLabel: 'নিরাপত্তা পরীক্ষা চলছে…',
    translateSubtitle:
      'ব্যক্তিগত তথ্য স্বয়ংক্রিয়ভাবে গোপন রেখে সন্দেহজনক বার্তা ও নিরাপত্তা সতর্কতা ১৩টি ভাষায় অনুবাদ করুন।',
    translateBtn: 'অনুবাদ করুন',
    translatingLabel: 'অনুবাদ হচ্ছে…',
    toolsHeading: 'নিরাপত্তা যাচাই সরঞ্জাম',
    toolsSubheading: 'পদক্ষেপ নেওয়ার আগে যাচাই বা অনুবাদ করতে একটি মাধ্যম বেছে নিন',
    recentHistoryHeading: 'সাম্প্রতিক স্ক্যান ইতিহাস',
    recentHistorySubtitle:
      'শুধুমাত্র গোপনীয়তা-সুরক্ষিত সারসংক্ষেপ সংরক্ষণ করা হয়।',
    exportReportBtn: 'রিপোর্ট ডাউনলোড (.txt)',
    languageLabel: 'ভাষা',
    localOnlyLabel: 'লোকাল-অনলি মোড',
    darkThemeLabel: 'ডার্ক থিম',
    privacyToggleLabel: 'বিশ্লেষণের আগে ব্যক্তিগত তথ্য (OTP, ফোন, কার্ড) স্বয়ংক্রিয়ভাবে গোপন করুন',
    privacyBadgeText: 'গোপনীয়তা সুরক্ষা: ব্যক্তিগত নম্বর স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়।',
    riskScoreLabel: 'সাইবার ঝুঁকি স্কোর',
    explainableHeading: 'কেন এটি সন্দেহজনক হিসেবে চিহ্নিত হয়েছে',
    actionsHeading: 'আপনার পরবর্তী করণীয়',
    structuralHeading: 'প্রযুক্তিগত ও নিয়মভিত্তিক যাচাই',
    signInBtn: 'Google দিয়ে সাইন ইন করুন',
    signOutBtn: 'সাইন আউট',
    largeTextLabel: 'বড় লেখা',
    reportScamCta: 'সন্দেহজনক প্রতারণা রিপোর্ট করুন',
    riskLabels: {
      Critical: 'অত্যন্ত ঝুঁকিপূর্ণ — এগোবেন না',
      High: 'উচ্চ ঝুঁকি — প্রতারণার সম্ভাবনা',
      Medium: 'মাঝারি ঝুঁকি — সাবধানে যাচাই করুন',
      Low: 'কম ঝুঁকি — সাধারণ সতর্কতা',
      Safe: 'নিরাপদ — কোনো হুমকি পাওয়া যায়নি',
    },
  },
  mr: {
    tagline: 'ओळखा. संरक्षण करा. सुरक्षित राहा.',
    navOverview: 'मुख्य पान',
    navMessage: 'संदेश तपासणी',
    navUrl: 'फिशिंग लिंक तपासणी',
    navQr: 'QR कोड सुरक्षा',
    navTranslate: 'भाषा भाषांतर',
    navCommunity: 'सामुदायिक इशारे',
    heroTitle: 'क्लिक किंवा पेमेंट करण्यापूर्वी संशयास्पद लिंक, संदेश आणि QR कोड तपासा',
    heroSubtitle:
      'CYBERKAVACH वैयक्तिक माहिती लपवून सोप्या मराठीत स्पष्ट सुरक्षा सूचना देते.',
    primaryCta: 'संदेश तपासा',
    secondaryCta: 'QR कोड तपासा',
    analyzeBtn: 'धोका तपासा',
    scanningLabel: 'सुरक्षा तपासणी सुरू आहे…',
    translateSubtitle:
      'वैयक्तिक माहिती आपोआप लपवून संशयास्पद SMS किंवा सुरक्षा सूचनांचे १३ भाषांमध्ये भाषांतर करा.',
    translateBtn: 'भाषांतर करा',
    translatingLabel: 'भाषांतर सुरू आहे…',
    toolsHeading: 'सक्रिय सुरक्षा साधने',
    toolsSubheading: 'पुढे जाण्यापूर्वी तपासणी किंवा भाषांतरासाठी माध्यम निवडा',
    recentHistoryHeading: 'अलीकडील तपासणी इतिहास',
    recentHistorySubtitle:
      'केवळ गोपनीयता-सुरक्षित सारांश जतन केले जातात.',
    exportReportBtn: 'अहवाल डाउनलोड (.txt)',
    languageLabel: 'भाषा',
    localOnlyLabel: 'लोकल-ओन्ली मोड',
    darkThemeLabel: 'डार्क थीम',
    privacyToggleLabel: 'तपासणीपूर्वी वैयक्तिक माहिती (OTP, फोन, कार्ड, आधार) लपवा',
    privacyBadgeText: 'गोपनीयता संरक्षण: वैयक्तिक क्रमांक आपोआप लपवले जातात.',
    riskScoreLabel: 'सायबर धोका गुण',
    explainableHeading: 'हा इशारा का दिला गेला',
    actionsHeading: 'पुढे काय करावे',
    structuralHeading: 'तांत्रिक आणि नियम-आधारित तपासणी',
    signInBtn: 'Google ने साइन इन करा',
    signOutBtn: 'साइन आउट',
    largeTextLabel: 'मोठा मजकूर',
    reportScamCta: 'संशयास्पद फसवणूक नोंदवा',
    riskLabels: {
      Critical: 'अत्यंत धोकादायक — पुढे जाऊ नका',
      High: 'उच्च धोका — फसवणुकीची शक्यता',
      Medium: 'मध्यम धोका — काळजीपूर्वक तपासा',
      Low: 'कमी धोका — सामान्य सावधगिरी',
      Safe: 'सुरक्षित — कोणताही धोका आढळला नाही',
    },
  },
};

export const SAMPLE_MESSAGES = [
  {
    id: 'kyc-freeze',
    label: 'Fake Bank KYC Freeze SMS',
    channel: 'SMS',
    content:
      'URGENT: Dear SBI Customer, your YONO banking account will be blocked today within 24 hours because your PAN KYC is expired. Update immediately at http://sbi-kyc-verify-update.xyz/login or call +91 9820112233 with your OTP 482910.',
  },
  {
    id: 'electricity-disconnect',
    label: 'Electricity Bill Disconnection Scam',
    channel: 'WhatsApp',
    content:
      'Final Notice: Your electricity power will be disconnected tonight at 9:30 PM because previous month bill was not updated. Immediately install QuickSupport app and contact Electricity Officer at +91 9123456780.',
  },
  {
    id: 'job-lure',
    label: 'Part-Time Task Job Lure',
    channel: 'WhatsApp',
    content:
      'Congratulations! You are selected for work from home part-time job. Earn daily Rs. 5000 to Rs. 8000 just by liking videos. Claim joining bonus now: https://bit.ly/daily-bonus-claim99',
  },
  {
    id: 'quick-demo-otp',
    label: 'OTP & HTTP Link Demo',
    channel: 'SMS',
    content: 'Urgent! Verify your account and share your OTP at http://example.invalid',
  },
  {
    id: 'legit-alert',
    label: 'Legitimate Bank Transaction Alert',
    channel: 'SMS',
    content:
      'Your A/c XX4821 is debited by INR 420.00 on 11-Dec-26 at Sharma Grocery via UPI. If not done by you, report immediately via official portal https://www.sbi.co.in or call 1800-11-2211.',
  },
];

export const SAMPLE_URLS = [
  {
    id: 'phish-sbi',
    label: 'Fake SBI KYC Portal',
    url: 'http://sbi-kyc-verify-update.xyz/netbanking/login?session=892',
  },
  {
    id: 'phish-ip',
    label: 'Direct IP Banking Login',
    url: 'http://185.220.101.4/hdfc-secure-unlock/verify',
  },
  {
    id: 'phish-shortener',
    label: 'Shortened Prize Claim Link',
    url: 'https://bit.ly/claim-cashback-reward-2026',
  },
  {
    id: 'safe-gov',
    label: 'Official Income Tax Portal',
    url: 'https://www.incometax.gov.in/iec/foportal/',
  },
];

export const SAMPLE_QR_PAYLOADS = [
  {
    id: 'qr-upi-refund-scam',
    label: 'Fraudulent "UPI Refund" QR',
    caption: 'Scammer asks you to scan this to "receive" ₹4,999 cashback',
    payload:
      'upi://pay?pa=cashback.refund99@okaxis&pn=Official%20Cashback%20Refund&am=4999&cu=INR&tn=Scan%20to%20receive%20refund',
  },
  {
    id: 'qr-phish-kyc',
    label: 'Malicious KYC Link QR',
    caption: 'Sticker pasted over a public notice board claiming KYC renewal',
    payload: 'http://paytm-kyc-renewal-help.top/verify-wallet',
  },
  {
    id: 'qr-safe-merchant',
    label: 'Verified Merchant Counter QR',
    caption: 'Standard registered cafe payment QR with Merchant Code',
    payload: 'upi://pay?pa=sharmacoffee@icici&pn=Sharma%20Coffee%20House&cu=INR&mc=5814&mode=02',
  },
];

export const SEEDED_COMMUNITY_REPORTS: CommunityScamReport[] = [
  {
    id: 'seed-report-01',
    title: 'Fake SBI YONO PAN KYC Suspension Link',
    category: 'Phishing URL',
    indicator: 'http://sbi-kyc-verify-update.xyz/login',
    description:
      'SMS claims banking access will be suspended in 24 hours unless PAN and OTP are submitted on a lookalike .xyz portal.',
    riskLevel: 'Critical',
    status: 'verified_threat',
    visibility: 'public',
    reporterId: 'cyberkavach-intel',
    reporterAlias: 'CYBERKAVACH Threat Desk',
    confirmCount: 42,
    createdAt: '2026-12-10T14:20:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-report-02',
    title: 'OLX / Marketplace "Scan QR to Receive Payment" UPI Trap',
    category: 'QR / UPI Fraud',
    indicator: 'upi://pay?pa=army.buyer.refund@okicici&am=15000',
    description:
      'Fraudulent buyer sends a QR code claiming scanning it will credit ₹15,000 into the seller’s account, but the QR actually initiates a debit.',
    riskLevel: 'Critical',
    status: 'verified_threat',
    visibility: 'public',
    reporterId: 'cyberkavach-intel',
    reporterAlias: 'CYBERKAVACH Threat Desk',
    confirmCount: 68,
    createdAt: '2026-12-09T09:15:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-report-03',
    title: 'Electricity Disconnection Nighttime SMS + QuickSupport App',
    category: 'Scam SMS / Email',
    indicator: 'SMS threatening power cut at 9:30 PM requesting remote screen share',
    description:
      'Targets elderly residents with urgent disconnection threats, instructing them to install remote screen-sharing software to pay ₹10 verification fee.',
    riskLevel: 'High',
    status: 'verified_threat',
    visibility: 'public',
    reporterId: 'cyberkavach-intel',
    reporterAlias: 'CYBERKAVACH Threat Desk',
    confirmCount: 31,
    createdAt: '2026-12-08T17:45:00.000Z',
    isSeeded: true,
  },
  {
    id: 'seed-report-04',
    title: 'Fake Courier Customs Seizure & "Digital Arrest" Call',
    category: 'Impersonation Call',
    indicator: 'Automated call claiming illegal parcel intercepted at airport customs',
    description:
      'Callers impersonate law enforcement over video call and demand immediate fund transfers to a "safe verification account".',
    riskLevel: 'Critical',
    status: 'verified_threat',
    visibility: 'public',
    reporterId: 'cyberkavach-intel',
    reporterAlias: 'CYBERKAVACH Threat Desk',
    confirmCount: 54,
    createdAt: '2026-12-07T11:10:00.000Z',
    isSeeded: true,
  },
];
