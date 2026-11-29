import { LanguageCode, ReadingAssessment, Student } from '../types';
import { getAuthHeaders, getAuthToken } from './apiAuth';

export function generateParentUpdateText(
  student: Student,
  latestAssessment: ReadingAssessment | undefined,
  language: LanguageCode
): string {
  const firstName = student.name.split(' ')[0];
  const guardian = student.guardianName || 'Parent';
  const acc = latestAssessment?.accuracy;
  const cwpm = latestAssessment?.cwpm;
  const title = latestAssessment?.passageTitle || '';
  const words = latestAssessment?.difficultWords.slice(0, 3) || [];
  const wordsCsv = words.join(', ');

  if (!latestAssessment) {
    switch (language) {
      case 'en-IN':
        return `Hello ${guardian}! ${firstName} is enrolled in Grade ${student.grade} on Read Saathi. We will soon conduct a short voice reading activity to support their reading fluency. Thank you!`;
      case 'bn-IN':
        return `নমস্কার ${guardian}! ${firstName} এখন Read Saathi-তে ক্লাস ${student.grade}-এ পড়ছে। শীঘ্রই আমরা তার পড়ার গতি ও দক্ষতা বাড়ানোর জন্য একটি ছোট গল্প পড়ার অনুশীলন করবো। ধন্যবাদ!`;
      case 'ta-IN':
        return `வணக்கம் ${guardian}! ${firstName} ${student.grade}-ஆம் வகுப்பில் படித்து வருகிறார். விரைவில் அவரது வாசிப்புத் திறனை மேம்படுத்த ஒரு சிறிய கதை வாசிப்புப் பயிற்சி நடத்துவோம். நன்றி!`;
      case 'te-IN':
        return `నమస్కారం ${guardian}! ${firstName} ${student.grade}వ తరగతిలో చదువుతున్నారు. త్వరలో వారి పఠన వేగం మరియు స్పష్టతను మెరుగుపరచడానికి ఒక చిన్న కథా పఠన కార్యక్రమం నిర్వహిస్తాము. ధన్యవాదాలు!`;
      case 'mr-IN':
        return `नमस्कार ${guardian}! ${firstName} इयत्ता ${student.grade} मध्ये शिकत आहे. लवकरच आम्ही त्याच्या/तिच्या वाचनाचा वेग आणि अचूकता सुधारण्यासाठी एक छोटा वाचन उपक्रम घेणार आहोत. धन्यवाद!`;
      case 'gu-IN':
        return `નમસ્તે ${guardian}! ${firstName} ધોરણ ${student.grade} માં અભ્યાસ કરે છે. ટૂંક સમયમાં અમે તેની વાંચન ઝડપ અને સ્પષ્ટતા સુધારવા માટે એક નાની વાર્તા વાંચન પ્રવૃત્તિ કરીશું. આભાર!`;
      case 'kn-IN':
        return `ನಮಸ್ಕಾರ ${guardian}! ${firstName} ${student.grade}ನೇ ತರಗತಿಯಲ್ಲಿ ಓದುತ್ತಿದ್ದಾರೆ. ಶೀಘ್ರದಲ್ಲೇ ಅವರ ಓದುವ ವೇಗ ಮತ್ತು ಸ್ಪಷ್ಟತೆಯನ್ನು ಸುಧಾರಿಸಲು ಒಂದು ಸಣ್ಣ ಕಥೆ ಓದುವ ಚಟುವಟಿಕೆ ನಡೆಸುತ್ತೇವೆ. ಧನ್ಯವಾದಗಳು!`;
      case 'ml-IN':
        return `നമസ്കാരം ${guardian}! ${firstName} ${student.grade}-ാം ക്ലാസ്സിൽ പഠിക്കുന്നു. വായനാ വേഗതയും വ്യക്തതയും മെച്ചപ്പെടുത്തുന്നതിനായി ഉടൻ തന്നെ ഒരു ചെറിയ കഥാ വായനാ പ്രവർത്തനം നടത്തുന്നതാണ്. നന്ദി!`;
      case 'pa-IN':
        return `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${guardian}! ${firstName} ਜਮਾਤ ${student.grade} ਵਿੱਚ ਪੜ੍ਹ ਰਿਹਾ/ਰਹੀ ਹੈ। ਜਲਦੀ ਹੀ ਅਸੀਂ ਉਸ ਦੀ ਪੜ੍ਹਨ ਦੀ ਰਫ਼ਤਾਰ ਅਤੇ ਸਪਸ਼ਟਤਾ ਸੁਧਾਰਨ ਲਈ ਇੱਕ ਛੋਟੀ ਕਹਾਣੀ ਪੜ੍ਹਨ ਦੀ ਗਤੀਵਿਧੀ ਕਰਾਂਗੇ। ਧੰਨਵਾਦ!`;
      case 'ur-IN':
        return `آداب ${guardian}! ${firstName} جماعت ${student.grade} میں پڑھ رہے ہیں۔ جلد ہی ہم ان کی پڑھنے کی روانی اور تلفظ کو بہتر بنانے کے لیے ایک مختصر کہانی پڑھنے کی سرگرمی کریں گے۔ شکریہ!`;
      case 'or-IN':
        return `ନମସ୍କାର ${guardian}! ${firstName} ଶ୍ରେଣୀ ${student.grade} ରେ ପଢ଼ୁଛନ୍ତି। ଶୀଘ୍ର ଆମେ ତାଙ୍କର ପଠନ ଗତି ଏବଂ ସ୍ପଷ୍ଟତା ଉନ୍ନତ କରିବା ପାଇଁ ଏକ ଛୋଟ ଗପ ପଢ଼ିବା ଅଭ୍ୟାସ କରିବୁ। ଧନ୍ୟବାଦ!`;
      case 'as-IN':
        return `নমস্কাৰ ${guardian}! ${firstName} শ্ৰেণী ${student.grade} ত পঢ়ি আছে। শীঘ্ৰেই আমি তেওঁৰ পঢ়াৰ গতি আৰু স্পষ্টতা উন্নত কৰিবলৈ এটা সৰু গল্প পঢ়া অনুশীলন কৰিম। ধন্যবাদ!`;
      default:
        return `नमस्ते ${guardian} जी! ${firstName} कक्षा ${student.grade} में पढ़ाई कर रहे हैं। जल्द ही हम उनकी पढ़ने की गति और समझ को बेहतर बनाने के लिए एक छोटा कहानी-पठन अभ्यास करेंगे। धन्यवाद!`;
    }
  }

  const strong = (acc ?? 0) >= 80;

  switch (language) {
    case 'en-IN':
      return strong
        ? `Hello ${guardian}! ${firstName} read "${title}" confidently today (${acc}% accuracy, ${cwpm} words/min). Please encourage ${firstName} to read aloud for 10 minutes daily at home. Thank you!`
        : `Hello ${guardian}! ${firstName} made a good effort reading "${title}" today (${acc}% accuracy). ${
            words.length > 0 ? `Practising words like ${wordsCsv} at home will help.` : 'Daily short reading practice at home will help.'
          } Please spend 5–10 minutes reading together every day. Thank you!`;
    case 'bn-IN':
      return strong
        ? `নমস্কার ${guardian}! আজ ${firstName} "${title}" গল্পটি খুব সুন্দর ও আত্মবিশ্বাসের সাথে পড়েছে (${acc}% সঠিকতা, ${cwpm} শব্দ/মিনিট)। বাড়িতে প্রতিদিন ১০ মিনিট গল্প পড়ার জন্য উৎসাহ দেবেন। ধন্যবাদ!`
        : `নমস্কার ${guardian}! আজ ${firstName} "${title}" পড়ার ভালো চেষ্টা করেছে (${acc}% সঠিকতা)। ${
            words.length > 0 ? `"${wordsCsv}" শব্দগুলো বাড়িতে একটু অনুশীলন করলে আরও ভালো হবে।` : 'বাড়িতে প্রতিদিন কয়েক মিনিট পড়ার অভ্যাস করান।'
          } ধন্যবাদ!`;
    case 'ta-IN':
      return strong
        ? `வணக்கம் ${guardian}! இன்று ${firstName} "${title}" கதையை மிகவும் தெளிவாகவும் தன்னம்பிக்கையுடனும் வாசித்தார் (${acc}% துல்லியம், ${cwpm} சொற்கள்/நிமிடம்). வீட்டிலும் தினமும் 10 நிமிடம் வாசிக்க ஊக்குவிக்கவும். நன்றி!`
        : `வணக்கம் ${guardian}! இன்று ${firstName} "${title}" கதையை வாசிக்க நல்ல முயற்சி செய்தார் (${acc}% துல்லியம்). ${
            words.length > 0 ? `"${wordsCsv}" போன்ற சொற்களை வீட்டில் பயிற்சி செய்ய உதவுங்கள்.` : 'தினமும் சிறிது நேரம் சேர்ந்து வாசிக்கவும்.'
          } நன்றி!`;
    case 'te-IN':
      return strong
        ? `నమస్కారం ${guardian}! ఈరోజు ${firstName} "${title}" కథను చాలా స్పష్టంగా మరియు ఆత్మవిశ్వాసంతో చదివారు (${acc}% ఖచ్చితత్వం, ${cwpm} పదాలు/నిమిషం). ఇంట్లో ప్రతిరోజూ 10 నిమిషాలు చదివేలా ప్రోత్సహించండి. ధన్యవాదాలు!`
        : `నమస్కారం ${guardian}! ఈరోజు ${firstName} "${title}" కథను చదవడానికి మంచి ప్రయత్నం చేశారు (${acc}% ఖచ్చితత్వం). ${
            words.length > 0 ? `"${wordsCsv}" వంటి పదాలను ఇంట్లో సాధన చేయిస్తే మరింత మెరుగుపడతారు.` : 'ఇంట్లో ప్రతిరోజూ కొద్దిసేపు చదివించండి.'
          } ధన్యవాదాలు!`;
    case 'mr-IN':
      return strong
        ? `नमस्कार ${guardian}! आज ${firstName} ने "${title}" गोष्ट खूप आत्मविश्वासाने आणि अचूक वाचली (${acc}% अचूकता, ${cwpm} शब्द/मिनिट). घरी दररोज १० मिनिटे वाचनाचा सराव करून घ्यावा. धन्यवाद!`
        : `नमस्कार ${guardian}! आज ${firstName} ने "${title}" गोष्ट वाचण्याचा चांगला प्रयत्न केला (${acc}% अचूकता). ${
            words.length > 0 ? `"${wordsCsv}" या शब्दांचा घरी थोडा सराव करून घ्या.` : 'घरी दररोज काही मिनिटे सोबत वाचन करा.'
          } धन्यवाद!`;
    case 'gu-IN':
      return strong
        ? `નમસ્તે ${guardian}! આજે ${firstName} એ "${title}" વાર્તા ખૂબ આત્મવિશ્વાસ અને સ્પષ્ટતાથી વાંચી (${acc}% ચોકસાઈ, ${cwpm} શબ્દો/મિનિટ). ઘરે દરરોજ ૧૦ મિનિટ વાંચવા માટે પ્રોત્સાહિત કરો. આભાર!`
        : `નમસ્તે ${guardian}! આજે ${firstName} એ "${title}" વાંચવાનો સારો પ્રયાસ કર્યો (${acc}% ચોકસાઈ). ${
            words.length > 0 ? `"${wordsCsv}" જેવા શબ્દોનો ઘરે થોડો મહાવરો કરાવો.` : 'ઘરે દરરોજ થોડી મિનિટ સાથે વાંચન કરાવો.'
          } આભાર!`;
    case 'kn-IN':
      return strong
        ? `ನಮಸ್ಕಾರ ${guardian}! ಇಂದು ${firstName} "${title}" ಕಥೆಯನ್ನು ಬಹಳ ಸ್ಪಷ್ಟವಾಗಿ ಮತ್ತು ಆತ್ಮವಿಶ್ವಾಸದಿಂದ ಓದಿದ್ದಾರೆ (${acc}% ನಿಖರತೆ, ${cwpm} ಪದಗಳು/ನಿಮಿಷ). ಮನೆಯಲ್ಲಿ ಪ್ರತಿದಿನ ೧೦ ನಿಮಿಷ ಓದಲು ಪ್ರೋತ್ಸಾಹಿಸಿ. ಧನ್ಯವಾದಗಳು!`
        : `ನಮಸ್ಕಾರ ${guardian}! ಇಂದು ${firstName} "${title}" ಓದಲು ಉತ್ತಮ ಪ್ರಯತ್ನ ಮಾಡಿದ್ದಾರೆ (${acc}% ನಿಖರತೆ). ${
            words.length > 0 ? `"${wordsCsv}" ಪದಗಳನ್ನು ಮನೆಯಲ್ಲಿ ಅಭ್ಯಾಸ ಮಾಡಿಸಿ.` : 'ಮನೆಯಲ್ಲಿ ಪ್ರತಿದಿನ ಸ್ವಲ್ಪ ಸಮಯ ಜೊತೆಗೆ ಓದಿ.'
          } ಧನ್ಯವಾದಗಳು!`;
    case 'ml-IN':
      return strong
        ? `നമസ്കാരം ${guardian}! ഇന്ന് ${firstName} "${title}" എന്ന കഥ വളരെ വ്യക്തതയോടെയും ആത്മവിശ്വാസത്തോടെയും വായിച്ചു (${acc}% കൃത്യത, ${cwpm} വാക്കുകൾ/മിനിറ്റ്). വീട്ടിലും ദിവസവും 10 മിനിറ്റ് വായിക്കാൻ പ്രോത്സാഹിപ്പിക്കുക. നന്ദി!`
        : `നമസ്കാരം ${guardian}! ഇന്ന് ${firstName} "${title}" വായിക്കാൻ നല്ല ശ്രമം നടത്തി (${acc}% കൃത്യത). ${
            words.length > 0 ? `"${wordsCsv}" എന്നീ വാക്കുകൾ വീട്ടിൽ പരിശീലിപ്പിക്കാൻ സഹായിക്കുക.` : 'വീട്ടിൽ ദിവസവും കുറച്ചു സമയം ഒരുമിച്ച് വായിക്കുക.'
          } നന്ദി!`;
    case 'pa-IN':
      return strong
        ? `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${guardian}! ਅੱਜ ${firstName} ਨੇ "${title}" ਕਹਾਣੀ ਬਹੁਤ ਸਾਫ਼ ਅਤੇ ਆਤਮਵਿਸ਼ਵਾਸ ਨਾਲ ਪੜ੍ਹੀ (${acc}% ਸ਼ੁੱਧਤਾ, ${cwpm} ਸ਼ਬਦ/ਮਿੰਟ)। ਘਰ ਵਿੱਚ ਰੋਜ਼ 10 ਮਿੰਟ ਪੜ੍ਹਨ ਲਈ ਉਤਸ਼ਾਹਿਤ ਕਰੋ। ਧੰਨਵਾਦ!`
        : `ਸਤ ਸ੍ਰੀ ਅਕਾਲ ${guardian}! ਅੱਜ ${firstName} ਨੇ "${title}" ਪੜ੍ਹਨ ਦੀ ਚੰਗੀ ਕੋਸ਼ਿਸ਼ ਕੀਤੀ (${acc}% ਸ਼ੁੱਧਤਾ)। ${
            words.length > 0 ? `"${wordsCsv}" ਸ਼ਬਦਾਂ ਦਾ ਘਰ ਵਿੱਚ ਥੋੜ੍ਹਾ ਅਭਿਆਸ ਕਰਵਾਓ।` : 'ਘਰ ਵਿੱਚ ਰੋਜ਼ ਕੁਝ ਮਿੰਟ ਇਕੱਠੇ ਪੜ੍ਹਨ ਦਾ ਅਭਿਆਸ ਕਰੋ।'
          } ਧੰਨਵਾਦ!`;
    case 'ur-IN':
      return strong
        ? `آداب ${guardian}! آج ${firstName} نے "${title}" کہانی بہت روانی اور اعتماد کے ساتھ پڑھی (${acc}% درستگی، ${cwpm} الفاظ فی منٹ)۔ گھر پر روزانہ 10 منٹ پڑھنے کی حوصلہ افزائی کریں۔ شکریہ!`
        : `آداب ${guardian}! آج ${firstName} نے "${title}" پڑھنے کی اچھی کوشش کی (${acc}% درستگی)۔ ${
            words.length > 0 ? `گھر پر "${wordsCsv}" جیسے الفاظ کی تھوڑی مشق کروائیں۔` : 'گھر پر روزانہ چند منٹ ساتھ پڑھنے کی مشق کریں۔'
          } شکریہ!`;
    case 'or-IN':
      return strong
        ? `ନମସ୍କାର ${guardian}! ଆଜି ${firstName} "${title}" ଗପଟିକୁ ବହୁତ ସ୍ପଷ୍ଟ ଏବଂ ଆତ୍ମବିଶ୍ୱାସର ସହିତ ପଢ଼ିଛନ୍ତି (${acc}% ସଠିକତା, ${cwpm} ଶବ୍ଦ/ମିନିଟ୍)। ଘରେ ପ୍ରତିଦିନ ୧୦ ମିନିଟ୍ ପଢ଼ିବାକୁ ଉତ୍ସାହିତ କରନ୍ତୁ। ଧନ୍ୟବାଦ!`
        : `ନମସ୍କାର ${guardian}! ଆଜି ${firstName} "${title}" ପଢ଼ିବାକୁ ଭଲ ଚେଷ୍ଟା କରିଛନ୍ତି (${acc}% ସଠିକତା)। ${
            words.length > 0 ? `"${wordsCsv}" ଶବ୍ଦଗୁଡ଼ିକ ଘରେ ଟିକେ ଅଭ୍ୟାସ କରାନ୍ତୁ।` : 'ଘରେ ପ୍ରତିଦିନ କିଛି ମିନିଟ୍ ସାଙ୍ଗରେ ପଢ଼ନ୍ତୁ।'
          } ଧନ୍ୟବାଦ!`;
    case 'as-IN':
      return strong
        ? `নমস্কাৰ ${guardian}! আজি ${firstName} এ "${title}" গল্পটো বৰ স্পষ্টকৈ আৰু আত্মবিশ্বাসেৰে পঢ়িছে (${acc}% সঠিকতা, ${cwpm} শব্দ/মিনিট)। ঘৰত দৈনিক ১০ মিনিট পঢ়িবলৈ উৎসাহিত কৰিব। ধন্যবাদ!`
        : `নমস্কাৰ ${guardian}! আজি ${firstName} এ "${title}" পঢ়িবলৈ ভাল চেষ্টা কৰিছে (${acc}% সঠিকতা)। ${
            words.length > 0 ? `"${wordsCsv}" শব্দবোৰ ঘৰত অলপ অনুশীলন কৰাব।` : 'ঘৰত দৈনিক কিছু সময় একেলগে পঢ়াৰ অভ্যাস কৰাব।'
          } ধন্যবাদ!`;
    default:
      return strong
        ? `नमस्ते ${guardian} जी! आज ${firstName} ने "${title}" कहानी बहुत आत्मविश्वास और साफ़ आवाज़ में पढ़ी (${acc}% सटीकता, ${cwpm} शब्द/मिनट)। घर पर प्रतिदिन 10 मिनट नई कहानियाँ पढ़ने के लिए प्रोत्साहित करें। धन्यवाद!`
        : `नमस्ते ${guardian} जी! आज ${firstName} ने "${title}" कहानी पढ़ने का अच्छा प्रयास किया (${acc}% सटीकता)। ${
            words.length > 0 ? `उसे "${wordsCsv}" जैसे शब्दों का थोड़ा और अभ्यास करने की ज़रूरत है।` : 'घर पर प्रतिदिन कुछ मिनट उसके साथ पढ़ने का अभ्यास करें।'
          } धन्यवाद!`;
  }
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;

function stopActiveTtsPlayback() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.src = '';
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
}

