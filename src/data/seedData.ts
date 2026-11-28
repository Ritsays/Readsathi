import {
  Classroom,
  LanguageOption,
  ParentMessage,
  PracticeSession,
  ReadingAssessment,
  ReadingPassage,
  Student,
} from '../types';
import { buildReadingAssessment } from '../services/assessmentEngine';
import { createUnavailableAcousticMetrics } from '../services/audioAnalysis';
import { tokenizeWordsForLanguage } from '../services/hindiNlp';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'hi-IN',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    scriptName: 'Devanagari',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (hi-IN) supported in Chrome / Edge.',
    childGreeting: 'नमस्ते! आज हम एक छोटी कहानी पढ़ेंगे।',
    childInstruction: 'ध्यान से पढ़िए और अपनी आवाज़ साफ़ रखिए।',
  },
  {
    code: 'en-IN',
    name: 'English (India)',
    nativeName: 'English',
    scriptName: 'Latin',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (en-IN) widely supported.',
    childGreeting: 'Hello! Today we will read a short story together.',
    childInstruction: 'Read carefully at your own pace and speak clearly.',
  },
  {
    code: 'bn-IN',
    name: 'Bengali',
    nativeName: 'বাংলা',
    scriptName: 'Bengali',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (bn-IN) supported in Chrome / Android.',
    childGreeting: 'নমস্কার! আজ আমরা একটি ছোট গল্প পড়বো।',
    childInstruction: 'মন দিয়ে পড়ো এবং তোমার কণ্ঠস্বর স্পষ্ট রাখো।',
  },
  {
    code: 'ta-IN',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    scriptName: 'Tamil',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (ta-IN) supported in Chrome / Android.',
    childGreeting: 'வணக்கம்! இன்று நாம் ஒரு சிறிய கதை வாசிப்போம்.',
    childInstruction: 'கவனமாகவும் தெளிவான குரலிலும் வாசியுங்கள்.',
  },
  {
    code: 'te-IN',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    scriptName: 'Telugu',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (te-IN) supported in Chrome / Android.',
    childGreeting: 'నమస్కారం! ఈరోజు మనం ఒక చిన్న కథ చదువుదాం.',
    childInstruction: 'జాగ్రత్తగా మరియు స్పష్టమైన స్వరంతో చదవండి.',
  },
  {
    code: 'mr-IN',
    name: 'Marathi',
    nativeName: 'मराठी',
    scriptName: 'Devanagari',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (mr-IN) supported in Chrome / Android.',
    childGreeting: 'नमस्कार! आज आपण एक छोटी गोष्ट वाचणार आहोत.',
    childInstruction: 'लक्ष देऊन वाचा आणि तुमचा आवाज स्पष्ट ठेवा.',
  },
  {
    code: 'gu-IN',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    scriptName: 'Gujarati',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (gu-IN) supported in Chrome / Android.',
    childGreeting: 'નમસ્તે! આજે આપણે એક નાની વાર્તા વાંચીશું.',
    childInstruction: 'ધ્યાનથી વાંચો અને તમારો અવાજ સ્પષ્ટ રાખો.',
  },
  {
    code: 'kn-IN',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    scriptName: 'Kannada',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (kn-IN) supported in Chrome / Android.',
    childGreeting: 'ನಮಸ್ಕಾರ! ಇಂದು ನಾವು ಒಂದು ಸಣ್ಣ ಕಥೆ ಓದೋಣ.',
    childInstruction: 'ಗಮನವಿಟ್ಟು ಓದಿ ಮತ್ತು ನಿಮ್ಮ ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿರಲಿ.',
  },
  {
    code: 'ml-IN',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    scriptName: 'Malayalam',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (ml-IN) supported in Chrome / Android.',
    childGreeting: 'നമസ്കാരം! ഇന്ന് നമുക്ക് ഒരു ചെറിയ കഥ വായിക്കാം.',
    childInstruction: 'ശ്രദ്ധയോടെയും വ്യക്തമായ ശബ്ദത്തിലും വായിക്കുക.',
  },
  {
    code: 'pa-IN',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    scriptName: 'Gurmukhi',
    supported: true,
    asrSupportNote: 'Browser Web Speech API (pa-IN) supported in Chrome on Android/Desktop.',
    childGreeting: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਅੱਜ ਅਸੀਂ ਇੱਕ ਛੋਟੀ ਕਹਾਣੀ ਪੜ੍ਹਾਂਗੇ।',
    childInstruction: 'ਧਿਆਨ ਨਾਲ ਪੜ੍ਹੋ ਅਤੇ ਆਪਣੀ ਆਵਾਜ਼ ਸਾਫ਼ ਰੱਖੋ।',
  },
  {
    code: 'ur-IN',
    name: 'Urdu',
    nativeName: 'اردو',
    scriptName: 'Perso-Arabic (RTL)',
    rtl: true,
    supported: true,
    asrSupportNote: 'Browser Web Speech API (ur-IN) supported in Chrome; audio + manual review always available.',
    childGreeting: 'آداب! آج ہم ایک چھوٹی کہانی پڑھیں گے۔',
    childInstruction: 'توجہ سے پڑھیں اور اپنی آواز صاف رکھیں۔',
  },
  {
    code: 'or-IN',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    scriptName: 'Odia',
    supported: true,
    asrSupportNote: 'Browser Web Speech API support for or-IN is limited; local audio recording and demonstration/manual alignment are active.',
    childGreeting: 'ନମସ୍କାର! ଆଜି ଆମେ ଗୋଟିଏ ଛୋଟ ଗପ ପଢ଼ିବା।',
    childInstruction: 'ଧ୍ୟାନ ଦେଇ ପଢ଼ନ୍ତୁ ଏବଂ ନିଜ ସ୍ୱର ସ୍ପଷ୍ଟ ରଖନ୍ତୁ।',
  },
  {
    code: 'as-IN',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    scriptName: 'Assamese-Bengali',
    supported: true,
    asrSupportNote: 'Browser Web Speech API support for as-IN is limited; local audio recording and demonstration/manual alignment are active.',
    childGreeting: 'নমস্কাৰ! আজি আমি এটা সৰু গল্প পঢ়িম।',
    childInstruction: 'মনোযোগেৰে পঢ়া আৰু তোমাৰ মাত স্পষ্ট ৰাখা।',
  },
];

function makePassage(p: Omit<ReadingPassage, 'wordCount'>): ReadingPassage {
  return {
    ...p,
    wordCount: tokenizeWordsForLanguage(p.text, p.language).length,
  };
}

