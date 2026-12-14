# 🚀 Vercel Deployment Guide for JurisConnect (ভার্সেলে ডিপ্লয়মেন্ট গাইড)

JurisConnect অ্যাপ্লিকেশনটি ভার্সেলে (Vercel) সম্পূর্ণ ত্রুটিহীনভাবে ডিপ্লয় করার জন্য প্রস্তুত করা হয়েছে।

---

## ১. ভার্সেলে প্রজেক্ট ইমপোর্ট ও বিল্ড সেটিংস (Build Settings)

1. [Vercel Dashboard](https://vercel.com/dashboard)-এ যান এবং **"Add New..." > "Project"** সিলেক্ট করুন।
2. আপনার GitHub রিপোজিটরি কানেক্ট করে **"Import"**-এ ক্লিক করুন।
3. `vercel.json` ফাইল থেকেই নিচের সেটিংসগুলো স্বয়ংক্রিয়ভাবে সেট হয়ে যাবে:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Serverless Function Timeout:** `30s` (`api/index.ts`)

---

## ২. ভার্সেল এনভায়রনমেন্ট ভেরিয়েবলস (Environment Variables)

Vercel-এ ডিপ্লয় করার সময় **Project Settings > Environment Variables** সেকশনে নিচের ভেরিয়েবলটি অবশ্যই যুক্ত করুন:

### বাধ্যতামূলক ভেরিয়েবল:
| Variable Name | Description | Value |
|---|---|---|
| `GEMINI_API_KEY` | Legal RAG, Document OCR, Case Intelligence এবং ১৬৬৯৯ বাংলা ভয়েস IVR TTS-এর জন্য প্রয়োজন | আপনার Google AI Studio Gemini API Key |

### ঐচ্ছিক Firebase ভেরিয়েবলস (ডেটাবেস ও Auth):
অ্যাপের সাথে `firebase-applet-config.json` আগে থেকেই সংযুক্ত আছে (`ai-studio-4cb8cc8a-5d52-4241-be53-8ecb884a995d`), তবে চাইলে Vercel Dashboard-এ নিচের ভেরিয়েবলগুলোও সেট করতে পারেন:

| Variable Name | Value |
|---|---|
| `VITE_FIREBASE_API_KEY` | `AIzaSyDVHYZNlGnfq2LyM7NEkUxIiI_umOCbVfc` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `jurisconnect-41c3e.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `jurisconnect-41c3e` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `jurisconnect-41c3e.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `335798503361` |
| `VITE_FIREBASE_APP_ID` | `1:335798503361:web:9dc7aaff2e7e4d279e9140` |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | `ai-studio-4cb8cc8a-5d52-4241-be53-8ecb884a995d` |

---

## ৩. ফায়ারবেস অথেন্টিকেশন ডোমেইন অনুমোদন (গুরুত্বপূর্ণ ⚠️)

Vercel-এ সাইট লাইভ হওয়ার পর Google Sign-In ও লগইন সঠিকভাবে কাজ করার জন্য:
1. [Firebase Console](https://console.firebase.google.com/)-এ গিয়ে **`jurisconnect-41c3e`** প্রজেক্ট খুলুন।
2. **Build > Authentication > Settings > Authorized domains**-এ যান।
3. **"Add domain"** বাটনে ক্লিক করে আপনার Vercel ডোমেইনটি (যেমন: `your-app.vercel.app`) যোগ করুন।

---

## ৪. ব্যাকএন্ড এপিআই ও সার্ভারলেস আর্কিটেকচার

- `/api/index.ts` ভার্সেলের সার্ভারলেস ফাংশন হিসেবে `/api/health`, `/api/ai/analyze-case`, `/api/ai/analyze-document`, `/api/rag/query`, এবং `/api/ivr/tts` রুটগুলো পরিচালনা করে।
- `vercel.json`-এ স্ট্যাটিক অ্যাসেট (`/assets/*`, `/logos/*`) এবং SPA রাউটিং সুরক্ষিত রয়েছে, তাই পেজ রিলোড করলে কোনো `404` এরর আসবে না।

---

## ৫. ডিপ্লয়মেন্ট যাচাই (Verification)

ডিপ্লয় শেষ হলে `https://your-domain.vercel.app/api/health` ওপেন করুন—`{"status":"ok","geminiConfigured":true}` দেখালে বুঝবেন ব্যাকএন্ড ও এপিআই কী সঠিকভাবে কাজ করছে।
