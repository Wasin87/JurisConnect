/**
 * JurisConnect Voice-Guided IVR Audio Prompts & Bangladesh Legal Corpus
 * Standardized spoken texts in Bengali and English for button phone users.
 */

export interface IvrLegalTopic {
  key: string;
  code: string;
  titleBn: string;
  titleEn: string;
  spokenSummaryBn: string;
  spokenSummaryEn: string;
  statute: string;
}

export const IVR_LEGAL_TOPICS: IvrLegalTopic[] = [
  {
    key: 'legal_aid_act',
    code: '1',
    titleBn: 'আইনগত সহায়তা প্রদান আইন, ২০০০',
    titleEn: 'Legal Aid Services Act, 2000',
    spokenSummaryBn:
      'আইনগত সহায়তা প্রদান আইন ২০০০ অনুযায়ী, আর্থিকভাবে অসচ্ছল নাগরিক, অসচ্ছল বিধবা, নিঃস্ব নারী ও শিশু, এবং কর্মক্ষমতাহীন ব্যক্তিগণ সম্পূর্ণ বিনামূল্যে সরকারি খরচে প্যানেল আইনজীবী ও আইনি সহায়তা পাবেন। প্রতিটি জেলা জজ আদালতে অবস্থিত জেলা লিগ্যাল এইড অফিস থেকে এই সেবা প্রদান করা হয়।',
    spokenSummaryEn:
      'Under the Legal Aid Services Act 2000, financially distressed citizens, underprivileged women, destitute children, and insolvent individuals are entitled to free government-funded legal representation and court fees through the District Legal Aid Office in all 64 districts.',
    statute: 'Act No. VI of 2000',
  },
  {
    key: 'family_courts_act',
    code: '2',
    titleBn: 'পারিবারিক আদালত আইন, ২০২৩',
    titleEn: 'Family Courts Act, 2023',
    spokenSummaryBn:
      'পারিবারিক আদালত আইন ২০২৩ অনুযায়ী, বিবাহবিচ্ছেদ, দেনমোহর আদায়, স্ত্রীর ভরণপোষণ, সন্তানের ভরণপোষণ এবং অভিভাবকত্ব সংক্রান্ত বিরোধ সরাসরি পারিবারিক আদালতে নিষ্পত্তি হয়। কোর্ট ফি মাত্র ৫০ টাকা এবং মামলা দ্রুত আপস বা শুনানির মাধ্যমে নিষ্পত্তি করার বাধ্যবাধকতা রয়েছে।',
    spokenSummaryEn:
      'Under the Family Courts Act 2023, disputes regarding dower (denmohor), spousal and child maintenance, dissolution of marriage, and child guardianship are adjudicated under nominal court fees with mandatory alternative dispute resolution and expedited hearings.',
    statute: 'Act No. VIII of 2023',
  },
  {
    key: 'domestic_violence_act',
    code: '3',
    titleBn: 'পারিবারিক সহিংসতা (প্রতিরোধ ও সুরক্ষা) আইন, ২০১০',
    titleEn: 'Domestic Violence (Prevention & Protection) Act, 2010',
    spokenSummaryBn:
      'পারিবারিক সহিংসতা প্রতিরোধ আইন ২০১০ অনুযায়ী, শারীরিক, মানসিক, যৌন বা আর্থিক নির্যাতনের শিকার নারী ও শিশুরা অবিলম্বে আদালতের সুরক্ষা আদেশ, অন্তর্বর্তীকালীন নিরাপদ আশ্রয় এবং চিকিৎসা সহায়তা দাবি করতে পারেন। জরুরি সহায়তার জন্য মোবাইল ফোন থেকে ১০৯ অথবা ৯৯৯-এ তাৎক্ষণিক কল করুন।',
    spokenSummaryEn:
      'Under the Domestic Violence Act 2010, victims of physical, emotional, or economic domestic abuse can petition the magistrate for immediate interim protection orders, safe residence rights, and medical compensation. In immediate danger, dial 109 or 999 from your phone.',
    statute: 'Act No. 58 of 2010',
  },
  {
    key: 'labour_act',
    code: '4',
    titleBn: 'বাংলাদেশ শ্রম আইন, ২০০৬',
    titleEn: 'Bangladesh Labour Act, 2006',
    spokenSummaryBn:
      'বাংলাদেশ শ্রম আইন ২০০৬ অনুযায়ী, যেকোনো শ্রমিককে অন্যায়ভাবে বরখাস্ত করা হলে কিংবা বকেয়া বেতন ও গ্র্যাচুইটি আটকে রাখা হলে, শ্রম আদালতে মামলা দায়ের করা যায়। বিনা নোটিশে বরখাস্তের ক্ষেত্রে ক্ষতিপূরণ এবং মাতৃকালীন সুবিধা আইনত বাধ্যতামূলক।',
    spokenSummaryEn:
      'Under the Bangladesh Labour Act 2006, industrial and formal workers are protected against wrongful termination, unlawful wage withholding, and denial of maternity or provident benefits, with enforceable recourse in the specialized Labour Courts.',
    statute: 'Act No. XLII of 2006',
  },
];

