import React, { useEffect, useState, useRef } from 'react';
import {
  PhoneCall,
  X,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldAlert,
  Delete,
  Signal,
  BatteryCharging,
  Volume2,
  VolumeX,
  RotateCcw,
  Pause,
  Play,
  Copy,
  Check,
  Radio,
  Headphones,
  LifeBuoy,
  Mic,
  MicOff,
  AlertTriangle,
  LogIn,
} from 'lucide-react';
import { BANGLADESH_DISTRICTS, CATEGORY_LABELS, STATUS_LABELS, t } from '../i18n';
import type { LanguageCode, LegalCategory, UserPublic } from '../types';
import { createLegalCase, lookupPublicCaseStatus } from '../services/legalBdService';
import { fireCelebrationConfetti } from '../utils/confetti';
import {
  voiceIvrEngine,
  type TranscriptEntry,
  type SpeechState,
  type VoiceDiagnostics,
} from '../utils/voiceIvrEngine';
import { IVR_LEGAL_TOPICS, IVR_SPOKEN_SCRIPTS } from '../data/ivrLegalCorpus';
import { TELEPHONY_IVR_SPEC } from '../utils/telephonyIvrConfig';

interface UssdHelplineModalProps {
  open: boolean;
  initialMode: 'ussd' | 'helpline';
  lang: LanguageCode;
  user: UserPublic | null;
  lowBandwidth: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onCaseCreated: (caseNumber: string) => void;
}

type IvrCallStep =
  | 'dialer'
  | 'welcome'
  | 'main_menu'
  | 'apply_name'
  | 'apply_phone'
  | 'apply_district'
  | 'apply_upazila'
  | 'apply_union'
  | 'apply_category'
  | 'apply_description'
  | 'apply_review'
  | 'apply_submitting'
  | 'apply_auth_required'
  | 'apply_error'
  | 'apply_success'
  | 'track_prompt'
  | 'track_result'
  | 'legal_info_menu'
  | 'legal_info_reading'
  | 'representative'
  | 'emergency'
  | 'ended';

type InteractionStatus =
  | 'Idle'
  | 'Dialing'
  | 'Connected'
  | 'Speaking'
  | 'Waiting for Keypad Input'
  | 'Listening (Mic Active)'
  | 'Processing'
  | 'Successful Submission'
  | 'Error'
  | 'Call Ended';

const KEYPAD_BUTTONS = [
  { key: '1', sub: '' },
  { key: '2', sub: 'ABC' },
  { key: '3', sub: 'DEF' },
  { key: '4', sub: 'GHI' },
  { key: '5', sub: 'JKL' },
  { key: '6', sub: 'MNO' },
  { key: '7', sub: 'PQRS' },
  { key: '8', sub: 'TUV' },
  { key: '9', sub: 'WXYZ' },
  { key: '*', sub: 'REPLAY' },
  { key: '0', sub: 'BACK' },
  { key: '#', sub: 'END' },
];