export function speakParentMessage(
  text: string,
  language: LanguageCode,
  rate = 0.9,
  onEnd?: () => void,
  onError?: (msg: string) => void
): () => void {
  stopActiveTtsPlayback();
  let cancelled = false;

  const langPrefix = language.split('-')[0].toLowerCase();
  const voices = 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : [];

  // Only treat a browser voice as a real match if its language code matches the target language
  const exactVoice =
    voices.find((v) => v.lang.toLowerCase() === language.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(`${langPrefix}-`)) ||
    voices.find((v) => v.lang.toLowerCase() === langPrefix) ||
    null;

  const playViaServerTts = async () => {
    try {
      if (!getAuthToken()) {
        // Fallback to any available browser speech synthesis when unauthenticated on login screen
        if ('speechSynthesis' in window) {
          const fallbackVoice = voices[0];
          const utterance = new SpeechSynthesisUtterance(text);
          if (fallbackVoice) utterance.voice = fallbackVoice;
          utterance.lang = language;
          utterance.rate = rate;
          utterance.onend = () => {
            if (!cancelled) onEnd?.();
          };
          utterance.onerror = () => {
            if (!cancelled) {
              onError?.(`Sign in to play cloud voice audio for ${language}.`);
              onEnd?.();
            }
          };
          window.speechSynthesis.speak(utterance);
          return;
        }
        onError?.(`Sign in to use Read Saathi voice playback for ${language}.`);
        onEnd?.();
        return;
      }

      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ text, language }),
      });

      if (cancelled) return;

      const data = (await resp.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };

      if (!resp.ok || !data.audioBase64) {
        onError?.(
          data.error ||
            `Voice playback for ${language} is unavailable in this browser's installed voices.`
        );
        onEnd?.();
        return;
      }

      const byteChars = atob(data.audioBase64);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteArr[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([byteArr], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      activeAudioUrl = url;

      const audio = new Audio(url);
      audio.playbackRate = Math.min(1.25, Math.max(0.75, rate));
      activeAudioEl = audio;
      audio.onended = () => {
        stopActiveTtsPlayback();
        onEnd?.();
      };
      audio.onerror = () => {
        stopActiveTtsPlayback();
        onError?.(`Could not play generated voice audio for ${language}.`);
        onEnd?.();
      };
      await audio.play();
    } catch {
      if (!cancelled) {
        onError?.(`Voice playback for ${language} failed. Please check audio permissions.`);
        onEnd?.();
      }
    }
  };

  if ('speechSynthesis' in window && exactVoice) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = exactVoice;
    utterance.lang = language;
    utterance.rate = rate;
    utterance.pitch = 1.0;

    utterance.onend = () => {
      if (!cancelled) onEnd?.();
    };
    utterance.onerror = () => {
      if (!cancelled) {
        void playViaServerTts();
      }
    };

    window.speechSynthesis.speak(utterance);
  } else {
    void playViaServerTts();
  }

  return () => {
    cancelled = true;
    stopActiveTtsPlayback();
  };
}