export const INITIAL_PASSAGES: ReadingPassage[] = [
  // HINDI (hi-IN) — Preserving all 6 original passages
  makePassage({
    id: 'pas-g1-easy',
    title: 'मेरा घर और बगीचा',
    titleEn: 'My Home and Garden',
    grade: 1,
    language: 'hi-IN',
    difficulty: 'Easy',
    estimatedSeconds: 30,
    text: 'यह मेरा घर है। घर के पास एक छोटा बगीचा है। बगीचे में लाल फूल खिले हैं। मुझे फूल बहुत अच्छे लगते हैं।',
    demoTranscripts: [
      {
        label: 'Fluent Reader (Demo)',
        description: 'Reads all words clearly',
        transcript: 'यह मेरा घर है घर के पास एक छोटा बगीचा है बगीचे में लाल फूल खिले हैं मुझे फूल बहुत अच्छे लगते हैं',
        durationSeconds: 26,
      },
      {
        label: 'Developing Reader (Demo)',
        description: 'Skips बगीचा and substitutes खिले',
        transcript: 'यह मेरा घर है घर के पास एक छोटा बगीचे में लाल फूल खेले हैं मुझे फूल बहुत अच्छे लगते हैं',
        durationSeconds: 38,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-g1-1',
        questionNative: 'घर के पास क्या है?',
        questionEn: 'What is near the house?',
        expectedKeywords: ['बगीचा', 'बगीचे', 'बाग', 'garden'],
        sampleAnswerNative: 'घर के पास एक छोटा बगीचा है।',
      },
      {
        id: 'cq-g1-2',
        questionNative: 'बगीचे में किस रंग के फूल खिले हैं?',
        questionEn: 'What colour flowers bloomed in the garden?',
        expectedKeywords: ['लाल', 'red'],
        sampleAnswerNative: 'बगीचे में लाल रंग के फूल खिले हैं।',
      },
    ],
  }),
  makePassage({
    id: 'pas-g2-ravi',
    title: 'रवि की सुबह',
    titleEn: "Ravi's Morning",
    grade: 2,
    language: 'hi-IN',
    difficulty: 'Easy',
    estimatedSeconds: 45,
    text: 'रवि सुबह जल्दी उठा। उसने अपने पौधों को पानी दिया। फिर वह स्कूल जाने के लिए तैयार हुआ। रास्ते में उसे एक छोटा कुत्ता दिखाई दिया।',
    demoTranscripts: [
      {
        label: 'Typical Grade 2 Reader (Demo)',
        description: 'Skips 3 words and substitutes पौधे / दिखा',
        transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधे को पानी दिया फिर स्कूल जाने के तैयार हुआ रास्ते में उसे एक छोटा कुत्ता दिखे दिया',
        durationSeconds: 42,
      },
      {
        label: 'Confident Reader (Demo)',
        description: 'Smooth reading with 1 minor substitution',
        transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधों को पानी दिया फिर वह स्कूल जाने के लिए तैयार हुआ रास्ते में उसको एक छोटा कुत्ता दिखाई दिया',
        durationSeconds: 34,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-g2-1',
        questionNative: 'रवि ने सुबह उठकर सबसे पहले क्या किया?',
        questionEn: 'What did Ravi do first after waking up?',
        expectedKeywords: ['पौधों', 'पौधे', 'पानी', 'plants', 'water'],
        sampleAnswerNative: 'रवि ने अपने पौधों को पानी दिया।',
      },
      {
        id: 'cq-g2-2',
        questionNative: 'स्कूल जाते समय रास्ते में रवि को क्या दिखाई दिया?',
        questionEn: 'What did Ravi see on the way to school?',
        expectedKeywords: ['कुत्ता', 'छोटा', 'dog'],
        sampleAnswerNative: 'रास्ते में उसे एक छोटा कुत्ता दिखाई दिया।',
      },
    ],
  }),
  makePassage({
    id: 'pas-g2-med',
    title: 'बगीचे की तितली',
    titleEn: 'Butterfly in the Garden',
    grade: 2,
    language: 'hi-IN',
    difficulty: 'Medium',
    estimatedSeconds: 50,
    text: 'नीम के पेड़ पर एक रंग-बिरंगी तितली बैठी थी। हवा धीरे-धीरे चल रही थी। आशा ने तितली को देखा और मुस्कुराने लगी। तितली उड़कर पीले फूल पर बैठ गई।',
    demoTranscripts: [
      {
        label: 'Medium Fluency (Demo)',
        description: 'Hesitates on compound words',
        transcript: 'नीम के पेड़ पर एक रंग तितली बैठी थी हवा धीरे चल रही थी आशा ने तितली को देखा और मुस्कुरा लगी तितली उड़कर पीले फूल पर बैठ गई',
        durationSeconds: 48,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-g2m-1',
        questionNative: 'तितली पहले कहाँ बैठी थी?',
        questionEn: 'Where was the butterfly sitting first?',
        expectedKeywords: ['नीम', 'पेड़', 'tree'],
        sampleAnswerNative: 'तितली नीम के पेड़ पर बैठी थी।',
      },
    ],
  }),
  makePassage({
    id: 'pas-g3-med',
    title: 'गाँव का पुस्तकालय',
    titleEn: 'The Village Library',
    grade: 3,
    language: 'hi-IN',
    difficulty: 'Medium',
    estimatedSeconds: 60,
    text: 'हमारे विद्यालय में एक सुंदर पुस्तकालय है। वहाँ कहानियों, विज्ञान और कविता की अनेक पुस्तकें रखी हैं। सभी बच्चे दोपहर के अवकाश में मिलकर पढ़ते हैं। पढ़ने से हमें नए शब्दों और विचारों का ज्ञान मिलता है।',
    demoTranscripts: [
      {
        label: 'Developing Grade 3 (Demo)',
        description: 'Struggles with conjunct words',
        transcript: 'हमारे विद्यालय में एक सुंदर पुस्तक है वहाँ कहानी और कविता की अनेक पुस्तकें रखी हैं सभी बच्चे दोपहर के आकाश में मिलकर पढ़ते हैं पढ़ने से हमें नए शब्द और विचार का ज्ञान मिलता है',
        durationSeconds: 64,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-g3-1',
        questionNative: 'पुस्तकालय में किन-किन विषयों की पुस्तकें हैं?',
        questionEn: 'What topics are the books in the library about?',
        expectedKeywords: ['कहानियों', 'कहानी', 'विज्ञान', 'कविता'],
        sampleAnswerNative: 'पुस्तकालय में कहानियों, विज्ञान और कविता की पुस्तकें हैं।',
      },
    ],
  }),
  makePassage({
    id: 'pas-g4-chal',
    title: 'वर्षा की बूँदें',
    titleEn: 'Drops of Rain',
    grade: 4,
    language: 'hi-IN',
    difficulty: 'Challenging',
    estimatedSeconds: 70,
    text: 'जुलाई के महीने में आसमान में घने काले बादल छा गए। ठंडी हवा चलने से किसानों के चेहरे खिल उठे। कुछ ही देर में रिमझिम बारिश शुरू हो गई। धरती की प्यास बुझ गई और चारों ओर हरियाली फैल गई।',
    demoTranscripts: [
      {
        label: 'Grade 4 Average (Demo)',
        description: 'Substitutes चेहरे and skips हरियाली',
        transcript: 'जुलाई के महीने में आसमान में घने काले बादल छा गए ठंडी हवा चलने से किसानों के चेहरा खिल उठे कुछ देर में रिमझिम बारिश शुरू हो गई धरती की प्यास बुझ गई और चारों ओर फैल गई',
        durationSeconds: 58,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-g4-1',
        questionNative: 'बारिश होने के बाद चारों ओर क्या फैल गई?',
        questionEn: 'What spread all around after the rain?',
        expectedKeywords: ['हरियाली', 'हरा'],
        sampleAnswerNative: 'चारों ओर हरियाली फैल गई।',
      },
    ],
  }),
  makePassage({
    id: 'pas-g5-chal',
    title: 'साफ़ पानी का महत्व',
    titleEn: 'Importance of Clean Water',
    grade: 5,
    language: 'hi-IN',
    difficulty: 'Challenging',
    estimatedSeconds: 80,
    text: 'जल हमारे जीवन का सबसे महत्वपूर्ण आधार है। स्वच्छ पानी पीने से हमारा स्वास्थ्य ठीक रहता है और बीमारियाँ दूर रहती हैं। हमें वर्षा के जल का संरक्षण करना चाहिए तथा नलों को अनावश्यक खुला नहीं छोड़ना चाहिए।',
    demoTranscripts: [
      {
        label: 'Grade 5 Sample (Demo)',
        description: 'Challenging vocabulary',
        transcript: 'जल हमारे जीवन का सबसे महत्व आधार है स्वच्छ पानी पीने से हमारा स्वस्थ ठीक रहता है और बीमारी दूर रहती हैं हमें वर्षा के जल का रक्षा करना चाहिए तथा नलों को खुला नहीं छोड़ना चाहिए',
        durationSeconds: 66,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-g5-1',
        questionNative: 'हमें पानी बचाने के लिए क्या करना चाहिए?',
        questionEn: 'What should we do to save water?',
        expectedKeywords: ['संरक्षण', 'बचाना', 'नल', 'खुला'],
        sampleAnswerNative: 'हमें वर्षा के जल का संरक्षण करना चाहिए और नल खुले नहीं छोड़ने चाहिए।',
      },
    ],
  }),

  // ENGLISH (en-IN)
  makePassage({
    id: 'pas-en-g2',
    title: 'The Morning Garden',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'en-IN',
    difficulty: 'Easy',
    estimatedSeconds: 40,
    text: 'Meera wakes up early every morning. She waters the small marigold plants near her window. A little yellow sparrow visits the garden to sing. Meera smiles and gets ready for school.',
    demoTranscripts: [
      {
        label: 'Developing English Reader (Demo)',
        description: 'Skips marigold and substitutes visits',
        transcript: 'Meera wakes up early every morning she waters the small plants near her window a little yellow sparrow visit the garden to sing Meera smiles and gets ready for school',
        durationSeconds: 36,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-en-1',
        questionNative: 'Who visits the garden in the morning?',
        questionEn: 'Who visits the garden in the morning?',
        expectedKeywords: ['sparrow', 'bird', 'yellow'],
        sampleAnswerNative: 'A little yellow sparrow visits the garden.',
      },
      {
        id: 'cq-en-2',
        questionNative: 'What does Meera water near her window?',
        questionEn: 'What does Meera water near her window?',
        expectedKeywords: ['marigold', 'plants', 'flowers'],
        sampleAnswerNative: 'She waters the small marigold plants.',
      },
    ],
  }),
  makePassage({
    id: 'pas-en-g3',
    title: 'Our Village Library',
    titleEn: 'Our Village Library',
    grade: 3,
    language: 'en-IN',
    difficulty: 'Medium',
    estimatedSeconds: 50,
    text: 'Our school has a bright library with colourful picture books. During the afternoon break, friends sit together on mats and read stories about science, rivers, and animals.',
    demoTranscripts: [
      {
        label: 'Grade 3 English (Demo)',
        description: 'Substitutes colourful and skips together',
        transcript: 'Our school has a bright library with color picture books during the afternoon break friends sit on mats and read stories about science rivers and animals',
        durationSeconds: 42,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-en3-1',
        questionNative: 'When do the friends read in the library?',
        questionEn: 'When do the friends read in the library?',
        expectedKeywords: ['afternoon', 'break'],
        sampleAnswerNative: 'They read during the afternoon break.',
      },
    ],
  }),

  // BENGALI (bn-IN)
  makePassage({
    id: 'pas-bn-g2',
    title: 'সকালের বাগান',
    titleEn: 'Morning in the Garden',
    grade: 2,
    language: 'bn-IN',
    difficulty: 'Easy',
    estimatedSeconds: 45,
    text: 'রবি প্রতিদিন সকালে তাড়াতাড়ি ঘুম থেকে ওঠে। সে বাগানের ছোট গাছগুলোতে জল দেয়। লাল ও হলুদ ফুল দেখে তার মন খুশি হয়। তারপর সে বই নিয়ে পড়তে বসে।',
    demoTranscripts: [
      {
        label: 'Developing Bengali Reader (Demo)',
        description: 'Substitutes তাড়াতাড়ি and skips হলুদ',
        transcript: 'রবি প্রতিদিন সকালে তাড়াতাড়ি ঘুম থেকে ওঠে সে বাগানের ছোট গাছে জল দেয় লাল ও ফুল দেখে তার মন খুশি হয় তারপর সে বই নিয়ে পড়তে বসে',
        durationSeconds: 40,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-bn-1',
        questionNative: 'রবি সকালে উঠে বাগানে কী করে?',
        questionEn: 'What does Ravi do in the garden in the morning?',
        expectedKeywords: ['জল', 'গাছ', 'water', 'plants'],
        sampleAnswerNative: 'রবি বাগানের ছোট গাছগুলোতে জল দেয়।',
      },
    ],
  }),

  // TAMIL (ta-IN)
  makePassage({
    id: 'pas-ta-g2',
    title: 'காலைத் தோட்டம்',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'ta-IN',
    difficulty: 'Easy',
    estimatedSeconds: 45,
    text: 'காவியா காலையில் சீக்கிரம் எழுந்தாள். அவள் வீட்டின் அருகிலுள்ள செடிகளுக்கு தண்ணீர் ஊற்றினாள். வண்ணப் பூக்கள் அழகாக மலர்ந்திருந்தன. பிறகு அவள் மகிழ்ச்சியுடன் பள்ளிக்குச் சென்றாள்.',
    demoTranscripts: [
      {
        label: 'Developing Tamil Reader (Demo)',
        description: 'Skips அருகிலுள்ள and substitutes மகிழ்ச்சியுடன்',
        transcript: 'காவியா காலையில் சீக்கிரம் எழுந்தாள் அவள் வீட்டின் செடிகளுக்கு தண்ணீர் ஊற்றினாள் வண்ணப் பூக்கள் அழகாக மலர்ந்திருந்தன பிறகு அவள் மகிழ்ச்சியாக பள்ளிக்குச் சென்றாள்',
        durationSeconds: 43,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-ta-1',
        questionNative: 'காவியா செடிகளுக்கு என்ன ஊற்றினாள்?',
        questionEn: 'What did Kavya pour on the plants?',
        expectedKeywords: ['தண்ணீர்', 'water'],
        sampleAnswerNative: 'காவியா செடிகளுக்கு தண்ணீர் ஊற்றினாள்.',
      },
    ],
  }),

  // TELUGU (te-IN)
  makePassage({
    id: 'pas-te-g2',
    title: 'ఉదయపు తోట',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'te-IN',
    difficulty: 'Easy',
    estimatedSeconds: 45,
    text: 'రాము ఉదయాన్నే నిద్ర లేచాడు. అతను తన తోటలోని మొక్కలకు నీళ్ళు పోశాడు. ఆకులపై చిన్న సీతాకోకచిలుక వాలింది. అది చూసి రాము ఎంతో సంతోషించాడు.',
    demoTranscripts: [
      {
        label: 'Developing Telugu Reader (Demo)',
        description: 'Substitutes సీతాకోకచిలుక and skips ఎంతో',
        transcript: 'రాము ఉదయాన్నే నిద్ర లేచాడు అతను తన తోటలోని మొక్కలకు నీళ్ళు పోశాడు ఆకులపై చిన్న చిలుక వాలింది అది చూసి రాము సంతోషించాడు',
        durationSeconds: 41,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-te-1',
        questionNative: 'ఆకులపై ఏమి వాలింది?',
        questionEn: 'What landed on the leaves?',
        expectedKeywords: ['సీతాకోకచిలుక', 'butterfly'],
        sampleAnswerNative: 'ఆకులపై చిన్న సీతాకోకచిలుక వాలింది.',
      },
    ],
  }),

  // MARATHI (mr-IN)
  makePassage({
    id: 'pas-mr-g2',
    title: 'सकाळची बाग',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'mr-IN',
    difficulty: 'Easy',
    estimatedSeconds: 42,
    text: 'आशा सकाळी लवकर उठली. तिने आपल्या बागेतील रोपांना पाणी घातले. हिरव्या पानांवर रंगीबेरंगी फुलपाखरू बसले होते. मग ती आनंदाने शाळेत गेली.',
    demoTranscripts: [
      {
        label: 'Developing Marathi Reader (Demo)',
        description: 'Skips रंगीबेरंगी and substitutes रोपांना',
        transcript: 'आशा सकाळी लवकर उठली तिने आपल्या बागेतील रोपाला पाणी घातले हिरव्या पानांवर फुलपाखरू बसले होते मग ती आनंदाने शाळेत गेली',
        durationSeconds: 39,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-mr-1',
        questionNative: 'आशाने बागेतील रोपांना काय घातले?',
        questionEn: 'What did Asha give to the plants?',
        expectedKeywords: ['पाणी', 'water'],
        sampleAnswerNative: 'आशाने रोपांना पाणी घातले.',
      },
    ],
  }),

  // GUJARATI (gu-IN)
  makePassage({
    id: 'pas-gu-g2',
    title: 'સવારનો બગીચો',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'gu-IN',
    difficulty: 'Easy',
    estimatedSeconds: 42,
    text: 'રોહન સવારે વહેલો ઊઠ્યો. તેણે પોતાના બગીચાના છોડને પાણી આપ્યું. રંગબેરંગી પતંગિયું ફૂલ પર બેઠું હતું. તે જોઈને રોહન ખુશ થઈ ગયો.',
    demoTranscripts: [
      {
        label: 'Developing Gujarati Reader (Demo)',
        description: 'Substitutes રંગબેરંગી',
        transcript: 'રોહન સવારે વહેલો ઊઠ્યો તેણે પોતાના બગીચાના છોડને પાણી આપ્યું રંગીન પતંગિયું ફૂલ પર બેઠું હતું તે જોઈને રોહન ખુશ થઈ ગયો',
        durationSeconds: 38,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-gu-1',
        questionNative: 'ફૂલ પર કોણ બેઠું હતું?',
        questionEn: 'Who was sitting on the flower?',
        expectedKeywords: ['પતંગિયું', 'butterfly'],
        sampleAnswerNative: 'ફૂલ પર રંગબેરંગી પતંગિયું બેઠું હતું.',
      },
    ],
  }),

  // KANNADA (kn-IN)
  makePassage({
    id: 'pas-kn-g2',
    title: 'ಬೆಳಗಿನ ತೋಟ',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'kn-IN',
    difficulty: 'Easy',
    estimatedSeconds: 44,
    text: 'ಅಮನ್ ಬೆಳಿಗ್ಗೆ ಬೇಗ ಎದ್ದನು. ಅವನು ತನ್ನ ತೋಟದ ಸಸಿಗಳಿಗೆ ನೀರು ಹಾಕಿದನು. ಹೂವಿನ ಮೇಲೆ ಪುಟ್ಟ ಚಿಟ್ಟೆ ಕುಳಿತಿತ್ತು. ನಂತರ ಅವನು ಖುಷಿಯಿಂದ ಶಾಲೆಗೆ ಹೋದನು.',
    demoTranscripts: [
      {
        label: 'Developing Kannada Reader (Demo)',
        description: 'Skips ಪುಟ್ಟ',
        transcript: 'ಅಮನ್ ಬೆಳಿಗ್ಗೆ ಬೇಗ ಎದ್ದನು ಅವನು ತನ್ನ ತೋಟದ ಸಸಿಗಳಿಗೆ ನೀರು ಹಾಕಿದನು ಹೂವಿನ ಮೇಲೆ ಚಿಟ್ಟೆ ಕುಳಿತಿತ್ತು ನಂತರ ಅವನು ಖುಷಿಯಿಂದ ಶಾಲೆಗೆ ಹೋದನು',
        durationSeconds: 40,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-kn-1',
        questionNative: 'ಹೂವಿನ ಮೇಲೆ ಏನು ಕುಳಿತಿತ್ತು?',
        questionEn: 'What was sitting on the flower?',
        expectedKeywords: ['ಚಿಟ್ಟೆ', 'butterfly'],
        sampleAnswerNative: 'ಹೂವಿನ ಮೇಲೆ ಪುಟ್ಟ ಚಿಟ್ಟೆ ಕುಳಿತಿತ್ತು.',
      },
    ],
  }),

  // MALAYALAM (ml-IN)
  makePassage({
    id: 'pas-ml-g2',
    title: 'രാവിലത്തെ പൂന്തോട്ടം',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'ml-IN',
    difficulty: 'Easy',
    estimatedSeconds: 46,
    text: 'മീര രാവിലെ നേരത്തെ എഴുന്നേറ്റു. അവൾ മുറ്റത്തെ ചെടികൾക്ക് വെള്ളം ഒഴിച്ചു. ചെറിയ മഞ്ഞ പൂമ്പാറ്റ പൂവിൽ വന്നിരുന്നു. അത് കണ്ട് മീര സന്തോഷിച്ചു.',
    demoTranscripts: [
      {
        label: 'Developing Malayalam Reader (Demo)',
        description: 'Substitutes പൂമ്പാറ്റ',
        transcript: 'മീര രാവിലെ നേരത്തെ എഴുന്നേറ്റു അവൾ മുറ്റത്തെ ചെടികൾക്ക് വെള്ളം ഒഴിച്ചു ചെറിയ മഞ്ഞ പക്ഷി പൂവിൽ വന്നിരുന്നു അത് കണ്ട് മീര സന്തോഷിച്ചു',
        durationSeconds: 44,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-ml-1',
        questionNative: 'മീര ചെടികൾക്ക് എന്താണ് ഒഴിച്ചത്?',
        questionEn: 'What did Meera pour on the plants?',
        expectedKeywords: ['വെള്ളം', 'water'],
        sampleAnswerNative: 'മീര ചെടികൾക്ക് വെള്ളം ഒഴിച്ചു.',
      },
    ],
  }),

  // PUNJABI (pa-IN)
  makePassage({
    id: 'pas-pa-g2',
    title: 'ਸਵੇਰ ਦਾ ਬਾਗ਼',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'pa-IN',
    difficulty: 'Easy',
    estimatedSeconds: 42,
    text: 'ਅਮਨ ਸਵੇਰੇ ਜਲਦੀ ਉੱਠਿਆ। ਉਸ ਨੇ ਆਪਣੇ ਬੂਟਿਆਂ ਨੂੰ ਪਾਣੀ ਦਿੱਤਾ। ਫੁੱਲਾਂ ਉੱਤੇ ਇੱਕ ਸੋਹਣੀ ਤਿਤਲੀ ਬੈਠੀ ਸੀ। ਫਿਰ ਉਹ ਖ਼ੁਸ਼ੀ ਨਾਲ ਸਕੂਲ ਗਿਆ।',
    demoTranscripts: [
      {
        label: 'Developing Punjabi Reader (Demo)',
        description: 'Skips ਸੋਹਣੀ',
        transcript: 'ਅਮਨ ਸਵੇਰੇ ਜਲਦੀ ਉੱਠਿਆ ਉਸ ਨੇ ਆਪਣੇ ਬੂਟਿਆਂ ਨੂੰ ਪਾਣੀ ਦਿੱਤਾ ਫੁੱਲਾਂ ਉੱਤੇ ਇੱਕ ਤਿਤਲੀ ਬੈਠੀ ਸੀ ਫਿਰ ਉਹ ਖ਼ੁਸ਼ੀ ਨਾਲ ਸਕੂਲ ਗਿਆ',
        durationSeconds: 39,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-pa-1',
        questionNative: 'ਫੁੱਲਾਂ ਉੱਤੇ ਕੌਣ ਬੈਠੀ ਸੀ?',
        questionEn: 'Who was sitting on the flowers?',
        expectedKeywords: ['ਤਿਤਲੀ', 'butterfly'],
        sampleAnswerNative: 'ਫੁੱਲਾਂ ਉੱਤੇ ਇੱਕ ਸੋਹਣੀ ਤਿਤਲੀ ਬੈਠੀ ਸੀ।',
      },
    ],
  }),

  // URDU (ur-IN)
  makePassage({
    id: 'pas-ur-g2',
    title: 'صبح کا باغ',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'ur-IN',
    difficulty: 'Easy',
    estimatedSeconds: 44,
    text: 'علی صبح سویرے جاگا۔ اس نے اپنے باغ کے پودوں کو پانی دیا۔ پھولوں پر ایک خوبصورت تتلی بیٹھی تھی۔ پھر وہ خوشی سے اسکول گیا۔',
    demoTranscripts: [
      {
        label: 'Developing Urdu Reader (Demo)',
        description: 'Skips خوبصورت',
        transcript: 'علی صبح سویرے جاگا اس نے اپنے باغ کے پودوں کو پانی دیا پھولوں پر ایک تتلی بیٹھی تھی پھر وہ خوشی سے اسکول گیا',
        durationSeconds: 41,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-ur-1',
        questionNative: 'پھولوں پر کون بیٹھی تھی؟',
        questionEn: 'What was sitting on the flowers?',
        expectedKeywords: ['تتلی', 'butterfly'],
        sampleAnswerNative: 'پھولوں پر ایک خوبصورت تتلی بیٹھی تھی۔',
      },
    ],
  }),

  // ODIA (or-IN)
  makePassage({
    id: 'pas-or-g2',
    title: 'ସକାଳର ବଗିଚା',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'or-IN',
    difficulty: 'Easy',
    estimatedSeconds: 44,
    text: 'ରବି ସକାଳୁ ଶୀଘ୍ର ଉଠିଲା। ସେ ବଗିଚାର ଛୋଟ ଗଛଗୁଡ଼ିକରେ ପାଣି ଦେଲା। ନାଲି ଫୁଲ ଉପରେ ଗୋଟିଏ ପ୍ରଜାପତି ବସିଥିଲା। ତାହା ଦେଖି ରବି ବହୁତ ଖୁସି ହେଲା।',
    demoTranscripts: [
      {
        label: 'Developing Odia Reader (Demo)',
        description: 'Skips ନାଲି',
        transcript: 'ରବି ସକାଳୁ ଶୀଘ୍ର ଉଠିଲା ସେ ବଗିଚାର ଛୋଟ ଗଛଗୁଡ଼ିକରେ ପାଣି ଦେଲା ଫୁଲ ଉପରେ ଗୋଟିଏ ପ୍ରଜାପତି ବସିଥିଲା ତାହା ଦେଖି ରବି ବହୁତ ଖୁସି ହେଲା',
        durationSeconds: 42,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-or-1',
        questionNative: 'ଫୁଲ ଉପରେ କିଏ ବସିଥିଲା?',
        questionEn: 'Who was sitting on the flower?',
        expectedKeywords: ['ପ୍ରଜାପତି', 'butterfly'],
        sampleAnswerNative: 'ଫୁଲ ଉପରେ ଗୋଟିଏ ପ୍ରଜାପତି ବସିଥିଲା।',
      },
    ],
  }),

  // ASSAMESE (as-IN)
  makePassage({
    id: 'pas-as-g2',
    title: 'ৰাতিপুৱাৰ বাগিচা',
    titleEn: 'The Morning Garden',
    grade: 2,
    language: 'as-IN',
    difficulty: 'Easy',
    estimatedSeconds: 44,
    text: 'ৰাহুলে ৰাতিপুৱা সোনকালে সাৰ পালে। সি বাগিচাৰ সৰু গছবোৰত পানী দিলে। হালধীয়া ফুলৰ ওপৰত এটা পখিলা বহি আছিল। সেয়া দেখি সি বৰ আনন্দ পালে।',
    demoTranscripts: [
      {
        label: 'Developing Assamese Reader (Demo)',
        description: 'Skips হালধীয়া',
        transcript: 'ৰাহুলে ৰাতিপুৱা সোনকালে সাৰ পালে সি বাগিচাৰ সৰু গছবোৰত পানী দিলে ফুলৰ ওপৰত এটা পখিলা বহি আছিল সেয়া দেখি সি বৰ আনন্দ পালে',
        durationSeconds: 41,
      },
    ],
    comprehensionQuestions: [
      {
        id: 'cq-as-1',
        questionNative: 'ফুলৰ ওপৰত কি বহি আছিল?',
        questionEn: 'What was sitting on the flower?',
        expectedKeywords: ['পখিলা', 'butterfly'],
        sampleAnswerNative: 'ফুলৰ ওপৰত এটা পখিলা বহি আছিল।',
      },
    ],
  }),
];