export const IVR_SPOKEN_SCRIPTS = {
  welcome: {
    bn: 'জুরিসকানেক্ট আইনি সহায়তা সেবায় আপনাকে স্বাগতম। বাংলা ভাষার জন্য এক চাপুন। ইংরেজি ভাষার জন্য দুই চাপুন।',
    en: 'Welcome to JurisConnect Legal Aid Service. Press 1 for Bengali. Press 2 for English.',
  },
  langSelectedBn: 'আপনি বাংলা ভাষা নির্বাচন করেছেন। এখন আপনি কোন সেবা নিতে চান তা নির্বাচন করুন।',
  langSelectedEn: 'You have selected English. Please choose the service you need.',
  mainMenu: {
    bn: 'আপনি কোন সেবা নিতে চান? নতুন আইনি সহায়তার আবেদনের জন্য এক চাপুন। পূর্বের আবেদনের অবস্থা জানতে দুই চাপুন। আইনি তথ্য জানতে তিন চাপুন। একজন প্রতিনিধির সঙ্গে কথা বলতে চার চাপুন। জরুরি সহায়তার নির্দেশনা পেতে পাঁচ চাপুন। পুনরায় শুনতে স্টার চাপুন। কল শেষ করতে হ্যাশ বা লাল বাটন চাপুন।',
    en: 'Which service do you need? Press 1 to apply for new legal aid. Press 2 to check your previous application status. Press 3 for legal information. Press 4 for representative contact guidance. Press 5 for emergency guidance. Press star to replay, or hash to end call.',
  },
  // Step 4: 7 Guided Questions (One at a time)
  applyStepName: {
    bn: 'প্রশ্ন ১: আপনার সম্পূর্ণ নাম বলুন বা লিখুন এবং পরবর্তী ধাপে যেতে এগিয়ে যান বাটন চাপুন। পূর্বের মেনুতে ফিরতে ০ চাপুন।',
    en: 'Question 1: Please enter or speak your full name, then press Next. Press 0 to go back.',
  },
  applyStepPhone: {
    bn: 'প্রশ্ন ২: আপনার ১১ ডিজিটের মোবাইল নম্বর কীপ্যাডে চাপুন এবং কল বা পরবর্তী বাটন চাপুন। যেমন ০১ থেকে শুরু করে ১১ সংখ্যা। আগের প্রশ্নে ফিরতে স্টার বা ব্যাক চাপুন।',
    en: 'Question 2: Please enter your 11-digit mobile number on the keypad and press Next or Call.',
  },
  applyStepDistrict: {
    bn: 'প্রশ্ন ৩: আপনার জেলা নির্বাচন করুন। ঢাকার জন্য ১, চট্টগ্রামের জন্য ২, সিলেটের জন্য ৩, রাজশাহীর জন্য ৪ এবং খুলনার জন্য ৫ চাপুন।',
    en: 'Question 3: Select your district. Press 1 for Dhaka, 2 for Chattogram, 3 for Sylhet, 4 for Rajshahi, or 5 for Khulna.',
  },
  applyStepUpazila: {
    bn: 'প্রশ্ন ৪: আপনার উপজেলার নাম বলুন বা লিখুন, তারপর পরবর্তী বাটনে চাপুন।',
    en: 'Question 4: Please enter or speak your Upazila name, then press Next.',
  },
  applyStepUnion: {
    bn: 'প্রশ্ন ৫: আপনার ইউনিয়ন বা এলাকার নাম বলুন বা লিখুন, তারপর পরবর্তী বাটনে চাপুন।',
    en: 'Question 5: Please enter or speak your Union or local area name, then press Next.',
  },
  applyStepCategory: {
    bn: 'প্রশ্ন ৬: আপনি কোন ধরনের আইনি সহায়তা চান? পারিবারিক ও ভরণপোষণের জন্য ১ চাপুন। পারিবারিক সহিংসতা সুরক্ষার জন্য ২ চাপুন। জমিজমা ও সম্পত্তির জন্য ৩ চাপুন। শ্রম ও বকেয়া বেতনের জন্য ৪ চাপুন।',
    en: 'Question 6: What kind of legal aid do you need? Press 1 for Family and Maintenance, 2 for Domestic Violence Protection, 3 for Land and Property, or 4 for Labor and Wages.',
  },
  applyStepDescription: {
    bn: 'প্রশ্ন ৭: আপনার সমস্যাটি সংক্ষেপে বলুন বা লিখুন। কমপক্ষে ১০ অক্ষরের বিবরণ দিয়ে পরবর্তী বাটনে চাপুন।',
    en: 'Question 7: Briefly describe your legal issue (at least 10 characters), then press Next to review.',
  },
  validationInvalidName: {
    bn: 'দুঃখিত, অনুগ্রহ করে সঠিক পূর্ণ নাম প্রদান করুন। প্রশ্ন ১: আপনার সম্পূর্ণ নাম বলুন বা লিখুন।',
    en: 'Please provide a valid full name. Question 1: Enter or speak your full name.',
  },
  validationInvalidPhone: {
    bn: 'দুঃখিত, মোবাইল নম্বরটি সঠিক নয়। অনুগ্রহ করে ১১ ডিজিটের সঠিক বাংলাদেশি মোবাইল নম্বর দিন, যেমন ০১৭...।',
    en: 'Invalid mobile number. Please enter an 11-digit Bangladesh mobile number starting with 01.',
  },
  validationInvalidText: {
    bn: 'দুঃখিত, তথ্যটি অসম্পূর্ণ। অনুগ্রহ করে সঠিক তথ্য লিখুন বা বলুন।',
    en: 'Input is too short or incomplete. Please provide valid details.',
  },
  applyStepReview: {
    bn: (data: {
      name: string;
      phone: string;
      district: string;
      upazila: string;
      union: string;
      categoryLabel: string;
      description: string;
    }) =>
      `আপনার দেওয়া তথ্যগুলো শুনুন। আপনার নাম ${data.name}। আপনার মোবাইল নম্বর ${data.phone.split('').join(' ')}। আপনার জেলা ${data.district}, উপজেলা ${data.upazila}, এলাকা ${data.union}। আইনি বিষয় ${data.categoryLabel}। আপনার সমস্যার বিবরণ: ${data.description}। আপনি কি এই আবেদন জমা দিতে চান? জমা দিতে ১ চাপুন। পরিবর্তন করতে ২ চাপুন। বাতিল করতে ৩ চাপুন।`,
    en: (data: {
      name: string;
      phone: string;
      district: string;
      upazila: string;
      union: string;
      categoryLabel: string;
      description: string;
    }) =>
      `Please review your details. Name: ${data.name}. Mobile: ${data.phone.split('').join(' ')}. District: ${data.district}, Upazila: ${data.upazila}, Area: ${data.union}. Category: ${data.categoryLabel}. Summary: ${data.description}. Do you want to submit this application? Press 1 to submit, 2 to edit, or 3 to cancel.`,
  },
  applyAuthRequired: {
    bn: 'আবেদনটি মূল সার্ভারে জমা দেওয়ার জন্য অনুগ্রহ করে সাইন ইন করুন। আপনার তথ্য সংরক্ষিত আছে। সাইন ইন সম্পন্ন হলে আবার ১ চাপুন।',
    en: 'Please sign in to submit your application to the live database. Your entered details are preserved. Press 1 after signing in.',
  },
  applySubmissionError: {
    bn: 'দুঃখিত, সার্ভার সমস্যার কারণে এই মুহূর্তে আবেদনটি জমা দেওয়া যায়নি। আবার চেষ্টা করতে ১ চাপুন, অথবা প্রধান মেনুতে ফিরতে ০ চাপুন।',
    en: 'Sorry, we could not submit your application due to a server error. Press 1 to retry, or 0 for the main menu.',
  },
  applySubmitted: {
    bn: (caseNo: string) =>
      `ধন্যবাদ। আপনার আইনি সহায়তার আবেদনটি সফলভাবে জমা হয়েছে। আপনার আবেদন নম্বর হলো ${caseNo.split('').join(' ')}। অনুগ্রহ করে নম্বরটি সংরক্ষণ করুন। পুনরায় শুনতে স্টার চাপুন, প্রধান মেনুতে ফিরতে ০ চাপুন।`,
    en: (caseNo: string) =>
      `Thank you. Your legal aid application has been submitted successfully. Your official application ID is ${caseNo.split('').join(' ')}. Please save this number. Press star to replay, or 0 for the main menu.`,
  },
  trackPrompt: {
    bn: 'আপনার আবেদনের অবস্থা জানতে কীপ্যাডে আবেদন নম্বর প্রদান করুন এবং কল বা খুঁজুন বাটন চাপুন।',
    en: 'To check your application status, enter your application ID and press Call or Lookup.',
  },
  trackResultFound: {
    bn: (caseNo: string, district: string, status: string) =>
      `আপনার আবেদন নম্বর ${caseNo}-এর তথ্য পাওয়া গেছে। জেলা ${district} এবং বর্তমান অবস্থা: ${status}। নিরাপত্তার স্বার্থে ব্যক্তিগত তথ্য গোপন রাখা হয়েছে। প্রধান মেনুতে ফিরতে ০ চাপুন।`,
    en: (caseNo: string, district: string, status: string) =>
      `Application ${caseNo} found. District: ${district}. Current status: ${status}. Personal details are protected for privacy. Press 0 for main menu.`,
  },
  trackResultNotFound: {
    bn: 'দুঃখিত, এই আবেদন নম্বরে কোনো তথ্য পাওয়া যায়নি। সঠিক নম্বর দিয়ে আবার চেষ্টা করুন অথবা ০ চেপে প্রধান মেনুতে ফিরুন।',
    en: 'Sorry, no application record was found with that ID. Please check the number and try again, or press 0 for main menu.',
  },
  trackError: {
    bn: 'দুঃখিত, এই মুহূর্তে সার্ভার থেকে আবেদনের অবস্থা যাচাই করা সম্ভব হচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    en: 'Unable to reach the tracking server right now. Please try again shortly.',
  },
  legalInfoMenu: {
    bn: 'আইনি তথ্য বিভাগ। আইনগত সহায়তা আইন ২০০০ জানতে ১ চাপুন। পারিবারিক আদালত আইন ২০২৩ জানতে ২ চাপুন। পারিবারিক সহিংসতা প্রতিরোধ আইন ২০১০ জানতে ৩ চাপুন। বাংলাদেশ শ্রম আইন ২০০৬ জানতে ৪ চাপুন। প্রধান মেনুতে ফিরতে ০ চাপুন।',
    en: 'Legal Information Menu. Press 1 for Legal Aid Services Act 2000. Press 2 for Family Courts Act 2023. Press 3 for Domestic Violence Protection Act 2010. Press 4 for Bangladesh Labour Act 2006. Press 0 for main menu.',
  },
  representativeGuidance: {
    bn: 'সতর্কীকরণ: এটি একটি ব্রাউজার ভিত্তিক সিমুলেশন, তাই এই মুহূর্তে সরাসরি কোনো মানব প্রতিনিধি কলের সাথে যুক্ত নন। সরাসরি জেলা লিগ্যাল এইড কর্মকর্তার সাথে কথা বলতে সরকারি কর্মদিবস রোববার থেকে বৃহস্পতিবার সকাল ৯টা থেকে বিকাল ৫টার মধ্যে আপনার জেলার জজ কোর্ট প্রাঙ্গণের লিগ্যাল এইড অফিসে যোগাযোগ করুন অথবা আপনার মোবাইল ফোন থেকে ১৬৬৯৯ নম্বরে কল করুন। প্রধান মেনুতে ফিরতে ০ চাপুন।',
    en: 'Notice: This is a browser simulator, so no live human representative is currently connected to this call. To reach an actual District Legal Aid Officer, please visit your District Judge Court Legal Aid Office Sunday to Thursday from 9 AM to 5 PM, or dial 16699 from your mobile phone. Press 0 for main menu.',
  },
  emergencyHelplines: {
    bn: 'জরুরি সহায়তার নির্দেশনা: এটি একটি ওয়েব সিমুলেটর, এখান থেকে স্বয়ংক্রিয়ভাবে জরুরি কল যাবে না। আপনি যদি তাৎক্ষণিক বিপদে থাকেন, তবে অনুগ্রহ করে এখনই আপনার আসল মোবাইল ফোন থেকে জাতীয় জরুরি সেবা ৯৯৯ অথবা নারী ও শিশু নির্যাতন প্রতিরোধ হেল্পলাইন ১০৯ অথবা জাতীয় আইনি সহায়তা কল সেন্টার ১৬৬৯৯ নম্বরে সরাসরি কল করুন। প্রধান মেনুতে ফিরতে ০ চাপুন।',
    en: 'Emergency Guidance: This web simulator does not place live calls to emergency services. If you are in immediate danger, please dial 999 for National Emergency Service, 109 for Women and Children Abuse Prevention, or 16699 for National Legal Aid directly from your real phone. Press 0 for main menu.',
  },
  goodbye: {
    bn: 'জুরিসকানেক্ট আইনি সহায়তা সেবায় কল করার জন্য ধন্যবাদ। ভালো থাকুন।',
    en: 'Thank you for calling JurisConnect Legal Aid Service. Goodbye.',
  },
};