export const UssdHelplineModal: React.FC<UssdHelplineModalProps> = ({
  open,
  initialMode,
  lang,
  user,
  lowBandwidth,
  onClose,
  onRequireAuth,
  onCaseCreated,
}) => {
  const [mode, setMode] = useState<'ussd' | 'helpline'>(initialMode);
  const [ivrStep, setIvrStep] = useState<IvrCallStep>('dialer');
  const [ivrLang, setIvrLang] = useState<'bn' | 'en'>('bn');
  const [dialBuffer, setDialBuffer] = useState(initialMode === 'helpline' ? '16699' : '*16699#');
  const [ussdNotice, setUssdNotice] = useState<string | null>(null);
  const [callSeconds, setCallSeconds] = useState(0);

  // Voice Engine & Diagnostics
  const [speechState, setSpeechState] = useState<SpeechState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1.0);
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [diagnostics, setDiagnostics] = useState<VoiceDiagnostics>(() => voiceIvrEngine.getDiagnostics('bn'));
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [copiedTranscript, setCopiedTranscript] = useState(false);

  // IVR 7-Question Guided Application Draft
  const [ivrName, setIvrName] = useState<string>(user?.displayName || '');
  const [ivrPhone, setIvrPhone] = useState<string>('');
  const [ivrDistrict, setIvrDistrict] = useState<string>(user?.district || 'Dhaka');
  const [ivrUpazila, setIvrUpazila] = useState<string>('');
  const [ivrUnion, setIvrUnion] = useState<string>('');
  const [ivrCategory, setIvrCategory] = useState<LegalCategory>('family_maintenance');
  const [ivrDescription, setIvrDescription] = useState<string>('');
  const [ivrSubmitError, setIvrSubmitError] = useState<string | null>(null);

  // Tracking state
  const [trackQuery, setTrackQuery] = useState('LBD-2026-1042');
  const [trackResult, setTrackResult] = useState<{
    caseNumber: string;
    district: string;
    status: string;
    verified: boolean;
  } | null>(null);
  const [trackSearching, setTrackSearching] = useState(false);

  // Legal Information Subtopic
  const [activeLegalTopic, setActiveLegalTopic] = useState<(typeof IVR_LEGAL_TOPICS)[0] | null>(null);

  // Secondary Quick Direct Form state
  const [callerName, setCallerName] = useState(user?.displayName || '');
  const [district, setDistrict] = useState(user?.district || 'Dhaka');
  const [category, setCategory] = useState<LegalCategory>('family_maintenance');
  const [summary, setSummary] = useState('');
  const [emergency, setEmergency] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdCaseNo, setCreatedCaseNo] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef<boolean>(false);

  // Subscribe to voice engine updates
  useEffect(() => {
    const unsubState = voiceIvrEngine.subscribeState((st) => {
      setSpeechState(st);
      setDiagnostics(voiceIvrEngine.getDiagnostics(ivrLang));
    });
    const unsubTranscript = voiceIvrEngine.subscribeTranscript((tr) => setTranscript(tr));
    setIsMuted(voiceIvrEngine.getMuted());
    setVolume(voiceIvrEngine.getVolume());
    setDiagnostics(voiceIvrEngine.getDiagnostics(ivrLang));
    return () => {
      unsubState();
      unsubTranscript();
      voiceIvrEngine.stop();
    };
  }, [ivrLang]);

  useEffect(() => {
    if (transcriptEndRef.current) {
      transcriptEndRef.current.scrollTop = transcriptEndRef.current.scrollHeight;
    }
  }, [transcript]);

  // Reset & initiate call cleanly on open transitions only (avoids re-render speech duplicates)
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setMode(initialMode);
      setDialBuffer(initialMode === 'helpline' ? '16699' : '*16699#');
      setUssdNotice(null);
      setTrackResult(null);
      setCreatedCaseNo(null);
      setErrorMsg(null);
      setIvrSubmitError(null);
      setEmergency(false);
      setCallSeconds(0);
      setCallerName(user?.displayName || '');
      setIvrName(user?.displayName || '');
      if (user?.district) {
        setDistrict(user.district);
        setIvrDistrict(user.district);
      }
      // Bengali default as mandated
      setIvrLang('bn');
      voiceIvrEngine.clearTranscript();

      if (initialMode === 'helpline') {
        startIvrCall();
      } else {
        voiceIvrEngine.stop();
        setIvrStep('dialer');
      }
    } else if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
      voiceIvrEngine.stop();
      setIsListeningMic(false);
    }
  }, [open, initialMode]);

  // Call duration timer
  useEffect(() => {
    if (!open || ivrStep === 'dialer' || ivrStep === 'ended') return;
    const interval = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [open, ivrStep]);

  if (!open) return null;

  const formatTimer = (sec: number) => {
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const getInteractionStatus = (): InteractionStatus => {
    if (ivrStep === 'dialer') return 'Idle';
    if (ivrStep === 'ended') return 'Call Ended';
    if (isListeningMic) return 'Listening (Mic Active)';
    if (ivrStep === 'apply_submitting' || trackSearching || speechState === 'loading') return 'Processing';
    if (ivrStep === 'apply_success') return 'Successful Submission';
    if (ivrStep === 'apply_error' || ivrStep === 'apply_auth_required') return 'Error';
    if (speechState === 'speaking') return 'Speaking';
    return 'Waiting for Keypad Input';
  };

  const currentSpokenPrompt =
    [...transcript].reverse().find((item) => item.speaker === 'ivr')?.text || '';

  // Step 1: Start Call & Play Welcome Message
  const startIvrCall = () => {
    voiceIvrEngine.stop();
    setMode('helpline');
    setCallSeconds(0);
    setIvrStep('welcome');
    setDialBuffer('16699');
    setUssdNotice(null);
    setCreatedCaseNo(null);
    setIvrSubmitError(null);
    setDiagnostics(voiceIvrEngine.getDiagnostics('bn'));

    voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.welcome.bn, 'bn');
    // Prefetch immediate next prompts for instant menu transitions
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.langSelectedBn, 'bn');
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.mainMenu.bn, 'bn');
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.langSelectedEn, 'en');
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.mainMenu.en, 'en');
  };

  // Step 3: Main Menu
  const goToMainMenu = (targetLang: 'bn' | 'en' = ivrLang) => {
    voiceIvrEngine.stop();
    setIvrStep('main_menu');
    setUssdNotice(null);
    voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.mainMenu[targetLang], targetLang);
    // Prefetch first sub-menu prompts
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.applyStepName[targetLang], targetLang);
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.trackPrompt[targetLang], targetLang);
    voiceIvrEngine.prefetch(IVR_SPOKEN_SCRIPTS.legalInfoMenu[targetLang], targetLang);
  };

  // Guided Application Step Transitions with Spoken Prompts
  const goToApplyStep = (step: IvrCallStep, targetLang: 'bn' | 'en' = ivrLang) => {
    voiceIvrEngine.stop();
    setUssdNotice(null);
    setIvrStep(step);

    switch (step) {
      case 'apply_name':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepName[targetLang], targetLang);
        break;
      case 'apply_phone':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepPhone[targetLang], targetLang);
        break;
      case 'apply_district':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepDistrict[targetLang], targetLang);
        break;
      case 'apply_upazila':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepUpazila[targetLang], targetLang);
        break;
      case 'apply_union':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepUnion[targetLang], targetLang);
        break;
      case 'apply_category':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepCategory[targetLang], targetLang);
        break;
      case 'apply_description':
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyStepDescription[targetLang], targetLang);
        break;
      case 'apply_review': {
        const categoryLabel = CATEGORY_LABELS[ivrCategory][targetLang];
        const reviewText = IVR_SPOKEN_SCRIPTS.applyStepReview[targetLang]({
          name: ivrName.trim(),
          phone: ivrPhone.trim(),
          district: ivrDistrict,
          upazila: ivrUpazila.trim(),
          union: ivrUnion.trim(),
          categoryLabel,
          description: ivrDescription.trim(),
        });
        voiceIvrEngine.speak(reviewText, targetLang);
        break;
      }
      default:
        break;
    }
  };

  // Validate and advance free-text/numeric guided application steps
  const handleAdvanceGuidedStep = () => {
    setUssdNotice(null);
    if (ivrStep === 'apply_name') {
      if (ivrName.trim().length < 2) {
        setUssdNotice(t(ivrLang, 'Enter valid full name.', 'সঠিক পূর্ণ নাম লিখুন।'));
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.validationInvalidName[ivrLang], ivrLang);
        return;
      }
      goToApplyStep('apply_phone');
    } else if (ivrStep === 'apply_phone') {
      const cleanedPhone = ivrPhone.replace(/\D/g, '');
      if (!/^01[3-9]\d{8}$/.test(cleanedPhone)) {
        setUssdNotice(t(ivrLang, 'Enter 11-digit mobile (01XXXXXXXXX).', '১১ ডিজিটের মোবাইল নম্বর দিন (01...)।'));
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.validationInvalidPhone[ivrLang], ivrLang);
        return;
      }
      setIvrPhone(cleanedPhone);
      goToApplyStep('apply_district');
    } else if (ivrStep === 'apply_upazila') {
      if (ivrUpazila.trim().length < 2) {
        setUssdNotice(t(ivrLang, 'Enter valid Upazila name.', 'উপজেলার নাম লিখুন।'));
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.validationInvalidText[ivrLang], ivrLang);
        return;
      }
      goToApplyStep('apply_union');
    } else if (ivrStep === 'apply_union') {
      if (ivrUnion.trim().length < 2) {
        setUssdNotice(t(ivrLang, 'Enter valid Union / Area name.', 'ইউনিয়ন বা এলাকার নাম লিখুন।'));
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.validationInvalidText[ivrLang], ivrLang);
        return;
      }
      goToApplyStep('apply_category');
    } else if (ivrStep === 'apply_description') {
      if (ivrDescription.trim().length < 10) {
        setUssdNotice(t(ivrLang, 'Describe issue (min 10 chars).', 'সমস্যার বিবরণ লিখুন (কমপক্ষে ১০ অক্ষর)।'));
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.validationInvalidText[ivrLang], ivrLang);
        return;
      }
      goToApplyStep('apply_review');
    }
  };

  // Go back to previous guided question
  const handleBackGuidedStep = () => {
    switch (ivrStep) {
      case 'apply_name':
        goToMainMenu();
        break;
      case 'apply_phone':
        goToApplyStep('apply_name');
        break;
      case 'apply_district':
        goToApplyStep('apply_phone');
        break;
      case 'apply_upazila':
        goToApplyStep('apply_district');
        break;
      case 'apply_union':
        goToApplyStep('apply_upazila');
        break;
      case 'apply_category':
        goToApplyStep('apply_union');
        break;
      case 'apply_description':
        goToApplyStep('apply_category');
        break;
      case 'apply_review':
        goToApplyStep('apply_description');
        break;
      default:
        goToMainMenu();
        break;
    }
  };

  // Optional Browser Speech Recognition (strictly user-triggered, never faked)
  const handleToggleMicInput = (targetField: 'name' | 'upazila' | 'union' | 'description') => {
    if (isListeningMic) {
      voiceIvrEngine.stopListening();
      setIsListeningMic(false);
      return;
    }
    if (!voiceIvrEngine.isSpeechRecognitionSupported()) {
      setUssdNotice(
        t(
          ivrLang,
          'Microphone speech input unsupported in this browser. Please type instead.',
          'এই ব্রাউজারে মাইক্রোফোন ভয়েস টাইপিং সমর্থিত নয়। অনুগ্রহ করে লিখুন।'
        )
      );
      return;
    }

    setIsListeningMic(true);
    setUssdNotice(null);
    voiceIvrEngine.startListening(ivrLang, {
      onResult: (spokenText) => {
        voiceIvrEngine.addTranscriptEntry('user', `[Mic Speech] ${spokenText}`, ivrLang);
        if (targetField === 'name') setIvrName(spokenText);
        if (targetField === 'upazila') setIvrUpazila(spokenText);
        if (targetField === 'union') setIvrUnion(spokenText);
        if (targetField === 'description') setIvrDescription(spokenText);
      },
      onError: (err) => {
        setUssdNotice(
          t(
            ivrLang,
            `Microphone notice: ${err}. You can type directly.`,
            `মাইক্রোফোন ত্রুটি (${err})। অনুগ্রহ করে টাইপ করে দিন।`
          )
        );
      },
      onEnd: () => {
        setIsListeningMic(false);
      },
    });
  };

  /**
   * Synchronized Keypad State Machine
   */
  const handlePhysicalKey = (key: string) => {
    // Immediate cancellation of outdated speech before processing action
    voiceIvrEngine.stop();
    setIsListeningMic(false);
    setUssdNotice(null);

    if (ivrStep === 'dialer') {
      if (key === '#') {
        handlePhoneCallButton();
      } else {
        setDialBuffer((prev) => (prev.length < 16 ? `${prev}${key}` : prev));
      }
      return;
    }

    // Record keypad press in transcript
    voiceIvrEngine.addTranscriptEntry('user', `[Keypad ${key}]`, ivrLang);

    // Global '#' -> End Call
    if (key === '#') {
      endCall();
      return;
    }

    // Global '*' -> Replay current prompt
    if (key === '*') {
      voiceIvrEngine.replay();
      return;
    }

    // Step 2: Language Selection
    if (ivrStep === 'welcome') {
      if (key === '1') {
        setIvrLang('bn');
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.langSelectedBn, 'bn', {
          onEnd: () => goToMainMenu('bn'),
        });
      } else if (key === '2') {
        setIvrLang('en');
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.langSelectedEn, 'en', {
          onEnd: () => goToMainMenu('en'),
        });
      } else {
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.welcome.bn, 'bn');
      }
      return;
    }

    // Step 3: Main Menu
    if (ivrStep === 'main_menu') {
      switch (key) {
        case '1':
          goToApplyStep('apply_name', ivrLang);
          break;
        case '2':
          setIvrStep('track_prompt');
          voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.trackPrompt[ivrLang], ivrLang);
          break;
        case '3':
          setIvrStep('legal_info_menu');
          voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.legalInfoMenu[ivrLang], ivrLang);
          break;
        case '4':
          setIvrStep('representative');
          voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.representativeGuidance[ivrLang], ivrLang);
          break;
        case '5':
          setIvrStep('emergency');
          voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.emergencyHelplines[ivrLang], ivrLang);
          break;
        default:
          voiceIvrEngine.speak(
            ivrLang === 'bn'
              ? 'ভুল বোতাম। অনুগ্রহ করে ১ থেকে ৫ এর মধ্যে যেকোনো একটি সংখ্যা চাপুন।'
              : 'Invalid key. Please press 1 to 5.',
            ivrLang
          );
          break;
      }
      return;
    }

    // Guided Application Step: Mobile Phone accepts 0-9 keypad directly!
    if (ivrStep === 'apply_phone') {
      if (/[0-9]/.test(key)) {
        setIvrPhone((prev) => (prev.length < 11 ? `${prev}${key}` : prev));
      }
      return;
    }

    // Text steps: '0' goes back
    if (ivrStep === 'apply_name' || ivrStep === 'apply_upazila' || ivrStep === 'apply_union' || ivrStep === 'apply_description') {
      if (key === '0') {
        handleBackGuidedStep();
      }
      return;
    }

    // Step 4c: District selection (1-5 or 0 back)
    if (ivrStep === 'apply_district') {
      if (key === '0') {
        handleBackGuidedStep();
        return;
      }
      const districtMap: Record<string, string> = {
        '1': 'Dhaka',
        '2': 'Chattogram',
        '3': 'Sylhet',
        '4': 'Rajshahi',
        '5': 'Khulna',
      };
      if (districtMap[key]) {
        setIvrDistrict(districtMap[key]);
        goToApplyStep('apply_upazila', ivrLang);
      } else {
        voiceIvrEngine.speak(
          ivrLang === 'bn' ? 'জেলা বাছাই করতে ১ থেকে ৫ চাপুন, অথবা পেছনে ফিরতে ০ চাপুন।' : 'Press 1 to 5 for district, or 0 to go back.',
          ivrLang
        );
      }
      return;
    }

    // Step 4f: Category selection (1-4 or 0 back)
    if (ivrStep === 'apply_category') {
      if (key === '0') {
        handleBackGuidedStep();
        return;
      }
      const catMap: Record<string, LegalCategory> = {
        '1': 'family_maintenance',
        '2': 'domestic_violence',
        '3': 'land_property',
        '4': 'labor_wages',
      };
      if (catMap[key]) {
        const chosenCat = catMap[key];
        setIvrCategory(chosenCat);
        if (chosenCat === 'domestic_violence') setEmergency(true);
        goToApplyStep('apply_description', ivrLang);
      } else {
        voiceIvrEngine.speak(
          ivrLang === 'bn' ? 'বিষয় বাছাই করতে ১ থেকে ৪ চাপুন, অথবা ০ চেপে পেছনে ফিরুন।' : 'Press 1 to 4 for legal category, or 0 to go back.',
          ivrLang
        );
      }
      return;
    }

    // Step 5: Confirmation / Review
    if (ivrStep === 'apply_review') {
      if (key === '1') {
        handleIvrCaseSubmission();
      } else if (key === '2') {
        goToApplyStep('apply_name', ivrLang);
      } else if (key === '3' || key === '0') {
        goToMainMenu(ivrLang);
      } else {
        voiceIvrEngine.speak(
          ivrLang === 'bn' ? 'জমা দিতে ১, পরিবর্তন করতে ২ অথবা বাতিল করতে ৩ চাপুন।' : 'Press 1 to submit, 2 to edit, or 3 to cancel.',
          ivrLang
        );
      }
      return;
    }

    // Auth required or error recovery
    if (ivrStep === 'apply_auth_required' || ivrStep === 'apply_error') {
      if (key === '1') {
        handleIvrCaseSubmission();
      } else if (key === '0') {
        goToMainMenu(ivrLang);
      }
      return;
    }

    // Step 6: Tracking keypad input
    if (ivrStep === 'track_prompt') {
      if (key === '0' && trackQuery.length === 0) {
        goToMainMenu(ivrLang);
        return;
      }
      if (/[0-9]/.test(key)) {
        setTrackQuery((prev) => (prev.length < 18 ? `${prev}${key}` : prev));
      }
      return;
    }

    // Step 7: Legal Information menu
    if (ivrStep === 'legal_info_menu') {
      if (key === '0') {
        goToMainMenu(ivrLang);
        return;
      }
      const topic = IVR_LEGAL_TOPICS.find((t) => t.code === key);
      if (topic) {
        setActiveLegalTopic(topic);
        setIvrStep('legal_info_reading');
        const readingText =
          ivrLang === 'bn'
            ? `${topic.titleBn}। ${topic.spokenSummaryBn} পুনরায় শুনতে স্টার চাপুন অথবা প্রধান মেনুতে ফিরতে ০ চাপুন।`
            : `${topic.titleEn}. ${topic.spokenSummaryEn} Press star to replay or 0 for main menu.`;
        voiceIvrEngine.speak(readingText, ivrLang);
      } else {
        voiceIvrEngine.speak(
          ivrLang === 'bn' ? 'তথ্য শুনতে ১ থেকে ৪ চাপুন, অথবা মেনুতে ফিরতে ০ চাপুন।' : 'Press 1 to 4 to listen, or 0 for main menu.',
          ivrLang
        );
      }
      return;
    }

    // Return to Main Menu via '0' on terminal info screens
    if (
      key === '0' &&
      (ivrStep === 'apply_success' ||
        ivrStep === 'track_result' ||
        ivrStep === 'legal_info_reading' ||
        ivrStep === 'representative' ||
        ivrStep === 'emergency')
    ) {
      goToMainMenu(ivrLang);
    }
  };

  /**
   * Step 5: Honest Real Backend Submission (Never generates fake confirmation IDs)
   */
  const handleIvrCaseSubmission = async () => {
    setIvrSubmitError(null);
    if (!user) {
      setIvrStep('apply_auth_required');
      voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applyAuthRequired[ivrLang], ivrLang);
      return;
    }

    setIvrStep('apply_submitting');
    voiceIvrEngine.speak(
      ivrLang === 'bn'
        ? 'অনুগ্রহ করে অপেক্ষা করুন, আপনার আবেদনটি মূল ডাটাবেসে পাঠানো হচ্ছে।'
        : 'Please wait, submitting your application to the live database.',
      ivrLang
    );

    try {
      const result = await createLegalCase(
        {
          citizenName: ivrName.trim() || user.displayName,
          safeContactNote: `IVR Mobile: ${ivrPhone.trim()} · Area: ${ivrUnion.trim()}`,
          consentGiven: true,
          channel: 'helpline_16699',
          district: ivrDistrict,
          upazila: ivrUpazila.trim() || `${ivrDistrict} Sadar`,
          category: ivrCategory,
          title: `16699 Voice IVR: ${CATEGORY_LABELS[ivrCategory].en}`,
          description: `${ivrDescription.trim()} (Union/Area: ${ivrUnion.trim()}, Contact: ${ivrPhone.trim()})`,
          priority: emergency || ivrCategory === 'domestic_violence' ? 'critical' : 'high',
          emergencyFlag: emergency || ivrCategory === 'domestic_violence',
          submittedDocs: [],
          requiredDocs: [
            'National ID (NID) / Birth Certificate',
            'Income Certificate / Union Parishad Document',
          ],
        },
        user
      );

      setCreatedCaseNo(result.caseNumber);
      setIvrStep('apply_success');
      fireCelebrationConfetti(lowBandwidth);
      onCaseCreated(result.caseNumber);

      voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applySubmitted[ivrLang](result.caseNumber), ivrLang, {
        rate: 0.88,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Database submission failed.';
      setIvrSubmitError(msg);
      setIvrStep('apply_error');
      voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.applySubmissionError[ivrLang], ivrLang);
    }
  };

  /**
   * Step 6: Real Backend Tracking Lookup (Privacy-Preserving Public Status Only)
   */
  const handleIvrTrackLookup = async () => {
    if (!trackQuery.trim()) return;
    setTrackSearching(true);
    setTrackResult(null);

    voiceIvrEngine.speak(
      ivrLang === 'bn'
        ? `আবেদন নম্বর ${trackQuery} যাচাই করা হচ্ছে।`
        : `Checking status for application ${trackQuery}.`,
      ivrLang
    );

    try {
      const res = await lookupPublicCaseStatus(trackQuery.trim());
      if (res) {
        const statusLabel = STATUS_LABELS[res.status]?.[ivrLang] || res.status;
        setTrackResult({
          caseNumber: res.caseNumber,
          district: res.district,
          status: statusLabel,
          verified: true,
        });
        setIvrStep('track_result');
        voiceIvrEngine.speak(
          IVR_SPOKEN_SCRIPTS.trackResultFound[ivrLang](res.caseNumber, res.district, statusLabel),
          ivrLang
        );
      } else {
        setTrackResult({
          caseNumber: trackQuery,
          district: '-',
          status: ivrLang === 'bn' ? 'তথ্য পাওয়া যায়নি' : 'Not Found',
          verified: false,
        });
        setIvrStep('track_result');
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.trackResultNotFound[ivrLang], ivrLang);
      }
    } catch {
      setTrackResult({
        caseNumber: trackQuery,
        district: '-',
        status: ivrLang === 'bn' ? 'সার্ভার ত্রুটি' : 'Lookup Error',
        verified: false,
      });
      setIvrStep('track_result');
      voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.trackError[ivrLang], ivrLang);
    } finally {
      setTrackSearching(false);
    }
  };

  /**
   * Green CALL Button Action
   */
  const handlePhoneCallButton = () => {
    setUssdNotice(null);

    if (ivrStep === 'dialer') {
      const code = dialBuffer.trim();
      if (code === '16699' || (code.includes('16699') && !code.startsWith('*'))) {
        startIvrCall();
      } else if (code === '*16699#' || code.startsWith('*16699')) {
        setMode('ussd');
        setIvrStep('main_menu');
        voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.mainMenu[ivrLang], ivrLang);
      } else {
        setUssdNotice(
          t(
            lang,
            'Dial 16699 (Voice IVR) or *16699# (USSD) and press CALL.',
            'ভয়েস আইভিআরের জন্য 16699 বা *16699# ডায়াল করে CALL চাপুন।'
          )
        );
      }
      return;
    }

    if (ivrStep === 'track_prompt') {
      handleIvrTrackLookup();
      return;
    }

    if (
      ivrStep === 'apply_name' ||
      ivrStep === 'apply_phone' ||
      ivrStep === 'apply_upazila' ||
      ivrStep === 'apply_union' ||
      ivrStep === 'apply_description'
    ) {
      handleAdvanceGuidedStep();
      return;
    }
  };

  /**
   * Step 10: End Call (Stops speech immediately, clears temporary session state, says goodbye)
   */
  const endCall = () => {
    voiceIvrEngine.stop();
    setIsListeningMic(false);
    setIvrStep('ended');
    // Clear temporary draft state
    setIvrPhone('');
    setIvrUpazila('');
    setIvrUnion('');
    setIvrDescription('');
    setIvrSubmitError(null);

    voiceIvrEngine.speak(IVR_SPOKEN_SCRIPTS.goodbye[ivrLang], ivrLang, {
      onEnd: () => {
        setTimeout(() => {
          setIvrStep((curr) => (curr === 'ended' ? 'dialer' : curr));
          setDialBuffer('16699');
        }, 1200);
      },
    });
  };

  const handleBackspace = () => {
    if (ivrStep === 'dialer') {
      setDialBuffer((prev) => prev.slice(0, -1));
    } else if (ivrStep === 'track_prompt') {
      setTrackQuery((prev) => prev.slice(0, -1));
    } else if (ivrStep === 'apply_phone') {
      setIvrPhone((prev) => prev.slice(0, -1));
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    voiceIvrEngine.setMuted(next);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    voiceIvrEngine.setVolume(val);
  };

  const togglePauseResume = () => {
    if (speechState === 'speaking') {
      voiceIvrEngine.pause();
    } else if (speechState === 'paused') {
      voiceIvrEngine.resume();
    }
  };

  const replayPrompt = () => {
    voiceIvrEngine.replay();
  };

  const copyTranscriptText = () => {
    const txt = transcript
      .map((entry) => `[${entry.timestamp}] ${entry.speaker === 'ivr' ? 'IVR 16699' : 'Citizen'}: ${entry.text}`)
      .join('\n');
    navigator.clipboard.writeText(txt);
    setCopiedTranscript(true);
    setTimeout(() => setCopiedTranscript(false), 2000);
  };

  // Secondary direct form handler
  const handleSubmitChannelCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!user) {
      onRequireAuth();
      return;
    }
    if (summary.trim().length < 8) {
      setErrorMsg(
        t(
          lang,
          'Please provide a brief description (at least 8 characters).',
          'অনুগ্রহ করে সংক্ষিপ্ত বিবরণ দিন (কমপক্ষে ৮ অক্ষর)।'
        )
      );
      return;
    }
    setSubmitting(true);
    try {
      const result = await createLegalCase(
        {
          citizenName: callerName.trim() || user.displayName,
          consentGiven: true,
          channel: mode === 'ussd' ? 'ussd_16699' : 'helpline_16699',
          district,
          upazila: `${district} Sadar`,
          category,
          title:
            mode === 'ussd'
              ? `USSD *16699# Intake: ${CATEGORY_LABELS[category].en}`
              : `16699 Helpline Call: ${CATEGORY_LABELS[category].en}`,
          description: summary.trim(),
          priority: emergency ? 'critical' : 'high',
          emergencyFlag: emergency,
          submittedDocs: [],
          requiredDocs: ['National ID (NID) / Birth Certificate', 'Income Certificate'],
        },
        user
      );
      setCreatedCaseNo(result.caseNumber);
      setIvrStep('apply_success');
      fireCelebrationConfetti(lowBandwidth);
      onCaseCreated(result.caseNumber);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log intake.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusLabel = getInteractionStatus();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-2 sm:p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="JurisConnect Voice-Guided Button Phone IVR"
    >
      <div className="w-full max-w-5xl my-auto bg-white dark:bg-[#071712] border border-emerald-300/40 dark:border-emerald-800/60 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-emerald-100 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-[#05130E] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#34D399]/20 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
              <Headphones className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{t(lang, 'JurisConnect Voice-Guided IVR Phone', '১৬৬৯৯ ভয়েস-গাইডেড আইভিআর বাটন ফোন')}</span>
                <span className="text-xs font-mono text-[#059669] dark:text-[#34D399]">
                  · {TELEPHONY_IVR_SPEC.serviceNumber}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  lang,
                  `Status: ${statusLabel} · Language: ${ivrLang === 'bn' ? 'বাংলা' : 'English'}`,
                  `অবস্থা: ${statusLabel} · ভাষা: ${ivrLang === 'bn' ? 'বাংলা' : 'English'}`
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Pause / Resume Speech */}
            {(speechState === 'speaking' || speechState === 'paused') && (
              <button
                type="button"
                onClick={togglePauseResume}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-1 hover:bg-emerald-200 dark:hover:bg-emerald-900"
              >
                {speechState === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{speechState === 'paused' ? 'Resume' : 'Pause'}</span>
              </button>
            )}

            {/* Replay */}
            <button
              type="button"
              onClick={replayPrompt}
              disabled={!currentSpokenPrompt}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-300/60 dark:border-emerald-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 disabled:opacity-40 flex items-center gap-1"
              title="Replay last spoken instruction (*)"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t(lang, 'Replay', 'পুনরায় শুনুন')}</span>
            </button>

            {/* Speaker Mute + Volume */}
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/60">
              <button
                type="button"
                onClick={toggleMute}
                className="text-emerald-800 dark:text-emerald-300"
                aria-label={isMuted ? 'Unmute speaker' : 'Mute speaker'}
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-amber-600" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Speaker volume"
                className="w-14 accent-[#059669] cursor-pointer"
              />
            </div>

            {/* Language Switch */}
            <button
              type="button"
              onClick={() => {
                const next = ivrLang === 'bn' ? 'en' : 'bn';
                setIvrLang(next);
                if (ivrStep !== 'dialer' && ivrStep !== 'ended') {
                  goToMainMenu(next);
                }
              }}
              className="px-2.5 py-1.5 rounded-lg border border-emerald-300/60 dark:border-emerald-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/60"
            >
              {ivrLang === 'bn' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-emerald-100/60 dark:hover:bg-emerald-950 transition-colors"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Audio Diagnostics Banner (Only displayed when BOTH Neural Server TTS and browser Bengali voice are unavailable) */}
        {!diagnostics.serverTtsAvailable &&
          (!diagnostics.ttsSupported || (ivrLang === 'bn' && !diagnostics.bengaliVoiceAvailable)) && (
            <div className="px-4 sm:px-6 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                {!diagnostics.ttsSupported
                  ? t(
                      lang,
                      'Voice audio is unavailable in this browser. All spoken instructions are displayed clearly on screen and in the live transcript.',
                      'এই ব্রাউজারে অডিও স্পিচ সমর্থিত নয়। সকল নির্দেশনা ফোনের পর্দায় ও লাইভ ট্রান্সক্রিপ্টে স্পষ্টভাবে প্রদর্শিত হচ্ছে।'
                    )
                  : t(
                      lang,
                      'Server neural voice is offline and no local Bengali (bn-BD) system voice was found; using fallback alongside on-screen Bengali text.',
                      'সার্ভার ভয়েস সংযোগ বিচ্ছিন্ন এবং ডিভাইসে বাংলা ভয়েস প্যাক নেই; স্ক্রিনের স্পষ্ট বাংলা নির্দেশনা ব্যবহৃত হচ্ছে।'
                    )}
              </span>
            </div>
          )}

        {/* Main Body */}
        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start overflow-y-auto flex-1">
          {/* Left Column: Realistic 9:16 Button Phone Chassis */}
          <div className="lg:col-span-5 flex flex-col items-center space-y-3">
            <div className="w-full max-w-[290px] rounded-[2rem] bg-gradient-to-b from-[#0F3528] via-[#082218] to-[#04120D] p-3.5 border-2 border-emerald-800/80 shadow-2xl flex flex-col gap-2.5">
              {/* Earpiece */}
              <div className="flex flex-col items-center gap-1 pt-1">
                <div className="w-12 h-1.5 rounded-full bg-emerald-900 border border-emerald-950 flex items-center justify-center gap-1">
                  <div className="w-1 h-1 rounded-full bg-emerald-950" />
                  <div className="w-1 h-1 rounded-full bg-emerald-950" />
                  <div className="w-1 h-1 rounded-full bg-emerald-950" />
                </div>
                <span className="text-[8px] font-bold tracking-[0.25em] text-emerald-300/70 uppercase">
                  JurisConnect 16699
                </span>
              </div>

              {/* Phone LCD Screen */}
              <div className="min-h-[245px] rounded-xl bg-[#031911] border-2 border-emerald-950 p-3 flex flex-col justify-between text-slate-100 font-mono-tabular shadow-inner">
                {/* LCD Status Bar */}
                <div className="flex items-center justify-between text-[10px] text-emerald-300 pb-1 border-b border-emerald-900/60">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Signal className="w-3 h-3 text-[#34D399]" />
                    {ivrStep === 'dialer' ? 'READY · 16699' : `${ivrLang === 'bn' ? 'বাংলা' : 'EN'} · 16699`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {speechState === 'loading' && (
                      <span className="flex items-center gap-0.5 text-amber-300 text-[9px] animate-pulse">
                        Voice...
                      </span>
                    )}
                    {speechState === 'speaking' && (
                      <span className="flex items-center gap-0.5 text-[#34D399] text-[9px] animate-pulse">
                        <Radio className="w-2.5 h-2.5" />
                        Speaking
                      </span>
                    )}
                    {isListeningMic && (
                      <span className="flex items-center gap-0.5 text-rose-400 text-[9px] animate-pulse">
                        <Mic className="w-2.5 h-2.5" />
                        Listening
                      </span>
                    )}
                    <span className="text-[9px]">{formatTimer(callSeconds)}</span>
                    <BatteryCharging className="w-3 h-3 text-emerald-400" />
                  </div>
                </div>

                {/* Dynamic Screen Body */}
                <div className="my-auto py-1.5">
                  {ivrStep === 'dialer' && (
                    <div className="space-y-2 text-center py-2">
                      <div className="text-[10px] text-slate-400">
                        {t(lang, 'Dial 16699 & Press Green CALL', '১৬৬৯৯ ডায়াল করে সবুজ CALL চাপুন')}
                      </div>
                      <div className="text-2xl font-bold tracking-widest text-[#34D399] min-h-[32px] break-all">
                        {dialBuffer || '_'}
                      </div>
                      <div className="text-[9px] text-emerald-300/80">
                        {t(lang, 'Voice-Guided Legal Aid Helpline', 'ভয়েস-গাইডেড আইনি সহায়তা হেল্পলাইন')}
                      </div>
                      {ussdNotice && <div className="text-[10px] text-amber-300 leading-tight">{ussdNotice}</div>}
                    </div>
                  )}

                  {ivrStep === 'welcome' && (
                    <div className="space-y-2 text-xs text-center py-2">
                      <div className="text-amber-300 font-bold text-[11px] animate-pulse">
                        CONNECTED · 16699
                      </div>
                      <div className="text-slate-200 text-[11px] leading-snug">
                        জুরিসকানেক্ট আইনি সহায়তা সেবা
                      </div>
                      <div className="bg-emerald-950/80 p-2 rounded border border-emerald-800 text-[11px] text-left space-y-1">
                        <button
                          type="button"
                          onClick={() => handlePhysicalKey('1')}
                          className="block w-full text-left text-[#34D399] font-bold hover:underline"
                        >
                          1. বাংলা ভাষা (১ চাপুন)
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePhysicalKey('2')}
                          className="block w-full text-left text-slate-200 hover:underline"
                        >
                          2. English (Press 2)
                        </button>
                      </div>
                    </div>
                  )}

                  {ivrStep === 'main_menu' && (
                    <div className="space-y-1 text-[11px] leading-tight">
                      <div className="text-[#34D399] font-bold flex items-center justify-between">
                        <span>{ivrLang === 'bn' ? 'প্রধান মেনু (১-৫):' : 'Main Menu (1-5):'}</span>
                        <span className="text-[9px] text-slate-400">* Replay</span>
                      </div>
                      <div className="space-y-1 pt-0.5 text-slate-200">
                        <button type="button" onClick={() => handlePhysicalKey('1')} className="block w-full text-left hover:text-[#34D399]">
                          1. {ivrLang === 'bn' ? 'নতুন আইনি সহায়তা আবেদন' : 'Apply Legal Aid'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('2')} className="block w-full text-left hover:text-[#34D399]">
                          2. {ivrLang === 'bn' ? 'আবেদনের অবস্থা জানুন' : 'Track Application'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('3')} className="block w-full text-left hover:text-[#34D399]">
                          3. {ivrLang === 'bn' ? 'আইনি তথ্য জানুন' : 'Legal Information'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('4')} className="block w-full text-left hover:text-[#34D399]">
                          4. {ivrLang === 'bn' ? 'প্রতিনিধি যোগাযোগ নির্দেশনা' : 'Representative Guide'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('5')} className="block w-full text-left hover:text-amber-300">
                          5. {ivrLang === 'bn' ? 'জরুরি সহায়তার নির্দেশনা' : 'Emergency Guidance'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Question 1: Full Name */}
                  {ivrStep === 'apply_name' && (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'প্রশ্ন ১/৭: সম্পূর্ণ নাম' : 'Q1/7: Full Name'}
                      </div>
                      <input
                        type="text"
                        value={ivrName}
                        onChange={(e) => setIvrName(e.target.value)}
                        placeholder={ivrLang === 'bn' ? 'আপনার নাম লিখুন...' : 'Your full name...'}
                        className="w-full px-2 py-1.5 rounded bg-emerald-950 border border-emerald-700 text-xs text-white focus:outline-none focus:border-[#34D399]"
                      />
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        {diagnostics.speechRecognitionSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleMicInput('name')}
                            className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 ${
                              isListeningMic ? 'bg-rose-600 text-white' : 'bg-emerald-900 text-emerald-200'
                            }`}
                          >
                            {isListeningMic ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                            {isListeningMic ? 'Stop' : 'Speak'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleAdvanceGuidedStep}
                          className="ml-auto px-2.5 py-1 rounded bg-[#059669] text-white text-[10px] font-bold"
                        >
                          {ivrLang === 'bn' ? 'পরবর্তী →' : 'Next →'}
                        </button>
                      </div>
                      {ussdNotice && <div className="text-[10px] text-amber-300">{ussdNotice}</div>}
                    </div>
                  )}

                  {/* Question 2: Mobile Number */}
                  {ivrStep === 'apply_phone' && (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'প্রশ্ন ২/৭: মোবাইল নম্বর' : 'Q2/7: Mobile Number'}
                      </div>
                      <input
                        type="tel"
                        value={ivrPhone}
                        onChange={(e) => setIvrPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                        placeholder="01XXXXXXXXX"
                        className="w-full px-2 py-1.5 rounded bg-emerald-950 border border-emerald-700 text-xs text-white font-bold tracking-wider focus:outline-none focus:border-[#34D399]"
                      />
                      <div className="text-[9px] text-slate-400">
                        {ivrLang === 'bn' ? 'কীপ্যাডে ০-৯ চেপে নম্বর দিন' : 'Use 0-9 keypad keys'}
                      </div>
                      <div className="flex items-center justify-between pt-0.5">
                        <button type="button" onClick={handleBackGuidedStep} className="text-[10px] text-slate-300 hover:text-white flex items-center gap-0.5">
                          <ArrowLeft className="w-3 h-3" /> Back
                        </button>
                        <button type="button" onClick={handleAdvanceGuidedStep} className="px-2.5 py-1 rounded bg-[#059669] text-white text-[10px] font-bold">
                          {ivrLang === 'bn' ? 'পরবর্তী →' : 'Next →'}
                        </button>
                      </div>
                      {ussdNotice && <div className="text-[10px] text-amber-300">{ussdNotice}</div>}
                    </div>
                  )}

                  {/* Question 3: District */}
                  {ivrStep === 'apply_district' && (
                    <div className="space-y-1 text-[11px] leading-tight">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'প্রশ্ন ৩/৭: জেলা (১-৫)' : 'Q3/7: District (1-5)'}
                      </div>
                      <div className="space-y-0.5 text-slate-200">
                        <button type="button" onClick={() => handlePhysicalKey('1')} className="block w-full text-left hover:text-[#34D399]">1. Dhaka (ঢাকা)</button>
                        <button type="button" onClick={() => handlePhysicalKey('2')} className="block w-full text-left hover:text-[#34D399]">2. Chattogram (চট্টগ্রাম)</button>
                        <button type="button" onClick={() => handlePhysicalKey('3')} className="block w-full text-left hover:text-[#34D399]">3. Sylhet (সিলেট)</button>
                        <button type="button" onClick={() => handlePhysicalKey('4')} className="block w-full text-left hover:text-[#34D399]">4. Rajshahi (রাজশাহী)</button>
                        <button type="button" onClick={() => handlePhysicalKey('5')} className="block w-full text-left hover:text-[#34D399]">5. Khulna (খুলনা)</button>
                      </div>
                      <div className="text-[9px] text-slate-400 pt-0.5">0. {ivrLang === 'bn' ? 'পেছনে যান' : 'Back'}</div>
                    </div>
                  )}

                  {/* Question 4: Upazila */}
                  {ivrStep === 'apply_upazila' && (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? `প্রশ্ন ৪/৭: উপজেলা (${ivrDistrict})` : `Q4/7: Upazila (${ivrDistrict})`}
                      </div>
                      <input
                        type="text"
                        value={ivrUpazila}
                        onChange={(e) => setIvrUpazila(e.target.value)}
                        placeholder={ivrLang === 'bn' ? 'উপজেলার নাম লিখুন...' : 'Upazila name...'}
                        className="w-full px-2 py-1.5 rounded bg-emerald-950 border border-emerald-700 text-xs text-white focus:outline-none focus:border-[#34D399]"
                      />
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        <button type="button" onClick={handleBackGuidedStep} className="text-[10px] text-slate-300 hover:text-white flex items-center gap-0.5">
                          <ArrowLeft className="w-3 h-3" /> Back
                        </button>
                        {diagnostics.speechRecognitionSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleMicInput('upazila')}
                            className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 ${
                              isListeningMic ? 'bg-rose-600 text-white' : 'bg-emerald-900 text-emerald-200'
                            }`}
                          >
                            <Mic className="w-3 h-3" />
                          </button>
                        )}
                        <button type="button" onClick={handleAdvanceGuidedStep} className="px-2.5 py-1 rounded bg-[#059669] text-white text-[10px] font-bold">
                          {ivrLang === 'bn' ? 'পরবর্তী →' : 'Next →'}
                        </button>
                      </div>
                      {ussdNotice && <div className="text-[10px] text-amber-300">{ussdNotice}</div>}
                    </div>
                  )}

                  {/* Question 5: Union / Area */}
                  {ivrStep === 'apply_union' && (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'প্রশ্ন ৫/৭: ইউনিয়ন / এলাকা' : 'Q5/7: Union / Area'}
                      </div>
                      <input
                        type="text"
                        value={ivrUnion}
                        onChange={(e) => setIvrUnion(e.target.value)}
                        placeholder={ivrLang === 'bn' ? 'ইউনিয়ন বা এলাকার নাম...' : 'Union or village/area...'}
                        className="w-full px-2 py-1.5 rounded bg-emerald-950 border border-emerald-700 text-xs text-white focus:outline-none focus:border-[#34D399]"
                      />
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        <button type="button" onClick={handleBackGuidedStep} className="text-[10px] text-slate-300 hover:text-white flex items-center gap-0.5">
                          <ArrowLeft className="w-3 h-3" /> Back
                        </button>
                        {diagnostics.speechRecognitionSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleMicInput('union')}
                            className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 ${
                              isListeningMic ? 'bg-rose-600 text-white' : 'bg-emerald-900 text-emerald-200'
                            }`}
                          >
                            <Mic className="w-3 h-3" />
                          </button>
                        )}
                        <button type="button" onClick={handleAdvanceGuidedStep} className="px-2.5 py-1 rounded bg-[#059669] text-white text-[10px] font-bold">
                          {ivrLang === 'bn' ? 'পরবর্তী →' : 'Next →'}
                        </button>
                      </div>
                      {ussdNotice && <div className="text-[10px] text-amber-300">{ussdNotice}</div>}
                    </div>
                  )}

                  {/* Question 6: Legal Issue Category */}
                  {ivrStep === 'apply_category' && (
                    <div className="space-y-1 text-[11px] leading-tight">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'প্রশ্ন ৬/৭: আইনি সহায়তা (১-৪)' : 'Q6/7: Legal Issue (1-4)'}
                      </div>
                      <div className="space-y-0.5 text-slate-200">
                        <button type="button" onClick={() => handlePhysicalKey('1')} className="block w-full text-left hover:text-[#34D399]">
                          1. {ivrLang === 'bn' ? 'পারিবারিক ও ভরণপোষণ' : 'Family & Dower'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('2')} className="block w-full text-left hover:text-[#34D399]">
                          2. {ivrLang === 'bn' ? 'পারিবারিক সহিংসতা সুরক্ষা' : 'Domestic Violence'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('3')} className="block w-full text-left hover:text-[#34D399]">
                          3. {ivrLang === 'bn' ? 'জমিজমা ও সম্পত্তি' : 'Land & Property'}
                        </button>
                        <button type="button" onClick={() => handlePhysicalKey('4')} className="block w-full text-left hover:text-[#34D399]">
                          4. {ivrLang === 'bn' ? 'শ্রম ও বকেয়া বেতন' : 'Labor & Wages'}
                        </button>
                      </div>
                      <div className="text-[9px] text-slate-400 pt-0.5">0. {ivrLang === 'bn' ? 'পেছনে যান' : 'Back'}</div>
                    </div>
                  )}

                  {/* Question 7: Brief Problem Description */}
                  {ivrStep === 'apply_description' && (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'প্রশ্ন ৭/৭: সমস্যার বিবরণ' : 'Q7/7: Issue Description'}
                      </div>
                      <textarea
                        rows={3}
                        value={ivrDescription}
                        onChange={(e) => setIvrDescription(e.target.value)}
                        placeholder={ivrLang === 'bn' ? 'সংক্ষেপে আপনার সমস্যা লিখুন...' : 'Briefly describe your problem...'}
                        className="w-full px-2 py-1 rounded bg-emerald-950 border border-emerald-700 text-[11px] text-white focus:outline-none focus:border-[#34D399]"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <button type="button" onClick={handleBackGuidedStep} className="text-[10px] text-slate-300 hover:text-white flex items-center gap-0.5">
                          <ArrowLeft className="w-3 h-3" /> Back
                        </button>
                        {diagnostics.speechRecognitionSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleMicInput('description')}
                            className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 ${
                              isListeningMic ? 'bg-rose-600 text-white' : 'bg-emerald-900 text-emerald-200'
                            }`}
                          >
                            <Mic className="w-3 h-3" />
                            {isListeningMic ? 'Stop' : 'Mic'}
                          </button>
                        )}
                        <button type="button" onClick={handleAdvanceGuidedStep} className="px-2.5 py-1 rounded bg-[#059669] text-white text-[10px] font-bold">
                          {ivrLang === 'bn' ? 'পর্যালোচনা →' : 'Review →'}
                        </button>
                      </div>
                      {ussdNotice && <div className="text-[10px] text-amber-300">{ussdNotice}</div>}
                    </div>
                  )}

                  {/* Step 5: Review & Confirm */}
                  {ivrStep === 'apply_review' && (
                    <div className="space-y-1 text-[10px] leading-tight">
                      <div className="text-amber-300 font-bold">
                        {ivrLang === 'bn' ? 'আবেদন নিশ্চিতকরণ:' : 'Confirm Application:'}
                      </div>
                      <div className="bg-emerald-950/80 p-1.5 rounded border border-emerald-800/80 space-y-0.5 max-h-[110px] overflow-y-auto">
                        <div>Name: <span className="text-white font-semibold">{ivrName}</span></div>
                        <div>Phone: <span className="text-white font-semibold">{ivrPhone}</span></div>
                        <div>Loc: <span className="text-white">{ivrUnion}, {ivrUpazila}, {ivrDistrict}</span></div>
                        <div>Type: <span className="text-[#34D399]">{CATEGORY_LABELS[ivrCategory][ivrLang]}</span></div>
                      </div>
                      <div className="text-[10px] text-[#34D399] font-semibold pt-1">
                        1. {ivrLang === 'bn' ? 'জমা দিন' : 'Submit'} | 2. {ivrLang === 'bn' ? 'পরিবর্তন' : 'Edit'} | 3. {ivrLang === 'bn' ? 'বাতিল' : 'Cancel'}
                      </div>
                    </div>
                  )}

                  {ivrStep === 'apply_submitting' && (
                    <div className="space-y-2 text-center py-4">
                      <div className="w-5 h-5 mx-auto border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                      <div className="text-xs font-bold text-amber-300">
                        {ivrLang === 'bn' ? 'সার্ভারে পাঠানো হচ্ছে...' : 'Submitting to Server...'}
                      </div>
                    </div>
                  )}

                  {/* Auth Required (No Fake ID!) */}
                  {ivrStep === 'apply_auth_required' && (
                    <div className="space-y-2 text-center py-1">
                      <div className="text-[11px] font-bold text-amber-300">
                        {ivrLang === 'bn' ? 'সাইন ইন প্রয়োজন' : 'Sign In Required'}
                      </div>
                      <p className="text-[10px] text-slate-300 leading-snug">
                        {ivrLang === 'bn'
                          ? 'ডাটাবেসে আবেদন সংরক্ষণের জন্য আপনার অ্যাকাউন্টে সাইন ইন করুন। আপনার তথ্য সংরক্ষিত রয়েছে।'
                          : 'Sign in to submit your application to the live database. Your draft is saved.'}
                      </p>
                      <button
                        type="button"
                        onClick={onRequireAuth}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#34D399] text-[#022C22] text-[10px] font-bold"
                      >
                        <LogIn className="w-3 h-3" />
                        {ivrLang === 'bn' ? 'সাইন ইন করুন' : 'Sign In'}
                      </button>
                      <div className="text-[9px] text-slate-400">1. Retry | 0. Main Menu</div>
                    </div>
                  )}

                  {/* Backend Error (No Fake ID!) */}
                  {ivrStep === 'apply_error' && (
                    <div className="space-y-1.5 text-center py-1">
                      <div className="text-[11px] font-bold text-red-400">
                        {ivrLang === 'bn' ? 'আবেদন জমা হয়নি' : 'Submission Failed'}
                      </div>
                      <p className="text-[10px] text-slate-300 leading-snug">{ivrSubmitError}</p>
                      <div className="text-[10px] text-amber-300 font-semibold">
                        1. {ivrLang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry'} | 0. {ivrLang === 'bn' ? 'মেনু' : 'Menu'}
                      </div>
                    </div>
                  )}

                  {/* Real Success */}
                  {ivrStep === 'apply_success' && (
                    <div className="space-y-1 text-center py-1">
                      <div className="text-[11px] font-bold text-[#34D399]">
                        ✓ {ivrLang === 'bn' ? 'আবেদন সফলভাবে জমা হয়েছে' : 'APPLICATION SUBMITTED'}
                      </div>
                      <div className="text-base font-bold tracking-wider text-white bg-emerald-950/90 py-1 rounded border border-emerald-700">
                        {createdCaseNo}
                      </div>
                      <div className="text-[9px] text-slate-300">
                        {ivrLang === 'bn' ? 'নম্বরটি সংরক্ষণ করুন' : 'Save this application ID'}
                      </div>
                      <div className="text-[9px] text-amber-300 pt-1">
                        *. {ivrLang === 'bn' ? 'পুনরায় শুনুন' : 'Replay'} | 0. {ivrLang === 'bn' ? 'প্রধান মেনু' : 'Menu'}
                      </div>
                    </div>
                  )}

                  {/* Step 6: Tracking */}
                  {ivrStep === 'track_prompt' && (
                    <div className="space-y-1.5 text-[11px]">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'আবেদন নম্বর দিন:' : 'Enter Application ID:'}
                      </div>
                      <input
                        type="text"
                        value={trackQuery}
                        onChange={(e) => setTrackQuery(e.target.value)}
                        placeholder="LBD-2026-1042"
                        className="w-full px-2 py-1 rounded bg-emerald-950 border border-emerald-700 text-xs text-white font-bold focus:outline-none focus:border-[#34D399]"
                      />
                      <button
                        type="button"
                        onClick={handleIvrTrackLookup}
                        className="w-full py-1 rounded bg-[#059669] text-white text-[10px] font-bold"
                      >
                        {ivrLang === 'bn' ? 'অবস্থা খুঁজুন (CALL)' : 'Lookup Status (CALL)'}
                      </button>
                    </div>
                  )}

                  {ivrStep === 'track_result' && (
                    <div className="space-y-1 text-[11px]">
                      <div className="text-amber-300 font-bold">
                        {trackResult?.verified ? '✓ Application Status' : 'Tracking Notice'}
                      </div>
                      {trackResult && (
                        <div className="bg-emerald-950/80 p-1.5 rounded text-[10px] space-y-0.5">
                          <div className="text-white font-bold">{trackResult.caseNumber}</div>
                          <div>District: {trackResult.district}</div>
                          <div className="text-[#34D399] font-bold">Status: {trackResult.status}</div>
                        </div>
                      )}
                      <div className="text-[9px] text-slate-400 pt-1">0. Main Menu | *. Replay</div>
                    </div>
                  )}

                  {/* Step 7: Legal Info */}
                  {ivrStep === 'legal_info_menu' && (
                    <div className="space-y-1 text-[11px] leading-tight">
                      <div className="text-[#34D399] font-bold">
                        {ivrLang === 'bn' ? 'আইনি তথ্য (১-৪):' : 'Legal Information (1-4):'}
                      </div>
                      <div className="space-y-0.5 text-[10px] text-slate-200">
                        <button type="button" onClick={() => handlePhysicalKey('1')} className="block w-full text-left hover:text-[#34D399]">1. {ivrLang === 'bn' ? 'আইনগত সহায়তা আইন ২০০০' : 'Legal Aid Act 2000'}</button>
                        <button type="button" onClick={() => handlePhysicalKey('2')} className="block w-full text-left hover:text-[#34D399]">2. {ivrLang === 'bn' ? 'পারিবারিক আদালত আইন ২০২৩' : 'Family Courts Act 2023'}</button>
                        <button type="button" onClick={() => handlePhysicalKey('3')} className="block w-full text-left hover:text-[#34D399]">3. {ivrLang === 'bn' ? 'পারিবারিক সহিংসতা আইন ২০১০' : 'Domestic Violence Act'}</button>
                        <button type="button" onClick={() => handlePhysicalKey('4')} className="block w-full text-left hover:text-[#34D399]">4. {ivrLang === 'bn' ? 'বাংলাদেশ শ্রম আইন ২০০৬' : 'Labour Act 2006'}</button>
                      </div>
                      <div className="text-[9px] text-amber-300 pt-1">0. {ivrLang === 'bn' ? 'প্রধান মেনু' : 'Main Menu'}</div>
                    </div>
                  )}

                  {ivrStep === 'legal_info_reading' && activeLegalTopic && (
                    <div className="space-y-1 text-[11px]">
                      <div className="text-amber-300 font-bold text-[10px] truncate">
                        {ivrLang === 'bn' ? activeLegalTopic.titleBn : activeLegalTopic.titleEn}
                      </div>
                      <div className="text-[10px] text-slate-200 leading-snug max-h-[115px] overflow-y-auto">
                        {ivrLang === 'bn' ? activeLegalTopic.spokenSummaryBn : activeLegalTopic.spokenSummaryEn}
                      </div>
                      <div className="text-[9px] text-[#34D399] pt-1">*. Replay | 0. Main Menu</div>
                    </div>
                  )}

                  {/* Step 8: Human Representative Guidance (Honest Notice) */}
                  {ivrStep === 'representative' && (
                    <div className="space-y-1 text-[11px]">
                      <div className="text-amber-300 font-bold">
                        {ivrLang === 'bn' ? 'প্রতিনিধি যোগাযোগ নির্দেশনা' : 'Representative Contact'}
                      </div>
                      <div className="text-[10px] text-slate-200 leading-snug">
                        {ivrLang === 'bn'
                          ? 'এই ওয়েব সিমুলেটরে সরাসরি কোনো মানব প্রতিনিধি যুক্ত নন। সরাসরি জেলা লিগ্যাল এইড অফিসে (রবি–বৃহঃ, ৯টা–৫টা) যোগাযোগ করুন বা মোবাইল থেকে ১৬৬৯৯ ডায়াল করুন।'
                          : 'No live agent is connected in this web simulator. Contact your District Legal Aid Office (Sun–Thu, 9am–5pm) or dial 16699 from a real phone.'}
                      </div>
                      <div className="text-[9px] text-[#34D399] pt-1">0. Main Menu | #. End Call</div>
                    </div>
                  )}

                  {/* Step 9: Emergency Guidance (Honest Notice) */}
                  {ivrStep === 'emergency' && (
                    <div className="space-y-1 text-[11px]">
                      <div className="text-red-400 font-bold">
                        {ivrLang === 'bn' ? 'জরুরি সহায়তা (সরাসরি ফোন করুন)' : 'Emergency Guidance'}
                      </div>
                      <div className="text-[10px] space-y-0.5 text-slate-200">
                        <div>৯৯৯ (999) · পুলিশ / অ্যাম্বুলেন্স / ফায়ার</div>
                        <div>১০৯ (109) · নারী ও শিশু নির্যাতন প্রতিরোধ</div>
                        <div>১৬৬৯৯ (16699) · জাতীয় আইনি সহায়তা</div>
                      </div>
                      <div className="text-[9px] text-amber-300 leading-tight">
                        {ivrLang === 'bn' ? 'সতর্কতা: বিপদে থাকলে আসল মোবাইল থেকে কল করুন।' : 'Dial from your mobile phone in real danger.'}
                      </div>
                    </div>
                  )}

                  {/* Step 10: Call Ended */}
                  {ivrStep === 'ended' && (
                    <div className="space-y-2 text-center py-4">
                      <div className="text-xs font-bold text-red-400">CALL ENDED</div>
                      <div className="text-[10px] text-slate-300">
                        {ivrLang === 'bn' ? 'কল সমাপ্ত হয়েছে। ধন্যবাদ।' : 'Call ended. Thank you.'}
                      </div>
                    </div>
                  )}
                </div>

                {/* LCD Bottom Softkeys */}
                <div className="flex items-center justify-between pt-1 border-t border-emerald-900/70 text-[10px] text-slate-300">
                  <button
                    type="button"
                    onClick={handlePhoneCallButton}
                    className="text-[#34D399] hover:text-white font-bold"
                  >
                    {ivrStep === 'dialer' ? 'Call' : ivrStep === 'track_prompt' ? 'Lookup' : 'Next / OK'}
                  </button>
                  <button
                    type="button"
                    onClick={() => (ivrStep === 'dialer' ? setDialBuffer('') : endCall())}
                    className="text-red-400 hover:text-white font-medium"
                  >
                    {ivrStep === 'dialer' ? 'Clear' : 'End Call'}
                  </button>
                </div>
              </div>

              {/* Action Soft Keys (CALL / DEL / END) */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={handlePhoneCallButton}
                  aria-label="Green Call Button"
                  className="h-8 rounded-lg bg-[#059669] hover:bg-[#10B981] active:scale-95 text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-all shadow"
                >
                  <PhoneCall className="w-3 h-3" />
                  CALL
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Backspace Delete Key"
                  className="h-8 rounded-lg bg-emerald-950 hover:bg-emerald-900 active:scale-95 text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-all border border-emerald-800"
                >
                  <Delete className="w-3 h-3" />
                  DEL
                </button>
                <button
                  type="button"
                  onClick={endCall}
                  aria-label="Red End Call Button"
                  className="h-8 rounded-lg bg-red-700 hover:bg-red-600 active:scale-95 text-white text-[10px] font-bold flex items-center justify-center gap-1 transition-all shadow"
                >
                  END CALL
                </button>
              </div>

              {/* Physical T9 Numeric Keypad */}
              <div className="grid grid-cols-3 gap-1.5">
                {KEYPAD_BUTTONS.map((btn) => (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => handlePhysicalKey(btn.key)}
                    aria-label={`Keypad ${btn.key}`}
                    className="h-9 rounded-lg bg-emerald-950/80 hover:bg-[#059669] active:scale-95 border border-emerald-900/80 text-slate-100 flex flex-col items-center justify-center font-mono-tabular transition-all leading-none group"
                  >
                    <span className="text-xs font-bold group-hover:text-white">{btn.key}</span>
                    {btn.sub && <span className="text-[7px] text-emerald-300/60 group-hover:text-emerald-100">{btn.sub}</span>}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Start Actions */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] pt-1">
              <button
                type="button"
                onClick={startIvrCall}
                className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300/60 dark:border-emerald-800 text-slate-800 dark:text-emerald-200 hover:border-[#059669] font-medium"
              >
                {t(lang, 'Start Voice Call (16699)', 'ভয়েস কল শুরু করুন (১৬৬৯৯)')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIvrStep('track_prompt');
                  setTrackQuery('LBD-2026-1042');
                }}
                className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300/60 dark:border-emerald-800 text-slate-800 dark:text-emerald-200 hover:border-[#059669] font-medium"
              >
                {t(lang, 'Track Sample Case', 'নমুনা কেস ট্র্যাকিং')}
              </button>
            </div>
          </div>

          {/* Right Column: Current Spoken Instruction, Transcript, and Manual Intake */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            {/* Current Spoken Instruction Highlight + Audio Visualizer */}
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-[#04120D] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-2.5 h-2.5 rounded-full ${
                      speechState === 'speaking' ? 'bg-[#34D399] animate-ping' : 'bg-emerald-600'
                    }`}
                  />
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    {t(lang, 'Spoken Instruction & Live Transcript', 'ভয়েস নির্দেশনা ও লাইভ ট্রান্সক্রিপ্ট')}
                  </h4>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={copyTranscriptText}
                    className="p-1.5 rounded bg-white dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-[11px] text-slate-600 dark:text-slate-300 hover:text-emerald-600 flex items-center gap-1"
                  >
                    {copiedTranscript ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedTranscript ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => voiceIvrEngine.clearTranscript()}
                    className="px-2 py-1 rounded bg-white dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-[11px] text-slate-600 dark:text-slate-300 hover:text-red-500"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {/* Active Spoken Instruction Card */}
              {currentSpokenPrompt && (
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#071D16] border border-emerald-200 dark:border-emerald-800/70 text-xs text-slate-800 dark:text-emerald-100 leading-relaxed">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399] block mb-0.5">
                    {t(lang, 'Current Voice Instruction:', 'বর্তমান ভয়েস নির্দেশনা:')}
                  </span>
                  {currentSpokenPrompt}
                </div>
              )}

              {/* Sound Wave Indicator */}
              <div className="h-7 bg-slate-950/60 rounded-lg px-3 flex items-center justify-between overflow-hidden">
                <div className="flex items-center gap-1">
                  {[...Array(16)].map((_, i) => (
                    <div
                      key={i}
                      className={`w-1 rounded-full transition-all duration-150 ${
                        speechState === 'speaking' ? 'bg-[#34D399]' : 'bg-emerald-900'
                      }`}
                      style={{
                        height: speechState === 'speaking' ? `${Math.max(4, ((i * 7) % 20) + 4)}px` : '4px',
                      }}
                    />
                  ))}
                </div>
                <div className="text-[10px] font-mono text-emerald-300">
                  {statusLabel}
                </div>
              </div>

              {/* Conversation Transcript */}
              <div ref={transcriptEndRef} className="h-[145px] overflow-y-auto space-y-2 pr-1 text-xs">
                {transcript.length === 0 ? (
                  <div className="text-center py-8 text-slate-400 text-xs">
                    {t(
                      lang,
                      'Press the green CALL button to hear the spoken Bengali/English welcome message.',
                      'ভয়েস নির্দেশনা শুনতে সবুজ CALL বাটনে চাপ দিন।'
                    )}
                  </div>
                ) : (
                  transcript.map((entry) => (
                    <div
                      key={entry.id}
                      className={`p-2 rounded-lg text-xs leading-relaxed ${
                        entry.speaker === 'ivr'
                          ? 'bg-white dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-900/60 text-slate-800 dark:text-slate-100'
                          : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-900 dark:text-emerald-300 ml-6'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] text-slate-400 pb-0.5">
                        <span className="font-bold">
                          {entry.speaker === 'ivr' ? 'JurisConnect 16699 IVR' : 'Caller Keypad / Input'}
                        </span>
                        <span>{entry.timestamp}</span>
                      </div>
                      <div>{entry.text}</div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Secondary Quick Web Intake (Preserved from existing component) */}
            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-[#071913] p-4 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'Direct Case Intake & DLAO Sync', 'সরাসরি কেস দাখিল ও ডিএলএও সিঙ্ক')}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    lang,
                    'Prefer typing once? Submit directly to your District Legal Aid Office queue.',
                    'সরাসরি ফর্মের মাধ্যমেও জেলা লিগ্যাল এইড অফিসে আবেদন পাঠাতে পারেন।'
                  )}
                </p>
              </div>

              {createdCaseNo ? (
                <div className="text-center py-3 space-y-2">
                  <div className="w-9 h-9 mx-auto rounded-full bg-[#34D399]/20 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'Application Registered', 'আবেদন নিবন্ধিত হয়েছে')}
                  </div>
                  <div className="inline-block px-4 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 font-mono-tabular text-sm font-bold text-[#059669] dark:text-[#34D399]">
                    {createdCaseNo}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitChannelCase} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t(lang, 'Citizen Name', 'আবেদনকারীর নাম')}
                      </label>
                      <input
                        type="text"
                        required
                        value={callerName}
                        onChange={(e) => setCallerName(e.target.value)}
                        placeholder={t(lang, 'Full name', 'পূর্ণ নাম')}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t(lang, 'District', 'জেলা')}
                      </label>
                      <select
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        {BANGLADESH_DISTRICTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        {t(lang, 'Category', 'আইনি বিষয়')}
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as LegalCategory)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        {(Object.keys(CATEGORY_LABELS) as LegalCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat][lang]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center pt-5">
                      <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={emergency}
                          onChange={(e) => setEmergency(e.target.checked)}
                          className="rounded border-slate-300 text-[#059669] focus:ring-[#10B981]"
                        />
                        <span className="font-medium text-red-600 dark:text-red-400 flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          {t(lang, 'Immediate Emergency Flag', 'জরুরি অগ্রাধিকার')}
                        </span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {t(lang, 'Summary / Legal Issue Notes', 'সংক্ষিপ্ত বিবরণ')}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder={t(
                        lang,
                        'Brief legal aid requirement in Bangla or English...',
                        'বাংলা বা ইংরেজিতে আইনি সমস্যার সংক্ষিপ্ত বিবরণ...'
                      )}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>

                  {errorMsg && <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-500">Toll-Free 16699 · *16699#</span>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] disabled:opacity-50 transition-colors"
                    >
                      {submitting
                        ? t(lang, 'Submitting...', 'জমা হচ্ছে...')
                        : user
                        ? t(lang, 'Log Real-Time Case', 'মামলা দাখিল করুন')
                        : t(lang, 'Sign In & Submit', 'সাইন ইন করে জমা দিন')}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Clear Browser Simulation vs Physical Telephony Notice */}
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-emerald-950/40 border border-slate-200 dark:border-emerald-900/40 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
              <LifeBuoy className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 dark:text-white block font-medium mb-0.5">
                  {t(lang, 'Browser Simulation vs Physical Telephony:', 'ব্রাউজার সিমুলেশন বনাম সরাসরি ফোন কল:')}
                </strong>
                {t(
                  lang,
                  'This interface runs a real-time browser Web Speech IVR simulation connected to JurisConnect Firestore APIs. Connecting physical 2G/button mobile phones requires an authorized carrier SIP/PSTN telephony gateway configured with server-side webhooks (/api/ivr/inbound, /api/ivr/dtmf).',
                  'এই ইন্টারফেসটি ওয়েব স্পিচ এপিআই ও ডাটাবেসের মাধ্যমে পরিচালিত রিয়েল-টাইম ব্রাউজার সিমুলেশন। সরাসরি ফিজিক্যাল বাটন ফোনে কল রিসিভ করার জন্য অনুমোদিত টেলিকম পিএসটিএন/ডিটিএমএফ গেটওয়ে এবং সার্ভার ওয়েবহুক প্রয়োজন।'
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
