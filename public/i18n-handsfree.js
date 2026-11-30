/* Strings for hands-free mode, merged into DOSE_I18N. */
(function () {
  const L = {
    en: {
      hf_on: 'Hands-free on', hf_off: 'Hands-free off',
      hf_listening: 'Listening. Speak the medicines, or say: check, today, next, read, repeat, help.',
      hf_flow: 'Hands-free: dictate with Wispr Flow and pause. OnionDose acts on its own.',
      hf_tap: 'Tap once anywhere so OnionDose can hear you. After that, no more taps.',
      hf_heard: x => `Heard: "${x}"`,
      hf_say_list: 'Say every medicine in the house, with when it is taken.',
      hf_after_check: 'Say "read" to hear every warning, or "use for today" to make the daily doses.',
      hf_saved: 'Saved. Say "today" to hear the doses, or "next" when it is time for a tablet.',
      hf_today: (s, names) => `Now it is ${s}. ${names}. Say "next" when you have the strip in your hand.`,
      hf_today_none: s => `Nothing is left for ${s}. Say "help" if you need anyone.`,
      hf_help_prompt: 'Say "call family", "call doctor", "112", "108", or "send location".',
      hf_confirm_call: n => `Call ${n} now? Say yes or no.`,
      hf_no_number: 'No number is saved for that yet. Ask your family to add it on the Help screen.',
      hf_ok: 'Okay.', hf_late_q: 'This is not the usual time for this tablet. Did the doctor say it is fine late? Say yes or no.',
      hf_lang: 'Now speaking English.', hf_no_list: 'There is no list yet. Say the medicines first.'
    },
    hi: {
      hf_on: 'बिना हाथ: चालू', hf_off: 'बिना हाथ: बंद',
      hf_listening: 'सुन रहे हैं। दवाइयाँ बोलिए, या कहिए: जाँच, आज, अगली गोली, पढ़ो, फिर से, मदद।',
      hf_flow: 'बिना हाथ: Wispr Flow से बोलिए और रुकिए। OnionDose अपने आप आगे बढ़ेगा।',
      hf_tap: 'एक बार कहीं भी छुइए ताकि OnionDose आपकी आवाज़ सुन सके। इसके बाद छूने की ज़रूरत नहीं।',
      hf_heard: x => `सुना: "${x}"`,
      hf_say_list: 'घर की हर दवा बोलिए, और कब ली जाती है।',
      hf_after_check: 'हर चेतावनी सुनने के लिए "पढ़ो" कहिए, या रोज़ की दवा बनाने के लिए "सेव करो"।',
      hf_saved: 'सेव हो गया। दवाएँ सुनने के लिए "आज" कहिए, या गोली के समय "अगली गोली"।',
      hf_today: (s, names) => `अभी ${s} है। ${names}। पत्ता हाथ में हो तो "अगली गोली" कहिए।`,
      hf_today_none: s => `${s} की कोई गोली बाकी नहीं। किसी की ज़रूरत हो तो "मदद" कहिए।`,
      hf_help_prompt: '"घर फोन करो", "डॉक्टर को फोन", "112", "108" या "लोकेशन भेजो" कहिए।',
      hf_confirm_call: n => `अभी ${n} पर फोन करें? हाँ या नहीं कहिए।`,
      hf_no_number: 'इसका नंबर अभी सेव नहीं है। घरवालों से मदद स्क्रीन पर जुड़वाइए।',
      hf_ok: 'ठीक है।', hf_late_q: 'यह इस गोली का रोज़ का समय नहीं है। क्या डॉक्टर ने देर से लेना ठीक कहा है? हाँ या नहीं कहिए।',
      hf_lang: 'अब हिंदी में।', hf_no_list: 'अभी कोई लिस्ट नहीं है। पहले दवाइयाँ बोलिए।'
    },
    bn: {
      hf_on: 'হাত ছাড়া: চালু', hf_off: 'হাত ছাড়া: বন্ধ',
      hf_listening: 'শুনছি। ওষুধগুলো বলুন, বা বলুন: চেক, আজ, পরেরটা, পড়ো, আবার বলো, সাহায্য।',
      hf_flow: 'হাত ছাড়া: Wispr Flow দিয়ে বলুন আর থামুন। OnionDose নিজেই এগোবে।',
      hf_tap: 'একবার যেকোনো জায়গায় ছুঁয়ে দিন, যাতে OnionDose আপনার কথা শুনতে পায়। তারপর আর ছুঁতে হবে না।',
      hf_heard: x => `শুনলাম: "${x}"`,
      hf_say_list: 'বাড়ির সব ওষুধ বলুন, আর কখন খাওয়া হয়।',
      hf_after_check: 'সব সতর্কতা শুনতে "পড়ো" বলুন, বা রোজের ওষুধ বানাতে "সেভ করো"।',
      hf_saved: 'সেভ হয়েছে। ওষুধ শুনতে "আজ" বলুন, বা বড়ির সময় "পরেরটা"।',
      hf_today: (s, names) => `এখন ${s}। ${names}। পাতা হাতে থাকলে "পরেরটা" বলুন।`,
      hf_today_none: s => `${s}-এর কোনো বড়ি বাকি নেই। কাউকে দরকার হলে "সাহায্য" বলুন।`,
      hf_help_prompt: '"বাড়িতে ফোন করো", "ডাক্তারকে ফোন", "112", "108" বা "লোকেশন পাঠাও" বলুন।',
      hf_confirm_call: n => `এখন ${n}-এ ফোন করব? হ্যাঁ বা না বলুন।`,
      hf_no_number: 'এর নম্বর এখনও সেভ করা নেই। বাড়ির লোককে সাহায্য স্ক্রিনে যোগ করতে বলুন।',
      hf_ok: 'ঠিক আছে।', hf_late_q: 'এটা এই বড়ির রোজের সময় নয়। ডাক্তার কি দেরিতে খেতে বলেছেন? হ্যাঁ বা না বলুন।',
      hf_lang: 'এখন বাংলায়।', hf_no_list: 'এখনও কোনো তালিকা নেই। আগে ওষুধগুলো বলুন।'
    }
  };
  for (const k of Object.keys(L)) Object.assign(window.DOSE_I18N[k], L[k]);
})();
