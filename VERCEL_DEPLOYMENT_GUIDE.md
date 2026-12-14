# 🚀 Vercel Deployment Guide for JurisConnect (ভার্সেলে ডিপ্লয়মেন্ট গাইড)

JurisConnect অ্যাপ্লিকেশনটি ভার্সেলে (Vercel) সম্পূর্ণ ত্রুটিহীনভাবে ডিপ্লয় করার জন্য প্রস্তুত করা হয়েছে। এই গাইডে ধাপে ধাপে সব নির্দেশাবলী দেওয়া হলো।

---

## ১. ভার্সেলে প্রজেক্ট ইমপোর্ট ও বিল্ড সেটিংস (Build Settings)

1. [Vercel Dashboard](https://vercel.com/dashboard)-এ যান এবং **"Add New..." > "Project"** সিলেক্ট করুন।
2. আপনার GitHub রিপোজিটরি কানেক্ট করে **"Import"**-এ ক্লিক করুন।
3. **Build and Output Settings** স্বয়ংক্রিয়ভাবে `vercel.json` থেকে সেট হবে:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`

---

## ২. ভার্সেল এনভায়রনমেন্ট ভেরিয়েবলস (Environment Variables)

Vercel-এ ডিপ্লয় করার সময় **Project Settings > Environment Variables** সেকশনে নিচের ভেরিয়েবলগুলো যুক্ত করুন:

### 필수 (বাধ্যতামূলক ভেরিয়েবল):
| Variable Name | Description | Value |
|---|---|---|
| `GEMINI_API_KEY` | Gemini AI-এর মাধ্যমে লিগ্যাল অ্যানালাইসিস, OCR এবং বাংলাদেশ আইন RAG-এর জন্য প্রয়োজন | আপনার Google AI Studio থেকে নেওয়া Gemini API Key |

> **নোট:** `GEMINI_API_KEY` ছাড়া এআই লিগ্যাল অ্যানালাইসিস এবং বাংলাদেশ আইন সার্চ কাজ করবে না। [Google AI Studio](https://aistudio.google.com/) থেকে ফ্রিতে API Key তৈরি করে নিতে পারবেন।

---

### ঐচ্ছিক (Firebase Database ও Auth ভেরিয়েবলস):
JurisConnect-এর ভেতর সরাসরি `firebase-applet-config.json` ফাইল যুক্ত রয়েছে, যার ফলে নিচের ভেরিয়েবলগুলো না দিলেও ডিফল্টভাবে ডেটাবেস কানেক্ট হয়ে যাবে। তবে Vercel ড্যাশবোর্ড থেকে নিয়ন্ত্রণ করার জন্য আপনি চাইলে এগুলো যুক্ত করে নিতে পারেন:

| Variable Name | Value (আপনার প্রজেক্টের মান) |
|---|---|
| `VITE_FIREBASE_API_KEY` | `AIzaSyDVHYZNlGnfq2LyM7NEkUxIiI_umOCbVfc` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `jurisconnect-41c3e.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | `jurisconnect-41c3e` |
| `VITE_FIREBASE_STORAGE_BUCKET` | `jurisconnect-41c3e.firebasestorage.app` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `335798503361` |
| `VITE_FIREBASE_APP_ID` | `1:335798503361:web:9dc7aaff2e7e4d279e9140` |
| `VITE_FIREBASE_FIRESTORE_DATABASE_ID` | `ai-studio-4cb8cc8a-5d52-4241-be53-8ecb884a995d` |

---

## ৩. ফায়ারবেস অথেন্টিকেশন ডোমেইন অনুমোদন (অত্যন্ত গুরুত্বপূর্ণ ⚠️)

Vercel-এ সাইট লাইভ হওয়ার পর Google Sign-In বা লগইন যাতে ব্লক না হয়, সেজন্য Firebase Console-এ আপনার Vercel ডোমেইন অনুমোদন করতে হবে:

1. [Firebase Console](https://console.firebase.google.com/)-এ গিয়ে **`jurisconnect-41c3e`** প্রজেক্ট সিলেক্ট করুন।
2. বাম পাশের মেনু থেকে **Build > Authentication**-এ যান।
3. উপরে **Settings** ট্যাবে ক্লিক করুন।
4. **Authorized domains** সেকশনে যান এবং **"Add domain"** বাটনে ক্লিক করুন।
5. আপনার Vercel ডোমেইনটি লিখুন (যেমন: `jurisconnect.vercel.app`) এবং **Add**-এ ক্লিক করুন।
6. পাশাপাশি **Sign-in method** ট্যাবে গিয়ে নিশ্চিত করুন যে **Email/Password** প্রোভাইডারটি **Enable** করা আছে।

---

## ৪. ব্যাকএন্ড এপিআই ও সার্ভারলেস ফাংশন (API & Serverless Architecture)

- Vercel-এর জন্য `/api/index.ts` সার্ভারলেস ফাংশন তৈরি করা হয়েছে, যা Vercel প্ল্যাটফর্মে স্বয়ংক্রিয়ভাবে ব্যাকএন্ড রুটগুলো (`/api/ai/analyze-case`, `/api/ai/analyze-document`, `/api/rag/query`, `/api/health`) হ্যান্ডেল করে।
- `vercel.json` ফাইলে SPA রিরাইট রুল যুক্ত রয়েছে, ফলে কোনো পেজ রিফ্রেশ করলে 404 এরর আসবে না।

---

## ৫. ডিপ্লয়মেন্ট যাচাই (Verification Checklist)

ডিপ্লয় সম্পন্ন হওয়ার পর নিচের বিষয়গুলো টেস্ট করে নিশ্চিত হোন:
1. `https://your-domain.vercel.app/api/health` ব্রাউজারে ওপেন করলে `{"status":"ok","service":"jurisconnect-api"}` রেসপন্স পাবেন।
2. হোমপেজে নেভিবার থেকে **Sign In** বাটনে ক্লিক করে লগইন/রেজিস্ট্রেশন পরীক্ষা করুন।
3. **Bangladesh Legal RAG Console**-এ গিয়ে যেকোনো আইনি প্রশ্ন করে এআই রেসপন্স পরীক্ষা করুন।