export const INITIAL_CLASSES: Classroom[] = [
  {
    id: 'cls-2a',
    name: 'Class 2-A',
    grade: 2,
    section: 'A',
    teacherName: 'Sunita Sharma',
    academicYear: '2026-27',
    createdAt: '2026-06-15T09:00:00.000Z',
  },
  {
    id: 'cls-3b',
    name: 'Class 3-B',
    grade: 3,
    section: 'B',
    teacherName: 'Sunita Sharma',
    academicYear: '2026-27',
    createdAt: '2026-06-15T09:05:00.000Z',
  },
];

export const INITIAL_STUDENTS: Student[] = [
  { id: 'stu-01', studentCode: 'RS-201', name: 'Ravi Kumar', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Ramesh Kumar', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-02', studentCode: 'RS-202', name: 'Asha Devi', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Geeta Devi', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-03', studentCode: 'RS-203', name: 'Priya Verma', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Suresh Verma', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-04', studentCode: 'RS-204', name: 'Aman Yadav', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Manoj Yadav', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-05', studentCode: 'RS-205', name: 'Rohan Gupta', grade: 2, classId: 'cls-2a', preferredLanguage: 'en-IN', guardianName: 'Anita Gupta', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-06', studentCode: 'RS-206', name: 'Anjali Singh', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Rajesh Singh', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-07', studentCode: 'RS-207', name: 'Rahul Meena', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Kamlesh Meena', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-08', studentCode: 'RS-208', name: 'Kavya Patel', grade: 2, classId: 'cls-2a', preferredLanguage: 'gu-IN', guardianName: 'Bhavna Patel', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-09', studentCode: 'RS-209', name: 'Meera Joshi', grade: 2, classId: 'cls-2a', preferredLanguage: 'mr-IN', guardianName: 'Harish Joshi', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-10', studentCode: 'RS-210', name: 'Dev Chauhan', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Kavita Chauhan', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-11', studentCode: 'RS-211', name: 'Neha Tiwari', grade: 2, classId: 'cls-2a', preferredLanguage: 'hi-IN', guardianName: 'Prakash Tiwari', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-12', studentCode: 'RS-212', name: 'Arjun Sahu', grade: 2, classId: 'cls-2a', preferredLanguage: 'or-IN', guardianName: 'Rekha Sahu', createdAt: '2026-06-20T08:00:00Z' },

  { id: 'stu-13', studentCode: 'RS-301', name: 'Pooja Kumari', grade: 3, classId: 'cls-3b', preferredLanguage: 'hi-IN', guardianName: 'Dinesh Prasad', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-14', studentCode: 'RS-302', name: 'Kabir Das', grade: 3, classId: 'cls-3b', preferredLanguage: 'bn-IN', guardianName: 'Meena Das', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-15', studentCode: 'RS-303', name: 'Tanya Mishra', grade: 3, classId: 'cls-3b', preferredLanguage: 'hi-IN', guardianName: 'Alok Mishra', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-16', studentCode: 'RS-304', name: 'Vikram Rawat', grade: 3, classId: 'cls-3b', preferredLanguage: 'hi-IN', guardianName: 'Suman Rawat', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-17', studentCode: 'RS-305', name: 'Sita Ram', grade: 3, classId: 'cls-3b', preferredLanguage: 'ta-IN', guardianName: 'Gopal Ram', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-18', studentCode: 'RS-306', name: 'Mohit Thakur', grade: 3, classId: 'cls-3b', preferredLanguage: 'pa-IN', guardianName: 'Asha Thakur', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-19', studentCode: 'RS-307', name: 'Nisha Bharti', grade: 3, classId: 'cls-3b', preferredLanguage: 'hi-IN', guardianName: 'Vinod Bharti', createdAt: '2026-06-20T08:00:00Z' },
  { id: 'stu-20', studentCode: 'RS-308', name: 'Deepak Sharma', grade: 3, classId: 'cls-3b', preferredLanguage: 'hi-IN', guardianName: 'Lata Sharma', createdAt: '2026-06-20T08:00:00Z' },
];

