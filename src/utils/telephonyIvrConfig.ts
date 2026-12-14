/**
 * JurisConnect Telephony Integration Architecture (PSTN / Feature Phone Gateway)
 *
 * Clearly distinguishes between:
 *  1) Browser-based Web Speech API Simulation (active in this web interface)
 *  2) Production PSTN / Physical Feature-Phone Telephony Integration (requires authorized carrier/provider)
 *
 * No provider secrets or credentials are stored in frontend code.
 * Production webhook endpoints must run server-side (e.g. /api/ivr/webhook) with signed request validation.
 */

export type TelephonyExecutionMode = 'browser_simulation' | 'pstn_gateway_configured';

export interface TelephonyGatewaySpec {
  mode: TelephonyExecutionMode;
  serviceNumber: string;
  ussdShortcode: string;
  dtmfTimeoutMs: number;
  supportedLanguages: readonly ('bn-BD' | 'en-US')[];
  webhookContract: {
    inboundCallRoute: string;
    dtmfGatherRoute: string;
    ttsEngineRequirement: string;
    sessionStore: string;
  };
}

export const TELEPHONY_IVR_SPEC: TelephonyGatewaySpec = {
  mode: 'browser_simulation',
  serviceNumber: '16699',
  ussdShortcode: '*16699#',
  dtmfTimeoutMs: 8000,
  supportedLanguages: ['bn-BD', 'en-US'],
  webhookContract: {
    inboundCallRoute: '/api/ivr/inbound',
    dtmfGatherRoute: '/api/ivr/dtmf',
    ttsEngineRequirement: 'Server-side Bengali Neural TTS (e.g., Google Cloud TTS bn-BD / pre-recorded studio prompts)',
    sessionStore: 'Server-side Redis / Firestore ephemeral call session keyed by CallSid',
  },
};

export function isPhysicalTelephonyConfigured(): boolean {
  return TELEPHONY_IVR_SPEC.mode === 'pstn_gateway_configured';
}
