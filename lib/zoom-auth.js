import { KJUR } from 'jsrsasign';

/**
 * Generates a Zoom Meeting SDK signature on the frontend.
 * NOTE: This exposes the SDK Secret and should only be used as a fallback if no backend is available.
 */
export function generateSignature(sdkKey, sdkSecret, meetingNumber, role) {
  const iat = Math.floor(Date.now() / 1000) - 30;
  const exp = iat + 60 * 60 * 2;
  const oHeader = { alg: 'HS256', typ: 'JWT' };

  const oPayload = {
    appKey: sdkKey,
    sdkKey: sdkKey,
    mn: parseInt(meetingNumber, 10),
    role: parseInt(role, 10),
    iat: iat,
    exp: exp,
    tokenExp: exp
  };

  const sHeader = JSON.stringify(oHeader);
  const sPayload = JSON.stringify(oPayload);
  return KJUR.jws.JWS.sign('HS256', sHeader, sPayload, sdkSecret);
}