function daysAgoIso(days: number): string {
  const d = new Date('2026-11-28T10:00:00.000Z');
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

function makeSeedAssessment(params: {
  id: string;
  studentId: string;
  classId: string;
  passageId: string;
  daysAgo: number;
  transcript: string;
  durationSeconds: number;
  comprehensionScore?: number;
  syncStatus?: ReadingAssessment['syncStatus'];
}): ReadingAssessment {
  const passage = INITIAL_PASSAGES.find((p) => p.id === params.passageId) || INITIAL_PASSAGES[1];
  const base = buildReadingAssessment({
    id: params.id,
    studentId: params.studentId,
    classId: params.classId,
    passageId: passage.id,
    passageTitle: passage.title,
    grade: passage.grade,
    language: passage.language,
    durationSeconds: params.durationSeconds,
    originalText: passage.text,
    recognizedTranscript: params.transcript,
    isDemoMode: true,
    hasAudioRecording: false,
    acousticMetrics: createUnavailableAcousticMetrics(
      850,
      'Historical seed record — acoustic waveform available for newly recorded microphone sessions.'
    ),
    syncStatus: params.syncStatus ?? 'Synced',
  });
  return {
    ...base,
    date: daysAgoIso(params.daysAgo),
    comprehensionScore: params.comprehensionScore,
  };
}

export const INITIAL_ASSESSMENTS: ReadingAssessment[] = [
  makeSeedAssessment({
    id: 'asm-01',
    studentId: 'stu-01',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 40,
    transcript: 'रवि सुबह उठा उसने पौधे पानी दिया फिर स्कूल जाने लिए तैयार हुआ रास्ते में छोटा कुत्ता दिया',
    durationSeconds: 56,
    comprehensionScore: 80,
  }),
  makeSeedAssessment({
    id: 'asm-02',
    studentId: 'stu-04',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 39,
    transcript: 'रवि सुबह जल्दी उठा उसने पानी फिर वह स्कूल के हुआ रास्ते में एक कुत्ता दिया',
    durationSeconds: 60,
    comprehensionScore: 55,
  }),
  makeSeedAssessment({
    id: 'asm-03',
    studentId: 'stu-07',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 38,
    transcript: 'रवि जल्दी उठा उसने अपने को पानी दिया वह स्कूल जाने तैयार हुआ में उसे छोटा कुत्ता दिखाई',
    durationSeconds: 58,
  }),
  makeSeedAssessment({
    id: 'asm-04',
    studentId: 'stu-14',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 38,
    transcript: 'हमारे विद्यालय में सुंदर पुस्तक है वहाँ कहानी और कविता की पुस्तक हैं सभी बच्चे दोपहर में पढ़ते हैं पढ़ने हमें नए शब्द ज्ञान मिलता है',
    durationSeconds: 70,
  }),
  makeSeedAssessment({
    id: 'asm-05',
    studentId: 'stu-02',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 34,
    transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधों को पानी दिया फिर वह स्कूल जाने के लिए तैयार हुआ रास्ते में उसे एक छोटा कुत्ता दिखाई दिया',
    durationSeconds: 38,
    comprehensionScore: 95,
  }),
  makeSeedAssessment({
    id: 'asm-06',
    studentId: 'stu-05',
    classId: 'cls-2a',
    passageId: 'pas-en-g2',
    daysAgo: 33,
    transcript: 'Meera wakes up early every morning she waters the small plants near her window a little yellow sparrow visit the garden to sing Meera smiles and gets ready for school',
    durationSeconds: 38,
    comprehensionScore: 75,
  }),
  makeSeedAssessment({
    id: 'asm-07',
    studentId: 'stu-13',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 32,
    transcript: 'हमारे विद्यालय में एक सुंदर पुस्तकालय है वहाँ कहानियों विज्ञान और कविता की अनेक पुस्तकें रखी हैं सभी बच्चे दोपहर अवकाश में पढ़ते हैं पढ़ने से हमें नए शब्दों और विचारों का ज्ञान मिलता है',
    durationSeconds: 50,
    comprehensionScore: 90,
  }),
  makeSeedAssessment({
    id: 'asm-08',
    studentId: 'stu-16',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 31,
    transcript: 'हमारे में एक सुंदर पुस्तक है कहानियों और कविता पुस्तकें रखी हैं बच्चे दोपहर के अवकाश पढ़ते हैं पढ़ने से नए शब्दों विचारों ज्ञान मिलता है',
    durationSeconds: 68,
  }),
  makeSeedAssessment({
    id: 'asm-09',
    studentId: 'stu-03',
    classId: 'cls-2a',
    passageId: 'pas-g2-med',
    daysAgo: 27,
    transcript: 'नीम के पेड़ पर एक रंग तितली बैठी थी हवा धीरे चल रही थी आशा ने तितली को देखा और मुस्कुराने लगी तितली उड़कर पीले फूल पर बैठ गई',
    durationSeconds: 44,
    comprehensionScore: 85,
  }),
  makeSeedAssessment({
    id: 'asm-10',
    studentId: 'stu-06',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 26,
    transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधे को पानी दिया फिर स्कूल जाने के लिए तैयार हुआ रास्ते में उसे एक छोटा कुत्ता दिखा दिया',
    durationSeconds: 46,
    comprehensionScore: 75,
  }),
  makeSeedAssessment({
    id: 'asm-11',
    studentId: 'stu-09',
    classId: 'cls-2a',
    passageId: 'pas-mr-g2',
    daysAgo: 25,
    transcript: 'आशा सकाळी लवकर उठली तिने आपल्या बागेतील रोपाला पाणी घातले हिरव्या पानांवर फुलपाखरू बसले होते मग ती आनंदाने शाळेत गेली',
    durationSeconds: 45,
  }),
  makeSeedAssessment({
    id: 'asm-12',
    studentId: 'stu-15',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 24,
    transcript: 'हमारे विद्यालय में एक सुंदर पुस्तकालय है वहाँ कहानियों विज्ञान और कविता की अनेक पुस्तकें रखी हैं सभी बच्चे दोपहर के अवकाश में मिलकर पढ़ते हैं पढ़ने से हमें नए शब्दों और विचारों का ज्ञान मिलता है',
    durationSeconds: 43,
    comprehensionScore: 50,
  }),
  makeSeedAssessment({
    id: 'asm-13',
    studentId: 'stu-01',
    classId: 'cls-2a',
    passageId: 'pas-g2-med',
    daysAgo: 20,
    transcript: 'नीम के पेड़ पर एक रंग बिरंगी तितली बैठी थी हवा धीरे धीरे चल रही थी आशा ने तितली देखा और मुस्कुरा लगी तितली उड़कर पीले फूल पर बैठ गई',
    durationSeconds: 45,
    comprehensionScore: 85,
  }),
  makeSeedAssessment({
    id: 'asm-14',
    studentId: 'stu-08',
    classId: 'cls-2a',
    passageId: 'pas-gu-g2',
    daysAgo: 19,
    transcript: 'રોહન સવારે વહેલો ઊઠ્યો તેણે પોતાના બગીચાના છોડને પાણી આપ્યું રંગબેરંગી પતંગિયું ફૂલ પર બેઠું હતું તે જોઈને રોહન ખુશ થઈ ગયો',
    durationSeconds: 34,
    comprehensionScore: 95,
  }),
  makeSeedAssessment({
    id: 'asm-15',
    studentId: 'stu-17',
    classId: 'cls-3b',
    passageId: 'pas-ta-g2',
    daysAgo: 18,
    transcript: 'காவியா காலையில் சீக்கிரம் எழுந்தாள் அவள் வீட்டின் செடிகளுக்கு தண்ணீர் ஊற்றினாள் வண்ணப் பூக்கள் அழகாக மலர்ந்திருந்தன பிறகு அவள் மகிழ்ச்சியுடன் பள்ளிக்குச் சென்றாள்',
    durationSeconds: 42,
  }),
  makeSeedAssessment({
    id: 'asm-16',
    studentId: 'stu-18',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 17,
    transcript: 'हमारे विद्यालय सुंदर पुस्तक है वहाँ कहानी कविता अनेक पुस्तक रखी हैं बच्चे दोपहर अवकाश पढ़ते पढ़ने नए शब्द ज्ञान मिलता',
    durationSeconds: 65,
  }),
  makeSeedAssessment({
    id: 'asm-17',
    studentId: 'stu-10',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 14,
    transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधे पानी दिया फिर वह स्कूल जाने तैयार हुआ रास्ते उसे एक छोटा कुत्ता दिखाई दिया',
    durationSeconds: 49,
  }),
  makeSeedAssessment({
    id: 'asm-18',
    studentId: 'stu-11',
    classId: 'cls-2a',
    passageId: 'pas-g2-med',
    daysAgo: 13,
    transcript: 'नीम के पेड़ पर एक रंग बिरंगी तितली बैठी थी हवा धीरे धीरे चल रही थी आशा ने तितली को देखा और मुस्कुराने लगी तितली उड़कर पीले फूल पर बैठ गई',
    durationSeconds: 40,
    comprehensionScore: 90,
  }),
  makeSeedAssessment({
    id: 'asm-19',
    studentId: 'stu-19',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 12,
    transcript: 'हमारे विद्यालय में एक सुंदर पुस्तकालय है वहाँ कहानियों विज्ञान और कविता की पुस्तकें रखी हैं सभी बच्चे दोपहर के अवकाश में मिलकर पढ़ते हैं पढ़ने से हमें नए शब्दों और विचारों ज्ञान मिलता है',
    durationSeconds: 48,
    comprehensionScore: 85,
  }),
  makeSeedAssessment({
    id: 'asm-20',
    studentId: 'stu-04',
    classId: 'cls-2a',
    passageId: 'pas-g2-med',
    daysAgo: 11,
    transcript: 'नीम पेड़ पर रंग तितली बैठी थी हवा धीरे चल रही आशा ने तितली देखा मुस्कुरा लगी तितली उड़ पीले फूल बैठ गई',
    durationSeconds: 56,
    comprehensionScore: 60,
  }),
  makeSeedAssessment({
    id: 'asm-21',
    studentId: 'stu-01',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 6,
    transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधे पानी दिया फिर स्कूल जाने तैयार हुआ रास्ते में उसे एक छोटा कुत्ता दिखा दिया',
    durationSeconds: 38,
    comprehensionScore: 90,
  }),
  makeSeedAssessment({
    id: 'asm-22',
    studentId: 'stu-07',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 5,
    transcript: 'रवि सुबह उठा उसने पौधे पानी दिया स्कूल जाने के तैयार हुआ रास्ते में छोटा कुत्ता दिया',
    durationSeconds: 52,
    comprehensionScore: 60,
  }),
  makeSeedAssessment({
    id: 'asm-23',
    studentId: 'stu-09',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 4,
    transcript: 'रवि जल्दी उठा उसने अपने पानी दिया फिर वह जाने लिए हुआ रास्ते उसे एक कुत्ता दिखाई',
    durationSeconds: 54,
  }),
  makeSeedAssessment({
    id: 'asm-24',
    studentId: 'stu-14',
    classId: 'cls-3b',
    passageId: 'pas-bn-g2',
    daysAgo: 4,
    transcript: 'রবি প্রতিদিন সকালে তাড়াতাড়ি ঘুম থেকে ওঠে সে বাগানের ছোট গাছে জল দেয় লাল ও হলুদ ফুল দেখে তার মন খুশি হয় তারপর সে বই নিয়ে পড়তে বসে',
    durationSeconds: 38,
    comprehensionScore: 88,
  }),
  makeSeedAssessment({
    id: 'asm-25',
    studentId: 'stu-16',
    classId: 'cls-3b',
    passageId: 'pas-g3-med',
    daysAgo: 3,
    transcript: 'हमारे विद्यालय में सुंदर पुस्तक है वहाँ कहानी और कविता की अनेक पुस्तकें रखी हैं बच्चे दोपहर अवकाश में पढ़ते हैं पढ़ने हमें नए शब्द ज्ञान मिलता है',
    durationSeconds: 60,
    comprehensionScore: 65,
  }),
  makeSeedAssessment({
    id: 'asm-26',
    studentId: 'stu-18',
    classId: 'cls-3b',
    passageId: 'pas-pa-g2',
    daysAgo: 2,
    transcript: 'ਅਮਨ ਸਵੇਰੇ ਜਲਦੀ ਉੱਠਿਆ ਉਸ ਨੇ ਆਪਣੇ ਬੂਟਿਆਂ ਨੂੰ ਪਾਣੀ ਦਿੱਤਾ ਫੁੱਲਾਂ ਉੱਤੇ ਇੱਕ ਤਿਤਲੀ ਬੈਠੀ ਸੀ ਫਿਰ ਉਹ ਖ਼ੁਸ਼ੀ ਨਾਲ ਸਕੂਲ ਗਿਆ',
    durationSeconds: 42,
  }),
  makeSeedAssessment({
    id: 'asm-27',
    studentId: 'stu-03',
    classId: 'cls-2a',
    passageId: 'pas-g2-ravi',
    daysAgo: 1,
    transcript: 'रवि सुबह जल्दी उठा उसने अपने पौधों को पानी दिया फिर वह स्कूल जाने के लिए तैयार हुआ रास्ते में उसे एक छोटा कुत्ता दिखाई दिया',
    durationSeconds: 32,
    comprehensionScore: 100,
    syncStatus: 'Saved Locally',
  }),
  makeSeedAssessment({
    id: 'asm-28',
    studentId: 'stu-02',
    classId: 'cls-2a',
    passageId: 'pas-g2-med',
    daysAgo: 1,
    transcript: 'नीम के पेड़ पर एक रंग बिरंगी तितली बैठी थी हवा धीरे धीरे चल रही थी आशा ने तितली को देखा और मुस्कुराने लगी तितली उड़कर पीले फूल पर बैठ गई',
    durationSeconds: 35,
    comprehensionScore: 100,
  }),
];

export const INITIAL_PRACTICE_SESSIONS: PracticeSession[] = [
  {
    id: 'prac-01',
    studentId: 'stu-01',
    date: daysAgoIso(3),
    focusArea: 'Long & Conjunct Hindi Words',
    targetWords: ['पौधों', 'तैयार', 'दिखाई', 'मुस्कुराने'],
    completedWords: ['पौधों', 'तैयार', 'दिखाई'],
    durationSeconds: 180,
    scorePercent: 75,
  },
  {
    id: 'prac-02',
    studentId: 'stu-04',
    date: daysAgoIso(2),
    focusArea: 'Word Recognition & Repeated Reading',
    targetWords: ['जल्दी', 'तैयार', 'बिरंगी', 'मुस्कुराने'],
    completedWords: ['जल्दी', 'तैयार'],
    durationSeconds: 210,
    scorePercent: 50,
  },
  {
    id: 'prac-03',
    studentId: 'stu-14',
    date: daysAgoIso(1),
    focusArea: 'Bengali Conjunct & Matra Practice',
    targetWords: ['তাড়াতাড়ি', 'গাছগুলোতে', 'প্রতিদিন'],
    completedWords: ['তাড়াতাড়ি', 'গাছগুলোতে', 'প্রতিদিন'],
    durationSeconds: 195,
    scorePercent: 100,
  },
];

export const INITIAL_PARENT_MESSAGES: ParentMessage[] = [
  {
    id: 'pmsg-01',
    studentId: 'stu-01',
    assessmentId: 'asm-21',
    language: 'hi-IN',
    messageText:
      'नमस्ते रमेश जी! आज रवि ने कहानी पढ़ने का अच्छा प्रयास किया। उसने कई शब्द सही पढ़े (76% सटीकता), लेकिन उसे "पौधों", "तैयार" और "दिखाई" जैसे शब्दों का थोड़ा और अभ्यास करने की ज़रूरत है। घर पर प्रतिदिन 5–10 मिनट उसके साथ पढ़ने का अभ्यास करें। धन्यवाद!',
    createdAt: daysAgoIso(5),
    sharedDemo: true,
    sharedAt: daysAgoIso(5),
  },
  {
    id: 'pmsg-02',
    studentId: 'stu-02',
    assessmentId: 'asm-28',
    language: 'hi-IN',
    messageText:
      'नमस्ते गीता जी! आशा ने आज "बगीचे की तितली" कहानी बहुत साफ़ और आत्मविश्वास के साथ पढ़ी। उसकी पढ़ने की गति और समझ दोनों बहुत अच्छी हैं। घर पर भी उसे नई कहानियाँ पढ़ने के लिए प्रोत्साहित करें। धन्यवाद!',
    createdAt: daysAgoIso(1),
    sharedDemo: false,
  },
];
